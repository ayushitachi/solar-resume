// Wimbo, the world of music. Sand on a ringing plate gathers along the lines that stay still, and the hills here have done
// the same. Four instruments and places stand on it, each at the middle of a record, and visitors ride a spinning one.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import { disc, Flyer } from './flyer';
import type { Ground } from './ground';
import type { Being, Life } from './life';
import { ball, BODY, box, build, C, DARK, lathe, LIGHT, person, type Piece, rod, SKIN, TRIM, V } from './models';
import { curve, type Layout, Realm, type XZ } from './realm';

const RIM = 310;
/** Piano, guitar, jazz, and the hotel. */
const STAGES = [
  { x: -150, z: -62, r: 34, top: 26 },
  { x: -52, z: -132, r: 30, top: 48 },
  { x: 62, z: -124, r: 32, top: 30 },
  { x: 156, z: -46, r: 34, top: 24 },
];
const TOWNS = [
  { x: 6, z: 62, r: 24 },
  { x: -132, z: 92, r: 22 },
  { x: 142, z: 98, r: 22 },
  { x: 8, z: -232, r: 24 },
];
/** The road to the hotel, in short straight pieces. */
const ROAD: XZ[] = new THREE.SplineCurve(
  [
    [62, 40],
    [118, 14],
    [156, -22],
  ].map(([x, z]) => new THREE.Vector2(x, z)),
)
  .getSpacedPoints(8)
  .map((p) => ({ x: p.x, z: p.y }));

export function plates(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    gates = [v2(-84, 12), v2(92, 22)];
  return {
    spots: STAGES.map(({ x, z, top }) => ({ x, z, top })),
    gates,
    hearts: [v2(-101, -97), v2(109, -85)],
    trails: [
      curve([gates[0], v2(-96, -40), v2(-116, -52), v2(-100, -90), v2(-56, -106)]),
      curve([gates[1], v2(96, -40), v2(72, -98)]),
      curve([v2(6, 62), v2(62, 40), v2(118, 14), v2(156, -22)]),
      curve([gates[0], v2(-40, 50), v2(6, 62)]),
      curve([v2(-52, -160), v2(0, -214), v2(62, -156)]),
    ],
    views: [
      { eye: v3(-70, 26, 44), aim: v3(-96, 16, -100) },
      ...STAGES.map((s) => ({ eye: v3(s.x + 16, 12, s.z + 50), aim: v3(s.x, s.top * 0.46, s.z) })),
    ],
  };
}

const f1 = (n: number) => n.toFixed(1),
  at2 = (p: XZ) => `vec2(${f1(p.x)}, ${f1(p.z)})`;
