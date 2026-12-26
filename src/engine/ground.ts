// Standing on a world. One terrain engine, six landscapes: a city at night, a field of
// crystals, an ocean of floating drops, dunes, a frozen lake and a coast with lighthouses.
import * as THREE from 'three';
import type { Folk, Shaded, Triple, View } from '../types';
import { NOISE } from './shaders';
import { KINDS } from './worlds';
import { Life } from './life';

const MAX = 7;
const SUN: Triple[] = [
  [0.55, 0.1, -0.83],
  [0.36, 0.17, -0.92],
  [0.3, 0.2, -0.93],
  [0.4, 0.135, -0.92],
  [0.42, 0.1, -0.9],
  [0.34, 0.075, -0.94],
];
const FOG = [0.0052, 0.0046, 0.0034, 0.004, 0.0024, 0.0034];

const LAND =
  NOISE +
  /* glsl */ `
uniform float uTime, uSeed; uniform vec3 uSunDir, uTintA; uniform vec4 uSpots[${MAX}]; uniform sampler2D uMoon;
float ridge(float x){
  float t = fract(x), a = pow(max(t / .66, 0.), 1.5), b = pow(max((1. - t) / .34, 0.), 1.2), k = .10, h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * k * .25; // the crest is rounded a touch so it stays clean at any distance
}
float river(float z){ return -34. + sin(z * .021 + uSeed) * 16. + sin(z * .009) * 22.; }
float raw(vec2 p){
#if BIOME == 0
  return smoothstep(9., 13., abs(p.x - river(p.y))) * 1.6 - 1.6;
#elif BIOME == 1
  return vnoise(vec3(p * .012, uSeed)) * 15. + vnoise(vec3(p * .042, uSeed + 4.)) * 4. + square(vnoise(vec3(p * .0045, uSeed + 9.))) * smoothstep(90., 420., length(p + vec2(0., 80.))) * 130. - 4.;
#elif BIOME == 2
  float t = uTime; return sin(p.x * .11 + t * .8 + p.y * .05) * .55 + sin(p.y * .16 - t * 1.05 + p.x * .07) * .42 + sin(p.x * .31 + p.y * .23 + t * 1.6) * .16 + (vnoise(vec3(p * .22, t * .35)) - .5) * .8;
#elif BIOME == 3
  float w1 = vnoise(vec3(p * .011, 1. + uSeed)) * 2.1 + vnoise(vec3(p * .031, 2. + uSeed)) * .38;
  float h = ridge(dot(p, vec2(.0118, .0062)) + w1) * 13. * (.30 + .95 * vnoise(vec3(p * .0085, 4. + uSeed)));
  float w2 = vnoise(vec3(p * .026, 7. + uSeed)) * 1.7; h += ridge(dot(p, vec2(.030, -.016)) + w2) * 2.5;
  h += vnoise(vec3(p * .006, 9. + uSeed)) * 7.;
  #if STYLE > 0
  h = h * .50 + 1.;
  #endif
  return h;
#elif BIOME == 4
  float far = smoothstep(85., 330., length((p - vec2(0., -70.)) * vec2(1., .82))), s = 0., a = .5; vec2 q = p * .0082;
  for (int i = 0; i < 6; i++){ float n = 1. - abs(vnoise(vec3(q, uSeed + float(i))) * 2. - 1.); s += a * n * n; q = mat2(1.6, 1.2, -1.2, 1.6) * q; a *= .48; }
  return far * (s * 150. - 22.) - .2;
#else
  float w = vnoise(vec3(p * .055, 2.)) * 9. + vnoise(vec3(p * .19, 5.)) * 3., d = 1e3; for (int i = 0; i < COUNT; i++) d = min(d, distance(p, uSpots[i].xy));
  float far = smoothstep(210., 420., length(p + vec2(0., 60.))) * square(vnoise(vec3(p * .010, 3.))) * 74.;
  return max(mix(5.5, -3.5, smoothstep(6., 21., d + w - 6.)), far - 7.) + (vnoise(vec3(p * .5, 1.)) - .5) * .9;
#endif
}
float landExact(vec2 p){
  float h = raw(p);
#if BIOME == 1 || BIOME == 3
  // Level ground under each landmark.
  for (int i = 0; i < COUNT; i++) h = mix(uSpots[i].z, h, smoothstep(14., 33., distance(p, uSpots[i].xy)));
#endif
  return h;
}
// Ground that never moves is worked out once, into a texture (see bake). Its texels are finest where visitors stand.
#ifdef BAKED
uniform sampler2D uLand;
vec4 baked(vec2 p){ vec2 q = p - LAND_CENTRE; return textureLod(uLand, .5 + .5 * sign(q) * log(1. + abs(q) / LAND_SOFT) / LAND_LOG, 0.); }
float land(vec2 p){ return baked(p).x; }
#else
float land(vec2 p){ return landExact(p); }
#endif
#if BIOME == 0 || BIOME == 5
#define SEA -.8
#else
#define SEA -1e4
#endif
vec3 stars(vec3 d){
  vec3 i = floor(d * 90.), h = hash33(i); if (h.x > .16) return vec3(0.);
  float a = length(cross(d, normalize(i + .25 + .5 * hash33(i + 7.)))); return exp(-a * a * 1.6e6 / (1. + 2. * h.z)) * (.45 + 5. * pow(max(h.y, 0.), 10.)) * mix(vec3(1., .8, .6), vec3(.7, .85, 1.), h.z);
}
vec3 disc(vec3 c0, vec3 d, vec3 dir, float size, vec3 tint, float veil, vec3 from){
  vec3 x = normalize(cross(vec3(0., 1., 0.), dir)), y = cross(dir, x); vec2 q = vec2(dot(d, x), dot(d, y)) / size; float r2 = dot(q, q);
  if (dot(d, dir) < 0. || r2 > 1.) return c0;
  vec3 m = vec3(q, sqrt(max(1. - r2, 0.))), n = x * q.x + y * q.y - dir * m.z;
  vec3 s = textureLod(uMoon, vec2(atan(m.x, m.z) / 6.2831853 + .5, asin(clamp(m.y, -1., 1.)) / 3.1415927 + .5), 0.).rgb * tint * smoothstep(-.05, .8, dot(n, normalize(from)));
  return mix(c0, c0 * (1. - veil * .35) + s * veil, smoothstep(1., .97, r2));
}
// What the air looks like in a direction. Fog, water and glass all borrow from it.
vec3 haze(vec3 d){
  float up = max(d.y, 0.), s = max(dot(d, uSunDir), 0.); vec3 c;
#if BIOME == 0
  c = mix(mix(vec3(.21, .150, .115), uTintA * vec3(.20, .19, .24), .35), vec3(.034, .056, .092), smoothstep(0., .17, up)); c = mix(c, vec3(.006, .012, .028), smoothstep(.10, .60, up));
  c += vec3(1., .56, .28) * (pow(max(s, 0.), 9.) * .16 + pow(max(s, 0.), 60.) * .22) * mix(vec3(1.), uTintA, .3);
#elif BIOME == 1
  c = mix(vec3(.120, .125, .150) + uTintA * .075, vec3(.045, .060, .105), smoothstep(0., .26, up)); c = mix(c, vec3(.008, .011, .026), smoothstep(.15, .8, up));
  c += mix(vec3(1., .85, .7), uTintA, .45) * (pow(max(s, 0.), 6.) * .24 + pow(max(s, 0.), 50.) * .4);
#elif BIOME == 2
  c = mix(vec3(.30, .40, .40), vec3(.040, .165, .250), smoothstep(0., .20, up)); c = mix(c, vec3(.006, .030, .075), smoothstep(.10, .75, up));
  c += vec3(1., .66, .36) * (pow(max(s, 0.), 7.) * .26 + pow(max(s, 0.), 60.) * .7) * mix(vec3(1.), uTintA, .4);
#elif BIOME == 3
  c = mix(vec3(.80, .40, .185), vec3(.34, .165, .10), smoothstep(0., .22, up)); c = mix(c, vec3(.085, .052, .050), smoothstep(.12, .75, up));
  c += vec3(1., .52, .20) * (pow(max(s, 0.), 5.) * .26 + pow(max(s, 0.), 40.) * .55); c *= mix(vec3(1.), uTintA * 1.25, .30);
#elif BIOME == 4
  c = mix(vec3(.105, .155, .24), vec3(.018, .034, .078), smoothstep(0., .25, up)); c = mix(c, vec3(.004, .007, .020), smoothstep(.15, .7, up));
  c += vec3(.75, .80, 1.) * (pow(max(s, 0.), 10.) * .10 + pow(max(s, 0.), 80.) * .12);
#else
  c = mix(vec3(.60, .30, .205), vec3(.200, .125, .195), smoothstep(0., .20, up)); c = mix(c, vec3(.026, .032, .088), smoothstep(.10, .62, up));
  c += vec3(1., .55, .30) * (pow(max(s, 0.), 6.) * .30 + pow(max(s, 0.), 60.) * .7);
#endif
  return c;
}
// The full sky, with everything that hangs in it.
vec3 heavenIn(vec3 d, float steps){
  vec3 c = haze(d); float s = dot(d, uSunDir), up = max(d.y, 0.);
#if BIOME == 0
  c += stars(d) * smoothstep(.08, .4, up) * .7; c = disc(c, d, normalize(vec3(.30, .34, -.89)), .105, vec3(1., .82, .66), .75, vec3(.9, .2, .35));
#elif BIOME == 1
  c += stars(d) * smoothstep(.10, .4, up); c = disc(c, d, normalize(vec3(.38, .33, -.86)), .19, mix(vec3(.9), uTintA, .5), .42, vec3(.9, -.1, -.1)); c = disc(c, d, normalize(vec3(.02, .43, -.9)), .030, vec3(1.), .8, vec3(.9, .1, .2));
  c += vec3(1., .9, .8) * smoothstep(.9994, .9997, s) * 9.;
#elif BIOME == 2
  float b = fbm(vec3(d.xz / (d.y + .12) * .55 + uTime * .006, 3.)); c = mix(c, vec3(.95, .70, .52) * .46, smoothstep(.50, .78, b) * smoothstep(.02, .20, up) * .65);
  c += vec3(1., .80, .52) * smoothstep(.9991, .9995, s) * 14.; c = disc(c, d, normalize(vec3(-.02, .30, -.93)), .055, vec3(.8, .95, 1.), .55, vec3(.8, .1, -.2));
#elif BIOME == 3
  c = disc(c, d, normalize(vec3(.17, .30, -.92)), .150, vec3(1., .74, .54) * 1.7, .62, uSunDir + vec3(.55, .75, .15)); c = disc(c, d, normalize(vec3(.585, .43, -.80)), .040, vec3(1., .74, .54) * 1.7, .5, uSunDir + vec3(.55, .75, .15));
  c += vec3(1., .74, .42) * smoothstep(.99935, .99965, s) * 16. + vec3(1., .55, .22) * pow(max(s, 0.), 700.) * 2.4;
  c += vec3(1., .5, .22) * smoothstep(.46, .82, fbm(vec3(d.x * 3. + uTime * .012, d.y * 26., 2.))) * exp(-d.y * 7.) * .22 * (.4 + max(s, 0.));
#elif BIOME == 4
  c += stars(d) * smoothstep(.03, .25, up) * 1.2; c = disc(c, d, normalize(vec3(.50, .27, -.82)), .045, vec3(1.1, 1.05, 1.), 1., vec3(-.4, .5, .8));
  // Aurora: curtains of light, sampled at a few heights.
  vec3 au = vec3(0.); if (d.y > .02) for (float i = 0.; i < 14.; i += 14. / steps){ float y = .75 + i * .075; vec2 q = d.xz / (d.y + .10) * y; float w = vnoise(vec3(q * .55, uTime * .05)) * 3.2;
    float fold = 1. - abs(sin(q.x * .85 + q.y * .35 + w + uTime * .04)); if (fold < .35) continue; // too faint to see
    float cur = pow(max(fold, 0.), 9.) * (.45 + vnoise(vec3(q * 5., uTime * .35))); au += cur * mix(vec3(.10, 1., .55), vec3(.42, .25, 1.), i / 13.) * exp(-i * .16); }
  c += au * smoothstep(.02, .16, up) * .62 * 14. / steps;
#elif BIOME == 5
  c += stars(d) * smoothstep(.2, .6, up) * .8; c += vec3(1., .66, .42) * smoothstep(.9990, .9994, s) * 12.;
  // Seen from the ground, the world's own rings are an arch across the sky.
  vec3 q = normalize(vec3(.50, .75, .14)); float a = dot(d, q), e = (a - .02) * 5.2; float bands = .55 + .45 * vnoise(vec3(e * 26., 1., 0.)) - .25 * smoothstep(.45, .7, vnoise(vec3(e * 9., 4., 0.)));
  c += vec3(1., .80, .66) * smoothstep(0., .04, e) * smoothstep(1., .93, e) * (1. - .85 * smoothstep(.02, 0., abs(e - .62))) * bands * .42 * smoothstep(.0, .16, up);
  float b = fbm(vec3(d.x * 2.6 + uTime * .01, d.y * 15., 6.)); c = mix(c, vec3(.95, .50, .38), smoothstep(.48, .80, b) * exp(-up * 6.) * .5);
#endif
  return c;
}
vec3 heaven(vec3 d){ return heavenIn(d, 14.); }
vec3 veil(vec3 c, vec3 rd, float dist, float y){
  float f = 1. - exp(-pow(max(dist * uFog, 0.), 1.25)) * mix(.80, 1., clamp(y * .055, 0., 1.));
  return mix(c, haze(normalize(vec3(rd.x, max(rd.y, 0.), rd.z))), clamp(f, 0., 1.));
}
`.replace('uniform float uTime, uSeed;', 'uniform float uTime, uSeed, uFog, uYaw;');

