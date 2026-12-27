// What people have built in Shigoto's valley: red gates, a pagoda, tea houses, stone lanterns and bridges like a bow.
// Everything is carved from the same pieces as the cabins of Taito, and takes the same light.
import * as THREE from 'three';
import { BOARD, Carver, GLOW, IRON, PAINT, ROOF, STONE } from './carve';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Paint with a number over 0.8 is white plaster. Under that it takes the colour of the copy. */
const PLASTER = 0.9,
  RED = 0.4;

/**
 * A roof with four sides that curve up at the corners. half: from the middle to the eaves, and to where it stops at the
 * top. x: longer than it is deep, this many times.
 */
function roof(c: Carver, y: number, [half, up]: [number, number], rise: number, lift: number, x = 1, fine = 8) {
  const rows = 4,
    at = (side: number, u: number, v: number, low: number) => {
      const r = half + (up - half) * v,
        h = y - low * (1 - v) + rise * (0.45 * v + 0.55 * v * v) + lift * Math.abs(u) ** 3 * (1 - v) ** 2,
        a = (side * Math.PI) / 2,
        px = u * r,
        long = (x - 1) * half; // the ridge stays as long as the extra length
      const q = V(Math.cos(a) * px + Math.sin(a) * r, h, -Math.sin(a) * px + Math.cos(a) * r);
      q.x += Math.sign(Math.round(q.x * 1e4)) * long * Math.min(1, Math.abs(q.x) / Math.max(r, 0.01));
      return q;
    };
  for (const [low, role] of [
    [0, ROOF],
    [0.34, PAINT],
  ])
    for (let s = 0; s < 4; s++) {
      const start = c.count;
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= fine; i++) {
          const u = (i / fine) * 2 - 1,
            v = j / rows,
            p = at(s, u, v, low),
            n = V()
              .crossVectors(
                at(s, u + 0.02, v, low).sub(at(s, u - 0.02, v, low)),
                at(s, u, v + 0.02, low).sub(at(s, u, v - 0.02, low)),
              )
              .normalize()
              .multiplyScalar(low ? -1 : 1);
          c.point(p, n, u * half, v * half, role, low ? 0.5 : 1, 0, low ? RED : 0.35 + 0.4 * ((i + j) % 2));
        }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < fine; i++) {
          const a = start + j * (fine + 1) + i;
          c.face(a, a + 1, a + fine + 2, a + fine + 1);
        }
      // The edge of the eaves.
      for (let i = 0; i < fine; i++) {
        const a = at(s, (i / fine) * 2 - 1, 0, 0.17),
          b = at(s, ((i + 1) / fine) * 2 - 1, 0, 0.17);
        c.beam(a, b, 0.16, 0.34, IRON, 0.3);
      }
    }
}

/** A gate, about six metres tall. The path goes through it along z. Those that stand in the sea have feet to hold them. */
export function torii(sea = false) {
  const c = new Carver(),
    foot = 2.55,
    head = 2.3;
  for (const s of [1, -1]) {
    c.tube([V(s * foot, -3, 0), V(s * (foot - 0.08), 1, 0), V(s * head, 5.4, 0)], [0.31, 0.29, 0.24], 12, {
      role: PAINT,
      own: RED,
    });
    c.tube([V(s * (foot + 0.02), -3, 0), V(s * (foot - 0.06), 0.55, 0)], [0.37, 0.36], 12, { role: IRON, own: 0.3 });
    if (sea)
      for (const z of [1.5, -1.5]) {
        c.log(V(s * foot, -3, z), V(s * foot, 2.5, z), 0.17, RED, 10, PAINT);
        c.box(0.5, 0.12, 0.5, s * foot, 2.55, z, IRON, 0.3);
      }
    if (sea) for (const y of [0.9, 2]) c.beam(V(s * foot, y, -1.8), V(s * foot, y, 1.8), 0.16, 0.26, PAINT, RED);
  }
  c.beam(V(-3.05, 4.25, 0), V(3.05, 4.25, 0), 0.24, 0.36, PAINT, RED);
  c.box(0.34, 0.8, 0.2, 0, 4.82, 0, IRON, 0.4);
  // The two top beams rise toward their ends.
  const rise = (x: number) => 5.42 + 0.034 * x * x;
  for (let i = 0; i < 10; i++) {
    const a = -3.7 + i * 0.74,
      b = a + 0.75;
    c.beam(V(a * 0.94, rise(a), 0), V(b * 0.94, rise(b), 0), 0.42, 0.34, PAINT, RED);
    c.beam(V(a, rise(a) + 0.29, 0), V(b, rise(b) + 0.29, 0), 0.66, 0.24, IRON, 0.35);
  }
  return c.done();
}

/** A stone lantern with a light in it. */
export function lantern() {
  const c = new Carver(),
    own = 0.5;
  c.box(0.72, 0.5, 0.72, 0, 0, 0, STONE, own);
  c.tube([V(0, 0.2, 0), V(0, 1.15, 0)], [0.17, 0.15], 8, { role: STONE, own });
  c.box(0.62, 0.14, 0.62, 0, 1.2, 0, STONE, own);
  c.box(0.3, 0.32, 0.3, 0, 1.43, 0, GLOW, own);
  for (const x of [0.2, -0.2]) for (const z of [0.2, -0.2]) c.box(0.09, 0.34, 0.09, x, 1.43, z, STONE, own);
  c.tube([V(0, 1.58, 0), V(0, 1.68, 0), V(0, 1.84, 0), V(0, 1.96, 0)], [0.56, 0.5, 0.16, 0.07], 6, {
    role: STONE,
    own,
    cap: true,
  });
  return c.done();
}

