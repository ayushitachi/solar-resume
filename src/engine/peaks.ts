// Yachay, the world of education: a mountain above the clouds, cut into four great steps, one for each year of study. The
// observatory stands on top. From the third step a rope bridge leaves for another peak, because work began in the third
// year. Cords with knots in them hang from the top to the lowest step, and keep the record.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import type { Ground } from './ground';
import type { Being, Life } from './life';
import { condor, Flyer } from './flyer';
import {
  ball,
  beast,
  BODY,
  box,
  build,
  C,
  DARK,
  house,
  lathe,
  LIGHT,
  person,
  type Piece,
  rod,
  SKIN,
  TRIM,
  V,
} from './models';
import { curve, type Layout, Realm, type XZ } from './realm';

const RIM = 370;
const TOP = { x: 0, z: -120 };
const PEAK = { x: 152, z: -38 }; // where the bridge leads
const FIELD = { x: -165, z: 62 }; // a lower hill with a village on it
/** The height of each step, and the middle of its flat part, measured from the middle of the mountain. */
const STEPS = [
  { y: 26, r: 144 },
  { y: 52, r: 103 },
  { y: 78, r: 63 },
  { y: 104, r: 20 },
];
/** The bridge, from the third step to the other peak. */
const BRIDGE = (() => {
  const d = Math.hypot(PEAK.x - TOP.x, PEAK.z - TOP.z),
    ux = (PEAK.x - TOP.x) / d,
    uz = (PEAK.z - TOP.z) / d;
  return { ux, uz, from: 68, to: d - 24, y: 78.4, sag: 5 };
})();

export function mountain(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    round = (step: number, from: number, to: number) =>
      Array.from({ length: 7 }, (_, i) => {
        const a = from + ((to - from) * i) / 6,
          { r } = STEPS[step];
        return v2(TOP.x + Math.sin(a) * r, TOP.z + Math.cos(a) * r);
      }),
    gate = v2(16, 118);
  return {
    spots: [
      { ...TOP, top: 134 },
      { ...PEAK, top: 98 },
    ],
    gates: [gate],
    hearts: [v2(TOP.x, TOP.z)],
    trails: [
      curve([gate, v2(8, 40), ...round(0, 0, 1.9), ...round(1, 2.2, 4.4), ...round(2, 4.7, 7.2)]),
      curve([
        v2(TOP.x + BRIDGE.ux * BRIDGE.from, TOP.z + BRIDGE.uz * BRIDGE.from),
        v2(TOP.x + BRIDGE.ux * BRIDGE.to, TOP.z + BRIDGE.uz * BRIDGE.to),
      ]),
    ],
    views: [
      { eye: v3(40, 92, 150), aim: v3(6, 70, -120) },
      { eye: v3(TOP.x + 24, 124, TOP.z + 62), aim: v3(TOP.x, 116, TOP.z) },
      { eye: v3(PEAK.x - 26, 98, PEAK.z + 48), aim: v3(PEAK.x, 86, PEAK.z) },
    ],
  };
}

const f1 = (n: number) => n.toFixed(1),
  at2 = (p: XZ) => `vec2(${f1(p.x)}, ${f1(p.z)})`;
