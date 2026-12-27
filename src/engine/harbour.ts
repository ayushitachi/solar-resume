// What the people of Srishti build, all of it in metres: the visitor's ship, the canoes that fish, the rafts they live on
// and their huts, and what stands inside each of the four great drops. Waterlines are at 0, and everything heads for +z.
import * as THREE from 'three';
import { Kit, Of } from './joinery';
import { V } from './models';

const { sin, cos, PI, sqrt, abs, max, min } = Math;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Hull {
  long: number;
  /** Half its width in the middle. */
  wide: number;
  deep: number;
  /** Height of the side in the middle, and how much more there is at the front and the back. */
  side: number;
  bow: number;
  stern: number;
  /** How far the front leans out over the water. */
  rake: number;
  /** How wide the back is, as a share of the middle. */
  square: number;
}
/** The surface of a hull. u runs from the back to the front, and v from the keel to the rail. */
function hull({ long, wide, deep, side, bow, stern, rake, square }: Hull) {
  const beam = (u: number) =>
      u < 0.45
        ? wide * mix(square, 1, sin((u / 0.45) * PI * 0.5) ** 0.8)
        : wide * max(0, cos(((u - 0.45) / 0.55) * PI * 0.5)) ** 0.72,
    rail = (u: number) => side + bow * max(0, (u - 0.5) * 2) ** 2.4 + stern * max(0, (0.42 - u) / 0.42) ** 1.8,
    keel = (u: number) => -deep * (1 - max(0, (u - 0.62) / 0.38) ** 2.2 * 0.75 - max(0, (0.2 - u) / 0.2) ** 2 * 0.45);
  const at = (u: number, v: number, s: number, inset = 0) => {
    const a = (v * PI) / 2,
      k = keel(u),
      top = rail(u),
      y = top - (top - k) * max(0, cos(a)) ** 1.25,
      up = max(0, y - k) / max(1e-6, top - k),
      x = max(0, (beam(u) - inset) * sin(a) ** 0.78 * mix(1, 0.93, max(0, up - 0.7) / 0.3)),
      z = (u - 0.5) * long + rake * max(0, (u - 0.6) / 0.4) ** 1.5 * up ** 1.3 - 0.06 * long * (1 - u) ** 6 * (1 - up);
    return V(s * x, y, z);
  };
  /** Where v is for a height at u. */
  const level = (u: number, y: number) =>
    (Math.acos(min(1, max(0, (rail(u) - y) / (rail(u) - keel(u)))) ** 0.8) * 2) / PI;
  return { at, beam, rail, keel, level };
}
/** Skin, inner skin, rail and rubbing strakes. */
function shell(k: Kit, h: ReturnType<typeof hull>, long: number, floor: (u: number) => number, thick: number) {
  for (const s of [1, -1]) {
    const uv = (u: number, v: number): [number, number] => [u * long, v * 3.4],
      way = (u: number) => (s > 0 ? u : 1 - u);
    k.sheet((u, v) => h.at(way(u), v, s), 44, 12, Of.Planks, { uv: (u, v) => uv(way(u), v) });
    k.sheet((u, v) => h.at(way(1 - u), mix(h.level(way(1 - u), floor(way(1 - u))), 1, v), s, thick), 40, 2, Of.Planks, {
      open: 0.55,
      uv: (u, v) => uv(way(1 - u), v * 0.3),
    });
    const line = (v: number, out: number, n = 15) =>
      Array.from({ length: n }, (_, i) => {
        const p = h.at((i / (n - 1)) * 0.995, v, s);
        p.x += s * out;
        return p;
      });
    k.tube(line(1, -thick * 0.4), thick * 0.72, Of.Beam, 7);
    k.tube(line(0.83, 0.02), thick * 0.42, Of.Paint, 5);
    k.tube(line(0.72, 0.02), thick * 0.3, Of.Beam, 5);
  }
  // The back, planked across.
  k.sheet((u, v) => h.at(0, v, 1).multiply(V(mix(1, -1, u), 1, 1)), 6, 10, Of.Planks, {
    uv: (u, v) => [u * h.beam(0) * 2, v * 3],
  });
}
/** A lateen sail: one long edge on its yard, and a belly full of wind. a is the low front corner, b the peak. */
function lateen(k: Kit, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, belly: number) {
  const long = a.distanceTo(b),
    leech = b.distanceTo(c);
  k.sheet(
    (u, v) => {
      const p = a.clone().addScaledVector(b.clone().sub(a).lerp(c.clone().sub(a), v), u);
      p.x += belly * sin(PI * v ** 0.85) * u ** 0.8 * (1.15 - 0.4 * u) + belly * 0.18 * v * u;
      p.addScaledVector(V(0, -0.35, 0.94), 0.05 * long * sin(PI * v) * max(0, u - 0.6) * -1.4); // the back edge is cut hollow
      return p;
    },
    26,
    20,
    Of.Canvas,
    { flex: (u, v) => sin(PI * v) * u, uv: (u, v) => [(v - 0.5) * leech * u, u * long * 0.92] },
  );
  // A rope sewn into the edges.
  k.tube(
    [
      c,
      c
        .clone()
        .lerp(b, 0.5)
        .add(V(belly * 0.12, 0, 0.05 * long * 0.5)),
      b,
    ],
    0.035,
    Of.Rope,
    4,
  );
  k.tube([a, c], 0.035, Of.Rope, 4);
}
/** A lamp in a copper cage. */
export function lantern(k: Kit, at: THREE.Vector3, s = 1) {
  k.lathe(
    [
      [0.02, -0.2 * s],
      [0.15 * s, -0.15 * s],
      [0.17 * s, 0],
      [0.12 * s, 0.16 * s],
      [0.02, 0.18 * s],
    ],
    at,
    Of.Lamp,
    8,
  );
  k.lathe(
    [
      [0.24 * s, 0.15 * s],
      [0.14 * s, 0.26 * s],
      [0.04 * s, 0.4 * s],
      [0.01, 0.42 * s],
    ],
    at,
    Of.Copper,
    9,
  );
  k.lathe(
    [
      [0.01, -0.28 * s],
      [0.18 * s, -0.24 * s],
      [0.18 * s, -0.17 * s],
    ],
    at,
    Of.Copper,
    9,
  );
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.4,
      x = cos(a) * 0.19 * s,
      z = sin(a) * 0.19 * s;
    k.tube([at.clone().add(V(x, -0.2 * s, z)), at.clone().add(V(x, 0.2 * s, z))], 0.014 * s, Of.Copper, 3);
  }
}
const coil = (k: Kit, at: THREE.Vector3, r: number, turns = 3) => {
  for (let i = 0; i < turns; i++)
    k.tube(
      Array.from({ length: 9 }, (_, j) => {
        const a = j * 0.785;
        return V(at.x + cos(a) * r * (1 - i * 0.06), at.y + 0.05 + i * 0.085, at.z + sin(a) * r * (1 - i * 0.06));
      }),
      0.048,
      Of.Rope,
      5,
      { open: 0.7 },
    );
};
const barrel = (k: Kit, at: THREE.Vector3, s = 1) => {
  k.lathe(
    [
      [0.01, 0.9 * s],
      [0.3 * s, 0.9 * s],
      [0.4 * s, 0.45 * s],
      [0.31 * s, 0],
      [0.01, 0],
    ],
    at,
    Of.Beam,
    12,
    { open: 0.8 },
  );
  for (const y of [0.2, 0.7])
    k.lathe(
      [
        [0.375 * s, y * s - 0.03],
        [0.385 * s, y * s + 0.03],
      ],
      at,
      Of.Copper,
      12,
    );
};
/** An earthen jar. */
const jar = (k: Kit, at: THREE.Vector3, s = 1) =>
  k.lathe(
    [
      [0.02, 0],
      [0.2, 0.02],
      [0.36, 0.28],
      [0.3, 0.5],
      [0.15, 0.6],
      [0.2, 0.68],
      [0.15, 0.68],
    ].map(([x, y]) => [x * s, y * s]),
    at,
    Of.Paint,
    12,
    { open: 0.85 },
  );
