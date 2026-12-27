// Shigoto, the world of work: a green valley under a big sky. A river comes down from the snow and runs out to sea. On its
// west side cherry trees flower and islands float over a lake, one for each thing built at PocketPills. On its east side four more stand in a blue
// bay among red maples, for FeedAnts. A mountain like Fuji stands over it all. Visitors glide over it on a paper crane, or get off and walk.
import * as THREE from 'three';
import type { Folk } from '../types';
import { BOARD, PAINT, Carver, CARRIES, dice, type Kind, litterOf, plant } from './carve';
import { Crowd, type Resident } from './crowd';
import { type Fall, pour } from './falls';
import { Flyer } from './flyer';
import type { Ground } from './ground';
import { edge, type Isle, Quarry, strew, top } from './isles';
import { Twig, twigs } from './leaves';
import type { Life } from './life';
import { MAP_SPAN } from './looks/shigoto';
import { boat, C, V, whale } from './models';
import { origami } from './origami';
import { curve, type Layout, Realm, smooth, type XZ } from './realm';
import { rug } from './rug';
import { lantern, pagoda, teahouse, torii } from './shrine';
import { sward } from './sward';
import { type Growth, Stand } from './timber';

const RIM = 330;
const HOUR = 3; // the seed that the river's shader uses
/** Height of the water, in the lake, the river and the sea alike. */
const WATER = -0.8;
const LAKE = { x: -150, z: -84, a: 70, b: 42 };
const BAY = { x: 178, z: -92, a: 92, b: 74 };
/** The pool under the cliff where the river begins. */
const HEAD = { x: 4, z: -236, a: 52, b: 32 };
const CLIFF = { z: -268, high: 66 };
const BRIDGES = [-6, 118];
const SPAN = 17;

const river = (z: number) => 8 + Math.sin(z * 0.021 + HOUR) * 16 + Math.sin(z * 0.009) * 22;
const pool = (p: typeof LAKE, x: number, z: number) => (Math.hypot((x - p.x) / p.a, (z - p.z) / p.b) - 1) * p.b;
/** How far a point is from the nearest water, in metres, or less than zero in it. The shaders have the same sum. */
export const shore = (x: number, z: number) =>
  Math.min(
    Math.abs(x - river(z)) - 8.5 - 2 * Math.sin(z * 0.05) + Math.max(0, HEAD.z - z),
    pool(LAKE, x, z),
    pool(BAY, x, z),
    pool(HEAD, x, z),
    266 + 16 * Math.sin(z * 0.019) - x,
    Math.abs(z + 84 + 5 * Math.sin(x * 0.09)) - 3.4 + Math.max(0, x - river(z)) + Math.max(0, -90 - x),
  ) +
  Math.sin(x * 0.11 + 2) * Math.sin(z * 0.093) * 3 +
  Math.sin(x * 0.27) * Math.sin(z * 0.31 + 1) * 1;

const f1 = (n: number) => n.toFixed(1),
  poolOf = (p: typeof LAKE) =>
    `(length((p - vec2(${f1(p.x)}, ${f1(p.z)})) / vec2(${f1(p.a)}, ${f1(p.b)})) - 1.) * ${f1(p.b)}`;
export const VALLEY = /* glsl */ `
#if BIOME == 0
const vec2 FUJI = vec2(-20., -1180.);
float river(float z){ return 8. + sin(z * .021 + uSeed) * 16. + sin(z * .009) * 22.; }
float shore(vec2 p){
  float d = abs(p.x - river(p.y)) - 8.5 - 2. * sin(p.y * .05) + max(0., ${f1(HEAD.z)} - p.y); d = min(d, min(${poolOf(LAKE)}, min(${poolOf(BAY)}, ${poolOf(HEAD)}))); d = min(d, 266. + 16. * sin(p.y * .019) - p.x);
  d = min(d, abs(p.y + 84. + 5. * sin(p.x * .09)) - 3.4 + max(0., p.x - river(p.y)) + max(0., -90. - p.x)); return d + sin(p.x * .11 + 2.) * sin(p.y * .093) * 3. + sin(p.x * .27) * sin(p.y * .31 + 1.);
}
/** Sharp ridges with gullies between them. */
float spine(vec2 p, float seed, int fine){ float s = 0., w = .5, k = 1.; for (int i = 0; i < fine; i++){ float n = vnoise(vec3(p, seed + float(i) * 3.1)) * 2. - 1.; n = 1. - sqrt(n * n + .005); n *= n; s += w * n * k; k = clamp(n * 1.5, 0., 1.); p = mat2(1.62, 1.18, -1.18, 1.62) * p; w *= .46; } return s; }
float country(vec2 p){
  float d = shore(p), r = length(p), rough = vnoise(vec3(p * .045, 3.));
  float h = vnoise(vec3(p * .0125, 1.)) * 17. + vnoise(vec3(p * .034, 4.)) * 4.5 - 3.5; h = mix(1.1, max(h, .9), smoothstep(4., 74., d)); h = mix(.35, h, smoothstep(0., 26., d));
  // Hills round the valley, then mountains, but not where the sea is.
  float inland = smoothstep(.62, .12, p.x / max(r, 1.)), ring = smoothstep(236., 420., r + (rough - .5) * 40.) * inland; h += ring * (20. + 46. * vnoise(vec3(p * .0085, 9.))) * smoothstep(0., 60., d);
  if (r > 300.){ vec2 w = vec2(vnoise(vec3(p * .004, 41.)), vnoise(vec3(p * .004, 47.))) * .5; float s = spine(p * .0031 + w, 5., 6), tall = 60. + 170. * vnoise(vec3(p * .0023, 33.)) * smoothstep(500., 900., distance(p, FUJI)); h += smoothstep(330., 900., r) * inland * s * tall * (1. + .35 * smoothstep(0., -.8, p.y / r)); }
  // One great mountain stands alone at the head of the valley: a cone that gets steeper all the way to a flat top.
  if (r > 300.){ vec2 q = p - FUJI; float a = length(q); vec2 way = q / max(a, 1.); float gully = vnoise(vec3(way * 9., 3.)) * .6 + vnoise(vec3(way * 23., 8.)) * .4; h += smoothstep(300., 640., r) * (372. * exp(-max(a, 26.) / 330.) - gully * 26. * smoothstep(20., 160., a) * smoothstep(700., 300., a)); }
  // The cliff that the river falls from.
  float face = ${f1(CLIFF.z)} + 15. * sin(p.x * .021) + (vnoise(vec3(p * .06, 6.)) - .5) * 13., back = smoothstep(4., -4., p.y - face) * smoothstep(150., 78., abs(p.x - 4.)); h = max(h, back * (${f1(CLIFF.high)} + (rough - .5) * 16. + max(face - p.y, 0.) * .12 - 7. * smoothstep(11., 4., abs(p.x - 4.)))); if (back > .3) return h;
  return mix(h, -1.1 - min(-d, 14.) * .30 - rough * .5, smoothstep(.6, -1.6, d));
}
#endif
`;

