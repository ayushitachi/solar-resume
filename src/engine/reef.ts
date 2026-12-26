// Taith, the world of travel: a warm sea, seen from its bed. Coral grows everywhere, people live in domes and wear old
// brass diving helmets, and visitors ride a manta ray. A tall ship lies at anchor above one of the two stops.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import { Flyer, manta } from './flyer';
import type { Ground } from './ground';
import type { Being, Life } from './life';
import { ball, BODY, box, build, C, DARK, lathe, LIGHT, LIMB, person, type Piece, rod, SKIN, TRIM, V } from './models';
import { curve, type Layout, Realm, type XZ } from './realm';
import { ship } from './sail';

const RIM = 320;
const TOP = 62; // the surface of the sea
const SHIP = { x: -96, z: -72 };
const HELMET = { x: 100, z: -58 };
const VILLAGES = [
  { x: 2, z: 74, r: 24 },
  { x: -30, z: -168, r: 24 },
  { x: 164, z: 74, r: 22 },
  { x: -182, z: 58, r: 24 },
  { x: 78, z: -176, r: 22 },
  { x: -60, z: 200, r: 22 },
];
const FLATS = [{ ...SHIP, r: 20 }, { ...HELMET, r: 24 }, ...VILLAGES];

export function seabed(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    gates = [v2(-66, 10), v2(74, 22)];
  return {
    spots: [
      { ...SHIP, top: 14 },
      { ...HELMET, top: 22 },
    ],
    gates,
    hearts: [v2(SHIP.x, SHIP.z), v2(HELMET.x, HELMET.z)],
    trails: [
      curve([gates[0], v2(-78, -30), v2(-88, -58), v2(-60, -130), v2(-34, -152)]),
      curve([gates[1], v2(84, -10), v2(94, -36), v2(112, -110), v2(82, -160)]),
      curve([gates[0], v2(-20, 60), v2(2, 72), v2(40, 60), gates[1], v2(150, 66)]),
      curve([gates[0], v2(-120, 30), v2(-172, 54)]),
    ],
    views: [
      { eye: v3(-58, 14, 22), aim: v3(-92, 22, -72) },
      { eye: v3(-70, 13, -24), aim: v3(-98, 20, -74) },
      { eye: v3(72, 15, -4), aim: v3(100, 12, -58) },
    ],
  };
}

const f1 = (n: number) => n.toFixed(1);
export const REEF = /* glsl */ `
#if BIOME == 7
float seafloor(vec2 p){
  float h = (vnoise(vec3(p * .011, 4.)) - .5) * 30. + (vnoise(vec3(p * .045, 2.)) - .5) * 7., heads = smoothstep(.54, .70, vnoise(vec3(p * .030, 9.)));
  h += heads * (7. + 11. * vnoise(vec3(p * .10, 5.)));
  float k = 1.; ${FLATS.map((s) => `k = min(k, smoothstep(${f1(s.r)}, ${f1(s.r + 20)}, distance(p, vec2(${f1(s.x)}, ${f1(s.z)}))));`).join(' ')}
  h *= k; float far = length(p); h += smoothstep(300., 520., far) * vnoise(vec3(p * .012, 3.)) * 60.;
  return h + (vnoise(vec3(p * .35, 1.)) - .5) * .5;
}
/** Light that the waves above gather into moving threads. */
float threads(vec2 p){ float a = vnoise(vec3(p * .34, uTime * .42)), b = vnoise(vec3(p * .34 + 11., uTime * .47)), c = vnoise(vec3(p * .8 + 5., uTime * .6)); return exp(-abs(a - b) * 13.) * .75 + exp(-abs(b - c) * 15.) * .35; }
#endif
`;
export const REEF_FLOOR = /* glsl */ `
#if BIOME == 7
vec3 seaground(vec2 p, vec3 n, vec3 rd, float h, float light, float close, float dist){
  if (dist > 340.) return haze(vec3(0., 1., 0.)) * .3; // lost in the blue
  float a = vnoise(vec3(p * .12, 1.)), b = vnoise(vec3(p * 1.3, 2.)), ripple = close > .04 ? sin(dot(p, vec2(2.2, 1.2)) + vnoise(vec3(p * .3, 6.)) * 9.) * .5 + .5 : .5;
  vec3 sand = mix(vec3(.50, .43, .30), vec3(.72, .64, .47), a * .6 + b * .4) * (.84 + .22 * mix(.5, ripple, close));
  // Rock heads are covered in coral of every colour.
  float rock = smoothstep(.93, .80, n.y + (b - .5) * .08) + smoothstep(7., 10., h + b * 3.); rock = clamp(rock, 0., 1.);
  vec3 c = sand, up = haze(vec3(0., 1., 0.));
  if (rock > .01){
  float kind = vnoise(vec3(p * .055, 8.)) * .75 + vnoise(vec3(p * .3, 3.)) * .25, folds = .5, polyp = 0.; if (close > .04){ folds = sin(vnoise(vec3(p * .8, h * .5)) * 34.) * .5 + .5; polyp = vnoise(vec3(p * 5., h * 4.)); }
  vec3 coral = mix(vec3(.52, .16, .22), vec3(.62, .34, .16), smoothstep(.36, .46, kind)); coral = mix(coral, vec3(.36, .20, .44), smoothstep(.48, .56, kind)); coral = mix(coral, vec3(.13, .36, .34), smoothstep(.58, .68, kind));
  coral *= mix(.62, .34 + .62 * folds, close) * (.75 + .5 * b); coral = mix(coral, coral * 2.2 + .05, smoothstep(.66, .84, polyp) * .7 * close); coral = mix(coral, sand * .7, smoothstep(.60, .74, a) * smoothstep(.80, .95, n.y) * .7);
  c = mix(sand, coral, rock); }
  c *= up * (.55 + .45 * n.y) * 1.25 + vec3(.55, .95, .90) * light * (.35 + 2.1 * (dist < 190. ? threads(p + h * .6) * smoothstep(190., 120., dist) : 0.)) * exp(-dist * .004);
  return c;
}
#endif
`;

