// Shigoto, the world of work: a night city on both sides of a river. The capital stands on one side, the harbour town on
// the other, and the trains run through both. Visitors glide between the towers on a paper crane, or walk the streets.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import { type Block, raise, Wall } from './facade';
import { Act, type Cloth, Figures } from './figure';
import { type Face, Fitter, type House } from './fittings';
import { Flyer } from './flyer';
import type { Ground } from './ground';
import { arch, carrier, express, hover, Kit, origami } from './kit';
import type { Being, Life } from './life';
import { AVENUES, ROAD } from './looks/shigoto';
import { boat, C, V } from './models';
import { Glow, Mirror, type Pool, rain, type Solid, steam } from './night';
import { rug } from './rug';
import { curve, type Layout, Realm, smooth, type XZ } from './realm';

const RIM = 330;
const BLOCK = 12; // blocks sit between streets that are this far apart
const HOUR = 3; // the seed that the river's shader uses
/** Both towns, and how far each one is from the middle. */
const TOWNS = [
  { x: -158, tall: 66, wide: 8.4 },
  { x: 126, tall: 40, wide: 6.4 },
];
/** The two railways: across the city at z, on a deck this high. */
const RAILS = [
  { z: -30, y: 11 },
  { z: -114, y: 33 },
];
const BRIDGES = [-90, -6, 66, 150];
const SPAN = 16;

/** The middle of the river. The shaders have the same sum. */
const river = (z: number) => 8 + Math.sin(z * 0.021 + HOUR) * 16 + Math.sin(z * 0.009) * 22;
export const RIVER = `float river(float z){ return 8. + sin(z * .021 + uSeed) * 16. + sin(z * .009) * 22.; }`;

export function streets(countries: number[]): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    spots = countries.flatMap((n, c) =>
      Array.from({ length: n }, (_, i) => {
        const side = i - (n - 1) / 2;
        return {
          x: TOWNS[c].x + 14 + side * 27,
          z: -66 - (i % 2) * 30 - Math.abs(side) * 4,
          top: TOWNS[c].tall - (i % 3) * 3,
        };
      }),
    );
  return {
    spots,
    gates: [v2(-138, 44), v2(138, 32)],
    hearts: TOWNS.map((t) => v2(t.x + 14, -78)),
    // The main street of each town, and the way over the bridge between them.
    trails: [
      curve([v2(-138, 66), v2(-138, -54), v2(-138, -174)]),
      curve([v2(138, 54), v2(138, -54), v2(138, -174)]),
      curve([v2(-138, -6), v2(-60, -6), v2(river(-6), -6), v2(90, -6), v2(138, -6)]),
    ],
    views: [
      { eye: v3(TOWNS[0].x + 2, 40, 48), aim: v3(TOWNS[0].x + 2, 27, -92) },
      ...spots.map((s, i) => ({
        eye: v3(s.x + (i % 2 ? 15 : -15), s.top * 0.62, s.z + 44),
        aim: v3(s.x, s.top * 0.74, s.z),
      })),
    ],
  };
}

/** Half the space between the houses on the two sides of a street, and of an avenue. */
const WIDE = { street: 2.8, avenue: 4.2 };
/** How far light, signs and people reach. Beyond this there are only houses. */
const LIVED = 352;
/** Towers so tall that their tops are lost in the cloud: x, z, width, depth and height. Most stand past the rim. */
const GIANTS: [x: number, z: number, w: number, d: number, h: number][] = [
  [-262, -216, 32, 30, 250],
  [-168, -262, 38, 30, 300],
  [-70, -246, 28, 32, 220],
  [84, -268, 30, 34, 240],
  [196, -238, 34, 28, 270],
  [276, -150, 30, 30, 210],
];

/** Coats for a rainy night, and what goes with them. */
const COATS = ['#c9a227', '#b5452f', '#2f4a63', '#5d6f5a', '#8a8f94', '#3a3f52', '#a8763e', '#d4c9b4'],
  TRIMS = ['#d9a24e', '#c8503c', '#e6d3b0', '#4f8fa0', '#efe9dc'],
  /** The light on the edges of each landmark. */
  EDGES = [
    ['#ffb04a', '#ff5a3a', '#ffcf7a', '#ff7ab0', '#ff8a3c', '#ffd9a0'],
    ['#5fd4ff', '#6af0c8', '#ffb86a', '#8fb4ff'],
  ];

interface Stroller {
  from: XZ;
  way: XZ;
  far: number;
  speed: number;
  phase: number;
  size: number;
  turn: number;
  troupe: number;
  copy: number;
}
const isAvenue = (v: number, list: number[]) => list.some((a) => Math.abs(a - v) < 1);
/** The street next to a point, and how far from its middle people walk. */
const lane = (v: number, list: number[]) => {
  const mid = Math.round((v - 6) / BLOCK) * BLOCK + 6,
    wide = isAvenue(mid, list);
  return { mid, off: wide ? 3.35 : 2.12, kerb: wide ? ROAD.avenue + 0.3 : ROAD.street + 0.25 };
};
/** The part of a block that houses may stand on, along one axis. */
const plotOf = (c: number, list: number[]) => [
  c - BLOCK / 2 + (isAvenue(c - BLOCK / 2, list) ? WIDE.avenue : WIDE.street),
  c + BLOCK / 2 - (isAvenue(c + BLOCK / 2, list) ? WIDE.avenue : WIDE.street),
];

