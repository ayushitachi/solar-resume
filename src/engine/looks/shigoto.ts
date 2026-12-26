// How light, air and wet streets behave on Shigoto. It has just rained. A thin moon stands over the city, and nearly all
// the light comes from below: lamps, shops and signs. Where they are is kept in one picture, uGlow, seen from above, so
// everything that stands near a red lantern turns a little red. See docs/ART.md for the ideas behind it.
import type { Look } from '../look';
import { C } from '../models';
import { RUG_VERTEX } from '../rug';

/** Metres covered by the picture of the lights. */
export const GLOW_SPAN = 720;
/** Half the width of the road in an ordinary street and in an avenue. Everything from there to the houses is pavement. */
export const ROAD = { street: 1.5, avenue: 2.6 };
/** Streets lie at 6 + 12n. These are the wide ones, across x and across z. */
export const AVENUES = { x: [-138, 138], z: [-6] };

const near = (v: string, list: number[]) => list.map((a) => `abs(${v} - ${a.toFixed(1)}) < 6.`).join(' || ');
const COLOURS = /* glsl */ `
#define SUNC vec3(.50, .68, 1.12)
#define SKIN vec3(.40, .235, .155)
#define DUST vec3(.016, .013, .012)
#define WIND vec2(.8, .6)
uniform sampler2D uGlow; uniform sampler2D uMirror; uniform mat4 uMirrorAt; uniform float uMirrored, uPlain; // uPlain: 1 while the reflection is drawn
`;
const AMBIENT = /* glsl */ `
vec3 glowAt(vec2 p, float blur){ vec3 c = textureLod(uGlow, p / ${GLOW_SPAN.toFixed(1)} + .5, blur).rgb; return mix(vec3(dot(c, vec3(.3, .5, .2))), c, .74); }
/** Light from the lamps, shops and signs round a point w, on a surface that faces n. It fades and spreads with height. */
vec3 street(vec3 w, vec3 n){
  float y = max(w.y, 0.), blur = clamp(log2(1. + y * .55), 0., 6.); vec2 out2 = n.xz * (1.3 + y * .22);
  vec3 c = glowAt(w.xz + out2, blur + .6) * .72 + glowAt(w.xz + out2 * 3.4, blur + 1.8) * .55;
  return c * mix(.78 + .34 * n.y, .74 - .50 * n.y, smoothstep(3., 8., y)) / (1. + y * y * .0105 + y * .06);
}
vec3 everywhere(vec3 w, vec3 n){ // the sky above, and the glow of the whole city from below
  float up = .5 + .5 * n.y; return street(w, n) + mix(vec3(.105, .080, .068) * mix(vec3(1.), uTintA, .3), vec3(.052, .076, .126), up) * (.75 + .70 * smoothstep(4., 28., w.y));
}
// People high above the streets also get what light comes from behind the camera, so that they never turn into a black shape.
#define ambient(n) (everywhere(vW, n) + vec3(.34, .28, .25) * smoothstep(8., 24., vW.y) * max(dot(n, normalize(cameraPosition - vW)), 0.))
`;
const HAZE = /* glsl */ `
  c = mix(mix(vec3(.180, .108, .066), uTintA * vec3(.17, .165, .215), .40), vec3(.040, .050, .078), smoothstep(-.02, .19, up)); c = mix(c, vec3(.0065, .012, .027), smoothstep(.10, .62, up));
  float glowing = dot(normalize(d + vec3(0., .001, 0.)), normalize(vec3(.42, .06, -.90))); c += vec3(1., .54, .25) * mix(vec3(1.), uTintA, .3) * (pow(max(glowing, 0.), 7.) * .085 + pow(max(glowing, 0.), 40.) * .07) * smoothstep(.55, 0., up);
`;
const HEAVEN = /* glsl */ `
  c += stars(d) * smoothstep(.10, .46, up) * .55;
  vec3 md = normalize(vec3(-.22, .195, -.95)); float around = max(dot(d, md), 0.); c = disc(c, d, md, .105, vec3(.95, .93, .90) * 1.5, .92, vec3(.86, .52, .30)); c += vec3(.30, .40, .62) * (pow(around, 60.) * .16 + pow(around, 9.) * .035);
  // Broken cloud after the rain: lit amber from the streets, and silver round the moon.
  vec2 q = d.xz / (up + .16); float b = vnoise(vec3(q * .62 + uTime * vec2(.008, .005), 3.)) * .56 + vnoise(vec3(q * 1.7 + uTime * .011, 6.)) * .28 + vnoise(vec3(q * 4.6, 9.)) * .16, cover = smoothstep(.47, .76, b) * smoothstep(.015, .15, d.y);
  c = mix(c, mix(vec3(.105, .060, .040) * mix(vec3(1.), uTintA * 1.2, .5), vec3(.022, .028, .046), smoothstep(.08, .50, up)) + vec3(.34, .40, .52) * pow(around, 14.) * smoothstep(.86, .50, b) * .55, cover * .86);
`;

