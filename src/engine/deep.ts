// The look of the place inside the black hole. Everything here is drawn by formula, so there is nothing to download.
// Colours are linear HDR, and each shader ends in a clamp: a broken or huge pixel would spread through the glow.
import { NOISE } from './shaders';

/** How many rings can cross the water at once: one for each string, one for a touch and one for a being surfacing. */
export const RINGS = 8;
/** The radius of the way in, in the coordinates of `around()`. */
const RIM = '.13';

const WATER = /* glsl */ `
uniform vec4 uRings[${RINGS}]; uniform vec3 uRingCol[${RINGS}]; // x, z, when it began, how strong
/** The light of the rings at a place on the water. Adds the slope of the water to g. */
vec3 rings(vec2 p, float t, inout vec2 g){
  vec3 o = vec3(0.);
  for (int i = 0; i < ${RINGS}; i++){
    vec4 w = uRings[i]; float age = t - w.z; if (w.w <= 0. || age < 0. || age > 9.) continue;
    vec2 to = p - w.xy; float r = length(to) + .001, off = r - age * 4.2;
    float front = exp(-square(off * .55)) * exp(-age * .42) * w.w, wake = exp(-max(-off, 0.) * .5) * step(off, 0.) * exp(-age * .8) * w.w;
    g += to / r * cos(off * 4.2) * (front + wake * .5) * .075;
    o += uRingCol[i] * (front + wake * .22);
  }
  return o;
}
`;