export const SONG = /* glsl */ `
#if BIOME == 6
/** How strongly the plate moves at a point. Along the lines where this is zero, sand comes to rest. */
float ringing(vec2 p){ vec2 q = p * .0165 + (vnoise(vec3(p * .010, 2.)) - .5) * 1.1; return cos(q.x * 2.) * cos(q.y * 3.) - cos(q.x * 3.) * cos(q.y * 2.) + .5 * sin(q.x * 1.3) * sin(q.y * 2.4); }
float stage(vec2 p){ float d = 1e3; ${STAGES.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(s.r)});`).join(' ')} return d; }
float town(vec2 p){ float d = 1e3; ${TOWNS.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(s.r)});`).join(' ')} return d; }
float road(vec2 p){ vec2 a, b; float d = 1e3; ${ROAD.slice(1)
  .map(
    (q, i) =>
      `a = ${at2(ROAD[i])}; b = ${at2(q)} - a; d = min(d, length(p - a - b * clamp(dot(p - a, b) / dot(b, b), 0., 1.)));`,
  )
  .join(' ')} return d; }
float plate(vec2 p){
  float m = ringing(p), h = 9.5 * exp(-m * m * 5.5) + 2.5 * (1. - exp(-m * m * 1.2)) - 4., far = length(p);
  h += (vnoise(vec3(p * .16, 3.)) - .5) * 1.1; h *= min(smoothstep(0., 26., min(stage(p), town(p))), .15 + .85 * smoothstep(5., 26., road(p)));
  return h + smoothstep(290., 560., far) * (30. + 60. * vnoise(vec3(p * .012, 5.)));
}
/** A beat that runs outward from every stage. */
float beat(vec2 p){ float s = 0.; ${STAGES.map((s, i) => `{ float d = distance(p, ${at2(s)}), w = fract(d / 46. - uTime * .42 + ${f1(i * 0.25)}); s += exp(-w * 7.) * exp(-d / 85.); }`).join(' ')} return s; }
#endif
`;
export const SONG_FLOOR = /* glsl */ `
#if BIOME == 6
vec3 tuned(vec2 p, vec3 n, vec3 rd, float h, float light, float close, float dist){
  float m = ringing(p), a = vnoise(vec3(p * .3, 1.)), g = vnoise(vec3(p * 9., 2.)), on = stage(p), pulse = beat(p);
  vec3 sun = vec3(1., .60, .48) * 4.4, up = haze(vec3(0., 1., 0.)), sand = mix(vec3(.74, .36, .36), vec3(.98, .62, .50), a), bare = mix(vec3(.085, .028, .105), vec3(.17, .060, .16), a), c = mix(bare, sand, exp(-m * m * 7.)) * (.86 + .25 * g);
  float ripple = sin(m * 60.) * .5 + .5; c *= .82 + .30 * mix(.5, ripple, smoothstep(.02, .3, close)); // grains lie in finer lines near the still ones
  float way = road(p); if (way < 6.){ c = mix(vec3(.030, .026, .034), c, smoothstep(4.4, 5.6, way)); }
  c = c * (sun * light + (up * 2.4 + vec3(.05, .035, .05)) * (.55 + .45 * n.y)); c += vec3(1., .30, .62) * exp(-m * m * 340.) * (.30 + 2.4 * pulse) * smoothstep(0., 20., on);
  if (way < 6. && town(p) > 0.) c += vec3(1., .74, .34) * smoothstep(.22, .10, way) * step(.45, fract((p.x - p.y) * .10)) * 1.2 + vec3(1., .46, .22) * smoothstep(.16, .06, abs(way - 4.2)) * .5;
  if (on < 0.){ // a record, with light that turns in its grooves
    vec2 q; float r = 1e3; ${STAGES.map((s) => `{ vec2 v = p - ${at2(s)}; if (length(v) < r){ r = length(v); q = v; } }`).join(' ')}
    float groove = .5 + .5 * sin(r * 11.), wide = smoothstep(.05, .35, close), ang = atan(q.y, q.x), shine = pow(max(cos((ang - atan(rd.z, rd.x)) * 2.), 0.), 10.) + .5 * pow(max(cos(ang * 2. + uTime * .5), 0.), 26.);
    vec3 disc = vec3(.020, .016, .024) + (vec3(1., .62, .70) * shine * .34 + up * .35) * (.35 + .65 * mix(.5, groove, wide)); disc += vec3(1., .36, .60) * exp(-abs(fract(r / 9. - uTime * .35) - .5) * 26.) * .28; float gap = smoothstep(.3, .1, abs(fract(r / 6.) - .5) * 6. - 2.6); disc *= 1. - .5 * (1. - gap);
    c = mix(disc, c, smoothstep(-1.2, -.4, on)); c += vec3(1., .5, .66) * smoothstep(.5, .1, abs(on + .8)) * .9;
  }
  return c;
}
#endif
`;

const ROBES = ['#2a2036', '#5a2440', '#8a3a4a', '#30304a', '#c25a5a', '#e0b080'],
  TRIMS = ['#1a1420', '#e8d8c0', '#c23a5a', '#e0a040'];

