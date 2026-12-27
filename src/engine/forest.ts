// Taito, the world of skills: one forest you can walk right around, with a season in each corner. Every giant tree is a
// skill, and light runs along the roots from one to the next. Four seasons means four kinds of tree, light and weather.
import * as THREE from 'three';
import type { Folk } from '../types';
import type { Ground } from './ground';
import type { Life } from './life';
import { cabin, campfire, CARRIES, deck, type Kind, lamppost, litterOf, plant, windows } from './carve';
import { Crowd, type Resident } from './crowd';
import { litter, Twig, twigs } from './leaves';
import { curve, type Layout, Realm, smooth, type XZ } from './realm';
import { C } from './models';
import { type Growth, Stand } from './timber';
import { undergrowth } from './undergrowth';

const RIM = 292;
/** Height of the levelled ground around each landmark. */
export const LEVEL = 3;
const SPAN = 700; // metres covered by the map of shadows and trails
const LAKE = { x: 14, z: -92, r: 30 };
const GIANT = 92; // height of a skill tree
const DECK = 9.6; // height of the platform around it
const GATE = 66; // how far each country begins from the middle

// Summer, autumn, winter, spring, going round clockwise from the north-west.
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
/** The fire in each country, a little off the trail. */
const HEARTHS: XZ[] = CORNERS.map(([cx, cz]) => {
  const x = cx * GATE * Math.SQRT1_2,
    z = cz * GATE * Math.SQRT1_2;
  return { x: x * 1.22 + z * 0.12, z: z * 1.22 - x * 0.12 };
});
/** How much of each season there is at a point. The shaders have the same sum in seasonsAt(). */
export function seasons(x: number, z: number): [number, number, number, number] {
  const e = smooth(x, -30, 30),
    s = smooth(z, -30, 30);
  return [(1 - e) * (1 - s), e * (1 - s), e * s, (1 - e) * s];
}

/** Work out where everything goes, given how many landmarks each country has. */
export function layout(countries: number[]): Layout {
  const out: Layout = { spots: [], views: [], gates: [], hearts: [], trails: [] };
  countries.forEach((n, c) => {
    const [cx, cz] = CORNERS[c],
      out1 = new THREE.Vector2(cx, cz).normalize(),
      side = new THREE.Vector2(-out1.y, out1.x),
      heart = out1.clone().multiplyScalar(n > 2 ? 162 : 142),
      gate = out1.clone().multiplyScalar(GATE);
    out.hearts.push(heart);
    out.gates.push(gate);
    const trail = [out1.clone().multiplyScalar(14), out1.clone().multiplyScalar(40), gate];
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2,
        p = heart
          .clone()
          .addScaledVector(side, k * 29)
          .addScaledVector(out1, (i % 2 ? 19 : -19) - Math.abs(k) * 7);
      out.spots.push({ x: p.x, z: p.y, top: LEVEL + DECK + 5 });
      // The trail passes in front of each tree, on the side nearest the middle of the world.
      trail.push(p.clone().addScaledVector(out1, -11).addScaledVector(side, -3));
    }
    out.trails.push(curve(trail));
  });
  const last = out.trails.map((t) => t[t.length - 1]);
  for (let i = 0; i < 4; i++) {
    const a = last[i],
      b = out.gates[(i + 1) % 4],
      m = a.clone().add(b).multiplyScalar(0.5).multiplyScalar(1.08);
    out.trails.push(curve([a, m, b]));
  }
  const at = out.hearts[0];
  out.views.push({ eye: new THREE.Vector3(at.x + 26, 17, at.y + 62), aim: new THREE.Vector3(at.x + 6, 15, at.y - 20) });
  for (const s of out.spots)
    out.views.push({
      eye: new THREE.Vector3(s.x + 9, LEVEL + 6, s.z + 34),
      aim: new THREE.Vector3(s.x, LEVEL + 12, s.z),
    });
  return out;
}

