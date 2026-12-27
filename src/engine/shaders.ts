import { Color } from 'three';
import { ABERRATION } from './relativity';

// All GLSL used by the space scene. Colours are linear HDR; the final pass grades them.

// Take care with powers. pow() of anything below zero is not a number, and values passed between vertices can land a hair
// outside their range at the edges of a shape. So clamp first, and use square() where the sign can go either way.
export const NOISE = /* glsl */ `
float square(float x){ return x * x; }
float hash13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 hash33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// The same noise with its slope: the value in x, the slope in yzw. One call is enough to light a bumpy surface.
vec4 dnoise(vec3 p){
  vec3 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f);
  float a = hash13(i), b = hash13(i + vec3(1,0,0)), c = hash13(i + vec3(0,1,0)), d = hash13(i + vec3(1,1,0)), e = hash13(i + vec3(0,0,1)), g = hash13(i + vec3(1,0,1)), h = hash13(i + vec3(0,1,1)), j = hash13(i + vec3(1,1,1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = b + c + e + j - a - d - g - h;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y));
}
float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
`;

// One broken pixel is enough to black out the screen, because the glow pass spreads it. This finds broken pixels by their
// bits, because isnan() can be optimised away on some graphics cards. Anything of 4096 or more counts as broken too. Nothing
// here is meant to be that bright, but blending with a broken pixel can come out that way.
const BROKEN = /* glsl */ `
bool broken(vec3 c){ return any(greaterThanEqual(floatBitsToUint(c) & 0x7fffffffu, uvec3(0x45800000u))); }
`;
/** The first step of the glow pass: keep what is bright, and leave out anything broken. */
export const brightShader = /* glsl */ `
varying vec2 vUv; uniform sampler2D tDiffuse; uniform float luminosityThreshold, smoothWidth;
${BROKEN}
void main(){
  vec4 c = texture2D(tDiffuse, vUv); if (broken(c.rgb)) c = vec4(0.);
  gl_FragColor = c * smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, dot(c.rgb, vec3(.299, .587, .114)));
}`;

// The sky is one function, so the black hole can bend exactly the same stars the background shows.
export const SKY =
  ABERRATION +
  /* glsl */ `
uniform sampler2D uSky; uniform mat3 uSkyRot; uniform vec3 uSkyTint; uniform float uPix; uniform float uTime;
// Few stars are bright and most are faint: each step fainter holds about four times as many. Their colours follow their
// temperature, and nothing twinkles, because that is the work of air.
vec3 heat(float t){ return t < .5 ? mix(vec3(1., .50, .24), vec3(1., .86, .70), t * 2.) : mix(vec3(1., .86, .70), vec3(.60, .76, 1.), t * 2. - 1.); }
vec3 starLayer(vec3 d, float cells, float keep, float gain, float pix){
  vec3 i = floor(d * cells), h = hash33(i);
  if (h.x > keep) return vec3(0.);
  vec3 s = normalize(i + .3 + .4 * hash33(i + 7.));
  float a = length(cross(d, s)), full = pix * .74, w = min(full, .30 / cells), rank = h.x / keep;
  float light = min(.040 / pow(rank + .0016, .80), 6.);
  // Bright ones only look a little wider. The glow round them is left to the glow pass, like any other light.
  w *= 1. + .30 * min(light, 1.6); float shape = exp(-a * a / (w * w));
  return shape * light * gain * square(w / full) * heat(clamp(h.y * .8 + h.z * .35 - .04, 0., 1.));
}
// FASTEST is set only on the trip to the speed of light, so that no other view pays for what is needed there.
#ifdef FASTEST
// What is left of the light of the Big Bang, 2.73 degrees above absolute zero in every direction. Flying into it warms it, until
// it can be seen: red at its edge, and white and then blue in its middle. The spot is really a fiftieth as wide.
vec3 firstLight(vec3 seen){
  float r = length(uRush); if (r < 4.5) return vec3(0.);
  vec3 off = seen - uRush / r; float e = exp(r), far = min(dot(off, off) * .25, 1.), t = 2.73 / ((1. - far) / e + far * e / 2500.);
  if (t < 700.) return vec3(0.);
  vec3 c = mix(vec3(1., .16, .02), vec3(1., .62, .30), smoothstep(900., 2600., t)); c = mix(c, vec3(1., .95, .90), smoothstep(2600., 6000., t)); c = mix(c, vec3(.62, .78, 1.), smoothstep(6000., 16000., t));
  return c * smoothstep(700., 2400., t) * (.8 + 3.2 * smoothstep(2000., 9000., t));
}
#endif
vec3 sky(vec3 dir){
  vec3 seen = dir; float shift = unbend(dir), pix = uPix * shift; // stars squeezed together ahead must stay as large as a pixel
  vec3 d = normalize(uSkyRot * dir);
  vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.1415927 + .5);
#ifdef FASTEST
  vec3 c = textureLod(uSky, uv, clamp(log2(pix * 652.), 0., 9.)).rgb; // one pixel can hold much of the sky
  float fine = smoothstep(.06, .02, pix);
#else
  vec3 c = textureLod(uSky, uv, 0.).rgb; const float fine = 1.;
#endif
  c = max(c - .006, 0.);
  float glow = dot(c, vec3(.3, .5, .2));
  // The picture is soft up close, so finer clouds are drawn into it, wherever there is enough light to see them by.
  if (glow > .003 && fine > 0.){
    vec3 q = d * 13.; float wisp;
#ifdef LITE
    wisp = vnoise(q * 1.7) * .62 + vnoise(q * 5.1 + 3.) * .38;
#else
    q += dnoise(q).yzw * .20; wisp = vnoise(q * 1.7) * .47 + vnoise(q * 4.3 + 3.) * .31 + vnoise(q * 13. + 5.) * .22;
#endif
    c *= mix(1., .52 + 1.02 * smoothstep(.22, .80, wisp), smoothstep(.003, .010, glow) * fine);
  }
  c = c * c * 1.9 + c * .36;
  c += starLayer(d, 46., .20, 1., pix) + starLayer(d, 128., .26, .34, pix);
  // Where the galaxy is thickest, stars too many to tell apart.
  if (glow > .015) c += starLayer(d, 330., .5, .30, pix) * smoothstep(.015, .16, glow);
  c = shifted(c, shift) * uSkyTint;
#ifdef FASTEST
  c += firstLight(seen);
#endif
  return c;
}
`;