export const PEAKS = /* glsl */ `
#if BIOME == 4
float steps(float r){ // four wide steps, with narrow ones between them
  float h = 104.; h -= 26. * (smoothstep(34., 35., r) + smoothstep(42.5, 43.5, r) + smoothstep(51., 52., r)) / 3.; h -= 26. * (smoothstep(75., 76., r) + smoothstep(83.5, 84.5, r) + smoothstep(92., 93., r)) / 3.; h -= 26. * (smoothstep(115., 116., r) + smoothstep(123.5, 124.5, r) + smoothstep(132., 133., r)) / 3.;
  return h;
}
float bend(vec2 q){ return (vnoise(vec3(q * .016, 2.)) - .5) * 15. * smoothstep(20., 60., length(q)); }
float wall(float r){ return max(max(max(step(34., r) * step(r, 35.), step(42.5, r) * step(r, 43.5)), max(step(51., r) * step(r, 52.), step(75., r) * step(r, 76.))), max(max(step(83.5, r) * step(r, 84.5), step(92., r) * step(r, 93.)), max(step(115., r) * step(r, 116.), max(step(123.5, r) * step(r, 124.5), step(132., r) * step(r, 133.))))); }
vec2 ringed(vec2 k){ // where ring k.y meets direction k.x
  vec2 d = vec2(sin(k.x), cos(k.x)); float r = k.y; for (int i = 0; i < 5; i++) r = k.y - bend(d * r); return ${at2(TOP)} + d * r;
}
float cloudTop(vec2 p){ vec2 q = p * .013 + vec2(uTime * .012, uTime * .004); return (vnoise(vec3(q, uTime * .012)) - .45) * 13. + (vnoise(vec3(q * 2.7, 4.)) - .5) * 5. - 1.; }
float mountains(vec2 p){
  vec2 q = p - ${at2(TOP)}; float r = length(q), rough = vnoise(vec3(p * .045, 3.)) * 9. + vnoise(vec3(p * .16, 5.)) * 3.;
  float a = r + bend(q), h = mix(steps(a), 26. - (a - 157.) * 1.55 + (rough * 1.7 - 6.) * smoothstep(158., 185., a), smoothstep(156., 160., a));
  vec2 k = p - ${at2(PEAK)}; float d = length(k), e = d + (vnoise(vec3(k * .035, 7.)) - .5) * 10. * smoothstep(12., 26., d); h = max(h, mix(78., 78. - (e - 26.) * 2.3 + rough * 1.6, smoothstep(25., 29., e)));
  vec2 m = p - ${at2(FIELD)}; float g = length(m) + (vnoise(vec3(m * .025, 9.)) - .5) * 16.; h = max(h, mix(34. - 9. * smoothstep(30., 31., g), 25. - (g - 58.) * 1.3 + rough, smoothstep(56., 61., g)));
  // Snow peaks all round, a long way off, and a few needles standing in the clouds.
  float far = length(p), s = 0., w = .5; vec2 z = p * .0062; for (int i = 0; i < 6; i++){ float n = 1. - abs(vnoise(vec3(z, uSeed + float(i))) * 2. - 1.); s += w * n * n; z = mat2(1.6, 1.2, -1.2, 1.6) * z; w *= .48; }
  h = max(h, smoothstep(330., 620., far) * (s * 260. - 20.) - 30.); vec3 c = hash33(vec3(floor(p / 92.), 6.)); vec2 o = (fract(p / 92.) - .5 - (c.xy - .5) * .5) * 92.; float n = length(o) + rough * .8;
  if (far > 120. && far < 420. && min(min(r - 190., d - 62.), length(m) - 95.) > 0.) h = max(h, (22. + 46. * c.z) * smoothstep(.45, .5, c.x) - n * 3.4);
  return max(h, -40.);
}
#endif
`;
/** The floor's points: rings round the mountain, with one along every edge of every step, so that walls stay sharp. */
export function rings(high: boolean) {
  const at: number[] = [];
  let r = 0;
  const to = (end: number, gap: number) => {
      const n = Math.max(1, Math.round((end - r) / gap));
      for (let i = 1, from = r; i <= n; i++) at.push(from + ((end - from) * i) / n);
      r = end;
    },
    k = high ? 1 : 1.7;
  at.push(0);
  for (const e of [34, 42.5, 51, 75, 83.5, 92, 115, 123.5, 132]) {
    to(e, 4 * k);
    to(e + 1, 1);
  }
  to(156, 3 * k);
  to(160, 1.5 * k);
  to(300, 2.6 * k);
  to(560, 5 * k);
  to(1500, 28 * k);
  const round = high ? 460 : 280,
    p: number[] = [],
    index: number[] = [];
  at.forEach((y, j) => {
    for (let i = 0; i <= round; i++) {
      p.push((i / round) * 2 * Math.PI, y, 0);
      if (j && i) {
        const a = j * (round + 1) + i;
        index.push(a, a - 1, a - round - 1, a - 1, a - round - 2, a - round - 1);
      }
    }
  });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(index);
}
export const PEAKS_FLOOR = /* glsl */ `
#if BIOME == 4
vec3 slopes(vec2 p, vec3 n, vec3 rd, float h, float light, float close, float dist){
  vec3 up = haze(vec3(0., 1., 0.)), low = haze(normalize(vec3(rd.x, .1, rd.z))), sun = vec3(1., .82, .58) * 3.7;
  float a = vnoise(vec3(p * .11, 1.)), b = vnoise(vec3(p * 1.1, 2.)), f = close > .05 ? vnoise(vec3(p * 6., 3.)) : .5, steep = smoothstep(.80, .55, n.y);
  vec2 q = p - ${at2(TOP)}; float r = length(q), a0 = r + bend(q), tilled = step(h, 103.) * step(24., h) * (1. - smoothstep(150., 162., r)) + (1. - smoothstep(50., 62., distance(p, ${at2(FIELD)})));
  // Crops in rows that follow each step: green, gold and the red of quinoa.
  if (a0 < 156. && distance(p, ${at2(PEAK)}) > 62.) steep = wall(a0);
  float plot = floor(atan(q.y, q.x) * 9. + a * .8) + floor(h / 8.) * 7., kind = hash13(vec3(plot, 3., 1.)), row = .5 + .5 * sin(r * 4.4); vec3 crop = kind < .36 ? vec3(.13, .24, .055) : kind < .68 ? vec3(.50, .36, .09) : kind < .84 ? vec3(.42, .11, .075) : vec3(.24, .30, .10);
  vec3 grass = mix(vec3(.19, .20, .070), vec3(.42, .37, .17), a * .6 + b * .4), g = mix(grass, crop * (.55 + .75 * mix(.5, row, smoothstep(.12, .4, close)) + .3 * b), clamp(tilled, 0., 1.) * step(.16, kind) * .85); g *= .82 + .36 * f;
  // Walls of fitted stone, and bare rock elsewhere.
  vec3 rock = mix(vec3(.085, .072, .072), vec3(.27, .215, .175), a * .4 + b * .6); float ang = tilled > .5 ? atan(q.y, q.x) * r : p.x + p.y; vec2 s = split(vec2(ang * .55, h * .62)); float joint = smoothstep(.02, .10, s.y - s.x); rock = mix(rock, vec3(.35, .262, .185) * (.55 + .5 * hash13(vec3(floor(vec2(ang * .55, h * .62)), 2.))) * (.45 + .55 * joint), clamp(tilled, 0., 1.) * smoothstep(.10, .35, close + .12));
  // Moss and flowers hang down the walls from the step above.
  float hang = vnoise(vec3(ang * .22, h * .05, 4.)) * .6 + vnoise(vec3(ang * 1.3, h * .22, 8.)) * .4, down = fract((h - 26.01) / 8.667); rock = mix(rock, mix(vec3(.060, .115, .028) * (.55 + .9 * vnoise(vec3(ang * 4., h * 4., 6.))), kind < .5 ? vec3(.50, .10, .16) : vec3(.55, .36, .06), step(.80, vnoise(vec3(ang * 6., h * 6., 2.))) * .8) * (.6 + .6 * b), clamp(tilled, 0., 1.) * smoothstep(.52, .60, hang + down * .34 - .14));
  vec3 c = mix(g, rock, steep); float snow = smoothstep(80., 130., h + b * 14.) * smoothstep(150., 240., length(p)) * smoothstep(.40, .66, n.y + (b - .5) * .3); c = mix(c, vec3(.62, .70, .82), snow);
  if (h > 103. && r < 34.){ vec2 t = split(p * .42); c = mix(vec3(.46, .42, .37), vec3(.56, .52, .46), t.x) * (.5 + .5 * smoothstep(.02, .10, t.y - t.x)) * (.85 + .25 * f); float ring = smoothstep(.35, 0., abs(r - 24.)) + smoothstep(.35, 0., abs(r - 29.)); c = mix(c, vec3(.72, .54, .24), ring * .7); } // a paved court
  c = c * (sun * light + up * 1.0 * (.55 + .45 * n.y) + low * .30);
  // Below, the sea of cloud: it laps at the slopes, and is lit from one side.
  float top = cloudTop(p), deep = top - h, soft = smoothstep(-7., 5., deep + (vnoise(vec3(p * .07, uTime * .05)) - .5) * 9.);
  if (soft > 0.){ vec2 e = vec2(4., 0.); vec3 m = normalize(vec3(top - cloudTop(p + e.xy), 5., top - cloudTop(p + e.yx))); float puff = fbm(vec3(p * .045 + uTime * .02, uTime * .03)), l = clamp(dot(m, uSunDir) * 1.3 + (puff - .45) * 1.1, 0., 1.);
    vec3 cloud = mix(vec3(.30, .40, .60), vec3(1.05, .96, .86), l) + vec3(1., .8, .55) * pow(max(dot(rd, uSunDir), 0.), 6.) * .35; c = mix(c, cloud, soft); }
  return c;
}
#endif
`;

