// What stands on Wimbo: instruments as tall as hills, a hotel, homes built like drums, palms and lamps. Each is put
// together from a few exact shapes, and one shader gives wood, brass, lacquer, clay, hide and string their own surface.
import * as THREE from 'three';
import type { Ground } from './ground';
import { ball, box, rod, V } from './models';

/** What a part is made of. The shader reads these numbers. */
export enum Stuff {
  Plaster,
  Ivory,
  Brass,
  Light,
  Lacquer,
  /** Spruce where it faces forward, and rosewood on its sides. */
  Top,
  Rosewood,
  Tile,
  Steel,
  Leaf,
  Wire,
  Hide,
  Rope,
  Stone,
  Vinyl,
  Paper,
  Bark,
}
/** glow: lamplight that reaches the part, or how freely a leaf or a wire moves. thick: how thick a wire is, or 1 for what spins. */
type Part = [shape: THREE.BufferGeometry, stuff: Stuff, glow?: number, thick?: number];
type Point = [number, number, number];

function join(parts: Part[]) {
  const p: number[] = [],
    n: number[] = [],
    k: number[] = [];
  for (const [g0, stuff, glow = 0, thick = 0] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0,
      { position, normal, aGlow } = g.attributes;
    for (const v of position.array) p.push(v);
    for (const v of normal.array) n.push(v);
    for (let i = 0; i < position.count; i++) k.push(stuff, aGlow ? aGlow.getX(i) : glow, thick);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    .setAttribute('aK', new THREE.Float32BufferAttribute(k, 3));
}
/** A tube along a smooth path, as wide as radius says at each point from 0 to 1. */
function pipe(points: Point[], radius: (t: number) => number, along = 40, round = 16, closed = false) {
  const path = new THREE.CatmullRomCurve3(
      points.map((q) => V(...q)),
      closed,
    ),
    g = new THREE.TubeGeometry(path, along, 1, round, closed),
    p = g.attributes.position,
    c = V();
  for (let i = 0; i <= along; i++) {
    path.getPointAt(i / along, c);
    const r = radius(i / along);
    for (let j = 0; j <= round; j++) {
      const k = i * (round + 1) + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
    }
  }
  g.computeVertexNormals();
  // The first and last point round the tube are the same place, so they share a normal.
  const n = g.attributes.normal;
  for (let i = 0; i <= along; i++) {
    const a = i * (round + 1),
      b = a + round,
      m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, m.x, m.y, m.z);
    n.setXYZ(b, m.x, m.y, m.z);
  }
  return g;
}
const turned = (points: [number, number][], round = 32) =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    round,
  );
const hoop = (r: number, thick: number, y = 0, round = 40, k = 8) =>
  new THREE.TorusGeometry(r, thick, k, round).rotateX(Math.PI / 2).translate(0, y, 0);
/** A block bent round the middle, between two distances and two angles. */
function sector(r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, steps = 3) {
  const p: number[] = [],
    n: number[] = [],
    at = (a: number, r: number, y: number) => [Math.sin(a) * r, y, Math.cos(a) * r],
    quad = (q: number[][], m: number[][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        p.push(...q[i]);
        n.push(...m[i]);
      }
    };
  for (let i = 0; i < steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps,
      b = a0 + ((a1 - a0) * (i + 1)) / steps,
      out = (c: number, s: number) => [Math.sin(c) * s, 0, Math.cos(c) * s],
      up = [0, 1, 0];
    quad([at(a, r1, y0), at(b, r1, y0), at(b, r1, y1), at(a, r1, y1)], [out(a, 1), out(b, 1), out(b, 1), out(a, 1)]);
    quad(
      [at(b, r0, y0), at(a, r0, y0), at(a, r0, y1), at(b, r0, y1)],
      [out(b, -1), out(a, -1), out(a, -1), out(b, -1)],
    );
    quad([at(a, r1, y1), at(b, r1, y1), at(b, r0, y1), at(a, r0, y1)], [up, up, up, up]);
  }
  for (const [a, s] of [
    [a0, -1],
    [a1, 1],
  ]) {
    const side = [Math.cos(a) * s, 0, -Math.sin(a) * s];
    quad([at(a, r0, y0), at(a, r1, y0), at(a, r1, y1), at(a, r0, y1)], [side, side, side, side]);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
}
/** Something flat cut from a sheet, with soft edges. It faces forward, and its middle is at z = 0. */
function slab(shape: THREE.Shape, deep: number, edge = 0, curve = 12) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: deep - edge * 2,
    bevelEnabled: edge > 0,
    bevelSize: edge,
    bevelThickness: edge,
    bevelOffset: -edge,
    bevelSegments: 3,
    curveSegments: curve,
  }).translate(0, 0, -deep / 2 + edge);
}
/** A wire between two points. It is in short pieces, so that it can swing. */
function wire(a: Point, b: Point, r: number, swing = 1): Part {
  const from = V(...a),
    to = V(...b),
    g = new THREE.TubeGeometry(new THREE.LineCurve3(from, to), 8, r, 4),
    p = g.attributes.position,
    long = from.distanceTo(to),
    at = V();
  g.setAttribute(
    'aGlow',
    new THREE.Float32BufferAttribute(
      Array.from(
        { length: p.count },
        (_, i) => swing * Math.sin(Math.PI * Math.min(1, at.fromBufferAttribute(p, i).distanceTo(from) / long)),
      ),
      1,
    ),
  );
  return [g, Stuff.Wire, 0, r];
}

// ---------------------------------------------------------------- instruments
export const KEYS = { count: 30, from: 0.55, span: 5.2, inner: 9.4, outer: 18.6 };
/** How far the fork is turned from the keys, so that its two arms are seen side by side from the front. */
const FORK = 1.85;
export const keyTop = (i: number) => 0.9 + 8.6 * ((i + 0.5) / KEYS.count) ** 1.25;
/** Keys climb like a staircase round a tuning fork, and a wire runs from each of them up to the fork. */
export function piano() {
  const { count, from, span, inner, outer } = KEYS,
    out: Part[] = [],
    wide = span / count;
  for (let i = 0; i < count; i++) {
    const a = from + i * wide,
      y = keyTop(i),
      mid = a + wide / 2;
    // Each key is a slab of ivory that hangs a little over the lacquered case below it.
    out.push(
      [sector(inner + 0.3, outer - 0.45, a, a + wide, -1.5, y - 0.75, 3), Stuff.Lacquer],
      [sector(inner + 0.32, outer - 0.3, a, a + wide, y - 0.75, y - 0.62, 3), Stuff.Brass],
      [sector(inner, outer, a + 0.0045, a + wide - 0.0045, y - 0.55, y, 4), Stuff.Ivory],
      [sector(inner, outer - 0.1, a + 0.0045, a + wide - 0.0045, y - 0.62, y - 0.55, 2), Stuff.Rosewood],
    );
    if (![2, 6].includes(i % 7) && i < count - 1) {
      const b = a + wide,
        top = keyTop(i + 1);
      out.push(
        [sector(inner - 0.1, inner + 5.7, b - 0.052, b + 0.052, y - 0.5, top + 0.55, 2), Stuff.Lacquer],
        [sector(inner - 0.05, inner + 5.45, b - 0.042, b + 0.042, top + 0.55, top + 0.75, 2), Stuff.Lacquer],
      );
    }
    const side = i % 2 ? 1 : -1;
    out.push(
      wire(
        [Math.sin(mid) * (inner + 0.35), y, Math.cos(mid) * (inner + 0.35)],
        [side * 2.5 * Math.cos(FORK), 19 + i * 0.62, side * -2.5 * Math.sin(FORK)],
        0.045,
      ),
      [ball(0.17, 0.24, 0.17, Math.sin(mid) * (inner + 0.35), y + 0.1, Math.cos(mid) * (inner + 0.35), 8), Stuff.Brass],
    );
  }
  for (const [i, a] of [
    [0, from],
    [count - 1, from + span],
  ])
    out.push([sector(inner - 0.1, outer + 0.15, a - 0.03, a + 0.03, -1.5, keyTop(i) + 0.45, 1), Stuff.Rosewood]);
  // The fork.
  const bend: Point[] = [
    [2.5, 44, 0],
    [2.5, 34, 0],
    [2.5, 24, 0],
    [2.5, 16.5, 0],
  ];
  for (let i = 1; i < 8; i++)
    bend.push([2.5 * Math.cos((i / 8) * Math.PI), 16.5 - 2.7 * Math.sin((i / 8) * Math.PI), 0]);
  bend.push([-2.5, 16.5, 0], [-2.5, 24, 0], [-2.5, 34, 0], [-2.5, 44, 0]);
  const fork: Part[] = [
    [pipe(bend, () => 0.92, 90, 20), Stuff.Steel],
    [ball(0.92, 0.22, 0.92, 2.5, 44, 0, 20), Stuff.Steel],
    [ball(0.92, 0.22, 0.92, -2.5, 44, 0, 20), Stuff.Steel],
    [
      turned([
        [2.9, -1],
        [2.7, 0.5],
        [1.5, 1.1],
        [0.95, 2.2],
        [0.72, 6],
        [0.8, 12],
        [1.05, 14.2],
      ]),
      Stuff.Steel,
    ],
    [hoop(1.02, 0.2, 4.2), Stuff.Brass],
    [hoop(1.02, 0.2, 10.6), Stuff.Brass],
  ];
  for (const [g] of fork) g.rotateY(FORK);
  return join([...out, ...fork]);
}

