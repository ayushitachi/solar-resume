// The shape and the light of Kōrero's cave, as sums that every shader there shares. The Moon shines in through holes in a
// roof as high as a sky, three lamps sweep the dark, and fires burn on the islands. Everything else is lit by glow-worms.
import type { Triple } from '../types';

export const LEVEL = -0.8; // the water
export const LIGHTS = [
  { x: -96, z: -8, top: 41 },
  { x: 8, z: -128, top: 48 },
  { x: 112, z: 14, top: 39 },
];
/** Smaller islands, where people live. */
export const ISLES = [
  { x: -34, z: 74, r: 17 },
  { x: 92, z: 122, r: 20 },
  { x: -176, z: 82, r: 18 },
  { x: -128, z: -132, r: 21 },
  { x: 142, z: -120, r: 18 },
  { x: -36, z: 206, r: 18 },
  { x: 226, z: -10, r: 15 },
];
/** How far across the ground around a lighthouse reaches. */
export const SHORE = 23;
export const ROOF = 112;
/** The Moon, high and ahead of whoever arrives, so that shadows fall toward them. */
export const MOON: Triple = [-0.36, 0.84, -0.4];
/** Light falls at a slant, so each hole in the roof is to one side of the ground it lights. */
const slant = [MOON[0] / MOON[1], MOON[2] / MOON[1]];
/** Where moonlight lands, and how wide it is. */
const POOLS = [...LIGHTS.map((s) => ({ ...s, r: SHORE + 3 })), ...ISLES.map((s) => ({ ...s, r: s.r * 0.86 }))];
export const HOLES = POOLS.map((s) => ({ x: s.x + slant[0] * ROOF, z: s.z + slant[1] * ROOF, r: s.r }));
/** One fire for each island. By the lighthouses it is a little way off, on the side that visitors come from. */
export const FIRES = [
  ...LIGHTS.map((s) => {
    const a = Math.atan2(-s.x, 60 - s.z);
    return { x: s.x + Math.sin(a) * 11, z: s.z + Math.cos(a) * 11 };
  }),
  ...ISLES.map(({ x, z }) => ({ x, z })),
];

const f1 = (n: number) => n.toFixed(1),
  at2 = (p: { x: number; z: number }) => `vec2(${f1(p.x)}, ${f1(p.z)})`,
  list = (type: string, items: string[]) => `${type}[${items.length}](${items.join(', ')})`;

/** Light in the air: the beams of the three lamps, and moonlight under each hole. This comes before everything else. */
export const GROTTO_AIR = /* glsl */ `
uniform vec4 uLamps[3]; uniform vec3 uBeams[3]; uniform vec4 uLantern; // where each lamp is and how far its beam gets, which way it points, and the visitor's own light
const vec3 TONES[3] = ${list('vec3', ['vec3(1., .60, .24)', 'vec3(.42, .74, 1.)', 'vec3(1., .42, .40)'])};
const vec3 WORM = vec3(.16, .80, .92);
const vec3 POOLS[${POOLS.length}] = ${list(
  `vec3`,
  POOLS.map((p) => `vec3(${f1(p.x)}, ${f1(p.z)}, ${f1(p.r)})`),
)};
/** How much of a soft-edged tube of light a ray passes through. o: the ray's start, from the foot of the tube. a: which way it runs. grow: how much wider it gets per metre. */
float tube(vec3 o, vec3 rd, float dist, vec3 a, float wide, float grow, out float s, out vec3 off){
  float b = dot(rd, a), d = dot(rd, o), e = dot(a, o), den = max(1. - b * b, .002), t = (b * e - d) / den; s = (e - b * d) / den; if (s < 0. && grow > 0.){ s = 0.; t = -d; }
  off = o + rd * t - a * s; float w = wide + grow * s, h2 = dot(off, off) / (w * w); if (h2 > 7.) return 0.; float k = sqrt(den) / w, p = (dist - t) * k, q = t * k; return exp(-h2) / k * .89 * max(p / sqrt(1. + p * p) + q / sqrt(1. + q * q), 0.);
}
vec3 lightIn(vec3 c, vec3 rd, float dist){
  float s; vec3 off;
  for (int i = 0; i < 3; i++){ vec3 o = cameraPosition - uLamps[i].xyz, a = uBeams[i]; float g = tube(o, rd, dist, a, .9, .066, s, off); if (g <= 0.) continue; float w = .9 + .066 * s, mist = .45 + 1.1 * vnoise((uLamps[i].xyz + a * s + off) * .045 + vec3(uTime * .06, uTime * -.02, 0.)); // rays that point at the eye are brighter
    c += TONES[i] * g / (w * w) * exp(-s * .006) * smoothstep(uLamps[i].w + 5., uLamps[i].w - 7., s) * mist * (.045 + .30 * pow(max(-dot(rd, a), 0.), 6.)); }
  for (int i = 0; i < ${POOLS.length}; i++){ vec3 o = cameraPosition - vec3(POOLS[i].x, 0., POOLS[i].y); float g = tube(o, rd, dist, uSunDir, POOLS[i].z * .62, 0., s, off); if (g <= 0.) continue; vec3 side = normalize(cross(uSunDir, vec3(0., 0., 1.))); float u = dot(off, side) + dot(off, cross(uSunDir, side)) * .7;
    c += vec3(.44, .66, .95) * g * .0032 * (.35 + 1.3 * vnoise(vec3(u * .23, float(i) * 7., uTime * .07))) * smoothstep(-6., 26., s + 8.); }
  return c;
}
`;