const crate = (k: Kit, at: THREE.Vector3, s: number, turn: number) => {
  const d = V(sin(turn), 0, cos(turn)).multiplyScalar(s / 2);
  k.board(
    at
      .clone()
      .sub(d)
      .setY(at.y + s * 0.36),
    at
      .clone()
      .add(d)
      .setY(at.y + s * 0.36),
    s * 0.9,
    s * 0.72,
    Of.Planks,
    { open: 0.8 },
  );
};

/** Where the visitor stands on their ship: at the back, behind the rail. */
export const HELM = V(0, 2.12, -7.1);
/** Where the middle of the emblem is on the sail, along and across the cloth. */
export const EMBLEM = 'vec2(-.3, 11.2)';
/** The visitor's ship: a two-masted dhow, as built by hand on the Malabar coast. */
export function dhow(fine: number) {
  const k = new Kit(fine),
    long = 20,
    h = hull({ long, wide: 2.75, deep: 1.35, side: 1.75, bow: 1.9, stern: 1.45, rake: 3.4, square: 0.62 }),
    z = (u: number) => (u - 0.5) * long,
    u = (zz: number) => zz / long + 0.5,
    HIGH = HELM.y,
    LOW = 0.95,
    floor = (q: number) => (z(q) < -4.6 ? HIGH - 0.15 : z(q) > 6.4 ? 1.9 : LOW);
  shell(k, h, long, floor, 0.17);
  // Decks. Boards run from the back to the front.
  const deck = (from: number, to: number, y: number) =>
    k.sheet(
      (a, b) => {
        const zz = mix(to, from, a),
          q = u(zz),
          x = h.at(q, h.level(q, y), 1, 0.12).x;
        return V(mix(-x, x, b), y + 0.05 * sin(b * PI), zz);
      },
      14,
      4,
      Of.Planks,
      { uv: (a, b) => [mix(to, from, a), (b - 0.5) * h.at(u(mix(to, from, a)), 0.9, 1).x * 2], open: 0.86 },
    );
  deck(-9.85, -4.6, HIGH);
  deck(-4.6, 6.4, LOW);
  deck(6.4, 9.4, 1.95);
  // The step up to the helm, with a door under it, and the smaller one at the front.
  const wall = (zz: number, y0: number, y1: number, face: number) => {
    const x = h.at(u(zz), h.level(u(zz), y1), 1, 0.1).x;
    k.sheet((a, b) => V(mix(-x, x, a) * face, mix(y0, y1, b), zz), 1, 1, Of.Planks, {
      open: 0.7,
      uv: (a, b) => [mix(y0, y1, b), mix(-x, x, a)],
    });
    k.board(V(-x, y1, zz), V(x, y1, zz), 0.24, 0.14, Of.Beam);
  };
  wall(-4.6, LOW, HIGH, 1);
  wall(6.4, LOW, 1.95, -1);
  k.board(V(0.75, LOW + 0.5, -4.54), V(1.55, LOW + 0.5, -4.54), 0.95, 0.05, Of.Room, { up: V(0, 0, 1) });
  for (const [x0, x1, y] of [
    [0.68, 1.62, LOW + 1.0],
    [0.68, 1.62, LOW + 0.03],
  ])
    k.board(V(x0, y, -4.5), V(x1, y, -4.5), 0.1, 0.1, Of.Paint);
  for (const x of [0.7, 1.15, 1.6])
    k.board(V(x, LOW, -4.5), V(x, LOW + 1, -4.5), 0.08, 0.08, Of.Paint, { up: V(0, 0, 1) });
  for (let i = 0; i < 4; i++)
    k.board(
      V(-1.75, LOW + 0.24 + i * 0.27, -3.75 - i * 0.24),
      V(-0.75, LOW + 0.24 + i * 0.27, -3.75 - i * 0.24),
      0.3,
      0.07,
      Of.Planks,
    );
  // Rails round the helm on turned posts.
  for (const s of [1, -1]) {
    const post = (zz: number) => h.at(u(zz), 1, s, 0.12),
      top: THREE.Vector3[] = [];
    for (let zz = -9.7; zz < -4.5; zz += 0.86) {
      const p = post(zz);
      top.push(p.clone().add(V(0, 0.62, 0)));
      k.tube([p, top[top.length - 1]], 0.045, Of.Beam, 5);
    }
    k.tube(top, 0.065, Of.Paint, 6);
    // Ribs show along the inside of the low deck.
    for (let zz = -4; zz < 6.2; zz += 0.95) {
      const q = u(zz),
        a = h.level(q, LOW);
      k.tube([h.at(q, a, s, 0.2), h.at(q, mix(a, 1, 0.5), s, 0.2), h.at(q, 1, s, 0.2)], 0.065, Of.Beam, 4, {
        open: 0.6,
      });
    }
  }
  {
    const x = h.at(0, 1, 1, 0.12);
    k.tube(
      [
        x.clone().add(V(0, 0.62, 0.05)),
        x
          .clone()
          .multiply(V(-1, 1, 1))
          .add(V(0, 0.62, 0.05)),
      ],
      0.065,
      Of.Paint,
      6,
    );
    for (const i of [-0.6, -0.2, 0.2, 0.6])
      k.tube([V(x.x * i, x.y, x.z), V(x.x * i, x.y + 0.62, x.z + 0.05)], 0.045, Of.Beam, 5);
  }
  // The tiller comes over the back, to the visitor's hand.
  k.tube([V(0.1, 2.75, -9.9), V(0.32, 3.05, -8.6), V(0.42, 3.12, -7.2)], (t) => mix(0.09, 0.05, t), Of.Beam, 7);
  k.board(V(0, 2.9, -10.45), V(0, -1.2, -10.05), 0.9, 0.12, Of.Planks, { up: V(1, 0, 0) });
  // The stem goes on past the rail and curls over. Copper covers its head.
  const stem = h.at(0.995, 1, 1).setX(0);
  k.tube(
    [
      h.at(0.99, 0.05, 1).setX(0),
      h
        .at(0.99, 0.5, 1)
        .setX(0)
        .add(V(0, 0, 0.1)),
      stem.clone().add(V(0, 0.25, 0.25)),
      stem.clone().add(V(0, 1.25, 0.95)),
    ],
    (t) => mix(0.2, 0.14, t),
    Of.Beam,
    8,
  );
  k.lathe(
    [
      [0.02, -0.28],
      [0.19, -0.2],
      [0.24, 0],
      [0.18, 0.2],
      [0.06, 0.34],
      [0.01, 0.5],
    ],
    stem.clone().add(V(0, 1.42, 1.02)),
    Of.Copper,
    12,
  );
  // Masts lean toward the front. Yards cross them on a slant.
  const foot = V(0, LOW - 0.1, 1.5),
    head = V(0, 13.8, 2.9),
    back = V(0, HIGH, -4.9),
    top2 = V(0, 9.6, -4.3);
  k.tube([foot, head], (t) => mix(0.2, 0.1, t), Of.Beam, 10);
  k.tube([back, top2], (t) => mix(0.14, 0.075, t), Of.Beam, 9);
  const tack = V(-0.24, 3.5, 9.6),
    peak = V(-0.24, 17.4, -2.6),
    clew = V(0.75, 3.7, -2.9),
    along = (t: number) => tack.clone().lerp(peak, t);
  k.tube([along(-0.05), along(1.03)], (t) => 0.06 + 0.07 * sin(PI * min(1, max(0, t))), Of.Beam, 8);
  lateen(k, along(0.01).add(V(0.08, -0.1, 0)), along(0.985).add(V(0.08, -0.12, 0)), clew, 2.5);
  for (let i = 1; i < 17; i++)
    k.lathe(
      [
        [0.15, -0.05],
        [0.17, 0],
        [0.15, 0.05],
      ],
      along(i / 17),
      Of.Rope,
      6,
    );
  // The small sail is rolled up on its yard.
  const a2 = V(0.2, 4.7, -2.2),
    b2 = V(0.2, 11.2, -8.6),
    roll = (t: number) => a2.clone().lerp(b2, t);
  k.tube([roll(-0.04), roll(1.04)], 0.07, Of.Beam, 7);
  k.tube(
    Array.from({ length: 15 }, (_, i) => roll(0.03 + (i / 14) * 0.92).add(V(0.02, -0.17 - 0.05 * (i % 2), -0.05))),
    (t) => 0.05 + 0.15 * sin(PI * min(1, max(0, t))) ** 0.5 + 0.025 * sin(t * 88),
    Of.Canvas,
    8,
  );
  // Rigging: shrouds, stays, halyards and the sheet.
  const cord = (a: THREE.Vector3, b: THREE.Vector3, r = 0.022, sag = 0) =>
    k.tube(
      sag
        ? [
            a,
            a
              .clone()
              .lerp(b, 0.5)
              .add(V(0, -sag, 0)),
            b,
          ]
        : [a, b],
      r,
      Of.Rope,
      4,
    );
  for (const s of [1, -1]) {
    for (const zz of [-0.6, 0.6, 2.2]) cord(h.at(u(zz), 1, s), head.clone().add(V(s * 0.06, -0.7, 0)), 0.028);
    for (const zz of [-6, -5.2]) cord(h.at(u(zz), 1, s), top2.clone().add(V(0, -0.4, 0)));
  }
  cord(stem.clone().add(V(0, 0.4, 0.3)), head.clone().add(V(0, -0.2, 0)), 0.028);
  cord(head, along(0.56), 0.03);
  cord(head, top2, 0.02, 0.35);
  cord(tack, stem.clone().add(V(0, 0.3, 0.2)));
  cord(clew, V(1.75, 2.95, -4.9), 0.03, 0.1);
  cord(peak, V(0.3, 3.4, -9.8), 0.018, 0.5);
  // A long pennant at the masthead.
  k.sheet(
    (p, q) => head.clone().add(V(0.1 * sin(p * 9) * p, 0.35 + mix(0.22, -0.22, q) * (1 - p) - 0.25 * p, 0.1 + p * 2.6)),
    14,
    2,
    Of.Paint,
    { flex: (p) => p * 2.4 },
  );
  // What a ship carries.
  k.board(V(-0.95, LOW + 0.2, 4), V(-0.95 + 1.9, LOW + 0.2, 4), 1.7, 0.36, Of.Planks);
  for (const x of [-0.45, 0, 0.45]) k.board(V(x, LOW + 0.41, 3.2), V(x, LOW + 0.41, 4.8), 0.1, 0.07, Of.Beam);
  barrel(k, V(1.7, LOW, -3.7));
  barrel(k, V(1.95, LOW, -2.85), 0.9);
  jar(k, V(-1.9, LOW, -2.2), 1.15);
  jar(k, V(-2.05, LOW, -1.45), 0.9);
  crate(k, V(1.75, LOW, 0.2), 0.95, 0.3);
  crate(k, V(1.7, LOW + 0.69, 0.15), 0.6, 0.9);
  coil(k, V(-1.6, LOW, 1.2), 0.42, 4);
  coil(k, V(0.9, HIGH, -9), 0.36);
  coil(k, V(-0.4, 1.95, 7.3), 0.4, 4);
  for (const s of [1, -1]) {
    const p = h.at(0.01, 1, s, 0.1);
    k.tube([p, p.clone().add(V(0, 1.6, -0.35))], 0.06, Of.Copper, 6);
    lantern(k, p.clone().add(V(0, 1.95, -0.4)), 1.35);
  }
  k.tube([stem.clone().add(V(0, 0.5, 0.4)), stem.clone().add(V(0, 0.45, 1.5))], 0.04, Of.Copper, 5);
  lantern(k, stem.clone().add(V(0, 0.05, 1.5)), 1.1);
  return k.done();
}
/** Height of the boards inside a canoe, above its waterline. */
export const BILGE = 0.16;