/** The part of the forest that every shader here can use. */
export const FOREST = /* glsl */ `
#if BIOME == 1
uniform vec4 uSeason; // summer, autumn, winter and spring, where the camera is
vec3 blend(vec4 s, vec3 a, vec3 b, vec3 c, vec3 d){ return a * s.x + b * s.y + c * s.z + d * s.w; }
vec3 yearly(vec3 a, vec3 b, vec3 c, vec3 d){ return blend(uSeason, a, b, c, d); }
vec3 sunlight(){ return yearly(vec3(7.2, 5.5, 3.1), vec3(6.0, 4.1, 2.35), vec3(4.5, 3.8, 3.5), vec3(6.8, 5.8, 4.1)); }
vec4 seasonsAt(vec2 p){
  if (min(abs(p.x), abs(p.y)) > 44.) return vec4(p.x < 0. ? 1. : 0., p.x > 0. ? 1. : 0., p.x > 0. ? 1. : 0., p.x < 0. ? 1. : 0.) * (p.y < 0. ? vec4(1., 1., 0., 0.) : vec4(0., 0., 1., 1.)); // well inside one season
  float w = (vnoise(vec3(p * .024, 3.)) - .5) * 44., v = (vnoise(vec3(p * .024, 8.)) - .5) * 44., e = smoothstep(-22., 22., p.x + w), s = smoothstep(-22., 22., p.y + v);
  return vec4((1. - e) * (1. - s), e * (1. - s), e * s, (1. - e) * s);
}
float woodland(vec2 p){
  float r = length(p), h = vnoise(vec3(p * .0125, 1.)) * 17. + vnoise(vec3(p * .037, 4.)) * 5. - 5.; h += smoothstep(210., 420., r) * vnoise(vec3(p * .009, 9.)) * 46.;
  h = mix(2.4, h, smoothstep(26., 62., r)); // the village green
  ${HEARTHS.map(({ x, z }) => `h = mix(2.4, h, smoothstep(7., 24., distance(p, vec2(${x.toFixed(1)}, ${z.toFixed(1)}))));`).join(' ')}
  return mix(-4.5, max(h, 1.), smoothstep(${(LAKE.r * 0.55).toFixed(1)}, ${(LAKE.r * 1.35).toFixed(1)}, length((p - vec2(${LAKE.x}., ${LAKE.z}.)) * vec2(.72, 1.1)) + (vnoise(vec3(p * .05, 6.)) - .5) * 14.));
}
// Seen from above: the shade of the forest, trails, the distance along a trail, and the glow of lamps and fires.
uniform sampler2D uInk;
vec4 ink(vec2 p){ vec2 q = p / ${SPAN}. + .5; return any(greaterThan(abs(q - .5), vec2(.498))) ? vec4(0.) : textureLod(uInk, q, 0.); }
#endif
`;

// The forest's shade, its trails and its lamps are drawn once, from above, into a picture.
const STAMP = {
  vertexShader: /* glsl */ `attribute vec4 aV; varying vec4 vV; void main(){ vV = aV; gl_Position = vec4(position.x / ${SPAN / 2}., position.z / ${SPAN / 2}., 0., 1.); }`,
  fragmentShader: /* glsl */ `
varying vec4 vV;
void main(){
  if (vV.w < 1.5) gl_FragColor = vec4(0., max(1. - abs(vV.x), 0.) * mix(1., .6, vV.z), vV.y * (1. - vV.z), 0.); // a trail, or a path between trails
  else { float d = length(vV.xy); gl_FragColor = vec4(0., 0., 0., max(1. - d, 0.) * max(1. - d, 0.) * vV.z); } // a glow
}`,
};
const SEASON_LEAVES = [
  ['#64803a', '#4f7030', '#76893c'],
  ['#d68a22', '#c65a1c', '#a5341b', '#dba632', '#c9761f'],
  ['#34503f', '#2c4640', '#3e5846'],
  ['#9dbb4c', '#b3c964', '#86ad48'],
];

