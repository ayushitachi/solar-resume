// Builds the shapes of Taito's forest: tubes for trunks and logs, boards, stones, and squares that carry a painted twig.
import * as THREE from 'three';
import { Twig } from './leaves';

/** What a piece is made of. The shader in timber.ts reads these. */
export const BARK = 0,
  LEAF = 1,
  BOARD = 2,
  PAINT = 3,
  GLOW = 4,
  IRON = 5,
  STONE = 6,
  ROOF = 7,
  END = 8;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type V3 = THREE.Vector3;
const UP = V(0, 1, 0);
export type Dice = () => number;
/** The same row of numbers every time. */
export function dice(seed: number): Dice {
  return () => {
    seed = (seed * 16807 + 11) % 2147483647;
    return (seed & 0xfffff) / 0xfffff;
  };
}

/** Collects points and triangles. Each point also knows its material, how open to the sky it is, how freely it sways, and a number of its own. */
export class Carver {
  private p: number[] = [];
  private n: number[] = [];
  private r: number[] = [];
  private u: number[] = [];
  private i: number[] = [];
  get count() {
    return this.p.length / 3;
  }
  point(p: V3, n: V3, u: number, v: number, role: number, open = 1, sway = 0, own = 0) {
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.r.push(role, open, sway, own);
    this.u.push(u, v);
    return this.count - 1;
  }
  face(...q: number[]) {
    for (let k = 1; k + 1 < q.length; k++) this.i.push(q[0], q[k], q[k + 1]);
  }
  /**
   * A tube through some points. shape: pushes the side in or out, from the way round (0 to 6.28) and the way along (0 to 1).
   * turns: how often the bark repeats round it.
   */
  tube(
    path: V3[],
    radii: number[],
    sides: number,
    {
      role = BARK,
      turns = 2,
      shape,
      cap = false,
      own = 0,
      open = () => 1,
      sway = () => 0,
    }: {
      role?: number;
      turns?: number;
      shape?: (a: number, t: number) => number;
      cap?: boolean;
      own?: number;
      open?: (t: number) => number;
      sway?: (t: number) => number;
    } = {},
  ) {
    const start = this.count,
      last = path.length - 1,
      rings: V3[][] = [];
    let side = V(),
      along = 0;
    const runs: number[] = [];
    path.forEach((c, i) => {
      const d = path[Math.min(last, i + 1)]
        .clone()
        .sub(path[Math.max(0, i - 1)])
        .normalize();
      if (!i) side = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : UP.clone();
      side.addScaledVector(d, -side.dot(d)).normalize(); // carried along, so that the tube never twists
      const other = V().crossVectors(d, side);
      if (i) along += c.distanceTo(path[i - 1]);
      runs.push(along);
      rings.push(
        Array.from({ length: sides }, (_, k) => {
          const a = (k / sides) * Math.PI * 2,
            r = radii[i] * (shape ? shape(a, i / last) : 1);
          return c
            .clone()
            .addScaledVector(side, Math.cos(a) * r)
            .addScaledVector(other, Math.sin(a) * r);
        }),
      );
    });
    rings.forEach((ring, i) => {
      const t = i / last;
      for (let k = 0; k <= sides; k++) {
        const at = ring[k % sides],
          round = ring[(k + 1) % sides].clone().sub(ring[(k + sides - 1) % sides]),
          on = rings[Math.min(last, i + 1)][k % sides].clone().sub(rings[Math.max(0, i - 1)][k % sides]);
        this.point(
          at,
          V().crossVectors(round, on).normalize(),
          (k / sides) * turns,
          runs[i],
          role,
          open(t),
          sway(t),
          own,
        );
      }
    });
    const w = sides + 1;
    for (let i = 0; i < last; i++)
      for (let k = 0; k < sides; k++) {
        const a = start + i * w + k;
        this.face(a, a + 1, a + w + 1, a + w);
      }
    if (cap)
      for (const i of [0, last]) {
        const n = path[i]
            .clone()
            .sub(path[i ? last - 1 : 1])
            .normalize(),
          q = rings[i].map((p, k) => {
            const a = (k / sides) * Math.PI * 2;
            return this.point(p, n, Math.cos(a), Math.sin(a), END, 1, 0, own);
          });
        this.face(...(i ? q : q.reverse()));
      }
  }
  log(a: V3, b: V3, r: number, own = 0, sides = 8, role = BARK, r2 = r) {
    this.tube([a, b], [r, r2], sides, { role, own, turns: 1, cap: true });
  }
  /** A squared timber between two points. wide goes sideways and tall goes up, as far as its direction allows. */
  beam(a: V3, b: V3, wide: number, tall: number, role = BOARD, own = 0, up = UP) {
    const d = b.clone().sub(a),
      long = d.length();
    d.normalize();
    const side = V()
        .crossVectors(d, Math.abs(d.dot(up)) > 0.98 ? V(0, 0, 1) : up)
        .normalize(),
      top = V().crossVectors(side, d);
    this.block(
      a.clone().add(b).multiplyScalar(0.5),
      side.multiplyScalar(wide / 2),
      top.multiplyScalar(tall / 2),
      d.multiplyScalar(long / 2),
      role,
      own,
    );
  }
  /** A block from its middle and three half-edges. The grain runs along the last of them. */
  block(c: V3, x: V3, y: V3, z: V3, role = BOARD, own = 0) {
    const lx = x.length(),
      ly = y.length(),
      lz = z.length(),
      flat = (out: V3, u: V3, v: V3, lu: number, lv: number) => {
        const n = out.clone().normalize(),
          q = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([s, t]) =>
            this.point(
              c.clone().add(out).addScaledVector(u, s).addScaledVector(v, t),
              n,
              s * lu,
              t * lv,
              role,
              1,
              0,
              own,
            ),
          );
        this.face(...(V().crossVectors(u, v).dot(out) > 0 ? q : q.reverse()));
      };
    for (const s of [1, -1]) {
      flat(x.clone().multiplyScalar(s), y, z, ly, lz);
      flat(y.clone().multiplyScalar(s), x, z, lx, lz);
      flat(z.clone().multiplyScalar(s), x, y, lx, ly);
    }
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, role = BOARD, own = 0) {
    const e = [V(w / 2), V(0, h / 2), V(0, 0, d / 2)].sort((a, b) => a.length() - b.length()); // the grain follows the longest side
    this.block(V(x, y, z), e[0], e[1], e[2], role, own);
  }
  /**
   * A square with a twig on it, growing from a point. Its light comes from round, the middle of the crown it belongs to,
   * so that a crown is shaded as one soft shape. bend: how far its end hangs down.
   */
  twig(
    at: V3,
    way: V3,
    side: V3,
    size: number,
    round: V3,
    { wide = 1, bend = 0, parts = 1, open = 1, sway = 1, own = 0 } = {},
  ) {
    const flat = V().crossVectors(side, way).normalize(),
      first = this.count;
    for (let i = 0; i <= parts; i++) {
      const t = i / parts,
        c = at.clone().addScaledVector(way, size * t);
      c.y -= bend * size * t * t;
      for (const s of [-1, 1]) {
        const p = c.clone().addScaledVector(side, (s * size * wide) / 2),
          n = p
            .clone()
            .sub(round)
            .normalize()
            .addScaledVector(flat, flat.dot(p.clone().sub(round)) < 0 ? -0.35 : 0.35);
        this.point(p, n.normalize(), (s + 1) / 2, t, LEAF, open, sway * (0.3 + 0.7 * t), own);
      }
      if (i) {
        const a = first + i * 2;
        this.face(a - 2, a - 1, a + 1, a);
      }
    }
  }
  /** A weathered stone. */
  rock(at: V3, size: V3, seed: number, detail = 3) {
    const g = new THREE.IcosahedronGeometry(1, detail),
      p = g.attributes.position,
      R = dice(seed * 977 + 13),
      cuts = Array.from({ length: 9 }, () => ({
        n: V(R() - 0.5, R() - 0.4, R() - 0.5).normalize(),
        d: 0.62 + R() * 0.3,
      })),
      seen = new Map<string, number>(),
      q = V();
    // Flat faces are cut off a ball, which gives a stone its edges.
    const shape = (v: V3) => {
      const o = v.clone();
      for (const { n, d } of cuts) {
        const over = o.dot(n) - d;
        if (over > 0) o.addScaledVector(n, -over * 0.9);
      }
      const w = Math.sin(v.x * 5 + seed) * Math.sin(v.y * 4.3 + seed * 2) * Math.sin(v.z * 4.7);
      return o
        .multiplyScalar(1 + w * 0.06)
        .multiply(size)
        .add(at);
    };
    for (let i = 0; i < p.count; i += 3) {
      const t = [0, 1, 2].map((k) => {
        q.fromBufferAttribute(p, i + k).normalize();
        const id = `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)}`;
        if (!seen.has(id)) {
          const e = 0.09,
            s = Math.abs(q.y) > 0.9 ? V(1) : UP,
            a = V().crossVectors(s, q).normalize(),
            b = V().crossVectors(q, a),
            c = shape(q),
            n = V()
              .crossVectors(
                shape(q.clone().addScaledVector(a, e).normalize()).sub(c),
                shape(q.clone().addScaledVector(b, e).normalize()).sub(c),
              )
              .normalize();
          seen.set(id, this.point(c, n, q.x, q.z, STONE, 0.6 + 0.4 * Math.max(0, q.y + 0.4), 0, seed % 1));
        }
        return seen.get(id)!;
      });
      this.face(...t);
    }
  }
  done() {
    const g = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
      .setAttribute('aR', new THREE.Float32BufferAttribute(this.r, 4))
      .setAttribute('aU', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(
      this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1),
    );
    return g;
  }
}