const PLAIN_VERT = /* glsl */ `
varying vec3 vWorld;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;

export const skyShader = {
  vertexShader: PLAIN_VERT,
  fragmentShader:
    NOISE +
    SKY +
    /* glsl */ `
varying vec3 vWorld;
void main(){ gl_FragColor = vec4(sky(normalize(vWorld - cameraPosition)), 1.); }`,
};

// Schwarzschild black hole: every pixel's light ray is bent step by step, then hits the disc or the sky.
export const blackHoleShader = {
  vertexShader: PLAIN_VERT,
  fragmentShader:
    NOISE +
    SKY +
    /* glsl */ `
varying vec3 vWorld;
uniform vec3 uCentre; uniform float uRs; uniform mat3 uTilt; uniform float uSignal;
const float IN = 2.55, OUT = 9.2, EDGE = 14.;
float streaks(float r, float phi, float seed){
  // Noise stretched along the orbit. phi wraps, so sample it on a circle.
  vec3 q = vec3(cos(phi), sin(phi), 0.) * (1.1 + r * .22);
  float a = vnoise(vec3(q.xy * 1.6, r * 3.1 + seed));
  float b = vnoise(vec3(q.xy * 3.4, r * 9.5 + seed * 2.));
  float c = vnoise(vec3(q.xy * 7., r * 27. + seed * 3.));
  float d = vnoise(vec3(q.xy * 11., r * 62. + seed));
  return a * .36 + b * .30 + c * .22 + d * .12;
}
vec4 disc(vec3 p, vec3 v){
  float r = length(p.xz);
  if (r < IN || r > OUT) return vec4(0.);
  float phi = atan(p.z, p.x), w = 1.5 * pow(max(r, 0.), -1.5);
  // Inner gas laps outer gas. Two overlapping copies are cross-faded so it never winds up into mush.
  const float T = 26.;
  float t1 = fract(uTime / T), t2 = fract(uTime / T + .5);
  float n = mix(streaks(r, phi + w * (t1 - .5) * T, 3.), streaks(r, phi + w * (t2 - .5) * T, 19.), abs(t1 * 2. - 1.));
  n = smoothstep(.22, .80, n);
  float k = (r - IN) / (OUT - IN);
  float body = smoothstep(0., .035, k) * pow(max(1. - k, 0.), 1.35);
  float dens = body * (.22 + 1.5 * n * n);
  // Gas moving toward us is brighter and bluer.
  vec3 vel = normalize(vec3(-p.z, 0., p.x)) * sqrt(.5 / (r - 1.)) * -1.;
  float g = 1. / (1. + dot(vel, v) * .82);
  float boost = pow(max(g, 0.), 2.3);
  vec3 col = mix(vec3(1., .70, .40), vec3(1., .30, .075), smoothstep(0., .50, k));
  col = mix(col, vec3(1., .95, .88), smoothstep(.10, 0., k) * .6);
  col = mix(col, col * vec3(.75, .95, 1.45), clamp((g - 1.) * .9, 0., .6));
  float heat = mix(3.1, .42, pow(max(k, 0.), .40));
  col += uSignal * exp(-square((r - mix(OUT, IN, uSignal)) * 1.6)) * vec3(.4, .9, 1.4) * 6.;
  return vec4(col * heat * boost * dens, clamp(dens * 1.5, 0., .97));
}
void main(){
  vec3 rd = uTilt * normalize(vWorld - cameraPosition);
  vec3 p = uTilt * ((cameraPosition - uCentre) / uRs);
  float b = dot(p, rd), c = dot(p, p) - EDGE * EDGE, q = b * b - c;
  if (q < 0.) discard;
  p += rd * max(-b - sqrt(q), 0.);
  vec3 v = rd, light = vec3(0.); float through = 1.; bool fell = false;
  vec3 hv = cross(p, v); float h2 = dot(hv, hv);
  float dither = hash13(vec3(gl_FragCoord.xy, 1.));
  for (int i = 0; i < STEPS; i++){
    float r = length(p);
    if (r < 1.02){ fell = true; break; }
    if (r > EDGE + .05 && dot(p, v) > 0.) break;
    float dt = clamp(r * .105 - .05, .035, 1.1);
    dt = min(dt, .10 + abs(p.y) * .55 + max(r - OUT, 0.) * .5);
    if (i == 0) dt *= .5 + .5 * dither;
    float r2 = r * r; vec3 acc = -1.5 * h2 * p / (r2 * r2 * r) * (1. - smoothstep(8.5, EDGE, r));
    vec3 v2 = v + acc * dt, p2 = p + (v + v2) * .5 * dt;
    if (p.y * p2.y < 0.){
      vec4 s = disc(mix(p, p2, p.y / (p.y - p2.y)), normalize(v2));
      light += s.rgb * through; through *= 1. - s.a;
      if (through < .02) break;
    }
    // A thin haze of hot gas gives the disc some depth.
    float rr = length(p2.xz), up = abs(p2.y);
    if (up < 1.6 && rr < OUT && rr > IN - .3){ // further out the haze is too thin to see
      float haze = exp(-up * 5.5) * smoothstep(IN - .3, IN + .5, rr) * smoothstep(OUT, IN, rr);
      light += through * haze * dt * vec3(1., .50, .20) * .15 / (.4 + rr * .28);
    }
    p = p2; v = v2;
  }
  if (!fell && through > .02) light += through * sky(transpose(uTilt) * normalize(v));
  gl_FragColor = vec4(light, 1.);
}`,
};

export const airShader = {
  vertexShader: PLAIN_VERT,
  fragmentShader: /* glsl */ `
