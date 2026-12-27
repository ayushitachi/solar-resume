// Ferns, built leaf by leaf: small ones that cover the islands' banks, and tree ferns with a trunk.
import * as THREE from 'three';

const { sin, cos, PI } = Math;
type P = [number, number, number];

/** size: how long its leaves are. pairs: leaflets on each side of one. trunk: how high the leaves start. */
export function fern(leaves: number, pairs: number, size: number, trunk: number) {
  const at: number[] = [],
    normal: number[] = [],
    kind: number[] = [];
  const tri = (a: P, b: P, c: P, va: number, vb: number, vc: number, wood = 0) => {
    const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      v = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]),
      n = u.cross(v).normalize();
    if (!wood && n.y < 0) n.negate();
    at.push(...a, ...b, ...c);
    kind.push(va, wood, vb, wood, vc, wood);
    for (const q of [a, b, c]) {
      if (wood) n.set(q[0], 0.08, q[2]).normalize(); // a trunk is round
      normal.push(n.x, n.y, n.z);
    }
  };
  for (let i = 0; i < leaves; i++) {
    const turn = (i / leaves) * 2 * PI + 0.5 * sin(i * 7.3),
      ring = i % 3, // the youngest leaves stand up, and the oldest hang
      rise = [1.25, 0.85, 0.5][ring] * (trunk ? 0.62 : 1),
      long = size * (0.82 + 0.18 * sin(i * 4.1)) * (1 - 0.12 * ring),
      stem = (t: number): P => {
        const out = long * (0.12 * t + 0.72 * t ** 1.25),
          up = trunk + long * (rise * t * (1 - 0.52 * t) - 0.42 * t ** 3);
        return [sin(turn) * out, up, cos(turn) * out];
      },
      side = [cos(turn), 0, -sin(turn)];
    for (let k = 0; k < pairs; k++) {
      const t0 = 0.1 + (0.9 * k) / pairs,
        t1 = 0.1 + (0.9 * (k + 1)) / pairs,
        a = stem(t0),
        b = stem(t0 + (t1 - t0) * 0.78),
        tip = stem(Math.min(1.04, t1 + 0.05)),
        wide = long * 0.25 * sin(PI * Math.min(1, (0.12 + 0.88 * t0) ** 0.62)) ** 0.9 + long * 0.012;
      for (const s of [-1, 1]) {
        const e = tip.map((v, j) => v + side[j] * s * wide) as P;
        e[1] -= wide * 0.32;
        tri(a, b, e, t0 * 0.5, t1 * 0.5, 0.55 + 0.45 * t1);
      }
      const w = long * 0.008 * (1.3 - t0),
        c = stem(t1);
      tri(
        a.map((v, j) => v - side[j] * w) as P,
        a.map((v, j) => v + side[j] * w) as P,
        c,
        t0 * 0.4,
        t0 * 0.4,
        t1 * 0.5,
      );
    }
  }
  if (trunk) {
    const round = 10,
      rows = 9,
      p = (i: number, j: number): P => {
        const y = (trunk * 1.04 * j) / rows,
          a = (i / round) * 2 * PI + j * 0.4,
          r = size * (0.062 + 0.03 * (1 - j / rows) ** 3 + 0.02 * (j / rows) ** 4) * (1 + 0.16 * sin(i * 5 + j * 3));
        return [sin(a) * r + 0.05 * trunk * sin((j / rows) * 2.4), y - 0.1, cos(a) * r];
      };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < round; i++) {
        tri(p(i, j), p(i + 1, j), p(i + 1, j + 1), 0, 0, 0, 1);
        tri(p(i, j), p(i + 1, j + 1), p(i, j + 1), 0, 0, 0, 1);
      }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('aV', new THREE.Float32BufferAttribute(kind, 2));
}