// ---------------------------------------------------------------- trees, one unit tall
export type Kind = 'pine' | 'birch' | 'spruce' | 'giant' | 'bush' | 'fern' | 'sapling' | 'broad';
/** What each kind usually carries. */
export const CARRIES: Record<Kind, Twig> = {
  pine: Twig.Pine,
  birch: Twig.Birch,
  spruce: Twig.Spruce,
  giant: Twig.Oak,
  bush: Twig.Berry,
  fern: Twig.Fern,
  sapling: Twig.Birch,
  broad: Twig.Oak,
};
/** Any direction, with a lean toward one. */
const toward = (R: Dice, d: V3, loose: number) =>
  V(R() - 0.5, R() - 0.5, R() - 0.5)
    .multiplyScalar(2 * loose)
    .add(d)
    .normalize();
/** Something at right angles to a direction. */
const across = (R: Dice, d: V3) =>
  V()
    .crossVectors(d, V(R() - 0.5, R() - 0.5, R() - 0.5))
    .normalize();

/** Twigs in every direction round a point. */
function clump(c: Carver, R: Dice, at: V3, round: V3, size: number, many: number, lift: number, loose = 0.75) {
  const out = at.clone().sub(round).normalize();
  for (let i = 0; i < many; i++) {
    const way = toward(R, out.clone().multiplyScalar(0.7).addScaledVector(UP, lift), loose),
      from = at.clone().addScaledVector(way, -size * 0.35),
      far = from.distanceTo(round);
    c.twig(from, way, across(R, way), size * (0.8 + R() * 0.45), round, {
      own: R(),
      open: Math.min(1, 0.35 + far * 2.6),
    });
  }
}