/** One floor of a building: white walls between red posts, with warm paper windows. half: from the middle to the walls. */
function floor(c: Carver, y: number, half: number, high: number, x = 1, glow = 1) {
  const w = half * x;
  c.box(w * 2, high, half * 2, 0, y + high / 2, 0, PAINT, PLASTER);
  for (const s of [1, -1]) {
    for (let i = 0; i <= 3; i++) {
      const k = -1 + (i / 3) * 2;
      c.box(0.3, high, 0.3, k * w, y + high / 2, s * half, PAINT, RED);
      c.box(0.3, high, 0.3, s * w, y + high / 2, k * half, PAINT, RED);
    }
    for (const h of [0.12, high - 0.12]) {
      c.beam(V(-w, y + h, s * half), V(w, y + h, s * half), 0.34, 0.24, PAINT, RED);
      c.beam(V(s * w, y + h, -half), V(s * w, y + h, half), 0.34, 0.24, PAINT, RED);
    }
    // Paper windows on every side, with a grid of wood.
    if (glow)
      for (const [out, wall] of [
        [V(0, 0, s), w],
        [V(s, 0, 0), half],
      ] as const) {
        const wide = (wall * 2) / 3 - 0.5,
          tall = high * 0.52,
          reach = out.x ? w : half,
          pane = (across: number, up: number, d: number, m: number, t: number, role: number) => {
            const o = reach + d;
            if (out.x) c.box(0.07, t, m, s * o, y + high * 0.5 + up, across, role, 0.2);
            else c.box(m, t, 0.07, across, y + high * 0.5 + up, s * o, role, 0.2);
          };
        pane(0, 0, 0.03, wide, tall, GLOW);
        for (let i = 0; i <= 4; i++) pane((i / 4 - 0.5) * wide, 0, 0.1, 0.06, tall, BOARD);
        for (let i = 0; i <= 2; i++) pane(0, (i / 2 - 0.5) * tall, 0.1, wide, 0.06, BOARD);
      }
  }
}
/** A walk round a floor, with a red rail. */
function rail(c: Carver, y: number, half: number, x = 1) {
  const w = half + (x - 1) * half;
  c.box(w * 2 + 0.3, 0.16, half * 2 + 0.3, 0, y, 0, BOARD, 0.4);
  for (const s of [1, -1])
    for (const h of [0.42, 0.8]) {
      c.beam(V(-w - 0.3, y + h, s * half), V(w + 0.3, y + h, s * half), 0.09, 0.09, PAINT, RED);
      c.beam(V(s * w, y + h, -half - 0.3), V(s * w, y + h, half + 0.3), 0.09, 0.09, PAINT, RED);
    }
}

/** Five roofs, one above the other, and a spire. About 33 metres. */
export function pagoda(near = true) {
  const c = new Carver(),
    pitch = 4.9;
  c.box(11.6, 5, 11.6, 0, -1.4, 0, STONE, 0.5);
  c.box(3, 4.4, 14, 0, -1.7, 0, STONE, 0.6);
  for (let i = 0; i < 5; i++) {
    const y = 1.1 + i * pitch,
      half = 3.7 - i * 0.34,
      next = i < 4 ? half - 0.1 : 0.2;
    floor(c, y, half, 3, 1, near ? 1 : 0);
    if (near && i) rail(c, y + 0.05, half + 0.75);
    if (near) c.box(half * 2 + 1.5, 0.4, half * 2 + 1.5, 0, y + 3.05, 0, PAINT, RED);
    roof(c, y + 3.15, [half + 2.9, next], i < 4 ? 1.65 : 2.7, 0.95, 1, near ? 10 : 6);
  }
  const top = 1.1 + 4 * pitch + 5.6;
  c.log(V(0, top - 0.6, 0), V(0, top + 6, 0), 0.13, 0.4, 8, IRON, 0.05);
  c.box(0.9, 0.5, 0.9, 0, top, 0, IRON, 0.4);
  for (let i = 0; i < 9; i++)
    c.tube([V(0, top + 0.9 + i * 0.42, 0), V(0, top + 1.0 + i * 0.42, 0)], [0.52 - i * 0.03, 0.52 - i * 0.03], 10, {
      role: IRON,
      own: 0.4,
      cap: true,
    });
  return c.done();
}

/** A tea house by the water, open to the front. */
export function teahouse(near = true) {
  const c = new Carver();
  c.box(11.4, 3.4, 8.6, 0, -1.3, 0, STONE, 0.45);
  c.box(10.8, 0.2, 8, 0, 0.55, 0, BOARD, 0.6);
  floor(c, 0.6, 2.7, 2.9, 1.5);
  for (const s of [1, -1])
    for (const k of [-1, -0.33, 0.33, 1]) c.log(V(k * 5, 0.6, s * 3.7), V(k * 5, 3.5, s * 3.7), 0.13, 0.5, 8);
  roof(c, 3.45, [4.8, 0.5], 2.9, 0.6, 1.4, near ? 10 : 6);
  c.beam(V(-2.9, 6.45, 0), V(2.9, 6.45, 0), 0.5, 0.45, IRON, 0.4);
  return c.done();
}
