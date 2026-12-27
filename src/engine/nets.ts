// Turns a solid described by a formula into a mesh, by the "surface nets" method: one corner in every cell the surface
// passes through, placed at the middle of the crossings.
import * as THREE from 'three';

/** How far a point is from the surface of something. Below zero is inside it. */
export type Distance = (x: number, y: number, z: number) => number;

/** Which way is out of the solid, from the slope of the distance. */
export function outward(f: Distance, x: number, y: number, z: number, out: THREE.Vector3, e = 0.03) {
  return out
    .set(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e))
    .normalize();
}

export function mesh(f: Distance, half: number, cells: number) {
  const n = cells + 1,
    size = (half * 2) / cells,
    at = (i: number, j: number, k: number) => i + n * (j + n * k),
    field = new Float32Array(n * n * n),
    corner = new Int32Array(n * n * n).fill(-1),
    pos: number[] = [],
    normal: number[] = [],
    index: number[] = [],
    out = new THREE.Vector3();
  for (let k = 0, q = 0; k < n; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) field[q++] = f(i * size - half, j * size - half, k * size - half);
  for (let k = 0; k < cells; k++)
    for (let j = 0; j < cells; j++)
      for (let i = 0; i < cells; i++) {
        let x = 0,
          y = 0,
          z = 0,
          hits = 0;
        const cross = (a: number[], b: number[]) => {
          const p = field[at(i + a[0], j + a[1], k + a[2])],
            q = field[at(i + b[0], j + b[1], k + b[2])];
          if (p < 0 === q < 0) return;
          const t = p / (p - q);
          x += a[0] + (b[0] - a[0]) * t;
          y += a[1] + (b[1] - a[1]) * t;
          z += a[2] + (b[2] - a[2]) * t;
          hits++;
        };
        for (const [a, b] of EDGES) cross(a, b);
        if (!hits) continue;
        corner[at(i, j, k)] = pos.length / 3;
        const p = [(i + x / hits) * size - half, (j + y / hits) * size - half, (k + z / hits) * size - half];
        pos.push(...p);
        normal.push(...outward(f, p[0], p[1], p[2], out).toArray());
      }
  // Every edge of the grid that the surface crosses gets one square, between the four cells around it.
  for (let k = 1; k < cells; k++)
    for (let j = 1; j < cells; j++)
      for (let i = 1; i < cells; i++) {
        const here = field[at(i, j, k)] < 0;
        const face = (next: number, a: number, b: number, c: number, d: number) => {
          if (field[next] < 0 === here) return;
          const [p, q, r, s] = [a, b, c, d].map((v) => corner[v]);
          if (here) index.push(p, q, r, p, r, s);
          else index.push(p, r, q, p, s, r);
        };
        face(at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k));
        face(at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1));
        face(at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** The twelve edges of a cell, as pairs of corners. */
const EDGES = [0, 1, 2].flatMap((axis) =>
  [0, 1].flatMap((u) =>
    [0, 1].map((v) => {
      const a = [0, 0, 0],
        b = [0, 0, 0];
      a[(axis + 1) % 3] = b[(axis + 1) % 3] = u;
      a[(axis + 2) % 3] = b[(axis + 2) % 3] = v;
      b[axis] = 1;
      return [a, b];
    }),
  ),
);
