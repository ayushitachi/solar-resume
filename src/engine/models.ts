// Small models put together from simple shapes: people, animals, boats and homes.
import * as THREE from 'three';

export const C = (hex: string) => new THREE.Color(hex).convertSRGBToLinear();
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** What a piece of a model is made of. The shader reads these. */
export const BODY = 0,
  SKIN = 1,
  TRIM = 2,
  LIGHT = 3,
  LIMB = 4,
  DARK = 5,
  BLOOM = 6;

export type Piece = [shape: THREE.BufferGeometry, material: number, swing?: number];
/** Join simple shapes into one model. Each piece: [geometry, material, swing]. */
export function build(...pieces: Piece[]) {
  const p: number[] = [],
    n: number[] = [],
    r: number[] = [];
  for (const [g0, role, swing = 0] of pieces) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    for (const v of g.attributes.position.array) p.push(v);
    for (const v of g.attributes.normal.array) n.push(v);
    for (let i = 0; i < g.attributes.position.count; i++) r.push(role, swing);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    .setAttribute('aR', new THREE.Float32BufferAttribute(r, 2));
}
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z) as THREE.BufferGeometry;
export const ball = (rx: number, ry: number, rz: number, x = 0, y = 0, z = 0, k = 10): THREE.BufferGeometry =>
  new THREE.SphereGeometry(1, k, Math.max(6, k - 2)).scale(rx, ry, rz).translate(x, y, z);
export const lathe = (points: number[][], k = 12): THREE.BufferGeometry =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    k,
  );