/** Put in front of whatever stands tall: towers go up into the cloud and are lost there. */
export const SMOG = /* glsl */ `
vec3 smog(vec3 c, vec3 rd, float dist, float y){
  c = veil(c, rd, dist, y); float deck = smoothstep(88., 172., y + 16. * vnoise(vec3(vW.xz * .012 + uTime * .02, y * .02)));
  return mix(c, mix(vec3(.080, .050, .036), uTintA * .062, .4) + vec3(.012, .016, .026), deck * .97);
}`;

const FLOOR = /* glsl */ `
varying vec3 vW;
// One stone or slab of a pattern. xy: where in it, in metres. zw: which one.
vec4 slab(vec2 p, vec2 size, float shift){ float row = floor(p.y / size.y); p.x += mod(row, 2.) * size.x * shift; vec2 id = vec2(floor(p.x / size.x), row); return vec4(p - id * size, id); }
float joint(vec4 s, vec2 size, float wide, float aa){ vec2 e = min(s.xy, size - s.xy); return 1. - smoothstep(wide, wide + aa, min(e.x, e.y)); }
/** Rings where drops fall. Gives a slope. */
vec2 drops(vec2 p, float t){ vec2 s = vec2(0.); for (int k = 0; k < 2; k++){ vec2 q = p * (1.5 + float(k) * .9) + float(k) * 7.3, i = floor(q), f = fract(q) - .5; vec3 h = hash33(vec3(i, float(k) + 2.)); float a = fract(t * (.55 + .3 * h.z) + h.x); f -= (h.xy - .5) * .5; float r = length(f), w = (r - a * .42) * 34.; s += f / (r + .001) * sin(w) * exp(-w * w * .09) * (1. - a) * step(.45, h.y); } return s; }
/** What a wet surface shows. rough: 0 for a puddle. It is drawn out toward the viewer, as reflections on wet ground are. */
vec3 shine(vec3 w, vec3 rd, vec2 slope, float rough, float dist){
  vec3 r = normalize(reflect(rd, normalize(vec3(slope.x, 1., slope.y)))); r.y = abs(r.y); vec3 far = haze(r), c = vec3(0.);
#ifdef MIRROR
  if (uMirrored > .01){
    vec4 m = uMirrorAt * vec4(w + vec3(slope.x, 0., slope.y) * min(dist, 14.) * .9, 1.); vec2 u = m.xy / m.w; float jit = hash13(vec3(gl_FragCoord.xy, fract(uTime) * 60.)), pull = rough * .115 / (1. + dist * .03);
    for (int i = 0; i < 6; i++){ float k = (float(i) + jit) / 6. * 2. - 1.; c += min(textureLod(uMirror, u + vec2(k * pull * .10, k * pull), rough * 3.6).rgb, vec3(7.)); } c /= 6.; if (uMirrored > .99) return c;
  }
#endif
  // Without a true reflection: the lights on the ground further along, pulled out into streaks.
  vec2 along = normalize(r.xz + 1e-4); vec3 s = far * .8; float side = (texture2D(uDetail, w.xz * .9).r - .5) * .5; for (int i = 1; i < 6; i++){ float t = float(i * i) * .62; vec3 g = min(glowAt(w.xz + along * t + vec2(-along.y, along.x) * side, .2 + float(i) * .4), vec3(2.2)); s += g * (.05 + g * .22) / (1. + t * .10) * smoothstep(.9, .1, r.y); }
  return mix(mix(vec3(dot(s, vec3(.33))), s, .75) * .5, c, uMirrored);
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; float h0 = land(p), aa = .012 + dist * .0016 / max(abs(rd.y), .12), close = exp(-dist * .035), graze = 1. - max(-rd.y, 0.); vec3 c; vec2 slope = vec2(0.);
  vec4 broad = texture2D(uDetail, p * .013), mid = texture2D(uDetail, p * .071), fine = texture2D(uDetail, p * .61), grain = texture2D(uDetail, p * 2.7 + .3); float shut = textureLod(uGlow, p / ${GLOW_SPAN.toFixed(1)} + .5, 0.).a;
  if (h0 > -.12){
    float sx = abs(fract(p.x / 12.) - .5) * 12., sz = abs(fract(p.y / 12.) - .5) * 12.; bool wideX = ${near('p.x', AVENUES.x)}, wideZ = ${near('p.y', AVENUES.z)}; float rx = wideX ? ${ROAD.avenue.toFixed(2)} : ${ROAD.street.toFixed(2)}, rz = wideZ ? ${ROAD.avenue.toFixed(2)} : ${ROAD.street.toFixed(2)};
    float e = min(sx - rx, sz - rz), road = 1. - smoothstep(-aa, aa, e), rough; vec3 a; // e: metres outside the road
    // Asphalt: stones in tar, patches where it was dug up, and a dip along each side where water stands.
    vec3 tar = mix(vec3(.021, .021, .023), vec3(.040, .038, .038), mid.r) * (.62 + .76 * mix(.5, grain.g, close)); vec4 dug = slab(p + 40., vec2(5.3, 3.1), .37); float patched = step(.80, hash13(vec3(dug.zw, 4.))) * step(.3, dug.x) * step(dug.x, 4.4) * step(.2, dug.y) * step(dug.y, 1.8); tar *= 1. - .34 * patched;
    float crack = 1. - smoothstep(.0, .035 + aa, abs(vnoise(vec3(p * .55, 5.)) - .5)); tar *= 1. - .45 * crack * close * step(.55, broad.r);
    bool alongX = sz - rz < sx - rx; float across = alongX ? sz : sx, run = alongX ? p.x : p.y, half2 = alongX ? rz : rx, cross2 = alongX ? sx - rx : sz - rz; float worn = smoothstep(.22, .55, fine.r * .5 + mid.g * .5 + .12), paint = 0.; // across: from the middle of the street. cross2: from the next junction.
    if (half2 > 2.){ paint = max(paint, (1. - smoothstep(.055, .055 + aa, across)) * step(.45, fract(run / 3.)) * step(3.4, cross2)); paint = max(paint, (1. - smoothstep(.045, .045 + aa, abs(across - half2 + .28))) * step(.2, cross2)); }
    if (half2 > 2. || (alongX ? wideX : wideZ)) paint = max(paint, step(.55, cross2) * step(cross2, 2.75) * smoothstep(.25 + aa, .25 - aa, abs(fract(across / .96 + .5) - .5) * .96)); // zebra crossings
    tar = mix(tar, vec3(.30, .29, .265), paint * worn * .82);
    vec2 lidAt = (floor(p / 12.) + .5) * 12. + vec2(4.1, .55) * sign(hash13(vec3(floor(p / 12.), 8.)) - .5); float lid = distance(p, lidAt); if (lid < .46){ float ringed = step(.40, lid), cut2 = step(.5, fract(lid * 9.)) * step(.35, fract(atan(p.y - lidAt.y, p.x - lidAt.x) * 2.55)); tar = mix(vec3(.050, .044, .040), vec3(.012), max(ringed * .8, cut2 * .8)); slope += (cut2 - .5) * .10 * close; }
    // The pavement: slabs of stone, each a little different and not quite level.
    vec2 size = vec2(.88, .58); vec4 s = slab(alongX ? p : p.yx, size, .5); vec3 h = hash33(vec3(s.zw, 3.)); float gap = joint(s, size, .012, aa) * clamp(.02 / aa, .15, 1.); vec3 stone = mix(vec3(.085, .078, .074), vec3(.145, .130, .118), h.x) * (.70 + .60 * mix(.5, fine.g, close)) * (.75 + .5 * broad.r); stone *= 1. - .75 * gap;
    float kerb = smoothstep(-aa, aa, e) * (1. - smoothstep(.17, .17 + aa, e)), kerbJoint = 1. - smoothstep(.01, .01 + aa, abs(fract(run / 1.1) - .5) * 1.1); stone = mix(stone, vec3(.20, .188, .172) * (.75 + .5 * fine.g) * (1. - .6 * kerbJoint * clamp(.02 / aa, 0., 1.)), kerb);
    float gutter = smoothstep(-.20, -.06, e) * (1. - smoothstep(-.02, .0, e)); tar *= 1. - .55 * gutter;
    a = mix(stone, tar, road); slope += mix((h.yz - .5) * .035 + (fine.ba - .5) * .10 * close, (grain.ba - .5) * .34 * close + (fine.ba - .5) * .12, road);
    // Water: deepest in the hollows and along the kerb, and only a film everywhere else.
    float low = mid.r * .55 + broad.r * .55 + road * (.05 + .12 * smoothstep(-.75, -.1, e)) - (1. - road) * (.10 + .10 * gap), pool = smoothstep(.60, .70, low), film = .55 + .45 * smoothstep(.35, .60, low); rough = mix(mix(.62, .42, road), .015, pool); slope *= 1. - .96 * pool; a *= mix(.78, .50, pool);
    if (dist < 34.) slope += drops(p, uTime) * (.02 + .10 * pool) * exp(-dist * .07); slope += (texture2D(uDetail, p * .16 + uTime * .012).ba - .5) * .05 * pool;
    vec3 n = normalize(vec3(slope.x, 1., slope.y)); float open = 1. - .80 * shut; float fres = .03 + .97 * pow(clamp(graze, 0., 1.), 5.);
    c = a * (SUNC * max(dot(n, uSunDir), 0.) * shaded(vW, vec3(0., 1., 0.), dist) + everywhere(vW, n) * 1.15) * open;
    c += shine(vW, rd, slope, rough, dist) * mix(min(fres * 1.1 + .035, 1.) * film * .62, fres * .9 + .06, pool) * mix(1., .45, shut);
    // The step down from the kerb keeps the light out.
    c *= 1. - .35 * smoothstep(-.10, .0, e) * (1. - smoothstep(.0, .02, e));
  } else {
    // The river: slow, black, and full of lights.
    float bank = smoothstep(-1.02, -.80, h0);
    vec2 w1 = texture2D(uDetail, p * vec2(.060, .028) + uTime * vec2(.004, .016)).ba - .5, w2 = texture2D(uDetail, p * vec2(.21, .12) - uTime * vec2(.010, -.022)).ba - .5, w3 = texture2D(uDetail, p * .72 + uTime * .03).ba - .5; slope = w1 * .20 + w2 * .16 + w3 * .10 * close; if (dist < 30.) slope += drops(p, uTime) * .05 * exp(-dist * .08);
    float fres = .03 + .97 * pow(clamp(graze, 0., 1.), 4.2); c = vec3(.0030, .0075, .0095) + glowAt(p, 3.) * vec3(.010, .018, .018); c += shine(vW, rd, slope, .34, dist) * (fres * .95 + .05);
    if (h0 > -.80){ // the wall of the bank, in courses of cut stone
      vec4 s = slab(vec2(p.y, h0 * 2.6), vec2(1.3, .36), .5); vec3 stone = mix(vec3(.050, .046, .044), vec3(.105, .094, .085), hash13(vec3(s.zw, 1.))) * (.6 + .8 * fine.g) * (1. - .7 * joint(s, vec2(1.3, .36), .015, aa)); stone = mix(stone, vec3(.018, .026, .018), smoothstep(-.5, -.78, h0) * .8); vec3 n = normalize(vec3(sign(river(p.y) - p.x) * 1.2, 1., 0.)); c = stone * everywhere(vW, n) * 1.2 + shine(vW, rd, slope, .7, dist) * .04; }
  }
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

/** Which material a piece of a model is. Up to 8 they are the ones in models.ts. */
export const SIGN = 9,
  VEND = 10,
  STRIPE = 11,
  LANTERN = 12,
  TILE = 13,
  PANE = 14,
  PAPER = 15,
  BARK = 16;
/** Everything that is put together from simple shapes: lamps, signs, trees, trains, boats and the paper crane. */
export const KIT_FRAGMENT = /* glsl */ `
varying vec3 vN, vW, vP;
#ifdef KIT
flat varying vec3 vTint, vTrim, vS; flat varying float vRole, vId, vCell; uniform sampler2D uSigns;
#else
varying vec3 vTint, vTrim; varying float vRole, vId;
#endif
${SMOG}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), g = n; if (dot(n, rd) > 0.) n = -n; int role = int(vRole + .5); float close = exp(-dist * .05);
#ifdef KIT
  if (dist < 2.3 && role != 9 && hash13(vec3(gl_FragCoord.xy, 7.)) > smoothstep(1.2, 2.3, dist)) discard; // nothing may stand right in front of the camera