/** The outline of a guitar's body, a little smaller when inset is above 0. */
function waist(inset = 0, hole = 0) {
  const s = new THREE.Shape(),
    k = 1 - inset / 10,
    m = (x: number, y: number): [number, number] => [x * k, 11 + (y - 11) * (1 - inset / 12)],
    curve = (...q: [number, number][]) => s.bezierCurveTo(...m(...q[0]), ...m(...q[1]), ...m(...q[2]));
  s.moveTo(...m(0, -1));
  curve([6.6, -1.2], [11.2, 2.4], [10.9, 6.6]);
  curve([10.7, 10.2], [6.9, 11.2], [6.8, 14]);
  curve([6.7, 16.4], [8.5, 17.4], [8.2, 19.8]);
  curve([7.8, 22.4], [4.6, 23.3], [0, 23]);
  curve([-4.6, 23.3], [-7.8, 22.4], [-8.2, 19.8]);
  curve([-8.5, 17.4], [-6.7, 16.4], [-6.8, 14]);
  curve([-6.9, 11.2], [-10.7, 10.2], [-10.9, 6.6]);
  curve([-11.2, 2.4], [-6.6, -1.2], [0, -1]);
  if (hole) s.holes.push(new THREE.Path().absarc(0, 15.2, hole, 0, Math.PI * 2, true));
  return s;
}
/** A guitar as tall as a tower: a spruce top, rosewood sides, brass frets, and a lamp inside. */
export function guitar() {
  const rim = (inset: number, z: number, r: number, stuff: Stuff): Part => {
      const pts = waist(inset)
        .getSpacedPoints(110)
        .slice(0, -1)
        .map((p): Point => [p.x, p.y, z]);
      return [pipe(pts, () => r, 160, 6, true), stuff];
    },
    ringAt = (r: number, w: number, stuff: Stuff, z: number): Part => [
      new THREE.RingGeometry(r, r + w, 64).translate(0, 15.2, z),
      stuff,
    ],
    bar = (w: number, h: number, d: number, x: number, y: number, z: number, edge = 0.08) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, -h / 2)
        .lineTo(w / 2, -h / 2)
        .lineTo(w / 2, h / 2)
        .lineTo(-w / 2, h / 2);
      return slab(s, d, edge, 2).translate(x, y, z);
    },
    front = 2.5,
    out: Part[] = [
      [slab(waist(0, 2.75), 4.6, 0.16, 40).translate(0, 0, 0.0), Stuff.Top],
      [new THREE.CircleGeometry(3, 40).translate(0, 15.2, -1.2), Stuff.Rosewood, 1],
      rim(0.05, 2.28, 0.17, Stuff.Ivory),
      rim(0.05, -2.28, 0.17, Stuff.Ivory),
      rim(0.5, 2.3, 0.045, Stuff.Lacquer),
      ringAt(2.86, 0.16, Stuff.Lacquer, 2.315),
      ringAt(3.1, 0.42, Stuff.Ivory, 2.312),
      ringAt(3.6, 0.13, Stuff.Lacquer, 2.315),
      ringAt(3.8, 0.1, Stuff.Brass, 2.315),
      // Bridge and saddle.
      [bar(7.4, 1.25, 0.6, 0, 5.4, front, 0.14), Stuff.Lacquer],
      [bar(3.3, 0.16, 0.5, 0, 5.85, front + 0.42, 0.03), Stuff.Ivory],
      // The neck is round behind, with a flat board of ebony in front.
      [
        new THREE.CylinderGeometry(1.28, 1.42, 23.2, 20, 1, false, Math.PI / 2, Math.PI)
          .scale(1, 1, 0.9)
          .translate(0, 33.8, 1.95),
        Stuff.Rosewood,
      ],
      [bar(2.9, 27.2, 0.62, 0, 31.8, 2.28), Stuff.Lacquer],
      [bar(3.1, 0.34, 0.95, 0, 45.4, 2.3, 0.05), Stuff.Ivory],
    ],
    heel = turned(
      [
        [0.2, -3.6],
        [1.1, -1.2],
        [1.5, 0.3],
      ],
      14,
    )
      .scale(1, 1, 1.1)
      .translate(0, 23.2, 1.2),
    head = new THREE.Shape();
  out.push([heel, Stuff.Rosewood]);
  head.moveTo(-1.55, 0).lineTo(1.55, 0).lineTo(2.2, 1.1).lineTo(2.05, 6.9);
  head.quadraticCurveTo(1.2, 7.0, 0.9, 7.7).quadraticCurveTo(0, 8.2, -0.9, 7.7).quadraticCurveTo(-1.2, 7.0, -2.05, 6.9);
  head.lineTo(-2.2, 1.1);
  for (const s of [1, -1]) {
    const slot = new THREE.Path();
    slot.absarc(s * 1.02, 5.9, 0.32, 0, Math.PI).absarc(s * 1.02, 1.9, 0.32, Math.PI, Math.PI * 2);
    head.holes.push(slot);
  }
  out.push([slab(head, 0.95, 0.1, 8).rotateX(-0.16).translate(0, 45.5, 1.7), Stuff.Rosewood]);
  for (let i = 0; i < 19; i++) {
    const y = 45.2 - 39.4 * (1 - 0.94387 ** (i + 1));
    if (y > 18.6) out.push([rod(V(-1.45, y, 2.62), V(1.45, y, 2.62), 0.055, 0.055, 6), Stuff.Brass]);
    if ([2, 4, 6, 8, 11, 14, 16].includes(i))
      for (const x of i === 11 ? [-0.55, 0.55] : [0])
        out.push([
          new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14)
            .rotateX(Math.PI / 2)
            .translate(x, y + 0.055 * (y - 5.8) * 0.5, 2.6),
          Stuff.Ivory,
        ]);
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.42,
      s = i < 3 ? -1 : 1,
      row = i < 3 ? i : 5 - i,
      y = 47.5 + row * 1.75,
      z = 1.72 - (y - 45.5) * -0.16;
    out.push(
      wire([x * 1.32, 5.86, 3.2], [x, 45.5, 2.85], 0.034 + (5 - i) * 0.008, 1),
      wire([x, 45.5, 2.85], [s * 1.02, y, z], 0.034, 0),
      [rod(V(s * 0.6, y, z), V(s * 2.6, y, z), 0.13, 0.13, 10), Stuff.Brass],
      [ball(0.42, 0.52, 0.2, s * 2.95, y, z, 14), Stuff.Ivory],
      [ball(0.17, 0.17, 0.12, x * 1.32, 5.05, front + 0.32, 10), Stuff.Ivory],
    );
  }
  return join(out);
}