export const rod = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, k = 6): THREE.BufferGeometry => {
  const d = b.clone().sub(a),
    g = new THREE.CylinderGeometry(r1, r0, d.length(), k).translate(0, d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  return g.translate(a.x, a.y, a.z);
};

/** A person, one unit tall, in the dress of their world. They face +z. */
export function person(world: string) {
  const robe = lathe([
    [0, 0.02],
    [0.17, 0.02],
    [0.155, 0.2],
    [0.125, 0.46],
    [0.135, 0.66],
    [0.115, 0.76],
    [0.05, 0.81],
    [0, 0.81],
  ]);
  const head = ball(0.072, 0.085, 0.078, 0, 0.885, 0.01),
    arm = rod(V(0.12, 0.7, 0.02), V(0.17, 0.52, 0.17), 0.035, 0.028),
    arm2 = rod(V(-0.12, 0.7, 0), V(-0.15, 0.46, 0.05), 0.035, 0.028);
  const base: Piece[] = [
    [robe, BODY],
    [head, SKIN],
    [ball(0.0105, 0.014, 0.008, 0.029, 0.893, 0.0835, 6), DARK],
    [ball(0.0105, 0.014, 0.008, -0.029, 0.893, 0.0835, 6), DARK],
    [arm, BODY],
    [arm2, BODY],
  ];
  const hats: Record<string, Piece[]> = {
    shigoto: [
      [
        lathe(
          [
            [0.19, 0.9],
            [0, 1.02],
            [0.0, 1.021],
          ],
          14,
        ),
        TRIM,
      ],
      [box(0.27, 0.07, 0.25, 0, 0.52, 0), TRIM],
      [box(0.15, 0.16, 0.06, 0, 0.55, -0.14), TRIM],
    ], // a woven hat and a wide sash
    taito: [
      [ball(0.085, 0.075, 0.09, 0, 0.93, 0), TRIM],
      [ball(0.03, 0.03, 0.03, 0, 1.02, 0, 6), SKIN],
      [
        lathe([
          [0.1, 0.76],
          [0.12, 0.8],
          [0.09, 0.83],
        ]),
        TRIM,
      ],
    ], // knitted hat and scarf
    srishti: [
      [
        lathe([
          [0.13, 0.62],
          [0.17, 0.72],
          [0.1, 0.8],
        ]),
        TRIM,
      ],
      [ball(0.08, 0.05, 0.085, 0, 0.955, -0.01), DARK],
    ], // a shawl
    afrek: [
      [ball(0.098, 0.115, 0.092, 0, 0.895, -0.034, 12), BODY],
      [
        lathe([
          [0.155, 0.66],
          [0.13, 0.76],
          [0.085, 0.83],
        ]),
        BODY,
      ],
      [new THREE.TorusGeometry(0.082, 0.016, 6, 16).scale(1, 1.2, 1).rotateX(-0.12).translate(0, 0.893, 0.03), TRIM],
      [
        lathe([
          [0.19, 0.3],
          [0.19, 0.36],
          [0.17, 0.36],
        ]),
        TRIM,
      ],
    ], // a hooded cloak
    yachay: [
      [
        lathe(
          [
            [0.23, 0.38],
            [0.21, 0.52],
            [0.1, 0.8],
          ],
          4,
        ).rotateY(Math.PI / 4),
        TRIM,
      ],
      [
        lathe([
          [0.09, 0.9],
          [0.085, 0.97],
          [0, 1.06],
        ]),
        TRIM,
      ],
      [box(0.022, 0.1, 0.03, 0.078, 0.86, 0), TRIM],
      [box(0.022, 0.1, 0.03, -0.078, 0.86, 0), TRIM],
    ], // a poncho and an ear-flap hat
    korero: [
      [
        lathe([
          [0.21, 0.24],
          [0.17, 0.6],
          [0.11, 0.8],
        ]),
        TRIM,
      ],
      [ball(0.08, 0.055, 0.085, 0, 0.95, -0.012), DARK],
    ], // a long cloak
    wimbo: [
      [new THREE.TorusGeometry(0.088, 0.014, 6, 16, Math.PI).translate(0, 0.9, 0), DARK],
      [ball(0.022, 0.042, 0.042, 0.08, 0.885, 0, 8), TRIM],
      [ball(0.022, 0.042, 0.042, -0.08, 0.885, 0, 8), TRIM],
      [ball(0.074, 0.05, 0.08, 0, 0.945, -0.012), DARK],
      [
        lathe([
          [0.13, 0.62],
          [0.14, 0.74],
          [0.08, 0.82],
        ]),
        TRIM,
      ],
    ], // headphones and a loose scarf
    taith: [
      [ball(0.125, 0.13, 0.125, 0, 0.89, 0, 14), TRIM],
      [
        lathe([
          [0.18, 0.7],
          [0.15, 0.78],
          [0.1, 0.82],
        ]),
        TRIM,
      ],
      [new THREE.TorusGeometry(0.066, 0.016, 6, 16).translate(0, 0.89, 0.108), TRIM],
      [new THREE.CircleGeometry(0.062, 14).translate(0, 0.89, 0.118), LIGHT],
      [box(0.2, 0.2, 0.1, 0, 0.6, -0.17), DARK],
      [rod(V(0.06, 0.7, -0.17), V(0.05, 0.93, -0.1), 0.016), DARK],
    ], // an old brass diving helmet, with a light inside
    eiga: [
      [ball(0.105, 0.035, 0.105, 0.02, 0.96, -0.01, 12), TRIM],
      [
        lathe([
          [0.115, 0.76],
          [0.12, 0.8],
          [0.085, 0.84],
        ]),
        TRIM,
      ],
      [ball(0.076, 0.05, 0.082, 0, 0.935, -0.014), DARK],
    ], // a beret and a scarf
  };
  return build(...base, ...hats[world]);
}
/** A four-legged animal about one unit tall at the back, facing +z. */
interface Animal {
  leg?: number;
  long?: number;
  neck?: number;
  /** How far the neck leans forward. */
  lean?: number;
  antlers?: boolean;
  ears?: number;
  pack?: boolean;
  wool?: number;
  mane?: boolean;
}
export function beast({
  leg = 0.5,
  long = 0.42,
  neck = 0.4,
  lean = 0.6,
  antlers,
  ears = 0.07,
  pack,
  wool = 0,
  mane,
}: Animal) {
  const y = leg + 0.17,
    tip = V(0, y + 0.1 + Math.cos(lean) * neck, long * 0.8 + Math.sin(lean) * neck),
    out: Piece[] = [];
  out.push(
    [ball(0.17 + wool, 0.19 + wool, long, 0, y, 0, 12), BODY],
    [rod(V(0, y + 0.03, long * 0.72), tip, 0.105 + wool * 0.6, 0.065 + wool * 0.4, 8), BODY],
    [ball(0.062, 0.075, 0.13, 0, tip.y + 0.02, tip.z + 0.07), BODY],
    [ball(0.05, 0.05, 0.06, 0, tip.y, tip.z + 0.17), DARK],
  );
  for (const s of [1, -1]) {
    out.push([
      rod(V(s * 0.05, tip.y + 0.06, tip.z), V(s * 0.075, tip.y + 0.07 + ears, tip.z - 0.02), 0.022, 0.006, 5),
      BODY,
    ]);
    for (const f of [1, -1])
      out.push([
        rod(V(s * 0.09, y - 0.05, f * long * 0.68), V(s * 0.09, 0, f * long * 0.7), 0.05, 0.028, 6),
        LIMB,
        s * f,
      ]);
    if (antlers)
      for (const [a, b] of [
        [V(0.04, 0.08, -0.01), V(0.16, 0.3, -0.1)],
        [V(0.16, 0.3, -0.1), V(0.2, 0.5, 0.02)],
        [V(0.12, 0.22, -0.06), V(0.15, 0.32, 0.1)],
        [V(0.18, 0.4, -0.04), V(0.27, 0.46, 0.05)],
      ])
        out.push([
          rod(V(s * a.x, tip.y + a.y, tip.z + a.z), V(s * b.x, tip.y + b.y, tip.z + b.z), 0.016, 0.009, 5),
          SKIN,
        ]);
  }
  out.push([
    rod(V(0, y + 0.08, -long * 0.95), V(0, y - (mane ? 0.32 : 0.02), -long * 1.15), mane ? 0.05 : 0.03, 0.012, 6),
    mane ? DARK : BODY,
  ]);
  if (mane) out.push([rod(V(0, y + 0.12, long * 0.62), V(0, tip.y + 0.09, tip.z - 0.05), 0.06, 0.05, 5), DARK]);
  if (pack) out.push([box(0.46, 0.2, 0.34, 0, y + 0.1, -0.03), TRIM], [box(0.26, 0.16, 0.3, 0, y + 0.26, -0.03), SKIN]);
  return build(...out);
}
export const ant = () =>
  build(
    [ball(0.16, 0.15, 0.24, 0, 0.32, -0.3), BODY],
    [ball(0.11, 0.1, 0.15, 0, 0.3, 0.02), BODY],
    [ball(0.12, 0.11, 0.12, 0, 0.36, 0.26), BODY],
    ...[1, -1].flatMap((s): Piece[] => [
      [rod(V(s * 0.05, 0.44, 0.32), V(s * 0.12, 0.62, 0.5), 0.012), DARK],
      ...[-0.1, 0.02, 0.13].map((z, i): Piece => [
        rod(V(s * 0.08, 0.3, z), V(s * 0.3, 0, z * 2.4), 0.02, 0.012, 5),
        LIMB,
        i % 2 ? s : -s,
      ]),
    ]),
    [new THREE.IcosahedronGeometry(0.19, 0).translate(0, 0.64, 0.02), LIGHT],
  );
export const bird = () => {
  // wings are flat triangles that beat
  const w = (s: number): THREE.BufferGeometry =>
    new THREE.BufferGeometry()
      .setAttribute(
        'position',
        new THREE.Float32BufferAttribute(
          [0, 0, 0.16, s * 0.55, 0, 0.1, 0, 0, -0.12, s * 0.55, 0, 0.1, s * 1.1, 0, -0.12, 0, 0, -0.12],
          3,
        ),
      )
      .setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3));
  return build([ball(0.07, 0.06, 0.3, 0, 0, 0, 8), BODY], [w(1), LIMB, 1], [w(-1), LIMB, 1]);
};
export function boat(sail: boolean) {
  const hull = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
      .scale(0.3, 0.34, 1)
      .translate(0, 0.22, 0),
    p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = Math.abs(p.getZ(i));
    p.setY(i, p.getY(i) + z ** 3 * 0.3);
  } // the ends turn up
  hull.computeVertexNormals();
  const parts: Piece[] = [
    [hull, BODY],
    [
      new THREE.CircleGeometry(1, 14)
        .rotateX(-Math.PI / 2)
        .scale(0.28, 1, 0.86)
        .translate(0, 0.2, 0),
      DARK,
    ],
    [ball(0.07, 0.17, 0.07, 0, 0.44, -0.5), TRIM],
    [ball(0.05, 0.05, 0.05, 0, 0.66, -0.5, 7), SKIN],
    [ball(0.05, 0.07, 0.05, 0, 0.6, 0.74, 7), LIGHT],
    [rod(V(0, 0.2, 0.74), V(0, 0.56, 0.74), 0.012), DARK],
  ];
  if (sail) {
    const s = new THREE.PlaneGeometry(1, 1, 6, 6),
      q = s.attributes.position; // a sail with wind in it
    for (let i = 0; i < q.count; i++) {
      const u = q.getX(i) + 0.5,
        v = q.getY(i) + 0.5;
      q.setXYZ(
        i,
        0.02 + Math.sin(u * 3.1) * Math.sin(v * 2.6 + 0.3) * 0.2,
        0.42 + v * 1.45,
        0.3 - u * (1.05 - v * 0.8),
      );
    }
    s.computeVertexNormals();
    parts.push([s, SKIN], [rod(V(0, 0.2, 0.31), V(0, 1.95, 0.31), 0.022, 0.012), DARK]);
  }
  return build(...parts);
}
export function whale() {
  const g = new THREE.SphereGeometry(1, 28, 16),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      k = z < 0 ? (1 + z) ** 0.75 * 0.94 + 0.06 : 1 - z * z * 0.12;
    p.setXYZ(i, p.getX(i) * 0.26 * k, p.getY(i) * 0.24 * k + (z < 0 ? z * z * 0.07 : 0), z);
  }
  g.computeVertexNormals();
  const fluke = (s: number) =>
      ball(0.27, 0.018, 0.1, s * 0.2, 0.07, -1.04, 10).applyMatrix4(new THREE.Matrix4().makeRotationY(0)),
    fin = (s: number) =>
      ball(0.26, 0.02, 0.085, 0, 0, 0, 10)
        .rotateZ(s * -0.5)
        .translate(s * 0.38, -0.16, 0.36);
  return build(
    [g, BODY],
    [fluke(1), BODY],
    [fluke(-1), BODY],
    [fin(1), BODY],
    [fin(-1), BODY],
    [ball(0.03, 0.06, 0.09, 0, 0.21, -0.42, 7), BODY],
  );
}
/** A house with lit windows. */
export function house(tall = 1) {
  const roof = new THREE.CylinderGeometry(1, 1, 1.42, 3, 1).toNonIndexed().rotateX(-Math.PI / 2);
  roof.computeBoundingBox();
  const top = roof.boundingBox!.max.y > 0.9 ? 1 : -1;
  roof.scale(0.76, 0.46 * top, 1).translate(0, tall + 0.21, 0);
  if (top < 0) roof.computeVertexNormals(); // a pitched roof
  return build(
    [box(1, tall, 1.15, 0, tall / 2, 0), BODY],
    [roof, TRIM],
    [box(0.16, 0.5, 0.16, 0.26, tall + 0.42, -0.2), DARK],
    [box(0.2, 0.26, 0.02, -0.24, tall * 0.52, 0.58), LIGHT],
    [box(0.2, 0.26, 0.02, 0.24, tall * 0.52, 0.58), LIGHT],
    [box(0.02, 0.26, 0.22, 0.505, tall * 0.52, 0.1), LIGHT],
    [box(0.02, 0.26, 0.22, -0.505, tall * 0.52, 0.1), LIGHT],
  );
}
export const tent = () =>
  build(
    [
      lathe(
        [
          [0.95, 0],
          [0.6, 0.42],
          [0.1, 1.05],
          [0, 1.05],
        ],
        8,
      ),
      BODY,
    ],
    [
      new THREE.CircleGeometry(0.26, 3, Math.PI / 2 - (Math.PI / 3) * 0)
        .scale(1, 1.5, 1)
        .rotateX(-0.62)
        .translate(0, 0.3, 0.8),
      LIGHT,
    ],
    ...[0.12, -0.1].map((x): Piece => [rod(V(x * 0.4, 0.98, 0), V(x * 1.6, 1.28, x * 0.6), 0.016), DARK]),
  );