export const placeShader = {
  vertexShader: 'varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
  fragmentShader:
    NOISE +
    WATER +
    /* glsl */ `
varying vec2 vAt; uniform float uTime, uOpen, uBeat, uCalm; uniform vec2 uLens; uniform mat3 uTurn; uniform vec3 uEye, uHome, uTint, uCols[6];
/** Where a direction falls around the way in: the middle is 0, and it grows outward. */
vec2 around(vec3 d){
  vec3 x = normalize(cross(vec3(0., 1., 0.), -uHome)), y = cross(-uHome, x);
  return vec2(dot(d, x), dot(d, y)) * 2. / max(1. + dot(d, uHome), .05);
}
/** The flower that opens around the way in, a petal in the colour of each world. */
vec3 petals(float r, float a, float t){
  vec3 o = vec3(0.); if (uOpen < .001) return o;
  for (int i = 0; i < 3; i++){
    float l = float(i), grow = smoothstep(l * .16, .68 + l * .16, uOpen), size = mix(grow, 1., uCalm);
    float k = (a + l * .5236 + .05 * sin(t * .21 + l * 2.)) / 1.0472, id = floor(k + .5), c = k - id;
    float reach = size * (1.02 - l * .27) * (1. + .035 * sin(t * .6 + l + id)) * pow(max(cos(c * 3.1416), 0.), .6);
    float e = ${RIM} + reach, d = e - r, u = clamp((r - ${RIM}) / (reach + .001), 0., 1.), fill = smoothstep(0., .012, d) * grow;
    vec3 hue = uCols[int(mod(id + 6., 6.))]; hue = mix(hue * hue * 1.15, hue, .35 + .4 * u);
    float veins = pow(.5 + .5 * cos(c * 62. * (1. - .35 * u)), 9.) * (1. - u), pulse = exp(-square((u - fract(t * .11 + l * .33)) * 8.)) * (.4 + uBeat);
    o += hue * fill * (.045 + .55 * exp(-max(d, 0.) * 34.) + .20 * exp(-max(d, 0.) * 7.) + .20 * veins + .20 * pulse * (.4 + veins * 2.)) * (1. - .22 * l);
  }
  return o;
}
/** Home, very small: the Sun and the six worlds, seen from here. */
vec3 home(vec2 q, float r, float t){
  vec2 cell = floor(q * 130.); vec3 h = hash33(vec3(cell, 5.)); vec2 off = fract(q * 130.) - .5 - (h.xy - .5) * .6;
  vec3 o = mix(vec3(1., .8, .6), vec3(.7, .85, 1.), h.x) * exp(-dot(off, off) * 60.) * step(.72, h.z) * (.4 + 2.2 * h.y * h.y) + vec3(.02, .05, .12) * vnoise(vec3(q * 16., t * .05)) + vec3(.05, .02, .05) * vnoise(vec3(q * 34., 4.));
  o += vec3(1., .74, .42) * (exp(-r * r * 16000.) * 5. + exp(-r * 70.) * .7);
  for (int i = 0; i < 6; i++){
    float n = float(i), a = t * (.34 - n * .035) + n * 2.4; vec2 at = vec2(cos(a), sin(a) * .42) * (.028 + n * .0145);
    o += uCols[i] * exp(-dot(q - at, q - at) * 90000.) * 3.2;
  }
  return o;
}
vec3 heaven(vec3 d, float t){
  vec2 q = around(d); float r = length(q) + 1e-4, a = atan(q.y, q.x + 1e-5), s = a + .10 * sin(t * .07) + .22 / (r + .3); vec2 c = vec2(cos(s), sin(s));
  float z = .5 / r + t * .16, broad = vnoise(vec3(c * 2.2, z * .7)), fine = vnoise(vec3(c * 15., z * .5)), hair = vnoise(vec3(c * 52., z * .32));
  float threads = pow(max(fine, 0.), 3.) * 1.5 + pow(max(hair, 0.), 5.) * 2.3, low = exp(-abs(d.y) * 6.5);
  vec3 cold = mix(vec3(.07, .30, .62), vec3(.34, .16, .72), smoothstep(.25, .8, vnoise(vec3(c * 1.3, r * 1.4 - t * .03) + 9.)));
  vec3 col = mix(cold, vec3(1., .50, .20), smoothstep(.45, .95, broad + .2 * sin(a * 3. + 1.)) * .75);
  vec3 o = vec3(.006, .010, .024) + vec3(.02, .10, .13) * low + col * threads * (.12 + .75 * broad) * smoothstep(.12, .6, r) * .42 * exp(-r * .45);
  // Curtains of light, hanging over the water
  float drape = vnoise(vec3(d.x * 5. + .8 * sin(t * .06), t * .07, 2.)), pleat = vnoise(vec3(d.x * 42. + drape * 9., d.y * 1.6, t * .12));
  o += mix(vec3(.04, .62, .46), vec3(.42, .16, .80), clamp(d.y * 2.6, 0., 1.)) * smoothstep(.42, .85, drape) * (.35 + .9 * pleat * pleat) * exp(-square((d.y - .10 - drape * .12) * 6.)) * .34;
  o += vec3(.05, .20, .24) * exp(-abs(d.y) * 38.);
  o *= 1. - .35 * uOpen;
  o += petals(r, a, t) * smoothstep(${RIM} - .006, ${RIM} + .01, r);
  o += mix(vec3(1., .70, .38), uTint, .45 * uBeat) * (exp(-square((r - ${RIM}) * 190.)) * 2.1 + exp(-max(r - ${RIM}, 0.) * 46.) * .30 + exp(-max(r - ${RIM}, 0.) * 7.) * (.085 + .16 * uBeat + .06 * uOpen));
  return mix(o, home(q, r, t), smoothstep(${RIM} - .002, ${RIM} - .014, r));
}
void main(){
  float t = uTime; vec3 d = normalize(uTurn * vec3(vAt * uLens, -1.)), o;
  if (d.y > 0.) o = heaven(d, t);
  else {
    // A sea with no wind on it
    float far = uEye.y / max(-d.y, .0012); vec2 p = uEye.xz + d.xz * far, g = vec2(0.); float near = 1. / (1. + far * .05);
    g += vec2(.8, .6) * cos(dot(p, vec2(.8, .6)) * 1.3 + t * .5) * .007 + vec2(-.5, .86) * cos(dot(p, vec2(-.5, .86)) * 2.3 - t * .7) * .006 + vec2(.2, -.98) * cos(dot(p, vec2(.2, -.98)) * 4.7 + t * 1.1) * .005;
    vec3 lit = rings(p, t, g); g *= near;
    vec3 e = reflect(d, normalize(vec3(-g.x, 1., -g.y))); e.y = abs(e.y);
    float skim = pow(1. - min(-d.y, 1.), 5.), haze = smoothstep(40., 500., far); e = mix(e, vec3(d.x, 0., d.z), haze); // no edge where sea meets sky
    o = heaven(normalize(e), t) * mix(.30 + .62 * skim, 1., haze) + vec3(.002, .008, .014) * (1. - haze);
    // Small living things in the water light up where a ring passes
    vec2 cell = floor(p * 9.), in_ = fract(p * 9.) - .5; vec3 h = hash33(vec3(cell, 3.)); float dot_ = exp(-dot(in_ - (h.xy - .5) * .6, in_ - (h.xy - .5) * .6) * 46.) * step(.55, h.z) * near;
    o += lit * (.05 + 2.6 * dot_ + .20 * near * vnoise(vec3(p * 2.4, t * .4))) + vec3(.05, .35, .38) * dot_ * pow(max(sin(t * .7 + h.x * 40.), 0.), 6.) * .30;
  }
  gl_FragColor = vec4(clamp(o, 0., 24.), 1.);
}`,
};