/** The islands. Each landmark's words are in content/worlds.ts, in the same order. */
const WEST: Isle[] = [
  { x: -152, z: -122, y: 57, r: 17, deep: 30, seed: 1 }, // the big move: one whole country, carried across the sky
  { x: -213, z: -100, y: 47, r: 9.4, deep: 17, seed: 2 }, // micro frontends: three that fly in step
  { x: -188, z: -66, y: 34, r: 11, deep: 17, seed: 3 }, // the sign-up hall: five streams, one lake
  { x: -117, z: -68, y: 37, r: 9, deep: 16, seed: 4 }, // the design system: twelve columns
  { x: -92, z: -114, y: 49, r: 11, deep: 20, seed: 5 }, // launch pages: always in flower
  { x: -66, z: -158, y: 66, r: 10.5, deep: 19, seed: 6, long: 1.9, turn: 1.9 }, // the edge: a long ledge, and water off its tip
];
const EAST: Isle[] = [
  { x: 122, z: -94, y: 37, r: 10, deep: 43, seed: 7, stands: true }, // streaming
  { x: 158, z: -64, y: 13, r: 9.5, deep: 19, seed: 8, stands: true }, // uploads: sent in pieces, one above the other
  { x: 199, z: -96, y: 30, r: 8, deep: 30, seed: 9 }, // shipping: an arch that ships pass under
  { x: 160, z: -136, y: 31, r: 10, deep: 37, seed: 10, stands: true }, // community: small ones gathered round a big one
];
/** What else belongs to a landmark. */
const PARTS: Isle[] = [
  { x: -231, z: -88, y: 40, r: 7, deep: 13, seed: 12 },
  { x: -214, z: -80, y: 53, r: 6.2, deep: 12, seed: 13 },
  { x: 158.6, z: -64.4, y: 22, r: 6.6, deep: 6.5, seed: 14 },
  { x: 157.6, z: -63.6, y: 31, r: 5.4, deep: 6, seed: 15 },
  { x: 158.5, z: -64.2, y: 39, r: 4.3, deep: 5.4, seed: 16 },
  { x: 177, z: -128, y: 17, r: 5, deep: 23, seed: 17, stands: true },
  { x: 168, z: -119, y: 10, r: 4, deep: 16, seed: 18, stands: true },
  { x: 149, z: -120, y: 14, r: 4.4, deep: 20, seed: 19, stands: true },
  { x: 143, z: -139, y: 20, r: 4.8, deep: 26, seed: 20, stands: true },
  { x: 176, z: -146, y: 11, r: 3.8, deep: 17, seed: 21, stands: true },
];
/** Far away, for scale. */
const AFAR: Isle[] = [
  { x: -330, z: -430, y: 196, r: 74, deep: 128, seed: 30 },
  { x: 360, z: -560, y: 150, r: 40, deep: 74, seed: 31 },
  { x: 420, z: -330, y: 128, r: 34, deep: 60, seed: 32 },
  { x: -470, z: 60, y: 150, r: 46, deep: 80, seed: 33 },
  { x: 60, z: 470, y: 130, r: 40, deep: 66, seed: 34 },
  { x: -250, z: -262, y: 104, r: 19, deep: 36, seed: 35 },
];
/** The ones that can be seen upside down in the water. */
const MIRRORED = [...WEST, ...PARTS.slice(0, 2), ...EAST];
/** What people have built: the gate in the sea, pagodas, and tea houses that look out over the water. */
const SEAGATE = { x: 171, z: -37 };
const PAGODAS = [
  { x: -214, z: -8, turn: 0.35 },
  { x: 74, z: 22, turn: -0.3 },
];
const HOUSES = [
  { x: -92, z: -36, turn: 2.6 },
  { x: 112, z: -34, turn: 1.9 },
  { x: -176, z: 26, turn: 0.4 },
];
const ARCH = { from: { x: 181, z: -88 }, to: { x: 217, z: -105 }, high: 29, thick: 6.4 };
const ARCH_WAY = Math.atan2(ARCH.from.z - ARCH.to.z, ARCH.to.x - ARCH.from.x);