/** How a giant's side stands in and out: roots like buttresses, and deep ridges in the bark. */
const buttress = (a: number, y: number) =>
  1 +
  Math.exp(-y * 30) *
    (0.5 * Math.max(0, Math.cos(a * 6 + 1 + 0.7 * Math.sin(a * 2))) ** 1.4 + 0.16 * Math.cos(a * 3 + 2)) +
  0.035 * Math.sin(a * 3 + y * 9) +
  0.02 * Math.sin(a * 11 + Math.sin(y * 30) * 1.4) +
  0.012 * Math.sin(a * 23 + Math.sin(y * 50 + a) * 1.2);

/** One tree. near: with everything, or light enough for the distance. seed: which of its kind. */
export function plant(kind: Kind, near: boolean, seed: number): THREE.BufferGeometry {
  const c = new Carver(),
    R = dice(seed * 7919 + kind.length * 131 + 17),
    round = near ? 9 : 5,
    /** A trunk that wanders a little on its way up. */
    trunk = (profile: [y: number, r: number][], sway: number, turns: number, sides = round) => {
      const p = R() * 6,
        q = R() * 6,
        at = (y: number) => V(Math.sin(y * 5 + p) * sway * y, y, Math.cos(y * 4.3 + q) * sway * y);
      c.tube(
        profile.map(([y]) => at(y)),
        profile.map(([, r]) => r),
        sides,
        { turns, own: R() },
      );
      return at;
    },
    limb = (a: V3, b: V3, r: number, droop = 0) => {
      const m = a.clone().lerp(b, 0.5);
      m.y += a.distanceTo(b) * droop;
      c.tube([a, m, b], [r, r * 0.7, r * 0.3], near ? 5 : 3, { turns: 1, own: R(), open: () => 0.75 });
      return (t: number) => {
        const s = 1 - t;
        return a
          .clone()
          .multiplyScalar(s * s)
          .addScaledVector(m, 2 * s * t)
          .addScaledVector(b, t * t);
      };
    };
  if (kind === 'pine') {
    // Bare and copper for most of its height, with a few flat clouds of needles at the top.
    const at = trunk(
        [
          [-0.02, 0.031],
          [0, 0.026],
          [0.012, 0.0205],
          [0.05, 0.0178],
          [0.3, 0.0152],
          [0.6, 0.0118],
          [0.8, 0.0078],
          [0.95, 0.003],
        ],
        0.028,
        2,
      ),
      n = near ? 13 : 8;
    for (let i = 0; i < 4 && near; i++) {
      const y = 0.34 + i * 0.075,
        a = R() * 6.28;
      limb(at(y), at(y).add(V(Math.cos(a) * 0.05, 0.008, Math.sin(a) * 0.05)), 0.0026); // dead branches
    }
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1),
        y = 0.6 + k * 0.34,
        a = i * 2.4 + R() * 0.6,
        long = 0.19 * (1 - k * 0.72) * (0.75 + R() * 0.45),
        from = at(y),
        to = from.clone().add(V(Math.cos(a) * long, 0.035 + 0.03 * k, Math.sin(a) * long)),
        on = limb(from, to, 0.0052 * (1.25 - k * 0.7), 0.1),
        mid = from.clone().add(V(0, -0.05, 0));
      for (const t of near ? [0.55, 0.8, 1] : [0.85])
        clump(c, R, on(t), mid, near ? 0.066 : 0.125, near ? 5 : 4, 0.9, 0.7);
    }
    clump(c, R, at(0.95), at(0.88), near ? 0.075 : 0.12, near ? 7 : 4, 1);
  } else if (kind === 'birch' || kind === 'sapling') {
    const low = kind === 'birch',
      at = trunk(
        [
          [-0.02, 0.024],
          [0, 0.0185],
          [0.02, 0.0145],
          [0.25, 0.012],
          [0.5, 0.009],
          [0.75, 0.0055],
          [0.96, 0.0016],
        ],
        0.05,
        1,
      ),
      n = near ? 17 : 9;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1),
        y = (low ? 0.36 : 0.18) + k * (low ? 0.56 : 0.74),
        a = i * 2.4 + R() * 0.7,
        long =
          (0.055 + 0.19 * Math.sin(Math.min(1, (1 - k) * 1.5 + 0.12) * 1.57)) *
          (0.7 + R() * 0.5) *
          (k < 0.12 ? 0.7 : 1),
        from = at(y),
        to = from.clone().add(V(Math.cos(a) * long, long * 0.62, Math.sin(a) * long)),
        on = limb(from, to, 0.0042 * (1.2 - k * 0.8), 0.06),
        mid = at(Math.min(0.72, y + 0.04));
      for (const t of near ? [0.4, 0.62, 0.84, 1] : [0.62, 1])
        clump(c, R, on(t).add(V(0, -0.008, 0)), mid, near ? 0.074 : 0.135, 3, -0.15, 0.95);
    }
    clump(c, R, at(0.94), at(0.8), near ? 0.08 : 0.13, 4, 0.8);
  } else if (kind === 'broad') {
    // A short trunk under one full, round crown, as a tree grows where it has the field to itself.
    const at = trunk(
        [
          [-0.03, 0.044],
          [0, 0.032],
          [0.03, 0.025],
          [0.2, 0.021],
          [0.42, 0.016],
          [0.7, 0.007],
        ],
        0.05,
        2,
        near ? 9 : 5,
      ),
      mid = V(at(0.62).x, 0.6, at(0.62).z),
      n = near ? 46 : 19,
      lumps = Array.from({ length: 6 }, (_, i) => V(Math.cos(i * 2.4), R() * 1.3 - 0.4, Math.sin(i * 2.4)).normalize());
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + R(),
        from = at(0.24 + i * 0.045);
      limb(from, V(mid.x + Math.cos(a) * 0.2, 0.5 + R() * 0.2, mid.z + Math.sin(a) * 0.2), 0.009, 0.05);
    }
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.62,
        a = i * 2.39996 + R() * 0.4,
        flat = Math.sqrt(Math.max(0, 1 - y * y)),
        way = V(Math.cos(a) * flat, y, Math.sin(a) * flat),
        out = 0.8 + 0.34 * Math.max(...lumps.map((l) => l.dot(way))) ** 3 - R() * 0.12;
      clump(
        c,
        R,
        mid.clone().add(V(way.x * 0.3 * out, way.y * 0.33 * out, way.z * 0.3 * out)),
        mid,
        near ? 0.125 : 0.215,
        near ? 4 : 3,
        0.25,
        0.8,
      );
    }
  } else if (kind === 'spruce') {
    const at = trunk(
        [
          [-0.02, 0.022],
          [0, 0.017],
          [0.03, 0.0135],
          [0.5, 0.0075],
          [0.98, 0.001],
        ],
        0.006,
        2,
        near ? 7 : 4,
      ),
      tiers = near ? 19 : 9;
    for (let i = 0; i < tiers; i++) {
      const k = i / (tiers - 1),
        y = 0.075 + k * 0.89,
        reach = (0.205 * (1 - k) ** 0.82 + 0.022) * (0.88 + R() * 0.2),
        n = Math.round((near ? 9 : 6) - k * 3),
        turn = R() * 6;
      for (let j = 0; j < n; j++) {
        const a = turn + ((j + R() * 0.4) / n) * 6.283,
          out = V(Math.cos(a), 0.1 + 0.5 * k, Math.sin(a)).normalize(),
          side = V(-Math.sin(a), 0, Math.cos(a)).applyAxisAngle(out, (R() - 0.5) * 0.7),
          size = reach * (0.85 + R() * 0.3);
        c.twig(at(y), out, side, size, V(0, y - 0.24, 0), {
          wide: near ? 0.72 : 1.02,
          bend: 0.42 - 0.3 * k,
          parts: near ? 3 : 1,
          open: 0.55 + 0.45 * k,
          sway: 0.5,
          own: R(),
        });
        if (near && j % 2)
          c.twig(at(y - 0.012), out, V().crossVectors(out, side), size * 0.8, V(0, y - 0.2, 0), {
            wide: 0.34,
            bend: 0.5 - 0.3 * k,
            parts: 2,
            open: 0.4,
            sway: 0.5,
            own: R(),
          }); // hanging twigs give a bough some depth
      }
    }
    clump(c, R, V(0, 0.96, 0), V(0, 0.85, 0), 0.045, 4, 2, 0.3);
  } else if (kind === 'giant') {
    const profile: [number, number][] = [
        [-0.012, 0.079],
        [0.004, 0.075],
        [0.012, 0.0705],
        [0.024, 0.0655],
        [0.042, 0.061],
        [0.065, 0.0575],
        [0.1, 0.0545],
        [0.15, 0.052],
        [0.22, 0.0495],
        [0.31, 0.0465],
        [0.4, 0.0425],
        [0.5, 0.0365],
        [0.6, 0.029],
        [0.72, 0.02],
        [0.84, 0.011],
        [0.95, 0.003],
      ],
      spine = (y: number) => V(Math.sin(y * 4 + seed) * 0.022 * y, y, Math.cos(y * 3 + seed) * 0.022 * y),
      rows = profile.flatMap(([y, r], i) => {
        const b = profile[i + 1];
        return near && b
          ? [
              [y, r],
              [(y + b[0]) / 2, (r + b[1]) / 2],
            ]
          : [[y, r]];
      });
    c.tube(
      rows.map(([y]) => spine(y)),
      rows.map(([, r]) => r),
      near ? 72 : 20,
      { turns: 9, own: R(), shape: (a, t) => buttress(a, Math.max(0, rows[Math.round(t * (rows.length - 1))][0])) },
    );
    // Roots leave the foot and wind away over the ground.
    for (let i = 0; i < 9; i++) {
      const p: V3[] = [],
        n = near ? 9 : 5;
      let a = i * 0.7 + R() * 0.35,
        far = 0.052;
      const long = 0.075 + R() * 0.045,
        turn = (R() - 0.5) * 0.24;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        p.push(
          V(
            Math.cos(a) * far,
            0.034 * (1 - t) ** 3.2 - 0.0005 - 0.0075 * t * t + 0.0022 * Math.sin(t * 9 + i),
            Math.sin(a) * far,
          ),
        );
        far += long / n;
        a += turn * t + Math.sin(k * 1.7 + i) * 0.035;
      }
      c.tube(
        p,
        p.map((_, k) => 0.0125 * (1 - k / n) ** 0.8 + 0.0016),
        near ? 9 : 5,
        { turns: 2, own: R(), open: (t) => 0.6 + 0.4 * t },
      );
    }
    const n = near ? 20 : 14;
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1),
        y = 0.42 + k * 0.48,
        a = i * 2.4 + R() * 0.4,
        long = (0.33 - 0.22 * k) * (0.8 + R() * 0.3),
        from = spine(y),
        to = from.clone().add(V(Math.cos(a) * long, long * (0.3 + 0.35 * k), Math.sin(a) * long)),
        on = limb(from, to, 0.0135 * (1 - k * 0.72), 0.12),
        mid = from.clone().add(V(0, -0.07, 0));
      for (const t of near ? [0.42, 0.58, 0.74, 0.88, 1] : [0.55, 0.85]) {
        const q = on(t);
        clump(c, R, q, mid, near ? 0.066 : 0.12, near ? 5 : 5, 0.35, 0.85);
        if (t > 0.5 && t < 1)
          for (const s of [1, -1]) {
            const b = a + s * 0.9,
              e = q.clone().add(V(Math.cos(b) * long * 0.36, long * 0.12, Math.sin(b) * long * 0.36));
            if (near) limb(q, e, 0.004 * (1 - k * 0.6), 0.1);
            clump(c, R, e, mid, near ? 0.066 : 0.12, near ? 5 : 3, 0.35, 0.85);
          }
      }
    }
    clump(c, R, spine(0.95), spine(0.8), near ? 0.09 : 0.15, 8, 0.8);
  } else if (kind === 'bush') {
    const n = near ? 34 : 12,
      mid = V(0, -0.1, 0);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / n) * 0.42,
        way = toward(R, V(Math.cos(a) * r * 1.8, 0.85, Math.sin(a) * r * 1.8), 0.3);
      c.twig(
        V(Math.cos(a) * r, -0.05 - r * 0.2, Math.sin(a) * r),
        way,
        across(R, way),
        (near ? 0.62 : 0.85) * (1 - r * 0.6),
        mid,
        {
          own: R(),
          open: 0.45 + r,
          parts: near ? 2 : 1,
          bend: 0.12,
        },
      );
    }
  } else {
    // A fern: a ring of fronds that arch over.
    const n = near ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + R() * 0.4,
        up = 0.7 + R() * 0.6,
        way = V(Math.cos(a), up, Math.sin(a)).normalize(),
        side = V(-Math.sin(a), 0, Math.cos(a));
      c.twig(V(Math.cos(a) * 0.03, -0.02, Math.sin(a) * 0.03), way, side, 0.95 + R() * 0.3, V(0, -0.5, 0), {
        wide: 0.44,
        bend: 0.55 + R() * 0.2,
        parts: near ? 5 : 2,
        open: 0.7,
        own: R(),
      });
    }
  }
  return c.done();
}