const FLOOR = {
  vertexShader:
    LAND +
    /* glsl */ `
varying vec3 vW;
void main(){ // The grid is a fan in front of the camera, so its points are densest where they are seen.
  float deep = pow(max(position.y * .5 + .5, 0.), 1.9) * 1400. - 14.; vec2 q = vec2(position.x * (34. + max(deep, 0.) * 1.15), -deep); float c = cos(uYaw), s = sin(uYaw); vec2 p = vec2(q.x * c + q.y * s, -q.x * s + q.y * c) + cameraPosition.xz; float h = max(land(p), SEA); vW = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragmentShader:
    LAND +
    /* glsl */ `
varying vec3 vW;
vec2 track(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return vec2(length(p - a - d * t), t * length(d)); }
vec2 split(vec2 p){ // distance to the nearest and second nearest cell on the ground
  vec2 b = floor(p), f = fract(p); float d1 = 9., d2 = 9.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++){ vec2 g = vec2(x, y); vec2 r = g + hash33(vec3(b + g, uSeed)).xy - f; float d = dot(r, r); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(vec2(d1, d2));
}
vec3 mirror(vec3 rd, vec3 n){ vec3 r = reflect(rd, n); r.y = abs(r.y) + .01; return heavenIn(normalize(r), 7.); }
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz;
#ifdef BAKED
  vec4 here = baked(p); float h0 = here.x; vec3 n = vec3(here.y, 1., here.z);
#else
  float e = .05 + dist * .0025, h0 = land(p); vec3 n = vec3((h0 - land(p + vec2(e, 0.))) / e, 1., (h0 - land(p + vec2(0., e))) / e);
#endif
  float close = exp(-dist * .020); vec3 c;
#if BIOME == 3
  float rp = dot(p, vec2(1.9, .85)) * 2.6 + vnoise(vec3(p * .35, 3.)) * 7.;
  n.xz += vec2(cos(rp) * .9, cos(rp) * .4) * .20 * close; // wind ripples, gone before they alias
#endif
#if BIOME == 1 || BIOME == 3 || BIOME == 4 || BIOME == 5
  n.xz += (vec2(vnoise(vec3(p * 11., 1.)), vnoise(vec3(p * 11., 5.))) - .5) * .30 * close;
#endif
  n = normalize(n); float light = max(dot(n, uSunDir), 0.);
#if BIOME == 1 || BIOME == 3 || BIOME == 4
  light *= here.w;
#endif
#if BIOME == 0
  if (h0 > -1.){
    // Wet streets on a grid, with traffic on them.
    vec2 g = p / 12. + .5, cell = abs(fract(g) - .5) * 12.; float sx = 6. - cell.x, sz = 6. - cell.y, road = max(smoothstep(2.0, 1.7, sx), smoothstep(2.0, 1.7, sz));
    float aa = .04 + dist * .0016;
    c = mix(vec3(.030, .026, .024), vec3(.012, .012, .014), road); c += uTintA * .035 * (1. - road) * vnoise(vec3(p * .5, 1.));
    float puddle = smoothstep(.35, .75, vnoise(vec3(p * .16, 4.))) * road; c += haze(reflect(rd, vec3(0., 1., 0.))) * (.10 + .45 * puddle) * square(1. - abs(rd.y));
    float k = smoothstep(2., 1.4, sx), id = floor(g.x + .5), a = p.y * (mod(id, 2.) < 1. ? 1. : -1.) + uTime * (9. + 6. * hash13(vec3(id, 1., 2.))), lane = smoothstep(.16 + aa, 0., abs(sx - .75));
    float car = smoothstep(.955, .99, vnoise(vec3(a * .55, id * 7., 0.)) * .5 + .52); c += lane * car * k * mix(vec3(1., .16, .05), vec3(1., .86, .62), step(0., fract(g.x) - .5)) * 5.;
    float k2 = smoothstep(2., 1.4, sz), id2 = floor(g.y + .5), a2 = p.x * (mod(id2, 2.) < 1. ? 1. : -1.) + uTime * (8. + 6. * hash13(vec3(id2, 5., 2.))), lane2 = smoothstep(.16 + aa, 0., abs(sz - .75));
    float car2 = smoothstep(.955, .99, vnoise(vec3(a2 * .55, id2 * 7., 9.)) * .5 + .52); c += lane2 * car2 * k2 * mix(vec3(1., .16, .05), vec3(1., .86, .62), step(0., fract(g.y) - .5)) * 5.;
    vec2 lamp = abs(fract(p / 6.) - .5) * 6.; c += uTintA * vec3(1., .72, .45) * exp(-dot(lamp - 3., lamp - 3.) * .9) * .22 * road;
  } else {
    vec3 w = normalize(vec3((vnoise(vec3(p * .8, uTime * .6)) - .5) * .10, 1., (vnoise(vec3(p * .5, uTime * .5 + 5.)) - .5) * .30)); c = haze(reflect(rd, w)) * .8;
    float col = pow(vnoise(vec3(p.x * .55, p.y * .02, uSeed)), 5.); c += col * uTintA * vec3(1., .66, .36) * 2.2 * (.4 + .6 * vnoise(vec3(p.x * 2., p.y * .7 + uTime * 1.5, 2.)));
  }
#elif BIOME == 1
  vec2 k = split(p * .085 + vnoise(vec3(p * .05, 2.)) * .8), j = split(p * .34); float crack = smoothstep(.055, 0., k.y - k.x), fine = smoothstep(.06, 0., j.y - j.x) * close, f = vnoise(vec3(p * .09, 1.)) * .6 + vnoise(vec3(p * 1.7, 2.)) * .4;
  c = mix(vec3(.040, .042, .050), vec3(.155, .150, .160), f); c = mix(c, uTintA * uTintA * .30, smoothstep(.45, .8, vnoise(vec3(p * .03, 7.))) * .6);
  c = c * (light * vec3(1., .86, .72) * 4.2 + haze(vec3(0., 1., 0.)) * 3. + haze(vec3(0., .05, -1.)) * .8 * n.y); float beat = .55 + .45 * sin(uTime * .9 - length(p) * .10);
  c += pow(uTintA, vec3(1.4)) * (crack * 1.1 * beat + fine * .14); for (int i = 0; i < COUNT; i++){ float d = distance(p, uSpots[i].xy); c += uTintA * uTintA * .55 / (1. + d * d * .030); }
#elif BIOME == 2
  float nf = close; n = normalize(n + vec3(vnoise(vec3(p * 1.6, uTime)) - .5, 0., vnoise(vec3(p * 1.6, uTime + 9.)) - .5) * (.10 + .28 * nf)); float fr = .03 + .97 * pow(1. - min(max(dot(n, -rd), 0.), 1.), 5.);
  vec3 deep = mix(vec3(.004, .055, .075), vec3(.015, .20, .21), smoothstep(-.9, 1.1, h0)); c = mix(deep, mirror(rd, n), clamp(fr, 0., 1.));
  c += vec3(1., .76, .48) * pow(max(dot(reflect(rd, n), uSunDir), 0.), 260.) * 4. + uTintA * vec3(.10, .26, .24) * smoothstep(.55, 1.5, h0) * .5;
  for (int i = 0; i < COUNT; i++){ float d = distance(p, uSpots[i].xy), w = sin(d * 1.1 - uTime * 3.) * exp(-d * .10); c += uTintA * (max(w, 0.) * .16 + .55 * exp(-d * d * .018)); }
#elif BIOME == 3
  float tone = vnoise(vec3(p * .05, 2.)) * .6 + vnoise(vec3(p * 7., 2.)) * .4; vec3 sand = mix(vec3(.50, .195, .070), vec3(.72, .345, .135), tone) * mix(vec3(1.), uTintA * 1.2, .25);
  c = sand * (light * vec3(1., .72, .44) * 5.6 + vec3(.115, .062, .050) * (.55 + .45 * n.y)); c += sand * vec3(.9, .42, .2) * pow(max(dot(rd, uSunDir), 0.), 4.) * .28 * (1. - n.y * .5);
  vec3 hs = hash33(floor(vec3(p * 26., 1.))); c += step(.9965, hs.x) * pow(max(dot(reflect(rd, normalize(n + (hs - .5) * .9)), uSunDir), 0.), 12.) * close * 9. * vec3(1., .8, .55) * light;
  float d = 1e3, s = 0., run = 0.; vec2 from = uSpots[0].xy + vec2(-29., 58.);
  #if STYLE == 0
  for (int i = 0; i < COUNT; i++){ vec2 q = track(p, from, uSpots[i].xy); if (q.x < d){ d = q.x; s = run + q.y; } run += length(uSpots[i].xy - from); from = uSpots[i].xy; } // one path through every station
  #elif STYLE == 1
  { vec2 m = (uSpots[0].xy + uSpots[1].xy) * .5 + vec2(0., 12.); vec2 a = track(p, vec2(-46., 26.), m), b = track(p, vec2(64., 20.), m), o = track(p, m, m + vec2(6., -300.)); d = a.x; s = a.y; if (b.x < d){ d = b.x; s = b.y; } if (o.x < d){ d = o.x; s = 78. + o.y; } } // two paths become one
  #else
  { float z = p.y, x = 18. + (vnoise(vec3(z * .05, 1., 1.)) - .5) * 34. + (vnoise(vec3(z * .31, 2., 1.)) - .5) * 6.; d = abs(p.x - x) * .8; s = -z; float gap = smoothstep(1.6 + dist * .003, .4, d); c *= 1. - .93 * gap; } // the ground itself has split
  #endif
  float w = .10 + dist * .0022, f = fract((s - uTime * 17.) / 31.), pulse = pow(max(f, 0.), 9.) + pow(max(f, 0.), 2.5) * .10; vec3 beam = STYLE == 2 ? vec3(1., .32, .10) : vec3(.35, .85, 1.);
  c += beam * (exp(-d * d / (w * w)) * (pulse * 13. + .10) + exp(-d * .55) * pulse * .55);
#elif BIOME == 4
  float mount = smoothstep(.0, 2.5, h0), snow = smoothstep(.42, .72, n.y + (vnoise(vec3(p * .12, 3.)) - .5) * .3);
  vec3 rock = mix(vec3(.060, .068, .085), vec3(.70, .79, .92), snow), moon = vec3(.55, .68, .95), au = vec3(.12, .75, .45) * (.12 + .10 * sin(uTime * .3 + p.x * .01));
  vec3 hill = rock * (light * moon * 1.5 + max(dot(n, normalize(vec3(-.4, .6, .7))), 0.) * moon * .20 + au * .55 + vec3(.012, .018, .035));
  vec2 k = split(p * .052 + vnoise(vec3(p * .06, 2.)) * .7), j = split(p * .19 + 4.); float crack = smoothstep(.030, 0., k.y - k.x), fine = smoothstep(.028, 0., j.y - j.x) * .5, dustSnow = smoothstep(.52, .74, fbm(vec3(p * .045, 8.)));
  if (mount < 1.){ vec3 rn = normalize(vec3((vnoise(vec3(p * .7, 1.)) - .5) * .035, 1., (vnoise(vec3(p * .7, 6.)) - .5) * .035)); vec3 ice = vec3(.006, .028, .050) + mirror(rd, rn) * (.22 + .75 * pow(max(1. - abs(rd.y), 0.), 4.)); ice += vec3(.20, .52, .66) * (crack * .55 + fine * .16) * (.35 + close);
  ice = mix(ice, vec3(.30, .40, .54) * .42 + au * .3, dustSnow * .75); for (int i = 0; i < COUNT; i++){ float d = distance(p, uSpots[i].xy); ice += uTintA * uTintA * (.60 / (1. + d * d * .045)) * (.5 + crack * 3.); }
  c = mix(ice, hill, mount); } else c = hill;
#else
  if (h0 > SEA){
    float f = vnoise(vec3(p * .35, 2.)) * .6 + vnoise(vec3(p * 3., 2.)) * .4, wet = smoothstep(1.2, -.6, h0); vec3 rock = mix(vec3(.13, .085, .080), vec3(.46, .30, .25), f); rock = mix(rock, vec3(.10, .14, .075), smoothstep(.72, .92, n.y) * smoothstep(1.4, 3., h0) * .8);
    c = rock * (1. - .6 * wet) * (light * vec3(1., .62, .42) * 4.6 + vec3(.20, .15, .19) * (.4 + .6 * n.y));
  } else {
    vec3 w = normalize(vec3((vnoise(vec3(p * vec2(.35, .8), uTime * .5)) - .5) * .13, 1., (vnoise(vec3(p * vec2(.5, 1.1), uTime * .6 + 5.)) - .5) * .13)); float fr = .06 + .94 * pow(1. - min(max(dot(w, -rd), 0.), 1.), 4.);
    c = mix(vec3(.018, .055, .070), mirror(rd, w), fr); c += vec3(1., .60, .36) * pow(max(dot(reflect(rd, w), uSunDir), 0.), 240.) * 8.;
    float foam = smoothstep(-2.4, -.8, h0) * smoothstep(.45, .8, vnoise(vec3(p * .9, uTime * .4)) + .35 * sin(h0 * 5. + uTime * 1.4)); c += foam * vec3(.55, .42, .38) * .6;
    for (int i = 0; i < COUNT; i++){ vec2 q = p - uSpots[i].xy; vec2 v = normalize(cameraPosition.xz - uSpots[i].xy); float al = dot(q, v), ac = abs(dot(q, vec2(-v.y, v.x))); if (al > 0.) c += uSpots[i].w * vec3(1., .72, .46) * exp(-ac * ac * .5) * exp(-al * .025) * (.25 + vnoise(vec3(p * vec2(.6, 2.), uTime))) * .5; }
  }
#endif
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`,
};

// Height, slope and sunlight of the ground, for one texel at a time.
const BAKE = {
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader:
    LAND +
    /* glsl */ `varying vec2 vUv;
void main(){
  vec2 u = vUv * 2. - 1., q = sign(u) * LAND_SOFT * (exp(abs(u) * LAND_LOG) - 1.), p = q + LAND_CENTRE;
  float e = max(.05, (LAND_SOFT + max(abs(q.x), abs(q.y))) * LAND_LOG / LAND_SIZE), h0 = landExact(p), t = .5, sh = 1.;
  for (int i = 0; i < SHADOW; i++){ vec3 s = vec3(p.x, h0 + .12, p.y) + uSunDir * t; float g = s.y - landExact(s.xz); sh = min(sh, .5 + g * 9. / t); if (sh < 0.) break; t += clamp(g * 2.4, .7, 9.); }
  gl_FragColor = vec4(h0, (h0 - landExact(p + vec2(e, 0.))) / e, (h0 - landExact(p + vec2(0., e))) / e, smoothstep(0., 1., sh));
}`,
};

const SKYDOME = {
  vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader:
    LAND +
    /* glsl */ `varying vec3 vW; void main(){ gl_FragColor = vec4(heaven(normalize(vW - cameraPosition)), 1.); }`,
};

// Everything that stands on the ground. aA: position and turn. aB: size and tone.
const THING_VERT =
  LAND +
  /* glsl */ `
attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; varying vec3 vN, vW, vP, vTint; varying vec4 vS;
void main(){
  float c = cos(aA.w), s = sin(aA.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 q = position * aB.xyz, m = normal / aB.xyz;
#if THING == 2
  float w = uTime * 1.6 + aB.w * 30.; vec3 k = normalize(position); float bulge = sin(k.y * 4. + w) * .045 + sin(k.x * 5. - w * 1.2) * .035; q *= 1. + bulge; m = normalize(m + vec3(cos(k.x * 5. - w * 1.2) * .16, -cos(k.y * 4. + w) * .16, 0.));
  vec3 at = aA.xyz; at.y += sin(uTime * .7 + aB.w * 20.) * aB.x * .12; if (aB.x < 2.){ float rise = fract(uTime * (.018 + .03 * aB.w) + aB.w * 7.); at.y = mix(-2., 58., rise); q *= smoothstep(0., .1, rise) * smoothstep(1., .8, rise); }
#elif THING == 1
  float lean = (aB.w - .5) * .5; q.x += q.y * lean * step(aB.w, .97); vec3 at = aA.xyz; at.y += max(land(aA.xz), -1.) - aB.y * .06;
#else
  vec3 at = aA.xyz;
#endif
  vN = normalize(R * m); vP = position; vS = aB; vTint = aC; vW = at + R * q; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const THING_FRAG =
  LAND +
  /* glsl */ `
varying vec3 vN, vW, vP, vTint; varying vec4 vS;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), c; float side = 1. - abs(dot(n, rd));
#if THING == 0
  // A tower: dark glass, lit floors, a beacon on top.
  bool roof = n.y > .5; vec2 uv = vec2(abs(n.x) > .5 ? vW.z : vW.x, vW.y); float mark = step(.99, vS.w);
  vec2 g = uv / vec2(.62, 1.0), id = floor(g), f = fract(g); float r = hash13(vec3(id, floor(vS.w * 997. + .5))), fade = clamp(1.15 - dist * .0070, 0., 1.);
  float on = step(.66 - .24 * vS.w, r) * step(.10, f.x) * step(f.x, .90) * step(.22, f.y) * step(f.y, .80); float flick = .85 + .15 * step(.03, fract(r * 91. + uTime * .06));
  vec3 lampCol = mix(vec3(1., .58, .26), vec3(1., .82, .60), fract(r * 7.)); lampCol = mix(lampCol, vec3(.55, .80, 1.), step(.90, fract(r * 13.)));
  float avg = .24 * (.34 + .24 * vS.w); c = vec3(.016, .017, .022) + haze(reflect(rd, n)) * (.10 + .5 * pow(max(side, 0.), 3.));
  if (!roof) c += lampCol * mix(vTint, vec3(1.), .80) * mix(avg, on * flick * (.35 + 1.5 * fract(r * 31.)), fade) * (.75 + .25 * mark);
  float top = vS.y * (.5 - vP.y); float edge = smoothstep(.55, .15, top) * (1. - float(roof)); c += mix(vTint, vec3(1., .8, .5), .15) * edge * (.10 + mark * 4.);
  if (mark > .5 && !roof){ vec2 q = abs(vP.xz) * 2.; float corner = smoothstep(.93, .97, max(min(q.x, q.y), 0.)); c += mix(vTint, vec3(1., .8, .5), .15) * corner * 1.1; float band = smoothstep(.985, 1., sin(vW.y * .42 - uTime * 1.2)); c += mix(vTint, vec3(1.), .3) * band * 1.2; }
  c += vec3(1., .10, .04) * float(roof) * step(.80, vS.w) * exp(-dot(vP.xz, vP.xz) * 60.) * pow(.5 + .5 * sin(uTime * 2.2 + vS.w * 50.), 8.) * 2.5;
#elif THING == 1
  // A crystal: light bends through it and collects at the edges.
  vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(fn, rd) > 0.) fn = -fn; float fr = .05 + .95 * pow(1. - min(max(dot(fn, -rd), 0.), 1.), 4.), y = vP.y; vec3 in1 = refract(rd, fn, 1. / 1.45), t2 = pow(vTint, vec3(1.35)) + .03;
  vec3 back = haze(normalize(vec3(in1.x, abs(in1.y) + .05, in1.z))); float veins = pow(vnoise(vW * vec3(.7, .35, .7) + fn * 2.), 3.); float big = step(.97, vS.w);
  c = back * mix(vec3(1.), vTint, .75) * .75 + t2 * (.10 + .55 * smoothstep(.75, 0., y) + veins * 1.6) * (.45 + big * .9) + t2 * big * .5 * pow(.5 + .5 * sin(uTime * 1.1 - y * 7.), 6.);
  c = mix(c, haze(reflect(rd, fn)) * 1.4, fr); c += vec3(1., .92, .85) * (pow(max(dot(reflect(rd, fn), uSunDir), 0.), 40.) * 3.5 + square(max(dot(fn, uSunDir), 0.)) * .22);
  vec3 b = fwidth(fn); c += mix(vTint, vec3(1.), .5) * smoothstep(.05, .5, length(b)) * .5;
#elif THING == 2
  // A drop: the whole sky, upside down, inside it.
  float fr = .03 + .97 * pow(1. - min(max(dot(n, -rd), 0.), 1.), 4.); vec3 t = refract(rd, n, 1. / 1.33); vec3 inside = heaven(normalize(vec3(-t.x, -t.y * .9 + .10, t.z))); vec3 r = reflect(rd, n); r.y = abs(r.y);
  c = mix(inside * mix(vec3(1.), vTint, .35) * .95 + vTint * vec3(.02, .06, .07), heaven(normalize(r)), fr); float big = step(2., vS.x), core = pow(max(dot(n, -rd), 0.), 26.);
  c += vTint * big * core * (.9 + .5 * sin(uTime * 2.4 + vS.w * 9.)); c += vec3(1., .9, .8) * pow(max(dot(reflect(rd, n), uSunDir), 0.), 180.) * 8.;
#elif THING == 3
  // A standing slab with a strip of light near its top.
  c = vec3(.030, .021, .018) * (.6 + vnoise(vW * 1.4)) + haze(vec3(0., .1, -1.)) * max(dot(n, uSunDir), 0.) * .5; c += haze(normalize(vec3(rd.x, .1, rd.z))) * pow(max(side, 0.), 4.) * .6;
  float y = vS.y * (.5 - vP.y), beat = pow(.5 + .5 * sin(uTime * 3.4 - vS.w * 1.4), 6.); c += vTint * smoothstep(.10, .02, abs(y - 1.6)) * (2. + 10. * beat);
#else
  // A lighthouse: painted stone under a burning lamp.
  float y = vP.y + .5; c = mix(vec3(.75, .60, .54), vTint * .62, step(.5, fract(y * 2.5 + .1))) * (.10 + 1.5 * max(dot(n, uSunDir), 0.) + .28 * max(dot(n, normalize(vec3(-.3, .3, .9))), 0.)); c *= .85 + .15 * vnoise(vW * 2.);
  c = mix(c, vec3(.05), step(.875, y)); if (y > .895 && y < .965) c = vTint * vec3(1., .8, .55) * 9.; float win = step(abs(vP.x), .045) * step(.45, fract(y * 5.)) * step(fract(y * 5.), .58) * step(y, .8) * step(0., n.z); c = mix(c, vec3(1., .72, .36) * 2., win);
#endif
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`;

function gem() {
  // a six-sided crystal with an off-centre tip
  const g: THREE.BufferGeometry = new THREE.CylinderGeometry(0.36, 0.5, 0.72, 6, 1).translate(0, 0.36, 0),
    tip = new THREE.ConeGeometry(0.36, 0.28, 6, 1).translate(0, 0.86, 0),
    p = [],
    n = [];
  for (const x of [g.toNonIndexed(), tip.toNonIndexed()]) {
    p.push(...x.attributes.position.array);
    n.push(...x.attributes.normal.array);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
}

const LAND_SOFT = 120; // metres around the centre where the baked ground is sharpest
const LAND_REACH = 1700;
const TILES = 4; // the bake is cut into this many squares each way, one per frame

const grids = new Map<number, THREE.BufferGeometry>();
const shared = new Set<THREE.BufferGeometry>(); // geometry that outlives any one ground
/** The floor's grid of points. Every ground bends the same grid in its shader, so it is only built once. */
function grid(seg: number) {
  if (!grids.has(seg)) {
    const g = new THREE.PlaneGeometry(2, 2, seg, seg);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    grids.set(seg, g);
    shared.add(g);
  }
  return grids.get(seg)!;
}
const dome = new THREE.SphereGeometry(3000, 48, 32);
shared.add(dome);

type GLSL = { vertexShader: string; fragmentShader: string };
export interface Landmark {
  x: number;
  z: number;
  top: number;
}
/** Something standing on the ground. */
interface Thing {
  at: Triple;
  size: Triple;
  turn?: number;
  tone: number;
  tint: THREE.Color;
}
interface Plan {
  spots: { name: string; at?: Triple }[];
  /** One colour for each spot, or one for all of them. */
  tints: string[];
  seed?: number;
  style?: number;
  small?: boolean;
  folk?: Folk[];
}

export class Ground {
  /** Settles when this ground can be shown without a pause. */
  ready?: Promise<void>;
  settled = false;
  baked = false;
  biome: number;
  high: boolean;
  town: boolean;
  random: () => number;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  spots: Landmark[];
  uniforms: Record<string, THREE.IUniform>;
  colours: THREE.Color[];
  /** The whole place, then a view for each landmark. */
  views: View[];
  tops: THREE.Vector3[];
  life: Life;
  eye: THREE.Vector3;
  aim: THREE.Vector3;
  /** A view that takes over from the landmarks, as when listening to someone. */
  focus: View | null = null;
  low = 1;
  pixels = 400;
  shards?: Shaded;
  private defines: Record<string, string | number>;
  private beams?: THREE.Object3D[];
  private bakeTarget?: THREE.WebGLRenderTarget;
  private bakeScene?: THREE.Scene;

  constructor(
    worldKey: string,
    { spots, tints, seed = 0, style = 0, small = false, folk = [] }: Plan,
    moon: THREE.Texture,
    high: boolean,
  ) {
    const biome = (this.biome = KINDS[worldKey]),
      n = spots.length;
    this.random = () => {
      seed = (seed * 16807 + 11) % 2147483647;
      return (seed & 0xfffff) / 0xfffff;
    };
    const start = seed;
    seed = seed * 7919 + 77;
    this.high = high;
    this.town = small;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.3, 4000);
    this.spots = spots.map((s, i) => {
      if (s.at) return { x: s.at[0], z: s.at[1], top: s.at[2] };
      const side = i - (n - 1) / 2,
        x = side * (biome === 5 ? 36 : 27) + 14,
        z = -66 - (i % 2) * 30 - Math.abs(side) * 4;
      return { x, z, top: [small ? 40 : 66, 25, 23, 21, 22, 27][biome] - (i % 3) * 3 };
    });
    const base = [0, 5, 0, 5, 0, 5][biome];
    this.uniforms = {
      uTime: { value: 0 },
      uYaw: { value: 0 },
      uSeed: { value: start },
      uFog: { value: FOG[biome] },
      uSunDir: { value: new THREE.Vector3(...SUN[biome]).normalize() },
      uMoon: { value: moon },
      uTintA: { value: new THREE.Color(tints[0]).convertSRGBToLinear().lerp(new THREE.Color(1, 1, 1), 0.12) },
      uSpots: {
        value: Array.from({ length: MAX }, (_, i) =>
          this.spots[i]
            ? new THREE.Vector4(this.spots[i].x, this.spots[i].z, base, 1)
            : new THREE.Vector4(0, 9999, 0, 0),
        ),
      },
    };
    this.defines = { BIOME: biome, COUNT: n, STYLE: style, SHADOW: high ? 24 : 12 };
    if (biome !== 0 && biome !== 2) this.setUpBake(high ? 2048 : 1024); // city streets are flat, and the sea never keeps still
    const floor = new THREE.Mesh(grid(high ? 560 : 300), this.material(FLOOR, { side: THREE.DoubleSide }));
    const sky = new THREE.Mesh(dome, this.material(SKYDOME, { side: THREE.BackSide, depthWrite: false }));
    floor.frustumCulled = false;
    // Things first, then the floor, then the sky, so nothing is shaded and then painted over.
    floor.renderOrder = 1;
    sky.renderOrder = 2;
    this.scene.add(floor, sky);
    this.colours = tints.map((t) => new THREE.Color(t).convertSRGBToLinear());
    this.views = [this.wide(), ...this.spots.map((s, i) => this.closeUp(s, i))];
    this.tops = this.spots.map((s) => new THREE.Vector3(s.x, s.top + 1.4, s.z));
    [this.city, this.crystals, this.drops, this.slabs, this.ice, this.coast][biome].call(this);
    if (biome === 3 || biome === 4) this.wind(high ? 2400 : 800);
    this.life = new Life(this, worldKey, folk, LAND);
    this.eye = this.views[0].eye.clone();
    this.aim = this.views[0].aim.clone();
  }

  private setUpBake(size: number) {
    this.bakeTarget = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
    const float = (n: number) => n.toFixed(6);
    Object.assign(this.defines, {
      LAND_CENTRE: 'vec2(12., -35.)',
      LAND_SOFT: float(LAND_SOFT),
      LAND_LOG: float(Math.log(1 + LAND_REACH / LAND_SOFT)),
      LAND_SIZE: float(size / 2),
    });
    const material = this.material(BAKE, { depthTest: false, depthWrite: false });
    this.bakeScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    this.bakeScene.add(quad);
    this.uniforms.uLand = { value: this.bakeTarget.texture };
    this.defines.BAKED = 1; // from here on, materials read the texture
  }

  /** Compile every shader here without holding up the page. */
  compile(renderer: THREE.WebGLRenderer) {
    const all = [renderer.compileAsync(this.scene, this.camera)];
    if (this.bakeScene) all.push(renderer.compileAsync(this.bakeScene, this.camera));
    return Promise.all(all);
  }

  /** Work out the shape of the ground, a square at a time. */
  bake(renderer: THREE.WebGLRenderer): (() => void)[] {
    this.baked = true;
    const target = this.bakeTarget,
      scene = this.bakeScene;
    if (!target || !scene) return [];
    const size = target.width / TILES;
    return Array.from({ length: TILES * TILES }, (_, i) => () => {
      target.scissorTest = true;
      target.scissor.set((i % TILES) * size, Math.floor(i / TILES) * size, size, size);
      renderer.setRenderTarget(target);
      renderer.render(scene, this.camera);
      renderer.setRenderTarget(null);
    });
  }

  material(shader: GLSL, extra: THREE.ShaderMaterialParameters = {}, defines: Record<string, string | number> = {}) {
    return new THREE.ShaderMaterial({
      ...shader,
      uniforms: this.uniforms,
      defines: { ...this.defines, ...defines },
      ...extra,
    });
  }

  // Camera positions: one that takes in everything, then one for each landmark.
  private wide(): View {
    const b = this.biome,
      y = [this.town ? 30 : 40, 25, 15, 23.5, 12, 17][b],
      z = [34, 22, 16, 9, 12, 26][b] + Math.max(0, this.spots.length - 4) * 7;
    return {
      eye: new THREE.Vector3(2, y, z),
      aim: new THREE.Vector3(
        b === 3 ? 18 : 12 - Math.max(0, this.spots.length - 3) * 5,
        [27, 14, 13, 19.5, 17, 17][b],
        -92,
      ),
    };
  }
  private closeUp(s: Landmark, i: number): View {
    const b = this.biome,
      back = [44, 35, 34, 42, 35, 39][b],
      side = (i % 2 ? 1 : -1) * [15, 8, 8, 9, 9, 11][b];
    return {
      eye: new THREE.Vector3(s.x + side, [s.top * 0.62, 17, 9, 24, 8, 12][b], s.z + back),
      aim: new THREE.Vector3(s.x, s.top * [0.74, 0.53, 0.52, 0.64, 0.5, 0.57][b], s.z),
    };
  }
  /** Is this point in the way of a camera, or between a camera and its landmark? */
  blocks(x: number, z: number, room: number) {
    const near = (a: { x: number; z: number }, b: { x: number; z: number }) => {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < room;
    };
    return this.views.slice(1).some((v, i) => near(v.eye, this.spots[i])) || near(this.views[0].eye, { x: 12, z: -20 });
  }

  private add(geometry: THREE.BufferGeometry, things: Thing[], kind: number): Shaded {
    const g = new THREE.InstancedBufferGeometry();
    g.index = geometry.index;
    g.setAttribute('position', geometry.attributes.position);
    g.setAttribute('normal', geometry.attributes.normal);
    const a: number[] = [],
      b: number[] = [],
      c: number[] = [];
    for (const t of things) {
      a.push(...t.at, t.turn || 0);
      b.push(...t.size, t.tone);
      c.push(t.tint.r, t.tint.g, t.tint.b);
    }
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(b), 4));
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(c), 3));
    g.instanceCount = things.length;
    const m = new THREE.Mesh(
      g,
      this.material({ vertexShader: THING_VERT, fragmentShader: THING_FRAG }, {}, { THING: kind }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }

  private city() {
    const R = this.random,
      things: Thing[] = [],
      seed = this.uniforms.uSeed.value,
      river = (z: number) => -34 + Math.sin(z * 0.021 + seed) * 16 + Math.sin(z * 0.009) * 22,
      reach = this.high ? 30 : 20;
    for (let i = -reach; i <= reach; i++)
      for (let j = -46; j <= 5; j++) {
        const x = i * 12,
          z = j * 12; // blocks sit between the streets
        if (Math.abs(x - river(z)) < 19 || this.spots.some((s) => Math.hypot(x - s.x, z - s.z) < 11)) continue;
        const pull = Math.max(...this.spots.map((s) => Math.exp(-Math.hypot(x - s.x, z - s.z) / 46))),
          far = Math.min(1, Math.hypot(x, z + 80) / 420),
          count = R() < 0.55 ? 1 : 2,
          clear = this.blocks(x, z, 13);
        for (let k = 0; k < count; k++) {
          let h =
            (this.town ? 4 : 7) +
            R() ** 2.4 * (this.town ? 16 : 34) +
            pull * (this.town ? 12 : 26) * R() +
            (R() > 0.965 ? 24 : 0) * (this.town ? 0.4 : 1) +
            far * R() * 16;
          if (clear) h = Math.min(h, this.town ? 7 : 11);
          const w = count === 1 ? 5.4 + R() * 2.2 : 3.1 + R() * 0.8,
            off = count === 1 ? 0 : k ? 2 : -2;
          things.push({
            at: [x + off, h / 2 - 0.2, z + (count === 1 ? 0 : R() * 2 - 1)],
            size: [w, h, count === 1 ? w * (0.8 + R() * 0.2) : 6.8],
            tone: R() * 0.98,
            tint: this.colours[0],
          });
          if (h > 34 && !clear)
            things.push({
              at: [x + off, h + 2.4, z],
              size: [w * 0.55, 5.4, w * 0.5],
              tone: R() * 0.98,
              tint: this.colours[0],
            });
        }
      }
    this.spots.forEach((s, i) => {
      // each landmark steps inward as it climbs
      const tint = this.colours[i % this.colours.length],
        w = this.town ? 6.4 : 8.4;
      [
        [1, 0, 0.52],
        [0.76, 0.52, 0.8],
        [0.5, 0.8, 1],
      ].forEach(([k, a, b]) =>
        things.push({ at: [s.x, (s.top * (a + b)) / 2, s.z], size: [w * k, s.top * (b - a), w * k], tone: 1, tint }),
      );
    });
    this.add(new THREE.BoxGeometry(1, 1, 1), things, 0);
    this.traffic(this.high ? 520 : 200);
  }
  private traffic(count: number) {
    // lights moving between the towers
    const p = new Float32Array(count * 3).map(() => this.random()),
      g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(
      g,
      this.material(
        {
          vertexShader:
            LAND +
            `varying vec3 vC; void main(){ vec3 s = position; float lane = floor(s.y * 7.), dir = mod(lane, 2.) < 1. ? 1. : -1., cross = step(4., lane); float a = fract(s.x + uTime * (.012 + .010 * hash13(vec3(lane, 1., 1.))) * dir) * 520. - 260.; float b = floor((s.z - .5) * 9.) * 24. + 6.;
  vec3 w = mix(vec3(a, 14. + lane * 5. + s.z * 2., b - 100.), vec3(b + 6., 12. + lane * 4. + s.z * 2., a - 130.), cross); vC = mix(vec3(1., .18, .06), vec3(1., .85, .62), step(.0, dir)); vec4 m = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(260. / -m.z, 1.5, 9.); vC *= exp(-max(-m.z - 40., 0.) * .006); }`,
          fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-d * d * 5.) * 2.2, 1.); }`,
        },
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      ),
    );
    m.frustumCulled = false;
    this.scene.add(m);
  }

  private crystals() {
    const R = this.random,
      things: Thing[] = [],
      tint = this.colours[0],
      pale = tint.clone().lerp(new THREE.Color(1, 1, 1), 0.45);
    for (let i = 0; i < (this.high ? 900 : 350); i++) {
      const a = R() * Math.PI * 2,
        r = 12 + R() ** 0.7 * 330,
        x = Math.cos(a) * r + 10,
        z = Math.sin(a) * r - 90,
        h = (1.4 + R() ** 5 * 26) * (0.7 + r / 330);
      if (this.blocks(x, z, 7 + h * 0.2) || this.spots.some((s) => Math.hypot(x - s.x, z - s.z) < 6)) continue;
      for (let k = 0; k < 2 + R() * 3; k++)
        things.push({
          at: [x + (R() - 0.5) * h * 0.5, 0, z + (R() - 0.5) * h * 0.5],
          turn: R() * 6,
          size: [h * 0.24, h * (0.5 + R() * 0.6), h * 0.24],
          tone: R() * 0.96,
          tint: R() < 0.7 ? tint : pale,
        });
    }
    for (const s of this.spots) {
      const h = s.top - 4.2;
      things.push({ at: [s.x, 0, s.z], turn: R() * 6, size: [h * 0.33, h, h * 0.33], tone: 1, tint });
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.28 + R(),
          q = 3 + R() * 2.4,
          hh = h * (0.16 + R() * 0.3);
        things.push({
          at: [s.x + Math.cos(a) * q, 0, s.z + Math.sin(a) * q],
          turn: R() * 6,
          size: [hh * 0.32, hh, hh * 0.32],
          tone: R() * 0.9,
          tint: k % 3 ? tint : pale,
        });
      }
    }
    this.shards = this.add(gem(), things, 1);
  }

  private drops() {
    const R = this.random,
      things = this.spots.map((s, i): Thing => ({
        at: [s.x, s.top - 7.6, s.z],
        size: [6.2, 6.6, 6.2],
        tone: i / 9,
        tint: this.colours[i % this.colours.length],
      }));
    for (let i = 0; i < (this.high ? 320 : 120); i++) {
      const r = 0.18 + R() ** 4 * 1.5;
      things.push({
        at: [(R() - 0.5) * 230 + 12, 0, -R() * 230 + 4],
        size: [r, r * 1.08, r],
        tone: R(),
        tint: this.colours[0],
      });
    }
    this.add(new THREE.SphereGeometry(1, 48, 32), things, 2);
  }

  private slabs() {
    const beam = new THREE.Color(0.35, 0.85, 1),
      ember = new THREE.Color(1, 0.36, 0.12);
    this.add(
      new THREE.BoxGeometry(1, 1, 1),
      this.spots.map((s, i) => {
        const w = 1.5 + i * 0.7,
          h = s.top + 30;
        return {
          at: [s.x, s.top - h / 2, s.z],
          turn: 0.35 - i * 0.3,
          size: [w, h, w * 0.42],
          tone: i,
          tint: this.defines.STYLE === 2 ? ember : beam,
        };
      }),
      3,
    );
  }

  private ice() {
    const R = this.random,
      things: Thing[] = [],
      tint = this.colours[0],
      pale = new THREE.Color(0.8, 0.92, 1);
    for (const s of this.spots) {
      things.push({ at: [s.x, 0, s.z], turn: 0.4, size: [6.4, s.top, 6.4], tone: 1, tint });
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * 6.28 + R() * 0.3,
          q = 9 + R() * 3,
          h = 2 + R() * 5;
        things.push({
          at: [s.x + Math.cos(a) * q, 0, s.z + Math.sin(a) * q],
          turn: R() * 6,
          size: [h * 0.4, h, h * 0.4],
          tone: R() * 0.9,
          tint: pale,
        });
      }
    }
    for (let i = 0; i < 130; i++) {
      const x = (R() - 0.5) * 300,
        z = -R() * 260 - 20,
        h = 1 + R() ** 3 * 8;
      if (!this.blocks(x, z, 9))
        things.push({ at: [x, 0, z], turn: R() * 6, size: [h * 0.6, h, h * 0.6], tone: R() * 0.9, tint: pale });
    }
    this.shards = this.add(gem(), things, 1);
  }

  private coast() {
    const tower = new THREE.LatheGeometry(
      [
        [0, -0.5],
        [0.5, -0.5],
        [0.4, 0.0],
        [0.33, 0.36],
        [0.46, 0.37],
        [0.46, 0.392],
        [0.3, 0.394],
        [0.3, 0.466],
        [0.4, 0.468],
        [0, 0.5],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      28,
    );
    tower.computeVertexNormals();
    this.add(
      tower,
      this.spots.map((s, i) => ({
        at: [s.x, (s.top + 4) / 2, s.z],
        size: [6.4, s.top - 4, 6.4],
        tone: i / 5,
        tint: this.colours[i % this.colours.length],
      })),
      4,
    );
    const cone = new THREE.CylinderGeometry(0.35, 13, 150, 24, 1, true).rotateZ(Math.PI / 2).translate(75, 0, 0); // narrow end at the lamp
    cone.scale(-1, 1, 1);
    cone.scale(-1, 1, 1);
    this.beams = this.spots.map((s, i) => {
      const m = new THREE.Mesh(
        cone,
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uC: { value: this.colours[i % this.colours.length] } },
          vertexShader:
            'varying float vX; varying vec3 vN, vV; void main(){ vX = position.x / 150.; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
          fragmentShader:
            'varying float vX; varying vec3 vN, vV; uniform vec3 uC; void main(){ float a = pow(abs(dot(vN, vV)), 1.6) * pow(max(1. - vX, 0.), 2.2) / (.25 + vX * 3.); gl_FragColor = vec4(uC * vec3(1., .85, .65) * a * .34, 1.); }',
        }),
      );
      const h = s.top - 4;
      m.position.set(s.x, 4 + h * 0.93, s.z);
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    });
  }

  private wind(count: number) {
    const p = new Float32Array(count * 6),
      e = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const a = [Math.random(), Math.random(), Math.random()];
      p.set(a, i * 6);
      p.set(a, i * 6 + 3);
      e[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.BufferAttribute(p, 3))
      .setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
    const m = new THREE.LineSegments(
      g,
      this.material(
        {
          vertexShader:
            LAND +
            `attribute float aEnd; varying float vA; void main(){ vec3 s = position; float sp = 10. + 16. * s.y; vec2 p = vec2(mod(s.x * 130. + uTime * sp, 130.) - aEnd * (.5 + s.y * 1.3) - 62. + cameraPosition.x, cameraPosition.z - 12. - s.z * 120.);
  float y = land(p) + .15 + pow(max(s.y, 0.), 3.) * 5. + sin(uTime * 2. + s.x * 60.) * .2; vA = (1. - s.y * .8) * (1. - aEnd); gl_Position = projectionMatrix * viewMatrix * vec4(p.x, y, p.y, 1.); }`,
          fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4((BIOME == 3 ? vec3(1., .55, .25) : vec3(.55, .75, 1.) * .5) * vA * .30, 1.); }`,
        },
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      ),
    );
    m.frustumCulled = false;
    this.scene.add(m);
  }

  /** at: 0 for the whole place, 1 and up for a landmark. drop: 1 while still falling out of the sky. */
  update(
    time: number,
    dt: number,
    at: number,
    look: { yaw: number; pitch: number },
    drop: number,
    tall: boolean,
    snap: boolean,
  ) {
    this.uniforms.uTime.value = time;
    this.uniforms.uPx.value = this.pixels;
    const v = this.focus || this.views[at] || this.views[0],
      k = snap ? 1 : 1 - Math.exp(-dt * (this.focus ? 1.9 : 1.55));
    this.eye.lerp(v.eye, k);
    this.aim.lerp(v.aim, k);
    const c = this.camera,
      sway = snap ? 0 : 1,
      away = this.eye.clone().sub(this.aim),
      yaw = look.yaw * 0.9,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    c.position.set(this.aim.x + away.x * cos + away.z * sin, this.eye.y, this.aim.z - away.x * sin + away.z * cos);
    if (tall) c.position.add(away.setY(0).multiplyScalar(this.focus ? 0.12 : at ? 0.55 : 0.2));
    c.position.x += Math.sin(time * 0.05) * (this.focus ? 0.25 : 1.3) * sway;
    c.position.y += Math.sin(time * 0.11) * (this.focus ? 0.1 : 0.35) * sway + drop * 46 + look.pitch * 12;
    this.low += ((this.focus ? 0 : 1) - this.low) * k;
    c.position.y = Math.max(c.position.y, [6, 14, 5, 21, 3, 5][this.biome] * this.low);
    c.lookAt(this.aim.x, this.aim.y - drop * 12, this.aim.z);
    this.uniforms.uYaw.value = Math.atan2(c.position.x - this.aim.x, c.position.z - this.aim.z);
    if (this.beams)
      this.beams.forEach((b, i) => {
        b.rotation.y = -time * (0.32 + i * 0.05) - i * 2.1 - 0.6;
      });
  }
  dispose() {
    this.bakeTarget?.dispose();
    for (const root of [this.scene, this.bakeScene])
      root?.traverse((o) => {
        const { geometry, material } = o as Partial<THREE.Mesh>;
        if (geometry && !shared.has(geometry)) geometry.dispose();
        (material as THREE.Material | undefined)?.dispose();
      });
  }
}