const bell = (flare: number, mouth: number) => (t: number) =>
  1 + t * 0.35 + Math.max(0, (t - flare) / (1 - flare)) ** 3.4 * mouth;
/** A brass horn that grows out of the ground, with one full turn in its stem and three valves. */
export function horn() {
  const loop: Point[] = [
    [0, -3, 0],
    [0, 4, 0],
    [0, 9, 0],
  ];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI * 2;
    loop.push([4.6 + Math.cos(a) * 4.6, 14.5 + Math.sin(a) * 4.6, (i / 12) * 2.6]);
  }
  loop.push([0, 20, 2.7], [0, 26, 2.2], [0, 31, 2], [0, 35, 4], [0, 36.6, 8.4], [0, 36.4, 13], [0, 35.8, 18]);
  const path = new THREE.CatmullRomCurve3(loop.map((q) => V(...q))),
    r = (t: number) => bell(0.7, 8.6)(t) * 0.86,
    end = path.getPointAt(1),
    face = path.getTangentAt(1),
    lip = new THREE.TorusGeometry(r(1), 0.24, 10, 64)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), face))
      .translate(end.x, end.y, end.z),
    out: Part[] = [
      [pipe(loop, r, 220, 36), Stuff.Brass],
      [lip, Stuff.Brass],
      [
        turned(
          [
            [3.4, -1.5],
            [3.1, 0.3],
            [1.9, 0.8],
            [1.25, 2],
          ],
          28,
        ),
        Stuff.Brass,
      ],
    ];
  for (const t of [0.12, 0.2, 0.56, 0.68]) {
    const p = path.getPointAt(t);
    out.push([
      new THREE.TorusGeometry(r(t) + 0.06, 0.16, 8, 24)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), path.getTangentAt(t)))
        .translate(p.x, p.y, p.z),
      Stuff.Brass,
    ]);
  }
  for (let i = 0; i < 3; i++) {
    const x = -2.5 - i * 1.85;
    out.push(
      [
        turned(
          [
            [0, 3.2],
            [0.5, 3.3],
            [0.82, 3.7],
            [0.82, 9.4],
            [0.98, 9.5],
            [0.98, 10],
            [0.3, 10.2],
            [0.16, 10.3],
            [0.16, 11.5],
            [0.62, 11.6],
            [0.62, 11.95],
            [0, 12.05],
          ],
          22,
        ).translate(x, 0, 0.6),
        Stuff.Brass,
      ],
      [new THREE.CylinderGeometry(0.5, 0.5, 0.06, 18).translate(x, 12.05, 0.6), Stuff.Ivory],
      [
        pipe(
          [
            [x, 5, 1.2],
            [x, 5, 3 + i * 0.4],
            [x, 6.6, 3.5 + i * 0.4],
            [x, 8.2, 3 + i * 0.4],
            [x, 8.2, 1.2],
          ],
          () => 0.36,
          24,
          12,
        ),
        Stuff.Brass,
      ],
    );
  }
  out.push(
    [rod(V(0, 4.6, 0.3), V(-6.4, 4.6, 0.6), 0.4, 0.4, 12), Stuff.Brass],
    [rod(V(0, 8.6, 0.3), V(-6.4, 8.6, 0.6), 0.4, 0.4, 12), Stuff.Brass],
  );
  return join(out);
}
/** A wild one, no taller than a tree. */
export const sprout = () =>
  join([
    [
      pipe(
        [
          [0, -1, 0],
          [0.1, 5, -0.4],
          [0, 11, -0.8],
          [0, 15.5, 0.6],
          [0, 17, 4],
          [0, 16.8, 8],
        ],
        (t) => bell(0.5, 7)(t) * 0.55,
        26,
        11,
      ),
      Stuff.Brass,
    ],
    [hoop(0.72, 0.16, 3, 14, 6), Stuff.Brass],
    [hoop(0.76, 0.16, 7.5, 14, 6).translate(0, 0, -0.6), Stuff.Brass],
  ]);

// Older and far larger ones lie half buried beyond the edge of the world.
/** A harp. */
export function harp() {
  const neck: Point[] = [
      [-42, 150, 0],
      [-28, 163, 0],
      [-6, 152, 0],
      [16, 132, 0],
      [38, 128, 0],
      [52, 118, 0],
    ],
    path = new THREE.CatmullRomCurve3(neck.map((q) => V(...q))),
    out: Part[] = [
      [
        pipe(
          [
            [-46, -20, 0],
            [-46, 40, 0],
            [-45, 100, 0],
            [-42, 152, 0],
          ],
          (t) => 5.2 + 1.4 * Math.sin(t * 40) * 0.12 + (t > 0.93 ? 2.4 : 0),
          60,
          20,
        ),
        Stuff.Brass,
      ],
      [pipe(neck, (t) => 5.4 - t * 1.2, 50, 14), Stuff.Rosewood],
      [
        pipe(
          [
            [52, 119, 0],
            [30, 70, 0],
            [6, 20, 0],
            [-14, -24, 0],
          ],
          (t) => 5 + t * 9,
          40,
          14,
        ),
        Stuff.Rosewood,
      ],
    ];
  for (let i = 0; i < 26; i++) {
    const t = (i + 1) / 27,
      a = path.getPointAt(0.12 + t * 0.84);
    out.push(wire([a.x, a.y - 3, 0], [a.x, Math.max(-8, 20 + (a.x - 6) * 2.15), 0], 0.26, 0.25));
  }
  return join(out);
}
/** The scroll and pegs of a cello, up to its neck in sand. */
export function scroll() {
  const path: Point[] = [
    [4, -40, 0],
    [3, 0, 0],
    [0, 40, 0],
    [-7, 78, 0],
  ];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34,
      a = 3.5 - t * 11.6,
      r = 34 - 27 * t ** 0.8;
    path.push([14 + Math.cos(a) * r, 130 + Math.sin(a) * r, 0]);
  }
  const [x0, y0] = path[path.length - 1],
    out: Part[] = [
      [
        pipe(path, (t) => 4.1 + 6.5 * Math.max(0, 1 - t * 2.4) + 2.2 * Math.max(0, 1 - t), 150, 16).scale(1, 1, 2),
        Stuff.Rosewood,
      ],
      [ball(6, 6, 15, x0, y0, 0, 18), Stuff.Rosewood],
    ];
  for (const [y, s] of [
    [44, 1],
    [56, -1],
    [70, 1],
    [82, -1],
  ])
    out.push(
      [rod(V(0, y, 0), V(2, y + 2, s * 34), 2.4, 3, 12), Stuff.Lacquer],
      [ball(5.5, 7.5, 3.4, 2, y + 2, s * 38, 14), Stuff.Lacquer],
    );
  return join(out);
}
/** The bell of a tuba, lying on its side. */
export const tuba = () =>
  join([
    [
      pipe(
        [
          [70, -40, 0],
          [64, -6, 0],
          [44, 18, 0],
          [16, 30, 0],
          [-14, 40, 0],
          [-40, 48, 0],
        ],
        (t) => 8 + t * 6 + Math.max(0, t - 0.45) ** 2.6 * 190,
        70,
        44,
      ),
      Stuff.Brass,
    ],
  ]);

