// The paper crane that carries visitors over Shigoto.
import * as THREE from 'three';
import { BODY, build, LIMB, type Piece, TRIM } from './models';

/** A flat piece of paper through a list of points. */
function fold(...points: number[][]): THREE.BufferGeometry {
  const p: number[] = [];
  for (let i = 1; i + 1 < points.length; i++) p.push(...points[0], ...points[i], ...points[i + 1]);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
/** The paper crane, as it comes out of a real sheet: layered wings with a crease down each, a split tail and a bent beak. */
export function origami() {
  const out: Piece[] = [];
  for (const s of [1, -1]) {
    out.push(
      // The body: two folds on each side, one lying over the other.
      [fold([0, 0.13, 0.4], [s * 0.19, 0.03, 0.06], [0, -0.17, 0.07]), BODY],
      [fold([0, 0.13, -0.4], [0, -0.17, -0.07], [s * 0.19, 0.03, -0.06]), BODY],
      [fold([s * 0.19, 0.03, 0.06], [s * 0.19, 0.03, -0.06], [0, -0.17, -0.07], [0, -0.17, 0.07]), BODY],
      [fold([s * 0.012, 0.1, 0.36], [s * 0.225, 0.05, 0.02], [s * 0.04, -0.12, 0.1]), BODY],
      [fold([s * 0.012, 0.1, -0.36], [s * 0.04, -0.12, -0.1], [s * 0.225, 0.05, -0.02]), BODY],
      // The back, where the visitor stands, printed red.
      [fold([0, 0.115, 0.36], [s * 0.2, 0.055, 0.0], [0, 0.115, -0.36]), TRIM],
      // Neck and tail: narrow strips folded in half, with a crease along the middle.
      [fold([s * 0.055, 0.02, 0.24], [s * 0.028, 0.4, 0.6], [0, 0.37, 0.65], [0, -0.05, 0.4]), BODY],
      [fold([s * 0.028, 0.4, 0.6], [0, 0.75, 0.9], [0, 0.37, 0.65]), BODY],
      [fold([0, 0.06, 0.22], [s * 0.055, 0.02, 0.24], [s * 0.028, 0.4, 0.6], [0, 0.44, 0.58]), BODY],
      [fold([0, 0.44, 0.58], [s * 0.028, 0.4, 0.6], [0, 0.75, 0.9]), BODY],
      [fold([0, 0.77, 0.9], [s * 0.034, 0.66, 0.86], [0, 0.6, 1.2]), TRIM],
      [fold([0, 0.64, 0.84], [0, 0.6, 1.2], [s * 0.034, 0.66, 0.86]), TRIM],
      [fold([s * 0.055, 0.02, -0.24], [0, -0.05, -0.4], [0, 0.31, -0.7], [s * 0.03, 0.34, -0.66]), BODY],
      [fold([s * 0.03, 0.34, -0.66], [0, 0.31, -0.7], [0, 0.66, -1.1]), BODY],
      [fold([0, 0.06, -0.22], [0, 0.37, -0.64], [s * 0.03, 0.34, -0.66], [s * 0.055, 0.02, -0.24]), BODY],
      [fold([0, 0.37, -0.64], [0, 0.66, -1.1], [s * 0.03, 0.34, -0.66]), TRIM],
    );
    // Wings: a front half that lifts, a back half that drops, and a second sheet showing under the first.
    const front = [0.05, 0.42, 0.85, 1.25, 1.62].map((x, i) => [
        s * x,
        0.085 + [0, 0.05, 0.075, 0.07, 0.035][i],
        [0.34, 0.33, 0.24, 0.09, -0.13][i],
      ]),
      crease = front.map(([x, y], i) => [
        x,
        y + [0.02, 0.028, 0.028, 0.02, 0.0][i],
        [0.02, 0.03, 0.01, -0.04, -0.13][i],
      ]),
      rear = front.map(([x, y], i) => [
        x,
        y - [0.01, 0.016, 0.02, 0.014, 0][i],
        [-0.34, -0.29, -0.22, -0.17, -0.13][i],
      ]);
    for (let i = 0; i < 4; i++)
      out.push(
        [fold(front[i], front[i + 1], crease[i + 1], crease[i]), LIMB, 1],
        [fold(crease[i], crease[i + 1], rear[i + 1], rear[i]), i > 1 ? 8 : LIMB, 1],
      );
    const under = (p: number[], d: number, k: number) => [p[0] * k, p[1] - d, p[2] * 0.93 + 0.015];
    for (let i = 0; i < 3; i++)
      out.push([
        fold(
          under(front[i], 0.03, 0.96),
          under(front[i + 1], 0.022, 0.96),
          under(rear[i + 1], 0.022, 0.96),
          under(rear[i], 0.03, 0.96),
        ),
        8,
        1,
      ]);
    // A band of red near the tip.
    const lift = (p: number[]) => [p[0], p[1] + 0.006, p[2]],
      part = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
    out.push([
      fold(
        lift(part(front[2], front[3], 0.55)),
        lift(front[3]),
        lift(crease[3]),
        lift(part(crease[2], crease[3], 0.55)),
      ),
      8,
      1,
    ]);
  }
  return build(...out);
}
