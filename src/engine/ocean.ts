// The sea of Srishti: seven waves that shaders and the processor add up the same way, the bend toward the abyss, and past
// the rim a wave as tall as a mountain that never breaks. Light and sky are in looks/srishti.ts.
import { smooth, type XZ } from './realm';
import { WAKE_GLSL } from './sail';

/** The abyss, and where the three heavy worlds float. */
export const ABYSS = { x: 0, z: -150, r: 74 };
export const HEAVY = [
  { x: 150, z: 118 },
  { x: 236, z: 40 },
  { x: 246, z: 158 },
];
/** How deep a heavy world presses into the water, and how wide. */
export const DENT = 14,
  WIDE = 21;
/** Villages on rafts: where they float and how big they are. The sea lies lower around them. */
export const RAFTS = [
  { x: -78, z: 36, r: 19 },
  { x: 88, z: -22, r: 14 },
  { x: -150, z: -120, r: 15 },
  { x: 128, z: 196, r: 14 },
  { x: -170, z: 160, r: 16 },
];
/** Teeth of black rock on the edge of the abyss, where the water splits: which way from the middle, how tall, and how far out. */
export const CRAGS = [
  [0.2, 15, 80],
  [0.42, 25, 83],
  [1.35, 17, 81],
  [2.55, 30, 85],
  [2.8, 14, 79],
  [3.25, 21, 82],
  [4.3, 27, 84],
  [4.62, 13, 79],
  [5.85, 19, 82],
].map(([a, tall, r]) => ({ x: ABYSS.x + Math.sin(a) * r, z: ABYSS.z + Math.cos(a) * r, tall }));
/** Height of their planks. */
export const DECK = 1.9;
const POUR = 46; // metres over which the sea bends down into the abyss

/** Every wave: which way it runs, how long and how tall it is, how sharp its crest, and where it starts. */
const WAVES = [
  [0.86, 124, 2.7, 1.1, 0],
  [1.28, 81, 1.75, 1.3, 2.1],
  [0.42, 53, 1.15, 1.5, 4.4],
  [1.75, 33, 0.7, 1.6, 1.3],
  [0.98, 20.5, 0.46, 1.7, 5.2],
  [0.12, 12.7, 0.26, 1.7, 3.3],
  [1.5, 7.9, 0.15, 1.6, 0.7],
].map(([turn, long, tall, sharp, start]) => {
  const k = (2 * Math.PI) / long,
    low = Math.exp(-2 * sharp);
  let mean = 0;
  for (let i = 0; i < 64; i++) mean += Math.exp(sharp * (Math.sin(i * 0.09817) - 1)) / 64;
  // Waves in deep water: the long ones overtake the short ones. A little slower than ours, because they are heavier.
  return {
    x: Math.cos(turn) * k,
    z: Math.sin(turn) * k,
    w: Math.sqrt(9.8 * k) * 0.82,
    long,
    tall: tall / (1 - low),
    sharp,
    mean,
    start,
  };
});

/** Height of the sea. The same sum as sea() in the shaders. */
export function tide(x: number, z: number, t: number): number {
  let h = 0;
  const bend = Math.sin(x * 0.011 + z * 0.006) * 0.9 + Math.sin(z * 0.017 - x * 0.004) * 0.6;
  for (const w of WAVES)
    h += w.tall * (Math.exp(w.sharp * (Math.sin(w.x * x + w.z * z - w.w * t + w.start + bend) - 1)) - w.mean);
  const r = Math.hypot(x - ABYSS.x, z - ABYSS.z),
    k = 1 - smooth(r, ABYSS.r, ABYSS.r + POUR);
  let d = 0,
    lee = 0.3 + 0.7 * smooth(r, ABYSS.r + 20, ABYSS.r + 140); // the pull of the abyss draws the waves flat, so it can be seen from far off
  for (const c of HEAVY) d += Math.exp(-((x - c.x) ** 2 + (z - c.z) ** 2) / (2 * WIDE * WIDE));
  for (const f of RAFTS) lee = Math.min(lee, 0.24 + 0.76 * smooth(Math.hypot(x - f.x, z - f.z), f.r + 2, f.r + 48));
  return h * lee * (1 - k) * (1 - 0.8 * Math.min(d, 1)) - d * DENT - 11 * k * k;
}

const f1 = (n: number) => n.toFixed(1),
  f5 = (n: number) => n.toFixed(5),
  at2 = (p: XZ) => `vec2(${f1(p.x)}, ${f1(p.z)})`;