/** Keys in a ring that climbs like a staircase round a tuning fork. */
function piano() {
  const out: Piece[] = [
      [box(1, 15, 1, -2.1, 17, 0), TRIM],
      [box(1, 15, 1, 2.1, 17, 0), TRIM],
      [new THREE.TorusGeometry(2.1, 0.5, 8, 20, Math.PI).rotateZ(Math.PI).translate(0, 9.6, 0), TRIM],
      [rod(V(0, -0.3, 0), V(0, 7.6, 0), 0.9, 0.55, 12), TRIM],
      [ball(1.5, 1, 1.5, 0, 0.4, 0, 12), TRIM],
    ],
    n = 30;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 5.2 + 0.55,
      y = 0.7 + (i / n) * 9,
      put = (g: THREE.BufferGeometry, turn: number) => g.rotateY(turn);
    out.push([put(box(2.35, y, 8.6, 0, y / 2 - 0.3, 14), a), DARK]);
    out.push([put(box(2.22, 0.5, 8.6, 0, y - 0.1, 14.1), a), SKIN]);
    if (![2, 6].includes(i % 7)) out.push([put(box(1.15, 0.7, 5, 0, y + 0.45, 12.3), a + 5.2 / n / 2), DARK]);
  }
  return build(...out);
}
/** A guitar as tall as a tower. */
function guitar() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -1);
  shape.bezierCurveTo(9, -1, 11.6, 5, 9.6, 9.6);
  shape.bezierCurveTo(8.2, 12.4, 6.4, 13, 6.9, 15.6);
  shape.bezierCurveTo(8.6, 20, 5, 23, 0, 23);
  shape.bezierCurveTo(-5, 23, -8.6, 20, -6.9, 15.6);
  shape.bezierCurveTo(-6.4, 13, -8.2, 12.4, -9.6, 9.6);
  shape.bezierCurveTo(-11.6, 5, -9, -1, 0, -1);
  const body = (d: number, s: number) =>
      new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 14 })
        .translate(0, -11, -d / 2)
        .scale(s, s, 1)
        .translate(0, 11, 0),
    out: Piece[] = [
      [body(4, 1), BODY],
      [body(4.3, 0.955), TRIM],
      [new THREE.CylinderGeometry(3.1, 3.1, 0.2, 28).rotateX(Math.PI / 2).translate(0, 14.4, 2.15), DARK],
      [new THREE.TorusGeometry(3.3, 0.28, 6, 28).translate(0, 14.4, 2.2), SKIN],
      [box(5.6, 0.9, 0.9, 0, 5.4, 2.5), DARK],
      [box(2.7, 25, 1.3, 0, 32, 1.6), DARK],
      [box(4.4, 5.6, 1.1, 0, 46.6, 1.2), BODY],
    ];
  for (let i = 0; i < 14; i++) out.push([box(2.7, 0.14, 0.2, 0, 21.4 + 23 * (1 - 0.944 ** (i * 1.45)), 2.32), SKIN]);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.4;
    out.push([rod(V(x * 1.35, 5.6, 3), V(x, 44.5, 2.5), 0.055, 0.055, 4), LIGHT]);
    out.push([ball(0.4, 0.3, 0.4, i < 3 ? -2.8 : 2.8, 44.8 + (i % 3) * 1.6, 1.2, 7), SKIN]);
  }
  return build(...out);
}
/** A brass horn that grows out of the ground like a flower. */
function horn(bend: number) {
  const path = new THREE.CatmullRomCurve3([
      V(0, -1, 0),
      V(0, 6, -1),
      V(0, 14, -3),
      V(0, 21, -2),
      V(0, 24.5, 2.5 + bend),
      V(0, 24, 7 + bend * 1.6),
    ]),
    tube = new THREE.TubeGeometry(path, 40, 1, 30, false),
    p = tube.attributes.position,
    end = 41 * 31;
  for (let i = 0; i < end; i++) {
    const t = Math.floor(i / 31) / 40,
      c = path.getPointAt(t),
      r = 0.55 + t * 0.9 + Math.max(0, t - 0.62) ** 2.4 * 58;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r);
  }
  tube.computeVertexNormals();
  const out: Piece[] = [[tube, BODY]];
  for (let i = 0; i < 6; i++) {
    const c = path.getPointAt(0.12 + i * 0.075);
    out.push([new THREE.CylinderGeometry(0.75, 0.75, 0.4, 12).rotateX(Math.PI / 2).translate(0, c.y, c.z + 1.6), TRIM]);
    out.push([rod(V(0, c.y, c.z), V(0, c.y, c.z + 1.5), 0.16), TRIM]);
  }
  return build(...out);
}
/** A hotel in the old mission style: arches, a bell tower, and every window lit. */
function hotel() {
  const out: Piece[] = [
      [box(34, 9, 11, 0, 4.4, 0), BODY],
      [box(9, 16, 9, -9, 8, 0.5), BODY],
      [box(9, 16, 9, 9, 8, 0.5), BODY],
      [box(11, 12.4, 10, 0, 6.2, 0.4), BODY],
      [
        new THREE.CylinderGeometry(5.5, 5.5, 10, 22, 1, false, 0, Math.PI)
          .rotateX(Math.PI / 2)
          .rotateZ(Math.PI / 2)
          .translate(0, 12.4, 0.4),
        BODY,
      ],
      [box(3.6, 5.4, 0.4, 0, 2.7, 5.6), LIGHT],
    ],
    arch = (x: number, y: number, w: number, h: number, z: number, role: number): Piece[] => [
      [box(w, h, 0.3, x, y + h / 2, z), role],
      [new THREE.CylinderGeometry(w / 2, w / 2, 0.3, 14).rotateX(Math.PI / 2).translate(x, y + h, z), role],
    ];
  for (const s of [1, -1]) {
    out.push(
      [new THREE.SphereGeometry(3.9, 18, 9, 0, 6.2832, 0, Math.PI / 2).translate(s * 9, 18.6, 0.5), TRIM],
      [new THREE.CylinderGeometry(4, 4.3, 2.6, 18).translate(s * 9, 17.2, 0.5), BODY],
      [rod(V(s * 9, 22, 0.5), V(s * 9, 24.6, 0.5), 0.2, 0.08), DARK],
      [box(9.8, 0.6, 9.8, s * 9, 16, 0.5), TRIM],
      [box(9.4, 0.5, 12.6, s * 17.2, 9.2, 0.6), TRIM],
      ...arch(s * 9, 11, 2.2, 2.2, 5.05, LIGHT),
      ...arch(s * 9, 5, 1.8, 1.8, 5.05, LIGHT),
    );
    for (const x of [15, 18.4])
      out.push(...arch(s * x, 0.4, 2.2, 3.8, 5.55, DARK), ...arch(s * x, 6.4, 1.1, 0.7, 5.55, LIGHT));
    out.push(...arch(s * 3.6, 7, 1.1, 1.4, 5.5, LIGHT));
  }
  out.push([ball(0.9, 1, 0.9, 0, 14.4, 5.4, 10), LIGHT]);
  return build(...out);
}
const palm = () => {
  const out: Piece[] = [],
    lean = (t: number) => V(Math.sin(t * 1.2) * 0.12, t * 0.82, 0);
  for (let i = 0; i < 6; i++)
    out.push([rod(lean(i / 6), lean((i + 1) / 6), 0.032 - i * 0.003, 0.029 - i * 0.003, 6), DARK]);
  const top = lean(1);
  for (let i = 0; i < 11; i++) {
    const a = i * 0.5712,
      at = (r: number, y: number) => V(top.x + Math.sin(a) * r, top.y + y, Math.cos(a) * r);
    out.push(
      [rod(at(0, 0), at(0.17, 0.07), 0.012, 0.024, 4), BODY],
      [rod(at(0.17, 0.07), at(0.34, -0.1), 0.024, 0.004, 4), BODY],
    );
  }
  return build(...out);
};
/** A home with a round door, like the body of an instrument. */
const den = () =>
  build(
    [
      lathe(
        [
          [1, -0.05],
          [1.02, 0.7],
          [0.86, 1.05],
          [0.45, 1.3],
          [0, 1.36],
        ],
        20,
      ),
      BODY,
    ],
    [new THREE.TorusGeometry(1.02, 0.05, 6, 24).rotateX(Math.PI / 2).translate(0, 0.72, 0), TRIM],
    [new THREE.CircleGeometry(0.34, 18).translate(0, 0.42, 1.035), LIGHT],
    [new THREE.TorusGeometry(0.36, 0.045, 6, 20).translate(0, 0.42, 1.03), TRIM],
    [box(0.16, 0.24, 0.05, 0.72, 0.5, 0.78).rotateY(0), LIGHT],
    [rod(V(0, 1.3, 0), V(0, 2.1, 0), 0.035), DARK],
    [ball(0.13, 0.1, 0.13, 0.1, 1.62, 0, 8), TRIM],
  );