#endif
  vec3 k3 = abs(n); vec2 u = k3.y > .7 ? vW.xz : k3.x > k3.z ? vW.zy : vW.xy; vec4 d1 = texture2D(uDetail, u * .33 + vId), d2 = texture2D(uDetail, u * 1.7); vec3 a = vTint, glow = vec3(0.); float wet = .30, thin = 0., metal = 0.;
  if (role == 1) a = vec3(.42, .33, .23); else if (role == 2 || role == 8) a = vTrim; else if (role == 5) { a = vec3(.030, .029, .031); metal = .3; }
#ifndef KIT
  u = vP.xz * 1.6 + vP.y * vec2(.5, .8); d1 = texture2D(uDetail, u * .6), d2 = texture2D(uDetail, u * 3.);
#endif
  float petal = .6;
#ifdef KIT
  if (role == 6 && vS.x > 1.6){ // each leaf of the model is cut into flowers: balls on a grid, and what is between them is left out
    vec3 g1 = vP * 44. + vId * 7., i1 = floor(g1), f1 = fract(g1) - .5, h1 = hash33(i1); f1 -= (h1 - .5) * .22; float px = dist * .0011 * 44. / vS.x, wide = clamp(px * 2.5, 0., 1.);
    vec3 flatN = normalize(cross(dFdx(vP), dFdy(vP))), t1 = normalize(cross(flatN, vec3(.31, .87, .38))), t2 = cross(flatN, t1); float round2 = atan(dot(f1, t2), dot(f1, t1)) * 2.5 + h1.x * 6., r1 = length(f1) / ((.38 + .12 * h1.y) * (.70 + .30 * sqrt(abs(cos(round2))))); if (r1 > 1. + wide * 1.5) discard; petal = mix(.45 + .55 * smoothstep(.15, .75, r1), .7, wide); }