/** A fishing canoe that turns up at both ends, with one patched sail. sail: false for one that lies still. */
export function vallam(sail: boolean, fine: number) {
  const k = new Kit(fine),
    long = 9,
    h = hull({ long, wide: 0.92, deep: 0.42, side: 0.62, bow: 1.5, stern: 1.25, rake: 1.3, square: 0.16 });
  for (const s of [1, -1]) {
    const way = (u: number) => (s > 0 ? u : 1 - u);
    k.sheet((u, v) => h.at(way(u), v, s), 26, 7, Of.Planks, { uv: (u, v) => [way(u) * long, v * 1.3] });
    k.sheet((u, v) => h.at(way(1 - u), v, s, 0.07), 22, 5, Of.Planks, {
      uv: (u, v) => [way(1 - u) * long, v * 1.3],
      open: 0.5,
    });
    const line = (v: number) => Array.from({ length: 11 }, (_, i) => h.at((i / 10) * 0.99, v, s));
    k.tube(line(1), 0.055, Of.Beam, 5);
    k.tube(line(0.8), 0.03, Of.Paint, 4);
  }
  // Boards in the bottom, high enough to keep feet dry.
  k.sheet(
    (u, v) => {
      const a = mix(0.06, 0.93, u),
        p = h.at(a, h.level(a, BILGE), 1);
      return V(p.x * (1 - 2 * v), BILGE, p.z);
    },
    18,
    2,
    Of.Planks,
    { open: 0.5 },
  );
  for (const u of [0.24, 0.5, 0.72]) {
    const p = h.at(u, h.level(u, 0.42), 1);
    k.board(V(-p.x, 0.42, p.z), V(p.x, 0.42, p.z), 0.34, 0.05, Of.Planks);
  }
  const bow = h.at(0.985, 1, 1).setX(0);
  k.tube([bow, bow.clone().add(V(0, 0.5, 0.28))], 0.07, Of.Beam, 6);
  k.lathe(
    [
      [0.01, -0.12],
      [0.09, -0.06],
      [0.1, 0.05],
      [0.01, 0.2],
    ],
    bow.clone().add(V(0, 0.55, 0.3)),
    Of.Copper,
    8,
  );
  lantern(k, V(0, 1.55, -3.9), 0.85);
  k.tube([V(0, 0.9, -4.1), V(0, 2.1, -4.15), V(0, 2.12, -3.9), V(0, 1.93, -3.9)], 0.028, Of.Beam, 4);
  // A heap of net, a basket and a jar.
  k.lathe(
    [
      [0.01, 0.5],
      [0.26, 0.44],
      [0.44, 0.2],
      [0.5, 0],
    ],
    V(0, BILGE, 2.0),
    Of.Net,
    12,
  );
  k.lathe(
    [
      [0.01, 0.42],
      [0.22, 0.36],
      [0.38, 0.14],
      [0.42, 0],
    ],
    V(0, BILGE, 2.0),
    Of.Rope,
    10,
    { open: 0.6 },
  );
  jar(k, V(0.2, BILGE - 0.02, -1.3), 0.62);
  if (sail) {
    k.tube([V(0, -0.2, 1.05), V(0, 5.4, 1.4)], (t) => mix(0.075, 0.04, t), Of.Beam, 6);
    const a = V(-0.1, 1.35, 3.6),
      b = V(-0.1, 7.2, -0.7),
      c = V(0.35, 1.3, -1.1);
    k.tube([a.clone().lerp(b, -0.05), a.clone().lerp(b, 1.03)], 0.045, Of.Beam, 5);
    lateen(k, a, b, c, 0.95);
    k.tube([c, V(0.5, 0.9, -2.4)], 0.016, Of.Rope, 3);
    for (const s of [1, -1]) k.tube([V(s * 0.8, 0.7, 0.4), V(0, 5.1, 1.38)], 0.014, Of.Rope, 3);
  } else {
    k.tube([V(0.95, 0.75, 1.6), V(-0.3, 0.72, -2.9)], 0.035, Of.Beam, 5);
    k.board(V(-0.3, 0.72, -2.9), V(-0.52, 0.7, -3.7), 0.24, 0.035, Of.Planks);
  }
  return k.done();
}