// ---------------------------------------------------------------- the hotel
/** A hotel in the old mission style: an arcade you can see into, bell towers, tiled roofs and every lamp lit. */
export function hotel() {
  const out: Part[] = [],
    arch = (x: number, y: number, w: number, h: number) => {
      const p = new THREE.Path();
      p.moveTo(x - w / 2, y)
        .lineTo(x + w / 2, y)
        .lineTo(x + w / 2, y + h - w / 2);
      p.absarc(x, y + h - w / 2, w / 2, 0, Math.PI).lineTo(x - w / 2, y);
      return p;
    },
    wall = (w: number, h: number, holes: THREE.Path[], deep = 0.7, y = -0.6) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, y)
        .lineTo(w / 2, y)
        .lineTo(w / 2, h)
        .lineTo(-w / 2, h);
      s.holes.push(...holes);
      return slab(s, deep, 0, 10);
    },
    /** A window: glass set back in the wall, with bars, a frame and a sill. */
    pane = (x: number, y: number, w: number, h: number, z: number) => {
      const s = new THREE.Shape(arch(x, y, w, h).getPoints(10));
      out.push(
        [new THREE.ShapeGeometry(s).translate(0, 0, z - 0.42), Stuff.Light],
        [box(0.09, h, 0.12, x, y + h / 2, z - 0.36), Stuff.Rosewood],
        [box(w, 0.09, 0.12, x, y + h * 0.36, z - 0.36), Stuff.Rosewood],
        [box(w, 0.09, 0.12, x, y + h * 0.66, z - 0.36), Stuff.Rosewood],
        [box(w + 0.5, 0.2, 0.55, x, y - 0.1, z + 0.12), Stuff.Tile],
      );
    },
    /** A slope of tiles between two heights. */
    roof = (x: number, w: number, z0: number, z1: number, y0: number, y1: number) => {
      const g = new THREE.PlaneGeometry(w, Math.hypot(z1 - z0, y1 - y0), 1, 1);
      g.rotateX(-Math.PI / 2)
        .rotateX(Math.atan2(y1 - y0, z0 - z1))
        .translate(x, (y0 + y1) / 2, (z0 + z1) / 2);
      out.push([g, Stuff.Tile], [box(w, 0.22, 0.25, x, y0 - 0.1, z0), Stuff.Rosewood]);
    };
  // The middle: a tall front with a curved top, a deep doorway and a window like a flower.
  const front = new THREE.Shape();
  front.moveTo(-5.6, -0.6).lineTo(5.6, -0.6).lineTo(5.6, 11.2);
  front
    .quadraticCurveTo(5.4, 12.8, 4, 12.9)
    .quadraticCurveTo(3.4, 13.1, 3.2, 14.2)
    .quadraticCurveTo(2.6, 16.6, 0, 16.8);
  front
    .quadraticCurveTo(-2.6, 16.6, -3.2, 14.2)
    .quadraticCurveTo(-3.4, 13.1, -4, 12.9)
    .quadraticCurveTo(-5.4, 12.8, -5.6, 11.2);
  front.holes.push(arch(0, -0.6, 3.6, 6.4), arch(-3.5, 6.9, 1.2, 2.5), arch(3.5, 6.9, 1.2, 2.5));
  front.holes.push(new THREE.Path().absarc(0, 11.6, 1.15, 0, Math.PI * 2));
  out.push(
    [slab(front, 1.1, 0, 14).translate(0, 0, 5.6), Stuff.Plaster],
    [box(11.2, 12, 9.4, 0, 5.4, 0.2), Stuff.Plaster],
    [new THREE.CircleGeometry(1.2, 28).translate(0, 11.6, 5.3), Stuff.Light],
    [new THREE.TorusGeometry(1.25, 0.15, 8, 32).translate(0, 11.6, 6.18), Stuff.Tile],
    [
      new THREE.ShapeGeometry(new THREE.Shape(arch(0, -0.6, 3.6, 6.4).getPoints(12))).translate(0, 0, 5.02),
      Stuff.Rosewood,
      0.75,
    ],
    [new THREE.ShapeGeometry(new THREE.Shape(arch(0, 0, 2.2, 4.4).getPoints(12))).translate(0, 0, 5.06), Stuff.Light],
    [box(0.12, 4.4, 0.1, 0, 2.2, 5.12), Stuff.Rosewood],
  );
  for (let i = 0; i < 6; i++)
    out.push([
      rod(V(0, 11.6, 5.4), V(Math.sin(i * 1.047) * 1.2, 11.6 + Math.cos(i * 1.047) * 1.2, 5.4), 0.055, 0.055, 5),
      Stuff.Rosewood,
    ]);
  for (const s of [1, -1]) pane(s * 3.5, 6.9, 1.2, 2.5, 5.9);
  // A band of plaster follows the door.
  out.push([
    pipe(
      arch(0, -0.6, 4.1, 6.7)
        .getSpacedPoints(40)
        .map((p): Point => [p.x, p.y, 6.2]),
      () => 0.17,
      70,
      8,
    ),
    Stuff.Tile,
  ]);
  for (let i = 0; i < 3; i++)
    out.push([box(7 - i * 0.9, 0.24, 2.6 - i * 0.6, 0, 0.05 + i * 0.22, 7.2 - i * 0.3), Stuff.Stone]);
  for (const s of [1, -1]) {
    const tx = s * 8.6;
    // A tower on each side, open at the top, with a bell in it.
    out.push(
      [box(6.2, 14.6, 6.2, tx, 6.7, 2.6), Stuff.Plaster],
      [box(6.9, 0.4, 6.9, tx, 14.2, 2.6), Stuff.Tile],
      [box(4.4, 0.3, 4.4, tx, 14.6, 2.6), Stuff.Stone, 0.8],
    );
    for (let k = 0; k < 4; k++) {
      const side = wall(5.4, 6.2, [arch(0, 0.5, 2.5, 4.7)], 0.7, 0)
        .translate(0, 0, 2.35)
        .rotateY((k * Math.PI) / 2);
      out.push([side.translate(tx, 14.4, 2.6), Stuff.Plaster, 0.16]);
    }
    out.push(
      [box(6.1, 0.4, 6.1, tx, 20.7, 2.6), Stuff.Tile],
      [
        turned(
          [
            [2.62, 20.9],
            [2.66, 21.6],
            [2.45, 22.8],
            [1.9, 23.9],
            [1, 24.7],
            [0.42, 25],
            [0.4, 25.6],
            [0.55, 25.7],
            [0.12, 26],
            [0.07, 28],
            [0, 28.05],
          ],
          32,
        ).translate(tx, 0, 2.6),
        Stuff.Brass,
      ],
      [
        turned(
          [
            [0, 18.6],
            [0.3, 18.6],
            [0.55, 18],
            [0.72, 17],
            [1.05, 16.5],
          ],
          22,
        ).translate(tx, 0, 2.6),
        Stuff.Brass,
        0.4,
      ],
      [ball(0.17, 0.17, 0.17, tx, 16.45, 2.6, 8), Stuff.Light],
    );
    pane(tx, 8.6, 1.5, 3.1, 6.16);
    pane(tx, 3, 1.2, 2.3, 6.16);
    // The wings: arches with a lit walk behind them, and rooms above.
    const wx = s * 19.4,
      many = 5,
      holes = Array.from({ length: many }, (_, i) => arch((i - 2) * 3, -0.6, 2.2, 4.9)),
      above = Array.from({ length: many }, (_, i) => arch((i - 2) * 3, 6.7, 0.95, 1.7));
    out.push(
      [wall(15.4, 5.6, holes, 0.75).translate(wx, 0, 5.4), Stuff.Plaster, 0.1],
      [box(15.4, 6.2, 0.3, wx, 2.5, 1.9), Stuff.Plaster, 0.85],
      [box(15.4, 0.2, 3.6, wx, 5.45, 3.6), Stuff.Rosewood, 0.7],
      [box(15.4, 0.3, 4.6, wx, -0.02, 3.9), Stuff.Stone, 0.55],
      [wall(15.4, 9.6, above, 0.6, 5.6).translate(wx, 0, 1.8), Stuff.Plaster],
      [box(15.3, 9.4, 6, wx, 4.8, -1.75), Stuff.Plaster],
      [box(0.4, 9.6, 6.4, wx + s * 7.6, 4.8, -1.4), Stuff.Plaster],
      [box(0.75, 5.8, 3.6, wx + s * 7.35, 2.7, 3.6), Stuff.Plaster],
    );
    roof(wx, 15.9, 6.3, 1.9, 5.7, 7.0);
    roof(wx, 16.1, 2.7, -1.6, 9.7, 11.4);
    roof(wx, 16.1, -5.6, -1.6, 9.7, 11.4);
    for (let i = 0; i < many; i++) {
      const x = wx + (i - 2) * 3;
      pane(x, 6.75, 0.95, 1.6, 2.15);
      out.push(
        [
          new THREE.ShapeGeometry(new THREE.Shape(arch(x, 0.2, 1.15, 2.9).getPoints(8))).translate(0, 0, 2.08),
          i % 2 ? Stuff.Rosewood : Stuff.Light,
          0.9,
        ],
        [box(0.62, 0.42, 0.95, x + 1.5, 3.1, 5.4), Stuff.Stone],
        [ball(0.17, 0.24, 0.17, x, 4.35, 3.9, 8), Stuff.Light],
        [rod(V(x, 4.55, 3.9), V(x, 5.4, 3.9), 0.025, 0.025, 4), Stuff.Rope],
      );
    }
  }
  return join(out);
}