export class City extends Realm {
  readonly words = {
    found: 'towers',
    touch: 'Drag on the left to steer the paper crane, and on the right to look around. Push further to fly faster.',
    keys: 'Steer the paper crane with W, A, S and D or the arrows, and hold Shift to fly faster. Drag to look around. E lands, so you can walk the streets.',
    on: 'Fly the paper crane',
    off: 'Land and walk',
    no: 'There is no street below. Try a little further on.',
  };
  private blocks = new Map<number, Block[]>();
  /** The landmarks and the giants, which the crane goes round and not over. */
  private round = new Set<Block>();
  private spares: XZ[] = []; // street corners near the towers
  private pools: Pool[] = [];
  private inside: Solid[] = [];
  private kit = new Kit();
  private fit: Fitter;
  private glow: Glow;
  private lit = false;
  private mirror?: Mirror;
  private strollers: Stroller[] = [];
  private walkers: Figures[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const [floor] = ground.scene.children as THREE.Mesh[];
    // The streets are flat, so the floor needs far fewer points than hills do.
    const wide = ground.high ? 72 : 48;
    floor.geometry.dispose();
    floor.geometry = rug(wide, 8);
    (floor.material as THREE.ShaderMaterial).defines.RUG = wide.toFixed(1);
    this.glow = new Glow(ground);
    this.fit = new Fitter(this.kit, this.pools, this.R);
    const houses = [...this.homes(), ...this.landmarks(), ...this.giants()];
    raise(ground, LAND, houses);
    const air = [rain(ground, LAND, ground.high ? 1000 : 320), steam(ground, LAND, this.drains())];
    if (ground.level > 1) {
      (floor.material as THREE.ShaderMaterial).defines.MIRROR = 1;
      this.mirror = new Mirror(ground, () => [floor, ...air, ...this.kit.small]);
    }
    ground.traffic(ground.high ? 260 : 120);
  }
  /** Every ordinary house. */
  private homes() {
    const { R, ground } = this,
      { spots, gates, hearts } = this.plot,
      out: House[] = [],
      reach = RIM + (ground.high ? 150 : 90),
      n = Math.ceil(reach / BLOCK);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const x = i * BLOCK,
          z = j * BLOCK,
          near = Math.min(...spots.map((s) => Math.hypot(x - s.x, z - s.z)));
        if (Math.hypot(x, z) > reach || Math.abs(x - river(z)) < 19 || near < 11) continue;
        if (GIANTS.some((g) => Math.abs(g[0] - x) < g[2] / 2 + 6 && Math.abs(g[1] - z) < g[3] / 2 + 6)) continue;
        const small = smooth(x, 20, 70), // the harbour town is built lower
          pull = Math.exp(-near / 46),
          far = Math.min(1, near / 340),
          // Low roofs in front of the towers, so that they can be seen on arrival.
          clear =
            gates.some((g) => Math.hypot(g.x - x, g.y - z) < 26) ||
            (z > -64 && z < 50 && hearts.some((q) => Math.abs(q.x - x) < 78 - (z + 64) * 0.4)),
          [x0, x1] = plotOf(x, AVENUES.x),
          [z0, z1] = plotOf(z, AVENUES.z),
          alongX = R() < 0.5,
          // One house, or two side by side with a gap that only a cat gets through.
          cut = R() < 0.5 ? 0 : 0.38 + R() * 0.24;
        for (let k = 0; k < (cut ? 2 : 1); k++) {
          let h =
            7 -
            3 * small +
            R() ** 2.4 * (34 - 18 * small) +
            pull * (26 - 14 * small) * R() +
            (R() > 0.965 ? 24 : 0) * (1 - 0.6 * small) +
            far * R() * 16;
          if (clear) h = Math.min(h, 7.7 + R() * 6);
          if (Math.abs(z - RAILS[1].z) < 8) h = Math.min(h, 27); // the upper railway passes over roofs
          const back = () => (R() < 0.35 ? R() * 0.5 : 0),
            a = [x0 + back(), x1 - back(), z0 + back(), z1 - back()];
          if (cut) {
            const o = alongX ? 0 : 2,
              mid = a[o] + (a[o + 1] - a[o]) * cut;
            if (k) a[o] = mid + 0.12;
            else a[o + 1] = mid - 0.12;
          }
          const w = a[1] - a[0],
            d = a[3] - a[2],
            cx = (a[0] + a[1]) / 2,
            cz = (a[2] + a[3]) / 2,
            // Old wooden houses are low. Homes have balconies, and the tallest are glass.
            r = R(),
            wall =
              h < 8.6
                ? r < 0.62
                  ? Wall.Timber
                  : Wall.Concrete
                : h > 30
                  ? r < 0.6
                    ? Wall.Glass
                    : Wall.Flats
                  : r < 0.18
                    ? Wall.Glass
                    : r < 0.6
                      ? Wall.Concrete
                      : Wall.Flats,
            faces: Face[] = [
              { x: a[1], z: cz, nx: 1, nz: 0, wide: d },
              { x: a[0], z: cz, nx: -1, nz: 0, wide: d },
              { x: cx, z: a[3], nx: 0, nz: 1, wide: w },
              { x: cx, z: a[2], nx: 0, nz: -1, wide: w },
            ];
          if (cut) faces.splice((alongX ? 0 : 2) + k, 1);
          const house: House = {
            x: cx,
            z: cz,
            w,
            d,
            from: 0,
            h,
            wall,
            seed: R(),
            glow: this.fit.neon(small > 0.5),
            faces,
            harbour: small > 0.5,
          };
          house.glow = house.glow.clone().lerp(C('#ffd2a4'), 0.62);
          out.push(house);
          this.build(house);
          if (Math.hypot(x, z) < LIVED) this.fit.house(house, Math.hypot(x, z) < 320);
        }
      }
    return out;
  }
  /** The towers that stand for each piece of work. They step inward as they climb. */
  private landmarks() {
    const { kit, fit, R } = this,
      out: Block[] = [],
      { spots } = this.plot,
      count = spots.filter((s) => s.x < 0).length;
    spots.forEach((s, i) => {
      const c = s.x < 0 ? 0 : 1,
        nth = c ? i - count : i,
        w = TOWNS[c].wide,
        glow = C(EDGES[c][nth % EDGES[c].length]).lerp(this.ground.colours[c], 0.25),
        dark = C('#2b2422'),
        gold = C('#b98a4a'),
        tiers = [
          [1, 0, 0.52],
          [0.76, 0.52, 0.8],
          [0.5, 0.8, 1],
        ];
      tiers.forEach(([k, a, b], t) => {
        const wide = w * k,
          top = s.top * b,
          tall = wide * 0.42;
        out.push({ x: s.x, z: s.z, w: wide, d: wide, from: s.top * a, h: top, wall: Wall.Tower, seed: R(), glow });
        kit.put(
          'eave',
          { x: s.x, y: top - tall * 0.36, z: s.z, size: [wide, tall, wide], tint: C('#3a4a4c'), trim: glow },
          R(),
        );
        for (const m of t ? [0.5] : [0.36, 0.68])
          kit.put(
            'ledge',
            { x: s.x, y: s.top * (a + (b - a) * m), z: s.z, size: [wide, 0.34, wide], tint: dark, trim: gold },
            R(),
          );
        if (t < 2)
          kit.put(
            'railing',
            { x: s.x, y: top, z: s.z, size: [wide * 1.02, 1.05, wide * 1.02], tint: dark, trim: gold },
            R(),
          );
      });
      kit.put('crown', { x: s.x, y: s.top, z: s.z, size: w * 0.5, tint: C('#3a4a4c'), trim: glow }, R());
      // Its name, down one side where people arrive from.
      const tall = w * 1.05,
        side = i % 2 ? 1 : -1;
      kit.put(
        'blade',
        {
          x: s.x + side * (w / 2 + (tall / 4) * 0.87),
          y: s.top * 0.3 + 2,
          z: s.z + w * 0.36,
          turn: side > 0 ? 0 : Math.PI,
          size: [tall / 4, tall, 0.34],
          tint: glow,
          trim: glow,
          words: (c ? 12 : 6) + (nth % (c ? 4 : 6)),
        },
        0.02,
      );
      // Gardens on its ledges and round its foot.
      for (const [k, y, size] of [
        [0.44, 0.52, 3.2],
        [0.315, 0.8, 3],
      ])
        for (const [a, b] of [
          [-1, 1],
          [1, 1],
          [1, -1],
        ])
          fit.cherry(s.x + a * w * k, s.top * y, s.z + b * w * k, size + R() * 0.9, C('#c98a80'));
      for (const [a, b] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ]) {
        const x = s.x + a * 7.4,
          z = s.z + b * 7.4;
        if (this.tower(x, z, 0.4)) continue;
        fit.cherry(x, 0, z, 5 + R() * 1.6);
        this.solids.put(x, z, 0.3);
      }
      this.pools.push({ x: s.x, z: s.z, r: 21, color: glow, power: 1.5 });
      for (const side of [1, -1]) fit.lamp(s.x + side * (w / 2 + 1), s.z + w / 2 + 1.4, 0, 0.8, 2.2);
      const body: Block = { x: s.x, z: s.z, w, d: w, from: 0, h: s.top, wall: Wall.Tower, seed: 0, glow };
      this.build(body);
      this.round.add(body);
      this.bounds.put(s.x, s.z, w * 0.62, 5); // the crane flies round these, and over everything else
      this.spares.push({ x: s.x + (i % 2 ? 1 : -1) * 2.6, z: s.z + w / 2 + 3.6 });
    });
    return out;
  }
  private giants() {
    const R = this.R,
      list = [...GIANTS];
    for (let i = 0; i < (this.ground.high ? 26 : 16); i++) {
      const a = (i / (this.ground.high ? 26 : 16)) * 6.283 + R() * 0.16,
        far = 372 + R() * 74;
      if (Math.abs(Math.sin(a) * far - river(Math.cos(a) * far)) > 46)
        list.push([Math.sin(a) * far, Math.cos(a) * far, 24 + R() * 18, 24 + R() * 16, 150 + R() * 150]);
    }
    return list.flatMap(([x, z, w, d, h]): Block[] => {
      const glow = this.fit.neon(x > 0).clone(),
        seed = R(),
        wall = R() < 0.6 ? Wall.Glass : Wall.Flats,
        body: Block = { x, z, w, d, from: 0, h, wall, seed, glow };
      this.build(body);
      this.round.add(body);
      this.bounds.put(x, z, Math.hypot(w, d) / 2 + 1, 6);
      // A shaft that runs up one side and stands above the roof.
      return [
        body,
        {
          x: x + w * 0.32,
          z: z + d / 2 + 1.2,
          w: w * 0.2,
          d: 2.6,
          from: 0,
          h: h + 12,
          wall: Wall.Glass,
          seed: R(),
          glow,
        },
      ];
    });
  }
  /** Where steam comes up: beside the manhole covers. */
  private drains() {
    return Array.from({ length: this.ground.high ? 46 : 18 }, (): [number, number, number] => {
      const q = this.kerb();
      return q.along
        ? [lane(q.x, AVENUES.x).mid, q.z, 0.7 + this.R() * 0.7]
        : [q.x, lane(q.z, AVENUES.z).mid, 0.7 + this.R() * 0.7];
    }).filter(([x, z]) => !this.wet(x, z) && this.height(x, z) > -0.1);
  }

  private key = (x: number, z: number) => Math.round(x / BLOCK) * 512 + Math.round(z / BLOCK);
  private build(t: Block) {
    const w = t.w / 2,
      d = t.d / 2,
      steps = (a: number, b: number) =>
        Array.from({ length: Math.ceil((b - a) / BLOCK) + 1 }, (_, i) => Math.min(b, a + i * BLOCK));
    for (const a of steps(t.x - w, t.x + w))
      for (const b of steps(t.z - d, t.z + d)) {
        const k = this.key(a, b);
        if (!this.blocks.has(k)) this.blocks.set(k, []);
        const list = this.blocks.get(k)!;
        if (!list.includes(t)) list.push(t);
      }
    this.inside.push({ x: t.x, z: t.z, w: t.w, d: t.d });
  }
  /** The building at a point, with some room round it. */
  private tower(x: number, z: number, room: number): Block | undefined {
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1])
        for (const t of this.blocks.get(this.key(x + a * room, z + b * room)) ?? [])
          if (Math.abs(x - t.x) < t.w / 2 + room && Math.abs(z - t.z) < t.d / 2 + room) return t;
    return undefined;
  }
  private bridge(x: number, z: number) {
    const b = BRIDGES.find((q) => Math.abs(q - z) < 2.6);
    if (b === undefined) return -1;
    const k = (x - river(b)) / SPAN;
    return Math.abs(k) < 1 ? 3 * (1 - k * k) : -1;
  }
  override height(x: number, z: number) {
    return smooth(Math.abs(x - river(z)), 9, 13) * 1.6 - 1.6;
  }
  override stand(x: number, z: number) {
    return Math.max(this.bridge(x, z), this.height(x, z));
  }
  floor(x: number, z: number, y: number) {
    const b = this.bridge(x, z);
    return b >= 0 && y > b - 1.4 ? Math.max(b, this.height(x, z)) : this.height(x, z);
  }
  override wet = (x: number, z: number) => !!this.tower(x, z, 0.5) || this.stand(x, z) < -0.4;
  walled(x: number, y: number, z: number) {
    const t = this.tower(x, z, 0.3);
    return !!t && y < t.h + 0.4;
  }
  override under(x: number, z: number) {
    const t = this.tower(x, z, 1.5),
      rail = RAILS.find((r) => Math.abs(r.z - z) < 5);
    return Math.max(0, t && !this.round.has(t) ? t.h : 0, rail ? rail.y + 4 : 0);
  }

  /** A point on the pavement of a street, inside the world. */
  private kerb(): XZ & { along: boolean } {
    const R = this.R,
      side = R() < 0.5 ? 1 : -1;
    // Nearly half of them are on the two avenues.
    if (R() < 0.42) return { x: AVENUES.x[R() < 0.62 ? 0 : 1] + side * 3.35, z: -86 + R() * 150, along: true };
    const t = TOWNS[R() < 0.62 ? 0 : 1],
      a = R() * 6.283,
      far = Math.sqrt(R()) * 125,
      x = t.x + 14 + Math.cos(a) * far,
      z = -50 + Math.sin(a) * far,
      along = R() < 0.5,
      l = along ? lane(x, AVENUES.x) : lane(z, AVENUES.z),
      off = l.mid + side * l.off;
    return along ? { x: off, z, along } : { x, z: off, along };
  }
  /** Can someone walk all the way from one point to another? */
  private open(a: XZ, b: XZ) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2.5);
    for (let i = 0; i <= n; i++) if (this.wet(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  }

  furnish(life: Life) {
    this.streets(life);
    this.stroll();
    this.cords(life);
    this.wires(life);
    this.rails(life);
    this.crossings(life);
    this.traffic(life);
    life.add(
      boat(true),
      Array.from({ length: life.n(26) }, (_, i) => ({
        at: [(i % 2 ? 3 : -3) + this.R() * 2, i % 2 ? 330 : -330],
        to: [0, i % 2 ? -330 : 330],
        fixed: -1,
        speed: 2.4 + this.R(),
        size: 2.6,
        tint: C('#4a3020'),
        trim: C('#8a5a3a'),
        lamp: { o: [0, 1.56, 1.9], size: 3 },
      })),
      2,
    );
    life.birds(12, TOWNS[0].x + 14, -95, 40, 62, 1.5, C('#e8e2da'));
    life.birds(12, TOWNS[1].x + 14, -95, 40, 34, 1.5, C('#e8e2da'));
    life.motes(0, 420);
    this.kit.finish(this.ground, this.LAND);
  }
  /** Lamps, trees and poles along the streets and the river. */
  private streets(life: Life) {
    const { fit, kit, R } = this,
      n = Math.floor(LIVED / BLOCK),
      free = (x: number, z: number) =>
        !this.tower(x, z, 0.25) &&
        this.height(x, z) > -0.05 &&
        !BRIDGES.some((b) => Math.abs(b - z) < 3.6 && Math.abs(x - river(b)) < SPAN + 1),
      place = (x: number, z: number, turn: number, wide: boolean, i: number) => {
        if (!free(x, z)) return;
        if (wide && i % 2) fit.cherry(x, 0, z, 5 + R() * 1.4);
        else fit.lamp(x, z, turn, wide ? 1.1 : 0.88, wide ? 1.2 : 2);
        this.solids.put(x, z, wide && i % 2 ? 0.25 : 0.14);
      };
    for (let i = -n; i < n; i++)
      for (let j = -n; j <= n; j++) {
        const street = i * BLOCK + 6,
          along = j * BLOCK,
          far = Math.hypot(street, along);
        if (far > LIVED) continue;
        // A street that runs along z, and one that runs along x.
        const a = lane(street, AVENUES.x),
          b = lane(street, AVENUES.z),
          wideA = isAvenue(street, AVENUES.x),
          wideB = isAvenue(street, AVENUES.z);
        for (const side of wideA ? [1, -1] : [(i + j) % 2 ? 1 : -1]) {
          if (wideA)
            for (const d of [-2.6, 2.6])
              place(
                street + side * a.kerb,
                along + d,
                (-side * Math.PI) / 2,
                true,
                (d > 0 ? 1 : 0) + (side > 0 ? 1 : 0),
              );
          else if (R() < 0.8) place(street + side * a.kerb, along + (R() - 0.5) * 3, (-side * Math.PI) / 2, false, 0);
        }
        for (const side of wideB ? [1, -1] : [(i + j) % 2 ? -1 : 1]) {
          if (wideB)
            for (const d of [-2.6, 2.6])
              place(
                along + d,
                street + side * b.kerb,
                side > 0 ? Math.PI : 0,
                true,
                (d > 0 ? 1 : 0) + (side > 0 ? 1 : 0),
              );
          else if (R() < 0.6 && !RAILS.some((r) => r.z === street))
            place(along + (R() - 0.5) * 3, street + side * b.kerb, side > 0 ? Math.PI : 0, false, 0);
        }
      }
    // Poles and wires along a few of the narrow streets.
    for (const [x, from, to] of [
      [-162, -60, 72],
      [-126, -60, 72],
      [-186, -140, 40],
      [-90, -140, 40],
      [114, -60, 60],
      [162, -60, 60],
    ]) {
      let last: number | undefined;
      for (let z = from; z <= to; z += BLOCK) {
        const px = x + 1.95;
        if (!free(px, z + 3.2) || this.tower(px, z + 3.2, 0.3)) {
          last = undefined;
          continue;
        }
        kit.put('pole', { x: px, y: 0, z: z + 3.2, turn: 0, size: 1, tint: C('#6b6660'), trim: C('#8b8d8a') }, R());
        this.solids.put(px, z + 3.2, 0.2);
        if (last !== undefined)
          for (const [dx, y] of [
            [-0.85, 8.65],
            [-0.45, 8.65],
            [0.45, 8.65],
            [0.85, 8.65],
            [0.2, 7.2],
          ])
            life.cord(V(px + dx, y, last + 3.2), V(px + dx, y, z + 3.2), 0.5 + R() * 0.3, 0, () => {});
        last = z;
      }
    }
    // Both banks of the river, in flower.
    for (let z = -330; z <= 330; z += 8)
      for (const side of [1, -1]) {
        const x = river(z) + side * 14.6;
        if (!free(x, z) || RAILS.some((r) => Math.abs(r.z - z) < 4)) continue;
        if (Math.round(z / 8) % 3) fit.cherry(x, 0, z, 5.4 + R() * 1.8);
        else fit.lamp(x, z, (-side * Math.PI) / 2, 1, 3);
        this.solids.put(x, z, 0.3);
      }
    // A gate at the head of each avenue.
    for (const x of AVENUES.x) {
      kit.put('gate', { x, y: 0, z: -11.6, size: 0.82, tint: C('#c23a22'), trim: C('#ffb45e') }, 0.4);
      for (const s of [-1, 1]) this.solids.put(x + s * 3.95, -11.6, 0.5);
      this.pools.push({ x, z: -11.6, r: 8, color: C('#ff9a60'), power: 0.8 });
    }
  }
  /** People out in the rain. They are only moved, and drawn, near the camera. */
  private stroll() {
    const { ground, R } = this,
      { models } = ground.look!,
      cloth: Cloth[][] = models.map(() => []),
      many = ground.high ? 330 : ground.level ? 170 : 110;
    for (let i = 0; i < many * 3 && this.strollers.length < many; i++) {
      const q = this.kerb(),
        far = (22 + R() * 44) * (R() < 0.5 ? 1 : -1),
        off = (R() - 0.5) * 0.7,
        from = q.along ? { x: q.x + off, z: q.z } : { x: q.x, z: q.z + off },
        to = q.along ? { x: from.x, z: from.z + far } : { x: from.x + far, z: from.z };
      if (!this.open(from, to)) continue;
      const troupe = i % models.length,
        d = Math.abs(far);
      this.strollers.push({
        from,
        way: { x: (to.x - from.x) / d, z: (to.z - from.z) / d },
        far: d,
        speed: 1.9 + R() * 0.9,
        phase: R() * d * 2,
        size: 2.15 + R() * 0.45,
        turn: 0,
        troupe,
        copy:
          cloth[troupe].push({
            tint: C(COATS[Math.floor(R() * COATS.length)]),
            trim: C(TRIMS[Math.floor(R() * TRIMS.length)]),
          }) - 1,
      });
    }
    this.walkers = models.map((m, i) => new Figures(ground, this.LAND, m, cloth[i], { near: 10 }));
  }
  /** Festival cords of lanterns, from tower to tower and across the avenues. */
  private cords(life: Life) {
    const S = this.plot.spots,
      { fit, R } = this,
      hangs = (a: THREE.Vector3, b: THREE.Vector3, sag: number, many: number, size: number, glow: number) =>
        life.cord(a, b, sag, many, (p, k) => {
          const c = k % 4 ? undefined : C('#ffc070');
          fit.lantern(p.x, p.y, p.z, size, c);
          life.light(p.x, p.y - size * 0.5, p.z, glow, c ?? C('#ff5a3c'));
        });
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i],
        b = S[i + 1];
      if (a.x < 0 !== b.x < 0) continue;
      for (const [h, sag] of a.x > 0
        ? [[0.66, 3]]
        : [
            [0.62, 4],
            [0.42, 5],
          ])
        hangs(V(a.x + 3, a.top * h, a.z + 2), V(b.x - 3, b.top * h, b.z + 2), sag, 15, 1.5, 1.9);
    }
    for (const x of AVENUES.x)
      for (let z = -52; z < 62; z += BLOCK) {
        if (Math.abs(z + 6) < 9 || Math.abs(z + 30) < 7) continue;
        const l = this.tower(x - 4.7, z, 0.3),
          r = this.tower(x + 4.7, z, 0.3);
        if (!l || !r || l.h < 6.5 || r.h < 6.5) continue;
        hangs(V(x - 4.2, 6.2, z), V(x + 4.2, 6.2, z + R() * 2 - 1), 0.75, 5, 0.95, 1.1);
        this.pools.push({ x, z, r: 6.5, color: C('#ff7a4a'), power: 0.55 });
      }
  }
  /** In the harbour town, ants carry light along the wires. Every ant has one piece. */
  private wires(life: Life) {
    const S = this.plot.spots.filter((s) => s.x > 0),
      { R } = this,
      ants: Being[] = [],
      ant = (size: number, warm: boolean) => {
        const c = C(warm ? '#ffd08a' : '#9fe6ff');
        return {
          size,
          tint: C('#7a3a20'),
          trim: c,
          lamp: { o: [0, 0.68 * size, -0.02 * size] as [number, number, number], size: size * 0.95, c },
        };
      };
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i],
        b = S[i + 1];
      for (const [y, dir] of [
        [0.8, 1],
        [0.52, -1],
      ]) {
        const p: [number, number] = [a.x + 2.4, a.z + 3],
          q: [number, number] = [b.x - 2.4, b.z + 3];
        life.cord(V(p[0], a.top * y, p[1]), V(q[0], b.top * y, q[1]), 0, 0, () => {});
        for (let k = 0; k < 9; k++)
          ants.push({
            at: dir > 0 ? p : q,
            to: dir > 0 ? q : p,
            y: (dir > 0 ? a : b).top * y,
            y2: (dir > 0 ? b : a).top * y,
            fixed: 1,
            phase: k / 9 + i * 0.03,
            speed: 2.1,
            ...ant(2, k % 3 === 0),
          });
      }
    }
    // Others follow each other along the kerbs.
    for (let i = 0; i < life.n(66); i++) {
      const x = lane(90 + Math.floor(R() * 9) * BLOCK, AVENUES.x);
      ants.push({
        at: [x.mid + x.kerb - 0.75, 22],
        to: [x.mid + x.kerb - 0.75, -130],
        phase: R(),
        speed: 2.6,
        ...ant(1.5, R() < 0.4),
      });
    }
    life.add(carrier(), ants);
  }
  private rails(life: Life) {
    const trains: Being[] = [],
      { kit, R } = this,
      half = RIM + 130;
    RAILS.forEach(({ z, y }, k) => {
      const dir = k ? -1 : 1;
      for (let i = 0; i < 4; i++)
        trains.push({
          at: [-half * dir, z],
          to: [half * dir, z],
          y,
          fixed: 1,
          speed: 34 + k * 5,
          phase: k * 0.37 + i / 4,
          size: 1.12,
          tint: C(k ? '#b9c4cc' : '#cfc9bd'),
          trim: C(k ? '#2f6f9e' : '#c8402c'),
        });
      for (let x = -half; x <= half; x += BLOCK) {
        kit.put('deck', { x, y, z, tint: C('#4c4a48'), trim: C(k ? '#6fd0ff' : '#ffb35c') }, R());
        if ((Math.round((x + half) / BLOCK) + k) % 2 || Math.abs(x - river(z)) < 13) continue;
        const px = Math.round(x / BLOCK) * BLOCK;
        if (this.tower(px, z, 0.6)) continue;
        kit.put('pier', { x: px, y: 0, z, size: [1, y - 1.5, 1], tint: C('#56524e'), trim: C('#6b6257') }, R());
        this.solids.put(px, z, 0.8);
      }
    });
    life.add(express(), trains);
  }
  /** Curved bridges with lamps along them. */
  private crossings(life: Life) {
    life.add(
      arch(SPAN, 3),
      BRIDGES.map((z) => ({
        at: [river(z), z],
        y: 0,
        fixed: 1,
        size: 1,
        turn: 0,
        tint: C('#b8382a'),
        trim: C('#c9963e'),
      })),
    );
    for (const z of BRIDGES) {
      const x = river(z);
      for (const s of [2.5, -2.5]) {
        for (let k = -13.6; k < 14; k += 0.8) this.solids.put(x + k, z + s, 0.2);
        for (let i = 0; i <= 8; i += 2) {
          const k = (i / 4 - 1) * 0.94,
            y = 3 * (1 - k * k) + 2.7;
          this.fit.lantern(x + k * SPAN, y, z + s, 0.8, C('#ffb060'));
          life.hang(V(x + k * SPAN, y, z + s), 0.1);
          life.light(x + k * SPAN, y - 0.4, z + s, 1.3);
          this.pools.push({ x: x + k * SPAN, z: z + s * 1.4, r: 6, color: C('#ff9a4a'), power: 0.7 });
        }
      }
    }
  }
  /** Cars that keep to the lanes above the streets. */
  private traffic(life: Life) {
    const { R } = this,
      cars: Being[] = [];
    for (let i = 0; i < life.n(96); i++) {
      const v = Math.round((R() - 0.5) * 46) * BLOCK + 6,
        along = R() < 0.5,
        side = R() < 0.5 ? 1 : -1,
        crosses = (x: number, z: number, room: number) => (along ? Math.abs(v - x) < room : Math.abs(v - z) < room);
      if (
        this.plot.spots.some((s) => crosses(s.x, s.z, 7)) ||
        GIANTS.some((g) => crosses(g[0], g[1], g[2] / 2 + 3)) ||
        (!along && RAILS.some((r) => r.z === v))
      )
        continue;
      const y = 15 + Math.floor(R() * 5) * 7 + (side > 0 ? 2.4 : 0),
        end = 340 * side;
      cars.push({
        at: along ? [v + side, -end] : [-end, v + side],
        to: along ? [v + side, end] : [end, v + side],
        y,
        fixed: 1,
        speed: 13 + R() * 9,
        phase: R(),
        size: 1.05,
        tint: C(['#8a2f2a', '#c9c4ba', '#2f4a5c', '#c98a2c', '#3a3d42'][Math.floor(R() * 5)]),
        trim: C('#dfe8f2'),
      });
    }
    life.add(hover(false), cars);
    life.add(
      hover(true),
      cars.map((c) => ({ ...c, trim: C('#ff2a14') })),
    );
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    // They live, work and rest along one street, so that nothing stands between.
    for (let tries = 0; people.length < (ground.high ? 56 : 30) && tries < 900; tries++) {
      const q = this.kerb(),
        go = (d: number) => (q.along ? { x: q.x, z: q.z + d } : { x: q.x + d, z: q.z }),
        a = (10 + R() * 22) * (R() < 0.5 ? 1 : -1),
        b = a * (0.3 + R() * 0.4),
        // toward the houses on their side of the street
        wall = (p: XZ) =>
          q.along ? { x: Math.round(p.x / BLOCK) * BLOCK, z: p.z } : { x: p.x, z: Math.round(p.z / BLOCK) * BLOCK };
      if (!this.open(q, go(a))) continue;
      people.push({
        home: q,
        work: { ...go(a), see: wall(go(a)) },
        rest: { ...go(b), see: go(b + 1) },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ground.look!.models,
      robes: COATS,
      trims: TRIMS,
      speakers: folk.map((f, i) => ({ ...this.spares[f.at ?? i], face: 0 })),
      people,
    });
    this.crowd.place();
    const ride = new Flyer(this, ground, this.LAND, {
        model: origami(),
        tint: '#fff4e4',
        trim: '#d8402c',
        shine: 1.1,
        size: 4.6,
        seat: V(0, 0.115, -0.04),
        high: 10,
        least: 27,
        pace: 19,
        rush: 42,
        beat: 0.8,
        glide: 0.7,
        back: 16.5,
        reach: 40,
        stop: 46,
      }),
      { mesh } = ride.craft;
    (mesh.material as THREE.ShaderMaterial).defines.WASHI = 1;
    ground.shadows?.cast(mesh);
    this.ride = ride;
  }

  override update(dt: number, eye: THREE.Vector3) {
    super.update(dt, eye);
    const now = this.ground.uniforms.uTime.value as number;
    for (const s of this.strollers) {
      const lap = (s.phase + now * s.speed) % (s.far * 2),
        back = lap > s.far,
        d = back ? s.far * 2 - lap : lap,
        x = s.from.x + s.way.x * d,
        z = s.from.z + s.way.z * d,
        seen = Math.hypot(x - eye.x, eye.y, z - eye.z) < 66,
        want = Math.atan2(s.way.x, s.way.z) + (back ? Math.PI : 0);
      s.turn += Math.atan2(Math.sin(want - s.turn), Math.cos(want - s.turn)) * Math.min(1, dt * 5);
      this.walkers[s.troupe].set(s.copy, x, 0, z, s.turn, Act.Idle, seen ? s.size : 0);
    }
    for (const w of this.walkers) w.send();
    this.kit.update(this.ground.camera, this.ground.detail);
  }
  prepare(renderer: THREE.WebGLRenderer) {
    if (!this.lit) {
      this.lit = true;
      this.glow.draw(renderer, this.pools, this.inside);
    }
    this.mirror?.draw(renderer);
  }
  override dispose() {
    this.glow.dispose();
    this.mirror?.dispose();
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#1c1a20';
    c.fillRect(0, 0, size, size);
    c.strokeStyle = '#3a332e';
    c.lineWidth = Math.max(1, (at(4) - at(0)) * 0.7);
    c.beginPath();
    for (let v = -Math.ceil(RIM / BLOCK) * BLOCK + 6; v < RIM; v += BLOCK * 2) {
      c.moveTo(at(v), 0);
      c.lineTo(at(v), size);
      c.moveTo(0, at(v));
      c.lineTo(size, at(v));
    }
    c.stroke();
    c.strokeStyle = '#3f6f86';
    c.lineWidth = at(24) - at(0);
    c.beginPath();
    for (let z = -RIM; z <= RIM; z += 10) c.lineTo(at(river(z)), at(z));
    c.stroke();
    c.strokeStyle = '#d8b48a';
    c.lineWidth = Math.max(1, at(3) - at(0));
    c.beginPath();
    for (const r of RAILS) {
      c.moveTo(0, at(r.z));
      c.lineTo(size, at(r.z));
    }
    c.stroke();
  }
}