/** A string of light, from the water up to the way in. Its ends are given on the screen, which is also how it is played. */
export const stringShader = {
  vertexShader: /* glsl */ `
varying vec2 vUv; varying float vHit, vNext; uniform float uTime, uHit, uPull, uPick, uAspect, uWide, uCue, uMirror; uniform vec2 uA, uB;
void main(){
  vUv = uv; float y = uv.y, t = max(uTime - uHit, 0.), e = exp(-t * 1.1) * uPull; vHit = e; vNext = uCue;
  vec2 along = (uB - uA) * vec2(uAspect, 1.); along /= max(length(along), 1e-4); vec2 n = vec2(-along.y, along.x);
  float s = sin(3.1416 * y) * cos(t * 34.) + .45 * sin(6.2832 * y + uPick * 3.) * cos(t * 61.) + .25 * sin(12.566 * y) * cos(t * 118.);
  float off = s * .028 * e + .0022 * sin(uTime * .9 + y * 7.) * sin(3.1416 * y) + uMirror * .006 * sin(y * 90. + uTime * 2.);
  float half_ = uWide * mix(1., .30, y);
  vec2 p = mix(uA, uB, y) * vec2(uAspect, 1.) + n * (off + (uv.x - .5) * 2. * half_);
  gl_Position = vec4(p / vec2(uAspect, 1.), 0., 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec2 vUv; varying float vHit, vNext; uniform vec3 uCol; uniform float uTime, uShow, uMirror;
void main(){
  float d = abs(vUv.x - .5) * 2., y = vUv.y, core = exp(-d * d * 420.), halo = exp(-d * 7.) * smoothstep(1., .8, d);
  float ends = smoothstep(0., .015, y) * smoothstep(1., .93, y) * smoothstep(y - .08, y + .02, uShow * 1.1);
  float bead = exp(-abs(fract(y - uTime * .22) - .5) * 26.) * vNext; // light running up the string to play next
  vec3 o = mix(uCol, vec3(1.), .42) * core * (1.5 + vHit * 6. + vNext * 1.8 + bead * 7.) + uCol * halo * (.12 + vHit * 1.1 + vNext * (.35 + .20 * sin(uTime * 3.)) + bead * .8);
  gl_FragColor = vec4(clamp(o * ends * mix(1., .30 * exp(-y * 1.5), uMirror), 0., 16.), 1.);
}`,
};