// ---------------------------------------------------------------- homes, palms and lamps
/** A home built like a drum: staves bound with rope, and a roof of stretched hide that glows when the lamp is lit. */
export function drum() {
  const wall = (y: number) => 0.93 + 0.1 * (Math.abs(y - 0.5) / 0.6) ** 1.6,
    n = 18,
    out: Part[] = [
      [
        turned(
          Array.from({ length: 9 }, (_, i): [number, number] => [wall(-0.08 + (i / 8) * 1.18), -0.08 + (i / 8) * 1.18]),
          40,
        ),
        Stuff.Rosewood,
      ],
      [
        turned(
          [
            [0, 1.3],
            [0.4, 1.27],
            [0.8, 1.2],
            [1.05, 1.1],
            [1.075, 1.0],
            [1.05, 0.95],
          ].reverse() as [number, number][],
          40,
        ),
        Stuff.Hide,
        0.8,
      ],
      [hoop(1.075, 0.03, 1.0, 30, 5), Stuff.Brass],
      // A mast on the roof, for the strings of lamps.
      [rod(V(0, 1.27, 0), V(0, 2.06, 0), 0.02, 0.013, 8), Stuff.Rosewood],
      [hoop(0.05, 0.022, 1.3, 12, 6), Stuff.Brass],
      [ball(0.032, 0.032, 0.032, 0, 2.07, 0, 8), Stuff.Brass],
      [hoop(1.05, 0.028, 0.14, 30, 5), Stuff.Rope],
      [hoop(wall(0.52) + 0.012, 0.022, 0.52, 30, 5), Stuff.Rope],
      [hoop(wall(0.56) + 0.012, 0.022, 0.56, 30, 5), Stuff.Rope],
    ];
  for (let i = 0; i < n; i++) {
    const at = (k: number, r: number, y: number): THREE.Vector3 =>
      V(Math.sin((k / n) * 6.2832) * r, y, Math.cos((k / n) * 6.2832) * r);
    if (i < 2 || i > n - 3) continue; // nothing crosses the door
    out.push(
      [rod(at(i, 1.085, 0.98), at(i + 0.5, 1.03, 0.15), 0.011, 0.011, 4), Stuff.Rope],
      [rod(at(i + 0.5, 1.03, 0.15), at(i + 1, 1.085, 0.98), 0.011, 0.011, 4), Stuff.Rope],
    );
  }
  // A round-topped door under a small awning, and two windows.
  const door = new THREE.Shape();
  door.moveTo(-0.2, 0).lineTo(0.2, 0).lineTo(0.2, 0.46).absarc(0, 0.46, 0.2, 0, Math.PI);
  const frame = new THREE.Shape();
  frame.moveTo(-0.28, -0.05).lineTo(0.28, -0.05).lineTo(0.28, 0.46).absarc(0, 0.46, 0.28, 0, Math.PI);
  frame.holes.push(new THREE.Path(door.getPoints(10)));
  const awning = new THREE.PlaneGeometry(0.98, 0.52, 10, 4).rotateX(-Math.PI / 2),
    p = awning.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) + 0.26) / 0.52;
    p.setXYZ(
      i,
      p.getX(i),
      0.93 - t * 0.13 - 0.035 * Math.sin(t * Math.PI) - 0.02 * Math.cos(p.getX(i) * 13) * t,
      0.95 + t * 0.52,
    );
  }
  awning.computeVertexNormals();
  out.push(
    [slab(frame, 0.2, 0.015, 10).translate(0, 0, 0.96), Stuff.Rosewood, 0.35],
    [new THREE.ShapeGeometry(door).translate(0, 0, 0.975), Stuff.Light],
    [awning, Stuff.Paper],
    [rod(V(0.46, 0, 1.44), V(0.46, 0.83, 1.46), 0.014, 0.012, 6), Stuff.Rosewood],
    [rod(V(-0.46, 0, 1.44), V(-0.46, 0.83, 1.46), 0.014, 0.012, 6), Stuff.Rosewood],
    [box(0.72, 0.05, 0.4, 0, 0.0, 1.2), Stuff.Stone],
  );
  for (const s of [1, -1]) {
    const a = s * 1.15,
      put = (g: THREE.BufferGeometry) => g.translate(0, 0.56, wall(0.5) + 0.02).rotateY(a);
    out.push(
      [put(new THREE.CircleGeometry(0.12, 20)), Stuff.Light],
      [put(new THREE.TorusGeometry(0.13, 0.022, 5, 18)), Stuff.Brass],
    );
  }
  return join(out);
}
/** A date palm, about one unit tall. */
export function palm(rich: boolean) {
  const out: Part[] = [],
    fronds = rich ? 19 : 12,
    leaves = rich ? 11 : 8,
    lean = (t: number): Point => [Math.sin(t * 1.3) * 0.1, t * 0.8, Math.sin(t * 2.4) * 0.018];
  out.push(
    [
      pipe(
        Array.from({ length: 6 }, (_, i) => lean(-0.06 + i * 0.212)),
        (t) => 0.026 - t * 0.008 + 0.0028 * Math.abs(Math.sin(t * 34)) + 0.014 * Math.max(0, 1 - t * 9),
        rich ? 46 : 12,
        rich ? 9 : 6,
      ),
      Stuff.Bark,
    ],
    [ball(0.03, 0.045, 0.03, ...lean(0.985), 8), Stuff.Bark],
  );
  const top = V(...lean(1)),
    p: number[] = [],
    n: number[] = [],
    g: number[] = [];
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.39996,
      age = i / fronds, // the oldest hang lowest
      rise = 1.25 - age * 1.55,
      long = 0.33 + 0.07 * Math.sin(i * 5.1),
      dir = V(Math.sin(a), 0, Math.cos(a)),
      side = V(Math.cos(a), 0, -Math.sin(a)),
      at = (t: number) =>
        top
          .clone()
          .addScaledVector(dir, long * (Math.cos(rise * (1 - t * 0.5)) * t + 0.05 * t))
          .add(V(0, long * (Math.sin(rise) * t - (0.62 + age * 0.35) * t * t), 0));
    out.push([
      pipe(
        [0, 0.33, 0.66, 1].map((t): Point => at(t).toArray() as Point),
        (t) => 0.0042 * (1 - t * 0.8),
        rich ? 8 : 4,
        4,
      ),
      Stuff.Leaf,
      0.6,
    ]);
    for (let k = 1; k <= leaves; k++)
      for (const s of [1, -1]) {
        const t = 0.14 + (k / leaves) * 0.86,
          from = at(t),
          next = at(Math.min(1.02, t + 0.05)),
          fwd = next.clone().sub(from).normalize(),
          size = 0.135 * Math.sin(Math.min(1, t * 1.15) * 2.75 + 0.25) + 0.016,
          tip = from
            .clone()
            .addScaledVector(side, s * size * 0.82)
            .addScaledVector(fwd, size * 0.62)
            .add(V(0, -size * (0.32 + age * 0.4), 0)),
          mid = from
            .clone()
            .lerp(tip, 0.45)
            .add(V(0, size * 0.09, 0)),
          w = fwd.clone().multiplyScalar(rich ? 0.0105 : 0.015),
          up = V().crossVectors(tip.clone().sub(from), fwd).multiplyScalar(s).normalize();
        if (up.y < 0) up.negate();
        const corners = [from, mid.clone().add(w), mid.clone().sub(w), mid.clone().sub(w), mid.clone().add(w), tip];
        for (const [j, c] of corners.entries()) {
          p.push(...c.toArray());
          n.push(...up.toArray());
          g.push(0.5 + t * 0.7 + (j === 5 ? 0.25 : 0));
        }
      }
  }
  const leaf = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    .setAttribute('aGlow', new THREE.Float32BufferAttribute(g, 1));
  return join([...out, [leaf, Stuff.Leaf]]);
}
/** A lamp on a post bent like the stem of a note. */
export const lamp = () =>
  join([
    [
      pipe(
        [
          [0, -0.6, 0],
          [0, 2.4, 0],
          [0, 4.3, 0],
          [0.14, 4.85, 0],
          [0.6, 4.95, 0],
          [0.92, 4.6, 0],
        ],
        (t) => 0.085 - t * 0.045,
        26,
        8,
      ),
      Stuff.Brass,
    ],
    [
      turned(
        [
          [0.24, -0.3],
          [0.2, 0.12],
          [0.1, 0.3],
        ],
        12,
      ),
      Stuff.Brass,
    ],
    [
      turned(
        [
          [0, 4.62],
          [0.1, 4.58],
          [0.3, 4.36],
          [0.31, 4.32],
        ],
        14,
      ).translate(0.92, 0, 0),
      Stuff.Brass,
    ],
    [ball(0.17, 0.2, 0.17, 0.92, 4.24, 0, 12), Stuff.Light],
  ]);