/** The shape of the water. */
export const OCEAN = /* glsl */ `
#if BIOME == 2
float dent(vec2 p){ float s = 0.; ${HEAVY.map((h) => `{ vec2 q = p - ${at2(h)}; s += exp(-dot(q, q) / ${f1(2 * WIDE * WIDE)}); }`).join(' ')} return s; }
float lee(vec2 p){ float s = .3 + .7 * smoothstep(${f1(ABYSS.r + 20)}, ${f1(ABYSS.r + 140)}, distance(p, ${at2(ABYSS)})); ${RAFTS.map((f) => `s = min(s, .24 + .76 * smoothstep(${f1(f.r + 2)}, ${f1(f.r + 48)}, distance(p, ${at2(f)})));`).join(' ')} return s; }
/** Height and slope of the sea. Waves shorter than what can be drawn (fine, in metres) are left out. */
vec3 sea(vec2 p, float fine){
  vec3 s = vec3(0.); float bend = sin(p.x * .011 + p.y * .006) * .9 + sin(p.y * .017 - p.x * .004) * .6, a, e, f;
  ${WAVES.map((w) => `if (fine < ${f1(w.long * 0.5)}){ a = dot(p, vec2(${f5(w.x)}, ${f5(w.z)})) - uTime * ${f5(w.w)} + ${f1(w.start)} + bend; f = smoothstep(${f1(w.long * 0.5)}, ${f1(w.long * 0.22)}, fine); e = ${f5(w.tall)} * f * exp(${f1(w.sharp)} * (sin(a) - 1.)); s += vec3(e - ${f5(w.tall * w.mean)} * f, vec2(${f5(w.x)}, ${f5(w.z)}) * (e * ${f1(w.sharp)} * cos(a))); }`).join('\n  ')}
  vec2 q = p - ${at2(ABYSS)}; float r = max(length(q), .01), u = clamp((r - ${f1(ABYSS.r)}) / ${f1(POUR)}, 0., 1.), k = 1. - u * u * (3. - 2. * u), d = 0.; vec2 dd = vec2(0.);
  ${HEAVY.map((h) => `{ vec2 g = p - ${at2(h)}; float m = exp(-dot(g, g) / ${f1(2 * WIDE * WIDE)}); d += m; dd -= g * m / ${f1(WIDE * WIDE)}; }`).join(' ')}
  s *= lee(p) * (1. - k) * (1. - .8 * min(d, 1.)); s.x -= d * ${f1(DENT)} + 11. * k * k; s.yz += q / r * (22. * k * 6. * u * (1. - u) / ${f1(POUR)}) - dd * ${f1(DENT)}; return s;
}
float tide(vec2 p){ return sea(p, 0.).x; }
/** The great wave: how high it stands here, and how far this point is behind its crest. */
vec2 giant(vec2 p){
  float r = length(p); if (r < 420.) return vec2(0., -999.); float a = atan(p.x, -p.y), t = uTime * .016;
  float wide = smoothstep(1.35, .55, abs(a - 1.25)), back = r - 690. - 46. * sin(a * 3. + 1. - t) - 16. * sin(a * 11. + t * 5.), tall = (118. + 26. * sin(a * 5. - t * 3.) + 9. * sin(a * 23. + t * 8.)) * wide;
  return vec2(tall * (back < 0. ? exp(back / 62.) * .72 + .28 * exp(-back * back / 420.) : exp(-back * back / 16000.)), back);
}
#endif
`;

/** Metres between points in the finest ring. The rings are the same as on Afrek. */
const FINEST = 0.4;

