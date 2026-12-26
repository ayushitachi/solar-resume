// Standing on a world. One terrain engine, nine landscapes: a city at night, a forest with four seasons, a sea that pours
// into an abyss, dunes, a mountain above the clouds, a cave, a plain that rings, a reef and a cinema.
import * as THREE from 'three';
import type { Folk, Shaded, Triple, View } from '../types';
import { NOISE } from './shaders';
import { KINDS } from './worlds';
import { Life } from './life';
import { Walker } from './walker';
import { FOREST, FOREST_FLOOR, Forest, LEVEL, layout } from './forest';
import { DESERT, Desert, dunes } from './desert';
import type { Layout, Realm } from './realm';
import { City, RIVER, streets } from './city';
import { Cave, CAVE, CAVE_FLOOR, cavern } from './cave';
import { mountain, Peaks, PEAKS, PEAKS_FLOOR, rings } from './peaks';
import { cinema, Reel, REEL, REEL_FLOOR } from './reel';
import { Reef, REEF, REEF_FLOOR, seabed } from './reef';
import { plates, Song, SONG, SONG_FLOOR } from './song';
import { Sea, SEA_FLOOR, SEA_GLSL, water } from './sea';
import { detail } from './detail';
import { Powers } from './powers';
import { Prints } from './prints';
import { type Look, lookColours, lookLight } from './look';
import { LOOKS } from './looks';
import { rug } from './rug';
import { Shadows } from './shadows';

const MAX = 7;
// For worlds whose look doesn't say.
const SUN: Record<number, Triple> = {
  0: [0.55, 0.1, -0.83],
  1: [0.46, 0.44, -0.77],
  2: [0.3, 0.2, -0.93],
  4: [0.84, 0.44, 0.3],
  5: [0.28, 0.9, 0.3],
  6: [-0.34, 0.16, -0.93],
  7: [0.3, 0.92, -0.25],
  8: [-0.75, 0.3, 0.45],
};
const FOG: Record<number, number> = {
  0: 0.0052,
  1: 0.0062,
  2: 0.002,
  4: 0.0011,
  5: 0.0042,
  6: 0.0021,
  7: 0.0098,
  8: 0.0017,
};