const ROBES = ['#c8503c', '#d9902f', '#2f7f8a', '#7a4a8f', '#3a6a4a', '#c25a80'],
  TRIMS = ['#c99a48', '#b8863a', '#d8b060'];

/** A house blown like a bubble, with round windows. */
const dome = () => {
  const out: Piece[] = [
    [new THREE.SphereGeometry(1, 26, 12, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.92, 1), BODY],
    [new THREE.TorusGeometry(1, 0.07, 8, 26).rotateX(Math.PI / 2).translate(0, 0.04, 0), TRIM],
    [new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14).rotateX(Math.PI / 2).translate(0, 0.34, 0.86), TRIM],
    [new THREE.CircleGeometry(0.27, 14).translate(0, 0.34, 1.115), LIGHT],
    [new THREE.CylinderGeometry(0.1, 0.14, 0.4, 8).translate(0.2, 1.0, -0.2), TRIM],
  ];
  for (const a of [1.3, 2.3, 3.6, 4.7]) {
    const p = V(Math.sin(a) * 0.86, 0.46, Math.cos(a) * 0.86);
    out.push([ball(0.17, 0.17, 0.17, p.x, p.y, p.z, 10), LIGHT]);
  }
  return build(...out);
};
/** Coral that branches like a small tree. */
const branches = () => {
  const out: Piece[] = [],
    grow = (from: THREE.Vector3, dir: THREE.Vector3, long: number, thick: number, depth: number) => {
      const to = from.clone().addScaledVector(dir, long);
      out.push([rod(from, to, thick, thick * 0.72, 5), BODY]);
      if (!depth) {
        out.push([ball(thick * 0.95, thick * 0.95, thick * 0.95, to.x, to.y, to.z, 5), SKIN]);
        return;
      }
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + depth * 1.3;
        grow(
          to,
          dir
            .clone()
            .add(V(Math.sin(a) * 0.62, 0.12, Math.cos(a) * 0.62))
            .normalize(),
          long * 0.72,
          thick * 0.7,
          depth - 1,
        );
      }
    };
  grow(V(0, -0.05, 0), V(0, 1, 0), 0.34, 0.075, 2);
  return build(...out);
};
const fan = () => {
  const out: Piece[] = [[rod(V(0, -0.05, 0), V(0, 0.3, 0), 0.05, 0.04), BODY]];
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.24;
    out.push([rod(V(0, 0.22, 0), V(Math.sin(a) * 0.72, 0.25 + Math.cos(a) * 0.75, 0), 0.032, 0.012, 4), BODY]);
  }
  for (const r of [0.34, 0.54, 0.72])
    out.push([new THREE.TorusGeometry(r, 0.014, 4, 18, 1.95).rotateZ(0.6).translate(0, 0.24, 0), BODY]);
  return build(...out);
};
const tubes = () =>
  build(
    ...Array.from({ length: 7 }, (_, i): Piece => {
      const a = i * 2.4,
        r = i ? 0.2 + (i % 3) * 0.05 : 0;
      return [
        lathe(
          [
            [0.07, -0.05],
            [0.1, 0.45 + (i % 4) * 0.13],
            [0.075, 0.46 + (i % 4) * 0.13],
            [0.05, 0.1],
          ],
          9,
        ).translate(Math.sin(a) * r, 0, Math.cos(a) * r),
        BODY,
      ];
    }),
  );