/** Low lamps round the edge of a stage, set in a rim of brass. */
export function footlights(r: number, many = 28) {
  const out: Part[] = [[hoop(r, 0.2, 0.02, 150, 8), Stuff.Brass]];
  for (let i = 0; i < many; i++) {
    const a = (i / many) * 6.2832,
      g = turned(
        [
          [0.34, -0.1],
          [0.3, 0.34],
          [0.12, 0.5],
          [0, 0.52],
        ],
        12,
      );
    out.push(
      [g.translate(0, 0.05, r), Stuff.Brass],
      [
        new THREE.CircleGeometry(0.15, 10)
          .rotateY(Math.PI)
          .rotateX(0.35)
          .translate(0, 0.34, r - 0.31),
        Stuff.Light,
      ],
    );
    for (const [q] of out.slice(-2)) q.rotateY(a);
  }
  return join(out);
}
/** Stones round a fire. */
export function pit() {
  const out: Part[] = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571;
    out.push([
      new THREE.IcosahedronGeometry(1, 1)
        .scale(0.3 + 0.07 * Math.sin(i * 3), 0.24, 0.24)
        .rotateY(a)
        .translate(Math.sin(a) * 1.05, 0.1, Math.cos(a) * 1.05),
      Stuff.Stone,
      0.14,
    ]);
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256;
    out.push([
      rod(
        V(Math.sin(a) * 0.75, 0.06, Math.cos(a) * 0.75),
        V(Math.sin(a) * -0.08, 0.5, Math.cos(a) * -0.08),
        0.1,
        0.07,
        7,
      ),
      Stuff.Rosewood,
      0.6,
    ]);
  }
  return join(out);
}
/** What carries the visitor: a spinning record, a still middle to stand on, a rail, and a small horn that leads the way. */
export function turntable() {
  const S = 3.4,
    out: Part[] = [
      [
        turned(
          [
            [1.24, 0.1],
            [1.3, 0.115],
            [3.3, 0.1],
            [3.36, 0.06],
            [3.36, 0],
            [3.3, -0.05],
            [1, -0.08],
          ].reverse() as [number, number][],
          96,
        ),
        Stuff.Vinyl,
        0,
        1,
      ],
      [
        turned(
          [
            [0, 0.17],
            [1.12, 0.17],
            [1.16, 0.15],
            [1.16, 0.02],
          ].reverse() as [number, number][],
          56,
        ),
        Stuff.Paper,
      ],
      [hoop(1.18, 0.05, 0.13, 56), Stuff.Brass],
      [hoop(3.38, 0.045, 0.03, 110), Stuff.Brass, 0, 1],
      // Under it, a bowl that throws the sound at the ground.
      [
        turned(
          [
            [0.1, -0.95],
            [0.5, -0.85],
            [0.95, -0.5],
            [1.35, -0.1],
          ],
          40,
        ),
        Stuff.Brass,
      ],
      [ball(0.42, 0.1, 0.42, 0, -0.9, 0, 16), Stuff.Light],
    ],
    rail: Point[] = [
      [1.0, 0.1, -0.35],
      [1.02, 0.7, -0.25],
      [0.95, 1.2, 0.1],
      [0.6, 1.32, 0.68],
      [0, 1.35, 0.9],
      [-0.6, 1.32, 0.68],
      [-0.95, 1.2, 0.1],
      [-1.02, 0.7, -0.25],
      [-1.0, 0.1, -0.35],
    ];
  out.push([pipe(rail, () => 0.042, 60, 10), Stuff.Brass]);
  for (const s of [1, 0, -1])
    out.push([rod(V(s * 0.68, 0.12, s ? 0.72 : 0.98), V(s * 0.6, 1.32, s ? 0.68 : 0.9), 0.03, 0.026, 8), Stuff.Brass]);
  out.push([
    pipe(
      [
        [0.72, 0.15, 0.82],
        [0.95, 0.75, 1.0],
        [0.98, 1.25, 1.15],
        [0.95, 1.6, 1.5],
        [0.95, 1.68, 2.15],
      ],
      (t) => 0.05 + t * 0.04 + Math.max(0, t - 0.42) ** 2.4 * 2.1,
      40,
      24,
    ),
    Stuff.Brass,
  ]);
  const g = join(out);
  return g.scale(1 / S, 1 / S, 1 / S);
}