// ---------------------------------------------------------------- what people have built, in metres
/** A lantern: an iron cap and foot with a warm pane between them. */
function lantern(c: Carver, x: number, y: number, z: number, k = 1) {
  c.box(0.3 * k, 0.4 * k, 0.3 * k, x, y, z, GLOW, 0.5);
  c.box(0.42 * k, 0.07 * k, 0.42 * k, x, y + 0.23 * k, z, IRON);
  c.box(0.24 * k, 0.09 * k, 0.24 * k, x, y + 0.31 * k, z, IRON);
  c.box(0.38 * k, 0.06 * k, 0.38 * k, x, y - 0.22 * k, z, IRON);
  for (const s of [1, -1])
    for (const t of [1, -1]) c.box(0.035 * k, 0.42 * k, 0.035 * k, x + s * 0.155 * k, y, z + t * 0.155 * k, IRON);
}
/** A post beside the trail with a lantern on its arm. */
export function lamppost() {
  const c = new Carver();
  c.tube([V(0, -0.5, 0), V(0.03, 1.4, 0), V(-0.02, 3.1, 0.02)], [0.12, 0.095, 0.085], 7, {
    turns: 1,
    cap: true,
    own: 0.3,
  });
  c.beam(V(-0.25, 2.85, 0), V(0.85, 2.95, 0), 0.1, 0.12, BOARD, 0.4);
  c.beam(V(0, 2.3, 0), V(0.5, 2.88, 0), 0.07, 0.08, BOARD, 0.6);
  c.box(0.025, 0.3, 0.025, 0.72, 2.78, 0, IRON);
  lantern(c, 0.72, 2.36, 0);
  return c.done();
}
/** A log cabin that faces +z: round logs notched at the corners, a shingled roof, a stone foot and a chimney. */
export function cabin(seed: number) {
  const c = new Carver(),
    R = dice(seed * 311 + 7),
    w = 3.1,
    d = 3.6,
    r = 0.215,
    rows = 9,
    step = r * 1.84,
    foot = 0.55,
    eave = foot + rows * step,
    ridge = eave + 2.55,
    over = 0.42;
  for (let i = 0; i < 22; i++) {
    const s = i % 4,
      t = (R() - 0.5) * 2;
    c.rock(
      s < 2 ? V(t * w, 0.12, (s ? 1 : -1) * d) : V((s % 2 ? 1 : -1) * w, 0.12, t * d),
      V(0.5 + R() * 0.25, 0.42, 0.42),
      seed * 50 + i,
      1,
    );
  }
  c.box(w * 2 - 0.1, 3, d * 2 - 0.1, 0, -1.1, 0, STONE); // down into the hill it stands on
  for (let i = 0; i < rows; i++) {
    const y = foot + r + i * step,
      j = () => (R() - 0.5) * 0.16;
    for (const s of [1, -1]) {
      c.log(V(s * w, y, -d - over + j()), V(s * w, y, d + over + j()), r, R());
      c.log(V(-w - over + j(), y + step / 2, s * d), V(w + over + j(), y + step / 2, s * d), r, R());
    }
  }
  for (let i = 0; i < 6; i++) {
    const y = eave + r + step * (i + 0.5),
      half = (w + 0.15) * (1 - (y - eave) / (ridge - eave));
    if (half > 0.25) for (const s of [1, -1]) c.log(V(-half, y, s * d), V(half, y, s * d), r, R());
  }
  // The roof: rows of boards, each lying over the one below it.
  const out = w + 0.95,
    fall = (ridge - eave) / w,
    rowsUp = 9;
  for (const s of [1, -1]) {
    const down = V(s, -fall, 0).normalize(),
      up = V(s * fall, 1, 0).normalize(),
      long = Math.hypot(out, out * fall);
    for (let i = 0; i < rowsUp; i++) {
      const pieces = 7;
      for (let k = 0; k < pieces; k++) {
        const z0 = -d - 0.75 + (k / pieces) * (2 * d + 1.5),
          z1 = -d - 0.75 + ((k + 1) / pieces) * (2 * d + 1.5) - 0.03,
          mid = V(0, ridge + 0.28, (z0 + z1) / 2)
            .addScaledVector(down, long * ((i + 0.5) / rowsUp) + (R() - 0.5) * 0.09)
            .addScaledVector(up, (R() - 0.5) * 0.03);
        c.block(
          mid,
          V(0, 0, (z1 - z0) / 2),
          up.clone().addScaledVector(down, 0.1).multiplyScalar(0.05),
          down
            .clone()
            .addScaledVector(up, 0.09)
            .multiplyScalar((long / rowsUp) * 0.6),
          ROOF,
          R(),
        );
      }
    }
    for (const z of [d + 0.78, -d - 0.78])
      c.beam(V(0, ridge + 0.16, z), V(0, ridge + 0.16, z).addScaledVector(down, long + 0.1), 0.09, 0.32, BOARD, 0.2);
    c.log(V(s * (w + 0.55), eave - 0.03, -d - 0.7), V(s * (w + 0.55), eave - 0.03, d + 0.7), 0.13, R(), 7);
  }
  c.log(V(0, ridge + 0.36, -d - 0.85), V(0, ridge + 0.36, d + 0.85), 0.16, R(), 8);
  // The door, its frame, a step and a lamp beside it.
  const front = d + r + 0.03;
  c.box(1.5, 2.75, 0.1, -0.9, foot + 1.42, front, PAINT, 0.4);
  for (const s of [1, -1]) c.box(0.16, 2.95, 0.2, -0.9 + s * 0.82, foot + 1.45, front + 0.02, BOARD, 0.1);
  c.box(1.95, 0.2, 0.26, -0.9, foot + 2.98, front + 0.03, BOARD, 0.7);
  for (const y of [0.55, 2.1]) c.box(1.25, 0.09, 0.05, -0.9, foot + y, front + 0.07, IRON);
  c.box(0.07, 0.3, 0.12, -0.38, foot + 1.35, front + 0.09, IRON);
  c.box(2.3, 0.2, 1.1, -0.9, foot - 0.2, front + 0.5, BOARD, 0.3);
  c.box(2.0, 0.2, 0.6, -0.9, foot - 0.45, front + 1.15, BOARD, 0.9);
  lantern(c, 0.28, foot + 2.45, front + 0.28, 0.85);
  c.box(0.05, 0.05, 0.35, 0.28, foot + 2.78, front + 0.15, IRON);
  const pane = (x: number, y: number, z: number, side: boolean) => {
    const put = (a: number, h: number, t: number, da: number, dy: number, out2: number, role: number, own: number) =>
      side
        ? c.box(t, h, a, x + Math.sign(x) * out2, y + dy, z + da, role, own)
        : c.box(a, h, t, x + da, y + dy, z + Math.sign(z) * out2, role, own);
    put(1.12, 1.12, 0.04, 0, 0, 0, GLOW, 0.2);
    for (const s of [1, -1]) {
      put(0.14, 1.42, 0.16, s * 0.62, 0, 0.03, PAINT, 0.9);
      put(1.42, 0.14, 0.16, 0, s * 0.62, 0.03, PAINT, 0.9);
      put(0.5, 1.3, 0.07, s * 0.98, 0, 0.03, PAINT, 0.4); // shutters
    }
    put(0.06, 1.1, 0.07, 0, 0, 0.02, PAINT, 0.9);
    put(1.1, 0.06, 0.07, 0, 0, 0.02, PAINT, 0.9);
  };
  pane(1.5, foot + 1.95, front, false);
  pane(w + r + 0.03, foot + 1.95, -0.6, true);
  pane(-w - r - 0.03, foot + 1.95, 0.6, true);
  pane(0, eave + 0.95, front, false);
  for (let i = 0; i < 26; i++) {
    const y = eave - 0.6 + (i >> 1) * 0.3;
    c.rock(
      V(1.35 + (i % 2 ? 0.24 : -0.24), y, -1.7 + (i % 4 < 2 ? 0.05 : -0.05)),
      V(0.36, 0.2, 0.42),
      seed * 90 + i,
      1,
    );
  }
  // Firewood under the eaves.
  for (let i = 0; i < 30; i++) {
    const row = Math.floor(i / 8),
      x = -w - r - 0.42;
    c.log(
      V(x - 0.34, 0.2 + row * 0.29, -2.9 + (i % 8) * 0.31 + (row % 2) * 0.14),
      V(x + 0.3, 0.2 + row * 0.29, -2.9 + (i % 8) * 0.31 + (row % 2) * 0.14),
      0.145,
      R(),
      6,
    );
  }
  return c.done();
}

