// How Yachay looks: thin, clear air high in the mountains, light from the clouds below, and what rock, stone walls and
// terraces are made of. The shape of the mountain itself is in peaks.ts. See docs/ART.md for the ideas behind it.
import { Act } from '../figure';
import type { Look } from '../look';
import { C } from '../models';

const COLOURS = /* glsl */ `
#define SUNC vec3(4.7, 4.0, 3.1)
#define SKIN vec3(.31, .165, .095)
#define DUST vec3(.27, .215, .155)
#define WIND vec2(-.83, .56)
`;
const AMBIENT = /* glsl */ `
/** Light from everywhere but the Sun: deep blue from above, and white from the sea of cloud below. */
vec3 ambient(vec3 n){
  float side = .5 + .5 * dot(normalize(n + vec3(0., .001, 0.)), normalize(vec3(uSunDir.x, 0., uSunDir.z)));
  return mix(vec3(.86, .88, .94), vec3(.64, .77, 1.02), smoothstep(-.6, .8, n.y)) * (.82 + .34 * side);
}
`;
const MATERIALS = /* glsl */ `
/** Stones cut to fit one another without mortar, on a flat piece of wall. x: how far in from the joint. y: which stone. zw: the way in. */
vec4 fitted(vec2 u){
  vec2 b = floor(u), v1 = vec2(0.), v2 = v1; float d1 = 9., d2 = 9., id = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 g = b + vec2(i, j); float odd = mod(g.y, 2.) * .5; vec3 h = hash33(vec3(g, 5.)); vec2 r = g + vec2(odd + .22 + .56 * h.x - .25, .5 + (h.y - .5) * .46) - u; r.x *= .82; float d = dot(r, r);
    if (d < d1){ d2 = d1; v2 = v1; d1 = d; v1 = r; id = h.z; } else if (d < d2){ d2 = d; v2 = r; } }
  d1 = sqrt(d1); d2 = sqrt(d2); return vec4(d2 - d1, id, v1 / max(d1, .001) - v2 / max(d2, .001));
}
/** A dry stone wall. u: metres along and up. Bends n, whose sideways direction is t, and returns the colour. ao: how open it is. */
vec3 walling(vec2 u, vec3 t, inout vec3 n, float dist, out float ao){
  vec2 size = vec2(1.05, .78); vec4 s = fitted(u / size); vec4 d1 = texture2D(uDetail, u * .11), d2 = texture2D(uDetail, u * .47 + s.y * 7.); float near = exp(-dist * .016), px = dist * .0022;
  float joint = smoothstep(.02, .13 + px, s.x), round2 = smoothstep(.34, .04, s.x); vec3 up = vec3(0., 1., 0.);
  n = normalize(n - (t * s.z + up * s.w) * round2 * .55 * exp(-dist * .010) + (t * (d2.b - .5) + up * (d2.a - .5)) * 1.1 * near + (t * (d1.b - .5) + up * (d1.a - .5)) * .7);
  vec3 a = mix(vec3(.150, .135, .125), vec3(.330, .285, .235), s.y * .65 + d1.r * .35); a = mix(a, vec3(.235, .235, .235), step(.72, fract(s.y * 7.3)) * .6); a *= .74 + .52 * mix(.5, d2.g, near); a = mix(a, vec3(.36, .33, .20), smoothstep(.60, .80, d1.r) * .30); // lichen
  ao = mix(.22, 1., mix(joint, .80, smoothstep(60., 260., dist))); return a;
}
/** Bare rock. w: where. Bends n and returns the colour. */
vec3 crag(vec3 w, inout vec3 n, float dist, out float ao){
  vec3 k = pow(abs(n), vec3(4.)); k /= k.x + k.y + k.z; float near = exp(-dist * .012), far = exp(-dist * .0022); vec3 bump = vec3(0.); float tone = 0., crack = 0.;
  vec3 q = w; q.y += (texture2D(uDetail, w.xz * .006).r - .5) * 14.; vec2 s1 = vec2(.0135, .0060), s2 = vec2(.062, .031), s3 = vec2(.31, .22);
  vec4 a1 = texture2D(uDetail, q.zy * s1), b1 = texture2D(uDetail, q.xy * s1 + .37), c1 = texture2D(uDetail, q.xz * .012), a2 = texture2D(uDetail, q.zy * s2), b2 = texture2D(uDetail, q.xy * s2 + .11), c2 = texture2D(uDetail, q.xz * .055), a3 = texture2D(uDetail, q.zy * s3), b3 = texture2D(uDetail, q.xy * s3), c3 = texture2D(uDetail, q.xz * .27);
  vec4 l1 = a1 * k.x + b1 * k.z + c1 * k.y, l2 = a2 * k.x + b2 * k.z + c2 * k.y, l3 = a3 * k.x + b3 * k.z + c3 * k.y;
  bump += vec3(0., a1.a - .5, a1.b - .5) * k.x + vec3(b1.b - .5, b1.a - .5, 0.) * k.z + vec3(c1.b - .5, 0., c1.a - .5) * k.y; bump *= 1.3; bump += (vec3(0., a2.a - .5, a2.b - .5) * k.x + vec3(b2.b - .5, b2.a - .5, 0.) * k.z + vec3(c2.b - .5, 0., c2.a - .5) * k.y) * 1.5 * far; bump += (vec3(0., a3.a - .5, a3.b - .5) * k.x + vec3(b3.b - .5, b3.a - .5, 0.) * k.z + vec3(c3.b - .5, 0., c3.a - .5) * k.y) * 1.7 * near;
  float open = 1.; if (dist < 420.){ // It breaks along flat faces: big ones, and smaller ones inside those.
    bool facing = k.x > k.z; vec2 u = (facing ? w.zy : w.xy) + (l1.ba - .5) * 5. + (l2.ba - .5) * .9 + w.y * vec2(.22, 0.); vec4 f1 = fitted(u / vec2(6.4, 9.5)), f2 = fitted(u / vec2(1.7, 2.7) + 9.); float m1 = exp(-dist * .0042), m2 = exp(-dist * .017);
    vec2 lean = (hash33(vec3(f1.y * 91., 3., 1.)).xy - .5) * 1.1 * m1 + (hash33(vec3(f2.y * 77., 5., 2.)).xy - .5) * .85 * m2; bump += facing ? vec3(0., lean.y, lean.x) : vec3(lean.x, lean.y, 0.); crack = smoothstep(.16, .0, f1.x) * .50 * m1 + smoothstep(.16, .0, f2.x) * .50 * m2; tone += (f1.y - .5) * .30 * m1 + (f2.y - .5) * .22 * m2; }
  n = normalize(n + bump); float beds = texture2D(uDetail, vec2(.13, q.y * .021)).r; // layers laid down long ago
  tone += l1.r * .45 + l2.r * .30 + beds * .35; vec3 a = mix(vec3(.090, .086, .088), vec3(.215, .190, .166), smoothstep(.25, .85, tone)); a = mix(a, a * vec3(1.22, .98, .76), smoothstep(.45, .7, l2.r) * .6); a *= .70 + .60 * mix(.5, l3.g, near); a = mix(a, vec3(.27, .26, .15), smoothstep(.60, .78, l3.r * .5 + l1.r * .5) * .35 * near); // lichen
  ao = 1. - .70 * clamp(crack, 0., 1.); return a;
}
/** Cloth woven in bands: plain ones, stripes, and rows of stepped diamonds. p: across, and along the warp. much: how much of it is cloth. */
void woven(inout vec3 a, inout vec3 n, vec3 p, float much, float dist){
  float y = p.y * 27., band = floor(y), f = fract(y), kind = mod(band, 5.), k = much * exp(-dist * .030); if (k < .01) return; vec3 cream = vec3(.52, .455, .345), deep = a * .28, c = a;
  if (kind < .5) c = mix(cream, deep, step(.34, f) * step(f, .66)); else if (kind < 1.5){ float x = floor((p.x + p.z * .6) * 150.) / 150. * 34.; float d = abs(fract(x) - .5) * 2. + abs(floor(f * 6.) / 5. - .5) * 2.; c = mix(a, cream, step(d, .95) - step(d, .40)); } else if (kind > 2.5 && kind < 3.5) c = mix(deep, vec3(.50, .31, .07), step(.40, f) * step(f, .60));
  a = mix(a, c, k * .92); float thread = sin(p.y * 1700.) * sin((p.x + p.z) * 1700.); a *= 1. + .16 * thread * much * exp(-dist * .35);
}
/** The clothes of the high valleys. */
void dressed(inout vec3 a, inout vec3 n, vec3 p, vec4 la, float rest, float dist){
  if (la.x > .02) woven(a, n, p, la.x, dist);
  float x = abs(p.x); if (la.w + la.y < .4 || p.y < .862 || p.y > .955 || p.z < -.03 || dist > 40.) return; // a face, drawn finer than it could be sculpted
  vec3 c = SKIN * mix(vec3(1.), vec3(1.25, .80, .72), smoothstep(.022, .0, length(vec2(x - .031, p.y - .896))) * .55); float e = .0008 + dist * .0003, front = smoothstep(.025, .035, p.z);
  c = mix(c, vec3(.27, .075, .055), smoothstep(e, -e, length(vec2(x / 2.6, p.y - .8735 - x * x * 9.)) - .0042) * front * .75); vec2 q = vec2(x - .0225, p.y - .9175);
  float lid = length(q * vec2(.62, 1.) + vec2(0., .0014)) - .0056; c = mix(c, vec3(.62, .58, .52), smoothstep(e, -e, lid) * front); c = mix(c, vec3(.020, .012, .009), max(smoothstep(e, -e, length(q) - .0050) * smoothstep(e, -e, lid), smoothstep(e, -e, abs(lid) - .0009) * step(0., q.y)) * front);
  c = mix(c, vec3(.022, .016, .014), smoothstep(e, -e, length(vec2(q.x * .30, q.y - .0160 + q.x * q.x * 14.)) - .0021) * front * .85); c = mix(c, vec3(.022, .017, .015) * (.7 + .6 * texture2D(uDetail, vec2(p.x * 60., p.y * 4.)).g), smoothstep(.0445, .0485, x + max(p.y - .93, 0.) * .8 - (.03 - min(p.z, .03)) * .1)); a = mix(a, c, clamp(la.w + la.y, 0., 1.));
}
/** A house: walls of field stone, and a roof of mountain grass. */
void housed(inout vec3 a, inout vec3 n, vec3 p, vec4 la, float rest, float dist){
  vec3 side = normalize(vec3(n.z, .0001, -n.x)); float ao; if (rest > .5 && abs(n.y) < .7 && p.y < .75){ vec3 tone = a; a = walling(vec2(p.x + p.z, p.y) * vec2(6.2, 6.6), side, n, dist, ao) * tone * 3.6; a *= mix(.45, 1., ao); }
  else if (la.x > .4){ float s = texture2D(uDetail, vec2(p.x * 5.3, p.z * .22 + p.y * .15)).g, lay = fract((1. - p.y) * 5.6 + texture2D(uDetail, vec2(p.x * .9, .3)).r * .7); a = mix(a * .42, a * vec3(1.32, 1.28, 1.15), s * .75 + .25 * texture2D(uDetail, p.xz * .9).r) * mix(1.08, .55, smoothstep(.72, 1., lay)); n = normalize(n + side * (s - .5) * .8 * exp(-dist * .02)); a = mix(a, vec3(.10, .11, .045), smoothstep(.60, .78, texture2D(uDetail, p.xz * .6 + 2.).r) * .35); }
}
/** What grows where. x: 0 wild grass, 1 barley, 2 potatoes, 3 bare earth. y: a number of its own for each field. */
vec2 field(vec2 p){
  vec2 q = p - PEAK_TOP; float t = atan(q.x, q.y), a = length(q) / star(t), lane = floor((a - 34.) / 8.5), wide = mix(.16, .34, hash13(vec3(lane, 4., 1.))); if (distance(p, PEAK_FIELD) < 62.){ q = p - PEAK_FIELD; t = atan(q.x, q.y); lane = floor(length(q) / 11.) + 40.; wide = .55; }
  float id = floor(t / wide + lane * .37), k = hash13(vec3(id, lane, 9.)); return vec2(k < .34 ? 0. : k < .66 ? 1. : k < .88 ? 2. : 3., fract(k * 17.3));
}
`;
const HAZE = /* glsl */ `
  c = mix(vec3(.50, .63, .80), vec3(.155, .315, .62), smoothstep(0., .26, up)); c = mix(c, vec3(.020, .070, .235), smoothstep(.14, .85, up)); c *= mix(vec3(.80, .88, .98), vec3(1.), smoothstep(-.9, .5, dot(d, uSunDir)));
  c += vec3(1., .84, .62) * (pow(max(s, 0.), 6.) * .15 + pow(max(s, 0.), 60.) * .45);
`;
const HEAVEN = /* glsl */ `
  c += stars(d) * smoothstep(.55, .95, up) * .35; c = disc(c, d, normalize(vec3(.34, .42, -.84)), .062, vec3(.95, .97, 1.), .30, vec3(.8, .5, .2));
  // Ice clouds, combed out by the wind.
  vec2 q = d.xz / (up + .12); float w1 = texture2D(uDetail, vec2(dot(q, WIND) * .016 + uTime * .0004, dot(q, vec2(-WIND.y, WIND.x)) * .075)).r, w2 = texture2D(uDetail, vec2(dot(q, WIND) * .06 + uTime * .0007, dot(q, vec2(-WIND.y, WIND.x)) * .34) + w1 * .05).r, thin = w1 * .66 + w2 * .34;
  c = mix(c, vec3(.92, .94, .97) + vec3(1., .8, .5) * pow(max(s, 0.), 8.) * .5, smoothstep(.50, .86, thin) * smoothstep(.05, .28, up) * .55);
  // A faint rainbow stands opposite the Sun, as Andean flags remember it.
  float bow = (acos(clamp(dot(d, -uSunDir), -1., 1.)) - .70) / .055; if (bow > 0. && bow < 1.) c += (.5 + .5 * cos(6.283 * (vec3(0., .33, .67) + (1. - bow) * .78 + .02))) * smoothstep(0., .25, bow) * smoothstep(1., .75, bow) * .10 * smoothstep(-.02, .05, d.y);
  c += vec3(1., .92, .76) * smoothstep(.99955, .99975, s) * 30. + vec3(1., .82, .56) * pow(max(s, 0.), 900.) * 3.;
`;
const FLOOR_VERTEX = /* glsl */ `
varying vec3 vW;
void main(){ // Rings round the mountain, with one along each edge of each step.
  float a = position.y, t = position.x, s = star(t); vec2 d = vec2(sin(t), cos(t)), p = PEAK_TOP + d * a * s; float h;
  if (a < 156.){ h = terraces(p, t, a); if (distance(p, PEAK_OTHER) < 90.) h = max(h, land(p)); if (abs(p.x) < 4.7 && p.y > PEAK_TOP.y && flight(p.y - PEAK_TOP.y) > 0.) h -= 1.1; } // the stairs are a model of their own
  else h = max(land(p), cloudTop(p));
  if (a < 156.) h += printed(p); vW = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const FLOOR = /* glsl */ `