/** Long ribbons that grow from one foot. */
const kelp = () => {
  const out: Piece[] = [];
  for (let k = 0; k < 6; k++) {
    const turn = k * 1.05,
      tall = 0.62 + ((k * 7) % 5) * 0.095,
      p: number[] = [],
      N = 12,
      at = (i: number, side: number) => {
        const t = i / N,
          wide = 0.021 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.6 + 0.004,
          curl = turn + t * 2.6,
          r = 0.03 + t * 0.1 + Math.sin(t * 9 + k) * 0.018;
        return [
          Math.sin(turn) * r + Math.cos(curl) * wide * side,
          t * tall - 0.02,
          Math.cos(turn) * r - Math.sin(curl) * wide * side,
        ];
      };
    for (let i = 0; i < N; i++)
      p.push(...at(i, -1), ...at(i, 1), ...at(i + 1, 1), ...at(i, -1), ...at(i + 1, 1), ...at(i + 1, -1));
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    out.push([g, BODY]);
  }
  return build(...out);
};
const fish = () =>
  build(
    [ball(0.13, 0.26, 0.5, 0, 0, 0.1, 10), BODY],
    [ball(0.03, 0.2, 0.16, 0, 0, -0.52, 6), TRIM],
    [ball(0.02, 0.12, 0.2, 0, 0.25, 0.05, 6), TRIM],
    [ball(0.137, 0.24, 0.07, 0, 0, 0.22, 10), SKIN],
    [ball(0.03, 0.035, 0.035, 0.09, 0.05, 0.44, 5), DARK],
    [ball(0.03, 0.035, 0.035, -0.09, 0.05, 0.44, 5), DARK],
  );
const turtle = () =>
  build(
    [ball(0.42, 0.18, 0.52, 0, 0.03, 0, 14), BODY],
    [ball(0.37, 0.1, 0.46, 0, -0.06, 0, 12), SKIN],
    [ball(0.11, 0.1, 0.17, 0, 0.02, 0.62, 8), TRIM],
    ...[1, -1].flatMap((s): Piece[] => [
      [ball(0.34, 0.025, 0.12, s * 0.62, 0, 0.26, 8), LIMB],
      [ball(0.15, 0.02, 0.09, s * 0.36, -0.02, -0.46, 6), TRIM],
    ]),
  );