/** The platform neighbours have built round a giant, high enough to walk under, with a stair that winds up to it. */
export function deck(high: number, inner: number, outer: number) {
  const c = new Carver(),
    R = dice(5),
    round = (a: number, r: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r),
    boards = 78;
  for (let i = 0; i < boards; i++) {
    const a = (i / boards) * 6.283,
      half = (Math.PI / boards) * 0.94,
      y = high + (R() - 0.5) * 0.03,
      r1 = outer + (R() - 0.5) * 0.3,
      own = R(),
      top = [round(a - half, inner, y), round(a + half, inner, y), round(a + half, r1, y), round(a - half, r1, y)],
      low = top.map((p) => p.clone().setY(y - 0.13)),
      put = (q: V3[], n: V3, uv: number[][]) =>
        c.face(...q.map((p, k) => c.point(p, n, uv[k][0], uv[k][1], BOARD, 1, 0, own)));
    const e = (outer * Math.PI) / boards,
      f = (inner * Math.PI) / boards,
      uv = [
        [-f, inner],
        [f, inner],
        [e, r1],
        [-e, r1],
      ];
    put([...top].reverse(), UP, [...uv].reverse());
    put(low, V(0, -1, 0), uv);
    put([top[2], top[3], low[3], low[2]].reverse(), round(a, 1, 0), [
      [-e, 0],
      [e, 0],
      [e, 0.13],
      [-e, 0.13],
    ]);
  }
  const hoop = (r: number, y: number, thick: number, n = 24) => {
    for (let i = 0; i < n; i++)
      c.log(round((i / n) * 6.283 - 0.02, r, y), round(((i + 1) / n) * 6.283 + 0.02, r, y), thick, R(), 7);
  };
  hoop(outer - 0.7, high - 0.32, 0.19);
  hoop((inner + outer) / 2, high - 0.32, 0.17, 18);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 6.283 + 0.1;
    c.log(round(a, inner - 1.3, high - 5.2), round(a, outer - 0.8, high - 0.5), 0.2, R(), 8, BARK, 0.16);
    c.log(round(a, inner - 1.4, high - 0.62), round(a, outer - 0.5, high - 0.62), 0.15, R(), 7);
  }
  // The rail stays open where the stair comes up.
  const n = 28,
    gate = 4.35,
    r = outer - 0.25,
    open = (a: number) => Math.abs(a - gate) < 0.17;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283,
      b = ((i + 1) / n) * 6.283;
    if (!open(a)) c.log(round(a, r, high - 0.3), round(a, r, high + 1.55), 0.085, R(), 6);
    if (!open(a) && !open(b) && !(a < gate && b > gate)) {
      c.log(round(a, r, high + 1.42), round(b, r, high + 1.42), 0.06, R(), 5);
      c.log(round(a, r, high + 0.75), round(b, r, high + 0.75), 0.045, R(), 5);
    }
    if (i % 4 === 1 && !open(a)) lantern(c, Math.sin(a) * r, high + 1.95, Math.cos(a) * r, 1.15);
  }
  const steps = 31,
    from = gate - 2.15,
    mid = outer + 1.25,
    stair = (k: number, far: number, lift = 0) => round(from + (gate - from) * k, far, 0.1 + k * (high - 0.1) + lift);
  for (let i = 0; i < steps; i++) {
    const k = (i + 1) / steps,
      a = from + (gate - from) * k,
      p = stair(k, mid),
      out = round(a, 1, 0),
      way = V(Math.cos(a), 0, -Math.sin(a));
    c.block(p, V(0, 0.06, 0), way.multiplyScalar(0.46), out.multiplyScalar(1.2), BOARD, R());
    if (i % 5 === 2) {
      const q = stair(k, mid + 1.1);
      c.log(q.clone().setY(-0.8), q.clone().setY(q.y + 1.4), 0.1, R(), 6);
      const s = stair(k, mid - 1);
      c.log(s.clone().setY(-0.8), s, 0.1, R(), 6);
    }
    if (i % 10 === 2) {
      const q = stair(k, mid + 1.1, 1.75);
      lantern(c, q.x, q.y, q.z);
    }
  }
  for (const [far, lift, thick] of [
    [mid + 1.1, -0.16, 0.13],
    [mid - 1, -0.16, 0.13],
    [mid + 1.1, 1.3, 0.055],
  ])
    c.tube(
      Array.from({ length: 17 }, (_, i) => stair(i / 16, far, lift)),
      Array(17).fill(thick),
      6,
      { turns: 1, own: far % 1 },
    );
  c.block(
    round(gate + 0.1, mid, high - 0.06),
    V(0, 0.07, 0),
    V(Math.cos(gate + 0.1), 0, -Math.sin(gate + 0.1)).multiplyScalar(1.35),
    round(gate + 0.1, 1.5, 0),
    BOARD,
    0.5,
  );
  return c.done();
}
/** A window in a giant, for the people who live inside: a pointed frame, a warm pane, a sill and a small hood. Faces +z. */
export function porthole(c: Carver, a: number, y: number, r: number) {
  const out = V(Math.sin(a), 0, Math.cos(a)),
    side = V(Math.cos(a), 0, -Math.sin(a)),
    at = (s: number, h: number, o: number) =>
      out
        .clone()
        .multiplyScalar(r + o)
        .addScaledVector(side, s)
        .setY(y + h);
  c.block(at(0, 0, -0.15), side.clone().multiplyScalar(0.5), out.clone().multiplyScalar(0.3), V(0, 0.85, 0), GLOW, 0.3);
  for (const s of [1, -1]) {
    c.beam(at(s * 0.58, -0.95, 0.1), at(s * 0.58, 0.85, 0.1), 0.3, 0.2, BOARD, 0.5);
    c.beam(at(s * 0.75, 0.72, 0.28), at(0, 1.42, 0.28), 0.2, 0.8, ROOF, 0.2, out);
  }
  c.beam(at(-0.85, -0.95, 0.28), at(0.85, -0.95, 0.28), 0.6, 0.16, BOARD, 0.2);
  c.beam(at(0, -0.8, 0.18), at(0, 0.85, 0.18), 0.08, 0.08, BOARD, 0.8);
}
/** The windows of one giant, for its shape in metres. */
export function windows(high: number, seed: number) {
  const c = new Carver(),
    R = dice(seed * 71 + 3);
  for (let i = 0; i < 13; i++) {
    const y = 15 + i * 2.1 + R() * 1.2,
      k = y / high,
      a = i * 2.4 + R() * 0.5;
    porthole(c, a, y, high * (k < 0.31 ? 0.052 - (k - 0.15) * 0.034 : 0.0465 - (k - 0.31) * 0.046));
  }
  return c.done();
}