#endif
  if (role != 6) n = normalize(n + (vec3(d2.b, d2.a, d2.b) - .5) * vec3(1., .8, -1.) * .34 * close);
  a *= (.62 + .76 * d1.r) * (.80 + .40 * mix(.5, d2.g, close));
  if (role == 3) glow = (dot(vTrim, vec3(1.)) > .02 ? vTrim : vec3(1., .60, .26)) * 3.2;
#ifdef KIT
  if (role == 9){ // a sign: tubes of light on a dark board, or a box lit from inside
    bool front = abs(vP.z) > .49; float cell = floor(vCell + .5); vec2 q = vP.xy + .5; if (vP.z < 0.) q.x = 1. - q.x; vec2 at = cell < 16. ? vec2((mod(cell, 8.) + q.x) / 16., (floor(cell / 8.) + q.y) / 2.) : vec2(.5 + (mod(cell, 2.) + q.x) / 4., (floor((cell - 16.) / 2.) + q.y) / 8.);
    vec3 s = front ? texture2D(uSigns, at).rgb : vec3(0.); float box = step(.55, fract(vId * 7.31)), sick = step(.94, fract(vId * 23.7)), blink = 1. - sick * .75 * step(.5, fract(sin(floor(uTime * 9.) * 12.9 + vId * 40.) * 437.5)); vec3 hot = mix(vTrim, vec3(1.), .30);
    glow = box > .5 ? (front ? mix(vTrim * 1.05 + .05, vec3(.02), s.r) + s.g * vTrim * .8 : vTrim * .30) : (hot * s.r * 4.2 + vTrim * (s.g * 2.6 + s.b * .30)); glow *= blink; a = vec3(.022, .020, .022); wet = .5; }
  if (role == 10){ // a machine that sells drinks
    vec2 q = vec2(vP.x + .5, vP.y); if (g.z > .5 && q.y > .30 && q.y < .93){ vec2 c2 = vec2(q.x * 7., (q.y - .30) / .63 * 4.), i = floor(c2), f = fract(c2); vec3 h = hash33(vec3(i, vId * 91.)); float can = smoothstep(.42, .34, abs(f.x - .5)) * step(.18, f.y) * step(f.y, .82); glow = mix(vec3(.80, .92, 1.) * .85, (.15 + h) * vec3(1.0, .8, .75) * 1.1, can) * (.7 + .5 * f.y); } else if (g.z > .5 && q.y < .22 && q.y > .10) a = vec3(.01); }
  if (role == 11){ float s = step(.5, fract(vP.x * vS.x * 1.15)); a = mix(vTint, vTrim, s) * (.7 + .6 * d1.r); thin = .8; }