export function vale(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    all = [...WEST, ...EAST],
    tall = [57, 53, 34, 41, 49, 66, 37, 39, 30, 31];
  return {
    spots: all.map((s, i) => ({ x: s.x, z: s.z, top: tall[i] + 5 })),
    gates: [v2(-142, 34), v2(140, 34)],
    hearts: [v2(-150, -90), v2(160, -92)],
    trails: [
      curve([v2(-132, 96), v2(-142, 34), v2(-150, -22), v2(-198, -30), v2(-236, -62), v2(-240, -112)]),
      curve([v2(152, 92), v2(140, 34), v2(122, -10), v2(84, -34), v2(70, -84), v2(82, -140)]),
      curve([v2(-150, -22), v2(-104, -22), v2(-60, -8), v2(river(-6), -6), v2(74, -8), v2(122, -10)]),
      curve([v2(-132, 96), v2(-60, 122), v2(river(118), 118), v2(70, 112), v2(152, 92)]),
    ],
    views: [
      { eye: v3(-150, 40, 54), aim: v3(-150, 32, -92) },
      ...all.map((s, i) => ({
        eye: v3(s.x + (i % 2 ? 14 : -14), tall[i] + 3, s.z + 46),
        aim: v3(s.x, tall[i] - 6, s.z),
      })),
    ],
  };
}