/** A village's ground: boards on beams on floats, with posts to tie up to. y is the height of its planks. */
export function raft(r: number, y: number, fine: number) {
  const k = new Kit(fine),
    wide = 0.62,
    n = Math.floor(r / wide);
  for (let i = -n; i <= n; i++) {
    const x = i * wide,
      half = sqrt(max(0, (r + 0.12 * sin(i * 2.7)) ** 2 - x * x));
    if (half < 0.6) continue;
    const gap = half * 0.7 * sin(i * 5.1), // boards end in different places
      lift = 0.018 * sin(i * 3.3);
    k.board(V(x, y - 0.06 + lift, -half), V(x, y - 0.06 + lift, gap - 0.02), wide * 0.95, 0.12, Of.Beam);
    k.board(V(x, y - 0.06 - lift, gap + 0.02), V(x, y - 0.06 - lift, half), wide * 0.95, 0.12, Of.Beam);
  }
  for (let z = -r + 2; z < r - 1; z += 3.2) {
    const half = sqrt(r * r - z * z) - 0.3;
    k.tube([V(-half, y - 0.32, z), V(half, y - 0.32, z)], 0.19, Of.Beam, 6, { open: 0.3 });
  }
  const ring = (rr: number, yy: number, w: number, of: Of, open = 1) =>
    k.sheet(
      (u, v) => {
        const a = u * PI * 2,
          b = v * PI * 2;
        return V(sin(a) * (rr + cos(b) * w), yy + sin(b) * w, cos(a) * (rr + cos(b) * w));
      },
      56,
      5,
      of,
      { open },
    );
  ring(r + 0.05, y - 0.2, 0.2, Of.Beam);
  ring(r * 0.97, y - 0.85, 0.16, Of.Beam, 0.5);
  // Floats of hollowed trunks, tarred and tied on.
  const m = Math.round(r * 1.9);
  for (let i = 0; i < m; i++) {
    const a = (i / m) * PI * 2,
      out = V(sin(a), 0, cos(a)),
      side = V(cos(a), 0, -sin(a)),
      c = out
        .clone()
        .multiplyScalar(r * 0.95)
        .setY(0.45);
    k.tube(
      [c.clone().addScaledVector(side, -1.1), c, c.clone().addScaledVector(side, 1.1)],
      (t) => 0.5 * sqrt(max(0.02, 1 - (2 * t - 1) ** 4)),
      Of.Planks,
      9,
      { open: 0.7 },
    );
    if (i % 3 === 0) {
      const top = i % 2 ? 1.05 : 0.75,
        p = out.clone().multiplyScalar(r * 0.965);
      k.tube([p.clone().setY(-1.4), p.clone().setY(y + top)], (t) => mix(0.17, 0.14, t), Of.Beam, 7);
      k.lathe(
        [
          [0.17, -0.06],
          [0.19, 0],
          [0.12, 0.06],
          [0.01, 0.08],
        ],
        p.clone().setY(y + top),
        Of.Copper,
        8,
      );
      for (const yy of [0.32, 0.4, 0.48])
        k.lathe(
          [
            [0.17, -0.04],
            [0.2, 0],
            [0.17, 0.04],
          ],
          p.clone().setY(y + yy),
          Of.Rope,
          7,
        );
    }
  }
  // A rope rail on the side away from the landing.
  for (let i = 0; i < m; i += 3) {
    const j = i + 3;
    if (i / m < 0.16 || j / m > 0.84) continue;
    const at = (q: number) => V(sin((q / m) * PI * 2) * r * 0.965, y + 0.7, cos((q / m) * PI * 2) * r * 0.965);
    k.tube([at(i), at((i + j) / 2).add(V(0, -0.22, 0)), at(j)], 0.032, Of.Rope, 4);
  }
  // The fire bowl in the middle, on a ring of stone.
  k.lathe(
    [
      [0.01, 0.42],
      [0.7, 0.5],
      [1.0, 0.85],
      [1.06, 0.86],
      [0.8, 0.35],
      [0.35, 0.18],
      [0.5, 0.02],
      [0.75, 0],
    ],
    V(0, y, 0),
    Of.Copper,
    18,
    { open: 0.8 },
  );
  // The village mast: a signal lamp, and strips of cloth for the wind to read.
  const f = V(-r * 0.36, y, r * 0.2),
    t = f.clone().add(V(0.3, 9.5 + r * 0.12, 0.1));
  k.tube([f, t], (q) => mix(0.17, 0.08, q), Of.Beam, 8);
  k.tube([t.clone().add(V(-1.2, -0.7, 0)), t.clone().add(V(1.2, -0.7, 0))], 0.05, Of.Beam, 5);
  lantern(k, t.clone().add(V(1.1, -1.25, 0)), 1.5);
  lantern(k, t.clone().add(V(-1.1, -1.25, 0)), 1.5);
  for (const a of [0.5, 2.6, 4.4]) {
    const e = V(sin(a) * r * 0.955, y + 0.5, cos(a) * r * 0.955),
      up = t.clone().add(V(0, -0.5, 0));
    k.tube(
      [
        up,
        up
          .clone()
          .lerp(e, 0.5)
          .add(V(0, -0.5, 0)),
        e,
      ],
      0.026,
      Of.Rope,
      4,
    );
    for (let i = 1; i < 9; i++) {
      const q = i / 9,
        p = up
          .clone()
          .lerp(e, q)
          .add(V(0, -0.5 * 4 * q * (1 - q), 0));
      k.sheet(
        (u, v) =>
          p
            .clone()
            .add(
              V(0.08 * sin(u * 5 + i), -u * (0.62 + 0.1 * (i % 3)), 0).addScaledVector(
                V(e.x - up.x, 0, e.z - up.z).normalize(),
                (v - 0.5) * 0.42,
              ),
            ),
        3,
        1,
        i % 3 ? Of.Canvas : Of.Paint,
        { flex: (u) => u * 1.6 },
      );
    }
  }
  // Nets hung up to dry.
  const g = 3.9,
    [c, s] = [cos(g), sin(g)],
    on = (q: number, yy: number) => V(s * r * 0.8 + c * q, y + yy, c * r * 0.8 - s * q);
  for (const q of [-2.4, 0, 2.4]) k.tube([on(q, 0), on(q, 2.7)], 0.07, Of.Beam, 5);
  k.tube([on(-2.7, 2.6), on(2.7, 2.6)], 0.055, Of.Beam, 5);
  k.sheet(
    (u, v) =>
      on(mix(-2.5, 2.5, u), 2.6 - v * (1.75 + 0.3 * sin(u * 9))).add(V(s, 0, c).multiplyScalar(0.25 * sin(u * 12) * v)),
    18,
    5,
    Of.Net,
    { flex: (_, v) => v },
  );
  jar(k, V(r * 0.3, y, r * 0.36), 1.3);
  jar(k, V(r * 0.3 + 0.95, y, r * 0.33), 1.0);
  crate(k, V(-r * 0.28, y, -r * 0.38), 1.15, 0.5);
  barrel(k, V(-r * 0.28 + 1.3, y, -r * 0.42), 1.15);
  coil(k, V(r * 0.1, y, r * 0.84), 0.5, 4);
  coil(k, V(-r * 0.2, y, r * 0.82), 0.42, 3);
  return k.done();
}