varying vec3 vW;
// The sea of cloud. It laps at the slopes and is lit from one side.
vec3 domes(vec2 u){ // x: how high the nearest head stands, from 0 to 1. yz: how steeply it falls away
  vec2 b = floor(u), g = vec2(0.); float m = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 c = b + vec2(i, j); vec3 h = hash33(vec3(c, 11.)); vec2 r = u - c - .5 - (h.xy - .5) * .9; float big = .50 + .75 * h.z, d = 1. - dot(r, r) / (big * big); if (d > m){ m = d; g = -2. * r / (big * big); } } return vec3(m, g);
}
vec3 overcast(vec3 c, vec2 p, float y, vec3 rd, float dist, float ground){
  float top = cloudTop(p); if (top + 16. - min(ground, y) < -6.) return c; vec2 w = vec2(uTime * .55, uTime * .22), q = p + w, swirl = (texture2D(uDetail, q * .0062).ba - .5) * 30. + (texture2D(uDetail, q * .021).ba - .5) * 9.;
  vec3 a = domes((q + swirl) / 78.), b = domes((q + swirl * .7) / 27. + 5.), e = domes((q + swirl * .4) / 9.5 + 9.); float f1 = exp(-dist * .0016), f2 = exp(-dist * .0045); float k = a.x * .58 + b.x * .29 * mix(.6, 1., f1) + e.x * .13 * f2, fine = texture2D(uDetail, q * .045).r;
  float deep = top + (k - .52) * 24. + (fine - .5) * 5. - min(ground, y), soft = smoothstep(-5., 6., deep); if (soft <= .001) return c;
  vec2 g = a.yz * .30 + b.yz * .27 * f1 + e.yz * .20 * f2, h = vec2(cloudTop(p + vec2(6., 0.)) - top, cloudTop(p + vec2(0., 6.)) - top) / 6.; vec3 n = normalize(vec3(-g.x - h.x, 1., -g.y - h.y) + vec3(texture2D(uDetail, q * .03).b - .5, 0., texture2D(uDetail, q * .03).a - .5) * .5);
  float l = smoothstep(-.05, .90, dot(n, uSunDir)), hollow = smoothstep(.02, .62, k), back = pow(max(dot(rd, uSunDir), 0.), 5.), shade = mix(.55, 1., baked(p).w);
  vec3 cloud = mix(vec3(.40, .48, .62), vec3(1.10, 1.03, .94), (l * .8 + .2 * hollow) * mix(.45, 1., hollow) * shade); cloud += vec3(1., .82, .58) * back * .4 * hollow; return mix(c, cloud, soft);
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; vec4 here = baked(p); if (dot(here.yz, here.yz) > 1.2){ float e = 4.5; here.yzw = (here.yzw + baked(p + vec2(e, 0.)).yzw + baked(p - vec2(e, 0.)).yzw + baked(p + vec2(0., e)).yzw + baked(p - vec2(0., e)).yzw) * .2; } // on a cliff one step across is many down, so what is known of it is spread out
  vec3 slope = normalize(vec3(here.y, 1., here.z));
  vec2 q = p - PEAK_TOP; float r = length(q), t = atan(q.x, q.y), a = r / star(t), near = exp(-dist * .014), h = vW.y;
  float hill = distance(p, PEAK_FIELD), other = distance(p, PEAK_OTHER); bool mine = a < 156.5 && (other > 90. || here.x < steps(a) + 1.5);
  vec4 broad = texture2D(uDetail, p * .0052), mid = texture2D(uDetail, p * .037), fine = texture2D(uDetail, p * .41), grain = texture2D(uDetail, p * 1.7 + .3);
  vec3 n = slope, alb; float ao = 1., sun = here.w, rough = 0., thick = 0.;
  float base = steps(a), walled = mine ? wall(a) : 0., bare = mine ? smoothstep(-.6, .5, spur(t, a, p) - base) : 1.; if (mine && walled < .5 && bare < .02) n = vec3(0., 1., 0.);
  if (mine && bare < .98 && walled > .5){ // a wall that holds up a step
    vec2 o = q / r; float k = starSlope(t) / star(t); vec3 out2 = normalize(vec3(o.x, 0., o.y) - vec3(o.y, 0., -o.x) * k), side = vec3(out2.z, 0., -out2.x); n = normalize(out2 + vec3(0., .13, 0.));
    float inner = floor(a + .001), top = steps(inner - .4), up = top - h, foot = 8.667 - up; alb = walling(vec2(t * inner * 1.02, h), side, n, dist, ao);
    // Rain runs down it, moss holds on near the ground, and grass hangs over the edge.
    float run = texture2D(uDetail, vec2(t * inner * .16, h * .012)).r; alb *= .72 + .5 * run; float moss = smoothstep(.50, .74, texture2D(uDetail, vec2(t * inner * .05, h * .035)).r * .65 + mid.r * .2 + .30 * smoothstep(3.2, 0., foot) + .12 * ao); alb = mix(alb, vec3(.090, .098, .036) * (.7 + .7 * fine.g), moss * .75);
    float hang = texture2D(uDetail, vec2(t * inner * .43, .2)).r * 1.3 + texture2D(uDetail, vec2(t * inner * 2.1, h * .05)).r * .9 - .35; if (up < hang) { alb = mix(vec3(.17, .150, .058), vec3(.33, .27, .11), texture2D(uDetail, vec2(t * inner * 3.7, h * .10)).g); n = normalize(out2 + vec3(0., .5, 0.) + side * (fine.b - .5)); ao = .9; }
    ao *= mix(.42, 1., smoothstep(0., 3.5, foot)); sun = baked(p + out2.xz * 1.5).w; if (bare > .02){ vec3 m = slope; float o2; vec3 rk = crag(vW, m, dist, o2); alb = mix(alb, rk, bare); n = normalize(mix(n, m, bare)); ao = mix(ao, o2, bare); }
  } else {
    float flat2 = mine ? (1. - bare) : smoothstep(.80, .90, slope.y + (mid.r - .5) * .10) * (hill < 72. || other < 40. ? 1. : smoothstep(.86, .95, slope.y));
    vec3 rk = vec3(0.), m = slope; float o2 = 1.; if (flat2 < .99) rk = crag(vW, m, dist, o2);
    // Grass, dry at this height, and fields in rows that follow each step.
    vec3 g = mix(vec3(.115, .110, .052), vec3(.270, .215, .110), clamp(broad.r * .5 + mid.r * .55 - .02, 0., 1.)); g = mix(g, vec3(.115, .130, .045), smoothstep(.55, .8, broad.r) * .6); vec3 gn = vec3(0., 1., 0.); if (!mine) gn = slope;
    bool tilled = (mine && a > 35. && a < 153.) || hill < 50.; float path = 0.;
    if (mine) path = max(max(smoothstep(1.7, 1.1, abs(a - 65. + (mid.r - .5) * 1.4)), smoothstep(1.7, 1.1, abs(a - 105. + (mid.r - .5) * 1.4))), smoothstep(1.9, 1.2, abs(a - 146. + (mid.r - .5) * 1.4))); if (hill < 62.) path = max(smoothstep(7.5, 6., hill + (mid.r - .5) * 3.), smoothstep(1.7, 1.1, abs(hill - 27. + (mid.r - .5) * 2.)));
    if (tilled){ vec2 f = field(p); float rows = (hill < 62. ? hill : a) / (f.x > 1.5 ? 1.15 : .62), e = fwidth(rows), line = .5 + .5 * sin(rows * 6.283), fade = smoothstep(.7, .2, e), row = mix(.5, line, fade);
      vec3 earth = vec3(.115, .078, .052) * (.7 + .6 * fine.g), crop = f.x < .5 ? g : f.x < 1.5 ? mix(earth, vec3(.42, .315, .115), .35 + .6 * row) : f.x < 2.5 ? mix(earth, vec3(.085, .125, .040), .15 + .8 * row) : earth * (.7 + .5 * row); g = mix(g, crop * (.86 + .28 * f.y), .92); if (f.x > .5) gn.xz += (q / r) * cos(rows * 6.283) * fade * (f.x > 1.5 ? .42 : .18); }
    vec3 dirt = mix(vec3(.205, .160, .118), vec3(.315, .262, .205), mid.r) * (.76 + .48 * grain.g); g = mix(g, dirt, path * .92); thick = 1. - path;
    gn.xz += (fine.ba - .5) * mix(.55, .22, path) + (grain.ba - .5) * .8 * near; g *= .80 + .40 * mix(.5, grain.g, near); 
    if (mine){ float gap = a < 34. ? 9. : 9.; for (int i = 0; i < 9; i++){ float w = float[9](35., 43.5, 52., 76., 84.5, 93., 116., 124.5, 133.)[i]; if (a >= w) gap = (a - w) * star(t); } if (a > 34.9) ao *= mix(.45, 1., smoothstep(0., 3.2, gap)); if (a > 34.9 && gap < .8){ g = mix(vec3(.16, .13, .085), g, smoothstep(.1, .8, gap)); }
      float lip = 9.; for (int i = 0; i < 10; i++){ float w = float[10](34., 42.5, 51., 75., 83.5, 92., 115., 123.5, 132., 156.)[i]; if (a <= w) lip = min(lip, (w - a) * star(t)); } if (lip < .75){ float al = t * (a + lip) * .8, st = fract(al); g = mix(g, vec3(.27, .245, .215) * (.6 + .6 * hash13(vec3(floor(al), floor(a), 1.))) * (.8 + .4 * grain.g) * mix(.4, 1., smoothstep(0., .07, st) * smoothstep(1., .93, st)), smoothstep(.75, .66, lip + (fine.r - .5) * .2)); gn.xz += (fine.ba - .5) * .3; } } // flat stones along the edge
    if (mine && a < 34.){ // the court at the top, paved with great slabs, and a circle of brass to read the sky by
      vec4 s = fitted(p * .52); vec3 slab = mix(vec3(.185, .175, .165), vec3(.305, .278, .245), s.y * .6 + mid.r * .4) * (.80 + .40 * mix(.5, grain.g, near)); float j = smoothstep(.015, .07 + dist * .0016, s.x); vec3 sn = normalize(vec3((fine.ba - .5) * .35 - s.zw * smoothstep(.12, .02, s.x) * .25 * near, 1.).xzy); float ray = abs(fract(t / 6.28318 * 24.) - .5) / 24. * 6.28318 * r, brass = smoothstep(.16, .11, abs(r - 21.)) + smoothstep(.10, .06, abs(r - 22.2)) + smoothstep(.10, .05, ray) * step(21., r) * step(r, 22.2);
      float worn = smoothstep(34., 31., a + (mid.r - .5) * 3.); g = mix(g, slab * mix(.38, 1., j), worn); g = mix(g, vec3(.42, .27, .10), clamp(brass, 0., 1.) * .85); gn = normalize(mix(gn, sn, worn)); rough = clamp(brass, 0., 1.); thick *= 1. - worn; }
    if (abs(p.x) < 4.2 && q.y > 30. && q.y < 171. && mine){ vec4 s = fitted(p * vec2(.62, .8)); float in2 = smoothstep(4.2, 3.4, abs(p.x) + (mid.r - .5) * 1.2); g = mix(g, mix(vec3(.20, .185, .17), vec3(.35, .315, .27), s.y) * (.8 + .4 * grain.g) * mix(.4, 1., smoothstep(.02, .09, s.x)), in2); thick *= 1. - in2; } // the way between the flights of stairs
    alb = mix(rk, g, flat2); n = normalize(mix(m, gn, flat2)); ao = mix(o2, ao, flat2); thick *= flat2;
    // Snow: on what faces up, more of it higher and further away.
    float high2 = smoothstep(60., 175., h + (broad.r - .5) * 60.), snow = high2 * smoothstep(150., 230., length(p)) * smoothstep(.46, .66, slope.y + (mid.r - .5) * .34 + (broad.r - .5) * .2); if (mine && a > 35. && a < 92.) snow = max(snow, .85 * smoothstep(.60, .70, mid.r * .55 + broad.r * .45 + .10 * smoothstep(60., 36., a)) * smoothstep(.02, .3, thick));
    if (snow > .01){ vec3 sn = normalize(slope + vec3((mid.b - .5) * .5 + (fine.b - .5) * .2 * near, 0., (mid.a - .5) * .5 + (fine.a - .5) * .2 * near)); alb = mix(alb, vec3(.50, .54, .60), snow); n = normalize(mix(n, sn, snow)); ao = mix(ao, 1., snow * .8); }
  }
  float e = .075; if (mine && walled < .5 && dist < 60.){ float a0 = printed(p); vec2 g = vec2(printed(p + vec2(e, 0.)) - a0, printed(p + vec2(0., e)) - a0) / e; n = normalize(n - vec3(g.x, 0., g.y) * .8); alb *= 1. - .25 * clamp(abs(a0) * 6., 0., 1.); }
  float lit = max(dot(n, uSunDir), 0.) * sun * shaded(vW, walled > .5 ? n : vec3(0., 1., 0.), dist);
  vec3 c = alb * (SUNC * lit + ambient(n) * ao); c += alb * SUNC * .10 * thick * pow(max(dot(rd, uSunDir), 0.), 3.) * sun; // light comes through the grass
  if (rough > .01){ vec3 k = reflect(rd, n); c += vec3(.9, .6, .25) * (haze(normalize(vec3(k.x, abs(k.y) + .05, k.z))) * .5 + SUNC * pow(max(dot(k, uSunDir), 0.), 40.) * sun) * rough * .5; }
  c = overcast(c, p, h, rd, dist, here.x);
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export const look: Look = {
  // High and to the right, so that it grazes the walls and every step throws a shadow on the one below.
  sun: [0.8, 0.5, 0.2],
  mist: 0.0006,
  colours: COLOURS,
  ambient: AMBIENT + MATERIALS,
  haze: HAZE,
  heaven: HEAVEN,
  floor: { vertexShader: FLOOR_VERTEX, fragmentShader: FLOOR },
  models: [
    'yachay-weaver',
    'yachay-runner',
    'yachay-herder',
    'yachay-llama',
    'yachay-pack',
    'yachay-house',
    'yachay-condor',
    'hearth',
    'cairn',
  ],
  visitor: {
    model: 'yachay-visitor',
    cloth: { tint: C('#cfc4ae'), trim: C('#a8322c') },
    defines: { WEAVE: '9.', ROUGH: '.7', DUSTY: '.4', FINISH: 'dressed' },
    act: Act.Astride,
  },
  film: { corner: 0.3, grain: 0.5, punch: 1 },
  exposure: 0.94,
};