// ---------------------------------------------------------------- how it all looks
const VERTEX = /* glsl */ `
attribute vec3 aK; varying vec3 vN, vL, vW, vP, vTint, vTrim; varying vec3 vK; varying float vSeed;
#ifdef CARRIED
uniform vec3 uTint, uTrim;
#else
attribute vec4 aA, aB; attribute vec3 aC, aT; // aA: place and turn. aB: size, lean, own number, whether y is measured from the ground
#endif
void main(){
  vec3 q = position, m = normal; vK = aK; vL = normal; int stuff = int(aK.x + .5);
#ifdef CARRIED
  if (aK.z > .5){ float a = uTime * -1.9, k = cos(a), l = sin(a); q.xz = mat2(k, l, -l, k) * q.xz; m.xz = mat2(k, l, -l, k) * m.xz; }
  vP = position * 3.4; vSeed = .3; vTint = uTint; vTrim = uTrim; vec4 w = modelMatrix * vec4(q, 1.); vN = normalize(mat3(modelMatrix) * m); vW = w.xyz;
#else
  float size = aB.x, c = cos(aA.w), s = sin(aA.w), k = cos(aB.y), l = -sin(aB.y); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 at = aA.xyz; if (aB.w > .5) at.y += land(at.xz);
  if (stuff == ${Stuff.Wire}){ float far = distance(at + R * q * size, cameraPosition); q += m * max(far * .00062 - aK.z * size, 0.) / size; q.x += sin(uTime * 31. + position.y * .2 + position.x * 9.) * aK.y * .05 * (.4 + .6 * sin(uTime * .9 + position.x * 5.)); } // never thinner than a line can be drawn
  vP = position * size; q.yz = mat2(k, l, -l, k) * q.yz; m.yz = mat2(k, l, -l, k) * m.yz; vec3 w = R * q * size;
  if (stuff == ${Stuff.Leaf}){ float gust = .5 + .5 * sin(uTime * .8 + at.x * .04 + at.z * .05); w.xz += WIND * aK.y * size * (.012 + .022 * gust); w.y += aK.y * size * .010 * sin(uTime * 2.6 + position.x * 21. + position.z * 17. + aB.z * 30.); }
  vSeed = aB.z; vTint = aC; vTrim = aT; vN = normalize(R * m); vW = at + w;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const FRAGMENT = /* glsl */ `