/** The shape of the ground and the roof. */
export const CAVE = /* glsl */ `
#if BIOME == 5
float isles(vec2 p){
  float w = (vnoise(vec3(p * .055, 2.)) - .5) * 11. + (vnoise(vec3(p * .19, 5.)) - .5) * 5., d = 1e3;
  ${LIGHTS.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(SHORE)});`).join(' ')}
  ${ISLES.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(s.r)});`).join(' ')}
  if (d > 26.) return -7.; d += w * .8; float h = mix(-7., 2.7, smoothstep(8., -7., d)), shore = smoothstep(-13., -5., d);
  // Rock breaks along its beds, so the shore goes down in steps.
  float u = h * .85 + (vnoise(vec3(p * .13, 9.)) - .5) * 2.2; h = mix(h, h + (floor(u) + smoothstep(.35, .95, fract(u)) - u) / .85, .8 * shore);
  float top = smoothstep(-3., -8., d); // it is flatter where people live
  h = mix(h, 2.4 + (h - 2.4) * .35, top); h += (vnoise(vec3(p * .5, 1.)) - .5) * mix(1.4, .35, top) * shore + (vnoise(vec3(p * .16, 3.)) - .5) * 1.1 * (1. - shore) + (vnoise(vec3(p * 1.7, 4.)) - .5) * .22;
  return h;
}
/** How far a point is from the nearest hole in the roof. Below zero is open sky. */
float open(vec2 p){ float d = 1e3; ${HOLES.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(s.r)});`).join(' ')} return d + (vnoise(vec3(p * .07, 8.)) - .5) * 16.; }
/** Moonlight on the ground, with a ragged edge. */
float pool(vec2 p){ float k = 0., r = (vnoise(vec3(p * .10, 8.)) - .5) * 9. + (vnoise(vec3(p * .33, 6.)) - .5) * 4.; for (int i = 0; i < ${POOLS.length}; i++) k = max(k, smoothstep(5., -6., distance(p, POOLS[i].xy) + r - POOLS[i].z)); return k; }
/** The underside of the roof. */
float roof(vec2 p){
  float o = open(p), big = vnoise(vec3(p * .0085, 4.)), mid = vnoise(vec3(p * .031, 6.)), fine = vnoise(vec3(p * .12, 7.));
  return ${f1(ROOF)} + (big - .5) * 66. + (mid - .5) * 24. - pow(max(fine, 0.), 3.) * 26. * smoothstep(.35, .7, mid) * smoothstep(0., 24., o) + 40. * square(smoothstep(20., -4., o)) + (abs(fract(p.x * .012 + big * 2.) - .5) - .25) * 14.;
}
/** One layer of glow-worms on a flat patch q. px: the size of a pixel there. */
float sown(vec2 q, float cell, float size, float px, float drift, float seed){
  float fade = smoothstep(cell * .30, cell * .12, px), mean = .05 * drift; if (fade <= 0.) return mean; vec2 g = q / cell; vec3 h = hash33(vec3(floor(g), seed)); float s = max(size, px * .85), r = length(fract(g) - .5 - (h.xy - .5) * .62) * cell;
  return mix(mean, step(h.z, .10 + drift * .85) * exp(-r * r / (s * s)) * min(1., size * size / (s * s) * 2.2) * (.35 + 1.3 * h.x * h.x) * (.7 + .3 * sin(uTime * (.4 + h.x) + h.y * 40.)), fade);
}
/** Glow-worms on rock at w that faces n, thickest in drifts, like stars. x: points of light. y: the glow between them. */
vec2 worms(vec3 w, vec3 n, float dist){
  vec3 k = abs(n); vec2 q = k.y > .55 ? w.xz : k.x > k.z ? w.zy : w.xy; float px = dist * .00085, a = vnoise(w * .021 + 3.), b = vnoise(w * .067 + 9.), band = smoothstep(.17, .0, abs(vnoise(vec3(w.xz * .0062, 12.)) - .5)), drift = smoothstep(.40, .78, a * .55 + b * .30 + band * .30);
  return vec2(sown(q, 4.6, .20, px, drift * .8, 5.) * 1.9 + sown(q + 31.7, 2.1, .105, px, drift, 8.) + sown(q * 1.1 + 11.3, 1.05, .06, px, drift * drift, 11.) * .7, drift * drift * (.4 + .6 * b));
}
/** The rings of light that carry a conversation from one lighthouse to the next. */
vec3 talk(vec2 p){
  vec3 c = vec3(0.);
  for (int i = 0; i < 3; i++){ float t = mod(uTime * .9 - float(i) * 7., 21.), d = distance(p, uLamps[i].xz), r = t * 23., back = (r - d) / 7.; if (d > r + 6. || back > 8.) continue; float front = exp(-square((d - r) / 1.3)), tail = back > 0. ? exp(-back) * .30 * pow(.5 + .5 * sin(d * 1.15), 3.) : 0.; c += mix(TONES[i], WORM, .35) * (front + tail) * exp(-r / 130.) * smoothstep(21., 15., t); }
  return c;
}
#endif
`;

/** What lights a surface here, and what stone looks like. */
export const GROTTO_LIGHT = /* glsl */ `
/** The soft light of the roof above, and a little of it back from the water. */
vec3 ambient(vec3 n){ return mix(vec3(.022, .062, .074), vec3(.100, .270, .325), square(.5 + .5 * n.y)) + vec3(.030, .052, .070) * (1. - abs(n.y)); }
const vec2 FIRES[${FIRES.length}] = ${list('vec2', FIRES.map(at2))};
/** Light at a point from the fires, the visitor's lantern and the three beams. */
vec3 nearby(vec3 w, vec3 n){
  vec3 c = vec3(0.);
  if (w.y < 32.) for (int i = 0; i < ${FIRES.length}; i++){ vec3 l = vec3(FIRES[i].x, 4.6, FIRES[i].y) - w; float d2 = dot(l, l); if (d2 > 700.) continue; c += vec3(1., .56, .26) * (.25 + .75 * max(dot(n, l) / sqrt(d2 + .01), 0.)) * 7.5 / (1. + d2 * .085) * square(1. - d2 / 700.) * (.88 + .12 * sin(uTime * 7. + float(i) * 9.) * sin(uTime * 4.3 + float(i))); }
  vec3 l = uLantern.xyz - w; float d2 = dot(l, l); if (d2 < 900.) c += vec3(1., .74, .48) * (.2 + .8 * max(dot(n, l) / sqrt(d2 + .01), 0.)) * uLantern.w / (1. + d2 * .055) * square(1. - d2 / 900.);
  for (int i = 0; i < 3; i++){ vec3 v = w - uLamps[i].xyz; float s = dot(v, uBeams[i]); if (s > 0. && s < uLamps[i].w + 16.){ float r = .9 + .066 * s, k = exp(-(dot(v, v) - s * s) / (r * r)); c += TONES[i] * k * max(.15 - dot(n, normalize(v)), 0.) * 9. / (1. + s * .014); } }
  return c;
}
vec3 tangle(vec3 w, vec3 n, float s, out float soft, out float grain){ // the pattern of a surface seen from three sides at once. Gives its slope
  vec3 k = pow(abs(n), vec3(4.)); k /= k.x + k.y + k.z + 1e-4; vec4 a = texture2D(uDetail, w.zy * s), b = texture2D(uDetail, w.xz * s), c = texture2D(uDetail, w.xy * s), m = a * k.x + b * k.y + c * k.z; soft = m.r; grain = m.g;
  return vec3(0., a.a - .5, a.b - .5) * k.x + vec3(b.b - .5, 0., b.a - .5) * k.y + vec3(c.b - .5, c.a - .5, 0.) * k.z;
}
/** Limestone: beds of different greys, stains where water runs, and grain. n is roughened. Gives its colour, and in a how wet it is. */
vec4 limestone(vec3 w, inout vec3 n, float dist){
  float a, b, c, d, e, f, near = exp(-dist * .016); vec3 g1 = tangle(w, n, .023, a, b), g2 = tangle(w, n, .13, c, d), g3 = vec3(0.); e = f = .5; if (near > .03) g3 = tangle(w, n, .71, e, f); float steep = smoothstep(.92, .6, abs(n.y)), run = texture2D(uDetail, vec2((w.x + w.z) * .11, w.y * .008)).r, bed = texture2D(uDetail, vec2(w.y * .035 + a * .10, .37)).r;
  float crack = smoothstep(.055, .0, abs(c - .5)) * smoothstep(.35, .6, a) * .7 + smoothstep(.05, .0, abs(e - .47)) * .35 * near, lay = texture2D(uDetail, vec2(w.y * .21 + a * .22 + c * .05, .5)).r;
  n = normalize(n + g2 * 1.7 + g3 * 1.9 * near + vec3(0., (lay - .5) * 1.1 * steep, 0.)); vec3 s = mix(vec3(.080, .088, .090), vec3(.285, .270, .240), smoothstep(.15, .85, a * .35 + c * .3 + bed * .35)); s *= .62 + .76 * mix(.5, e * .45 + f * .25 + d * .3, .35 + .65 * near); s *= mix(1., .55 + .8 * lay, steep) * (1. - .6 * crack); s = mix(s, vec3(.20, .135, .085), smoothstep(.58, .85, run) * .5 * steep); s *= 1. - .45 * smoothstep(.45, .15, c);
  return vec4(s, smoothstep(.35, .75, mix(c, run, steep) * .5 + (1. - c) * .5));
}
/** The shine on something wet: the roof, the Moon and the lamps in it. */
vec3 wetness(vec3 w, vec3 n, vec3 rd, float sun, vec3 lamps){
  vec3 r = reflect(rd, n); float graze = .04 + .96 * pow(1. - clamp(dot(n, -rd), 0., 1.), 5.);
  return (haze(normalize(vec3(r.x, abs(r.y) + .03, r.z))) * 1.6 + WORM * .06 * max(r.y, 0.)) * graze * 1.2 + SUNC * sun * (pow(max(dot(r, uSunDir), 0.), 60.) * .9 + pow(max(dot(r, uSunDir), 0.), 9.) * .035) + lamps * (.02 + graze * .25);
}
`;

/** The ground on the islands: stone by the water, and moss wherever moonlight falls. */
export const GROTTO_FLOOR = /* glsl */ `
varying vec3 vW;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; if (vW.y < SEA - 9.) discard;
  vec4 here = baked(p); vec3 n0 = normalize(vec3(here.y, 1., here.z)), n = n0; float high2 = vW.y - SEA, near = exp(-dist * .02);
  vec4 rock = limestone(vW, n, dist); vec4 mid = texture2D(uDetail, p * .047), fine = texture2D(uDetail, p * .37), tuft = texture2D(uDetail, p * 1.7 + .2);
  // Moss: cushions with dark gaps between them.
  float grow = smoothstep(.70, .90, n0.y + (mid.r - .5) * .35 + (fine.r - .5) * .22) * smoothstep(.7, 2.0, high2 + (mid.r - .5) * 1.8), lump = smoothstep(.2, .8, fine.r); vec3 m = normalize(n0 + vec3(fine.b - .5, 0., fine.a - .5) * 1.5 + vec3(tuft.b - .5, 0., tuft.a - .5) * 1.6 * near);
  vec3 moss = mix(vec3(.030, .050, .022), mix(vec3(.058, .098, .036), vec3(.112, .140, .050), mid.r), lump) * (.55 + .9 * mix(.5, tuft.g, near)); 
  // A path worn down to earth and flat stones, round the fire.
  float worn = 0.; for (int i = 0; i < ${FIRES.length}; i++){ float d = distance(p, FIRES[i]); worn = max(worn, smoothstep(6.4, 2.6, d + (mid.r - .5) * 5.)); } vec3 earth = vec3(.075, .056, .042) * (.5 + 1. * fine.r) * (.7 + .6 * tuft.g);
  float e = .075, made = 0.; if (dist < 60.){ float a = printed(p); vec2 g = vec2(printed(p + vec2(e, 0.)) - a, printed(p + vec2(0., e)) - a) / e; made = clamp(abs(a) * 5. + length(g) * .8, 0., 1.) * exp(-dist * .03); m.xz -= g * .8; }
  grow *= 1. - worn * .9; vec3 a = mix(mix(rock.rgb, earth, worn * .8), moss * (1. - .45 * made), grow); n = normalize(mix(n, m, max(grow, worn * .6)));
  float wet = max(smoothstep(1.5, .1, high2 + (mid.r - .5) * 1.2), rock.a * .45) * (1. - grow), pud = smoothstep(.62, .74, 1. - mid.r + (fine.r - .5) * .12) * smoothstep(.985, .998, n0.y + .01) * (1. - grow * .5) * smoothstep(.8, 1.4, high2); a *= 1. - .55 * wet; a *= 1. - .6 * pud; n = normalize(mix(n, vec3(0., 1., 0.), pud));
  float sun = here.w * shaded(vW, n0, dist), lit = max(dot(n, uSunDir), 0.) * sun; vec3 lamps = nearby(vW, n), c = a * (SUNC * lit + ambient(n) + lamps);
  c += moss * SUNC * .30 * grow * pow(max(dot(rd, uSunDir), 0.), 2.) * sun; c += wetness(vW, n, rd, sun, lamps) * max(wet, pud);
  // Small lights live in the wet stone along the edge.
  c += WORM * exp(-high2 * high2 * 5.) * (.02 + .17 * smoothstep(.55, .85, texture2D(uDetail, p * .31 + vW.y * vec2(.37, -.29) + uTime * .004).r)); vec3 h = hash33(vec3(floor(p * 1.3), 4.)); float r = length(fract(p * 1.3) - .5 - (h.xy - .5) * .7); c += WORM * step(.93, h.z) * exp(-r * r * 500.) * 1.6 * smoothstep(.2, 1., high2) * exp(-dist * .03) * (.5 + .5 * sin(uTime * h.x + h.y * 30.));
  c += talk(p) * .10 * wet;
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