const jelly = () => {
  const out: Piece[] = [
    [new THREE.SphereGeometry(0.4, 18, 8, 0, 6.2832, 0, 1.75), LIGHT],
    [new THREE.TorusGeometry(0.39, 0.03, 5, 18).rotateX(Math.PI / 2).translate(0, -0.06, 0), TRIM],
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    out.push([
      rod(
        V(Math.sin(a) * 0.3, -0.06, Math.cos(a) * 0.3),
        V(Math.sin(a) * 0.2, -1.1 - (i % 3) * 0.25, Math.cos(a) * 0.2),
        0.018,
        0.006,
        4,
      ),
      TRIM,
    ]);
  }
  return build(...out);
};
/** A diving helmet as big as a house. */
function helmet() {
  const out: Piece[] = [
    [ball(9.4, 9.8, 9.4, 0, 10.5, 0, 34), BODY],
    [
      lathe(
        [
          [11.6, -0.6],
          [11.2, 1.6],
          [8.4, 3.2],
          [8.0, 4.4],
          [8.6, 5],
        ],
        34,
      ),
      BODY,
    ],
    [new THREE.TorusGeometry(8.5, 0.55, 10, 40).rotateX(Math.PI / 2).translate(0, 4.6, 0), TRIM],
    [new THREE.CylinderGeometry(1.3, 1.6, 2.4, 14).translate(0, 20.8, 0), TRIM],
    [box(3.4, 3.8, 0.8, 0, 1.4, 11), DARK],
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283 + 0.26;
    out.push([ball(0.6, 0.6, 0.6, Math.sin(a) * 10.4, 2.2, Math.cos(a) * 10.4, 8), TRIM]);
  }
  for (const [turn, r, y] of [
    [0, 4.1, 11.4],
    [1.45, 2.9, 11.2],
    [-1.45, 2.9, 11.2],
    [Math.PI, 2.2, 13],
  ]) {
    const place = (g: THREE.BufferGeometry) => g.translate(0, y, 0).rotateY(turn);
    out.push(
      [place(new THREE.TorusGeometry(r, 0.62, 10, 28).translate(0, 0, 9.3)), TRIM],
      [place(new THREE.CylinderGeometry(r, r, 2.4, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 8.6)), TRIM],
      [place(new THREE.CircleGeometry(r, 24).translate(0, 0, 9.25)), LIGHT],
    );
    for (let i = -1; i <= 1; i++)
      out.push([place(rod(V(i * r * 0.5, -r * 0.88, 9.6), V(i * r * 0.5, r * 0.88, 9.6), 0.18)), TRIM]);
  }
  return build(...out);
}
const anchor = () =>
  build(
    [rod(V(0, 1, 0), V(0, 12, 0), 0.62, 0.45, 10), BODY],
    [rod(V(-3.4, 10, 0), V(3.4, 10, 0), 0.34, 0.34, 8), BODY],
    [new THREE.TorusGeometry(1.2, 0.3, 8, 20).translate(0, 13.1, 0), BODY],
    [new THREE.TorusGeometry(5, 0.55, 8, 24, 2.6).rotateZ(3.42).translate(0, 5.4, 0), BODY],
    ...[1, -1].map((s): Piece => [
      new THREE.ConeGeometry(1.1, 2.6, 4).rotateZ(s * -0.5).translate(s * 4.8, 4.4, 0),
      BODY,
    ]),
  );