/** What every shader on a world starts with. */
const landFor = (look: Look | null) =>
  NOISE +
  /* glsl */ `
uniform float uTime, uSeed; uniform vec3 uSunDir, uTintA; uniform vec4 uSpots[SPOTS]; uniform sampler2D uMoon;
float ridge(float x){
  float t = fract(x), a = pow(max(t / .66, 0.), 1.5), b = pow(max((1. - t) / .34, 0.), 1.2), k = .10, h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * k * .25; // the crest is rounded a touch so it stays clean at any distance
}
${look ? lookColours(look) : ''}
${FOREST}
${DESERT}
${SEA_GLSL}
${PEAKS}
${CAVE}
${RIVER}
${SONG}
${REEF}
${REEL}
float raw(vec2 p){
#if BIOME == 0
  return smoothstep(9., 13., abs(p.x - river(p.y))) * 1.6 - 1.6;
#elif BIOME == 1
  return woodland(p);
#elif BIOME == 2
  return tide(p);
#elif BIOME == 3
  return dunes(p);
#elif BIOME == 4
  return mountains(p);
#elif BIOME == 5
  return isles(p);
#elif BIOME == 6
  return plate(p);
#elif BIOME == 7
  return seafloor(p);
#else
  return silver(p);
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
#if BIOME == 0 || BIOME == 5 || BIOME == 1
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
#if ${look?.haze ? 1 : 0}
${look?.haze ?? ''}
#elif BIOME == 0
  c = mix(mix(vec3(.21, .150, .115), uTintA * vec3(.20, .19, .24), .35), vec3(.034, .056, .092), smoothstep(0., .17, up)); c = mix(c, vec3(.006, .012, .028), smoothstep(.10, .60, up));
  c += vec3(1., .56, .28) * (pow(max(s, 0.), 9.) * .16 + pow(max(s, 0.), 60.) * .22) * mix(vec3(1.), uTintA, .3);
#elif BIOME == 1
  c = mix(yearly(vec3(.36, .50, .17), vec3(.78, .42, .22), vec3(.50, .46, .66), vec3(.60, .74, .50)), yearly(vec3(.11, .33, .24), vec3(.44, .25, .27), vec3(.17, .25, .50), vec3(.24, .52, .62)), smoothstep(0., .30, up));
  c = mix(c, yearly(vec3(.03, .17, .23), vec3(.13, .11, .24), vec3(.03, .06, .20), vec3(.07, .26, .50)), smoothstep(.18, .85, up));
  c += sunlight() * (pow(s, 5.) * .075 + pow(s, 40.) * .20) * yearly(vec3(1.3), vec3(1.2), vec3(.7), vec3(.7));
#elif BIOME == 2
  c = mix(mix(vec3(.13, .30, .40), vec3(.92, .40, .22), smoothstep(-.7, 1., dot(d, uSunDir))), vec3(.105, .225, .37), smoothstep(0., .24, up)); c = mix(c, vec3(.016, .060, .185), smoothstep(.12, .75, up));
  c += vec3(1., .62, .34) * (pow(s, 7.) * .13 + pow(s, 50.) * .5);
#elif BIOME == 4
  c = mix(vec3(.50, .64, .84), vec3(.16, .34, .70), smoothstep(0., .22, up)); c = mix(c, vec3(.022, .085, .32), smoothstep(.12, .80, up));
  c += vec3(1., .80, .52) * (pow(s, 7.) * .22 + pow(s, 60.) * .5);
#elif BIOME == 6
  c = mix(vec3(.78, .25, .27), vec3(.34, .085, .27), smoothstep(0., .20, up)); c = mix(c, vec3(.040, .022, .120), smoothstep(.12, .70, up)); c = mix(c, c * vec3(.42, .50, .95), .5 - .5 * dot(d, uSunDir));
  c += vec3(1., .58, .36) * (pow(s, 6.) * .09 + pow(s, 50.) * .45);
#elif BIOME == 7
  c = mix(vec3(.012, .115, .175), vec3(.030, .30, .36), smoothstep(-.1, .55, d.y)); c = mix(c, vec3(.10, .52, .54), smoothstep(.45, 1., up)); c += vec3(.10, .32, .30) * pow(s, 8.);
#elif BIOME == 8
  c = mix(vec3(.066, .070, .082), vec3(.010, .011, .016), smoothstep(0., .34, up)); c += vec3(.5, .55, .62) * pow(s, 12.) * .06;
#else
  c = mix(vec3(.022, .085, .115), vec3(.010, .034, .062), smoothstep(0., .5, up)); // the air inside the cave
#endif
  return c;
}
// The full sky, with everything that hangs in it.
vec3 heavenIn(vec3 d, float steps){
  vec3 c = haze(d); float s = dot(d, uSunDir), up = max(d.y, 0.);
#if ${look?.heaven ? 1 : 0}
${look?.heaven ?? ''}
#elif BIOME == 0
  c += stars(d) * smoothstep(.08, .4, up) * .7; c = disc(c, d, normalize(vec3(.30, .34, -.89)), .105, vec3(1., .82, .66), .75, vec3(.9, .2, .35));
#elif BIOME == 1
  c += stars(d) * smoothstep(.10, .5, up) * uSeason.z; c = disc(c, d, normalize(vec3(-.62, .40, .67)), .16, vec3(.9, .95, 1.), .30, vec3(.6, .5, -.7));
  vec2 q = d.xz / (up + .16) * .8 + uTime * .004; float b = vnoise(vec3(q, 3.)) * .62 + vnoise(vec3(q * 2.7, 6.)) * .38; c = mix(c, haze(vec3(0., .02, -1.)) * 1.15 + sunlight() * .10, smoothstep(.50, .78, b) * smoothstep(.05, .30, up) * .55);
  c += sunlight() * smoothstep(.9988, .9994, s) * 3.;
#elif BIOME == 2
  // Towers of cloud along the horizon, lit from the side of the sun, with thin ones above.
  vec2 far = d.xz / max(length(d.xz), .001); float pile = vnoise(vec3(far * 2.3, 4.)) * .30 + vnoise(vec3(far * 6., 7.)) * .10, puff = fbm(vec3(far * 9., d.y * 15. - uTime * .006)), body = smoothstep(.0, .07, pile - up - .16 + (puff - .5) * .26) * smoothstep(-.02, .03, d.y);
  float glow = .5 + .5 * dot(far, normalize(uSunDir.xz)), light = smoothstep(.35, .75, puff + (up - pile * .5) * 1.1); c = mix(c, mix(vec3(.13, .16, .29), mix(vec3(.62, .40, .44), vec3(1.15, .60, .34), glow), light), body * .86);
  float thin = vnoise(vec3(d.xz / (up + .14) * vec2(.7, 1.9) + uTime * .008, 3.)) * .6 + vnoise(vec3(d.xz / (up + .14) * vec2(1.9, 5.), 8.)) * .4; c = mix(c, vec3(.95, .52, .42), smoothstep(.52, .82, thin) * smoothstep(.10, .34, up) * .42 * (1. - body));
  c += vec3(1., .80, .52) * smoothstep(.9991, .9995, s) * 14. * (1. - body); c = disc(c, d, normalize(vec3(-.55, .40, -.70)), .13, vec3(.85, .92, 1.), .42 * (1. - body), vec3(.8, .1, -.2));
#elif BIOME == 4
  c += stars(d) * smoothstep(.45, .95, up) * .5; c = disc(c, d, normalize(vec3(-.42, .36, -.80)), .10, vec3(1.), .34, vec3(.8, .3, -.1));
  vec2 q = d.xz / (up + .10); float wisp = vnoise(vec3(q * vec2(.5, 1.7) + uTime * .006, 3.)) * .6 + vnoise(vec3(q * vec2(1.6, 4.6), 8.)) * .4; c = mix(c, vec3(.96, .95, .95), smoothstep(.55, .85, wisp) * smoothstep(.06, .24, up) * .5);
  // A rainbow stands opposite the sun, as Andean flags remember it.
  float bow = (acos(clamp(dot(d, -uSunDir), -1., 1.)) - .70) / .075; if (bow > 0. && bow < 1.) c += (.5 + .5 * cos(6.283 * (vec3(0., .33, .67) + (1. - bow) * .78 + .02))) * smoothstep(0., .2, bow) * smoothstep(1., .8, bow) * .16 * smoothstep(-.02, .08, d.y);
  c += vec3(1., .88, .66) * smoothstep(.9992, .9996, s) * 14.;
#elif BIOME == 5
  c = mix(vec3(.20, .15, .27), vec3(.030, .045, .125), smoothstep(.1, .8, up)); c += stars(d) * smoothstep(.2, .6, up) * .8; c += vec3(1., .66, .42) * smoothstep(.9990, .9994, s) * 12.;
  // Seen from the ground, the world's own rings are an arch across the sky.
  vec3 q = normalize(vec3(.50, .75, .14)); float a = dot(d, q), e = (a - .02) * 5.2; float bands = .55 + .45 * vnoise(vec3(e * 26., 1., 0.)) - .25 * smoothstep(.45, .7, vnoise(vec3(e * 9., 4., 0.)));
  c += vec3(1., .80, .66) * smoothstep(0., .04, e) * smoothstep(1., .93, e) * (1. - .85 * smoothstep(.02, 0., abs(e - .62))) * bands * .42 * smoothstep(.0, .16, up);
  float b = fbm(vec3(d.x * 2.6 + uTime * .01, d.y * 15., 6.)); c = mix(c, vec3(.95, .50, .38), smoothstep(.48, .80, b) * exp(-up * 6.) * .5);
#elif BIOME == 6
  c += stars(d) * smoothstep(.18, .6, up) * .7; c = disc(c, d, normalize(vec3(.52, .34, -.78)), .12, vec3(1., .72, .78), .6, vec3(-.9, .2, .2)); c += vec3(1., .74, .50) * smoothstep(.9988, .9994, s) * 9.;
  // Five lines of music cross the sky, with notes that drift along them.
  float along = atan(d.x, -d.z), lift = (d.y - .40 - .07 * sin(along * 2. + uTime * .05)) / .030, near = abs(lift - floor(lift + .5)), aa = .045, on = step(-2.4, lift) * step(lift, 2.4); c += vec3(1., .66, .72) * smoothstep(.035 + aa, .035, near) * on * .34;
  float beatn = along * 9. - uTime * .06, slot = floor(beatn); vec3 h = hash33(vec3(mod(slot, 56.), 2., 7.)); float line = floor(h.x * 5.) * .5 * 2. - 2.; vec2 q = vec2((beatn - slot - .5) / 9. / .030 * .9, lift - line); q.y -= q.x * .35; float head = smoothstep(1.05, .85, length(q * vec2(1.5, 2.2))), tail = smoothstep(.11, .05, abs(q.x - .60)) * step(0., q.y + .2) * step(q.y, 3.); if (h.y > .42) c += vec3(1., .80, .74) * max(head, tail) * .8;
  float b = fbm(vec3(d.x * 2.4 + uTime * .008, d.y * 13., 3.)); c = mix(c, vec3(1., .46, .42), smoothstep(.46, .80, b) * exp(-up * 5.) * .5);
#elif BIOME == 7
  if (d.y > .02){ // the surface, seen from underneath
    vec2 q = cameraPosition.xz + d.xz / d.y * (62. - min(cameraPosition.y, 58.)); float far = length(q - cameraPosition.xz), w = threads(q * .32), window = smoothstep(.52, .80, d.y); c = mix(c, mix(vec3(.055, .33, .38), vec3(.42, .92, .90), window * .8 + .10) + vec3(.6, .95, .9) * w * (.25 + window), exp(-far * .0085)); }
  c += vec3(.75, 1., .92) * pow(s, 90.) * 1.1;
#elif BIOME == 8
  c += stars(d) * smoothstep(.03, .30, up) * 1.1; c = disc(c, d, normalize(vec3(.10, .44, -.86)), .125, vec3(1., .98, .94), .9, uSunDir);
  // A strip of film runs from one side of the sky to the other.
  vec3 q = normalize(vec3(.30, .80, .52)); float across = dot(d, q) - .10, e = across / .085; vec3 t = normalize(cross(q, vec3(0., 0., 1.))), b = cross(q, t); float along = atan(dot(d, b), dot(d, t)) * 14. - uTime * .05; if (abs(e) < 1.){ float f = fract(along), id = mod(floor(along), 88.); vec3 h = hash33(vec3(id, 1., 5.)); float frame = smoothstep(.04, .07, f) * smoothstep(.96, .93, f) * smoothstep(.72, .69, abs(e)), hole = step(.80, abs(e)) * step(abs(e), .93) * step(.25, fract(f * 4.)) * step(fract(f * 4.), .75); vec3 shot = mix(vec3(.9, .62, .34), vec3(.40, .62, .95), h.x) * (.25 + .6 * vnoise(vec3(f * 3., e * 2., id + uTime * .2))); vec3 strip = vec3(.012, .011, .014) + shot * frame * .42 + vec3(.5) * hole * .35; c = mix(c, strip, .92 * smoothstep(.03, .16, up)); }
#endif
  return c;
}
vec3 heaven(vec3 d){ return heavenIn(d, 14.); }
${look ? lookLight(look) : ''}
vec3 veil(vec3 c, vec3 rd, float dist, float y){
  float f = 1. - exp(-pow(max(dist * uFog, 0.), 1.25)) * mix(.80, 1., clamp(y * .055, 0., 1.));
#if BIOME == 1
  f *= mix(1., .55, smoothstep(12., 60., y)); // mist lies low, and the crowns stand clear of it
#endif
  return mix(c, haze(normalize(vec3(rd.x, max(rd.y, 0.), rd.z))), clamp(f, 0., 1.));
}
`.replace('uniform float uTime, uSeed;', 'uniform float uTime, uSeed, uFog, uYaw;');