/** A hut like the ones on the rice boats of Kerala: a round roof of palm leaf tied over bent ribs. Its door faces +z. */
export function hut(fine: number) {
  const k = new Kit(fine),
    L = 3.1, // half its length
    W = 2.15,
    H = 3.15;
  const arch = (a: number, s = 1) => {
    const t = mix(-1, 1, a),
      x = W * Math.sign(t) * abs(t) ** 0.72 * s;
    return [x, 0.5 + (H - 0.5) * (1 - abs(t) ** 2.7) * s + (s - 1) * 0.2];
  };
  const dip = (z: number) => 0.16 * (z / L) ** 2; // the roof rises toward both ends
  k.board(V(0, 0.12, -L), V(0, 0.12, L), W * 2 + 0.3, 0.24, Of.Planks);
  k.sheet(
    (u, v) => {
      const z = mix(-L - 0.3, L + 0.3, u),
        [x, y] = arch(v, 1.06);
      return V(x, y + dip(z), z);
    },
    14,
    26,
    Of.Thatch,
    { uv: (u, v) => [u * 6.4, abs(v - 0.5) * -8] },
  );
  k.sheet(
    (u, v) => {
      const z = mix(L + 0.3, -L - 0.3, u),
        [x, y] = arch(v, 1.02);
      return V(x, y + dip(z), z);
    },
    6,
    16,
    Of.Room,
    { open: 0.3 },
  );
  for (const z of [-L - 0.28, -L * 0.4, L * 0.4, L + 0.28])
    k.tube(
      Array.from({ length: 13 }, (_, i) => {
        const [x, y] = arch(i / 12, 1.085);
        return V(x, y + dip(z), z);
      }),
      0.065,
      Of.Beam,
      5,
    );
  k.tube([V(0, H + 0.32 + dip(L), -L - 0.5), V(0, H + 0.3, 0), V(0, H + 0.32 + dip(L), L + 0.5)], 0.1, Of.Beam, 6);
  // Low walls of boards, with a mat over the window on each side.
  for (const s of [1, -1]) {
    k.board(V(s * W * 0.99, 0.62, -L), V(s * W * 0.99, 0.62, L), 0.9, 0.1, Of.Planks, { up: V(s, 0, 0) });
    k.board(V(s * (W + 0.12), 1.45, -0.8), V(s * (W + 0.12), 1.45, 0.8), 0.62, 0.03, Of.Room, { up: V(s, 0.25, 0) });
    k.board(V(s * (W + 0.42), 1.95, -0.95), V(s * (W + 0.42), 1.95, 0.95), 0.85, 0.05, Of.Thatch, {
      up: V(s * 0.5, 1, 0),
    });
  }
  // The ends: planks round an open door, with lamplight behind it.
  for (const s of [1, -1]) {
    const z = s * (L - 0.12);
    k.sheet(
      (u, v) => {
        const [x, y] = arch(s > 0 ? u : 1 - u, 1.0);
        return V(x, mix(0.2, y, v), z);
      },
      16,
      1,
      Of.Planks,
      { open: 0.75, uv: (u, v) => [v * 2.6, (u - 0.5) * W * 2] },
    );
    if (s > 0) {
      k.board(V(-0.02, 0.24, z + 0.03), V(-0.02, 2.2, z + 0.03), 1.12, 0.04, Of.Room, { up: V(0, 0, 1) });
      for (const x of [-0.64, 0.6])
        k.board(V(x, 0.2, z + 0.06), V(x, 2.3, z + 0.06), 0.14, 0.12, Of.Paint, { up: V(0, 0, 1) });
      k.board(V(-0.8, 2.3, z + 0.06), V(0.76, 2.3, z + 0.06), 0.16, 0.14, Of.Paint, { up: V(0, 0, 1) });
      // a cloth across half the door
      k.sheet(
        (u, v) => V(mix(0.02, 0.55, v) + 0.05 * sin(u * 4), mix(2.22, 0.5, u), z + 0.09 + 0.05 * sin(v * 14)),
        6,
        8,
        Of.Canvas,
        { flex: (u) => u },
      );
      lantern(k, V(1.15, 1.85, z + 0.22), 0.95);
      k.tube([V(1.15, 2.2, z + 0.22), V(1.15, 2.35, z)], 0.02, Of.Copper, 4);
    } else k.board(V(0, 1.7, z - 0.04), V(0, 2.25, z - 0.04), 0.7, 0.04, Of.Room, { up: V(0, 0, 1) });
  }
  k.board(V(0, 0.1, L + 0.55), V(0, 0.1, L + 0.15), 1.7, 0.2, Of.Planks);
  jar(k, V(-1.5, 0, L + 0.45), 0.85);
  return k.done();
}