varying vec3 vWorld; uniform vec3 uCentre, uAtmo; uniform float uRadius, uOuter, uAtmoAmt, uPower;
void main(){
  vec3 rd = normalize(vWorld - cameraPosition), oc = uCentre - cameraPosition;
  vec3 near = cameraPosition + rd * dot(oc, rd) - uCentre;
  float b = length(near), h = clamp((b - uRadius) / (uOuter - uRadius), 0., 1.);
  vec3 L = normalize(-uCentre), up = near / max(b, 1e-4);
  float day = smoothstep(-.45, .45, dot(up, L));
  float toward = pow(max(dot(rd, L), 0.), 5.);
  float a = exp(-h * 5.2) * (1. - h) * (day + toward * 1.6);
  vec3 c = mix(uAtmo, vec3(1., .52, .24), smoothstep(.35, -.25, dot(up, L)) * .75);
  gl_FragColor = vec4(c * a * uAtmoAmt * 1.7 * uPower, 1.);
}`,
};

export const ringShader = {
  vertexShader: PLAIN_VERT,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vWorld; uniform vec3 uCentre, uRingN; uniform float uRadius, uPower, uFaint, uTime; uniform sampler2D uRing;
void main(){
  vec3 rel = vWorld - uCentre; float r = length(rel) / uRadius; vec4 t; vec3 L = normalize(-uCentre), V = normalize(cameraPosition - vWorld);
  if (uFaint > 0.){
    float g = exp(-square((r - 1.95) * 90.)) + .4 * exp(-square((r - 1.78) * 120.)) + .3 * exp(-square((r - 1.66) * 120.));
    t = vec4(vec3(.62, .72, .78), g * .5);
  } else {
    t = texture2D(uRing, vec2((r - 1.235) / 1.035, .5));
    float px = fwidth(r);
    float fine = vnoise(vec3(r * 420., 0., 0.)) * .6 + vnoise(vec3(r * 1300., 3., 0.)) * .4;
    t.a *= mix(1., .62 + .76 * fine, clamp(.004 / px, 0., 1.));
  }
  float side = dot(L, uRingN) * dot(V, uRingN);
  float lit = side > 0. ? .95 : .50 * (1. - t.a * .5);
  float forward = pow(max(dot(-V, L), 0.), 6.) * 1.3;
  float along = dot(-rel, L); vec3 off = rel + L * along; // distance of this grain from the planet's shadow axis
  float shadow = along > 0. ? smoothstep(uRadius * .975, uRadius * 1.02, length(off)) : 1.;
  vec3 c = t.rgb * vec3(1., .93, .84) * (lit + forward) * 1.25 * uPower * (.02 + .98 * shadow);
  gl_FragColor = vec4(c, clamp(t.a, 0., 1.));
}`,
};