/** Stones in a ring round charred logs. */
export function campfire() {
  const c = new Carver(),
    R = dice(9);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    c.rock(V(Math.sin(a) * 1.25, 0.08, Math.cos(a) * 1.25), V(0.34, 0.24 + R() * 0.08, 0.28), 700 + i, 2);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.2;
    c.log(
      V(Math.sin(a) * 0.95, 0.06, Math.cos(a) * 0.95),
      V(Math.sin(a) * -0.08, 0.95, Math.cos(a) * -0.08),
      0.1,
      R(),
      7,
      BARK,
      0.07,
    );
  }
  return c.done();
}

/** Stones, a fallen trunk, a stump and a bench made from a log. */
export function litterOf(kind: 'stone' | 'fallen' | 'stump' | 'bench', seed: number, near = true) {
  const c = new Carver(),
    R = dice(seed * 53 + 5);
  if (kind === 'stone') c.rock(V(0, 0.12, 0), V(1, 0.68, 0.84), seed + 0.37, near ? 5 : 2);
  else if (kind === 'fallen') {
    const n = near ? 14 : 5,
      path = Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        return V(Math.sin(t * 3 + seed) * 0.5, 0.42 + 0.12 * Math.sin(t * 5), (t - 0.5) * 15);
      });
    c.tube(
      path,
      path.map((_, i) => 0.78 - 0.32 * (i / n)),
      near ? 16 : 7,
      {
        turns: 3,
        cap: true,
        own: 0.2,
        shape: (a, t) => 1 + 0.07 * Math.sin(a * 5 + t * 8) + 0.04 * Math.sin(a * 11 + t * 20),
      },
    );
    for (let i = 0; i < 7; i++) {
      const p = path[1 + Math.floor(R() * (n - 2))],
        a = R() * 3.1;
      c.log(p, p.clone().add(V(Math.cos(a) * (0.9 + R()), Math.sin(a) * (0.9 + R()), 0.5)), 0.12, R(), 6, BARK, 0.05);
    }
    // The plate of roots it tore out of the ground.
    for (let i = 0; i < 11; i++) {
      const a = i * 0.571 + R() * 0.3,
        q = path[0],
        l = 1.1 + R() * 1.1;
      c.tube(
        [
          q,
          q.clone().add(V(Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, -0.35)),
          q.clone().add(V(Math.cos(a) * l, Math.sin(a) * l, -0.1 - R() * 0.5)),
        ],
        [0.34, 0.2, 0.05],
        6,
        { turns: 1, own: R() },
      );
    }
  } else if (kind === 'stump') {
    c.tube([V(0, -0.3, 0), V(0, 0.12, 0), V(0, 0.4, 0), V(0, 0.95, 0)], [1.25, 0.95, 0.76, 0.7], near ? 18 : 8, {
      turns: 3,
      cap: true,
      own: 0.6,
      shape: (a, t) => 1 + (1 - t) * 0.22 * Math.cos(a * 5 + seed) + 0.04 * Math.sin(a * 9),
    });
  } else {
    c.log(V(-1.8, 0.62, 0), V(1.8, 0.62, 0), 0.34, 0.4, 12);
    c.box(3.3, 0.09, 0.56, 0, 0.93, 0, BOARD, 0.6);
    for (const s of [1, -1]) c.log(V(s * 1.15, 0.2, -0.45), V(s * 1.15, 0.2, 0.45), 0.24, 0.7, 8);
  }
  return c.done();
}