varying vec3 vN, vL, vW, vP, vTint, vTrim; varying vec3 vK; varying float vSeed;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), l = normalize(vL); int stuff = int(vK.x + .5); if (dot(n, rd) > 0.){ n = -n; }
  vec3 k3 = abs(l); vec2 u = k3.y > .7 ? vP.xz : k3.x > k3.z ? vP.zy : vP.xy; float near = exp(-dist * .02), high = vW.y - land(vW.xz), glow = clamp(vK.y, 0., 1.);
  vec4 d1 = texture2D(uDetail, u * .055 + vSeed), d2 = texture2D(uDetail, u * .37), d3 = texture2D(uDetail, u * 1.7);
  vec3 t = k3.y > .7 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), n) + 1e-4), b = cross(n, t), a = vTint, f0 = vec3(.03); float rough = .6, bump = .3, through = 0., open = mix(.42, 1., smoothstep(0., 2.6, high)), dusty = .5;
  if (stuff == ${Stuff.Plaster}){ // lime over brick, streaked by old rain and worn through near the ground
    float streak = texture2D(uDetail, u * vec2(.31, .018) + vSeed).r, worn = smoothstep(.60, .74, d1.r * .6 + d2.r * .4 + smoothstep(2.4, 0., high) * .16); a *= (.80 + .30 * d1.r) * (.86 + .22 * streak); a = mix(a, vTint * vec3(.52, .40, .38) * (.7 + .5 * d2.g), worn * .5); bump = .55; }
  else if (stuff == ${Stuff.Ivory}){ a = vec3(.47, .395, .32) * (.86 + .22 * texture2D(uDetail, u * vec2(.9, .05)).r) * (.92 + .12 * d2.r); rough = .22; f0 = vec3(.05); bump = .06; }
  else if (stuff == ${Stuff.Brass}){ float old = smoothstep(.56, .80, d1.r * .7 + d2.r * .3 + smoothstep(5., 0., high) * .20 * OLD); a = mix(vec3(.10, .055, .018), vec3(.050, .092, .082), old); f0 = mix(vec3(.80, .50, .20), vec3(.10, .12, .10), old * .85); rough = mix(.16 + .14 * d2.r, .7, old); bump = .10 + .3 * old; }
  else if (stuff == ${Stuff.Lacquer}){ a = vec3(.0120, .0085, .0115); f0 = vec3(.055); rough = .07; bump = .015; }
  else if (stuff == ${Stuff.Top} || stuff == ${Stuff.Rosewood}){
    bool pale = stuff == ${Stuff.Top} && l.z > .6; vec2 g = k3.y > .7 ? vP.zx : vec2(k3.x > k3.z ? vP.z : vP.x, vP.y); float warp = (texture2D(uDetail, g * vec2(.012, .004) + vSeed).r - .5) * 5.;
    float x = g.x * (pale ? 2.1 : 1.0) + warp, w = fwidth(x), line = pow(fract(x), 2.) * smoothstep(.7, .2, w) + .33 * (1. - smoothstep(.7, .2, w)), pore = texture2D(uDetail, g * vec2(1.6, .07)).g, wave = texture2D(uDetail, g * vec2(.03, .11)).r;
    a = pale ? mix(vec3(.46, .245, .095), vec3(.29, .125, .042), line * .75) * (.84 + .26 * wave) : mix(vec3(.150, .058, .036), vec3(.040, .015, .014), line * .8) * (.72 + .55 * wave); a *= .82 + .32 * pore;
    if (stuff == ${Stuff.Top} && pale) a *= mix(.55, 1., smoothstep(9.8 * SIZE, 7.4 * SIZE, length((vP.xy - vec2(0., 8. * SIZE)) * vec2(.98, .62)))); // darker toward the edge
    f0 = vec3(.045); rough = .24 + .2 * pore; bump = .10; }
  else if (stuff == ${Stuff.Tile}){ float x = u.x * 2.3, w = fwidth(x), row = fract((k3.y > .7 ? vP.z : vP.y) * 1.25); vec2 id = floor(vec2(x, (k3.y > .7 ? vP.z : vP.y) * 1.25)); float r = hash13(vec3(id, vSeed)); if (l.y > .2) n = normalize(n + t * cos(x * 6.283) * .75 * smoothstep(.6, .15, w)); a = mix(vTrim * .62, vTrim * 1.25, r) * (.72 + .5 * d2.r) * mix(1., .55 + .45 * smoothstep(0., .16, row), smoothstep(.6, .15, w)); bump = .4; }
  else if (stuff == ${Stuff.Steel}){ a = vec3(.05); f0 = vec3(.52, .50, .53) * (.84 + .2 * texture2D(uDetail, vec2(u.x * .5, u.y * .02)).r); rough = .20 + .10 * d2.r; bump = .05; }
  else if (stuff == ${Stuff.Leaf}){ a = vTint * (.65 + .6 * hash13(floor(vP * 3.))) * mix(1.15, .75, d2.r); through = .8; f0 = vec3(.04); rough = .45; bump = 0.; dusty = .35; }
  else if (stuff == ${Stuff.Wire}){ a = vec3(.10, .08, .06); f0 = vec3(.80, .62, .42); rough = .3; bump = 0.; open = 1.; }
  else if (stuff == ${Stuff.Hide}){ a = vec3(.40, .285, .215) * (.74 + .42 * d1.r) * (.9 + .2 * d3.g); a = mix(a, vTrim, smoothstep(.02, .0, abs(length(vP.xz) / SIZE - .74) - .035) * .75); through = .35; bump = .22; }
  else if (stuff == ${Stuff.Rope}){ a = vec3(.27, .185, .125) * (.6 + .7 * d2.g); bump = .8; rough = .9; }
  else if (stuff == ${Stuff.Stone}){ a = mix(vec3(.115, .066, .076), vec3(.25, .160, .150), d1.r) * (.7 + .5 * d2.g); bump = .7; dusty = .15; }
  else if (stuff == ${Stuff.Bark}){ float x = vP.y * 2.6 + d1.r * .5 + d2.r * .25, w = fwidth(x), scar = mix(.5, smoothstep(0., .3, fract(x)) * smoothstep(1., .75, fract(x)), smoothstep(.8, .3, w)); a = mix(vec3(.060, .036, .030), vec3(.215, .145, .110), scar * (.45 + .75 * d2.g)); bump = .7; rough = .9; }
  else if (stuff == ${Stuff.Vinyl}){ a = vec3(.0125, .010, .013); f0 = vec3(.05); rough = .12; bump = 0.; dusty = 0.; }
  else if (stuff == ${Stuff.Paper}){ float r = length(vP.xz); a = vTrim * (.8 + .3 * d2.r); 
#ifdef CARRIED
    a = mix(a, vec3(.60, .47, .34), smoothstep(.03, .015, abs(r - .98)) + smoothstep(.03, .015, abs(r - .52))); dusty = .15;
#else
    a = mix(a, vec3(.55, .42, .32), step(.5, fract(vP.x * .85)) * .85); through = .4;
#endif
  }
  n = normalize(n + (t * (d3.b - .5 + (d2.b - .5) * .7) + b * (d3.a - .5 + (d2.a - .5) * .7)) * bump * 1.6 * near);
  a = mix(a, DUST * .92, clamp(max(n.y, 0.) * smoothstep(.40, .72, d1.r) * .75 + smoothstep(1.7, 0., high + (d2.r - .5) * 1.4) * .7, 0., .85) * dusty * (1. - glow)); // sand gathers on whatever is level
  float sun = sunlit(vW, n, dist), lit = max(dot(n, uSunDir), 0.) * sun, graze = pow(clamp(1. + dot(n, rd), 0., 1.), 4.5); vec3 r = reflect(rd, n), shine = f0 + (vec3(max(1. - rough, .04)) - f0) * max(graze, 0.) * step(f0.r, 1.);
  vec3 c = a * (SUNC * lit + ambient(n) * open);
  c += a * SUNC * through * max(dot(-n, uSunDir), 0.) * sun * vec3(1., .80, .55); // light through a leaf or a skin
  c += around(r, rough * .6) * shine * open * mix(1., .72, step(.4, f0.r)); float tight = mix(420., 14., sqrt(rough)); c += SUNC * f0 * pow(max(dot(r, uSunDir), 0.), tight) * mix(5., .7, sqrt(rough)) * sun;
  if (stuff == ${Stuff.Vinyl}){ vec2 o = normalize(vP.xz + 1e-4); float rr = length(vP.xz), x = rr * 26., g = sin(x * 6.283) * smoothstep(.45, .1, fwidth(x)), gap = smoothstep(.05, .02, abs(fract(rr * 2.1) - .5)); vec2 w2 = normalize(vW.xz - uGuest.xy + 1e-4); vec3 tt = vec3(-w2.y, 0., w2.x), h = normalize(uSunDir - rd); float edge = pow(sqrt(max(1. - square(dot(tt, h)), 0.)), 260.) * max(n.y, 0.); c += SUNC * edge * (.22 + .10 * g) * sun * (1. - .8 * gap); c += around(vec3(r.x, abs(r.y), r.z), .1) * (.05 + .06 * g) * max(n.y, 0.); }
  c += (a + .01) * vec3(1., .50, .20) * glow * GLOWS * (.94 + .06 * sin(uTime * 5. + vSeed * 40.)); // lamplight
  if (stuff == ${Stuff.Light}) c = vec3(1., .43, .125) * (1.05 + .5 * d2.r) * (.94 + .06 * sin(uTime * 4. + vSeed * 40. + floor(vP.x)));
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`.replace('varying vec3 vN', 'uniform vec3 uGuest; varying vec3 vN');

export interface Prop {
  x: number;
  z: number;
  /** Measured from the ground, or from zero when flat is set. */
  y?: number;
  flat?: boolean;
  size: number;
  turn?: number;
  /** Tipped back by this much. */
  lean?: number;
  tint?: THREE.Color;
  trim?: THREE.Color;
}
const PLAIN = new THREE.Color(0.3, 0.2, 0.18);
/** Put copies of a shape on the ground, shadows and all. */
export function stand(
  ground: Ground,
  LAND: string,
  shape: THREE.BufferGeometry,
  props: Prop[],
  defines: Record<string, string> = {},
) {
  const g = new THREE.InstancedBufferGeometry(),
    put = (name: string, size: number, get: (p: Prop, i: number) => number[]) =>
      g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(props.flatMap(get)), size));
  for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]);
  put('aA', 4, (p) => [p.x, p.y ?? 0, p.z, p.turn ?? 0]);
  put('aB', 4, (p, i) => [p.size, p.lean ?? 0, (i * 0.618) % 1, p.flat ? 0 : 1]);
  put('aC', 3, (p) => (p.tint ?? PLAIN).toArray());
  put('aT', 3, (p) => (p.trim ?? PLAIN).toArray());
  g.instanceCount = props.length;
  const mesh = new THREE.Mesh(
    g,
    ground.material(
      { vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT },
      { side: THREE.DoubleSide },
      { OLD: '1.', SIZE: '1.', GLOWS: '2.4', ...defines },
    ),
  );
  mesh.frustumCulled = false;
  ground.scene.add(mesh);
  ground.shadows?.cast(mesh);
  return mesh;
}
/** The same surfaces for something that is moved as a whole. */
export function carried(ground: Ground, LAND: string, tint: THREE.Color, trim: THREE.Color) {
  const m = ground.material(
    { vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT },
    { side: THREE.DoubleSide },
    { CARRIED: 1, OLD: '0.', SIZE: '1.', GLOWS: '2.4' },
  );
  m.uniforms = { ...ground.uniforms, uTint: { value: tint }, uTrim: { value: trim } };
  return m;
}