export class Valley extends Realm {
  readonly words = {
    found: 'islands',
    touch: 'Drag on the left to steer the paper crane, and on the right to look around. Push further to fly faster.',
    keys: 'Steer the paper crane with W, A, S and D or the arrows, and hold Shift to fly faster. Drag to look around. E lands, so you can walk through the meadows.',
    on: 'Fly the paper crane',
    off: 'Land and walk',
    no: 'There is only water below. Try a little further on.',
  };
  protected override held = 'lanterns' as const;
  private stands: Stand[] = [];
  private grass: THREE.Mesh;
  private plan: THREE.DataTexture;
  private woods: Float32Array;
  private view = { frustum: new THREE.Frustum(), matrix: new THREE.Matrix4(), turn: new THREE.Quaternion() };

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 2);
    const { high, level } = ground,
      [floor] = ground.scene.children as THREE.Mesh[],
      wide = high ? 112 : 80;
    // Nothing here is sharp, so the floor needs fewer points than other hills do.
    floor.geometry.dispose();
    floor.geometry = rug(wide, 8);
    Object.assign((floor.material as THREE.ShaderMaterial).defines, {
      RUG: wide.toFixed(1),
      MARCH: [0, 8, 16][level],
      ISLES: MIRRORED.length,
    });
    // Grass keeps no footprints.
    ground.prints?.dispose();
    ground.prints = undefined;
    this.woods = new Float32Array(MAP * MAP);
    this.plan = this.survey();
    Object.assign(ground.uniforms, {
      uPlan: { value: this.plan },
      uTwigs: { value: twigs() },
      uIsles: { value: MIRRORED.map((i) => new THREE.Vector4(i.x, i.y - i.deep * 0.42, i.z, i.r)) },
      uDeeps: { value: MIRRORED.map((i) => i.deep * 0.55) },
    });
    this.quarry(LAND);
    this.sow();
    this.grass = sward(ground, LAND, MAP_SPAN);
    for (const s of [...WEST, ...EAST]) this.bounds.put(s.x, s.z, s.r * (s.long ?? 1) * 0.95, 6);
    for (const s of PARTS) this.bounds.put(s.x, s.z, s.r * 0.9, 6);
    for (const s of [...EAST, ...PARTS]) if (s.stands) this.solids.put(s.x, s.z, s.r * 1.3);
  }

  /** Paths and woods, seen from above. Red: how near a path is. Green: how thick the trees stand. */
  private survey() {
    const path = new Float32Array(MAP * MAP),
      at = (v: number) => (v / MAP_SPAN + 0.5) * MAP,
      metre = MAP_SPAN / MAP;
    for (const t of this.plot.trails)
      for (let i = 0; i + 1 < t.length; i++)
        for (const m of [0, 0.5]) {
          const x = t[i].x + (t[i + 1].x - t[i].x) * m,
            z = t[i].y + (t[i + 1].y - t[i].y) * m;
          for (let a = Math.floor(at(x - 5)); a <= at(x + 5); a++)
            for (let b = Math.floor(at(z - 5)); b <= at(z + 5); b++) {
              if (a < 0 || b < 0 || a >= MAP || b >= MAP) continue;
              const d = Math.hypot((a + 0.5) * metre - MAP_SPAN / 2 - x, (b + 0.5) * metre - MAP_SPAN / 2 - z);
              path[b * MAP + a] = Math.max(path[b * MAP + a], 1 - d / 4.2);
            }
        }
    const data = new Uint8Array(MAP * MAP * 4);
    for (let b = 0; b < MAP; b++)
      for (let a = 0; a < MAP; a++) {
        const i = b * MAP + a,
          x = (a + 0.5) * metre - MAP_SPAN / 2,
          z = (b + 0.5) * metre - MAP_SPAN / 2;
        this.woods[i] = this.thicket(x, z);
        data[i * 4] = Math.max(0, path[i]) * 255;
        data[i * 4 + 1] = this.woods[i] * 255;
      }
    const t = new THREE.DataTexture(data, MAP, MAP, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  /** How thick the trees stand at a point, from 0 to 1. Meadows stay open in front of the lake and the bay. */
  private thicket(x: number, z: number) {
    const wave =
        Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.027 + 0.4) +
        0.6 * Math.sin(x * 0.071 + z * 0.043) * Math.sin(z * 0.066 - x * 0.02 + 2),
      r = Math.hypot(x, z),
      open = Math.max(
        ...this.plot.gates.map((g) => smooth(Math.hypot((g.x - x) / 62, (g.y - 4 - z) / 84), 1.25, 0.8)),
        smooth(shore(x, z), 12, 2),
      );
    return Math.min(1, Math.max(0, smooth(wave + smooth(r, 190, 320) * 0.9, 0.12, 0.7))) * (1 - open);
  }

  // ---------------------------------------------------------------- rock and water
  private quarry(LAND: string) {
    const { ground } = this,
      { high } = ground,
      rock = new Quarry(high),
      falls: Fall[] = [],
      spill = (i: Isle, a: number, wide: number, y = -0.5) => {
        const d = edge(i, a);
        falls.push({ x: i.x + Math.sin(a) * d, z: i.z + Math.cos(a) * d, y: i.y + y, way: a, wide });
      };
    for (const i of [...WEST, ...EAST, ...PARTS, ...AFAR]) {
      if (i === WEST[3] || i === EAST[2]) continue;
      rock.isle(i);
    }
    // Twelve columns, packed together like basalt.
    const { x, z, y } = WEST[3],
      step = 5.1;
    COLUMNS.forEach(([a, b], n) => {
      const px = x + (a + b * 0.5) * step,
        pz = z + b * step * 0.866;
      rock.column(px, pz, step * 0.565, y + COLUMN_TOPS[n], 15 + ((n * 7) % 12), 0, n);
    });
    rock.arch(ARCH.from, ARCH.to, ARCH.high, ARCH.thick, 4);
    rock.raise(ground, LAND);
    for (const p of [ARCH.from, ARCH.to]) this.solids.put(p.x, p.z, 8);

    spill(WEST[0], 0.5, 5.5);
    spill(WEST[0], 3.6, 4);
    spill(WEST[1], -0.4, 2.6);
    spill(PARTS[0], 0.2, 2);
    spill(PARTS[1], 0.7, 2);
    for (let k = 0; k < 5; k++) spill(WEST[2], -1.25 + k * 0.62, 2.2);
    spill(WEST[4], -0.35, 2.8);
    spill(WEST[5], 1.9, 4.6);
    for (const a of [-0.9, -0.05, 0.85]) spill(EAST[0], a, 3.6);
    spill(EAST[3], 0.4, 2.6);
    for (const i of AFAR) spill(i, i.z < 0 ? 0.3 : 3.4, i.r * 0.2);
    // The river comes over the cliff in three.
    for (const [a, b, w] of [
      [-1, 6, 15],
      [-20, 4, 6],
      [24, 5, 7],
    ])
      falls.push({ x: a + 4, z: CLIFF.z + b, y: CLIFF.high - 6, way: 0, wide: w });
    pour(ground, LAND, falls);
  }

  // ---------------------------------------------------------------- what grows
  private near(x: number, z: number, room: number) {
    return this.plot.trails.some((t) => t.some((p) => Math.abs(p.x - x) < room && Math.hypot(p.x - x, p.y - z) < room));
  }
  /** Places for what people built, taken before anything grows. */
  private build() {
    const { ground, LAND, plot } = this,
      red = C('#c8361c'),
      gates: Growth[] = [],
      lights: Growth[] = [],
      along = (t: THREE.Vector2[], i: number) => {
        const a = t[Math.max(0, i - 1)],
          b = t[Math.min(t.length - 1, i + 1)];
        return Math.atan2(b.x - a.x, b.y - a.y);
      },
      gate = (x: number, z: number, turn: number, tall: number) => {
        gates.push({ x, z, turn, tall, tint: red, tone: 0.5 });
        for (const s of [1, -1])
          this.solids.put(x + Math.cos(turn) * 2.5 * tall * s, z - Math.sin(turn) * 2.5 * tall * s, 0.35 * tall);
      },
      /** Walk a trail and do something every so many metres. */
      pace = (t: THREE.Vector2[], every: number, go: (x: number, z: number, turn: number, n: number) => void) => {
        let run = 0,
          n = 0;
        for (let i = 1; i < t.length; i++) {
          run += t[i].distanceTo(t[i - 1]);
          if (run < every) continue;
          run -= every;
          go(t[i].x, t[i].y, along(t, i), n++);
        }
      };
    // A gate where each path sets out, and a tunnel of them beside the lake.
    for (const [k, g] of plot.gates.entries()) {
      const t = plot.trails[k],
        i = t.reduce((best, p, j) => (p.distanceTo(g) < t[best].distanceTo(g) ? j : best), 0);
      gate(t[i].x, t[i].y, along(t, i), 1.35);
    }
    pace(plot.trails[0], 2.3, (x, z, turn) => {
      if (x < -160 && x > -234 && z > -66) gate(x, z, turn, 0.86);
    });
    for (const t of plot.trails)
      pace(t, 17, (x, z, turn, n) => {
        const s = n % 2 ? 3.6 : -3.6,
          a = x + Math.cos(turn) * s,
          b = z - Math.sin(turn) * s;
        if (shore(a, b) < 2 || this.solids.inside(a, b, 1)) return;
        lights.push({ x: a, z: b, y: -0.05, turn, tall: 1.05 });
        this.solids.put(a, b, 0.4);
      });
    const stand = (
      full: THREE.BufferGeometry,
      light: THREE.BufferGeometry,
      list: Growth[],
      span: number,
      near: number,
      fixed = false,
      far?: number,
    ) =>
      this.stands.push(new Stand(ground, LAND, full, light, list, { span, near, far, fixed, defines: { MOSS: '.3' } }));
    stand(torii(), torii(), gates, 6, 60);
    stand(lantern(), lantern(), lights, 2, 60, false, 170);
    // The great gate stands in the sea.
    stand(
      torii(true),
      torii(true),
      [{ ...SEAGATE, y: WATER - 0.6, turn: 0, tall: 2.7, tint: red, tone: 0.5 }],
      6,
      90,
      true,
    );
    for (const s of [1, -1]) this.solids.put(SEAGATE.x + s * 6.9, SEAGATE.z, 1.6);
    const tall = PAGODAS.map((p) => ({ ...p, tall: 1, tint: red, tone: 0.5 })),
      house = HOUSES.map((p) => ({ ...p, tall: 1, tint: C('#8a3a22'), tone: 0.5 }));
    stand(pagoda(), pagoda(false), tall, 34, 130);
    stand(teahouse(), teahouse(false), house, 9, 110);
    for (const p of PAGODAS) this.solids.put(p.x, p.z, 7.4);
    for (const p of HOUSES) this.solids.put(p.x, p.z, 6.4);
  }
  private sow() {
    this.build();
    const { ground } = this,
      { high, level } = ground,
      R = dice(4711),
      plants: Partial<Record<Kind, Growth[]>> = {},
      aloft: Partial<Record<Kind, Growth[]>> = {},
      pick = (list: string[]) => C(list[Math.floor(R() * list.length)]),
      tree = (kind: Kind, x: number, z: number, tall: number, tint: THREE.Color, twig?: Twig): Growth => ({
        x,
        z,
        turn: R() * 6,
        tall,
        wide: tall * (kind === 'broad' ? 1.05 + R() * 0.45 : 0.95 + R() * 0.3),
        tone: R(),
        lean: (R() - 0.5) * 0.07,
        twig: twig ?? CARRIES[kind],
        bark: kind === 'birch' ? 1 : kind === 'pine' ? 0 : 2,
        tint,
      }),
      add = (to: typeof plants, kind: Kind, g: Growth) => (to[kind] ??= []).push(g),
      many = [170, 330, 620][level];
    for (let i = 0, tries = 0; i < many && tries < many * 30; tries++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 350,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        k = this.woods[Math.floor((z / MAP_SPAN + 0.5) * MAP) * MAP + Math.floor((x / MAP_SPAN + 0.5) * MAP)];
      if (k * 0.96 + 0.035 < R() || shore(x, z) < 4 || this.near(x, z, 4.5) || this.solids.inside(x, z, 3)) continue;
      if (z < CLIFF.z + 22 && Math.abs(x - 4) < 90) continue;
      // Needles in the north and on the way up, and broad leaves everywhere else.
      const cold = smooth(-z + (R() - 0.5) * 130, 90, 240) * smooth(-x, -120, 40),
        kind: Kind = R() < cold ? (R() < 0.75 ? 'spruce' : 'pine') : R() < 0.08 ? 'birch' : 'broad',
        // Cherries by the lake, and maples that have turned by the bay.
        flowers = kind === 'broad' && R() < smooth(x, 60, -40) * 0.55,
        turned = kind === 'broad' && !flowers && R() < smooth(x, 10, 90) * 0.6 + 0.08,
        tall = kind === 'spruce' ? 14 + R() * 15 : kind === 'pine' ? 20 + R() * 11 : 10 + R() * 9;
      add(
        plants,
        kind,
        tree(
          kind,
          x,
          z,
          flowers ? tall * 0.85 : tall,
          kind === 'spruce' ? C('#466a44') : kind === 'pine' ? C('#5a7a40') : pick(turned ? MAPLES : LEAVES),
          flowers ? Twig.Blossom : undefined,
        ),
      );
      this.solids.put(x, z, tall * 0.02);
      i++;
    }
    // Cherries in flower along the lake.
    for (let i = 0, tries = 0; i < (high ? 44 : 22) && tries < 1500; tries++) {
      const a = R() * 6.283,
        x = LAKE.x + Math.cos(a) * (LAKE.a + 18) * (0.9 + R() * 0.3),
        z = LAKE.z + Math.sin(a) * (LAKE.b + 18) * (0.9 + R() * 0.3),
        d = shore(x, z);
      if (d < 3.5 || d > 17 || this.near(x, z, 4) || this.solids.inside(x, z, 6)) continue;
      add(plants, 'broad', tree('broad', x, z, 7 + R() * 3, C('#c4708a'), Twig.Blossom));
      this.solids.put(x, z, 0.4);
      i++;
    }
    // And beside the paths, so that people walk under them.
    for (const t of this.plot.trails)
      for (let i = 4; i < t.length; i += 3) {
        const s = (R() < 0.5 ? -1 : 1) * (6 + R() * 4),
          dx = t[i].x - t[i - 1].x,
          dz = t[i].y - t[i - 1].y,
          long = Math.hypot(dx, dz) || 1,
          x = t[i].x + (dz / long) * s,
          z = t[i].y - (dx / long) * s;
        if (shore(x, z) < 4 || this.near(x, z, 4.5) || this.solids.inside(x, z, 5.5)) continue;
        const maple = x > 60 && R() < 0.6;
        add(
          plants,
          'broad',
          tree('broad', x, z, 7.5 + R() * 3, maple ? pick(MAPLES) : C('#c4708a'), maple ? undefined : Twig.Blossom),
        );
        this.solids.put(x, z, 0.4);
      }
    // Bushes at the edge of the woods.
    for (let i = 0; i < (high ? 420 : 170); i++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 300,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        k = this.thicket(x, z);
      if (k < 0.08 || k > 0.8 || shore(x, z) < 2.5 || this.near(x, z, 3)) continue;
      add(plants, 'bush', {
        ...tree('bush', x, z, 0.9 + R() * 1.2, pick(['#6f8f3c', '#587a36', '#86a048'])),
        wide: 1.7,
      });
    }
    // And what stands on the islands.
    const on = (i: Isle, kind: Kind, many: number, tall: number, tints: string[], twig?: Twig, within = 0.72) => {
      for (const p of strew(i, many, R, within))
        add(aloft, kind, {
          ...tree(kind, p.x, p.z, tall * (0.75 + R() * 0.5), pick(tints), twig),
          y: top(i, p.x, p.z) - 0.2,
        });
    };
    on(WEST[0], 'broad', high ? 13 : 7, 8.5, LEAVES, Twig.Oak);
    add(aloft, 'broad', {
      ...tree('broad', WEST[0].x, WEST[0].z, 20, C('#8fae4a')),
      wide: 27,
      y: top(WEST[0], WEST[0].x, WEST[0].z) - 0.3,
    });
    on(WEST[1], 'spruce', high ? 9 : 5, 8, ['#4d7448', '#41663f']);
    on(PARTS[0], 'spruce', high ? 6 : 3, 7, ['#4d7448', '#41663f']);
    on(PARTS[1], 'spruce', high ? 6 : 3, 6.5, ['#4d7448', '#41663f']);
    on(WEST[2], 'birch', high ? 7 : 4, 8, LEAVES, Twig.Birch, 0.5);
    on(WEST[4], 'broad', high ? 10 : 6, 9, ['#d0809a', '#c06a86', '#d896a6'], Twig.Blossom, 0.66);
    on(WEST[5], 'pine', high ? 7 : 4, 11, ['#5f8044']);
    on(EAST[0], 'pine', high ? 7 : 4, 10, ['#5f8044', '#6b8a48']);
    on(EAST[1], 'bush', 5, 1.4, LEAVES);
    for (const i of PARTS.slice(2, 5)) on(i, 'broad', 2, 4.4, LEAVES, Twig.Oak, 0.4);
    on(EAST[3], 'broad', high ? 8 : 4, 8, MAPLES, Twig.Oak);
    for (const i of PARTS.slice(5)) on(i, 'broad', 2, 5, LEAVES, Twig.Oak, 0.45);
    for (const i of AFAR.slice(0, 4)) on(i, 'spruce', high ? 26 : 12, i.r * 0.24, ['#466a44']);

    for (const [set, fixed] of [
      [plants, false],
      [aloft, true],
    ] as const)
      for (const kind of Object.keys(set) as Kind[])
        for (const seed of [1, 2]) {
          const list = set[kind]!.filter((_, i) => i % 2 === seed - 1);
          if (!list.length) continue;
          this.stands.push(
            new Stand(ground, this.LAND, plant(kind, true, seed), plant(kind, false, seed), list, {
              grows: true,
              fixed,
              span: kind === 'bush' ? 1.4 : 0.8,
              near: kind === 'bush' ? 22 : 40,
              far: kind === 'bush' ? 130 : undefined,
              shadow: kind !== 'bush',
              defines: { FULL: kind === 'spruce' || kind === 'pine' ? '.48' : '.30', PETAL: PINK },
            }),
          );
        }
    // Boulders the ice left behind.
    const stones: Growth[] = [];
    for (let i = 0; i < (high ? 150 : 70); i++) {
      const a = R() * 6.283,
        r = 20 + Math.sqrt(R()) * 280,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        d = shore(x, z);
      if (d < -1 || (d > 6 && R() < 0.6) || this.near(x, z, 3)) continue;
      const tall = 0.4 + R() ** 3 * 2.8;
      if (tall > 0.9) this.solids.put(x, z, tall * 0.85);
      stones.push({ x, z, y: -0.15, turn: R() * 6, tall, tone: R() });
    }
    this.stands.push(
      new Stand(ground, this.LAND, litterOf('stone', 2), litterOf('stone', 2, false), stones, {
        span: 1.2,
        near: 40,
        far: 190,
      }),
      new Stand(
        ground,
        this.LAND,
        footbridge(),
        footbridge(),
        BRIDGES.map((z) => ({ x: river(z), z, y: 0, turn: 0, tall: 1, tint: C('#c8361c') })),
        { span: SPAN, fixed: true },
      ),
    );
    for (const b of BRIDGES)
      for (const s of [1.9, -1.9]) for (let k = -SPAN; k <= SPAN; k += 0.8) this.solids.put(river(b) + k, b + s, 0.2);
  }

  // ---------------------------------------------------------------- getting about
  /** In front of an island, where no other island is in the way or right behind the visitor. */
  override stop(landmark: number): XZ {
    const s = this.plot.spots[landmark],
      // The arch is seen from where ships pass under it.
      way = landmark === WEST.length + 2 ? ARCH_WAY : Math.atan2(-s.x, -s.z) + 0.12,
      { stop, back } = this.ride!,
      at = (a: number, far: number) => ({ x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far });
    for (let turn = 0; turn < 3; turn += 0.1)
      for (const a of [way + turn, way - turn])
        if (
          [0.6, 0.8, 1, 1 + back / stop].every((k) => {
            const p = at(a, stop * k);
            return !this.bounds.inside(p.x, p.z, 5);
          })
        )
          return at(a, stop);
    return super.stop(landmark);
  }
  private bridge(x: number, z: number) {
    const b = BRIDGES.find((q) => Math.abs(q - z) < 1.9);
    if (b === undefined) return -1;
    const k = (x - river(b)) / SPAN;
    return Math.abs(k) < 1 ? DECK(k) : -1;
  }
  override stand(x: number, z: number) {
    return Math.max(this.bridge(x, z), this.height(x, z));
  }
  floor(x: number, z: number, y: number) {
    const b = this.bridge(x, z);
    return b >= 0 && y > b - 1.4 ? Math.max(b, this.height(x, z)) : this.height(x, z);
  }
  override wet = (x: number, z: number) => this.stand(x, z) < WATER - 0.15;
  override under(x: number, z: number) {
    return Math.max(WATER, this.height(x, z));
  }

  // ---------------------------------------------------------------- who lives here
  furnish(life: Life) {
    const R = this.R;
    life.motes(0, 420); // petals on the wind
    life.birds(16, -150, -90, 62, 66, 1.5, C('#f2efe8'));
    life.birds(14, 165, -92, 60, 46, 1.4, C('#f2efe8'));
    life.birds(10, 10, -190, 70, 74, 1.6, C('#f2efe8'));
    life.add(
      boat(true),
      Array.from({ length: life.n(9) }, (_, i) => ({
        // One line of ships goes under the arch.
        at: i < 3 ? [172, -140] : [240 + R() * 40, -330 + i * 60],
        to: i < 3 ? [226, -52] : [300 + R() * 90, 330 - i * 40],
        y: WATER,
        fixed: 1,
        speed: 2 + R(),
        phase: i / 3 + R() * 0.1,
        size: i < 3 ? 2.6 : 3.4,
        tint: C('#7a4a2c'),
        trim: C(['#efe6d2', '#c8402c', '#e8b04a'][i % 3]),
      })),
      2,
    );
    life.add(
      whale(),
      [0, 0.5].map((phase) => ({
        at: [286, -200 + phase * 300],
        to: [322, -150 + phase * 300],
        y: 9,
        way: 3,
        speed: 1,
        phase,
        size: 7,
        tint: C('#4b5f72'),
        trim: C('#c9d2d6'),
      })),
      3,
    );
  }
  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [],
      dry = (x: number, z: number) => shore(x, z) > 4 && !this.solids.inside(x, z, 1),
      by = (p: XZ, spread: number): XZ => {
        for (let i = 0; i < 60; i++) {
          const x = p.x + (R() - 0.5) * spread,
            z = p.z + (R() - 0.5) * spread;
          if (dry(x, z)) return { x, z };
        }
        return p;
      },
      /** The bank nearest to an island, on the side people arrive from. */
      bank = (s: XZ): XZ => {
        const out = { x: s.x, z: s.z };
        while (shore(out.x, out.z) < 5 && out.z < 90) out.z += 1;
        return out;
      };
    for (let i = 0; i < (ground.high ? 26 : 14); i++) {
      const t = this.plot.trails[i % 3],
        p = t[Math.floor((0.15 + R() * 0.8) * (t.length - 1))],
        home = by({ x: p.x, z: p.y }, 14),
        work = by(home, 46),
        rest = by(home, 24);
      people.push({ home, work: { ...work, see: by(work, 6) }, rest: { ...rest, see: home } });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['shigoto-porter', 'shigoto-commuter', 'shigoto-courier'],
      robes: ['#c9a227', '#b5452f', '#3f6480', '#7d8f5a', '#d4c9b4', '#8a5a78'],
      trims: ['#d9a24e', '#c8503c', '#e6d3b0', '#4f8fa0', '#efe9dc'],
      speakers: folk.map((f, i) => {
        const s = [...WEST, ...EAST][f.at ?? i];
        return { ...bank(s), face: 0 };
      }),
      people,
      herd: {
        model: 'taito-reindeer',
        hides: ['#8a6544', '#9c7650', '#74553a'],
        trim: '#d8c8ae',
        size: 2.1,
        roam: 24,
        at: [
          [-96, 18],
          [-88, 26],
          [-104, 30],
          [-92, 12],
          [-196, 8],
          [-204, 16],
          [92, 26],
          [84, 34],
          [98, 38],
          [76, 22],
          [62, -52],
          [-62, -60],
        ].map(([x, z]) => by({ x, z }, 8)),
      },
    });
    this.crowd.place();
    this.ride = new Flyer(this, ground, this.LAND, {
      model: origami(),
      tint: '#fff8ee',
      trim: '#d8402c',
      size: 4.6,
      seat: V(0, 0.115, -0.04),
      high: 10,
      least: 27,
      pace: 19,
      rush: 42,
      beat: 0.8,
      glide: 0.7,
      hover: 0.15, // paper on the wind, and a chart to read behind it
      back: 16.5,
      reach: 40,
      stop: 46,
    });
    ground.shadows?.cast((this.ride as Flyer).craft.mesh);
  }

  override bake(renderer: THREE.WebGLRenderer): (() => void)[] {
    return [...super.bake(renderer), () => this.stands.forEach((s) => s.settle((x, z) => this.height(x, z)))];
  }
  override update(dt: number, eye: THREE.Vector3) {
    super.update(dt, eye);
    const { camera } = this.ground,
      { frustum, matrix, turn } = this.view;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()),
    );
    const turned = Math.abs(turn.dot(camera.quaternion)) < 0.99995;
    if (turned) turn.copy(camera.quaternion);
    for (const s of this.stands) s.send(eye, frustum, turned);
    this.grass.visible = eye.y - this.height(eye.x, eye.z) < 16;
  }
  override dispose() {
    super.dispose();
    this.plan.dispose();
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    const step = size / 66,
      metre = (v: number) => (v - at(0)) / (at(1) - at(0));
    for (let a = 0; a < size; a += step)
      for (let b = 0; b < size; b += step) {
        const x = metre(a + step / 2),
          z = metre(b + step / 2);
        c.fillStyle =
          shore(x, z) < 0 ? (x > 70 ? '#2f8a9c' : '#3a7286') : this.thicket(x, z) > 0.5 ? '#39572f' : '#5f7d3c';
        c.fillRect(a, b, step + 0.5, step + 0.5);
      }
  }
}