export const OCEAN_FLOOR = {
  vertexShader: /* glsl */ `
varying vec3 vW, vS; varying float vFine;
void main(){
  float s = ${FINEST} * exp2(position.z), k = max(abs(position.x), abs(position.y)) / (RUG * .5), t = smoothstep(.72, .95, k); vec2 c = floor(cameraPosition.xz / (s * 2.) + .5) * s * 2., i = position.xy;
  vec2 odd = abs(mod(i, 2.)); vec2 p = c + (i - odd * t) * s; vFine = s * (1. + t); vS = sea(p, vFine); float h = vS.x + giant(p).x; vW = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vW, vS; varying float vFine;
${WAKE_GLSL}
uniform vec4 uWhale[4];
/** The slope of ripples too small to be waves, drawn from two sheets that slide over each other. */
vec2 chop(vec2 p, float size, vec2 go){ return texture2D(uDetail, p / size + go * uTime / size).ba + texture2D(uDetail, vec2(p.y, -p.x) / (size * 1.37) - go.yx * uTime * .8 / size + .37).ba - 1.; }
/** Foam is a net of threads that opens as it gets older. */
float net(vec2 p, float full){ float a = texture2D(uDetail, p * .115 + uTime * .006).r, b = texture2D(uDetail, p * .093 + vec2(.4, .1) - uTime * .005).r, g = texture2D(uDetail, p * .71).g, line = 1. - smoothstep(0., .05 + .42 * full, abs(a - b) + (g - .5) * .10); return line * smoothstep(0., .25, full); }
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz, q = p - ${at2(ABYSS)}; float r = length(q); if (r < ${f1(ABYSS.r)}) discard; // the falls begin here
  
#if SHADOWS > 1
  vec3 s = sea(p, dist * .0022);
#else
  vec3 s = vS; // on small devices the corners of the floor have worked it out already
#endif
  vec2 slope = s.yz, away = q / r; float brink = 1. - smoothstep(${f1(ABYSS.r)}, ${f1(ABYSS.r + POUR)}, r), near = exp(-dist * .013), calm = lee(p);
  vec2 g0 = giant(p); if (g0.x > .5){ float e = 3.; slope += vec2(giant(p + vec2(e, 0.)).x - g0.x, giant(p + vec2(0., e)).x - g0.x) / e; }
  vec3 n0 = normalize(vec3(-slope.x, 1., -slope.y));
  float gust = smoothstep(.30, .75, texture2D(uDetail, p * .0021 - WIND * uTime * .004).r * .6 + texture2D(uDetail, p * .0083 - WIND * uTime * .009).r * .4); // wind comes down in patches that roughen the water
  vec2 tiny = chop(p, 17., WIND * 1.1) * .22 + chop(p, 5.3, WIND * .8) * .30 * (.4 + .8 * gust); if (near > .03) tiny += chop(p, 1.6, WIND * .5) * .34 * near * (.35 + gust);
  tiny *= mix(1., .7, brink) * (.45 + .55 * calm); slope += tiny; float d = dent(p);
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y)); if (dot(n, rd) > -.02) n = normalize(n - rd * (dot(n, rd) + .02));
  float look = clamp(dot(n, -rd), 0., 1.), fr = .02 + .98 * pow(1. - look, 5.) / (1. + 2.2 * gust * (1. - near)), lift = clamp(s.x * .30 + .42, 0., 1.), shade = shaded(vW, n0, dist);
  // The body of the water: slate, green where a crest is thin enough for the Sun to come through.
  vec3 refl = reflect(rd, n); refl.y = abs(refl.y) + .015; refl = normalize(refl); float back = pow(max(dot(rd, uSunDir), 0.), 2.), thin = lift * lift * smoothstep(.02, .42, dot(-slope, normalize(uSunDir.xz)) * -1. + .16);
  vec3 body = mix(vec3(.0085, .0215, .0285), vec3(.018, .053, .060), lift) + vec3(.045, .125, .105) * thin * (.18 + 1.5 * back) * (.3 + .7 * shade) + vec3(.012, .046, .046) * brink;
  vec3 c = mix(body, haze(refl) * vec3(.86, .93, 1.), clamp(fr, 0., 1.) * .92);
  // The Sun on it: one broad path made of many small mirrors, and single glints close by.
  float broad = mix(260., 46., 1. - near) , hit = max(dot(refl, uSunDir), 0.); c += SUNC * (pow(hit, broad) * mix(1.7, .62, 1. - near) + pow(hit, 10.) * .020) * shade * (.25 + fr);
  if (dist < 70.) c += SUNC * pow(hit, 1400.) * 9. * near * shade;
  // Foam: on the crests, down their backs in streaks, in the wake, against the rafts, and in threads toward the falls.
  float crest = smoothstep(1.35, 2.9, s.x + (gust - .5) * 1.1) * (1. - brink), streak = smoothstep(.56, .80, texture2D(uDetail, vec2(dot(p, vec2(-WIND.y, WIND.x)) * .060, dot(p, WIND) * .0085 - uTime * .006)).r) * gust * .30;
  float full = max(crest * .95, streak * (1. - brink)); float trail = wake(p); full = max(full, trail);
  if (calm < .34){ ${RAFTS.map((f) => `{ float e = distance(p, ${at2(f)}) - ${f1(f.r)}; if (e < 9.) full = max(full, .62 * exp(-abs(e + .3) * .75) * (.75 + .25 * sin(uTime * .9 + p.x * .3))); }`).join(' ')} }
  if (brink > 0.){ float e = 1e3; ${CRAGS.map((c) => `e = min(e, distance(p, ${at2(c)}) - ${f1(c.tall * 0.3)});`).join(' ')} full = max(full, 1.1 * exp(-max(e, 0.) * .22)); }
  for (int i = 0; i < 4; i++){ vec4 w = uWhale[i]; float e = distance(p, w.xy), k = w.w * (.18 + .75 * w.z); if (w.z > 0. && e < w.w * 1.2) full = max(full, (smoothstep(k, k * .8, e) * .75 + exp(-square((e - k) / (w.w * .05)))) * (1. - w.z)); } // where a whale has gone in
  full *= smoothstep(560., 440., length(p)); // too far off to draw threads
  float foam = 0.; if (full > .01){ foam = net(p, clamp(full, 0., 1.)); foam = max(foam, smoothstep(.80, 1.15, full + texture2D(uDetail, p * .33).r * .45 - .1) * .9); }
  if (brink > 0.){ float a = atan(q.y, q.x) / 6.28318, run = r * .012 + uTime * (.035 + .10 * brink), thread = texture2D(uDetail, vec2(a * 14., run)).r * .55 + texture2D(uDetail, vec2(a * 37., run * 2.2 + .3)).r * .45; foam = max(foam, smoothstep(.66 - .34 * brink, .92 - .30 * brink, thread) * smoothstep(0., .25, brink) * (.25 + .75 * smoothstep(.36, .58, texture2D(uDetail, p * .37 - away * uTime * .5).r * .6 + texture2D(uDetail, p * 1.3 - away * uTime * 1.2).r * .4))); }
  if (g0.x > .5){ // the great wave: foam torn off its crest, and long streaks drawn up its face
    float v = g0.y, u = atan(p.x, -p.y) * 40., high = smoothstep(14., 112., g0.x), bend = texture2D(uDetail, vec2(u * .045, v * .0022)).r; u += (bend - .5) * 5. + v * .012;
    float st = texture2D(uDetail, vec2(u * .13, v * .0105 + uTime * .006)).r * .46 + texture2D(uDetail, vec2(u * .41, v * .019 + uTime * .010)).r * .32 + texture2D(uDetail, vec2(u * 1.3, v * .034 + uTime * .016)).r * .22, lip = texture2D(uDetail, vec2(u * .21, .3 + uTime * .002)).r;
    foam = max(foam * (1. - .75 * high), smoothstep(.60 - .10 * high, .80 - .08 * high, st) * (.10 + .50 * high) * smoothstep(2., 20., g0.x)); foam = max(foam, smoothstep(-6. - 46. * lip * lip, -1., v + (st - .5) * 16.) * smoothstep(50., 90., g0.x) * smoothstep(.20, .55, st));
    c += vec3(.030, .100, .092) * smoothstep(-95., -6., v) * smoothstep(20., 100., g0.x) * (.55 + .9 * bend); // the thin water under the crest lets the sky through
  }
  foam = clamp(foam, 0., 1.); if (foam > .004){ vec3 white = vec3(.62, .66, .66) * (.80 + .3 * texture2D(uDetail, p * .9).g);
  c = mix(c, white * (SUNC * (.14 + .86 * max(dot(normalize(mix(n0, n, .4)), uSunDir), 0.)) * mix(.25, 1., shade) * .62 + ambient(n0)), foam * .88); }
  c += vec3(1., .60, .30) * brink * brink * .10; // lit from below
  // Under the villages the water is dark.
  if (calm < .34){ ${RAFTS.map((f) => `c *= mix(.35, 1., smoothstep(${f1(f.r - 2)}, ${f1(f.r + 2.5)}, distance(p, ${at2(f)})));`).join(' ')} }
  // Around the heavy worlds the pull is drawn on the water, as in a physics book.
  if (d > .012){
    vec2 g = abs(fract(p / 7. + .5) - .5) * 7.; float w = .035 + dist * .0013, soft = min(1., .10 / w + .25), line = max(smoothstep(w, 0., g.x), smoothstep(w, 0., g.y)) * soft, ring = smoothstep(.07, 0., abs(fract(d * 1.6 + uTime * .16) - .5)); vec3 beam = mix(vec3(.62, .82, .90), vec3(1., .58, .26), smoothstep(.15, .9, d));
    c *= 1. - .45 * smoothstep(.02, .6, d); c += beam * line * smoothstep(.012, .20, d) * (.34 + .95 * ring); }
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};