/** A clay lamp with a flame, set on the water when something new is made. */
export function diya() {
  return new Kit(1)
    .lathe(
      [
        [0.02, 0.06],
        [0.24, 0.1],
        [0.4, 0.24],
        [0.44, 0.24],
        [0.34, 0.02],
        [0.02, -0.06],
      ],
      V(),
      Of.Copper,
      12,
    )
    .lathe(
      [
        [0.02, 0.16],
        [0.075, 0.24],
        [0.05, 0.38],
        [0.005, 0.56],
      ],
      V(0.1, 0, 0),
      Of.Lamp,
      7,
    )
    .done();
}

/** What stands on the island in each great drop, on ground at 0 and about 5 metres either way. */
export function inside(which: number, fine: number) {
  const k = new Kit(fine);
  if (which === 0) {
    // A house of your own: boards, a steep roof, lit windows and a jetty that ends in the air.
    k.board(V(0, 1.6, -2), V(0, 1.6, 2), 4.2, 3.0, Of.Planks);
    for (const s of [1, -1]) {
      k.sheet(
        (u, v) => V(s * mix(0, 2.75, v), 5.5 - v * 2.75 - 0.25 * sin(v * PI), mix(-2.6, 2.6, s > 0 ? u : 1 - u)),
        8,
        8,
        Of.Thatch,
        { uv: (u, v) => [u * 5, -v * 3.6] },
      );
      k.sheet((u, v) => V(mix(-2.1, 2.1, s > 0 ? u : 1 - u) * (1 - v), 3.1 + v * 2.2, s * 1.99), 2, 2, Of.Planks, {
        uv: (u, v) => [v * 2.2, (u - 0.5) * 4.2],
      });
      k.board(V(s * 1.2, 1.5, 2.03), V(s * 1.2, 2.5, 2.03), 0.85, 0.05, Of.Lamp, { up: V(0, 0, 1) });
      k.board(V(s * 2.12, 1.5, 0), V(s * 2.12, 2.5, 0), 1.1, 0.05, Of.Lamp, { up: V(s, 0, 0) });
      for (const x of [-0.47, 0, 0.47])
        k.board(V(s * 1.2 + x, 1.45, 2.07), V(s * 1.2 + x, 2.55, 2.07), 0.09, 0.08, Of.Paint, { up: V(0, 0, 1) });
      for (const y of [1.45, 2.0, 2.55])
        k.board(V(s * 1.2 - 0.5, y, 2.07), V(s * 1.2 + 0.5, y, 2.07), 0.08, 0.09, Of.Paint);
    }
    k.board(V(0, 0.1, 2.04), V(0, 2.1, 2.04), 0.95, 0.06, Of.Paint, { up: V(0, 0, 1) });
    k.tube([V(1.2, 3.8, -0.9), V(1.2, 6.1, -0.9)], 0.3, Of.Beam, 8);
    k.board(V(0, 0.12, 2.1), V(0, 0.12, 6.4), 1.5, 0.12, Of.Planks);
    for (const [x, z] of [
      [0.7, 4.2],
      [-0.7, 4.2],
      [0.7, 6.2],
      [-0.7, 6.2],
    ])
      k.tube([V(x, -1.1, z), V(x, 0.85, z)], 0.08, Of.Beam, 5);
    lantern(k, V(0.7, 1.15, 6.2), 1.1);
  } else if (which === 1) {
    // An editor: a frame as big as a gate, with lines of light strung in it like words, and a desk in front.
    for (const s of [1, -1]) {
      k.tube([V(s * 3.7, -0.4, 0), V(s * 3.5, 6.7, 0)], (t) => mix(0.28, 0.2, t), Of.Beam, 9);
      k.lathe(
        [
          [0.3, -0.2],
          [0.34, 0],
          [0.2, 0.25],
          [0.01, 0.4],
        ],
        V(s * 3.5, 6.8, 0),
        Of.Copper,
        10,
      );
      k.tube([V(s * 3.6, 0, 0), V(s * 3.0, 0, 1.7)], 0.13, Of.Beam, 6);
    }
    k.board(V(-4.1, 6.2, 0), V(4.1, 6.2, 0), 0.42, 0.34, Of.Beam);
    k.board(V(-3.5, 0.8, 0), V(3.5, 0.8, 0), 0.34, 0.26, Of.Beam);
    [
      [0, 0.72],
      [0.1, 0.5],
      [0.1, 0.8],
      [0.2, 0.42],
      [0.2, 0.62],
      [0.1, 0.3],
      [0, 0.56],
      [0, 0.12],
    ].forEach(([from, long], i) => {
      const y = 5.55 - i * 0.58,
        x0 = -3.05 + from * 6;
      k.tube([V(-3.5, y - 0.16, 0), V(3.5, y - 0.16, 0)], 0.022, Of.Rope, 4);
      const words = 1 + (i % 3);
      for (let w = 0; w < words; w++) {
        const a = x0 + (long * 6 * w) / words;
        k.board(V(a, y, 0), V(a + (long * 6) / words - 0.22, y, 0), 0.12, 0.2, (i + w) % 4 === 1 ? Of.Copper : Of.Lamp);
      }
    });
    k.board(V(-1.7, 1.05, 2.7), V(1.7, 1.05, 2.7), 1.1, 0.12, Of.Planks);
    for (const [x, z] of [
      [1.5, 2.3],
      [-1.5, 2.3],
      [1.5, 3.1],
      [-1.5, 3.1],
    ])
      k.tube([V(x, -0.1, z), V(x, 1, z)], 0.07, Of.Beam, 5);
    k.board(V(-0.6, 0.55, 3.9), V(0.6, 0.55, 3.9), 0.5, 0.1, Of.Planks);
    for (const x of [-0.5, 0.5]) k.tube([V(x, -0.1, 3.9), V(x, 0.5, 3.9)], 0.06, Of.Beam, 4);
    lantern(k, V(1.3, 1.42, 2.7), 1.0);
  } else if (which === 2) {
    // Something that never stops: a windmill. Its wheel is a shape of its own, because it turns.
    k.lathe(
      [
        [2.0, -0.3],
        [1.75, 0.2],
        [1.45, 3],
        [1.2, 5.4],
      ],
      V(),
      Of.Planks,
      14,
    );
    k.lathe(
      [
        [1.5, 5.3],
        [1.1, 6.3],
        [0.4, 7.0],
        [0.01, 7.2],
      ],
      V(),
      Of.Thatch,
      14,
    );
    k.tube([V(0, 5.5, 0), V(0, 5.6, 2.1)], 0.17, Of.Beam, 8);
    k.board(V(0, 0, 1.78), V(0, 1.9, 1.62), 0.9, 0.12, Of.Paint, { up: V(0, 0, 1) });
    for (const y of [2.7, 4])
      k.board(V(0, y, 1.56 - y * 0.03), V(0, y + 0.6, 1.53 - y * 0.03), 0.5, 0.12, Of.Lamp, { up: V(0, 0, 1) });
    k.sheet(
      (u, v) => {
        const a = -v * PI * 2,
          r = 2.2 + 0.5 * u;
        return V(cos(a) * r, 2.3 - 0.1 * u, sin(a) * r);
      },
      1,
      20,
      Of.Planks,
      { uv: (u, v) => [v * 14, u] },
    );
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698;
      k.tube(
        [V(cos(a) * 1.6, 1.6, sin(a) * 1.6), V(cos(a) * 2.6, 2.2, sin(a) * 2.6), V(cos(a) * 2.66, 3.1, sin(a) * 2.66)],
        0.05,
        Of.Beam,
        4,
      );
    }
    k.tube(
      Array.from({ length: 13 }, (_, i) => V(cos(i * 0.5236) * 2.66, 3.1, sin(i * 0.5236) * 2.66)),
      0.05,
      Of.Beam,
      5,
    );
  } else {
    // A light with an address: a stone tower, its lamp, and a signpost.
    k.lathe(
      [
        [1.75, -0.4],
        [1.6, 0.3],
        [1.15, 3.6],
        [0.98, 6.0],
        [1.35, 6.25],
        [1.38, 6.45],
      ],
      V(),
      Of.Paint,
      18,
    );
    k.lathe(
      [
        [0.62, 6.5],
        [0.66, 7.0],
        [0.62, 7.5],
      ],
      V(),
      Of.Lamp,
      12,
    );
    k.lathe(
      [
        [1.15, 7.55],
        [0.85, 7.95],
        [0.3, 8.5],
        [0.05, 9.1],
        [0.01, 9.3],
      ],
      V(),
      Of.Copper,
      16,
    );
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      k.tube([V(cos(a) * 0.95, 6.45, sin(a) * 0.95), V(cos(a) * 0.95, 7.6, sin(a) * 0.95)], 0.04, Of.Copper, 4);
      k.tube([V(cos(a) * 1.3, 6.45, sin(a) * 1.3), V(cos(a) * 1.3, 7.0, sin(a) * 1.3)], 0.03, Of.Beam, 4);
    }
    k.tube(
      Array.from({ length: 13 }, (_, i) => V(cos(i * 0.5236) * 1.3, 7.0, sin(i * 0.5236) * 1.3)),
      0.04,
      Of.Beam,
      5,
    );
    k.board(V(0, -0.2, 1.62), V(0, 1.7, 1.5), 0.85, 0.12, Of.Beam, { up: V(0, 0, 1) });
    k.board(V(0.2, 3, 1.24), V(0.2, 3.6, 1.18), 0.35, 0.1, Of.Lamp, { up: V(0, 0, 1) });
    k.tube([V(3.3, -0.3, 1.8), V(3.3, 2.5, 1.8)], 0.11, Of.Beam, 6);
    k.board(V(1.9, 1.9, 1.95), V(4.7, 1.9, 1.95), 0.95, 0.1, Of.Planks, { up: V(0, 0, 1) });
    for (const [x0, x1, y] of [
      [2.2, 3.4, 2.1],
      [3.6, 4.3, 2.1],
      [2.2, 4.0, 1.72],
    ])
      k.board(V(x0, y, 2.02), V(x1, y, 2.02), 0.12, 0.05, Of.Lamp, { up: V(0, 0, 1) });
  }
  return k.done();
}
/** The wheel of the windmill, turning about its own middle, in the plane that faces +z. */
export function sails(fine: number) {
  const k = new Kit(fine);
  k.lathe(
    [
      [0.01, -0.3],
      [0.34, -0.2],
      [0.34, 0.2],
      [0.01, 0.35],
    ],
    V(),
    Of.Copper,
    10,
  );
  for (let i = 0; i < 6; i++) {
    const a = i * 1.0472,
      d = V(sin(a), cos(a), 0),
      s = V(cos(a), -sin(a), 0);
    k.tube([V(), d.clone().multiplyScalar(4.9)], (t) => mix(0.1, 0.05, t), Of.Beam, 6);
    k.sheet(
      (u, v) =>
        d
          .clone()
          .multiplyScalar(mix(1.2, 4.7, u))
          .addScaledVector(s, v * mix(0.95, 1.55, u))
          .add(V(0, 0, 0.28 * sin(v * PI) + v * 0.3)),
      8,
      5,
      Of.Canvas,
      { flex: (_, v) => 0.5 * sin(v * PI) },
    );
  }
  return k.done();
}