const ROBES = ['#3a2c44', '#5a2430', '#274a52', '#6a4a2c', '#7a2f4a'],
  TRIMS = ['#b03a5a', '#2f7f8a', '#d0702c', '#6a3f8f'];

/** The observatory: a round wall with tapering windows, a dome that opens, and a great eyepiece. */
function observatory() {
  const out: Piece[] = [
    [
      lathe(
        [
          [11.4, 0],
          [10.6, 9],
          [10.9, 9.2],
          [10.9, 10],
          [9.6, 10.1],
          [9.6, 12.4],
          [9.9, 12.6],
        ],
        40,
      ),
      BODY,
    ],
    [new THREE.SphereGeometry(9.6, 36, 14, 0.42, 5.44, 0, Math.PI / 2).translate(0, 12.5, 0), TRIM],
    [new THREE.SphereGeometry(9.2, 24, 12, 0, 6.283, 0, Math.PI / 2).translate(0, 12.4, 0), DARK],
    [rod(V(0, 13, 0), V(0, 21, 9.5), 1.7, 1.45, 16), TRIM],
    [rod(V(0, 20.6, 9.05), V(0, 21.3, 9.9), 1.62, 1.8, 16), SKIN],
    [new THREE.CircleGeometry(1.4, 16).rotateX(-0.87).translate(0, 21.4, 10), LIGHT],
    [rod(V(0, 22, 0), V(0, 29, 0), 0.24, 0.1, 6), DARK],
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + 0.35,
      w = new THREE.CylinderGeometry(0.75, 1.05, 3.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.3);
    out.push([w.translate(0, 5, 10.95).rotateX(0).applyMatrix4(new THREE.Matrix4().makeRotationY(a)), LIGHT]);
  }
  // steps up to a tapering door
  out.push(
    [box(4.6, 6, 1.6, 0, 3, 11), SKIN],
    [box(2.4, 4.6, 0.3, 0, 2.3, 11.85), DARK],
    [box(5.6, 0.6, 3, 0, 0.3, 12.6), SKIN],
    [box(6.6, 0.3, 4.4, 0, 0.15, 13), SKIN],
  );
  return build(...out);
}
/** On the other peak: a lamp that was lit while the studying went on. */
function firstLight() {
  return build(
    [
      lathe(
        [
          [5.6, 0],
          [5, 3],
          [5.2, 3.2],
          [4, 3.3],
          [3.4, 7.2],
          [3.8, 7.5],
          [2.6, 7.6],
        ],
        8,
      ),
      BODY,
    ],
    ...[0, 1, 2, 3].map((i): Piece => {
      const a = i * 1.571 + 0.785;
      return [
        rod(V(Math.sin(a) * 2.2, 7.5, Math.cos(a) * 2.2), V(Math.sin(a) * 1.9, 13, Math.cos(a) * 1.9), 0.26, 0.2),
        SKIN,
      ];
    }),
    [ball(1.5, 1.9, 1.5, 0, 10.2, 0, 14), LIGHT],
    [new THREE.ConeGeometry(3.4, 2.6, 8).translate(0, 14.2, 0), TRIM],
    [box(1.8, 2.6, 0.4, 0, 1.4, 5.2), DARK],
    ...[0, 1, 2].map((i): Piece => [box(1.1, 1.6, 0.3, 0, 5.2, 3.75).rotateY(i * 2.09 + 1), LIGHT]),
  );
}

