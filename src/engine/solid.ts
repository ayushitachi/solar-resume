// Solid shapes with flat sides, and how to cut one in two. Every shape here bulges outwards, so a cut always leaves two
// more shapes of the same sort, and those can be cut again.
import * as THREE from 'three';

export interface Face {
  /** Its corners, anticlockwise when seen from outside. */
  p: THREE.Vector3[];
  /** Made by a cut, so it shows what is inside. */
  cut: boolean;
}
export type Solid = Face[];
type Random = () => number;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SAME = 1e-4;

/** Cut along the plane n·p = d. Gives what lies below it and above it, or null for a side with nothing on it. */
export function split(solid: Solid, n: THREE.Vector3, d: number, cut = true): [Solid | null, Solid | null] {
  const below: Solid = [],
    above: Solid = [],
    rim: THREE.Vector3[] = [];
  let low = false,
    high = false;
  for (const f of solid) {
    const side = f.p.map((p) => {
        const s = n.dot(p) - d;
        return Math.abs(s) < SAME ? 0 : s;
      }),
      a: THREE.Vector3[] = [],
      b: THREE.Vector3[] = [];
    f.p.forEach((p, i) => {
      const j = (i + 1) % f.p.length,
        s = side[i],
        t = side[j];
      if (s < 0) low = true;
      if (s > 0) high = true;
      if (s <= 0) a.push(p);
      if (s >= 0) b.push(p);
      if (s === 0) rim.push(p);
      if (s * t < 0) {
        const m = p.clone().lerp(f.p[j], s / (s - t));
        a.push(m);
        b.push(m);
        rim.push(m);
      }
    });
    if (a.length > 2 && side.some((s) => s < 0)) below.push({ p: a, cut: f.cut });
    if (b.length > 2 && side.some((s) => s > 0)) above.push({ p: b, cut: f.cut });
  }
  if (!low) return [null, solid];
  if (!high) return [solid, null];
  // The new side goes round the points where the plane met the old ones.
  const mid = V(),
    ring: THREE.Vector3[] = [];
  for (const p of rim) if (!ring.some((q) => q.distanceToSquared(p) < SAME * SAME * 4)) ring.push(p);
  if (ring.length > 2) {
    for (const p of ring) mid.addScaledVector(p, 1 / ring.length);
    const u = ring[0].clone().sub(mid).normalize(),
      v = V().crossVectors(n, u),
      angle = (p: THREE.Vector3) => Math.atan2(p.clone().sub(mid).dot(v), p.clone().sub(mid).dot(u));
    ring.sort((p, q) => angle(p) - angle(q));
    below.push({ p: ring, cut });
    above.push({ p: [...ring].reverse(), cut });
  }
  return [below, above];
}

/** How much room it takes up, and its middle. */
export function measure(solid: Solid): { volume: number; middle: THREE.Vector3 } {
  const middle = V(),
    c = V();
  let volume = 0;
  for (const { p } of solid)
    for (let i = 1; i < p.length - 1; i++) {
      const v = p[0].dot(c.crossVectors(p[i], p[i + 1])) / 6;
      volume += v;
      middle
        .addScaledVector(p[0], v / 4)
        .addScaledVector(p[i], v / 4)
        .addScaledVector(p[i + 1], v / 4);
    }
  return { volume, middle: volume > 1e-9 ? middle.divideScalar(volume) : middle.copy(solid[0].p[0]) };
}
/** Each corner once. */
export function corners(solid: Solid): THREE.Vector3[] {
  const all: THREE.Vector3[] = [];
  for (const f of solid) for (const p of f.p) if (!all.some((q) => q.distanceToSquared(p) < 1e-6)) all.push(p);
  return all;
}

/** An upright column with flat sides. */
export function prism(sides: number, r: number, h: number): Solid {
  const ring = (y: number) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return V(Math.cos(a) * r, y, -Math.sin(a) * r);
      }),
    a = ring(-h / 2),
    b = ring(h / 2);
  return [
    { p: b, cut: false },
    { p: [...a].reverse(), cut: false },
    ...a.map((p, i) => {
      const j = (i + 1) % sides;
      return { p: [p, a[j], b[j], b[i]], cut: false };
    }),
  ];
}
export function block(w: number, h: number, d: number): Solid {
  const s = prism(4, Math.SQRT1_2, 1),
    turn = new THREE.Matrix4().makeRotationY(Math.PI / 4).premultiply(new THREE.Matrix4().makeScale(w, h, d));
  return s.map((f) => ({ ...f, p: f.p.map((p) => p.clone().applyMatrix4(turn)) }));
}
const shave = (s: Solid, n: THREE.Vector3, d: number) => split(s, n.normalize(), d, false)[0] ?? s;
/** A block with its edges taken off, worn a little differently at each. */
export function worn(w: number, h: number, d: number, R: Random, much = 0.07): Solid {
  let s = block(w, h, d);
  for (const [a, b] of [
    [0, 1],
    [1, 2],
    [0, 2],
  ])
    for (const i of [1, -1])
      for (const j of [1, -1]) {
        const n = [0, 0, 0],
          half = [w / 2, h / 2, d / 2];
        n[a] = i;
        n[b] = j;
        s = shave(s, V(...n), (half[a] + half[b]) / Math.SQRT2 - Math.min(w, h, d) * much * (0.5 + R()));
      }
  return s;
}
/** A stone about two units across, with this many sides worn onto it. */
export function stone(sides: number, R: Random): Solid {
  let s = block(2, 2, 2);
  const turn = R() * 6;
  for (let i = 0; i < sides; i++) {
    // Spread evenly over a ball, then nudged.
    const y = 1 - (2 * (i + 0.5)) / sides,
      a = i * 2.39996 + turn,
      r = Math.sqrt(1 - y * y);
    s = shave(
      s,
      V(r * Math.cos(a) + (R() - 0.5) * 0.5, y + (R() - 0.5) * 0.5, r * Math.sin(a) + (R() - 0.5) * 0.5),
      0.72 + R() * 0.2,
    );
  }
  const by = V(0.8 + R() * 0.5, 0.55 + R() * 0.35, 0.75 + R() * 0.4);
  return s.map((f) => ({ ...f, p: f.p.map((p) => p.clone().multiply(by)) }));
}
/** A six-sided crystal that comes to a point. */
export function crystal(R: Random): Solid {
  let s = prism(6, 0.42, 2.6);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    s = shave(s, V(Math.cos(a), 0.62, -Math.sin(a)), 0.78 + R() * 0.12);
  }
  return s;
}