/** Still black water. It shows the cave upside down, taken from the picture that mirror.ts makes. */
export const GROTTO_WATER = {
  vertexShader: `varying vec3 vW; void main(){ vW = vec3(position.x + cameraPosition.x, SEA, position.y + cameraPosition.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragmentShader: /* glsl */ `
varying vec3 vW; uniform vec4 uBody[8];
#ifdef MIRROR
uniform sampler2D uMirror; uniform mat4 uFromMirror;
#endif
vec2 trail(vec2 p){ // the wake. x: how much the water there is stirred. y: the small waves that leave it
  vec2 m = p - uBody[2].xy; if (dot(m, m) > 1600.) return vec2(0.); vec2 s = vec2(0.);
  for (int i = 0; i < 7; i++){ vec2 a = uBody[i].xy, d = uBody[i + 1].xy - a; float L = dot(d, d); if (L < .01) continue; float raw = dot(p - a, d) / L; if (raw < -.04 || raw > 1.04) continue; float t = clamp(raw, 0., 1.), k = (float(i) + t) / 8., off = length(p - a - d * t), wide = .7 + k * 8.; s = max(s, vec2((exp(-square((off - wide) / (.30 + k * 1.1))) * .8 + .8 * smoothstep(.5 + k * 2.4, 0., off)) * (1. - k), exp(-square((off - wide) / (.8 + k * 2.)))) * (1. - k)); }
  return s * uBody[0].w;
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; vec4 here = baked(p); float deep = SEA - here.x, near = exp(-dist * .012); if (deep < -.35) discard;
  vec2 w1 = texture2D(uDetail, p * .031 + uTime * vec2(.0040, .0022)).ba - .5, w2 = texture2D(uDetail, p * vec2(.083, .097) - uTime * vec2(.0050, .0071)).ba - .5, tr = trail(p), g = (w1 * .75 + w2 * .55) * mix(.028, .060, near); vec3 rings = talk(p);
  g += normalize(p - uBody[0].xy + 1e-3) * tr.y * .10 * sin(distance(p, uBody[0].xy) * 2.6 - uTime * 5.) * near + tr.x * w2 * .22;
  for (int k = 0; k < 2; k++){ float cell = k == 0 ? 9. : 5.3; vec2 q = p / cell + float(k) * 7.7, id = floor(q); float beat = uTime * .23 + hash13(vec3(id, 3.)) * 9.; vec3 h = hash33(vec3(id, floor(beat))); if (h.z > .5) continue; vec2 v = (fract(q) - .3 - h.xy * .4) * cell; float r = length(v), t = fract(beat) * 4.3, x = r - t * .55; g += v / (r + .01) * sin(x * 16.) * exp(-x * x * 14.) * exp(-t * 1.3) * .16 * near * smoothstep(cell * .3, cell * .2, r); } // drops from the roof
  vec3 n = normalize(vec3(-g.x, 1., -g.y)), r = reflect(rd, n); r.y = abs(r.y) + .004; float facing = clamp(dot(n, -rd), 0., 1.), fr = .10 + .90 * pow(1. - facing, 3.7);
#ifdef MIRROR
  // Reflections stretch toward the eye, more so when they come from far away.
  float reach = min(dist, 70.) * .75; vec4 a = uFromMirror * vec4(vW + vec3(g.x, 0., g.y) * reach * 3., 1.); vec2 uv = a.xy / a.w; float spread = (.0020 + .012 * smoothstep(0., 110., dist)) * (1. + tr.x * 2.), turn = hash13(vec3(gl_FragCoord.xy, 2.)) - .5; vec3 up = vec3(0.); float sum = 0.;
  for (int i = 0; i < MIRROR; i++){ float t = (float(i) + .5 + turn) / float(MIRROR) * 2. - 1., k = 1. - .8 * t * t; up += min(texture2D(uMirror, clamp(uv + vec2(turn * .0012, t * spread), .002, .998)).rgb, vec3(8.)) * k; sum += k; } up /= sum;
#else
  float t = (${f1(ROOF)} - SEA) / max(r.y, .06), far = dist + t; vec3 up = veil(vec3(.004, .010, .012) + WORM * worms(vec3(p + r.xz * t, ${f1(ROOF)}).xzy, vec3(0., 1., 0.), far).x * 2.2, r, far, 60.);
  for (int i = 0; i < 3; i++){ vec2 l = uLamps[i].xz - p, v = rd.xz / max(length(rd.xz), .001); float along = dot(l, v), side = abs(l.x * v.y - l.y * v.x) + g.x * 20.; if (along > 0.) up += TONES[i] * exp(-side * side / (.6 + along * .05)) * .8 / (1. + along * .018); }
#endif
  // Near the shore the bed shows through, and further out there is nothing.
  vec3 body = vec3(.0008, .0060, .0085);
  if (deep < 4.){ vec3 q = vec3(p.x, here.x, p.y) + rd * .0, m = normalize(vec3(here.y, 1., here.z)); q.xz += rd.xz * deep * .5 - g * 3.; vec4 s = limestone(q, m, dist); float net = texture2D(uDetail, q.xz * .16 + g * 1.5 + uTime * .006).r; body = mix(body, s.rgb * .6 * (SUNC * here.w * .5 * (.5 + 1.2 * smoothstep(.45, .7, net)) + ambient(vec3(0., 1., 0.)) + nearby(q, m) * .7), exp(-max(deep, 0.) * 1.1) * .9) * exp(-max(deep, 0.) * vec3(.9, .28, .22)); }
  body += vec3(.010, .034, .042) * here.w * .5; vec3 c = mix(body, up, fr);
  c += SUNC * pow(max(dot(r, uSunDir), 0.), 240.) * 2.2 * here.w; // the Moon itself, where its light gets down here
  // Living light: in the rings, where the boat has been, along the shore, and in slow shoals far down.
  float s1 = texture2D(uDetail, p * .19 + uTime * .006).r, s2 = texture2D(uDetail, p * .83 - uTime * .011).g, spark = smoothstep(.52, .86, s1 * .55 + s2 * .45), dots = 0.;
  if (dist < 90.){ vec2 q = p * 2.3; vec3 h = hash33(vec3(floor(q), 2.)); float d = length(fract(q) - .5 - (h.xy - .5) * .6), z = max(.10, dist * .0022); dots = exp(-d * d / (z * z)) * step(h.z, .55) * (.5 + .5 * sin(uTime * (1. + h.x * 2.) + h.y * 40.)) * exp(-dist * .02) * min(1., .01 / (z * z)); }
  c += rings * (.10 + .75 * spark + 1.6 * dots); c += vec3(.05, .62, .74) * tr.x * (.10 + 1.0 * spark + 2.4 * dots);
  float edge = smoothstep(1.5, .0, deep); c += WORM * edge * (.05 * spark + .9 * dots * s1) + WORM * .05 * smoothstep(.22, .02, abs(deep - .06 - .05 * sin(uTime * .7 + p.x))) ;
  float shoal = smoothstep(.70, .86, texture2D(uDetail, p * .0070 + uTime * vec2(.0006, .0003)).r); c += vec3(.03, .26, .32) * shoal * (.12 * s1 + 1.6 * dots) * (1. - fr);
  // Mist lies on the water in sheets that drift.
  float sheet = smoothstep(.45, .85, texture2D(uDetail, p * .0052 + uTime * vec2(.0011, .0006)).r * .65 + texture2D(uDetail, p * .017 - uTime * vec2(.0016, .0)).r * .35) * smoothstep(14., 90., dist); c = mix(c, haze(normalize(vec3(rd.x, .02, rd.z))) * 1.25, sheet * .38);
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};

/** The roof, bent out of a fan of points in front of the camera. */
export const GROTTO_ROOF = {
  vertexShader: /* glsl */ `varying vec3 vW, vN; varying float vO; void main(){
  float deep = pow(max(position.y * .5 + .5, 0.), 1.7) * 980. - 130.; vec2 q = vec2(position.x * (190. + max(deep, 0.) * FAN), -deep); float c = cos(uYaw), s = sin(uYaw), e = 1.6; vec2 p = vec2(q.x * c + q.y * s, -q.x * s + q.y * c) + cameraPosition.xz;
  float h = roof(p); vO = open(p); vW = vec3(p.x, h, p.y); vN = vec3(roof(p + vec2(e, 0.)) - h, -e, roof(p + vec2(0., e)) - h); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragmentShader: /* glsl */ `varying vec3 vW, vN; varying float vO; void main(){
  if (vO < 0.) discard; vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n0 = normalize(vN), n = n0; vec4 s = limestone(vW * .55, n, dist * .3); vec2 w = worms(vW, n0, dist);
  vec3 c = s.rgb * (ambient(n) * .45 + WORM * w.y * .34 + nearby(vW, n)); c += vec3(.44, .66, .95) * s.rgb * square(smoothstep(18., 0., vO)) * 1.7; c += WORM * (w.x * 3.4 * smoothstep(0., 12., vO) + w.y * .020);
  gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};

const COLUMN_SHADE = /* glsl */ `
varying vec3 vN, vW; varying float vT;
void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n0 = normalize(vN), n = n0; vec4 s = limestone(vW, n, dist); float low = vW.y - SEA, up = smoothstep(26., 80., vW.y); vec2 w = worms(vW, n0, dist); vec3 lamps = nearby(vW, n);
  float line = smoothstep(2.2, .3, low + s.a * 1.2); s.rgb *= 1. - .6 * line; vec3 c = s.rgb * (ambient(n) * (1. + .5 * up) + lamps + WORM * w.y * up * .4); c += wetness(vW, n, rd, 0., lamps) * (.35 * s.a + .8 * line);
  c += WORM * (w.x * 3. * up + .30 * exp(-low * 1.6) * smoothstep(.5, .85, texture2D(uDetail, vec2(atan(n0.z, n0.x) * 1.7, uTime * .006)).r)); gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`;
/** Columns between the water and the roof, where stone that grew down met stone that grew up. aA: place, width, and its own number. */
export const COLUMN = {
  vertexShader: /* glsl */ `attribute vec4 aA; varying vec3 vN, vW; varying float vT;
vec3 skin(float a, float t, float top){ float k = abs(t * 2. - .86), y = mix(-8., top, t), wide = aA.z * (.46 + 1.25 * pow(k, 3.4)); vec2 d = vec2(cos(a), sin(a)); float flute = abs(sin(a * floor(5. + aA.z * .6) + sin(y * .05 + aA.w) * 1.4)), drip = vnoise(vec3(d * 2.1 + aA.w, y * .035)), shelf = fract(y * .055 + drip * 1.3 + aA.w); wide *= .80 + .30 * drip + .16 * flute + .10 * (1. - shelf) * (1. - shelf) + .06 * vnoise(vec3(d * 7. + aA.w, y * .30)); return vec3(aA.x + d.x * wide + sin(t * 3. + aA.w) * aA.z * .25, y, aA.y + d.y * wide); }
void main(){ float t = position.y, a = position.x * 6.28318, top = roof(aA.xy) + 14.; vec3 q = skin(a, t, top), u = skin(a + .035, t, top) - q, v = skin(a, t + .004, top) - q; vN = normalize(cross(v, u)); vW = q; vT = t; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
  fragmentShader: COLUMN_SHADE,
};
/** Stone that hangs from the roof and has not reached the water. aA: place, length and width. */
export const TOOTH = {
  vertexShader: /* glsl */ `attribute vec4 aA; varying vec3 vN, vW; varying float vT;
vec3 skin(float a, float t, float top){ float y = top - t * aA.z; vec2 d = vec2(cos(a), sin(a)); float drip = vnoise(vec3(d * 2.1 + aA.x, y * .07)), wide = aA.w * (pow(1. - t, .85) * (.75 + .5 * drip + .14 * abs(sin(a * 5. + y * .08))) + .02); return vec3(aA.x + d.x * wide, y, aA.y + d.y * wide); }
void main(){ float t = position.y, a = position.x * 6.28318, top = roof(aA.xy) + 6.; vec3 q = skin(a, t, top), u = skin(a + .06, t, top) - q, v = skin(a, t - .008, top) - q; vN = normalize(cross(v, u) + 1e-5); vW = q; vT = t; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
  fragmentShader: COLUMN_SHADE,
};
/** Threads that the worms let down, with beads of light on them. */
export const THREADS = {
  vertexShader: /* glsl */ `attribute vec4 aA; varying float vT, vK; void main(){ vec2 p = aA.xy; float len = 5. + aA.z * 26.; vT = position.y; vK = open(p) < 6. ? 0. : aA.w; vec3 w = vec3(p.x + sin(uTime * .4 + aA.w * 40.) * vT * .5, roof(p) - vT * len, p.y); vK *= exp(-distance(w, cameraPosition) * .009); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  fragmentShader: `varying float vT, vK; void main(){ float bead = smoothstep(.7, 1., sin(vT * 70. - uTime * .5 + vK * 30.)); gl_FragColor = clean(WORM * vK * (.05 + .75 * bead) * (1. - vT * .6)); }`,
};

/** Things made by people, and loose stone. MATTER: 0 stone, 1 the lighthouses, 2 timber and reeds. */
export const GROTTO_THINGS = /* glsl */ `
varying vec3 vN, vW, vP, vTint, vTrim; varying vec4 vLa, vLb; varying float vOpen;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n0 = normalize(vN); vec3 n = n0, a; vec4 la = clamp(vLa, 0., 1.); vec2 lb = clamp(vLb.xy, 0., 1.); float rest = max(1. - la.x - la.y - la.z - la.w - lb.x - lb.y, 0.), near = exp(-dist * .03), wet, high2 = vW.y - SEA, open = clamp(vOpen, 0., 1.), s1, g1, s2, g2;
#if MATTER == 0
  vec4 s = limestone(vW * 1.4, n, dist); float grow = smoothstep(.45, .85, n0.y + (s.a - .5) * .5) * smoothstep(1.2, 2.6, high2) * MOSSY; vec3 e = tangle(vW, n0, .9, s1, g1); a = mix(s.rgb, mix(vec3(.030, .052, .018), vec3(.105, .135, .038), s1) * (.5 + g1), grow); n = normalize(mix(n, n0 + e * 1.4, grow)); wet = max(s.a * .6, smoothstep(1.4, .2, high2)) * (1. - grow); a *= 1. - .5 * smoothstep(1.4, .2, high2);
#elif MATTER == 1
  // Cut stone in courses, painted once and worn since.
  float turn = atan(vP.x, vP.z) / 6.28318, row = vP.y * 66., id = floor(row), many = 15., b = turn * many + mod(id, 2.) * .5, soft2 = fwidth(row), gap = max(smoothstep(.055 + soft2, .02, abs(fract(row) - .5) < .5 ? min(fract(row), 1. - fract(row)) : 1.), smoothstep(.05 + soft2 * .6, .015, min(fract(b), 1. - fract(b)))) * smoothstep(.9, .3, soft2), block = hash13(vec3(floor(b), id, 3.)); vec3 e = tangle(vW, n0, .10, s1, g1), f = tangle(vW, n0, .9, s2, g2); float wall = la.x + la.z, streak = texture2D(uDetail, vec2(turn * 6., vP.y * 1.3)).r;
  n = normalize(n0 + (e * .7 + f * .9 * near) * wall + vec3(0., 1., 0.) * (block - .5) * .10 * wall); vec3 stone = mix(vec3(.23, .225, .21), vec3(.50, .475, .43), s1 * .5 + block * .5) * (.7 + .5 * g2); float chipped = smoothstep(.50, .62, s1 * .45 + s2 * .3 + block * .28 + .12 * gap), damp = smoothstep(.16, .0, vP.y + (s1 - .5) * .1);
  a = stone * (la.z + rest) + mix(vTrim * (.65 + .5 * s2), stone, chipped * .85) * la.x + vec3(.030, .034, .036) * la.y; a *= 1. - .55 * gap * wall; a *= mix(1., .55 + .5 * streak, .8 * wall); a = mix(a, vec3(.045, .070, .030), damp * smoothstep(.4, .7, s2 + .1) * wall * .8); wet = (.25 + .6 * damp) * wall * smoothstep(.4, .7, streak) + la.y * .7;
#else
  vec3 e = tangle(vP * vec3(1., .22, 1.), n0, 3.1, s1, g1), f = tangle(vP * vec3(1., 1., .16), n0, 5.3, s2, g2); float wood = rest + la.w; n = normalize(n0 + (e * .8 * rest + f * .9 * (la.w + la.x)) * (.3 + .7 * near)); vec3 reed = vTrim * (.45 + 1.0 * g2) * (.7 + .6 * s2);
#ifdef AFLOAT
  reed = mix(vTrim * (.70 + .45 * s1), vec3(.075, .060, .048), smoothstep(.60, .74, s2 * .55 + s1 * .3 + g2 * .2)); // paint, rubbed off where hands and ropes go
#endif
  a = vTint * (.45 + .75 * s1 + .35 * g1) * rest + reed * la.x + vec3(.034, .032, .031) * (.7 + .6 * g1) * la.y + vec3(.150, .155, .150) * (.6 + .8 * s1) * la.z + vec3(.235, .155, .092) * (.5 + .8 * s2) * la.w; float moss = smoothstep(.55, .8, s1 * .6 + s2 * .4 + .15 * n0.y) * max(n0.y, 0.) * la.x * MOSSY; a = mix(a, vec3(.060, .090, .028) * (.6 + .8 * g1), moss); wet = (.20 + .5 * smoothstep(1.2, .2, high2)) * (wood + la.y * .5 + la.x * .3); a *= 1. - .4 * smoothstep(.9, .1, high2);
#endif
  float sun = sunlit(vW, n0, dist), lit = max(dot(n, uSunDir), 0.) * sun; vec3 lamps = nearby(vW, n), c = a * (SUNC * lit + ambient(n) * (MATTER == 2 ? 3.4 : 1.8) * (.2 + .8 * open) + lamps * (.35 + .65 * open)); c += wetness(vW, n, rd, sun, lamps) * wet * open;
#if MATTER == 1
  c = mix(c, vTint * 13., lb.y * step(.8, vP.y)); c = mix(c, vec3(1., .56, .22) * 2.6, lb.y * step(vP.y, .8)); c += a * vTint * 5. * (1. - lb.y) * smoothstep(.80, .84, vP.y) * smoothstep(.965, .92, vP.y);
#else
  c = mix(c, vec3(1., .54, .20) * (2.5 + .25 * sin(uTime * 6. + vW.x)), lb.y); // windows and lamps
#endif
#ifdef LAMPLIT
  vec3 l = LAMPLIT - vP; float d2 = dot(l, l); c += a * vec3(1., .46, .15) * (1. - lb.y) * .10 / (.012 + d2) * exp(-d2 * 6.) * open;
#endif
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

/** Ferns, large and small. aA: place, turn and size. aV: how far along a leaf, and whether it is wood. */
export const FERN = {
  vertexShader: /* glsl */ `attribute vec4 aA; attribute vec2 aV; varying vec3 vN, vW; varying vec2 vV; varying float vId; void main(){ float c = cos(aA.z), s = sin(aA.z); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 q = R * position * aA.w; q.xz += vec2(sin(uTime * .8 + aA.x + position.x * 3.), cos(uTime * .7 + aA.y + position.z * 3.)) * aV.x * aV.x * .035 * aA.w; vW = vec3(aA.x, land(aA.xy) - .06 * aA.w, aA.y) + q; vN = R * normal; vV = aV; vId = fract(aA.x * 7.31 + aA.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragmentShader: /* glsl */ `varying vec3 vN, vW; varying vec2 vV; varying float vId; void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; float s, g; vec3 e = tangle(vW, n, 1.3, s, g); vec3 leaf = mix(vec3(.040, .085, .030), vec3(.115, .165, .050), vV.x * .7 + .3 * vId) * (.7 + .6 * g), a = mix(leaf, vec3(.060, .044, .034) * (.5 + s), vV.y); n = normalize(n + e * .7);
  float sun = sunlit(vW, n, dist), up = abs(dot(n, uSunDir)); vec3 c = a * (SUNC * sun * mix(up * .85 + .10, max(dot(n, uSunDir), 0.), vV.y) + ambient(vec3(n.x, abs(n.y), n.z)) * mix(.35 + .65 * vV.x, 1., vV.y) + nearby(vW, n)); vec3 r = reflect(rd, n); c += SUNC * sun * pow(max(dot(r, uSunDir), 0.), 24.) * .06 * (1. - vV.y); gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};
/** The glow round a lamp. aA: place and width. */
export const HALO = {
  vertexShader: /* glsl */ `uniform float uPx; attribute vec4 aA; attribute vec3 aC; varying vec3 vC; void main(){ vec3 to = cameraPosition - aA.xyz; vec4 m = viewMatrix * vec4(aA.xyz + normalize(to) * min(length(to) * .3, .5 + aA.w * .06), 1.); float px = uPx * projectionMatrix[1][1] * aA.w / max(-m.z, .1); gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.5, 340.); vC = aC * exp(-length(to) * uFog * .45) * min(1., px / 1.5) * (.92 + .08 * sin(uTime * 6. + aA.x)) * smoothstep(.5, 2.5, length(to)); }`,
  fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord * 2. - 1.); gl_FragColor = clean(vC * (exp(-d * d * 60.) * 1.6 + exp(-d * d * 14.) * .28 + exp(-d * 4.5) * .22) * smoothstep(1., .7, d)); }`,
};