export class Peaks extends Realm {
  readonly words = {
    found: 'landmarks',
    touch: 'Drag on the left to steer the condor, and on the right to look around. Push further to fly faster.',
    keys: 'Steer the condor with W, A, S and D or the arrows, and hold Shift to fly faster. Drag to look around. E lands, so you can walk.',
    on: 'Fly the condor',
    off: 'Land and walk',
  };
  private homes: (XZ & { fire: XZ; a: number })[] = [];
  private fires: XZ[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    this.solids.put(TOP.x, TOP.z, 12.5, 7);
    this.solids.put(PEAK.x, PEAK.z, 6.4, 7);
    // Only these are tall enough to fly into.
    this.bounds.put(TOP.x, TOP.z, 12.5, 7);
    this.bounds.put(PEAK.x, PEAK.z, 6.4, 7);
    const village = (x: number, z: number, n: number, far: number, turn: number) => {
      const fire = { x, z };
      this.fires.push(fire);
      this.solids.put(x, z, 1);
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * 6.283 + (R() - 0.5) * 0.3;
        this.homes.push({ x: x + Math.sin(a) * far, z: z + Math.cos(a) * far, fire, a: a + Math.PI });
      }
    };
    village(FIELD.x, FIELD.z, 9, 20, 0.2);
    for (const [step, a] of [
      [0, 0.35],
      [0, 5.6],
      [0, 2.4],
      [1, 6.1],
      [1, 3.4],
      [2, 0.2],
      [2, 4.4],
    ]) {
      // On a step, the houses stand in a row with their backs to the wall.
      const { r } = STEPS[step],
        at = (b: number, far: number) => ({ x: TOP.x + Math.sin(b) * far, z: TOP.z + Math.cos(b) * far }),
        fire = at(a, r + 4);
      this.fires.push(fire);
      this.solids.put(fire.x, fire.z, 1);
      for (const k of [-2, -1, 1, 2]) {
        const b = a + (k * 8.5) / r;
        this.homes.push({ ...at(b, r - 3), fire, a: b });
      }
    }
    for (const h of this.homes) this.solids.put(h.x, h.z, 3.1);
  }

  override wet = (x: number, z: number) => this.height(x, z) < 6;
  /** On the bridge, for someone who is already up there. */
  floor(x: number, z: number, y: number) {
    const h = this.height(x, z);
    if (y < 68) return h;
    const dx = x - TOP.x,
      dz = z - TOP.z,
      along = dx * BRIDGE.ux + dz * BRIDGE.uz,
      off = Math.abs(dx * BRIDGE.uz - dz * BRIDGE.ux),
      k = (along - BRIDGE.from) / (BRIDGE.to - BRIDGE.from);
    if (k < 0 || k > 1 || off > 2.2) return h;
    return Math.max(h, BRIDGE.y - Math.sin(Math.PI * k) * BRIDGE.sag);
  }

  furnish(life: Life) {
    const R = this.R;
    life.add(observatory(), [
      { at: [TOP.x, TOP.z], y: 103.6, fixed: 1, size: 1, turn: 0.15, tint: C('#a89a86'), trim: C('#c9983c') },
    ]);
    life.add(firstLight(), [
      { at: [PEAK.x, PEAK.z], y: 77.6, fixed: 1, size: 1.1, turn: -1, tint: C('#a89a86'), trim: C('#a63a3a') },
    ]);
    life.add(
      house(0.72),
      this.homes.map((h) => ({
        at: [h.x, h.z],
        y: -0.2,
        size: 4.4 + R() * 0.7,
        turn: h.a,
        tint: C(life.pick(['#a39483', '#b8a68e', '#8f8172'])),
        trim: C(life.pick(['#b58a3c', '#a87a34', '#c49a4e'])),
      })),
    );
    for (const f of this.fires) life.light(f.x, 0.6, f.z, -4, C('#ff8a3a'), 0);
    // The bridge: ropes, planks and hand ropes.
    const at = (k: number, side = 0, lift = 0) => {
        const d = BRIDGE.from + (BRIDGE.to - BRIDGE.from) * k;
        return V(
          TOP.x + BRIDGE.ux * d + BRIDGE.uz * side,
          BRIDGE.y - Math.sin(Math.PI * k) * BRIDGE.sag + lift,
          TOP.z + BRIDGE.uz * d - BRIDGE.ux * side,
        );
      },
      N = 34;
    // Each plank is a flat box laid along the rope.
    const planks: Piece[] = Array.from({ length: N * 2 }, (_, i): Piece => {
        const p = at((i + 0.5) / (N * 2));
        return [
          box(2.9, 0.14, 0.78).rotateY(Math.atan2(BRIDGE.ux, BRIDGE.uz)).translate(p.x, p.y, p.z),
          i % 7 ? BODY : TRIM,
        ];
      }),
      ropes: Piece[] = [];
    for (const s of [1.5, -1.5])
      for (let i = 0; i < N; i++) {
        ropes.push([rod(at(i / N, s, 1.7), at((i + 1) / N, s, 1.7), 0.07, 0.07, 5), DARK]);
        ropes.push([rod(at(i / N, s, 0), at(i / N, s, 1.7), 0.035, 0.035, 4), DARK]);
        ropes.push([rod(at(i / N, s, -0.1), at((i + 1) / N, s, -0.1), 0.09, 0.09, 5), DARK]);
      }
    for (const k of [0, 1])
      for (const s of [1.7, -1.7]) ropes.push([rod(at(k, s, -2), at(k, s, 3.4), 0.42, 0.34, 6), SKIN]);
    life.add(build(...planks, ...ropes), [
      { at: [0, 0], y: 0, fixed: 1, size: 1, tint: C('#8a6238'), trim: C('#b03a5a') },
    ]);
    // Khipu: a cord for every direction, from the top of the dome down to the lowest step, with knots on hanging strings.
    const knots = ['#ffb45e', '#ff6f7f', '#7fe0ff', '#b9ff9a', '#d9a0ff'].map(C),
      posts: Being[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283 + 0.26;
      let from = V(TOP.x, 132, TOP.z);
      for (const [step, far] of [
        [2, 72],
        [1, 111],
        [0, 152],
      ]) {
        const y = STEPS[step].y + 8,
          x = TOP.x + Math.sin(a) * far,
          z = TOP.z + Math.cos(a) * far,
          to = V(x, y, z);
        posts.push({ at: [x, z], y: -0.4, size: 1, tint: C('#4a3426') });
        life.cord(from, to, step === 2 ? 5 : 3, step === 2 ? 11 : 7, (p) => {
          const len = 1.6 + R() * 3.6,
            c = life.pick(knots);
          life.hang(p, len);
          for (let k = 0.6 + R() * 0.5; k < len; k += 0.7 + R() * 0.8) life.light(p.x, p.y - k, p.z, 1.5, c);
        });
        from = to;
      }
    }
    life.add(build([rod(V(), V(0, 8.7, 0), 0.24, 0.14, 7), BODY], [ball(0.3, 0.3, 0.3, 0, 8.8, 0, 7), SKIN]), posts);
    // Runners carry news round each step, and over the bridge.
    const runners: Being[] = [];
    for (const [step, n] of [
      [0, 5],
      [1, 4],
      [2, 3],
    ])
      for (let i = 0; i < n; i++) {
        const { r } = STEPS[step],
          a = (i / n) * 6.283 + step,
          b = a + 26 / r;
        runners.push({
          at: [TOP.x + Math.sin(a) * (r + 2), TOP.z + Math.cos(a) * (r + 2)],
          to: [TOP.x + Math.sin(b) * (r + 2), TOP.z + Math.cos(b) * (r + 2)],
          speed: 6,
          size: 2.4,
          ...life.dress(ROBES, TRIMS),
          lamp: { o: [0.4, 1.7, 0.4], size: 4 },
        });
      }
    life.add(person('yachay'), runners);
    // Dry grass and spiky puya plants.
    const tufts: Being[] = [];
    for (let i = 0; i < life.n(520); i++) {
      const a = R() * 6.283,
        hill = i % 4 === 0,
        { r } = STEPS[i % 3],
        c = hill ? FIELD : TOP,
        far = hill ? Math.sqrt(R()) * 52 : r - 10 + R() * 20,
        x = c.x + Math.cos(a) * far,
        z = c.z + Math.sin(a) * far;
      if (!this.solids.inside(x, z, 1.4))
        tufts.push({
          at: [x, z],
          y: -0.1,
          size: 0.9 + R() * 1.3,
          turn: R() * 6,
          tint: C(life.pick(['#c2a04e', '#a89a48', '#8a9a48', '#d4b866'])),
        });
    }
    life.add(
      build(
        ...Array.from({ length: 11 }, (_, i): Piece => {
          const a = i * 2.4,
            w = 0.18 + (i % 4) * 0.13;
          return [
            rod(
              V(Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08),
              V(Math.sin(a) * w * 1.7, 0.95 - w * 0.6, Math.cos(a) * w * 1.7),
              0.035,
              0.004,
              4,
            ),
            BODY,
          ];
        }),
      ),
      tufts,
    );
    life.birds(5, 0, -120, 120, 140, 7, C('#1c1a22'));
    life.birds(4, 60, 60, 90, 60, 7, C('#1c1a22'));
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 96 : 42); i++) {
      const h = this.homes[i % this.homes.length],
        { fire } = h,
        hill = fire.x === FIELD.x,
        // On a step, they work along it. On the hill, all round.
        a = hill ? R() * 6.283 : Math.atan2(fire.x - TOP.x, fire.z - TOP.z),
        r = hill ? 0 : Math.hypot(fire.x - TOP.x, fire.z - TOP.z),
        b = a + (R() - 0.5) * (70 / Math.max(r, 1)),
        work = hill
          ? { x: fire.x + Math.sin(a) * (30 + R() * 18), z: fire.z + Math.cos(a) * (30 + R() * 18) }
          : { x: TOP.x + Math.sin(b) * (r - 8 + R() * 12), z: TOP.z + Math.cos(b) * (r - 8 + R() * 12) },
        c = R() * 6.283;
      people.push({
        home: { x: h.x + Math.sin(h.a) * 4, z: h.z + Math.cos(h.a) * 4 },
        work: { ...work, see: { x: work.x + Math.sin(c), z: work.z + Math.cos(c) } },
        rest: { x: fire.x + Math.sin(c) * 3, z: fire.z + Math.cos(c) * 3, see: fire },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      model: person('yachay'),
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => {
        const s = this.plot.spots[f.at ?? i % 2],
          a = i ? -0.9 : 0.5,
          far = i ? 10 : 19;
        return { x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far, face: a };
      }),
      people,
      herd: {
        model: beast({ leg: 0.5, long: 0.34, neck: 0.52, lean: 0.16, ears: 0.12, wool: 0.045, pack: true }),
        hides: ['#d8cfc0', '#8a6a4e', '#f0e8dc', '#5a4638'],
        size: 2,
        at: Array.from({ length: ground.high ? 26 : 12 }, (_, i) => {
          const a = R() * 6.283,
            { r } = STEPS[i % 2];
          return i % 3
            ? { x: TOP.x + Math.sin(a) * r, z: TOP.z + Math.cos(a) * r }
            : { x: FIELD.x + Math.sin(a) * 40, z: FIELD.z + Math.cos(a) * 40 };
        }),
        roam: 7,
      },
    });
    this.ride = new Flyer(this, ground, this.LAND, {
      model: condor(),
      tint: '#1b1a20',
      trim: '#e6e2da',
      size: 6.6,
      seat: V(0, 0.13, 0.02),
      high: 13,
      least: 66,
      pace: 22,
      rush: 48,
      beat: 0.75,
      glide: 0.86,
      back: 19,
      reach: 46,
      stop: 62,
    });
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#b9c8dd';
    c.fillRect(0, 0, size, size);
    const disc = (p: XZ, r: number, tone: string) => {
      c.fillStyle = tone;
      c.beginPath();
      c.arc(at(p.x), at(p.z), at(r) - at(0), 0, 7);
      c.fill();
    };
    disc(FIELD, 66, '#6b7440');
    disc(PEAK, 38, '#7a6a58');
    ['#59683a', '#7a7a3e', '#9a8a48', '#c9b88a'].forEach((tone, i) => disc(TOP, [168, 122, 82, 38][i], tone));
  }
}