export class Song extends Realm {
  readonly words = {
    found: 'stages',
    touch: 'Drag on the left to steer the record, and on the right to look around. The ground plays as you cross it.',
    keys: 'Steer the record with W, A, S and D or the arrows, and hold Shift to go faster. The ground plays as you cross it. E steps off, so you can walk.',
    on: 'Ride the record',
    off: 'Step off and walk',
  };
  private homes: (XZ & { yard: XZ & { r: number } })[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    this.solids.put(STAGES[0].x, STAGES[0].z, 3, 5);
    for (let i = 0; i < 30; i += 2) {
      const a = (i / 30) * 5.2 + 0.55;
      this.solids.put(STAGES[0].x + Math.sin(a) * 14, STAGES[0].z + Math.cos(a) * 14, 4, 5);
    }
    for (const x of [-6, 0, 6]) this.solids.put(STAGES[1].x + x, STAGES[1].z, 4, 5);
    this.solids.put(STAGES[2].x, STAGES[2].z, 2.6, 5);
    for (const x of [-15, -9, -3, 3, 9, 15]) this.solids.put(STAGES[3].x + x, STAGES[3].z, 6, 5);
    for (const v of TOWNS) {
      const from = R() * 6.283;
      this.solids.put(v.x, v.z, 1.4);
      for (let i = 0; i < 6; i++) {
        const a = from + (i / 6) * 6.283;
        this.homes.push({ x: v.x + Math.sin(a) * v.r * 0.7, z: v.z + Math.cos(a) * v.r * 0.7, yard: v });
      }
    }
    for (const h of this.homes) this.solids.put(h.x, h.z, 3.6);
  }
  /** Which note a piece of ground plays, counted from the bottom of a scale. */
  note(x: number, z: number) {
    const y = this.height(x, z);
    return Math.floor((y + 4) / 1.1);
  }