// Beings. A being is a bell that swims crown first, with threads trailing behind it. The threads follow the exact way the
// bell came, because where it was at any earlier moment can be worked out again.
const SWIM = /* glsl */ `
uniform float uTime, uBorn, uGather, uRound, uSeat, uSize, uRate, uCalm, uMirror; uniform vec3 uFrom, uMid, uSweep, uPace, uStart, uHeart;
uniform vec4 uForm; // lobes, how deep they are, how tall, how flat
vec3 place(float t){
  vec3 swim = uMid + uSweep * vec3(sin(t * uPace.x + uStart.x), sin(t * uPace.y + uStart.y), cos(t * uPace.z + uStart.z));
  float a = t * .15 + uSeat * 1.0472; vec3 ring = uHeart + vec3(cos(a) * uRound, sin(a) * uRound, 2.5 * sin(a * 2. + uSeat));
  float rise = mix(smoothstep(0., 8., t - uBorn), 1., uCalm), join = smoothstep(0., 9., t - uGather);
  return mix(mix(uFrom, swim, rise), ring, join);
}
void facing(float t, out vec3 f, out vec3 s, out vec3 u){
  f = place(t + .12) - place(t); f /= max(length(f), 1e-4); s = cross(f, vec3(.08, 1., .05)); s /= max(length(s), 1e-3); u = cross(s, f);
}
vec3 bell(float s, float a, float t){
  float beat = sin(t * uRate - s * 1.5), lobes = 1. + uForm.y * cos(uForm.x * a) * s * s, r = uSize * sin(s * 1.9) * (1. + .17 * beat * s) * lobes;
  return vec3(cos(a) * r, sin(a) * r * uForm.w, uSize * (uForm.z * cos(s * 1.9) + .30 * beat * s * s * abs(lobes)));
}
vec4 show(vec3 p){
  if (uMirror > .5) { p.y = -p.y; p.x += .07 * sin(p.y * 2.6 + uTime * 1.3); }
  return viewMatrix * vec4(p, 1.);
}
`;
const BODY = /* glsl */ `
uniform vec3 uCol; uniform float uTime, uVoice, uSeen, uMirror; varying float vY, vFar;
float seen(){ return uSeen * smoothstep(-.1, .9, vY) * exp(-vFar * .012) * smoothstep(1.5, 5., vFar) * mix(1., .34, uMirror); }
`;
export const bellShader = {
  vertexShader:
    SWIM +
    /* glsl */ `
varying float vY, vFar, vS, vA; varying vec3 vN, vV;
void main(){
  float a = uv.x * 6.2831853, s = uv.y; vec3 f, r, u; facing(uTime, f, r, u); mat3 m = mat3(r, u, f);
  vec3 b = bell(s, a, uTime), n = cross(bell(s, a + .03, uTime) - b, bell(s + .02, a, uTime) - b); n /= max(length(n), 1e-7);
  vec3 w = place(uTime) + m * b; vec4 v = show(w); vY = w.y; vFar = -v.z; vS = s; vA = a;
  vec3 wn = m * n; if (uMirror > .5) wn.y = -wn.y; vN = mat3(viewMatrix) * wn; vV = -v.xyz; gl_Position = projectionMatrix * v;
}`,
  fragmentShader:
    BODY +
    /* glsl */ `
uniform vec4 uForm; varying float vS, vA; varying vec3 vN, vV;
void main(){
  float n = abs(dot(vN, vV)) / max(length(vN) * length(vV), 1e-4), edge = 1. - min(n, 1.); edge *= edge;
  float ribs = pow(.5 + .5 * cos(vA * uForm.x * 3.), 14.) * smoothstep(.08, .4, vS), run = exp(-abs(fract(vS - uTime * .28) - .5) * 15.);
  float dots = pow(.5 + .5 * cos(vA * uForm.x * 6.), 8.) * pow(.5 + .5 * cos(vS * 50.), 8.) * smoothstep(.3, .9, vS), hem = exp(-(1. - vS) * 24.), heart = exp(-vS * 7.);
  vec3 hot = mix(uCol, vec3(1.), .5), deep = uCol * uCol;
  vec3 o = deep * .045 + mix(uCol, deep, .5) * edge * .95 + hot * ribs * (.05 + .55 * run * (.35 + uVoice)) + hot * dots * .55 + hot * hem * .55 + hot * heart * (.35 + 1.5 * uVoice) + uCol * uVoice * .22;
  gl_FragColor = vec4(clamp(o * seen(), 0., 10.), 1.);
}`,
};
export const threadShader = {
  vertexShader:
    SWIM +
    /* glsl */ `
uniform float uLong; varying float vY, vFar, vQ, vSide, vI;
void main(){
  float q = position.x, i = position.z, a = i * 6.2831853, t = uTime - q * uLong, long_ = fract(i * 7.31); t = uTime - q * uLong * (.45 + .55 * long_);
  vec3 f, r, u; facing(t, f, r, u); vec3 b = bell(mix(.55, 1., step(.4, long_)), a, uTime - q * 1.2); float slim = 1. - .72 * q;
  vec3 w = place(t) + r * (b.x * slim + sin(q * 8. - uTime * 1.7 + i * 40.) * q * .22 * uSize) + u * (b.y * slim + cos(q * 7. - uTime * 1.4 + i * 60.) * q * .22 * uSize) + f * b.z;
  vec4 v = show(w); if (uMirror > .5) f.y = -f.y; vec3 fv = mat3(viewMatrix) * f, n = cross(fv, v.xyz); n /= max(length(n), 1e-4);
  v.xyz += n * position.y * uSize * .042 * (1. - q * .75) * (1. + step(long_, .4) * 1.6);
  vY = w.y; vFar = -v.z; vQ = q; vSide = position.y; vI = i; gl_Position = projectionMatrix * v;
}`,
  fragmentShader:
    BODY +
    /* glsl */ `
varying float vQ, vSide, vI;
void main(){
  float d = max(1. - vSide * vSide, 0.), bead = exp(-abs(fract(vQ * 2.5 - uTime * .35 + vI * 5.) - .5) * 20.);
  vec3 o = mix(uCol, vec3(1.), .25 + .4 * bead) * d * (.20 + .75 * bead + uVoice * .5) * (1. - vQ) * (1. - vQ);
  gl_FragColor = vec4(clamp(o * seen(), 0., 10.), 1.);
}`,
};