export const rockShader = {
  vertexShader:
    NOISE +
    /* glsl */ `
attribute vec3 iPos; attribute vec4 iSeed; uniform float uTime; varying vec3 vN, vP, vSun, vEye; varying float vTone;
mat3 rot(vec3 a, float t){ float s = sin(t), c = cos(t), o = 1. - c; return mat3(o*a.x*a.x+c, o*a.x*a.y-a.z*s, o*a.z*a.x+a.y*s, o*a.x*a.y+a.z*s, o*a.y*a.y+c, o*a.y*a.z-a.x*s, o*a.z*a.x-a.y*s, o*a.y*a.z+a.x*s, o*a.z*a.z+c); }
void main(){
  mat3 R = rot(normalize(iSeed.xyz - .5 + 1e-3), uTime * (.2 + iSeed.x) + iSeed.y * 40.);
  vec3 s = vec3(.75 + iSeed.x * .6, .7 + iSeed.y * .5, .75 + iSeed.z * .6) * iSeed.w, dir = normalize(position);
  // No two alike: every rock is dented by its own noise, and its surface leans with the dents.
  vec4 dent = dnoise(dir * 1.7 + iSeed.xyz * 60.); float r = .56 + .86 * dent.x; vec3 g = dent.yzw * 1.7 * .86, p = dir * r;
  vN = normalize((dir - (g - dir * dot(g, dir)) / r) / s * iSeed.w); vP = p * (.6 + iSeed.w * 2.2) + iSeed.xyz * 60.; vTone = iSeed.y;
  vec3 w = iPos + R * (p * s); vSun = -w * R; vEye = (cameraPosition - w) * R; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vN, vP, vSun, vEye; varying float vTone; uniform float uPower, uFill; uniform vec3 uLight;
void main(){
  // Lit in the rock's own frame, where the noise stands still.
  vec3 G = normalize(vN), V = normalize(vEye), L = normalize(vSun);
  float px = length(fwidth(vP)), near = clamp(.16 / px - .5, 0., 1.), grit = .5;
  if (near > 0.){
    vec4 a = dnoise(vP * 3.4), b = dnoise(vP * 8.3), c = dnoise(vP * 21.); float pit = smoothstep(.30, .48, a.x) * smoothstep(.75, .48, a.x);
    vec3 g = a.yzw * pit * .85 + b.yzw * .42 + c.yzw * .24; G = normalize(G - (g - G * dot(g, G)) * near);
    grit = mix(.5, a.x * .35 + b.x * .35 + c.x * .3, near);
  }
  float a = max(dot(G, L), 0.), b = max(dot(G, V), .08), lit = a / (a + b) * 1.45;
  // Most are dark and carbon-rich, some are stony, and a few are bare metal.
  vec3 c = vTone < .62 ? mix(vec3(.085, .078, .074), vec3(.17, .145, .125), vTone / .62) : vTone < .94 ? vec3(.34, .255, .185) : vec3(.42, .41, .40);
  c *= .45 + 1.1 * grit; float shine = vTone >= .94 ? pow(max(dot(G, normalize(L + V)), 0.), 24.) * .7 : 0.;
  gl_FragColor = vec4((c * lit * 2.3 + shine * a) * uLight * uPower + c * (.02 + uFill * .30), 1.);
}`,
};

