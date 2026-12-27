// Yachay, the world of education: a mountain above the clouds, cut into four great steps, one for each year of study. The
// observatory stands on top. From the third step a rope bridge leaves for another peak, because work began in the third
// year. Cords with knots in them hang from the top to the lowest step, and keep the record.
import * as THREE from 'three';
import type { Folk } from '../types';
import type { Stand } from './chart';
import { Condor } from './condor';
import { Crowd, type Resident } from './crowd';
import { Act, type Cloth, Figures, Rig } from './figure';
import type { Ground } from './ground';
import type { Life } from './life';
import { meadow } from './meadow';
import { C, V } from './models';
import { curve, type Layout, Realm, type Trail, type XZ } from './realm';
import { bridge, firstLight, khipu, observatory, stair, Works } from './works';

const RIM = 370;
const TOP = { x: 0, z: -120 };
const PEAK = { x: 152, z: -38 }; // where the bridge leads
const FIELD = { x: -165, z: 62 }; // a lower hill with a village on it
/** Each step: its height, the wall behind it, and the path along it. Distances are from the middle of the mountain. */
const STEPS = [
  { y: 26, wall: 133, path: 146 },
  { y: 52, wall: 93, path: 105 },
  { y: 78, wall: 53, path: 65 },
  { y: 104, wall: 0, path: 20 },
];
/** The bridge, from the third step to the other peak. */
const BRIDGE = (() => {
  const d = Math.hypot(PEAK.x - TOP.x, PEAK.z - TOP.z),
    ux = (PEAK.x - TOP.x) / d,
    uz = (PEAK.z - TOP.z) / d;
  return { ux, uz, from: 68, to: d - 24, y: 78.2, sag: 7 };
})();