/** Motes of light over the water. They take the colour of any ring that passes under them. */
export const moteShader = {
  vertexShader:
    NOISE +
    WATER +
    /* glsl */ `
attribute vec3 aRnd; varying vec3 vC; uniform float uTime, uLift, uPx, uOpen;
void main(){
  vec3 p = position; float t = uTime; p.y = mod(p.y + uLift * (.5 + aRnd.x), 12.); p.xz += vec2(sin(t * .13 + aRnd.y * 40.), cos(t * .11 + aRnd.z * 40.)) * .8;
  vec2 g = vec2(0.); vec3 lit = rings(p.xz, t - p.y * .12, g); vec4 v = viewMatrix * vec4(p, 1.);
  float far = max(-v.z, .1), blink = .35 + .65 * pow(.5 + .5 * sin(t * (.4 + aRnd.x) + aRnd.y * 60.), 3.), ends = smoothstep(0., .5, p.y) * smoothstep(12., 9., p.y);
  vC = (mix(vec3(.20, .75, .80), vec3(1., .72, .42), aRnd.z) * blink * (.30 + .5 * uOpen) + lit * 2.2) * ends * smoothstep(.8, 3., far);
  gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * (.035 + .05 * aRnd.x) / far, 1.5, 22.);
}`,
  fragmentShader:
    'varying vec3 vC; void main(){ vec2 c = gl_PointCoord - .5; float d = dot(c, c) * 4.; gl_FragColor = vec4(clamp(vC * max(exp(-d * 5.) - .007, 0.), 0., 8.), 1.); }',
};