export class Forest extends Realm {
  readonly words = {
    found: 'trees',
    touch: 'Drag on the left to walk, and on the right to look around. Push further to run.',
    keys: 'Walk with W, A, S and D or the arrows, and hold Shift to run. Drag to look around, or click where you want to go.',
  };
  private plants: Record<Kind, Growth[]> = {
    pine: [],
    birch: [],
    spruce: [],
    giant: [],
    bush: [],
    fern: [],
    sapling: [],
    broad: [],
  };
  private ink: THREE.WebGLRenderTarget;
  private inkScene = new THREE.Scene();
  private stands: Stand[] = [];
  private homes: { x: number; z: number; country: number }[] = [];
  private lamps: XZ[] = [];
  /** Where light pools on the ground: how wide, and how bright. */
  private pools: [x: number, z: number, wide: number, bright: number][] = [];
  private view = { frustum: new THREE.Frustum(), matrix: new THREE.Matrix4(), turn: new THREE.Quaternion() };

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, LEVEL);
    const size = ground.high ? 2048 : 1024;
    this.ink = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
    Object.assign(ground.uniforms, {
      uSeason: { value: new THREE.Vector4(1, 0, 0, 0) },
      uInk: { value: this.ink.texture },
      uTwigs: { value: twigs() },
      uLitter: { value: litter() },
      uPx: { value: 400 },
    });
    this.settleHomes();
    this.hangLamps();
    this.sow();
    this.scatter();
    this.build();
    undergrowth(ground, LAND, this.R);
    this.stamp();
  }

  override wet = (x: number, z: number) => this.height(x, z) < -0.75;

  private nearTrail(x: number, z: number, room: number) {
    return this.plot.trails.some((t) => t.some((p) => Math.abs(p.x - x) < room && Math.hypot(p.x - x, p.y - z) < room));
  }
  private clearing(x: number, z: number, room: number) {
    return (
      Math.hypot(x, z) > 30 + room &&
      Math.hypot((x - LAKE.x) * 0.72, (z - LAKE.z) * 1.1) > LAKE.r * 1.3 + room &&
      !this.homes.some((h) => Math.hypot(h.x - x, h.z - z) < 6 + room) &&
      !this.plot.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 15 + room) &&
      !HEARTHS.some((s) => Math.hypot(s.x - x, s.z - z) < 8 + room) &&
      !this.nearTrail(x, z, 3.4 + room)
    );
  }

  private settleHomes() {
    const R = this.R;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + 0.35,
        r = 24 + R() * 6;
      if (!this.nearTrail(Math.cos(a) * r, Math.sin(a) * r, 6))
        this.homes.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, country: -1 });
    }
    this.plot.hearts.forEach((h, c) => {
      for (let i = 0, n = 0; i < 60 && n < 5; i++) {
        const x = h.x + (R() - 0.5) * 110,
          z = h.y + (R() - 0.5) * 110;
        if (!this.clearing(x, z, 4)) continue;
        this.homes.push({ x, z, country: c });
        n++;
      }
    });
    for (const f of [{ x: 0, z: 0 }, ...HEARTHS]) this.solids.put(f.x, f.z, 1.6);
    for (const h of this.homes) this.solids.put(h.x, h.z, 5);
    for (const s of this.plot.spots) this.solids.put(s.x, s.z, 7);
  }

  /** Lanterns on posts, first on one side of each trail and then on the other. */
  private hangLamps() {
    this.plot.trails.slice(0, this.plot.gates.length).forEach((t) => {
      for (let i = 5, n = 0; i + 1 < t.length; i += 8, n++) {
        const d = t[i + 1]
            .clone()
            .sub(t[i - 1])
            .normalize(),
          side = n % 2 ? 1 : -1,
          x = t[i].x - d.y * 4.6 * side,
          z = t[i].y + d.x * 4.6 * side;
        if (this.solids.inside(x, z, 3) || this.plot.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 14)) continue;
        this.lamps.push({ x, z });
        this.solids.put(x, z, 0.3);
        this.posts.push({ x, z, y: 0, turn: Math.atan2(-d.x * side, -d.y * side) + Math.PI, tall: 1 });
        this.pools.push([x + d.y * 0.7 * side, z - d.x * 0.7 * side, 8, 0.75]);
      }
    });
  }
  private posts: Growth[] = [];

  private sow() {
    const { R, plants } = this,
      many = this.ground.high ? 1150 : 520,
      pick = (list: string[]) => C(list[Math.floor(R() * list.length)]),
      season = (x: number, z: number, loose = 34) => {
        const y = seasons(x + (R() - 0.5) * loose, z + (R() - 0.5) * loose);
        return y.indexOf(Math.max(...y));
      };
    this.plot.spots.forEach((s) => {
      const k = season(s.x, s.z, 0);
      plants.giant.push({
        x: s.x,
        z: s.z,
        turn: R() * 6,
        tall: GIANT * (0.93 + R() * 0.14),
        tone: R(),
        snow: k === 2 ? 1 : 0,
        twig: Twig.Oak,
        bark: 3,
        tint: C(['#5d7d36', '#d48a26', '#4a6a58', '#a3bf52'][k]),
      });
    });
    for (let i = 0, tries = 0; i < many && tries < many * 8; tries++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 345,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (!this.clearing(x, z, 0) || this.solids.inside(x, z, 2)) continue;
      const k = season(x, z),
        kind: Kind = [
          R() < 0.62 ? 'pine' : R() < 0.35 ? 'spruce' : 'birch',
          R() < 0.14 ? 'pine' : 'birch',
          R() < 0.9 ? 'spruce' : 'birch',
          R() < 0.1 ? 'pine' : 'birch',
        ][k] as Kind,
        tall =
          (kind === 'spruce' ? 13 + R() ** 2 * 28 : kind === 'pine' ? 30 + R() * 22 : 17 + R() * 16) *
          (r > 250 ? 1.12 : 1),
        flowers = k === 3 && kind === 'birch' && R() < 0.3;
      plants[kind].push({
        x,
        z,
        turn: R() * 6,
        tall: flowers ? tall * 0.62 : tall,
        wide: tall * (0.85 + R() * 0.35),
        tone: R(),
        lean: (R() - 0.5) * 0.07,
        snow: k === 2 ? 1 : 0,
        twig: flowers
          ? Twig.Blossom
          : kind === 'birch'
            ? k === 1 && R() < 0.5
              ? Twig.Aspen
              : R() < 0.5
                ? Twig.Birch
                : Twig.BirchToo
            : CARRIES[kind],
        bark: kind === 'pine' ? 0 : kind === 'birch' ? (k === 1 && R() < 0.3 ? 2 : 1) : 2,
        tint: kind === 'pine' ? C('#52693a') : kind === 'spruce' && k !== 2 ? C('#39513a') : pick(SEASON_LEAVES[k]),
      });
      this.solids.put(x, z, tall * (kind === 'pine' ? 0.021 : 0.017));
      i++;
    }
    // Young trees, berry bushes and ferns fill the space between.
    for (let i = 0; i < many * 1.9; i++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 300,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (!this.clearing(x, z, 0.3) || this.solids.inside(x, z, 0.7)) continue;
      const k = season(x, z),
        what = R(),
        kind: Kind =
          k === 2 ? 'spruce' : what < 0.13 ? (R() < 0.5 ? 'spruce' : 'sapling') : what < 0.52 ? 'bush' : 'fern';
      if (k === 2 && what > 0.3) continue;
      // Ferns come in groups.
      for (
        let j = 0, n = kind === 'fern' ? 2 + Math.floor(R() * 4) : kind === 'bush' ? 1 + Math.floor(R() * 3) : 1;
        j < n;
        j++
      ) {
        const u = x + (j ? (R() - 0.5) * 5 : 0),
          v = z + (j ? (R() - 0.5) * 5 : 0);
        if (j && !this.clearing(u, v, 0)) continue;
        plants[kind].push({
          x: u,
          z: v,
          y: 0,
          turn: R() * 6,
          tall:
            kind === 'spruce'
              ? 2.4 + R() * 6
              : kind === 'sapling'
                ? 3 + R() * 5
                : kind === 'bush'
                  ? 0.8 + R() * 0.9
                  : 1.1 + R() * 0.9,
          tone: R(),
          snow: k === 2 ? 1 : 0,
          twig: CARRIES[kind],
          bark: kind === 'sapling' ? 1 : 2,
          tint:
            kind === 'fern'
              ? C(['#5f8436', '#a8702a', '#5f8436', '#86b045'][k])
              : kind === 'spruce'
                ? C('#3a553e')
                : kind === 'bush'
                  ? pick(
                      [['#48693a', '#5d7a38'], ['#8f2f22', '#b5531f', '#5f6a30'], ['#4a6a58'], ['#7fa544', '#97b84e']][
                        k
                      ],
                    )
                  : pick(SEASON_LEAVES[k]),
        });
      }
    }
    for (const kind of Object.keys(plants) as Kind[]) {
      // Two of each kind, so that neighbours differ.
      const low = kind === 'fern' || kind === 'bush';
      for (const seed of [1, 2]) {
        const list = plants[kind].filter((_, i) => i % 2 === seed - 1);
        if (!list.length) continue;
        this.raise(plant(kind, true, seed), plant(kind, false, seed), list, {
          grows: true,
          span: low ? 1.2 : 0.62,
          near: { pine: 78, birch: 72, spruce: 72, giant: 190, bush: 30, fern: 34, sapling: 45, broad: 72 }[kind],
          far: low ? (this.ground.high ? 120 : 62) : undefined,
          shadow: !low || this.ground.high,
          defines: kind === 'giant' ? { GIANTS: 1 } : {},
        });
      }
    }
  }
  private raise(
    ...[full, light, list, making]: ConstructorParameters<typeof Stand> extends [unknown, unknown, ...infer T]
      ? T
      : never
  ) {
    if (list.length) this.stands.push(new Stand(this.ground, this.LAND, full, light, list, making));
  }

  /** Stones, stumps and trees that have come down. */
  private scatter() {
    const R = this.R,
      place = (n: number, room: number, make: (x: number, z: number, k: number) => Growth) => {
        const out: Growth[] = [];
        for (let i = 0; i < n; i++) {
          const a = R() * 6.283,
            r = 34 + Math.sqrt(R()) * 250,
            x = Math.cos(a) * r,
            z = Math.sin(a) * r;
          if (this.clearing(x, z, room) && !this.solids.inside(x, z, room)) {
            const y = seasons(x, z);
            out.push(make(x, z, y.indexOf(Math.max(...y))));
          }
        }
        return out;
      },
      many = this.ground.high ? 1 : 0.5,
      stones = place(260 * many, 1, (x, z, k) => {
        const tall = 0.5 + R() ** 3 * 3.6;
        if (tall > 1) this.solids.put(x, z, tall * 0.85);
        return { x, z, turn: R() * 6, tall, snow: k === 2 ? 1 : 0, tone: R() };
      });
    for (const seed of [1, 2, 3])
      this.raise(
        litterOf('stone', seed),
        litterOf('stone', seed, false),
        stones.filter((_, i) => i % 3 === seed - 1),
        {
          span: 1.2,
          near: 55,
        },
      );
    this.raise(
      litterOf('fallen', 1),
      litterOf('fallen', 1, false),
      place(40 * many, 5, (x, z, k) => {
        const turn = R() * 6,
          tall = 0.75 + R() * 0.6;
        for (const s of [-1, -0.5, 0, 0.5, 1])
          this.solids.put(x + Math.sin(turn) * s * 6.6 * tall, z + Math.cos(turn) * s * 6.6 * tall, 0.7);
        return { x, z, turn, tall, snow: k === 2 ? 1 : 0, bark: 2 };
      }),
      { span: 9, near: 60 },
    );
    this.raise(
      litterOf('stump', 1),
      litterOf('stump', 1, false),
      place(60 * many, 1, (x, z, k) => {
        this.solids.put(x, z, 0.9);
        return { x, z, turn: R() * 6, tall: 0.7 + R() * 0.6, snow: k === 2 ? 1 : 0, bark: 2 };
      }),
      { span: 1.5, near: 50 },
    );
  }

  /** What people have built: cabins, a platform round every giant, lamps, benches and fires. */
  private build() {
    const { R, plot } = this,
      winter = (x: number, z: number) => (seasons(x, z)[2] > 0.5 ? 1 : 0),
      reds = ['#7c2c20', '#8a3524', '#6e2a22', '#8c6a34', '#4c5f58'],
      homes = this.homes.map((h): Growth => {
        const turn = Math.atan2(-h.x, -h.z);
        this.pools.push([h.x + Math.sin(turn) * 6, h.z + Math.cos(turn) * 6, 9, 0.8]);
        return {
          x: h.x,
          z: h.z,
          turn,
          tall: 1,
          tone: R(),
          snow: winter(h.x, h.z),
          bark: 4,
          tint: C(reds[Math.floor(R() * reds.length)]),
        };
      });
    for (const seed of [1, 2]) {
      const shape = cabin(seed);
      this.raise(
        shape,
        shape,
        homes.filter((_, i) => i % 2 === seed - 1),
        { span: 9 },
      );
    }
    const platform = deck(DECK, 4.1, 11.6),
      turnTo = (s: XZ) => Math.atan2(-s.x, -s.z) - 1.2; // the stair comes up on the far side
    this.raise(
      platform,
      platform,
      plot.spots.map((s) => {
        this.pools.push([s.x, s.z, 17, 0.34]);
        return { x: s.x, z: s.z, y: LEVEL, turn: turnTo(s), tall: 1, bark: 4, snow: winter(s.x, s.z) };
      }),
      { span: 17, fixed: true },
    );
    for (const seed of [1, 2]) {
      const panes = windows(GIANT, seed);
      this.raise(
        panes,
        panes,
        plot.spots
          .filter((_, i) => i % 2 === seed - 1)
          .map((s) => ({ x: s.x, z: s.z, y: LEVEL, turn: R() * 6, tall: 1, tone: R(), snow: winter(s.x, s.z) })),
        {
          span: 50,
          fixed: true,
          shadow: false,
        },
      );
    }
    const post = lamppost();
    this.raise(
      post,
      post,
      this.posts.map((p) => ({ ...p, bark: 4, snow: winter(p.x, p.z), tone: R() })),
      { span: 3.5, far: 260 },
    );
    const benches: Growth[] = [];
    [{ x: 0, z: 0, n: 7, r: 7.8 }, ...HEARTHS.map((h) => ({ ...h, n: 4, r: 5.7 }))].forEach(({ x, z, n, r }) => {
      this.pools.push([x, z, n > 4 ? 19 : 14, 1.5]);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + 0.5;
        benches.push({
          x: x + Math.sin(a) * r,
          z: z + Math.cos(a) * r,
          turn: a,
          tall: 0.9,
          bark: 4,
          tone: R(),
          snow: winter(x, z),
        });
      }
    });
    const bench = litterOf('bench', 1),
      fire = campfire();
    this.raise(bench, bench, benches, { span: 3, far: 200 });
    this.raise(
      fire,
      fire,
      [{ x: 0, z: 0, turn: 0, tall: 1.35, bark: 2 }, ...HEARTHS.map((h, i) => ({ ...h, turn: i, tall: 1, bark: 2 }))],
      { span: 3, far: 200 },
    );
  }

  /** Lay out the trails and the pools of light, ready to be drawn from above. */
  private stamp() {
    const p: number[] = [],
      v: number[] = [],
      quad = (a: number[][], b: number[][]) => {
        for (const i of [0, 1, 2, 0, 2, 3]) {
          p.push(a[i][0], 0, a[i][1]);
          v.push(...b[i]);
        }
      };
    for (const [x, z, r, bright] of this.pools)
      quad(
        [
          [x - r, z - r],
          [x + r, z - r],
          [x + r, z + r],
          [x - r, z + r],
        ],
        [
          [-1, -1, bright, 2],
          [1, -1, bright, 2],
          [1, 1, bright, 2],
          [-1, 1, bright, 2],
        ],
      );
    this.plot.trails.forEach((t, n) => {
      const dim = n < this.plot.gates.length ? 0 : 1;
      let run = 0;
      for (let i = 0; i + 1 < t.length; i++) {
        // Each piece meets the next along the same edge, so the trail has no gaps at the bends.
        const edge = (k: number) => {
            const a = t[Math.max(0, k - 1)],
              b = t[Math.min(t.length - 1, k + 1)],
              d = b.clone().sub(a).normalize();
            return new THREE.Vector2(-d.y, d.x).multiplyScalar(3.2);
          },
          e = edge(i),
          f = edge(i + 1),
          a = t[i],
          b = t[i + 1],
          next = run + a.distanceTo(b);
        quad(
          [
            [a.x - e.x, a.y - e.y],
            [a.x + e.x, a.y + e.y],
            [b.x + f.x, b.y + f.y],
            [b.x - f.x, b.y - f.y],
          ],
          [
            [-1, run, dim, 1],
            [1, run, dim, 1],
            [1, next, dim, 1],
            [-1, next, dim, 1],
          ],
        );
        run = next;
      }
    });
    const g = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
        .setAttribute('aV', new THREE.Float32BufferAttribute(v, 4)),
      m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          ...STAMP,
          side: THREE.DoubleSide,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          blending: THREE.CustomBlending,
          blendEquation: THREE.MaxEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
        }),
      );
    m.frustumCulled = false;
    this.inkScene.add(m, ...this.stands.map((s) => s.inked(SPAN / 2)));
  }

  /** Draw the shade, the trails and the lamps as well. This comes first, because the ground asks for it. */
  override bake(renderer: THREE.WebGLRenderer): (() => void)[] {
    return [
      () => {
        const clear = renderer.getClearAlpha(),
          was = renderer.getClearColor(new THREE.Color());
        renderer.setClearColor(0, 0);
        renderer.setRenderTarget(this.ink);
        renderer.clear();
        renderer.render(this.inkScene, this.ground.camera);
        renderer.setRenderTarget(null);
        renderer.setClearColor(was, clear);
        this.forget();
      },
      ...super.bake(renderer),
    ];
  }
  /** The parts of the picture are no longer needed once it is drawn. */
  private forget() {
    for (const o of this.inkScene.children as THREE.Mesh[]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    this.inkScene.clear();
  }

  /** Fires, and the glow round every lamp. */
  furnish(life: Life) {
    life.fire(0, 0, 2.6, 6);
    for (const { x, z } of HEARTHS) life.fire(x, z, 2.5, 4.4);
    for (const { x, z, turn } of this.posts)
      life.light(x + Math.cos(turn) * 0.72, 2.4, z - Math.sin(turn) * 0.72, 1.5, C('#ffab4a'), 0);
  }

  /** People and reindeer. */
  settle(folk: Folk[]) {
    const { ground, R } = this,
      { spots, hearts } = this.plot,
      hearths = HEARTHS,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 110 : 44); i++) {
      const home = this.homes[Math.floor(R() * this.homes.length)],
        country = home.country < 0 ? Math.floor(R() * 4) : home.country,
        away = (s: { x: number; z: number }) => Math.hypot(s.x - hearts[country].x, s.z - hearts[country].y),
        s = [...spots].sort((a, b) => away(a) - away(b))[Math.floor(R() * 5)],
        a = R() * 6.283,
        door = Math.atan2(-home.x, -home.z) + (R() - 0.5) * 1.6,
        up = i % 5 === 0,
        far = up ? 9.4 : 10.4,
        centre = home.country < 0 ? { x: 0, z: 0 } : hearths[country],
        r = home.country < 0 ? 5.9 : 3.6 + R();
      people.push({
        home: { x: home.x + Math.sin(door) * 6, z: home.z + Math.cos(door) * 6 },
        work: { x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far, see: s },
        rest: { x: centre.x + Math.sin(a) * r, z: centre.z + Math.cos(a) * r, see: centre },
        // Some stay up on a platform.
        up: up ? LEVEL + DECK + 0.05 : undefined,
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['taito-gatherer', 'taito-forester', 'taito-lampkeeper'],
      // Dyed with what grows here: moss, bark, berries, birch leaves and woad.
      robes: ['#4d5b34', '#6b4a2e', '#7a2f2c', '#3d5560', '#8a6a34', '#5a5148'],
      trims: ['#d8cbb0', '#b8843c', '#8a4a30', '#a39a8c', '#c2b08e'],
      speakers: folk.map((f, i) => {
        // They wait near their tree, on the trail side.
        const s = spots[f.at ?? 0],
          a = Math.atan2(-s.x, -s.z) + (i % 2 ? 0.62 : -0.62);
        return { x: s.x + Math.sin(a) * 13.5, z: s.z + Math.cos(a) * 13.5, face: a };
      }),
      people,
      herd: {
        model: 'taito-reindeer',
        hides: ['#6f5a48', '#8a745e', '#54443a', '#a39079'],
        trim: '#cfc3ae',
        size: 1.35,
        at: Array.from({ length: ground.high ? 26 : 12 }, (_, i) => {
          const h = hearts[[2, 1, 2, 0, 3][i % 5]];
          return { x: h.x + (R() - 0.5) * 120, z: h.y + (R() - 0.5) * 120 };
        }),
      },
    });
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    const half = size / 2;
    ['#2c4a22', '#6e3a18', '#8296ae', '#5f7c30'].forEach((tone, i) => {
      c.fillStyle = tone; // summer, autumn, winter and spring
      c.fillRect(i === 1 || i === 2 ? half : 0, i > 1 ? half : 0, half, half);
    });
    c.fillStyle = '#17303a';
    c.beginPath();
    c.ellipse(at(LAKE.x), at(LAKE.z), 9, 6, 0, 0, 7);
    c.fill();
  }

  override update(dt: number, eye: THREE.Vector3) {
    const u = this.ground.uniforms.uSeason.value as THREE.Vector4,
      { camera } = this.ground,
      { frustum, matrix, turn } = this.view;
    u.set(...seasons(eye.x, eye.z));
    super.update(dt, eye);
    camera.updateMatrixWorld();
    const turned = turn.angleTo(camera.quaternion) > 0.01 || turn.lengthSq() === 0;
    if (turned) turn.copy(camera.quaternion);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const s of this.stands) s.send(camera.position, frustum, turned);
  }

  override dispose() {
    super.dispose();
    this.ink.dispose();
    this.forget();
  }
}
