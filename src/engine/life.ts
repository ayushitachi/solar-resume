// Who lives here. Each world gets its own people, animals, boats, homes and customs, standing on the
// same ground as the landmarks. Everything moves in the vertex shader, so hundreds of them cost very little.
import * as THREE from 'three';
import type { Folk, Triple, View } from '../types';
import type { Ground } from './ground';

const C = (hex: string) => new THREE.Color(hex).convertSRGBToLinear();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** What a piece of a model is made of. The shader reads these. */
const BODY = 0,
  SKIN = 1,
  TRIM = 2,
  LIGHT = 3,
  LIMB = 4,
  DARK = 5,
  BLOOM = 6;

type Piece = [shape: THREE.BufferGeometry, material: number, swing?: number];
/** Join simple shapes into one model. Each piece: [geometry, material, swing]. */
function build(...pieces: Piece[]) {
  const p: number[] = [],
    n: number[] = [],
    r: number[] = [];
  for (const [g0, role, swing = 0] of pieces) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    p.push(...g.attributes.position.array);
    n.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) r.push(role, swing);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    .setAttribute('aR', new THREE.Float32BufferAttribute(r, 2));
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z) as THREE.BufferGeometry;
const ball = (rx: number, ry: number, rz: number, x = 0, y = 0, z = 0, k = 10): THREE.BufferGeometry =>
  new THREE.SphereGeometry(1, k, Math.max(6, k - 2)).scale(rx, ry, rz).translate(x, y, z);
const lathe = (points: number[][], k = 12): THREE.BufferGeometry =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    k,
  );