const SHAFTS = {
  vertex: `attribute vec4 aA; varying float vX, vY, vK; void main(){ vec2 q = position.xy; float h = 74.; vec2 c = mod(aA.xy - cameraPosition.xz + 90., 180.) - 90. + cameraPosition.xz; vec3 to = normalize(cross(vec3(cameraPosition.x - c.x, 0., cameraPosition.z - c.y), vec3(0., 1., 0.)) + 1e-4), w = vec3(c.x, 60. - q.y * h, c.y) + to * q.x * (2. + aA.z * 5.) * (1. + q.y) - vec3(uSunDir.x, 0., uSunDir.z) * q.y * 34.; vX = q.x; vY = q.y; vK = (.35 + .65 * sin(uTime * (.2 + aA.w * .3) + aA.w * 40.)) * smoothstep(90., 50., distance(c, cameraPosition.xz)) * smoothstep(4., 16., distance(w, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  fragment: `varying float vX, vY, vK; void main(){ float a = exp(-vX * vX * 5.) * smoothstep(0., .1, vY) * smoothstep(1., .25, vY) * max(vK, 0.); gl_FragColor = vec4(vec3(.30, .85, .88) * a * .085, 1.); }`,
};

export class Reef extends Realm {
  readonly words = {
    found: 'stops',
    touch: 'Drag on the left to steer the manta ray, and on the right to look around. Push further to swim faster.',
    keys: 'Steer the manta ray with W, A, S and D or the arrows, and hold Shift to swim faster. Drag to look around. E lets go, so you can walk on the sea bed.',
    on: 'Ride the manta ray',
    off: 'Let go and walk',
  };
  private homes: (XZ & { yard: XZ })[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R,
      shafts = new THREE.InstancedBufferGeometry(),
      plane = new THREE.PlaneGeometry(2, 1, 6, 6).translate(0, 0.5, 0),
      n = ground.high ? 26 : 12;
    shafts.index = plane.index;
    shafts.setAttribute('position', plane.attributes.position);
    shafts.setAttribute(
      'aA',
      new THREE.InstancedBufferAttribute(
        new Float32Array(Array.from({ length: n }, () => [R() * 180, R() * 180, R(), R()]).flat()),
        4,
      ),
    );
    shafts.instanceCount = n;
    const mesh = new THREE.Mesh(
      shafts,
      ground.material(
        { vertexShader: LAND + SHAFTS.vertex, fragmentShader: SHAFTS.fragment },
        { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide },
      ),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    ground.scene.add(mesh);
    this.solids.put(HELMET.x, HELMET.z, 11.8, 7);
    this.bounds.put(HELMET.x, HELMET.z, 10.5, 7);
    this.solids.put(SHIP.x, SHIP.z, 2.4, 6);
    this.bounds.put(SHIP.x, SHIP.z, 3, 6);
    for (const v of VILLAGES) {
      const from = R() * 6.283;
      this.solids.put(v.x, v.z, 1.2);
      for (let i = 0; i < 6; i++) {
        const a = from + (i / 6) * 6.283;
        this.homes.push({ x: v.x + Math.sin(a) * v.r * 0.68, z: v.z + Math.cos(a) * v.r * 0.68, yard: v });
      }
    }
    for (const h of this.homes) this.solids.put(h.x, h.z, 3.9);
  }

  furnish(life: Life) {
    const R = this.R,
      paths = this.plot.trails.flat(),
      // Things grow in clumps, and half of the clumps are close to a path. room: how far to keep from the path itself.
      scatter = (count: number, make: (x: number, z: number) => Being, room = 3, clump = 7) => {
        const out: Being[] = [];
        for (let i = 0; i < life.n(count / clump); i++) {
          const a = R() * 6.283,
            r = Math.sqrt(R()) * 300,
            by = paths[Math.floor(R() * paths.length)],
            near = i % 2 > 0,
            x = near ? by.x + (R() - 0.5) * 60 : Math.cos(a) * r,
            z = near ? by.y + (R() - 0.5) * 60 : Math.sin(a) * r;
          for (let k = 0; k < clump; k++) {
            const b = R() * 6.283,
              d = R() * clump * 1.1,
              u = x + Math.cos(b) * d,
              v = z + Math.sin(b) * d;
            if (FLATS.some((f) => Math.hypot(f.x - u, f.z - v) < f.r - 3)) continue;
            if (paths.some((q) => Math.hypot(q.x - u, q.y - v) < room)) continue;
            out.push(make(u, v));
          }
        }
        return out;
      },
      plant = (x: number, z: number, size: number, colours: string[]): Being => ({
        at: [x, z],
        y: -0.15,
        size,
        turn: R() * 6,
        phase: R(),
        tint: C(life.pick(colours)),
        trim: C('#f0d8b0'),
      }),
      vivid = ['#e8436a', '#ff8a3c', '#a85ad0', '#ffc24a', '#f06aa8', '#3ac0b0'];
    life.add(
      dome(),
      this.homes.map((h) => ({
        at: [h.x, h.z],
        y: -0.2,
        size: 3.7 + R() * 0.7,
        turn: Math.atan2(h.yard.x - h.x, h.yard.z - h.z),
        tint: C(life.pick(['#d8c8a8', '#b8c8c0', '#d8a890', '#a8b8d0'])),
        trim: C('#b8863a'),
      })),
    );
    life.add(helmet(), [
      { at: [HELMET.x, HELMET.z], y: -0.4, size: 1, turn: 0.1, tint: C('#c08a3e'), trim: C('#e0b868') },
    ]);
    life.add(anchor(), [{ at: [SHIP.x, SHIP.z], y: -1.2, size: 1, turn: 0.4, tint: C('#4a3a34') }]);
    life.add(
      ship(),
      [
        {
          at: [SHIP.x + 14, SHIP.z - 10],
          y: TOP - 1,
          fixed: 1,
          size: 24,
          turn: 0.7,
          tint: C('#8a5230'),
          trim: C('#d8a24a'),
        },
      ],
      2,
    );
    life.cord(V(SHIP.x, 13, SHIP.z), V(SHIP.x + 26, TOP + 2, SHIP.z + 4), 6, 15, (p) =>
      life.light(p.x, p.y, p.z, 3, C('#ffd08a')),
    );
    for (const v of VILLAGES) {
      life.light(v.x, 2.4, v.z, 9, C('#ffcf7a'), 0);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.283;
        life.light(v.x + Math.sin(a) * v.r * 0.9, 1.6, v.z + Math.cos(a) * v.r * 0.9, 2.4, C('#7ff0e0'), 0);
      }
    }
    life.add(build([rod(V(), V(0, 2.2, 0), 0.14, 0.1), DARK], [ball(0.6, 0.6, 0.6, 0, 2.5, 0, 12), LIGHT]), [
      ...VILLAGES.map((v): Being => ({ at: [v.x, v.z], size: 1, tint: C('#ffffff') })),
    ]);
    life.add(
      branches(),
      scatter(760, (x, z) => plant(x, z, 1.8 + R() ** 3 * 6, vivid)),
    );
    life.add(
      fan(),
      scatter(480, (x, z) => plant(x, z, 2 + R() ** 3 * 5.5, vivid)),
      4,
    );
    life.add(
      tubes(),
      scatter(460, (x, z) => plant(x, z, 1.6 + R() ** 3 * 5, vivid)),
    );
    life.add(
      kelp(),
      scatter(480, (x, z) => plant(x, z, 7 + R() * 14, ['#a8b84a', '#c0a83e', '#7aa850']), 14),
      4,
    );
    // Shoals keep together, each on its own round.
    const shoals: Being[] = [];
    for (let s = 0; s < life.n(30); s++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 270,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        wide = 7 + R() * 16,
        y = 10 + R() * 26,
        at = R(),
        speed = 3 + R() * 2,
        [tint, trim] = life.pick([
          ['#ff9a2e', '#ffffff'],
          ['#ffd84a', '#3a4aa0'],
          ['#4a8aff', '#ffd84a'],
          ['#ff6a8a', '#ffe0c0'],
          ['#c8e0f0', '#8ab0c8'],
        ]);
      for (let i = 0; i < 16; i++)
        shoals.push({
          at: [x + (R() - 0.5) * 5, z + (R() - 0.5) * 5],
          to: [wide, y + (R() - 0.5) * 5],
          way: 2,
          speed,
          phase: at + (R() - 0.5) * 0.09,
          size: 0.9 + R() * 0.8,
          tint: C(tint),
          trim: C(trim),
        });
    }
    life.add(fish(), shoals, 5);
    const round = (count: number, size: number, y: number, speed: number, tint: string, trim: string): Being[] =>
      Array.from({ length: life.n(count) }, () => ({
        at: [(R() - 0.5) * 420, (R() - 0.5) * 420],
        to: [20 + R() * 40, y + R() * 16],
        way: 2,
        speed,
        size: size * (0.8 + R() * 0.5),
        tint: C(tint),
        trim: C(trim),
      }));
    life.add(turtle(), round(12, 2.4, 14, 2, '#5a6a34', '#8a9a58'));
    life.add(manta(), round(7, 4.6, 30, 5, '#24323e', '#dfe8ea'), 1);
    life.add(jelly(), round(46, 1.7, 16, 0.5, '#ff9ad0', '#ffc0e8'));
    life.motes(3, 700);
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 84 : 38); i++) {
      const h = this.homes[i % this.homes.length],
        { yard } = h,
        r = (yard as { r?: number }).r ?? 20,
        door = Math.atan2(yard.x - h.x, yard.z - h.z),
        a = R() * 6.283,
        b = R() * 6.283;
      people.push({
        home: { x: h.x + Math.sin(door) * 5, z: h.z + Math.cos(door) * 5 },
        work: {
          x: yard.x + Math.sin(a) * r * 1.15,
          z: yard.z + Math.cos(a) * r * 1.15,
          see: { x: yard.x + Math.sin(a) * 99, z: yard.z + Math.cos(a) * 99 },
        },
        rest: { x: yard.x + Math.sin(b) * 3.4, z: yard.z + Math.cos(b) * 3.4, see: yard },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      model: person('taith'),
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) =>
        (f.at ?? i) ? { x: HELMET.x - 5, z: HELMET.z + 15.5, face: 0 } : { x: SHIP.x + 6, z: SHIP.z + 9, face: 0.4 },
      ),
      people,
    });
    this.ride = new Flyer(this, ground, this.LAND, {
      model: manta(),
      tint: '#2c4454',
      trim: '#f0f4f2',
      size: 5.4,
      seat: V(0, 0.13, 0.05),
      high: 8,
      least: 9,
      pace: 15,
      rush: 34,
      beat: 0.42,
      glide: 0.35,
      back: 16,
      reach: 40,
      stop: 46,
    });
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#12586c';
    c.fillRect(0, 0, size, size);
    for (let x = -RIM; x < RIM; x += 12)
      for (let z = -RIM; z < RIM; z += 12) {
        const h = this.height(x, z);
        c.fillStyle = h > 6 ? '#b05a78' : h > 1 ? '#4f8a86' : '#c8b88a';
        c.globalAlpha = h > 6 ? 0.75 : 0.4;
        c.fillRect(at(x), at(z), at(13) - at(0), at(13) - at(0));
      }
    c.globalAlpha = 1;
  }
}