/** The floor of worlds that have none of their own. */
const FLOOR = {
  vertexShader: /* glsl */ `
varying vec3 vW;
void main(){ // The grid is a fan in front of the camera, so its points are densest where they are seen.
#if BIOME == 4
  vec2 p = ringed(position.xy); float h = position.y < 156. && distance(p, vec2(152., -38.)) > 62. ? steps(position.y) : max(land(p), cloudTop(p));
#else
  float deep = pow(max(position.y * .5 + .5, 0.), 1.9) * 1400. - 14.; vec2 q = vec2(position.x * (34. + max(deep, 0.) * FAN), -deep); float c = cos(uYaw), s = sin(uYaw); vec2 p = vec2(q.x * c + q.y * s, -q.x * s + q.y * c) + cameraPosition.xz; float h = max(land(p), SEA);
#endif
  vW = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragmentShader: /* glsl */ `
varying vec3 vW;
vec2 split(vec2 p){ // distance to the nearest and second nearest cell on the ground
  vec2 b = floor(p), f = fract(p); float d1 = 9., d2 = 9.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++){ vec2 g = vec2(x, y); vec2 r = g + hash33(vec3(b + g, uSeed)).xy - f; float d = dot(r, r); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(vec2(d1, d2));
}
vec3 mirror(vec3 rd, vec3 n){ vec3 r = reflect(rd, n); r.y = abs(r.y) + .01; return heavenIn(normalize(r), 7.); }
${FOREST_FLOOR}
${SEA_FLOOR}
${PEAKS_FLOOR}
${CAVE_FLOOR}
${SONG_FLOOR}
${REEF_FLOOR}
${REEL_FLOOR}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz;
#ifdef BAKED
  vec4 here = baked(p); float h0 = here.x; vec3 n = vec3(here.y, 1., here.z);
#else
  float e = .05 + dist * .0025, h0 = land(p); vec3 n = vec3((h0 - land(p + vec2(e, 0.))) / e, 1., (h0 - land(p + vec2(0., e))) / e);
#endif
  float close = exp(-dist * .020); vec3 c;
#if BIOME == 1
  if (close > .03) n.xz += (vec2(vnoise(vec3(p * 11., 1.)), vnoise(vec3(p * 11., 5.))) - .5) * .30 * close;
#elif BIOME != 0 && BIOME != 2
  n.xz += (vec2(vnoise(vec3(p * 11., 1.)), vnoise(vec3(p * 11., 5.))) - .5) * .30 * close;
#endif
#if BIOME == 4
  vec2 way = p - vec2(0., -120.); float ring = length(way) + bend(way); if (ring < 156. && distance(p, vec2(152., -38.)) > 62.){ h0 = vW.y; n = wall(ring) > .5 ? vec3(way / length(way), .2) .xzy : vec3((vnoise(vec3(p * .6, 1.)) - .5) * .16, 1., (vnoise(vec3(p * .6, 6.)) - .5) * .16); }
#endif
  n = normalize(n); float light = max(dot(n, uSunDir), 0.);
#if BIOME != 0 && BIOME != 2 && BIOME != 5 && BIOME != 7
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
  c = forestFloor(p, n, rd, h0, light, close, dist);
#elif BIOME == 2
  c = swell(p, n, rd, h0, close, dist);
#elif BIOME == 4
  c = slopes(p, n, rd, h0, light, close, dist);
#elif BIOME == 5
  c = grotto(p, n, rd, h0, close, dist);
#elif BIOME == 6
  c = tuned(p, n, rd, h0, light, close, dist);
#elif BIOME == 7
  c = seaground(p, n, rd, h0, light, close, dist);
#else
  c = plain(p, n, rd, h0, light, close, dist);
#endif
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`,
};

// Height, slope and sunlight of the ground, for one texel at a time.
const BAKE = {
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: /* glsl */ `varying vec2 vUv;
void main(){
  vec2 u = vUv * 2. - 1., q = sign(u) * LAND_SOFT * (exp(abs(u) * LAND_LOG) - 1.), p = q + LAND_CENTRE;
  float e = max(.05, (LAND_SOFT + max(abs(q.x), abs(q.y))) * LAND_LOG / LAND_SIZE), h0 = landExact(p), t = .5, sh = 1.;
  for (int i = 0; i < SHADOW; i++){ vec3 s = vec3(p.x, h0 + .12, p.y) + uSunDir * t; float g = s.y - landExact(s.xz); sh = min(sh, .5 + g * 9. / t); if (sh < 0.) break; t += clamp(g * 2.4, .7, 9.); }
  vec3 w = vec3(p.x, h0, p.y); sh = min(sh, STANDING);
  gl_FragColor = vec4(h0, (h0 - landExact(p + vec2(e, 0.))) / e, (h0 - landExact(p + vec2(0., e))) / e, smoothstep(0., 1., sh));
}`,
};

const SKYDOME = {
  vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `varying vec3 vW; void main(){ gl_FragColor = vec4(heaven(normalize(vW - cameraPosition)), 1.); }`,
};

// Everything that stands on the ground. aA: position and turn. aB: size and tone.
const THING_VERT = /* glsl */ `
attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; varying vec3 vN, vW, vP, vTint; varying vec4 vS;
void main(){
  float c = cos(aA.w), s = sin(aA.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 q = position * aB.xyz, m = normal / aB.xyz;
#if THING == 2
  float w = uTime * 1.6 + aB.w * 30.; vec3 k = normalize(position); float bulge = sin(k.y * 4. + w) * .045 + sin(k.x * 5. - w * 1.2) * .035; q *= 1. + bulge; m = normalize(m + vec3(cos(k.x * 5. - w * 1.2) * .16, -cos(k.y * 4. + w) * .16, 0.));
  vec3 at = aA.xyz; at.y += sin(uTime * .7 + aB.w * 20.) * aB.x * .12; if (aB.x < 2.){ float rise = fract(uTime * (.018 + .03 * aB.w) + aB.w * 7.); at.y = mix(-130., 190., rise); q *= smoothstep(0., .1, rise) * smoothstep(1., .8, rise); }
#else
  vec3 at = aA.xyz;
#endif
  vN = normalize(R * m); vP = position; vS = aB; vTint = aC; vW = at + R * q; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const THING_FRAG = /* glsl */ `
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
#elif THING == 2
  // A drop: the whole sky, upside down, inside it.
  float fr = .03 + .97 * pow(1. - min(max(dot(n, -rd), 0.), 1.), 4.); vec3 t = refract(rd, n, 1. / 1.33); vec3 inside = haze(normalize(vec3(-t.x, -t.y * .9 + .10, t.z))); vec3 r = reflect(rd, n); r.y = abs(r.y);
  c = mix(inside * mix(vec3(1.), vTint, .35) * .95 + vTint * vec3(.02, .06, .07), haze(normalize(r)), fr); float big = step(2., vS.x), core = pow(max(dot(n, -rd), 0.), 26.);
  c += vTint * big * core * (.9 + .5 * sin(uTime * 2.4 + vS.w * 9.)); c += vec3(1., .9, .8) * pow(max(dot(reflect(rd, n), uSunDir), 0.), 180.) * 8.;
#elif THING == 3
  // A signal tower: two blades of old stone, with light climbing between them.
  float top = vS.y * .5, y = vP.y * vS.y, high2 = vW.y - land(vW.xz); vec3 q = vW * .11, k3 = abs(n); vec2 u = k3.y > .7 ? q.xz : k3.x > k3.z ? q.zy : q.xy; vec4 d1 = texture2D(uDetail, u * vec2(.9, .22)), d2 = texture2D(uDetail, u * 2.6), d3 = texture2D(uDetail, u * vec2(3.1, .16));
  float joint = smoothstep(.030, .012, abs(fract(vW.y / 7.3 + step(0., vP.x) * .37) - .5)); vec3 t = k3.y > .7 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), n)); n = normalize(n + ((d2.b - .5) * t + (d2.a - .5) * vec3(0., 1., 0.)) * 1.3 * exp(-dist * .012));
  vec3 a = mix(vec3(.050, .040, .037), vec3(.190, .142, .110), d1.r * .6 + d3.r * .4) * (.75 + .5 * d2.g); a = mix(a, DUST * .8, clamp(smoothstep(7. + 6. * d3.r, 0., high2) * .75 + smoothstep(.66, .86, d1.r) * .3, 0., 1.)); a *= 1. - .6 * joint;
  float inner = smoothstep(.085, .05, abs(vP.x)), lit = max(dot(n, uSunDir), 0.) * shaded(vW, n, dist) * duneShade(vW.xz + n.xz * 1.5 - uSunDir.xz * 1.), open = mix(1., .25, inner) * mix(.45, 1., smoothstep(0., 5., high2)); lit = max(dot(n, uSunDir), 0.) * shaded(vW, n, dist) * (1. - inner);
  vec3 r = reflect(rd, n); c = a * (SUNC * lit + ambient(n) * open) + haze(normalize(vec3(r.x, abs(r.y) + .02, r.z))) * (.03 + .5 * pow(max(1. + dot(n, rd), 0.), 4.)) * open;
  float climb = fract((high2 - uTime * 16.) / 58. - vS.w * .31), beat = pow(max(climb, 0.), 10.); vec3 beam = vTint * (.22 + 3.4 * beat); float core = step(abs(vP.x), .021); c = mix(c + beam * inner * .22, beam * 1.5, core);
#else
  // A lighthouse: painted stone under a burning lamp.
  float y = vP.y + .5; c = mix(vec3(.75, .60, .54), vTint * .62, step(.5, fract(y * 2.5 + .1))) * (.10 + 1.5 * max(dot(n, uSunDir), 0.) + .28 * max(dot(n, normalize(vec3(-.3, .3, .9))), 0.)); c *= .85 + .15 * vnoise(vW * 2.);
  c = mix(c, vec3(.05), step(.875, y)); if (y > .895 && y < .965) c = vTint * vec3(1., .8, .55) * 9.; float win = step(abs(vP.x), .045) * step(.45, fract(y * 5.)) * step(fract(y * 5.), .58) * step(y, .8) * step(0., n.z); c = mix(c, vec3(1., .72, .36) * 2., win);
#endif
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`;

const LAND_SOFT = 240; // metres around the centre where the baked ground is sharpest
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
/** How much to draw. 0 is for slow devices, 1 for most phones and 2 for computers. */
export type Level = 0 | 1 | 2;
export interface Landmark {
  x: number;
  z: number;
  top: number;
}
/** Something standing on the ground. */
export interface Thing {
  at: Triple;
  size: Triple;
  turn?: number;
  tone: number;
  tint: THREE.Color;
}
interface Plan {
  /** One colour for each place on the world. */
  tints: string[];
  /** How many landmarks each place has. */
  countries: number[];
  folk?: Folk[];
}

/** Every world grows from this number. */
export const SEED = 3;

export class Ground {
  /** The open landscape, on a world that has one. */
  realm!: Realm;
  plot: Layout;
  /** How thick the air is here. */
  mist: number;
  /** The visitor, where they can move about. */
  walker: Walker;
  /** What the visitor can do besides walk. */
  powers: Powers;
  /** Settles when this ground can be shown without a pause. */
  ready?: Promise<void>;
  settled = false;
  baked = false;
  biome: number;
  high: boolean;
  /** The new look, on a world that has it: cast shadows, marks in the ground and sculpted figures. */
  readonly look: Look | null;
  /** What every shader here starts with. */
  private readonly LAND: string;
  shadows?: Shadows;
  prints?: Prints;
  /** How far away things keep their full detail, from 1 down to 0. Lowered when a device falls behind. */
  detail = 1;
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
  /** The people here who have something to say. */
  folk: Folk[];
  eye: THREE.Vector3;
  aim: THREE.Vector3;
  /** A view that takes over from the landmarks, as when listening to someone. */
  focus: View | null = null;
  low = 1;
  pixels = 400;
  private defines: Record<string, string | number>;
  private beams?: THREE.Object3D[];
  private bakeTarget?: THREE.WebGLRenderTarget;
  private bakeScene?: THREE.Scene;

  constructor(
    worldKey: string,
    { tints, countries, folk = [] }: Plan,
    moon: THREE.Texture,
    readonly level: Level,
  ) {
    const biome = (this.biome = KINDS[worldKey]);
    let seed = SEED * 7919 + 77;
    this.random = () => {
      seed = (seed * 16807 + 11) % 2147483647;
      return (seed & 0xfffff) / 0xfffff;
    };
    const high = (this.high = level > 1);
    const look = (this.look = LOOKS[worldKey]);
    this.LAND = landFor(look);
    this.folk = folk;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.3, 4000);
    this.mist = look?.mist ?? FOG[biome];
    this.plot = [streets, layout, water, dunes, mountain, cavern, plates, seabed, cinema][biome](countries);
    this.spots = this.plot.spots;
    const base = [0, LEVEL, 0, 5, 0, 5, 0, 0, 0][biome],
      n1 = high ? 176 : level ? 112 : 88,
      n = this.spots.length,
      room = Math.max(MAX, n);
    this.uniforms = {
      uTime: { value: 0 },
      uGuest: { value: new THREE.Vector3() },
      uYaw: { value: 0 },
      uSeed: { value: SEED },
      uFog: { value: this.mist },
      uSunDir: { value: new THREE.Vector3(...(look?.sun ?? SUN[biome])).normalize() },
      uMoon: { value: moon },
      uTintA: { value: new THREE.Color(tints[0]).convertSRGBToLinear().lerp(new THREE.Color(1, 1, 1), 0.12) },
      uSpots: {
        value: Array.from({ length: room }, (_, i) =>
          this.spots[i]
            ? new THREE.Vector4(this.spots[i].x, this.spots[i].z, base, this.spots[i].top)
            : new THREE.Vector4(0, 9999, 0, 0),
        ),
      },
    };
    this.defines = {
      BIOME: biome,
      COUNT: n,
      SPOTS: room,
      SHADOW: high ? 24 : 12,
      STANDING: look?.shade ?? '1.',
      FAN: biome === 1 ? '1.5' : '1.15',
    };
    if (look) {
      this.uniforms.uDetail = { value: detail() };
      Object.assign(this.defines, { RUG: n1.toFixed(1), SHADOWS: 0 });
      if (level) {
        this.shadows = new Shadows(this.uniforms, high);
        this.prints = new Prints(this.uniforms, high);
        Object.assign(this.defines, this.shadows.defines, { PRINTED: 1 });
      }
    }
    if (biome !== 0 && biome !== 2) this.setUpBake(high ? 2048 : 1024); // city streets are flat, and the sea never keeps still
    const floor = new THREE.Mesh(
      biome === 4 ? rings(high) : look?.floor ? rug(n1, 8) : grid(high ? 400 : 240),
      this.material(this.landed(look?.floor ?? FLOOR), { side: THREE.DoubleSide }),
    );
    const sky = new THREE.Mesh(
      dome,
      this.material(
        { ...SKYDOME, fragmentShader: this.LAND + SKYDOME.fragmentShader },
        { side: THREE.BackSide, depthWrite: false },
      ),
    );
    floor.frustumCulled = false;
    // Things first, then the floor, then the sky, so nothing is shaded and then painted over.
    floor.renderOrder = 1;
    sky.renderOrder = 2;
    this.scene.add(floor, sky);
    this.colours = tints.map((t) => new THREE.Color(t).convertSRGBToLinear());
    this.views = this.plot.views;
    this.tops = this.spots.map((s) => new THREE.Vector3(s.x, s.top + 1.4, s.z));
    [this.city, this.wood, this.drops, this.sands, this.peaks, this.coast, this.music, this.reef, this.films][
      biome
    ].call(this);
    if (biome === 3) this.wind(high ? 900 : 300);
    this.life = new Life(this, worldKey, folk, this.LAND);
    this.realm.settle(folk);
    this.walker = new Walker(this, this.realm, this.LAND);
    this.powers = new Powers(this, this.realm, this.LAND);
    this.eye = this.views[0].eye.clone();
    this.aim = this.views[0].aim.clone();
  }

  private landed({ vertexShader, fragmentShader }: GLSL): GLSL {
    return { vertexShader: this.LAND + vertexShader, fragmentShader: this.LAND + fragmentShader };
  }
  private setUpBake(size: number) {
    this.bakeTarget = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
    const float = (n: number) => n.toFixed(6),
      soft = LAND_SOFT;
    Object.assign(this.defines, {
      LAND_CENTRE: 'vec2(0.)',
      LAND_SOFT: float(soft),
      LAND_LOG: float(Math.log(1 + LAND_REACH / soft)),
      LAND_SIZE: float(size / 2),
    });
    const material = this.material(
      { ...BAKE, fragmentShader: this.LAND + BAKE.fragmentShader },
      { depthTest: false, depthWrite: false },
    );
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
    const more = this.realm.bake(renderer);
    const tiles = Array.from({ length: TILES * TILES }, (_, i) => () => {
      target.scissorTest = true;
      target.scissor.set((i % TILES) * size, Math.floor(i / TILES) * size, size, size);
      renderer.setRenderTarget(target);
      renderer.render(scene, this.camera);
      renderer.setRenderTarget(null);
    });
    return [...tiles, ...more];
  }

  material(shader: GLSL, extra: THREE.ShaderMaterialParameters = {}, defines: Record<string, string | number> = {}) {
    return new THREE.ShaderMaterial({
      ...shader,
      uniforms: this.uniforms,
      defines: { ...this.defines, ...defines },
      ...extra,
    });
  }

  add(geometry: THREE.BufferGeometry, things: Thing[], kind: number): Shaded {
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
      this.material(this.landed({ vertexShader: THING_VERT, fragmentShader: THING_FRAG }), {}, { THING: kind }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }

  private city() {
    this.realm = new City(this, this.LAND);
  }
  traffic(count: number) {
    // lights moving between the towers
    const p = new Float32Array(count * 3).map(() => this.random()),
      g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(
      g,
      this.material(
        {
          vertexShader:
            this.LAND +
            `varying vec3 vC; void main(){ vec3 s = position; float lane = floor(s.y * 7.), dir = mod(lane, 2.) < 1. ? 1. : -1., cross = step(4., lane); float a = fract(s.x + uTime * (.012 + .010 * hash13(vec3(lane, 1., 1.))) * dir) * 520. - 260.; float b = floor((s.z - .5) * 9.) * 24. + 6.;
  vec2 far = cameraPosition.xz; vec3 w = mix(vec3(a, 14. + lane * 5. + s.z * 2., b + floor(far.y / 24.) * 24.), vec3(b + floor(far.x / 24.) * 24., 12. + lane * 4. + s.z * 2., a), cross); vec2 q = mod(w.xz - far + 260., 520.) - 260. + far; w.xz = mix(vec2(q.x, w.z), vec2(w.x, q.y), cross); vC = mix(vec3(1., .18, .06), vec3(1., .85, .62), step(.0, dir)); vec4 m = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(260. / -m.z, 1.5, 9.); vC *= exp(-max(-m.z - 40., 0.) * .006); }`,
          fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-d * d * 5.) * 2.2, 1.); }`,
        },
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      ),
    );
    m.frustumCulled = false;
    this.scene.add(m);
  }

  private wood() {
    this.realm = new Forest(this, this.LAND);
  }

  private drops() {
    this.realm = new Sea(this, this.LAND);
  }

  private sands() {
    this.realm = new Desert(this, this.LAND);
  }

  private peaks() {
    this.realm = new Peaks(this, this.LAND);
  }

  private coast() {
    this.realm = new Cave(this, this.LAND);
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
        at: [s.x, (s.top + 1.6) / 2, s.z],
        size: [6.4, s.top - 1.6, 6.4],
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
      const h = s.top - 1.6;
      m.position.set(s.x, 1.6 + h * 0.93, s.z);
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    });
  }
  private music() {
    this.realm = new Song(this, this.LAND);
  }
  private reef() {
    this.realm = new Reef(this, this.LAND);
  }
  private films() {
    this.realm = new Reel(this, this.LAND);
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
            this.LAND +
            `attribute float aEnd; varying float vA; void main(){ vec3 s = position; float sp = 9. + 15. * s.y; vec2 p = vec2(s.x, s.z) * 110. + WIND * uTime * sp; p += vec2(-WIND.y, WIND.x) * sin(uTime * (.6 + s.y) + s.x * 40.) * 1.2; p = mod(p - cameraPosition.xz + 55., 110.) - 55. + cameraPosition.xz; p -= WIND * aEnd * (.25 + s.y * .7);
  float y = land(p) + .12 + pow(max(s.y, 0.), 4.) * 5. + sin(uTime * 2. + s.x * 60.) * .15, far = distance(vec3(p.x, y, p.y), cameraPosition); vA = (1. - s.y * .8) * (1. - aEnd) * smoothstep(3., 12., far) * smoothstep(55., 30., far); gl_Position = projectionMatrix * viewMatrix * vec4(p.x, y, p.y, 1.); }`,
          fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(1., .74, .48) * vA * .20, 1.); }`,
        },
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      ),
    );
    m.frustumCulled = false;
    this.scene.add(m);
  }

  /** Move everything that lives here on by a moment. The camera should already be in place. */
  live(time: number, dt: number) {
    this.uniforms.uTime.value = time;
    this.uniforms.uPx.value = this.pixels;
    this.realm.update(dt, this.camera.position);
  }

  /** Draw what this frame needs before the picture itself: shadows, and marks in the sand. */
  before(renderer: THREE.WebGLRenderer, dt: number) {
    this.realm.before?.(renderer);
    if (!this.shadows) return;
    const { x, y, z } = this.walker.at,
      e = this.camera.matrixWorld.elements,
      flat = Math.hypot(e[8], e[10]) || 1;
    this.focusAt.set(x, y, z);
    this.shadows.draw(renderer, this.focusAt, this.aheadTo.set(-e[8] / flat, 0, -e[10] / flat));
    this.prints?.draw(renderer, x, z, dt);
  }
  private focusAt = new THREE.Vector3();
  private aheadTo = new THREE.Vector3();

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
    c.position.y = Math.max(c.position.y, [6, 14, 5, 21, 3, 5, 5, 6, 6][this.biome] * this.low);
    c.lookAt(this.aim.x, this.aim.y - drop * 12, this.aim.z);
    this.uniforms.uYaw.value = Math.atan2(c.position.x - this.aim.x, c.position.z - this.aim.z);
    if (this.beams)
      this.beams.forEach((b, i) => {
        b.rotation.y = -time * (0.32 + i * 0.05) - i * 2.1 - 0.6;
      });
    this.realm.update(dt, c.position);
  }
  dispose() {
    this.realm.dispose();
    this.powers.dispose();
    this.bakeTarget?.dispose();
    this.shadows?.dispose();
    this.prints?.dispose();
    for (const root of [this.scene, this.bakeScene])
      root?.traverse((o) => {
        const { geometry, material } = o as Partial<THREE.Mesh>;
        if (geometry && !shared.has(geometry)) geometry.dispose();
        (material as THREE.Material | undefined)?.dispose();
      });
  }
}
