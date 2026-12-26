// Shigoto, the world of work: a night city on both sides of a river. The capital stands on one side, the harbour town on
// the other, and the trains run through both. Visitors glide between the towers on a paper crane, or walk the streets.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import { crane, Flyer } from './flyer';
import type { Ground, Thing } from './ground';
import type { Being, Life } from './life';
import { ant, boat, BODY, box, build, C, DARK, LIGHT, person, type Piece, rod, train, tree, V } from './models';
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
  { z: -102, y: 33 },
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
    gates: [v2(TOWNS[0].x + 6, 44), v2(TOWNS[1].x + 6, 32)],
    hearts: TOWNS.map((t) => v2(t.x + 14, -78)),
    // The main street of each town, and the way over the bridge between them.
    trails: [
      curve([v2(-150, 66), v2(-150, -6), v2(-138, -54), v2(-138, -174)]),
      curve([v2(138, 54), v2(138, -6), v2(138, -54), v2(150, -174)]),
      curve([v2(-150, -6), v2(-60, -6), v2(river(-6), -6), v2(90, -6), v2(138, -6)]),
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

const ROBES = ['#2b3350', '#5a2c34', '#33443f', '#6a4a35', '#3c3048', '#23303c'],
  TRIMS = ['#d9a24e', '#c8503c', '#e6d3b0', '#4f8fa0'];

interface Tower {
  x: number;
  z: number;
  /** Half its width and depth. */
  w: number;
  d: number;
  h: number;
}
export class City extends Realm {
  readonly words = {
    found: 'towers',
    touch: 'Drag on the left to steer the paper crane, and on the right to look around. Push further to fly faster.',
    keys: 'Steer the paper crane with W, A, S and D or the arrows, and hold Shift to fly faster. Drag to look around. E lands, so you can walk the streets.',
    on: 'Fly the paper crane',
    off: 'Land and walk',
    no: 'There is no street below. Try a little further on.',
  };
  private blocks = new Map<number, Tower[]>();
  private spares: XZ[] = []; // street corners near the towers

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R,
      { spots } = this.plot,
      things: Thing[] = [],
      out = RIM + (ground.high ? 150 : 90),
      n = Math.ceil(out / BLOCK);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const x = i * BLOCK,
          z = j * BLOCK,
          near = Math.min(...spots.map((s) => Math.hypot(x - s.x, z - s.z)));
        if (Math.hypot(x, z) > out || Math.abs(x - river(z)) < 19 || near < 11) continue;
        const small = smooth(x, 20, 70), // the harbour town is built lower
          pull = Math.exp(-near / 46),
          far = Math.min(1, near / 340),
          count = R() < 0.55 ? 1 : 2,
          tint = ground.colours[small > 0.5 ? 1 : 0],
          // Low roofs in front of the towers, so that they can be seen on arrival.
          clear =
            this.plot.gates.some((g) => Math.hypot(g.x - x, g.y - z) < 26) ||
            (z > -64 && z < 50 && this.plot.hearts.some((q) => Math.abs(q.x - x) < 78 - (z + 64) * 0.4));
        for (let k = 0; k < count; k++) {
          let h =
            7 -
            3 * small +
            R() ** 2.4 * (34 - 18 * small) +
            pull * (26 - 14 * small) * R() +
            (R() > 0.965 ? 24 : 0) * (1 - 0.6 * small) +
            far * R() * 16;
          if (clear) h = Math.min(h, 9 + R() * 6);
          const w = count === 1 ? 5.4 + R() * 2.2 : 3.1 + R() * 0.8,
            d = count === 1 ? w * (0.8 + R() * 0.2) : 6.8,
            off = count === 1 ? 0 : k ? 2 : -2,
            // The upper railway passes over roofs, and never through them.
            top = Math.abs(z - RAILS[1].z) < 8 ? Math.min(h, 27) : h,
            at = z + (count === 1 ? 0 : R() * 2 - 1);
          things.push({ at: [x + off, top / 2 - 0.2, at], size: [w, top, d], tone: R() * 0.98, tint });
          if (top > 34)
            things.push({ at: [x + off, top + 2.4, z], size: [w * 0.55, 5.4, w * 0.5], tone: R() * 0.98, tint });
          this.build({ x: x + off, z: at, w: w / 2, d: d / 2, h: top > 34 ? top + 5 : top });
        }
      }
    spots.forEach((s, i) => {
      // each landmark steps inward as it climbs
      const c = s.x < 0 ? 0 : 1,
        w = TOWNS[c].wide,
        tint = ground.colours[c];
      [
        [1, 0, 0.52],
        [0.76, 0.52, 0.8],
        [0.5, 0.8, 1],
      ].forEach(([k, a, b]) =>
        things.push({ at: [s.x, (s.top * (a + b)) / 2, s.z], size: [w * k, s.top * (b - a), w * k], tone: 1, tint }),
      );
      this.build({ x: s.x, z: s.z, w: w / 2, d: w / 2, h: s.top });
      this.bounds.put(s.x, s.z, w * 0.62, 5); // the crane flies round these, and over everything else
      this.spares.push({ x: s.x + (i % 2 ? 1 : -1) * (w / 2 + 3), z: s.z + w / 2 + 3 });
    });
    ground.add(new THREE.BoxGeometry(1, 1, 1), things, 0);
    ground.traffic(ground.high ? 520 : 200);
  }
  private key = (x: number, z: number) => Math.round(x / BLOCK) * 512 + Math.round(z / BLOCK);
  private build(t: Tower) {
    for (const a of [t.x - t.w, t.x + t.w])
      for (const b of [t.z - t.d, t.z + t.d]) {
        const k = this.key(a, b);
        if (!this.blocks.has(k)) this.blocks.set(k, []);
        const list = this.blocks.get(k)!;
        if (!list.includes(t)) list.push(t);
      }
  }
  /** The building at a point, with some room round it. */
  private tower(x: number, z: number, room: number): Tower | undefined {
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1])
        for (const t of this.blocks.get(this.key(x + a * room, z + b * room)) ?? [])
          if (Math.abs(x - t.x) < t.w + room && Math.abs(z - t.z) < t.d + room) return t;
    return undefined;
  }
  private bridge(x: number, z: number) {
    const b = BRIDGES.find((q) => Math.abs(q - z) < 2.6);
    if (b === undefined) return -1;
    const k = (x - river(b)) / SPAN;
    return Math.abs(k) < 1 ? 3 * (1 - k * k) : -1;
  }
  override height(x: number, z: number) {
    const b = this.bridge(x, z);
    if (b >= 0) return b;
    return smooth(Math.abs(x - river(z)), 9, 13) * 1.6 - 1.6;
  }
  override wet = (x: number, z: number) => !!this.tower(x, z, 0.75) || this.height(x, z) < -0.4;
  walled(x: number, y: number, z: number) {
    const t = this.tower(x, z, 0.4);
    return !!t && y < t.h + 0.4;
  }
  override under(x: number, z: number) {
    const t = this.tower(x, z, 1.5),
      rail = RAILS.find((r) => Math.abs(r.z - z) < 5);
    return Math.max(0, t && !this.plot.spots.some((s) => s.x === t.x && s.z === t.z) ? t.h : 0, rail ? rail.y + 4 : 0);
  }
  /** The streets are flat, so there is nothing to copy. */
  override bake() {
    return [() => this.crowd.place()];
  }

  /** A point on the side of a street, inside the world. */
  private kerb(): XZ & { along: boolean } {
    const R = this.R,
      side = R() < 0.5 ? 2.1 : -2.1,
      street = (v: number) => Math.round((v - 6) / BLOCK) * BLOCK + 6 + side,
      t = TOWNS[R() < 0.62 ? 0 : 1],
      a = R() * 6.283,
      far = Math.sqrt(R()) * 125,
      x = t.x + 14 + Math.cos(a) * far,
      z = -50 + Math.sin(a) * far,
      along = R() < 0.5;
    return along ? { x: street(x), z, along } : { x, z: street(z), along };
  }

  furnish(life: Life) {
    const R = this.R,
      S = this.plot.spots,
      looks = () => life.dress(ROBES, TRIMS),
      out: Being[] = [],
      trees: Being[] = [];
    // The streets run between the blocks. People keep to the sides.
    for (let i = 0; i < life.n(420); i++) {
      const q = this.kerb(),
        far = (26 + R() * 40) * (R() < 0.5 ? 1 : -1),
        to = q.along ? { x: q.x, z: q.z + far } : { x: q.x + far, z: q.z },
        h = 2.1 * (0.9 + R() * 0.2);
      if ([0, 0.25, 0.5, 0.75, 1].some((k) => this.wet(q.x + (to.x - q.x) * k, q.z + (to.z - q.z) * k))) continue;
      out.push({
        at: [q.x, q.z],
        to: [to.x, to.z],
        speed: 1.4 + R() * 0.5,
        size: h,
        ...looks(),
        lamp: R() < 0.6 ? { o: [0.17 * h, 0.42 * h, 0.2 * h], size: 1.7 } : null,
      });
    }
    // Gardens on the ledges of the towers, with somebody in each.
    S.forEach((s) => {
      const town = s.x > 0,
        y = s.top * 0.8,
        z = s.z + TOWNS[town ? 1 : 0].wide * 0.315,
        w = town ? 2.0 : 2.7;
      trees.push(
        { at: [s.x - w, z - 0.1], y, fixed: 1, size: 3.1, turn: R() * 6, tint: C('#ffb3c4') },
        { at: [s.x + w, z - 0.2], y, fixed: 1, size: 2.4, turn: R() * 6, tint: C('#ffc4cf') },
      );
      for (let k = 0; k < 7; k++) life.light(s.x - w + (k / 6) * w * 2, y + 0.25, z + 0.55, 0.9);
      for (const dx of [-0.8, 1.1])
        out.push({ at: [s.x + dx, z - 0.1], y, fixed: 1, size: 1.9, turn: R() * 6, ...looks() });
      for (const [dx, dz] of [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ])
        trees.push({
          at: [s.x + dx * 7.6, s.z + dz * 7.6],
          size: 4.6 + R() * 1.6,
          turn: R() * 6,
          tint: C(life.pick(['#ffc6d2', '#ffd9de', '#ffb4c6'])),
        });
    });
    for (let i = 0; i < life.n(130); i++) {
      const q = this.kerb();
      if (!this.wet(q.x, q.z) && !this.tower(q.x, q.z, 0.4)) {
        trees.push({
          at: [q.x, q.z],
          size: 4.2 + R() * 2,
          turn: R() * 6,
          tint: C(life.pick(['#ffc6d2', '#ffd9de', '#ffb4c6'])),
        });
        this.solids.put(q.x, q.z, 0.25);
      }
    }
    life.add(tree(), trees);
    // Festival cords from tower to tower.
    for (let i = 0; i + 1 < S.length; i++) {
      const a = S[i],
        b = S[i + 1],
        town = a.x > 0;
      if (a.x < 0 !== b.x < 0) continue;
      for (const [h, sag] of town
        ? [[0.66, 3]]
        : [
            [0.62, 4],
            [0.42, 5],
          ])
        life.cord(V(a.x + 3, a.top * h, a.z + 2), V(b.x - 3, b.top * h, b.z + 2), sag, 15, (p, k) =>
          life.light(p.x, p.y - 0.5, p.z, 2.1, k % 4 ? undefined : C('#ff5a3c')),
        );
    }
    this.wires(life);
    this.rails(life);
    this.crossings(life);
    life.add(
      boat(true),
      Array.from({ length: life.n(26) }, (_, i) => ({
        at: [(i % 2 ? 3 : -3) + R() * 2, i % 2 ? 330 : -330],
        to: [0, i % 2 ? -330 : 330],
        fixed: -1,
        speed: 2.4 + R(),
        size: 2.6,
        tint: C('#4a3020'),
        trim: C('#33415c'),
        lamp: { o: [0, 1.56, 1.9], size: 3 },
      })),
      2,
    );
    life.add(person('shigoto'), out);
    life.birds(12, TOWNS[0].x + 14, -95, 40, 62, 1.5, C('#e8e2da'));
    life.birds(12, TOWNS[1].x + 14, -95, 40, 34, 1.5, C('#e8e2da'));
    life.motes(0, 420);
  }
  /** In the harbour town, ants carry light along the wires. Every ant has one piece. */
  private wires(life: Life) {
    const S = this.plot.spots.filter((s) => s.x > 0),
      ants: Being[] = [];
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
            size: 2.0,
            tint: C('#8a3f22'),
            lamp: { o: [0, 1.28, 0.04], size: 2.2, c: C(k % 3 ? '#9fe6ff' : '#ffd08a') },
          });
      }
    }
    for (let i = 0; i < life.n(60); i++) {
      const x = 90 + Math.floor(this.R() * 9) * BLOCK;
      ants.push({
        at: [x, 10],
        to: [x, -130],
        phase: this.R(),
        speed: 3,
        size: 1.6,
        tint: C('#8a3f22'),
        lamp: { o: [0, 1.02, 0.03], size: 1.8, c: C(this.R() < 0.6 ? '#9fe6ff' : '#ffd08a') },
      });
    }
    life.add(ant(), ants);
  }
  private rails(life: Life) {
    const trains: Being[] = [],
      half = RIM + 130,
      paint = { tint: C('#c9ced6'), trim: C('#e2603c') };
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
          size: 0.95,
          ...paint,
        });
      const posts = Array.from({ length: 38 }, (_, i) => -half + 12 + i * 24).filter(
        (x) => Math.abs(x - river(z)) > 13,
      );
      for (const x of posts) this.solids.put(x, z, 0.7);
      life.add(
        build(
          [box(half * 2, 0.7, 3.2, 0, -0.35, 0), BODY],
          [box(half * 2, 0.1, 0.06, 0, -0.1, 1.63), LIGHT],
          ...posts.map((x): Piece => [box(0.9, y, 0.9, x, -y / 2 - 0.4, 0), BODY]),
        ),
        [{ at: [0, z], y, fixed: 1, size: 1, tint: C('#2a2624') }],
      );
    });
    life.add(train(), trains);
  }
  /** Curved bridges with lamps along them. */
  private crossings(life: Life) {
    const y = (k: number) => 3 * (1 - k * k),
      n = 16,
      out: Piece[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 - 1,
        b = ((i + 1) / n) * 2 - 1,
        p = V(a * SPAN, y(a), 0),
        q = V(b * SPAN, y(b), 0),
        tilt = Math.atan2(q.y - p.y, q.x - p.x);
      out.push([
        box(p.distanceTo(q) + 0.05, 0.4, 5.2)
          .rotateZ(tilt)
          .translate((p.x + q.x) / 2, (p.y + q.y) / 2 - 0.2, 0),
        BODY,
      ]);
      for (const s of [2.5, -2.5]) {
        out.push([rod(V(p.x, p.y + 1.1, s), V(q.x, q.y + 1.1, s), 0.09, 0.09, 5), BODY]);
        out.push([rod(V(p.x, p.y, s), V(p.x, p.y + 1.1, s), 0.08, 0.08, 5), DARK]);
      }
    }
    const at = BRIDGES.map((z) => ({ x: river(z), z }));
    life.add(
      build(...out),
      at.map((b) => ({ at: [b.x, b.z], y: 0, fixed: 1, size: 1, turn: 0, tint: C('#a8402c'), trim: C('#a8402c') })),
    );
    for (const b of at)
      for (let i = 0; i <= 8; i++)
        for (const s of [2.5, -2.5]) {
          const k = i / 4 - 1;
          life.light(b.x + k * SPAN, y(k) + 1.5, b.z + s, 1.7);
        }
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    // They live, work and rest along one street, so that nothing stands between.
    for (let tries = 0; people.length < (ground.high ? 90 : 40) && tries < 900; tries++) {
      const q = this.kerb(),
        go = (d: number) => (q.along ? { x: q.x, z: q.z + d } : { x: q.x + d, z: q.z }),
        a = (10 + R() * 22) * (R() < 0.5 ? 1 : -1),
        b = a * (0.3 + R() * 0.4),
        clear = [0, 0.2, 0.4, 0.6, 0.8, 1].every((k) => !this.wet(go(a * k).x, go(a * k).z)),
        // toward the houses on their side of the street
        wall = (p: XZ) =>
          q.along ? { x: Math.round(p.x / BLOCK) * BLOCK, z: p.z } : { x: p.x, z: Math.round(p.z / BLOCK) * BLOCK };
      if (!clear) continue;
      people.push({
        home: q,
        work: { ...go(a), see: wall(go(a)) },
        rest: { ...go(b), see: go(b + 1) },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      model: person('shigoto'),
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => ({ ...this.spares[f.at ?? i], face: 0 })),
      people,
    });
    this.ride = new Flyer(this, ground, this.LAND, {
      model: crane(),
      tint: '#fff4e4',
      trim: '#e8543a',
      shine: 1.7,
      size: 4.6,
      seat: V(0, 0.12, -0.04),
      high: 10,
      least: 27,
      pace: 19,
      rush: 42,
      beat: 0.8,
      glide: 0.7,
      back: 16.5,
      reach: 40,
      stop: 46,
    });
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