  furnish(life: Life) {
    const R = this.R;
    life.add(piano(), [
      { at: [STAGES[0].x, STAGES[0].z], y: -0.1, size: 1, turn: 0.5, tint: C('#ffffff'), trim: C('#c8ccd8') },
    ]);
    life.add(guitar(), [
      { at: [STAGES[1].x, STAGES[1].z], y: -0.8, size: 1, turn: 0.12, tint: C('#6a2a18'), trim: C('#c87a34') },
    ]);
    life.add(horn(0), [
      { at: [STAGES[2].x, STAGES[2].z], y: 0, size: 1.12, turn: 0.1, tint: C('#c8923a'), trim: C('#f0d890') },
      ...Array.from({ length: life.n(60) }, (): Being => {
        const a = R() * 6.283,
          r = 34 + Math.sqrt(R()) * 34;
        return {
          at: [STAGES[2].x + Math.sin(a) * r, STAGES[2].z + Math.cos(a) * r],
          size: 0.1 + R() * 0.2,
          turn: R() * 6.3,
          tint: C(life.pick(['#c8923a', '#d8a850', '#a87030'])),
          trim: C('#f0d890'),
        };
      }),
    ]);
    life.add(hotel(), [
      { at: [STAGES[3].x, STAGES[3].z], y: -0.2, size: 1, turn: -0.12, tint: C('#e0a890'), trim: C('#8a3a2c') },
    ]);
    life.light(STAGES[3].x, 14.4, STAGES[3].z + 6, 9, C('#ffb060'), 0);
    const palms: Being[] = [];
    for (const s of [1, -1])
      for (let i = 0; i < 5; i++)
        palms.push({
          at: [STAGES[3].x + s * (7 + i * 0.6), STAGES[3].z + 11 + i * 4.6],
          size: 11 + R() * 5,
          turn: R() * 6,
          tint: C('#3f6a3c'),
        });
    for (let i = 0; i < life.n(90); i++) {
      const a = R() * 6.283,
        r = 60 + Math.sqrt(R()) * 230,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if ([...STAGES, ...TOWNS].every((s) => Math.hypot(s.x - x, s.z - z) > s.r + 3))
        palms.push({
          at: [x, z],
          size: 7 + R() * 7,
          turn: R() * 6,
          tint: C(life.pick(['#3f6a3c', '#6a4a5c', '#4a5a48'])),
        });
    }
    life.add(palm(), palms);
    life.add(
      den(),
      this.homes.map((h) => ({
        at: [h.x, h.z],
        y: -0.1,
        size: 3.4 + R() * 0.5,
        turn: Math.atan2(h.yard.x - h.x, h.yard.z - h.z),
        tint: C(life.pick(['#c8643c', '#e09048', '#a04468', '#e8b070'])),
        trim: C('#e8c890'),
      })),
    );
    // Lamps along the road to the hotel, and strings of them over each town.
    for (let k = 0; k < 8; k++)
      for (let i = 0; i < 2; i++)
        for (const s of [6, -6]) {
          const a = ROAD[k],
            b = ROAD[k + 1],
            t = i / 2,
            L = Math.hypot(b.x - a.x, b.z - a.z);
          life.light(
            a.x + (b.x - a.x) * t + ((b.z - a.z) / L) * s,
            1.6,
            a.z + (b.z - a.z) * t - ((b.x - a.x) / L) * s,
            2.6,
            C('#ffc070'),
            0,
          );
        }
    for (const t of TOWNS) {
      life.fire(t.x, t.z, 0.2, 4.4);
      const roofs = this.homes.filter((h) => h.yard === t).map((h) => V(h.x, this.height(h.x, h.z) + 7.2, h.z));
      for (let i = 0; i < roofs.length; i++) {
        life.cord(roofs[i], roofs[(i + 1) % roofs.length], 1.4, 7, (p, k) =>
          life.light(p.x, p.y - 0.3, p.z, 2, C(['#ff8ab0', '#ffd08a', '#a8b0ff'][k % 3])),
        );
      }
    }
    // Small lights rise and fall like a sound meter round every stage.
    STAGES.forEach((s, k) => {
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * 6.283;
        life.light(
          s.x + Math.sin(a) * (s.r + 0.6),
          0.7 + (i % 5) * 0.32,
          s.z + Math.cos(a) * (s.r + 0.6),
          1.7,
          C(['#ff9ec4', '#ffc070', '#ffd890', '#ff7a6a'][k]),
          0,
        );
      }
    });
    life.birds(16, -50, -130, 26, 34, 1.5, C('#3a2440'));
    life.motes(1, 260);
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 90 : 40); i++) {
      const h = this.homes[i % this.homes.length],
        { yard } = h,
        door = Math.atan2(yard.x - h.x, yard.z - h.z),
        b = R() * 6.283,
        listening = i % 3 === 0, // some spend their days at a stage
        s = STAGES[Math.floor(R() * 4)],
        a = (R() - 0.5) * 1.6,
        c = R() * 6.283;
      const work = listening
        ? { x: s.x + Math.sin(a) * (s.r - 6), z: s.z + Math.cos(a) * (s.r - 6), see: s }
        : { x: yard.x + Math.sin(c) * 7, z: yard.z + Math.cos(c) * 7, see: yard };
      people.push({
        home: listening
          ? ({ x: work.x + (R() - 0.5) * 8, z: work.z + 3, see: s } as Resident['home'])
          : { x: h.x + Math.sin(door) * 4.6, z: h.z + Math.cos(door) * 4.6 },
        work,
        rest: listening
          ? { x: s.x + Math.sin(a) * (s.r - 3), z: s.z + Math.cos(a) * (s.r - 3), see: s }
          : { x: yard.x + Math.sin(b) * 3.4, z: yard.z + Math.cos(b) * 3.4, see: yard },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      model: person('wimbo'),
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => {
        const s = STAGES[f.at ?? i];
        return { x: s.x + 4, z: s.z + 21, face: 0.1 };
      }),
      people,
    });
    this.ride = new Flyer(this, ground, this.LAND, {
      model: disc(),
      tint: '#17131a',
      trim: '#ff5a86',
      size: 3.4,
      seat: V(0, 0.05, 0),
      spin: 3.5,
      high: 1.9,
      least: -4,
      pace: 14,
      rush: 34,
      beat: 0.3,
      glide: 0.6,
      back: 13,
      reach: 40,
      stop: 48,
    });
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#4a2240';
    c.fillRect(0, 0, size, size);
    for (let x = -RIM; x < RIM; x += 8)
      for (let z = -RIM; z < RIM; z += 8) {
        c.fillStyle = '#d88a80';
        c.globalAlpha = Math.max(0, Math.min(0.85, (this.height(x, z) - 0.4) / 5));
        c.fillRect(at(x), at(z), at(9) - at(0), at(9) - at(0));
      }
    c.globalAlpha = 1;
    for (const s of STAGES)
      for (const [r, tone] of [
        [s.r, '#17131a'],
        [s.r * 0.3, '#ff6a96'],
      ] as const) {
        c.fillStyle = tone;
        c.beginPath();
        c.arc(at(s.x), at(s.z), at(r) - at(0), 0, 7);
        c.fill();
      }
  }
}