const MAP = 512; // points each way in the picture of paths and woods
/** Cherry flowers, from deep pink to nearly white. */
const PINK = 'mix(vec3(.80, .27, .40), vec3(.92, .60, .68), fract(vR.w * 7.))';
const MAPLES = ['#c4401f', '#b52f22', '#d2642a', '#c98a34'];
const LEAVES = ['#7d9c42', '#6b8f3a', '#93a94a', '#5f8438'];
/** Where the twelve columns stand, as steps on a six-sided grid, and how much higher or lower each one is. */
const COLUMNS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
  [2, -1],
  [2, 0],
  [1, 1],
  [-2, 1],
  [-2, 2],
];
const COLUMN_TOPS = [4, 2.4, 1, 0, 2.6, 3.4, 1.8, 0.4, -1, -0.6, -1.6, -2.6];
/** The height of a bridge's boards, from -1 at one bank to 1 at the other. */
const DECK = (k: number) => 0.6 + 2.2 * (1 - k * k);

/** A red bridge, bent like a bow. */
function footbridge() {
  const c = new Carver(),
    n = 46,
    at = (k: number, side: number, up = 0) => V(k * SPAN, DECK(k) + up, side);
  for (let i = 0; i < n; i++) {
    const k = ((i + 0.5) / n) * 2 - 1;
    c.beam(at(k, -1.75, -0.08), at(k, 1.75, -0.08), 0.62, 0.12, BOARD, (i * 0.618) % 1);
  }
  for (const s of [1.72, -1.72])
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 - 1,
        b = ((i + 1) / 12) * 2 - 1;
      c.beam(at(a, s, -0.3), at(b, s, -0.3), 0.26, 0.4, PAINT, 0.3);
      c.beam(at(a, s, 1), at(b, s, 1), 0.14, 0.14, PAINT, 0.6);
      c.beam(at(a, s, -0.3), at(a, s, 1.12), 0.16, 0.16, PAINT, 0.45);
    }
  for (const k of [-0.55, 0, 0.55])
    for (const s of [1.4, -1.4]) c.beam(V(k * SPAN, -5, s), at(k, s, -0.3), 0.36, 0.36, PAINT, 0.2);
  return c.done();
}