const rod = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, k = 6): THREE.BufferGeometry => {
  const d = b.clone().sub(a),
    g = new THREE.CylinderGeometry(r1, r0, d.length(), k).translate(0, d.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  return g.translate(a.x, a.y, a.z);
};

/** A person, one unit tall, in the dress of their world. They face +z. */
function person(world: string) {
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
function beast({ leg = 0.5, long = 0.42, neck = 0.4, lean = 0.6, antlers, ears = 0.07, pack, wool = 0, mane }: Animal) {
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
const ant = () =>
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
const bird = () => {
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
function boat(sail: boolean) {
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
function whale() {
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
function house(tall = 1) {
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
const tent = () =>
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
function cairn() {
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
function tree() {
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
function train() {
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
function lotus() {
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

// Where something is right now. aA: from and to on the ground. aB: speed, phase, size, height at the start.
// aD: how it moves, which way it faces, height at the end, and whether heights are measured from zero or the ground.
const MOTION = /* glsl */ `
attribute vec4 aA, aB, aD;
float surfaceAt(vec2 p){
#if BIOME == 2
  return land(p);
#else
  return max(land(p), SEA);
#endif
}
vec3 place(out float turn, out float grow, out float pitch){
  float way = aD.x, t = 0.; vec2 p = aA.xy, d = vec2(sin(aD.y), cos(aD.y)); grow = 1.; pitch = 0.; float y = aB.w;
  if (way > 2.5){ // a whale, rising out of the water and going back in
    float cycle = fract(uTime / 21. + aB.y); vec2 run = aA.zw - aA.xy; d = normalize(run); float a = clamp(cycle / .34, 0., 1.); p += run * a; y = sin(a * 3.14159) * aB.w - aB.z * .55; pitch = -cos(a * 3.14159) * .85; grow = step(cycle, .34);
  } else if (way > 1.5){ // round and round
    float a = uTime * aB.x / aA.z + aB.y * 6.28318; p = aA.xy + vec2(cos(a), sin(a) * .7) * aA.z * (.8 + .2 * sin(a * 1.7 + aB.y * 9.)); d = vec2(-sin(a), cos(a) * .7); y = aA.w + sin(a * 2.3 + aB.y * 30.) * 1.6;
  } else if (way > .5){
    vec2 run = aA.zw - aA.xy; float len = length(run); t = fract(aB.y + uTime * aB.x / len); p += run * t; d = run / len; grow = smoothstep(0., .03, t) * smoothstep(1., .97, t); y = mix(aB.w, aD.z, t);
#if BIOME == 0
    if (aD.w < -.5){ float z = p.y; p.x = river(z) + aA.x; d = normalize(vec2(river(z + sign(run.y)) - river(z), sign(run.y))); }
#endif
  }
  turn = atan(d.x, d.y); if (abs(aD.w) < .5 && way < 1.5) y += surfaceAt(p); if (aD.w < -.5) y -= .8;
  return vec3(p.x, y, p.y);
}
`;
const BEING = (LAND: string) => ({
  vertexShader:
    LAND +
    MOTION +
    /* glsl */ `
attribute vec2 aR; attribute vec3 aC, aT; varying vec3 vN, vW, vP, vTint, vTrim; varying float vRole; varying float vId;
void main(){
  float turn, grow, pitch; vec3 at = place(turn, grow, pitch), q = position, m = normal; vRole = aR.x; vP = position; vId = aB.y;
  float pace = aB.x * uTime / max(aB.z, .2), going = step(.5, aD.x) * step(aD.x, 1.5);
#if BEING == 0
  if (aR.x == 4.) q.z += (.55 - q.y) * -sin(pace * 2.6 + aR.y * 1.57 + aB.y * 40.) * .42 * going;
  q.y += abs(sin(pace * 2.6 + aB.y * 40.)) * .022 * going; q.x += sin(uTime * .9 + aB.y * 50.) * .014 * q.y * (1. - going) * step(aB.z, 4.); // people at rest still breathe and shift
#elif BEING == 1
  if (aR.x == 4.){ float beat = sin(uTime * 7. + aB.y * 60.) * smoothstep(-.3, .5, sin(uTime * .6 + aB.y * 20.)); q.y += abs(q.x) * (beat * .55 + .12); }
#elif BEING == 2
  float roll = sin(uTime * .9 + aB.y * 30.) * .07, dip = sin(uTime * .7 + aB.y * 17.) * .05; q.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * q.xy; q.yz = mat2(cos(dip), sin(dip), -sin(dip), cos(dip)) * q.yz;
#elif BEING == 3
  q.y += sin(uTime * 2.4 + q.z * 2.) * .05 * smoothstep(.3, -1., q.z); q.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * q.yz; m.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * m.yz;
#endif
  float c = cos(turn), s = sin(turn); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vN = normalize(R * m); vTint = aC; vTrim = aT; vW = at + R * q * aB.z * grow; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader:
    LAND +
    /* glsl */ `
varying vec3 vN, vW, vP, vTint, vTrim; varying float vRole, vId;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; int role = int(vRole + .5);
  vec3 a = vTint; if (role == 1) a = PALE; else if (role == 2) a = vTrim; else if (role == 5) a = vec3(.035, .028, .026);
#if WEAVE == 1
  if (role == 2){ float b = fract(vP.y * 13.); a = mix(a, vec3(.85, .16, .10), step(.62, b)); a = mix(a, vec3(.95, .68, .20), step(.84, b)); a *= .8 + .4 * step(.5, fract(atan(vP.x, vP.z) * 5.)) * step(.3, b); } // bands of colour, as in Andean cloth
#elif WEAVE == 2
  if (role == 0 && vP.y < .12) a = vTrim; if (role == 0 && vP.y > .17 && vP.y < .20) a = vTrim; // a border at the hem
#elif WEAVE == 3
  if (role == 2) a = mix(a, vec3(.03, .025, .02), step(.75, fract(vP.y * 9.)) * step(.5, fract(atan(vP.x, vP.z) * 3.5))); // a patterned cloak
#endif
  float sun = max(dot(n, uSunDir), 0.), side = pow(max(1. - abs(dot(n, rd)), 0.), 3.), under = .55 + .45 * n.y;
  vec3 c = a * (SUNLIGHT * sun + haze(vec3(0., 1., 0.)) * 2.2 * under + haze(normalize(vec3(rd.x, .12, rd.z))) * .5 + FILL * (.5 + .5 * max(dot(n, -rd), 0.)));
  c += haze(normalize(vec3(-rd.x, .1, -rd.z)) ) * side * .5 + SUNLIGHT * .16 * side * max(dot(rd, uSunDir), 0.) * (.3 + a);
  if (role == 6){ float f = vnoise(vP * 48.); c = mix(vTint * .45, mix(vTint, vec3(1.), .25), f) * (haze(vec3(0., 1., 0.)) * 1.6 + SUNLIGHT * .28 * (sun + .35) + vec3(dot(FILL, vec3(.6))) + .16) * (.7 + .3 * n.y); if (vnoise(vP * 62. + vId * 9.) < .34 + .25 * side) discard; }
  c += a * mix(vec3(1.), GLOWC, .45) * .55 * exp(-dist * .075) * (.35 + .65 * max(dot(n, -rd), 0.)); // up close, faces catch the light
  if (role == 3) c = GLOWC * (1.6 + .35 * sin(uTime * 3. + vId * 80.) + .2 * sin(uTime * 11. + vId * 30.));
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`,
});
// Lanterns, windows, fires and beads: soft points of light that move with whoever carries them.
const GLOW = (LAND: string) => ({
  vertexShader:
    LAND +
    MOTION +
    /* glsl */ `
attribute vec3 aC; attribute vec4 aO; varying vec3 vC; varying float vFire, vSeed;
void main(){
  float turn, grow, pitch; vec3 at = place(turn, grow, pitch); float c = cos(turn), s = sin(turn); at += mat3(c, 0., -s, 0., 1., 0., s, 0., c) * aO.xyz * grow;
  if (aD.y > 90.) at.y += sin(uTime * 1.1 + aB.y * 40.) * .10;
  vec4 m = viewMatrix * vec4(at, 1.); float size = abs(aO.w), px = uPx * projectionMatrix[1][1] * size / -m.z; vFire = step(aO.w, 0.); vSeed = aB.y; gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.5, 260.);
  vC = aC * grow * exp(-max(-m.z - 30., 0.) * uFog * .8) * min(1., px / 1.5) * (.88 + .12 * sin(uTime * 7. + aB.y * 90.));
}`,
  fragmentShader:
    LAND +
    /* glsl */ `
varying vec3 vC; varying float vFire, vSeed;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q), a = exp(-d * d * 26.) * 1.6 + exp(-d * d * 5.) * .20;
  if (vFire > .5){ vec2 f = vec2(q.x, -q.y + .15); f.x += (vnoise(vec3(f.y * 3. - uTime * 3.2, vSeed * 40., uTime)) - .5) * .5 * max(f.y + .2, 0.); float w = .24 * (1. - smoothstep(-.35, .75, f.y)) * smoothstep(-.42, -.2, f.y); a = smoothstep(w, w * .2, abs(f.x)) * step(.01, w) * 2.6 + exp(-d * d * 4.) * .30; }
  gl_FragColor = vec4(vC * a * smoothstep(1., .8, d), 1.); }`,
});
// Petals, fireflies, embers and snow.
const MOTE = (LAND: string) => ({
  vertexShader:
    LAND +
    /* glsl */ `
uniform float uPx; attribute vec4 aS; varying vec3 vC; varying float vA;
void main(){ vec3 s = position, w; float k = aS.x, z = aS.y, size = .10;
#if MOTE == 0
  float fall = fract(s.y - uTime * (.020 + .014 * k)); w = vec3(mod(s.x * 130. + uTime * (2. + 2. * k) + sin(uTime * .8 + k * 40.) * 2.5, 130.) - 50., fall * 64. + 1., -s.z * 110. + 6. + sin(uTime * .5 + k * 60.) * 2.); vC = mix(vec3(1., .46, .58), vec3(1., .78, .80), k) * .55; size = .20; vA = smoothstep(0., .1, fall) * smoothstep(1., .85, fall) * (.5 + .5 * abs(sin(uTime * 2. + k * 70.)));
#elif MOTE == 1
  w = vec3(s.x * 120. - 40. + sin(uTime * .31 + k * 50.) * 4., 0., -s.z * 130. - 8. + cos(uTime * .27 + k * 80.) * 4.); w.y = land(w.xz) + .6 + s.y * s.y * 9. + sin(uTime * .8 + k * 30.) * .6; vC = mix(uTintA, vec3(1., .85, .5), z) * 1.5; size = .16; vA = pow(.5 + .5 * sin(uTime * (.8 + k) + k * 90.), 4.);
#elif MOTE == 2
  float t = fract(k + uTime * (.16 + .10 * z)); w = s + vec3(sin(t * 9. + k * 50.) * .5 * t + t * t * 2.2, t * (4. + 4. * z), cos(t * 8. + z * 40.) * .5 * t); vC = mix(vec3(1., .55, .16), vec3(1., .14, .03), t) * 2.2; size = .09; vA = (1. - t) * smoothstep(0., .06, t);
#else
  float fall = fract(s.y - uTime * (.030 + .02 * k)); w = vec3(mod(s.x * 100. + sin(uTime * .4 + k * 60.) * 3. + uTime * 1.2, 100.) - 40., fall * 38., -s.z * 100. + 8.); vC = vec3(.62, .78, 1.) * .5; size = .11; vA = smoothstep(0., .08, fall) * smoothstep(1., .85, fall);
#endif
  vec4 m = viewMatrix * vec4(w, 1.); float px = uPx * projectionMatrix[1][1] * size * 2. / -m.z; gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.6, 40.); vA *= min(1., px / 1.6) * exp(-max(-m.z - 40., 0.) * .012) * smoothstep(2., 9., -m.z);
}`,
  fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * vA * exp(-d * d * 4.) * smoothstep(1., .8, d), 1.); }`,
});

// How light falls on living things in each landscape, as shader constants: sunlight, fill, skin, lamp.
const LOOK: [sun: string, fill: string, skin: string, lamp: string, weave: number][] = [
  ['vec3(.30, .17, .09)', 'vec3(.80, .54, .34)', 'vec3(.42, .27, .19)', 'vec3(1., .60, .26)', 0],
  ['vec3(2.2, 1.9, 1.6)', 'vec3(.16, .15, .16)', 'vec3(.55, .42, .34)', 'vec3(1., .62, .28)', 2],
  ['vec3(2.4, 1.6, 1.0)', 'vec3(.12, .15, .16)', 'vec3(.50, .33, .22)', 'vec3(1., .66, .26)', 2],
  ['vec3(4.2, 2.5, 1.3)', 'vec3(.34, .20, .14)', 'vec3(.48, .32, .22)', 'vec3(1., .56, .20)', 0],
  ['vec3(.65, .78, 1.0)', 'vec3(.30, .30, .36)', 'vec3(.46, .30, .22)', 'vec3(1., .62, .28)', 1],
  ['vec3(3.2, 1.9, 1.2)', 'vec3(.13, .10, .11)', 'vec3(.42, .27, .19)', 'vec3(1., .60, .26)', 3],
];

type XZ = [x: number, z: number];
/** A light that someone or something carries. */
interface Lamp {
  o: Triple;
  size: number;
  c?: THREE.Color;
}
interface Dress {
  tint: THREE.Color;
  trim?: THREE.Color;
}
/** One person, animal, boat or home, and how it moves. */
interface Being extends Dress {
  at: XZ;
  /** Where it walks to, or the size of its circle for things that fly. */
  to?: XZ;
  size: number;
  y?: number;
  y2?: number;
  speed?: number;
  phase?: number;
  turn?: number;
  /** 1 measures height from zero, -1 follows the river, and 0 stands on the ground. */
  fixed?: number;
  /** 0 stands, 1 walks, 2 circles and 3 leaps. */
  way?: number;
  /** Stays, even if it blocks the view of someone talking. */
  keep?: boolean;
  lamp?: Lamp | null;
  pack?: boolean;
}
interface Light {
  a: number[];
  b: number[];
  d: number[];
  c: THREE.Color;
  o: Triple;
  size: number;
}

export class Life {
  /** folk: the people here who have something to say. Fills this.people with { head, spot }. */
  people: { head: THREE.Vector3; spot: number; view: View }[] = [];
  private R: () => number;
  private lights: Light[] = [];
  private fires: number[][] = [];
  private cords: THREE.Vector3[] = [];
  private defs: Record<string, string | number>;
  private lamp: THREE.Color;
  private many: number;

  constructor(
    private ground: Ground,
    private world: string,
    folk: Folk[],
    private LAND: string,
  ) {
    this.R = ground.random;
    ground.uniforms.uPx = { value: 400 };
    const [sun, fill, pale, lamp, weave] = LOOK[ground.biome];
    this.defs = { SUNLIGHT: sun, FILL: fill, PALE: pale, GLOWC: lamp, WEAVE: weave };
    this.lamp = [C('#ffb45e'), C('#ffb866'), C('#ffbe5c'), C('#ff9a48'), C('#ffb968'), C('#ffae62')][ground.biome];
    this.many = ground.high ? 1 : 0.45;
    [this.city, this.north, this.sea, this.desert, this.heights, this.shore][ground.biome].call(this, folk);
    if (ground.shards) {
      // small crystals give way too
      const { aA, aB } = ground.shards.geometry.attributes;
      for (let i = 0; i < aA.count; i++)
        if (aB.getW(i) < 0.97 && this.inTheWay({ at: [aA.getX(i), aA.getZ(i)], size: aB.getX(i) * 1.6 }))
          aB.setXYZ(i, 1e-3, 1e-3, 1e-3);
    }
    this.finish();
  }
  private n(k: number) {
    return Math.max(1, Math.round(k * this.many));
  }
  private pick<T>(list: T[]): T {
    return list[Math.floor(this.R() * list.length) % list.length];
  }

  /** Does this stand between a speaker and the visitor who came to listen? */
  private inTheWay(q: Pick<Being, 'at' | 'to' | 'way' | 'size'>) {
    const a = V(q.at[0], 0, q.at[1]),
      b = q.to && !q.way ? V(q.to[0], 0, q.to[1]) : a,
      p = V();
    return this.people.some(({ head, view }) => {
      for (let i = 0; i <= 6; i++) {
        p.lerpVectors(head, view.eye, i / 5).setY(0);
        const d = b.clone().sub(a),
          t = d.lengthSq() ? Math.max(0, Math.min(1, p.clone().sub(a).dot(d) / d.lengthSq())) : 0;
        if (p.distanceTo(d.multiplyScalar(t).add(a)) < Math.min(q.size, 5) * 0.55 + 0.9) return true;
      }
      return false;
    });
  }
  private add(model: THREE.BufferGeometry, things: Being[], being = 0) {
    if (this.ground.biome !== 0) things = things.filter((q) => q.keep || !this.inTheWay(q));
    else
      things = things.filter(
        (q) =>
          q.keep ||
          !q.fixed ||
          q.way ||
          q.to ||
          !this.people.some((p) => Math.hypot(p.head.x - q.at[0], p.head.z - q.at[1]) < 1.7),
      );
    if (!things.length) return;
    const g = new THREE.InstancedBufferGeometry(),
      a: number[] = [],
      b: number[] = [],
      c: number[] = [],
      t: number[] = [],
      d: number[] = [];
    for (const k of ['position', 'normal', 'aR']) g.setAttribute(k, model.attributes[k]);
    for (const q of things) {
      const to = q.to || q.at;
      a.push(q.at[0], q.at[1], to[0], to[1]);
      b.push(q.speed || 0, q.phase ?? this.R(), q.size, q.y || 0);
      d.push(q.way ?? (q.to ? 1 : 0), q.turn || 0, q.y2 ?? q.y ?? 0, q.fixed || 0);
      c.push(q.tint.r, q.tint.g, q.tint.b);
      const m = q.trim || q.tint;
      t.push(m.r, m.g, m.b);
      if (q.lamp)
        this.lights.push({
          a: a.slice(-4),
          b: b.slice(-4),
          d: d.slice(-4),
          c: q.lamp.c || this.lamp,
          o: q.lamp.o,
          size: q.lamp.size,
        });
    }
    for (const [k, v, s] of [
      ['aA', a, 4],
      ['aB', b, 4],
      ['aD', d, 4],
      ['aC', c, 3],
      ['aT', t, 3],
    ] as const)
      g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), s));
    g.instanceCount = things.length;
    const m = new THREE.Mesh(
      g,
      this.ground.material(BEING(this.LAND), { side: THREE.DoubleSide }, { ...this.defs, BEING: being }),
    );
    m.frustumCulled = false;
    this.ground.scene.add(m);
  }
  private light(x: number, y: number, z: number, size: number, c = this.lamp, fixed = 1) {
    this.lights.push({ a: [x, z, x, z], b: [0, this.R(), 1, y], d: [0, 0, y, fixed], c, o: [0, 0, 0], size });
  }
  private fire(x: number, z: number, y: number, size = 5) {
    this.light(x, y + size * 0.13, z, -size, C('#ff8a3a'));
    for (let i = 0; i < this.n(26); i++)
      this.fires.push([x + (this.R() - 0.5) * 0.5, y + 0.3, z + (this.R() - 0.5) * 0.5, this.R(), this.R()]);
  }
  private motes(kind: number, count = 0) {
    const p: number[] = [],
      s: number[] = [];
    if (kind === 2)
      this.fires.forEach((f) => {
        p.push(f[0], f[1], f[2]);
        s.push(f[3], f[4], 0, 0);
      });
    else
      for (let i = 0; i < this.n(count); i++) {
        p.push(this.R(), this.R(), this.R());
        s.push(this.R(), this.R(), 0, 0);
      }
    if (!p.length) return;
    const g = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
        .setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)),
      m = new THREE.Points(
        g,
        this.ground.material(
          MOTE(this.LAND),
          { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
          { MOTE: kind },
        ),
      );
    m.frustumCulled = false;
    this.ground.scene.add(m);
  }
  /** A cord that sags between two points, with something hanging along it. */
  private cord(
    a: THREE.Vector3,
    b: THREE.Vector3,
    sag: number,
    beads: number,
    each: (at: THREE.Vector3, i: number) => void,
  ) {
    const at = (t: number) =>
        V()
          .lerpVectors(a, b, t)
          .setY(a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag),
      p = [];
    for (let i = 0; i < 24; i++) p.push(at(i / 24), at((i + 1) / 24));
    this.cords.push(...p);
    for (let i = 1; i <= beads; i++) each(at(i / (beads + 1)), i);
  }
  private finish() {
    this.motes(2);
    if (this.cords.length) {
      const l = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(this.cords),
        new THREE.LineBasicMaterial({ color: C(this.world === 'yachay' ? '#c9a06a' : '#3a2a20') }),
      );
      l.frustumCulled = false;
      this.ground.scene.add(l);
    }
    if (!this.lights.length) return;
    const g = new THREE.BufferGeometry(),
      f = (k: (l: Light) => number[], s: number) => new THREE.Float32BufferAttribute(this.lights.flatMap(k), s);
    g.setAttribute(
      'position',
      f(() => [0, 0, 0], 3),
    )
      .setAttribute(
        'aA',
        f((l) => l.a, 4),
      )
      .setAttribute(
        'aB',
        f((l) => l.b, 4),
      )
      .setAttribute(
        'aD',
        f((l) => l.d, 4),
      )
      .setAttribute(
        'aC',
        f((l) => [l.c.r, l.c.g, l.c.b], 3),
      )
      .setAttribute(
        'aO',
        f((l) => [...l.o, l.size], 4),
      );
    const s = GLOW(this.LAND);
    s.vertexShader = s.vertexShader.replace('attribute vec3 aC;', 'uniform float uPx; attribute vec3 aC;');
    const m = new THREE.Points(
      g,
      this.ground.material(s, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.frustumCulled = false;
    this.ground.scene.add(m);
  }
  /** Someone who will talk to you. */
  private speaker(
    i: number,
    x: number,
    y: number,
    z: number,
    size: number,
    spot: number,
    things: Being[],
    looks: Dress,
  ) {
    things.push({
      keep: true,
      at: [x, z],
      y,
      fixed: 1,
      size,
      turn: Math.atan2(this.ground.views[spot].eye.x - x, this.ground.views[spot].eye.z - z) * 0.8,
      ...looks,
      lamp: { o: [0.17 * size, 0.42 * size, 0.2 * size], size: size * 0.9 },
    });
    const e = this.ground.views[spot].eye,
      a = Math.atan2(e.x - x, e.z - z),
      far = size * 4.4,
      eye = V(x + Math.sin(a) * far, y + size * 1.25, z + Math.cos(a) * far);
    this.people[i] = { head: V(x, y + size * 1.12, z), spot, view: { eye, aim: V(x, y + size * 0.86, z) } };
  }
  private dress(robes: string[], trims: string[]): Dress {
    return { tint: C(this.pick(robes)), trim: C(this.pick(trims)) };
  }
  /** People on foot between random points of a region, clear of the landmarks. */
  private walkers(
    count: number,
    [x0, x1, z0, z1]: number[],
    size: number,
    looks: () => Dress,
    lampShare = 0.5,
    speed = 1.5,
  ) {
    const out: Being[] = [],
      R = this.R,
      S = this.ground.spots;
    for (let i = 0, tries = 0; i < this.n(count) && tries < 4000; tries++) {
      const a = [x0 + R() * (x1 - x0), z0 + R() * (z1 - z0)],
        turn = R() * 6.283,
        far = 18 + R() * 40,
        b = [a[0] + Math.sin(turn) * far, a[1] + Math.cos(turn) * far * 0.6];
      if (
        S.some((s) => {
          const dx = b[0] - a[0],
            dz = b[1] - a[1],
            t = Math.max(0, Math.min(1, ((s.x - a[0]) * dx + (s.z - a[1]) * dz) / (dx * dx + dz * dz)));
          return Math.hypot(a[0] + dx * t - s.x, a[1] + dz * t - s.z) < 7;
        })
      )
        continue;
      const pair = R() < 0.4 ? 2 : 1,
        ph = R(),
        v = speed * (0.8 + R() * 0.4);
      for (let k = 0; k < pair; k++) {
        const h = size * (0.86 + R() * 0.26),
          o = k * size * 0.42;
        out.push({
          at: [a[0] + o, a[1]],
          to: [b[0] + o, b[1]],
          speed: v,
          phase: ph,
          size: h,
          ...looks(),
          lamp: R() < lampShare ? { o: [0.17 * h, 0.42 * h, 0.2 * h], size: h * 0.8 } : null,
        });
      }
      i++;
    }
    return out;
  }
  private birds(count: number, x: number, z: number, r: number, y: number, size: number, tint: THREE.Color) {
    this.add(
      bird(),
      Array.from({ length: this.n(count) }, () => ({
        at: [x + (this.R() - 0.5) * 24, z + (this.R() - 0.5) * 24],
        to: [r * (0.6 + this.R() * 0.7), y + this.R() * 9],
        way: 2,
        speed: 7 + this.R() * 4,
        size: size * (0.8 + this.R() * 0.4),
        tint,
      })),
      1,
    );
  }

  // Shigoto. Trains, lantern streets and cherry trees; in the harbour town, ants that carry light along the wires.
  private city(folk: Folk[]) {
    const g = this.ground,
      R = this.R,
      town = g.town,
      S = g.spots,
      robes = ['#2b3350', '#5a2c34', '#33443f', '#6a4a35', '#3c3048', '#23303c'],
      trims = ['#d9a24e', '#c8503c', '#e6d3b0', '#4f8fa0'],
      looks = () => this.dress(robes, trims),
      out: Being[] = [];
    // The streets run between the blocks. People keep to the sides.
    for (let i = 0; i < this.n(300); i++) {
      const along = R() < 0.5,
        lane = (Math.floor(R() * 11) - 3) * 12 + 6 + (R() < 0.5 ? 2.1 : -2.1),
        from = -16 - R() * 110,
        len = 26 + R() * 40,
        dir = R() < 0.5 ? 1 : -1,
        h = 1.7 * (0.9 + R() * 0.2),
        a: XZ = along ? [lane, from] : [R() * 90 - 20, -(Math.floor(R() * 10) + 1) * 12 + 6 + (R() < 0.5 ? 2.1 : -2.1)];
      out.push({
        at: a,
        to: along ? [lane, from + len * dir] : [a[0] + len * dir, a[1]],
        speed: 1.4 + R() * 0.5,
        size: h,
        ...looks(),
        lamp: R() < 0.6 ? { o: [0.17 * h, 0.42 * h, 0.2 * h], size: 1.5 } : null,
      });
    }
    const ledge = (s: { top: number; z: number }): XZ => [s.top * 0.8, s.z + (town ? 6.4 : 8.4) * 0.315],
      trees: Being[] = [];
    folk.forEach((f, i) => {
      const k = f.at ?? Math.min(S.length - 1, i + (town ? 1 : 2)),
        s = S[k],
        [y, z] = ledge(s);
      this.speaker(i, s.x + (i % 2 ? -0.8 : 0.8), y, z, 1.9, k + 1, out, looks());
    });
    S.forEach((s) => {
      const [y, z] = ledge(s),
        w = town ? 2.0 : 2.7;
      trees.push(
        { at: [s.x - w, z - 0.1], y, fixed: 1, size: 3.1, turn: R() * 6, tint: C('#ffb3c4') },
        { at: [s.x + w, z - 0.2], y, fixed: 1, size: 2.4, turn: R() * 6, tint: C('#ffc4cf') },
      );
      for (let k = 0; k < 7; k++) this.light(s.x - w + (k / 6) * w * 2, y + 0.25, z + 0.55, 0.9);
      if (R() < 0.9) {
        const h = 1.75;
        out.push({ at: [s.x + (R() - 0.5) * 2.4, z - 0.1], y, fixed: 1, size: h, turn: R() * 6, ...looks() });
      }
    });
    for (let i = 0; i < this.n(70); i++)
      trees.push({
        at: [(Math.floor(R() * 12) - 3) * 12 + 6 + (R() < 0.5 ? 2.7 : -2.7), -12 - R() * 120],
        size: 4.2 + R() * 2,
        turn: R() * 6,
        tint: C(this.pick(['#ffc6d2', '#ffd9de', '#ffb4c6'])),
      });
    this.add(tree(), trees);
    // Festival cords from tower to tower.
    for (let i = 0; i + 1 < S.length; i++)
      for (const [h, sag] of town
        ? [[0.66, 3]]
        : [
            [0.62, 4],
            [0.42, 5],
          ]) {
        const a = S[i],
          b = S[i + 1];
        this.cord(V(a.x + 3, a.top * h, a.z + 2), V(b.x - 3, b.top * h, b.z + 2), sag, 15, (p, k) =>
          this.light(p.x, p.y - 0.5, p.z, 2.1, k % 4 ? this.lamp : C('#ff5a3c')),
        );
      }
    if (town) {
      const ants: Being[] = []; // every ant carries one piece
      for (let i = 0; i + 1 < S.length; i++) {
        const a = S[i],
          b = S[i + 1];
        for (const [y, dir] of [
          [0.8, 1],
          [0.52, -1],
        ]) {
          const p: XZ = [a.x + 2.4, a.z + 3],
            q: XZ = [b.x - 2.4, b.z + 3];
          this.cord(V(p[0], a.top * y, p[1]), V(q[0], b.top * y, q[1]), 0, 0, () => {});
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
      for (let i = 0; i < this.n(60); i++) {
        const x = (Math.floor(R() * 8) - 1) * 12 + 6;
        ants.push({
          at: [x, -14],
          to: [x, -130],
          phase: R(),
          speed: 3,
          size: 1.6,
          tint: C('#8a3f22'),
          lamp: { o: [0, 1.02, 0.03], size: 1.8, c: C(R() < 0.6 ? '#9fe6ff' : '#ffd08a') },
        });
      }
      this.add(ant(), ants);
    } else {
      const rail: Being[] = [],
        paint = { tint: C('#c9ced6'), trim: C('#e2603c') },
        line = (z: number, y: number, dir: number, k: number) => {
          rail.push(
            {
              at: [-230 * dir, z],
              to: [230 * dir, z],
              y,
              fixed: 1,
              speed: 34 + k * 5,
              phase: k * 0.37,
              size: 0.95,
              ...paint,
            },
            {
              at: [-230 * dir, z],
              to: [230 * dir, z],
              y,
              fixed: 1,
              speed: 34 + k * 5,
              phase: k * 0.37 + 0.5,
              size: 0.95,
              ...paint,
            },
          );
          this.add(
            build(
              [box(520, 0.7, 3.2, 0, -0.35, 0), BODY],
              [box(520, 0.1, 0.06, 0, -0.1, 1.63), LIGHT],
              ...Array.from({ length: 22 }, (_, i): Piece => [box(0.9, y, 0.9, -252 + i * 24, -y / 2 - 0.4, 0), BODY]),
            ),
            [{ at: [6, z], y, fixed: 1, size: 1, tint: C('#2a2624') }],
          );
        };
      line(-30, 11, 1, 0);
      line(-102, 33, -1, 1);
      this.add(train(), rail);
    }
    this.add(
      boat(town),
      Array.from({ length: this.n(16) }, (_, i) => ({
        at: [(i % 2 ? 3 : -3) + R() * 2, i % 2 ? 20 : -240],
        to: [0, i % 2 ? -240 : 20],
        fixed: -1,
        speed: 2.4 + R(),
        size: 2.6,
        tint: C('#4a3020'),
        trim: C('#33415c'),
        lamp: { o: [0, 1.56, 1.9], size: 3 },
      })),
      2,
    );
    this.add(person('shigoto'), out);
    this.birds(12, 20, -95, 40, town ? 34 : 62, 1.5, C('#e8e2da'));
    this.motes(0, town ? 200 : 420);
  }

  // Taito. Neighbours gather to work on each crystal, then go home through the snow-light with their reindeer.
  private north(folk: Folk[]) {
    const g = this.ground,
      R = this.R,
      S = g.spots,
      looks = () =>
        this.dress(['#3d4f78', '#7a2f36', '#2f5a56', '#77603f', '#4b4060'], ['#e9e2d2', '#c9463f', '#e0b04a']),
      out = this.walkers(70, [-22, 78, -118, -22], 2.5, looks, 0.7, 1.3),
      homes: Being[] = [],
      deer: Being[] = [];
    folk.forEach((f, i) => {
      const k = f.at ?? Math.min(i, S.length - 1),
        s = S[k],
        side = g.views[k + 1].eye.x > s.x ? -1 : 1;
      this.speaker(i, s.x + side * 5.2, 5, s.z + 6.8, 2.7, k + 1, out, looks());
    });
    S.forEach((s, i) => {
      for (let k = 0; k < 6; k++) {
        const a = 0.5 + k * 0.92 + R() * 0.3,
          r = 6.4 + R();
        out.push({
          at: [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r],
          size: 2.3 + R() * 0.4,
          turn: Math.atan2(-Math.cos(a), -Math.sin(a)),
          ...looks(),
          lamp: k % 2 ? { o: [0.4, 1.05, 0.5], size: 2.2 } : null,
        });
      } // a work party around the crystal
      for (let k = 0; k < 2; k++) {
        const a = i * 1.3 + k * 1.1 + 3.4,
          r = 17 + R() * 7,
          x = s.x + Math.cos(a) * r,
          z = s.z - 4 + Math.sin(a) * r * 0.8;
        if (!g.blocks(x, z, 7))
          homes.push({
            at: [x, z],
            y: -0.5,
            size: 3.7 + R() * 1.2,
            turn: 0.35 - (x - 5) * 0.012 + (R() - 0.5) * 0.7,
            tint: C(this.pick(['#7d2e26', '#8a5a34', '#3f4b57'])),
            trim: C('#cfd8e2'),
          });
      }
    });
    this.fire(S[0].x + 9, S[0].z + 9, 5.0, 4.6);
    if (S.length > 2) this.fire(S[2].x - 8, S[2].z + 8, 5.0, 4.6);
    for (let h = 0; h < 4; h++) {
      const x = R() * 80 - 20,
        z = -34 - R() * 60,
        t = R() * 6.283,
        sp = 1.5 + R();
      for (let k = 0; k < this.n(6); k++) {
        const o = [(R() - 0.5) * 9, (R() - 0.5) * 7];
        deer.push({
          at: [x + o[0], z + o[1]],
          to: [x + o[0] + Math.sin(t) * 46, z + o[1] + Math.cos(t) * 26],
          phase: h * 0.27 + R() * 0.02,
          speed: sp,
          size: 2.5 + R() * 0.5,
          tint: C(this.pick(['#8d7a68', '#b5a690', '#6b5848'])),
        });
      }
    }
    this.add(house(0.95), homes);
    this.add(beast({ leg: 0.52, neck: 0.32, lean: 0.95, antlers: true }), deer);
    this.add(person('taito'), out);
    this.birds(9, 20, -90, 46, 34, 1.5, C('#dfe6ee'));
    this.motes(1, 260);
  }

  // Srishti. Everything floats: boats, lamps set down on the water, lotuses. And something very large lives below.
  private sea(folk: Folk[]) {
    const g = this.ground,
      R = this.R,
      S = g.spots,
      boats: Being[] = [],
      lamps: Being[] = [],
      flowers: Being[] = [],
      crew: Being[] = [],
      robes = ['#b5472f', '#d08a2c', '#7c2f55', '#e6d8bd', '#2f6f78'],
      looks = () => this.dress(robes, ['#f0c25a', '#e9e2d0', '#c23f4a']);
    folk.forEach((f, i) => {
      const k = f.at ?? i % S.length,
        s = S[k],
        side = g.views[k + 1].eye.x > s.x ? -1 : 1,
        x = s.x + side * 6.5,
        z = s.z + 5;
      boats.push({
        keep: true,
        at: [x, z],
        y: 0.1,
        fixed: 1,
        size: 4.2,
        turn: side * -1.1,
        tint: C('#5a2f1a'),
        trim: C('#8a5230'),
      });
      this.speaker(i, x, 0.9, z, 2.7, k + 1, crew, looks());
    });
    for (let i = 0; i < this.n(20); i++) {
      const x = R() * 130 - 40,
        z = -26 - R() * 130,
        t = R() * 6.283,
        far = 60;
      if (S.some((s) => Math.hypot(s.x - x, s.z - z) < 16)) continue;
      boats.push({
        at: [x, z],
        to: [x + Math.sin(t) * far, z + Math.cos(t) * far * 0.5],
        speed: 1.6 + R() * 1.4,
        size: 4.4 + R() * 1.6,
        y: -0.2,
        tint: C(this.pick(['#5a2f1a', '#3d2a22', '#7a4524'])),
        trim: C(this.pick(robes)),
        lamp: { o: [0, 2.9, 3.6], size: 3.4 },
      });
    }
    for (let i = 0; i < this.n(300); i++) {
      const s = this.pick(S),
        a = R() * 6.283,
        r = i % 3 ? 9 + R() ** 0.6 * 30 : 20 + R() * 90,
        x = s.x + Math.cos(a) * r,
        z = s.z + Math.sin(a) * r * 0.8;
      lamps.push({ at: [x, z], y: 0.02, size: 0.75, tint: C('#8a4a26'), lamp: { o: [0, 0.38, 0], size: 1.9 } });
    }
    for (let i = 0; i < this.n(110); i++) {
      const s = this.pick(S),
        a = R() * 6.283,
        r = 7.5 + R() * 13;
      flowers.push({
        at: [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r],
        y: 0.04,
        size: 1.8 + R() * 1.5,
        turn: R() * 6,
        tint: C(this.pick(['#ff9fc0', '#ffd3df', '#f7f1ff'])),
        trim: C('#1f5a3c'),
      });
    }
    this.add(
      boat(true),
      boats.filter((b) => b.to),
      2,
    );
    this.add(
      boat(false),
      boats.filter((b) => !b.to),
    );
    this.add(
      build(
        [
          lathe(
            [
              [0, 0],
              [0.3, 0.04],
              [0.42, 0.2],
              [0.34, 0.16],
              [0, 0.1],
            ],
            10,
          ),
          BODY,
        ],
        [ball(0.07, 0.16, 0.07, 0, 0.32, 0, 7), LIGHT],
      ),
      lamps,
    );
    this.add(lotus(), flowers);
    this.add(person('srishti'), crew);
    this.add(
      whale(),
      [
        { at: [-6, -128], to: [44, -150], way: 3, phase: 0.8, size: 15, y: 12, tint: C('#27424f') },
        { at: [66, -78], to: [30, -122], way: 3, phase: 0.28, size: 10, y: 8.5, tint: C('#2d4a58') },
        { at: [20, -190], to: [84, -176], way: 3, phase: 0.52, size: 18, y: 14, tint: C('#223a46') },
      ],
      3,
    );
    this.birds(26, 22, -84, 34, 17, 1.6, C('#f0ece4'));
  }

  // Afrek. Riders cross the desert from one pile of stones to the next, and everyone who passes adds a stone.
  private desert(folk: Folk[]) {
    const g = this.ground,
      R = this.R,
      S = g.spots,
      looks = () =>
        this.dress(['#3f3a4a', '#6d3426', '#8a6a44', '#2f4a50', '#51303a'], ['#e0b060', '#d8cbb2', '#a63f2c']),
      out: Being[] = [],
      herd: Being[] = [],
      stones: Being[] = [],
      tents: Being[] = [];
    const put = (x: number, z: number, h: number) =>
      stones.push({
        at: [x, z],
        y: -0.2,
        size: h,
        turn: R() * 6,
        tint: C(this.pick(['#5a4238', '#6d5142', '#4a3a36'])),
        trim: C('#8a6a54'),
      });
    folk.forEach((f, i) => {
      const k = f.at ?? i % S.length,
        s = S[k],
        v = k + 1,
        side = g.views[v].eye.x > s.x ? -1 : 1;
      this.speaker(i, s.x + side * 3.6, 5, s.z + 1.6, 2.5, v, out, looks());
    });
    S.forEach((s, i) => {
      const side = g.views[i + 1].eye.x > s.x ? 1 : -1;
      put(s.x + side * 3.4, s.z + 2.2, 3.0);
      put(s.x - side * 7.5, s.z - 3, 2.2);
      const p = S[i + 1] || S[0];
      for (let k = 1; k < 6; k++)
        put(s.x + ((p.x - s.x) * k) / 6 + (R() - 0.5) * 5, s.z + ((p.z - s.z) * k) / 6 + 4, 2.2 + R() * 1.6);
    });
    for (let i = 0; i < this.n(26); i++) put(R() * 120 - 30, -30 - R() * 130, 1.8 + R() * 2.6);
    const routes: [XZ, XZ][] = [
      [
        [-34, -40],
        [78, -74],
      ],
      [
        [84, -62],
        [-30, -112],
      ],
      [
        [-20, -150],
        [92, -122],
      ],
    ]; // caravans, one animal behind another
    routes.forEach(([a, b], i) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = this.n(11);
      for (let k = 0; k < n; k++) {
        const ride = k % 3 === 0,
          phase = i * 0.31 + 0.25 - (k * 5.2) / L;
        if (k % 4 === 1)
          out.push({ at: a, to: b, phase, speed: 1.7, size: 2.4, ...looks(), lamp: { o: [0.4, 1, 0.5], size: 2 } });
        else {
          herd.push({
            at: a,
            to: b,
            phase,
            speed: 1.7,
            size: 2.5,
            tint: C(this.pick(['#5a3a28', '#8a6040', '#c8a780', '#3a2a24'])),
            trim: C(this.pick(['#a63f2c', '#c98a3c', '#3f5a62'])),
            pack: !ride,
          });
          if (ride) out.push({ at: a, to: b, phase, speed: 1.7, y: 1.15, y2: 1.15, size: 2.1, ...looks() });
        }
      }
    });
    const camp = V(S[0].x + 23, 0, S[0].z + 7);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + 0.4,
        x = camp.x + Math.cos(a) * 9,
        z = camp.z + Math.sin(a) * 7;
      tents.push({
        at: [x, z],
        y: -0.35,
        size: 3.2 + R(),
        turn: Math.atan2(camp.x - x, camp.z - z + 6),
        tint: C(this.pick(['#a5573a', '#b98a58', '#7c3f34'])),
      });
    }
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9;
      out.push({
        at: [camp.x + Math.cos(a) * 2.8, camp.z + Math.sin(a) * 2.8],
        size: 2.2,
        turn: Math.atan2(-Math.cos(a), -Math.sin(a)),
        ...looks(),
      });
    }
    this.lights.push({
      a: [camp.x, camp.z, camp.x, camp.z],
      b: [0, 0.3, 1, 0.8],
      d: [0, 0, 0.8, 0],
      c: C('#ff8a3a'),
      o: [0, 0, 0],
      size: -5.5,
    });
    const horse = { leg: 0.5, long: 0.44, neck: 0.42, lean: 0.75, mane: true };
    this.add(
      beast({ ...horse, pack: true }),
      herd.filter((h) => h.pack),
    );
    this.add(
      beast(horse),
      herd.filter((h) => !h.pack),
    );
    this.add(cairn(), stones);
    this.add(tent(), tents);
    this.add(person('afrek'), out);
    this.birds(8, 30, -100, 30, 40, 2.0, C('#2a1c18'));
  }

  // Yachay. What is learned is tied into cords that hang between the crystals, and runners carry it on.
  private heights(folk: Folk[]) {
    const g = this.ground,
      R = this.R,
      S = g.spots,
      looks = () =>
        this.dress(['#3a2c44', '#5a2430', '#274a52', '#6a4a2c'], ['#b03a5a', '#2f7f8a', '#d0702c', '#6a3f8f']),
      out = this.walkers(34, [-20, 70, -104, -20], 2.4, looks, 0.7, 1.2),
      herd: Being[] = [],
      homes: Being[] = [],
      posts: Being[] = [];
    folk.forEach((f, i) => {
      const k = f.at ?? i % S.length,
        s = S[k],
        v = k + 1,
        side = g.views[v].eye.x > s.x ? -1 : 1;
      this.speaker(
        i,
        s.x + side * (5.5 + (i > 1 ? -11 * 0 + 3 : 0)),
        -0.2,
        s.z + 8.5 + (i > 1 ? 2.5 : 0),
        2.6,
        v,
        out,
        looks(),
      );
    });
    const knots = ['#ffb45e', '#ff6f7f', '#7fe0ff', '#b9ff9a', '#d9a0ff'].map(C),
      post = (x: number, z: number, h: number) => {
        posts.push({ at: [x, z], y: -0.3, size: 1, turn: 0, tint: C('#4a3426') });
        return V(x, h, z);
      },
      H = 9.5;
    const strings: [XZ, XZ][] = [
      [
        [S[0].x - 15, S[0].z + 5],
        [S[0].x + 12, S[0].z + 9],
      ],
      [
        [S[0].x + 12, S[0].z + 9],
        [S[1].x + 1, S[1].z + 12],
      ],
      [
        [S[1].x + 1, S[1].z + 12],
        [S[1].x + 24, S[1].z + 6],
      ],
    ];
    for (const [a, b] of strings)
      this.cord(post(...a, H), post(...b, H), 1.3, 13, (p, i) => {
        // each hanging cord holds a different record
        const len = 2 + R() * 3.4;
        this.cords.push(p.clone(), p.clone().setY(p.y - len));
        const c = knots[i % knots.length];
        for (let k = 0.7 + R() * 0.5; k < len; k += 0.45 + R() * 0.8) this.light(p.x, p.y - k, p.z, 0.95, c);
      });
    for (let i = 0; i < 3; i++)
      out.push({
        at: i % 2 ? [90, -50 - i * 9] : [-50, -44 - i * 9],
        to: i % 2 ? [-50, -44 - i * 9] : [90, -50 - i * 9],
        phase: i * 0.4,
        speed: 8,
        size: 2.4,
        ...looks(),
        lamp: { o: [0.4, 1.7, 0.4], size: 5 },
      }); // the runners
    for (let k = 0; k < this.n(16); k++) {
      const line = k % 2,
        a: XZ = line ? [74, -54] : [-26, -36],
        b: XZ = line ? [-30, -84] : [70, -40];
      herd.push({
        at: a,
        to: b,
        phase: 0.3 + line * 0.3 - (k * 1.9) / 104,
        speed: 1.2,
        size: 2.0 + R() * 0.3,
        tint: C(this.pick(['#d8cfc0', '#8a6a4e', '#f0e8dc', '#5a4638'])),
        trim: C(this.pick(['#b03a5a', '#d0702c', '#2f7f8a'])),
      });
    }
    for (let k = 0; k < 11; k++) {
      const x = -28 + k * 9.5 + R() * 4,
        z = -104 - R() * 22;
      homes.push({
        at: [x, z],
        y: -0.2,
        size: 4 + R() * 1.6,
        turn: (R() - 0.5) * 0.6,
        tint: C('#4c4a4e'),
        trim: C('#8a6a3c'),
      });
    }
    this.fire(S[0].x + 9.5, S[0].z + 11.5, -0.1, 4.2);
    this.add(build([rod(V(), V(0, H + 0.3, 0), 0.16, 0.1, 7), BODY]), posts);
    this.add(house(0.7), homes);
    this.add(beast({ leg: 0.5, long: 0.34, neck: 0.52, lean: 0.16, ears: 0.12, wool: 0.045, pack: true }), herd);
    this.add(person('yachay'), out);
    this.birds(3, 24, -96, 40, 30, 3.4, C('#1c1a22'));
    this.motes(3, 500);
  }

  // Kōrero. Boats come home to the lights, there is a fire on the shore, and someone is always telling a story.
  private shore(folk: Folk[]) {
    const g = this.ground,
      R = this.R,
      S = g.spots,
      looks = () => this.dress(['#4a2c22', '#2c3a42', '#5e4632', '#3a2430'], ['#b98a54', '#8f3a2c', '#d8cbb0']),
      out: Being[] = [],
      boats: Being[] = [],
      homes: Being[] = [],
      top = 5.4;
    folk.forEach((f, i) => {
      const k = f.at ?? i % S.length,
        s = S[k],
        v = k + 1,
        side = g.views[v].eye.x > s.x ? -1 : 1;
      this.speaker(i, s.x + side * 4.8, top, s.z + 4.2, 2.5, v, out, looks());
    });
    S.forEach((s, i) => {
      const side = g.views[i + 1].eye.x > s.x ? 1 : -1,
        fx = s.x + side * 5.2,
        fz = s.z + 3.0;
      this.fire(fx, fz, top, 3.8);
      for (let k = 0; k < 6; k++) {
        const a = -0.5 + k * 0.95,
          r = 2.1 + R() * 0.4;
        out.push({
          at: [fx + Math.cos(a) * r, fz + Math.sin(a) * r],
          y: top - 0.25,
          fixed: 1,
          size: 1.9 + R() * 0.4,
          turn: Math.atan2(-Math.cos(a), -Math.sin(a)),
          ...looks(),
        });
      }
      homes.push({
        at: [s.x - side * 6.5, s.z - 4.5],
        y: top - 0.6,
        fixed: 1,
        size: 3.8,
        turn: side * 0.3,
        tint: C('#6d4a38'),
        trim: C('#4a2a22'),
      });
      for (let k = 0; k < 4; k++) {
        const a = R() * 6.283;
        boats.push({
          at: [s.x + Math.cos(a) * 90, s.z + 6 + Math.abs(Math.sin(a)) * 30],
          to: [s.x + Math.cos(a) * 17, s.z + 14 + Math.sin(a) * 3],
          speed: 1.8 + R(),
          size: 3.8 + R(),
          y: -0.1,
          tint: C('#54301f'),
          trim: C('#2c3a42'),
          lamp: { o: [0, 2.4, 3], size: 3.2 },
        });
      }
    });
    for (let i = 0; i < this.n(14); i++) {
      const x = R() * 150 - 50,
        z = -110 - R() * 90;
      boats.push({
        at: [x, z],
        to: [x + (R() < 0.5 ? 70 : -70), z + R() * 20],
        speed: 1.8 + R(),
        size: 5,
        y: -0.1,
        tint: C('#54301f'),
        trim: C('#2c3a42'),
        lamp: { o: [0, 3, 3.7], size: 4 },
      });
    }
    this.add(boat(true), boats, 2);
    this.add(house(0.75), homes);
    this.add(person('korero'), out);
    this.add(
      whale(),
      [
        { at: [-2, -118], to: [34, -128], way: 3, phase: 0.72, size: 9, y: 7, tint: C('#20303a') },
        { at: [62, -52], to: [36, -44], way: 3, phase: 0.2, size: 3.4, y: 4, tint: C('#4a5a64') },
        { at: [64, -54], to: [38, -46], way: 3, phase: 0.18, size: 3.1, y: 4, tint: C('#4a5a64') },
      ],
      3,
    );
    this.birds(30, 16, -66, 24, 20, 1.5, C('#f2e6dc'));
  }
}