#endif
  if (role == 12){ // a paper lantern: ribs, a dark cap, and brightest where the flame is
    float rib = .72 + .28 * smoothstep(.0, .35, abs(fract(vP.y * 9.) - .5)), hot = pow(max(dot(g, -rd), 0.), .8); glow = vTrim * (.55 + 1.9 * hot) * rib * (.92 + .08 * sin(uTime * 5. + vId * 60.)); a = vTrim * .3; }
  if (role == 13){ float row = fract(length(vP.xz) * 9.), rib = .5 + .5 * cos((abs(g.x) > abs(g.z) ? vW.z : vW.x) * 15.); a = vTint * (.55 + .5 * rib) * (.7 + .3 * smoothstep(0., .2, row)); wet = .9; }
  if (role == 14){ // train windows, with passengers against the light
    float z = vP.z, seat = floor(z / .82), f = fract(z / .82) - .5, y = vP.y; vec3 h = hash33(vec3(seat, floor(vId * 97.), sign(g.x))); float here = step(.42, h.x), head = length(vec2(f * .82 + (h.y - .5) * .2, (y - 1.92 - h.z * .16)) * vec2(1., .85)), body = max(abs(f * .82 + (h.y - .5) * .2) - .23, y - 1.72 - h.z * .16); float who = here * (1. - smoothstep(.10, .13, head) * smoothstep(-.02, .02, body)); float frame = step(.47, abs(fract(z / 1.64) - .5)); glow = mix(vec3(1., .80, .52) * (1.15 + .5 * smoothstep(1.9, 2.4, y)), vec3(.10, .055, .035), who * .93) * (1. - frame * .94); a = vec3(.02); wet = 1.; }
  if (role == 16){ a = vec3(.040, .028, .024) * (.45 + 1.1 * d1.g) * (.75 + .5 * smoothstep(.3, .7, abs(fract(vP.y * 22. + d2.r * 1.6) - .5) * 2.)); wet = .5; }