export function mountain(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    round = (step: number, from: number, to: number) =>
      Array.from({ length: 7 }, (_, i) => {
        const { x, z } = onStep(from + ((to - from) * i) / 6, STEPS[step].path);
        return v2(x, z);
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
/** The steps are not round. They swing in and out like the lines on a map: how often, how far, and from where. */
const SWING = [
  [2, 0.075, 0.7],
  [3, 0.05, 2.1],
  [5, 0.028, 0.4],
  [11, 0.012, 0],
];
/** How far out a step reaches in a direction, compared with a round one. */
const star = (t: number) => SWING.reduce((s, [n, k, from]) => s + k * Math.sin(t * n + from), 1);
/** A point on the mountain: a direction from its middle, and a distance as if every step were round. */
const onStep = (t: number, a: number): XZ => ({
  x: TOP.x + Math.sin(t) * a * star(t),
  z: TOP.z + Math.cos(t) * a * star(t),
});
/** How far from a to b something is, from 0 to 1. */
const between = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
/** Which way is straight out from the edge of a step. */
const outward = (t: number) =>
  t -
  Math.atan2(
    SWING.reduce((s, [n, k, from]) => s + k * n * Math.cos(t * n + from), 0),
    star(t),
  );
/** Where bare rock breaks through the steps, as directions. */
const SPURS = [1.65, 2.9, 3.9, 5.32];
/** The great stair, one flight for each year. It runs straight down toward the gate. Each: where it starts and ends. */
export const FLIGHTS = [
  [36, 62],
  [81.5, 107.5],
  [125.5, 151.5],
];
/** The peak that stands behind everything else. */
const GIANT = { x: -330, z: -1080 };
export const PEAKS = /* glsl */ `
#if BIOME == 4
#define PEAK_TOP ${at2(TOP)}
#define PEAK_OTHER ${at2(PEAK)}
#define PEAK_FIELD ${at2(FIELD)}
float star(float t){ return 1. + ${SWING.map(([n, k, from]) => `${k.toFixed(3)} * sin(t * ${f1(n)} + ${f1(from)})`).join(' + ')}; }
float starSlope(float t){ return ${SWING.map(([n, k, from]) => `${(k * n).toFixed(3)} * cos(t * ${f1(n)} + ${f1(from)})`).join(' + ')}; }
float steps(float r){ // four wide steps, with narrow ones between them
  float h = 104.; h -= 26. * (smoothstep(34., 35., r) + smoothstep(42.5, 43.5, r) + smoothstep(51., 52., r)) / 3.; h -= 26. * (smoothstep(75., 76., r) + smoothstep(83.5, 84.5, r) + smoothstep(92., 93., r)) / 3.; h -= 26. * (smoothstep(115., 116., r) + smoothstep(123.5, 124.5, r) + smoothstep(132., 133., r)) / 3.;
  return h;
}
float wall(float r){ return max(max(max(step(34., r) * step(r, 35.), step(42.5, r) * step(r, 43.5)), max(step(51., r) * step(r, 52.), step(75., r) * step(r, 76.))), max(max(step(83.5, r) * step(r, 84.5), step(92., r) * step(r, 93.)), max(step(115., r) * step(r, 116.), max(step(123.5, r) * step(r, 124.5), step(132., r) * step(r, 133.))))); }
/** How far down the stair a point is, in flights, and whether it is on one (above 0) or between two. */
float descent(float z){ return ${FLIGHTS.map(([a, b]) => `clamp((z - ${f1(a)}) / ${f1(b - a)}, 0., 1.)`).join(' + ')}; }
float flight(float z){ return ${FLIGHTS.map(([a, b]) => `step(${f1(a)}, z) * step(z, ${f1(b)})`).join(' + ')}; }
/** The height of the bare rock that breaks through here, or something far below the ground. */
float spur(float t, float a, vec2 p){
  float m = 0.; ${SPURS.map((s) => `{ float d = abs(mod(t - ${s.toFixed(2)} + 3.14159, 6.28318) - 3.14159); m = max(m, 1. - d / .26); }`).join(' ')}
  if (m <= 0. || a > 157.) return -99.; float n = vnoise(vec3(p * .045, 3.)), c = abs(vnoise(vec3(p * .10, 8.)) * 2. - 1.); return 104. - (a - 34.) * .639 - 20. + smoothstep(0., .7, m + (n - .5) * .5) * 21. + (n - .5) * 9. + (.5 - c) * 5. - 30. * smoothstep(38., 30., a);
}
float terraces(vec2 p, float t, float a){
  float h = max(steps(a), spur(t, a, p)); if (abs(p.x) < 3.9 && p.y > PEAK_TOP.y + 34.){ float z = p.y - PEAK_TOP.y; if (flight(z) > 0.) h = 104. - 26. * (descent(z)); } return h;
}
float cloudTop(vec2 p){ vec2 q = p * .0105 + vec2(uTime * .0075, uTime * .003); return (vnoise(vec3(q, uTime * .010)) - .45) * 17. + (vnoise(vec3(q * 2.6, 4.)) - .5) * 8. - 3.; }
/** Sharp ridges with gullies between them. */
float ridges(vec2 p, float seed, int fine){ float s = 0., w = .5, k = 1.; for (int i = 0; i < fine; i++){ float n = vnoise(vec3(p, seed + float(i) * 3.1)) * 2. - 1.; n = 1. - sqrt(n * n + .005); n *= n; s += w * n * k; k = clamp(n * 1.5, 0., 1.); p = mat2(1.62, 1.18, -1.18, 1.62) * p; w *= .46; } return s; }
float rubble(vec2 p){ return vnoise(vec3(p * .045, 3.)) * 9. + vnoise(vec3(p * .16, 5.)) * 3.; }
float neighbour(vec2 p, float flute){ // the peak that the bridge leads to
  vec2 k = p - PEAK_OTHER; float d = length(k); if (d > 110.) return -99.; float b = atan(k.x, k.y), e = d * (1. + .10 * sin(b * 3. + 1.) + .05 * sin(b * 7.)), f = max(e - 26., 0.); return mix(78., 77. - f * 3.1 + (flute * 44. - 15.) * smoothstep(0., 14., f) + rubble(p) * smoothstep(0., 9., f), smoothstep(25., 28., e));
}
float mountains(vec2 p){
  vec2 q = p - PEAK_TOP; float r = length(q), t = atan(q.x, q.y), a = r / star(t), h, flute = ridges(p * .021, 5., 6); if (a < 156.) return max(terraces(p, t, a), neighbour(p, flute));
  float rough = rubble(p);
  float out2 = max(a - 157., 0.); h = mix(26., 25. - out2 * 1.9 + (flute * 34. - 13.) * smoothstep(1., 22., out2) + rough * .5 * smoothstep(0., 20., out2), smoothstep(156., 158.5, a));
  float d = distance(p, PEAK_OTHER); h = max(h, neighbour(p, flute));
  vec2 m = p - PEAK_FIELD; float g = length(m) * (1. + .09 * sin(atan(m.x, m.y) * 2. + 2.) + .05 * sin(atan(m.x, m.y) * 5.)), o = max(g - 57., 0.); h = max(h, mix(34. - 6. * smoothstep(28., 56., g), 27. - o * 1.7 + (flute * 30. - 11.) * smoothstep(0., 18., o) + rough * .4, smoothstep(56., 59., g)));
  // Snow peaks all round, a long way off, and a few needles standing in the clouds.
  float far = length(p); if (far > 300.){ vec2 z = p * .0034, w = vec2(vnoise(vec3(p * .004, 41.)), vnoise(vec3(p * .004, 47.))) * .55; float s = ridges(z + w, uSeed, 5), tall = 130. + 330. * vnoise(vec3(p * .0021, 33.)); h = max(h, smoothstep(330., 760., far) * s * tall * 1.05 - 26.);
    float c = distance(p, ${at2(GIANT)}) / 760.; if (c < 1.){ float up = pow(1. - c, 1.55); h = max(h, 800. * up * (.60 + .62 * ridges(z * .8 + w * .7 + 3.7, 9., 5)) + 60. * (1. - c) - 30.); } }
  vec3 c = hash33(vec3(floor(p / 92.), 6.)); vec2 o2 = (fract(p / 92.) - .5 - (c.xy - .5) * .5) * 92.; float n = length(o2) + rough * .9 + flute * 9.;
  if (far > 120. && far < 420. && min(min(r - 215., d - 74.), length(m) - 105.) > 0.) h = max(h, (30. + 62. * c.z) * smoothstep(.45, .5, c.x) - n * 4.2);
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
    to(e, 2.8 * k);
    to(e + 1, 1);
  }
  to(156, 2.6 * k);
  to(158.5, 1.2 * k);
  to(230, 2 * k);
  to(420, 4 * k);
  // Fine enough far away for the summits to keep their ridges.
  to(800, 4.2 * k);
  to(1500, 14 * k);
  const round = high ? 540 : 280,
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
// Wool in its own colours, and the dyes of the high valleys. Red is kept for trims, so that it stands out.
const ROBES = ['#cdbfa6', '#4a3a30', '#2c4256', '#6e5a46', '#8d8172', '#3c4a34', '#a08a6a'],
  TRIMS = ['#a32c26', '#a32c26', '#c25e2e', '#d2a645', '#33506a'],
  FLEECE = ['#bdb19c', '#7d6047', '#a8957a', '#4c3a2c', '#c6bcab'];
const DRESSED = { DUSTY: '.4', FINISH: 'dressed' };
/** Villages: which step they are on, and in which direction. */
const VILLAGES = [
  [0, 0.42],
  [0, 5.95],
  [0, 2.3],
  [1, 5.9],
  [1, 3.4],
  [2, 0.5],
  [2, 4.55],
];
/** The cords hang down the mountain in these directions, clear of the bare rock. */
const CORDS = [0.86, 2.2, 3.4, 4.62, 5.82];

/** Someone who goes round and round, along a path and back. */
interface Goer {
  troupe: Figures;
  i: number;
  way: Trail;
  long: number;
  pace: number;
  behind: number;
  size: number;
}
/** An animal that grazes, walks a little, and grazes again. */
interface Grazer extends XZ {
  home: XZ;
  to: XZ;
  turn: number;
  wait: number;
  size: number;
}

export class Peaks extends Realm {
  protected override held: Stand = 'balloons';
  protected override unfit() {
    return 0; // they hang in the air
  }
  readonly words = {
    found: 'landmarks',
    touch: 'Drag on the left to steer the condor, and on the right to look around. Push further to fly faster.',
    keys: 'Steer the condor with W, A, S and D or the arrows, and hold Shift to fly faster. Drag to look around. E lands, so you can walk.',
    on: 'Fly the condor',
    off: 'Land and walk',
  };
  private homes: (XZ & { fire: XZ; a: number })[] = [];
  private fires: XZ[] = [];
  /** Things that stand still, and where. They are placed again once the ground is known. */
  private standing: [Figures, number[][]][] = [];
  private goers: Goer[] = [];
  private moving: Figures[] = [];
  private flock?: Figures;
  private grazers: Grazer[] = [];
  private clock = 0;

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    this.solids.put(TOP.x, TOP.z, 14.6);
    this.solids.put(PEAK.x, PEAK.z, 8);
    // Only these are tall enough to fly into.
    this.bounds.put(TOP.x, TOP.z, 12.5, 7);
    this.bounds.put(PEAK.x, PEAK.z, 6.4, 7);
    const fire = (at: XZ) => {
      this.fires.push(at);
      this.solids.put(at.x, at.z, 1);
      return at;
    };
    const middle = fire({ ...FIELD });
    for (let i = 0; i < 9; i++) {
      const a = 0.2 + (i / 9) * 6.283 + (R() - 0.5) * 0.3;
      this.homes.push({
        x: FIELD.x + Math.sin(a) * 20,
        z: FIELD.z + Math.cos(a) * 20,
        fire: middle,
        a: a + Math.PI + (R() - 0.5) * 0.3,
      });
    }
    for (const [step, t] of VILLAGES) {
      // On a step, the houses stand in a row with their backs to the wall.
      const { wall, path } = STEPS[step],
        near = fire(onStep(t, path - 4.2));
      for (const k of [-1.9, -0.9, 0.9, 1.9]) {
        const b = t + (k * 9) / (path * star(t));
        this.homes.push({ ...onStep(b, wall + 4.4 + R() * 0.5), fire: near, a: outward(b) + (R() - 0.5) * 0.16 });
      }
    }
    for (const h of this.homes) this.solids.put(h.x, h.z, 3);
    // The walls beside the stair.
    for (const [from, to] of FLIGHTS)
      for (let d = from; d < to; d += 1.5) for (const s of [1, -1]) this.solids.put(TOP.x + s * 4.6, TOP.z + d, 1.1);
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
    const R = this.R,
      { ground, LAND } = this,
      { high } = ground,
      works = new Works();
    stair(works, TOP.x, TOP.z, FLIGHTS, (d) => 104 - 26 * FLIGHTS.reduce((s, [a, b]) => s + between(d, a, b), 0));
    observatory(works, TOP.x, 104, TOP.z, high);
    firstLight(works, PEAK.x, 77.9, PEAK.z, -1, high);
    bridge(
      works,
      (k, side = 0, lift = 0) => {
        const d = BRIDGE.from + (BRIDGE.to - BRIDGE.from) * k;
        return V(
          TOP.x + BRIDGE.ux * d + BRIDGE.uz * side,
          BRIDGE.y - Math.sin(Math.PI * k) * BRIDGE.sag + lift,
          TOP.z + BRIDGE.uz * d - BRIDGE.ux * side,
        );
      },
      BRIDGE.to - BRIDGE.from,
      high,
    );
    for (const t of CORDS) {
      const posts = [31, 72, 111, 152].map((a, i) => {
        const { x, z } = onStep(t, a);
        this.solids.put(x, z, 0.9);
        return V(x, 104 - i * 26 + 9.4, z);
      });
      khipu(works, posts, R, high);
    }
    works.raise(ground, LAND);
    meadow(ground, LAND, R);

    const fixed = (model: string, near: number, list: [number[], Cloth][], defines = {}) => {
      const f = new Figures(
        ground,
        LAND,
        model,
        list.map((l) => l[1]),
        { rig: Rig.Still, near, defines },
      );
      this.standing.push([f, list.map((l) => l[0])]);
      return f;
    };
    fixed(
      'yachay-house',
      60,
      this.homes.map((h) => [
        [h.x, h.z, 4.5 + R() * 0.5, h.a, 0.12],
        {
          tint: C(life.pick(['#8d8071', '#9a8a76', '#7c7268'])),
          trim: C(life.pick(['#9b9078', '#857a64', '#a89d84'])),
        },
      ]),
      { DUSTY: '.35', ROUGH: '1.4', HEARTH: 1, FINISH: 'housed' },
    );
    fixed(
      'hearth',
      30,
      this.fires.map((f, i) => [[f.x, f.z, 1.7, i, 0.05], { tint: C('#5a5650'), trim: C('#7a6350') }]),
    );
    // Piles of stones mark the way, as travellers leave them on every high pass.
    const piles = [
      ...[0.2, 1.2, 2.5, 3.5, 4.9, 6.1].map((t) => onStep(t, 154)),
      ...[1.25, 3.3, 4.4].map((t) => onStep(t, 113.5)),
      ...[2.2, 3.45].map((t) => onStep(t, 73.5)),
      { x: PEAK.x - 16, z: PEAK.z + 10 },
      { x: FIELD.x + 26, z: FIELD.z - 38 },
    ];
    const heaps = piles.map(({ x, z }): [number[], Cloth] => {
        this.solids.put(x, z, 0.9);
        return [[x, z, 1.5 + R() * 1.3, R() * 6, 0.04], { tint: C('#8f867a'), trim: C('#a89c8a') }];
      }),
      cairns = fixed('cairn', 34, heaps);
    // A visitor's powers can take them apart.
    heaps.forEach(([[x, z, h, turn, sunk], { tint }], i) =>
      this.props.push({
        x,
        z,
        r: h * 0.3,
        h,
        tint,
        hide: (gone) => cairns.set(i, x, this.height(x, z) - sunk, z, turn, 0, gone ? 0 : h, 0),
      }),
    );
    for (const f of this.fires) life.light(f.x, 1, f.z, -4.6, C('#ff8a3a'), 0);

    // Runners carry news along each step and over the bridge, and llamas carry the harvest.
    const looks = () => life.dress(ROBES, TRIMS) as Cloth,
      coat = () => ({ tint: C(life.pick(FLEECE)), trim: C(life.pick(TRIMS)) }),
      cast: Record<string, Cloth[]> = { 'yachay-runner': [], 'yachay-herder': [], 'yachay-pack': [] },
      line: (Omit<Goer, 'troupe'> & { of: string })[] = [],
      send = (of: string, way: Trail, pace: number, behind: number, size: number) =>
        line.push({
          of,
          i: cast[of].push(of === 'yachay-pack' ? coat() : looks()) - 1,
          way,
          long: (way.length - 1) * 2,
          pace,
          behind,
          size,
        }),
      loop = (points: XZ[]) => {
        const path = new THREE.SplineCurve([...points, points[0]].map((p) => new THREE.Vector2(p.x, p.z)));
        return path.getSpacedPoints(Math.ceil(path.getLength() / 2));
      },
      along = (step: number, from: number, to: number, wide = 1.5) => {
        const a = STEPS[step].path,
          n = Math.ceil((Math.abs(to - from) * a) / 14),
          at = (k: number, side: number) => onStep(from + ((to - from) * k) / n, a + side);
        return loop([
          ...Array.from({ length: n + 1 }, (_, k) => at(k, wide)),
          ...Array.from({ length: n + 1 }, (_, k) => at(n - k, -wide)),
        ]);
      };
    const arcs = [
      along(0, -0.62, 1.32),
      along(0, 1.98, 2.56),
      along(1, -0.6, 1.3),
      along(1, 4.24, 4.98),
      along(2, -0.6, 1.28),
    ];
    arcs.forEach((way, i) => {
      for (let k = 0, n = i % 2 ? 1 : high ? 3 : 2; k < n; k++)
        send('yachay-runner', way, 6.2, (k / n) * way.length * 2 + i * 9, 2.35 + R() * 0.2);
    });
    const over = (k: number, side: number) => {
      const d = BRIDGE.from - 5 + (BRIDGE.to - BRIDGE.from + 12) * k;
      return { x: TOP.x + BRIDGE.ux * d + BRIDGE.uz * side, z: TOP.z + BRIDGE.uz * d - BRIDGE.ux * side };
    };
    const span = Array.from({ length: 9 }, (_, i) => i / 8);
    send('yachay-runner', loop([...span.map((k) => over(k, 0.6)), ...span.map((k) => over(1 - k, -0.6))]), 4.6, 0, 2.4);
    for (const [way, from] of [
      [along(0, 4.25, 4.96, 2.2), 0],
      [along(1, 2, 2.56, 2), 20],
      [along(0, 0.1, 1.25, 2.4), 60],
    ] as const) {
      send('yachay-herder', way, 1.5, from, 2.4);
      for (let k = 0; k < (high ? 4 : 2); k++) send('yachay-pack', way, 1.5, from + 5 + k * 4.6, 2.05 + R() * 0.2);
    }
    const troupes = Object.fromEntries(
      Object.entries(cast).map(([model, c]) => [
        model,
        new Figures(ground, LAND, model, c, {
          rig: model === 'yachay-pack' ? Rig.Beast : Rig.Person,
          near: 30,
          defines: DRESSED,
        }),
      ]),
    );
    this.goers = line.map(({ of, ...g }) => ({ ...g, troupe: troupes[of] }));
    this.moving = Object.values(troupes);
    // Llamas graze on the steps and round the village on the hill.
    const fleece: Cloth[] = [];
    for (let i = 0, n = high ? 26 : 12; i < n; i++) {
      const c = R() * 6.283,
        t = [0.95, 2.25, 4.6, 5.7][i % 4] + (R() - 0.5) * 0.35,
        home =
          i % 3 === 2
            ? { x: FIELD.x + Math.sin(c) * 42, z: FIELD.z + Math.cos(c) * 42 }
            : onStep(t, STEPS[i % 2].path + (R() < 0.5 ? -7 : 5));
      this.grazers.push({ ...home, home, to: home, turn: R() * 6.283, wait: R() * 9, size: 1.95 + R() * 0.35 });
      fleece.push(coat());
    }
    this.flock = new Figures(ground, LAND, 'yachay-llama', fleece, { rig: Rig.Beast, near: 30, defines: DRESSED });
    life.birds(5, 0, -120, 120, 140, 7, C('#1c1a22'));
    life.birds(4, 60, 60, 90, 60, 7, C('#1c1a22'));
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 78 : 36); i++) {
      const k = i % this.homes.length,
        h = this.homes[k],
        { fire } = h,
        hill = k < 9,
        [step, t] = hill ? [0, 0] : VILLAGES[Math.floor((k - 9) / 4)],
        a = R() * 6.283,
        // On a step, they work along it. On the hill, all round.
        work = hill
          ? { x: fire.x + Math.sin(a) * (30 + R() * 18), z: fire.z + Math.cos(a) * (30 + R() * 18) }
          : onStep(
              t + ((R() - 0.5) * 56) / STEPS[step].path,
              STEPS[step].path + (R() < 0.5 ? -9 + R() * 5 : 3 + R() * 4),
            ),
        c = R() * 6.283;
      people.push({
        home: { x: h.x + Math.sin(h.a) * 4, z: h.z + Math.cos(h.a) * 4 },
        work: { ...work, see: { x: work.x + Math.sin(c), z: work.z + Math.cos(c) } },
        rest: { x: fire.x + Math.sin(c) * 2.8, z: fire.z + Math.cos(c) * 2.8, see: fire },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['yachay-weaver', 'yachay-runner', 'yachay-herder'],
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => {
        const s = this.plot.spots[f.at ?? i % 2],
          a = i ? -0.9 : 0.5,
          far = i ? 11 : 19;
        return { x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far, face: a };
      }),
      people,
      defines: DRESSED,
    });
    this.ride = new Condor(this, ground, this.LAND);
  }

  override update(dt: number, eye: THREE.Vector3) {
    this.clock += dt;
    super.update(dt, eye);
    for (const g of this.goers) {
      const n = g.way.length - 1,
        k = (((((this.clock * g.pace - g.behind) / g.long) % 1) + 1) % 1) * n,
        i = Math.min(n - 1, Math.floor(k)),
        a = g.way[i],
        b = g.way[i + 1],
        c = g.way[((i + 1) % n) + 1],
        f = k - i,
        x = a.x + (b.x - a.x) * f,
        z = a.y + (b.y - a.y) * f,
        turn = Math.atan2((b.x - a.x) * (1 - f) + (c.x - b.x) * f, (b.y - a.y) * (1 - f) + (c.y - b.y) * f),
        h = this.height(x, z),
        y = this.floor(x, z, 78);
      g.troupe.set(g.i, x, y, z, turn, Act.Idle, g.size, y > h + 0.1 ? 2 : 1);
    }
    for (const f of this.moving) f.send();
    this.graze(dt);
    for (const [f] of this.standing) f.send();
  }
  private graze(dt: number) {
    const { guest } = this.crowd,
      R = this.R;
    this.grazers.forEach((g, i) => {
      const dx = g.to.x - g.x,
        dz = g.to.z - g.z,
        d = Math.hypot(dx, dz),
        close = Math.hypot(guest.x - g.x, guest.z - g.z) < 4;
      if (d > 0.4) {
        const v = Math.min(d, dt * Math.min(1.5, 0.3 + d * 0.6)),
          want = Math.atan2(dx, dz);
        g.turn += Math.atan2(Math.sin(want - g.turn), Math.cos(want - g.turn)) * Math.min(1, dt * 2);
        g.x += Math.sin(g.turn) * v;
        g.z += Math.cos(g.turn) * v;
        if (this.solids.clear(g, 1)) g.to = { x: g.x, z: g.z };
      } else if ((g.wait -= dt) < 0 || close) {
        g.wait = 5 + R() * 14;
        const a = close ? Math.atan2(g.x - guest.x, g.z - guest.z) : R() * 6.283,
          far = 2 + R() * 4;
        g.to = close
          ? { x: g.x + Math.sin(a) * 5, z: g.z + Math.cos(a) * 5 }
          : { x: g.home.x + Math.sin(a) * far, z: g.home.z + Math.cos(a) * far };
        // Nobody walks off the edge of a step.
        if (Math.abs(this.height(g.to.x, g.to.z) - this.height(g.x, g.z)) > 1.5) g.to = { x: g.x, z: g.z };
      }
      this.flock!.set(i, g.x, this.height(g.x, g.z), g.z, g.turn, Act.Idle, g.size);
    });
    this.flock?.send();
  }
  override bake(renderer: THREE.WebGLRenderer) {
    return [
      ...super.bake(renderer),
      () => {
        for (const [f, list] of this.standing)
          list.forEach(([x, z, h, turn, sunk], i) => f.set(i, x, this.height(x, z) - sunk, z, turn, 0, h, 0));
      },
    ];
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