export function cairn() {
  // stones, each a little smaller than the one below
  const out: Piece[] = [];
  let y = 0;
  for (let i = 0; i < 7; i++) {
    const w = 0.42 * (1 - i * 0.115),
      h = 0.115 * (1 - i * 0.05),
      g = new THREE.IcosahedronGeometry(1, 1)
        .scale(w, h, w * 0.86)
        .rotateY(i * 2.3)
        .rotateZ(Math.sin(i * 3.1) * 0.09);
    out.push([g.translate(Math.sin(i * 2.1) * 0.05, y + h, Math.cos(i * 1.7) * 0.04), i % 3 === 1 ? TRIM : BODY]);
    y += h * 1.86;
  }
  return build(...out);
}
export function tree() {
  // a cherry tree in flower
  const out: Piece[] = [
    [rod(V(), V(0.05, 0.42, 0), 0.055, 0.04), DARK],
    [rod(V(0.05, 0.4, 0), V(0.26, 0.7, 0.08), 0.035, 0.018), DARK],
    [rod(V(0.05, 0.4, 0), V(-0.22, 0.68, -0.05), 0.035, 0.018), DARK],
  ];
  for (const [x, y, z, r] of [
    [0.02, 0.88, 0, 0.27],
    [0.3, 0.76, 0.08, 0.21],
    [-0.27, 0.74, -0.06, 0.22],
    [0.06, 0.72, 0.24, 0.19],
    [0.0, 0.74, -0.24, 0.2],
  ])
    out.push([new THREE.IcosahedronGeometry(1, 2).scale(r, r * 0.74, r).translate(x, y, z), BLOOM]);
  return build(...out);
}
export function train() {
  const out: Piece[] = []; // five cars; it runs along +z
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 11.4;
    out.push(
      [box(2.5, 2.5, 10.9, 0, 1.5, z), BODY],
      [box(2.56, 0.85, 10.1, 0, 1.95, z), LIGHT],
      [box(2.58, 0.16, 10.9, 0, 1.02, z), TRIM],
    );
    for (let k = -4; k <= 4; k++) out.push([box(2.62, 0.9, 0.22, 0, 1.95, z + k * 1.13), BODY]);
  }
  out.push(
    [ball(1.24, 1.05, 3.2, 0, 1.25, 28.4, 12), BODY],
    [ball(1.24, 1.05, 3.2, 0, 1.25, -28.4, 12), BODY],
    [box(1.5, 0.2, 0.3, 0, 0.8, 31.2), LIGHT],
  );
  return build(...out);
}
export function lotus() {
  const out: Piece[] = [[ball(0.1, 0.09, 0.1, 0, 0.12, 0, 8), LIGHT]];
  for (const [n, r, tilt, s] of [
    [8, 0.24, 1.05, 1],
    [6, 0.13, 0.55, 0.85],
  ])
    for (let i = 0; i < n; i++)
      out.push([
        ball(0.085 * s, 0.24 * s, 0.03, 0, 0.2 * s, 0, 8)
          .rotateX(tilt)
          .rotateY((i / n) * 6.283 + tilt)
          .translate(Math.sin((i / n) * 6.283 + tilt) * r * 0.3, 0.02, Math.cos((i / n) * 6.283 + tilt) * r * 0.3),
        BLOOM,
      ]);
  out.push([new THREE.CircleGeometry(0.62, 18).rotateX(-Math.PI / 2).translate(0.1, 0.015, 0.05), TRIM]);
  return build(...out);
}