export const orbitShader = {
  vertexShader: /* glsl */ `attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `varying float vT; uniform vec3 uColor; uniform float uAlpha;
void main(){ gl_FragColor = vec4(uColor * (.10 + 1.0 * pow(max(1. - vT, 0.), 2.6)) * uAlpha, 1.); }`,
};

export const sparkShader = {
  vertexShader: /* glsl */ `
attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uScale;
void main(){ vC = aCol; vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(aSize * uScale / max(-m.z, .1), 0., 90.); if (aCol.a <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: /* glsl */ `varying vec4 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = exp(-d * d * 4.) - .018; if (a <= 0.) discard; gl_FragColor = vec4(vC.rgb * vC.a * a, 1.); }`,
};

export const glowShader = {
  vertexShader: /* glsl */ `
varying vec2 vP; uniform float uSize;
void main(){ vP = position.xy * 2.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`,
  fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uColor; uniform float uAmt;
void main(){ float d = length(vP); float a = (1. - smoothstep(0., 1., d)); gl_FragColor = vec4(uColor * uAmt * (a * a * .35 + .02 * a / (d * d + .02)), 1.); }`,
};

// Dust hanging in space. It wraps around the camera and stretches with speed.
export const dustShader = {
  vertexShader: /* glsl */ `
attribute float aEnd; attribute float aSeed; uniform vec3 uCam, uVel; uniform float uBox; varying float vA;
void main(){
  vec3 p = mod(position * uBox - uCam, uBox) - uBox * .5;
  float len = length(p); vec3 w = uCam + p - uVel * aEnd * (.5 + aSeed);
  float sp = length(uVel);
  vA = (1. - smoothstep(uBox * .28, uBox * .5, len)) * smoothstep(1., 6., len) * (.05 + min(sp * .06, .42)) * (.3 + aSeed) * (1. - aEnd * .8);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`,
  fragmentShader: /* glsl */ `varying float vA; uniform vec3 uTint; void main(){ gl_FragColor = vec4(uTint * vA, 1.); }`,
};

// Film grade: speed blur, lens fringing, ACES curve, warm highlights, vignette, grain.
export const gradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1 },
    uTime: { value: 0 },
    uWarp: { value: 0 },
    uFade: { value: 0 },
    uFadeCol: { value: new Color(0) },
    uAspect: { value: 1.6 },
    uGrain: { value: 1 },
    /** How dark the corners go, and how far the new look's contrast and cool shadows are taken. */
    uCorner: { value: 0.62 },
    uPunch: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader:
    BROKEN +
    /* glsl */ `
varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec3 uFadeCol; uniform float uExposure, uTime, uWarp, uFade, uAspect, uGrain, uCorner, uPunch;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 scene(vec2 at){
  vec3 c = texture2D(tDiffuse, at).rgb; if (!broken(c)) return c;
  c = texture2D(tDiffuse, at + 4. / vec2(textureSize(tDiffuse, 0))).rgb; return broken(c) ? vec3(0.) : c; // borrow from nearby
}
vec3 aces(vec3 v){
  v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * v;
  v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081);
  return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * v, 0., 1.);
}
void main(){
  vec2 c = vUv - .5; float r2 = dot(c, c); vec3 col;
  if (uWarp > .01){
    col = vec3(0.); float j = h(gl_FragCoord.xy + fract(uTime) * 91.);
    for (int i = 0; i < 10; i++){ float k = (float(i) + j) / 10.; col += scene(.5 + c * (1. - k * uWarp * .22)); }
    col /= 10.;
  } else {
    vec2 o = c * r2 * .010;
    col = vec3(scene(vUv + o).r, scene(vUv).g, scene(vUv - o).b);
  }
  col *= uExposure;
  col = aces(col * 1.12);
  float l = dot(col, vec3(.2126, .7152, .0722));
  col = mix(col, col * mix(vec3(.90, .98, 1.10), vec3(1.05, 1., .93), smoothstep(.0, .55, l)), .8);
  vec3 deep = col * col * (3. - 2. * col); col = mix(col, mix(col, deep, .42), uPunch); col += uPunch * vec3(-.004, .001, .010) * (1. - smoothstep(0., .22, l));
  vec2 a = c * vec2(min(uAspect, 1.7) / 1.3, 1.);
  col *= 1. - smoothstep(.22, 1.05, dot(a, a) * 1.9) * uCorner;
  col = pow(max(col, 0.), vec3(1. / 2.2));
  col += (h(gl_FragCoord.xy + fract(uTime * 7.) * 313.) - .5) * .032 * uGrain;
  col = mix(col, uFadeCol, uFade);
  gl_FragColor = vec4(col, 1.);
}`,
};