#ifdef WASHI
  if (role < 3 || role == 8 || role == 15 || role == 4){ // folded paper: long fibres, soft creases, light that comes through
    vec2 q = vP.xz * vec2(1., 1.) + vP.y * .7; float fibre = texture2D(uDetail, q * vec2(.35, 2.6)).g * .5 + texture2D(uDetail, q.yx * vec2(.5, 3.4) + .3).g * .5, pulp = texture2D(uDetail, q * 1.3).r; a = (role == 2 || role == 8 ? vTrim : vTint) * (.80 + .22 * fibre + .10 * pulp); n = normalize(g * sign(-dot(g, rd)) + (texture2D(uDetail, q * 2.4).bab - .5) * .16); thin = 1.; wet = .10;
    if (role == 2 || role == 8){ vec2 w = q * 15.; float row = floor(w.y * 2.); w.x += mod(row, 2.) * .5; vec2 f = vec2(fract(w.x) - .5, fract(w.y * 2.) * .5); float r = length(f); a = mix(a, vec3(.95, .80, .52) * .55, smoothstep(.05, .02, abs(fract(r * 5.) - .5) * .4) * step(r, .5) * .55 * close * 1.4); } } // waves in gold, printed on the red
#endif
  float sun = max(dot(n, uSunDir), 0.) * shaded(vW, n, dist), graze = pow(clamp(1. + dot(n, rd), 0., 1.), 4.); vec3 lit = everywhere(vW, n), c;
  if (role == 6 && dot(vTint, vec3(1.)) < 1.05){ a = mix(vec3(.050, .115, .045), vec3(.13, .15, .05), fract(vId * 9.)) * (.4 + 1.2 * vP.y) * (.6 + .6 * d1.g); c = a * (SUNC * sun + lit + street(vW, -n) * .5); } // the leaves of a plant in a pot
  else if (role == 6){ // blossom: petals let the lamps below them shine through. In a garden high up, vTrim is a lamp among the branches.
    a = mix(vTint, vec3(1., .93, .95), petal * .55) * .66 * (.62 + .60 * petal) * (.75 + .4 * d1.r); c = a * (SUNC * (.35 + .65 * sun) * .8 + street(vW, vec3(0., -1., 0.)) * .55 + street(vW, n) * .45 + vec3(.060, .050, .066) + vTrim); }
  else c = a * (SUNC * sun + lit) + a * thin * (SUNC * .35 * max(dot(-g * sign(dot(g, -rd)), uSunDir), 0.) + street(vW, -n) * .55);
  if (role != 6){ vec3 r = reflect(rd, n); vec3 far = haze(normalize(vec3(r.x, abs(r.y) + .02, r.z))) + street(vW, normalize(vec3(r.x, -.2, r.z))) * .50; c += far * (metal + wet * .10 + graze * (.35 + wet * .6)) * mix(vec3(1.), a * 4., metal * .5); c += SUNC * pow(max(dot(r, uSunDir), 0.), 40.) * sun * wet * 1.4; }
  gl_FragColor = clean(smog(c + glow, rd, dist, vW.y));
}`;

export const look: Look = {
  // The moon, high enough to reach the street in places. In the sky it hangs lower, where it can be seen.
  sun: [-0.42, 0.74, -0.52],
  mist: 0.0044,
  colours: COLOURS,
  ambient: AMBIENT,
  haze: HAZE,
  heaven: HEAVEN,
  floor: {
    vertexShader: RUG_VERTEX.replace(
      'float h = level(p, s * (1. + t));',
      'float h = max(level(p, s * (1. + t)), SEA);',
    ).replace('if (s < 1.5) h += printed(p);', ''),
    fragmentShader: FLOOR,
  },
  being: KIT_FRAGMENT,
  models: ['shigoto-porter', 'shigoto-commuter', 'shigoto-courier'],
  visitor: {
    model: 'shigoto-visitor',
    cloth: { tint: C('#c22a20'), trim: C('#b9b2a4') },
    defines: { WEAVE: '7.', ROUGH: '.55', DUSTY: '0.' },
  },
  film: { corner: 0.4, grain: 0.6, punch: 0.75 },
  exposure: 1.12,
  bloom: 0.42,
};
