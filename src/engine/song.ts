// Wimbo, the world of music. Sand on a ringing plate gathers along the lines that stay still, and the hills here have done
// the same. Four instruments and places stand on it, each at the middle of a record, and visitors ride a spinning one.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import { Flyer } from './flyer';
import type { Ground } from './ground';
import type { Life } from './life';
import { C, V } from './models';
import {
  carried,
  drum,
  footlights,
  guitar,
  harp,
  horn,
  hotel,
  KEYS,
  lamp,
  palm,
  piano,
  pit,
  type Prop,
  scroll,
  sprout,
  stand,
  tuba,
  turntable,
} from './props';
import { curve, type Layout, Realm, type XZ } from './realm';

const RIM = 310;
/** Piano, guitar, jazz, and the hotel. Each is turned a little toward the Sun. */
const STAGES = [
  { x: -150, z: -62, r: 34, top: 44, turn: 0 },
  { x: -52, z: -132, r: 30, top: 62, turn: -0.45 },
  { x: 62, z: -124, r: 32, top: 44, turn: -0.4 },
  { x: 156, z: -46, r: 34, top: 28, turn: -0.5 },
];
/** A point on a stage, measured to its right and toward its front. */
const on = (k: number, right: number, front: number): XZ => {
  const { x, z, turn } = STAGES[k],
    c = Math.cos(turn),
    s = Math.sin(turn);
  return { x: x + c * right + s * front, z: z - s * right + c * front };
};
/** The keys start low at the left of the piano's stage, pass in front, and climb round the back. */
const SPUN = -1.55;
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
      ...STAGES.map((s) => ({ eye: v3(s.x + 16, 12, s.z + 32 + s.top * 0.7), aim: v3(s.x, s.top * 0.46, s.z) })),
    ],
  };
}

const f1 = (n: number) => n.toFixed(1),
  at2 = (p: XZ) => `vec2(${f1(p.x)}, ${f1(p.z)})`;
export const SONG = /* glsl */ `
#if BIOME == 6
/** The pattern sand makes on a ringing plate. Along the lines where this is zero, the plate stays still. */
float chladni(vec2 q){ return cos(q.x * 2.) * cos(q.y * 3.) - cos(q.x * 3.) * cos(q.y * 2.) + .5 * sin(q.x * 1.3) * sin(q.y * 2.4); }
float ringing(vec2 p){ return chladni(p * .0165 + (vnoise(vec3(p * .010, 2.)) - .5) * 1.1); }
float stage(vec2 p){ float d = 1e3; ${STAGES.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(s.r)});`).join(' ')} return d; }
float town(vec2 p){ float d = 1e3; ${TOWNS.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(s.r)});`).join(' ')} return d; }
float road(vec2 p){ if (p.x < 30. || p.x > 190. || p.y < -56. || p.y > 74.) return 1e3; vec2 a, b; float d = 1e3; ${ROAD.slice(
  1,
)
  .map(
    (q, i) =>
      `a = ${at2(ROAD[i])}; b = ${at2(q)} - a; d = min(d, length(p - a - b * clamp(dot(p - a, b) / dot(b, b), 0., 1.)));`,
  )
  .join(' ')} return d; }
/** Far away the rock stands in round stacks, like piles of records. */
float stacks(vec2 p){
  vec2 g = floor(p / 250.); float h = 0., rough = (vnoise(vec3(p * .030, 4.)) - .5) * 22. + (vnoise(vec3(p * .11, 6.)) - .5) * 6.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++){
    vec2 c = g + vec2(x, y); vec3 k = hash33(vec3(c, 9.)); vec2 o = (c + .25 + .5 * k.xy) * 250.; if (length(o) < 500.) continue;
    float r = 42. + 56. * k.z, tall = 46. + 120. * fract(k.x * 7.3), u = clamp((r * 1.55 - distance(p, o) - rough) / r, 0., 1.) * 6.; h = max(h, tall * (floor(u) + smoothstep(.50, .95, fract(u))) / 6.);
  }
  return h;
}
float plate(vec2 p){
  float m = ringing(p), far = length(p), crest = exp(-3.1 * (sqrt(m * m + .012) - .11)), h = 9.8 * crest * (.72 + .5 * vnoise(vec3(p * .021, 8.))) + 1.6 * (1. - exp(-m * m * 1.2)) - 3.2;
  h += (vnoise(vec3(p * .07, 3.)) - .5) * 1.2 * crest; h *= min(smoothstep(0., 26., min(stage(p), town(p))), .10 + .90 * smoothstep(5., 26., road(p)));
  if (far > 330.) h = max(h * (1. + smoothstep(330., 600., far) * 1.4), stacks(p) * smoothstep(400., 500., far)); return h;
}
/** A beat that runs outward from every stage. */
float beat(vec2 p){ float s = 0.; ${STAGES.map((s, i) => `{ float d = distance(p, ${at2(s)}), w = fract(d / 46. - uTime * .30 + ${f1(i * 0.25)}); s += pow(1. - w, 9.) * smoothstep(0., .03, w) * exp(-max(d - ${f1(s.r)}, 0.) / 60.); }`).join(' ')} return s; }
#endif
`;
/** What is drawn on it, for looks/wimbo.ts. */
export const SONG_FLOOR = /* glsl */ `
/** A stage: a record as wide as a square, its grooves turning the light, with sand blown over the edge. */
vec3 record(vec3 c, vec2 p, float on, vec3 n0, vec3 rd, float sun, float dist, vec4 mid, vec4 fine){
  vec2 q; float r = 1e3; ${STAGES.map((s) => `{ vec2 v = p - ${at2(s)}; if (length(v) < r){ r = length(v); q = v; } }`).join(' ')}
  vec2 out2 = q / max(r, .01); float x = r * 2.6, w = fwidth(x), groove = sin(x * 6.283) * smoothstep(.45, .15, w), band = smoothstep(.10, .03, abs(fract(r / 5.2) - .5)); vec3 t = vec3(-out2.y, 0., out2.x), h2 = normalize(uSunDir - rd);
  float line = sqrt(max(1. - square(dot(t, normalize(rd))), 0.)), turn = sqrt(max(1. - square(dot(t, h2)), 0.)), edge = pow(max(turn, 0.), 160.) * smoothstep(-.1, .3, dot(n0, h2)); // grooves shine across, not along
  vec3 n = normalize(vec3(-out2.x * groove * .20, 1., -out2.y * groove * .20) + vec3(fine.b - .5, 0., fine.a - .5) * .06), m = reflect(rd, n); float graze = pow(clamp(1. + dot(n, rd), 0., 1.), 4.);
  vec3 vinyl = vec3(.0145, .0105, .0145) * (.8 + .4 * groove) * (SUNC * max(dot(n, uSunDir), 0.) * sun + ambient(n)) + around(vec3(m.x, abs(m.y), m.z), .1) * (.030 + .36 * graze) * (1. - .5 * band) + SUNC * edge * (.10 + .06 * groove) * sun * (1. - .7 * band);
  float dust = clamp(smoothstep(.68, .92, mid.r + (fine.r - .5) * .4 + smoothstep(-5., 0., on) * .34) , 0., 1.) * .8 + smoothstep(.45, .8, fine.g) * .06; vec3 sand = DUST * (SUNC * max(dot(n0, uSunDir), 0.) * sun + ambient(n0) * .9);
  return mix(mix(vinyl, sand, clamp(dust, 0., 1.)), c, smoothstep(-.5, .5, on + (fine.r - .5) * .6));
}
`;

// Cotton dyed with indigo, kola and rose madder, and the pale of cloth the Sun has bleached.
const ROBES = ['#3d3550', '#6b3d50', '#96606a', '#c9aea0', '#4b4a68', '#83585a', '#b98f84'],
  TRIMS = ['#2c2438', '#d9c3ae', '#8a3f4a', '#a8743a', '#57405e'];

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
    const put = (k: number, right: number, front: number, r: number) => {
      const p = on(k, right, front);
      this.solids.put(p.x, p.z, r, 5);
    };
    put(0, 0, 0, 3);
    for (let i = 0; i < KEYS.count; i += 2) {
      const a = KEYS.from + ((i + 0.5) / KEYS.count) * KEYS.span;
      put(0, Math.sin(a + SPUN) * 14, Math.cos(a + SPUN) * 14, 4.8);
    }
    for (const x of [-8, 0, 8]) put(1, x, 0, 5);
    put(2, 3, 1, 5);
    put(2, -4.5, 1, 3);
    for (let x = -24; x <= 24; x += 6) put(3, x, 0, 6.6);
    for (const v of TOWNS) {
      const from = R() * 6.283;
      this.solids.put(v.x, v.z, 1.4);
      for (let i = 0; i < 6; i++) {
        const a = from + (i / 6) * 6.283;
        this.homes.push({ x: v.x + Math.sin(a) * v.r * 0.7, z: v.z + Math.cos(a) * v.r * 0.7, yard: v });
      }
    }
    for (const h of this.homes) this.solids.put(h.x, h.z, 4);
  }
  /** Which note a piece of ground plays, counted from the bottom of a scale. */
  note(x: number, z: number) {
    const y = this.height(x, z);
    return Math.floor((y + 4) / 1.1);
  }

  furnish(life: Life) {
    const { ground, LAND, R } = this,
      put = (shape: THREE.BufferGeometry, props: Prop[], defines = {}) => stand(ground, LAND, shape, props, defines),
      stage = (k: number, more: Partial<Prop> = {}): Prop => ({ ...STAGES[k], y: 0, flat: true, size: 1, ...more });
    put(piano(), [stage(0, { turn: SPUN })]);
    put(guitar(), [stage(1, { y: -1.4, size: 1.2, lean: 0.07 })], { SIZE: '1.2' });
    put(horn(), [stage(2)]);
    put(hotel(), [stage(3, { tint: C('#c4a294'), trim: C('#7c4238') })]);
    STAGES.forEach((s, k) => put(footlights(s.r + 0.3), [stage(k)]));

    // Small horns come up wild in the sand, most of them near the great one.
    const wild: Prop[] = [];
    for (let i = 0; i < life.n(26); i++) {
      const a = R() * 6.283,
        r = i % 3 ? 38 + R() * 30 : 60 + Math.sqrt(R()) * 220,
        c = i % 3 ? STAGES[2] : { x: 0, z: 0 },
        x = c.x + Math.sin(a) * r,
        z = c.z + Math.cos(a) * r;
      if (!this.free(x, z, 5)) continue;
      for (let j = 0; j < 3 + R() * 4; j++)
        wild.push({
          x: x + (R() - 0.5) * 5,
          z: z + (R() - 0.5) * 5,
          y: -0.1,
          size: 0.07 + R() * R() * 0.24,
          turn: -0.6 + (R() - 0.5) * 1.6,
          lean: (R() - 0.5) * 0.3,
        });
    }
    put(sprout(), wild);

    // Three far larger ones lie half buried beyond the edge of the world.
    put(harp(), [{ x: -400, z: -520, y: -14, flat: true, size: 1.5, turn: 0.35, lean: 0.12 }], { OLD: '1.6' });
    put(scroll(), [{ x: 285, z: -590, y: -10, flat: true, size: 1.35, turn: -0.5, lean: 0.1 }]);
    put(tuba(), [{ x: -5, z: 455, y: -6, flat: true, size: 1.25, turn: 2.9 }], { OLD: '1.6' });

    const palms: Prop[] = [],
      green = () => C(life.pick(['#5f7440', '#77764a', '#53663f']));
    for (const s of [1, -1])
      for (let i = 0; i < 4; i++)
        palms.push({ ...on(3, s * 8.2, 15 + i * 6), size: 9 + R() * 3, turn: R() * 6, tint: green() });
    for (let i = 0; i < life.n(34); i++) {
      const a = R() * 6.283,
        r = 60 + Math.sqrt(R()) * 230,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (!this.free(x, z, 4)) continue;
      for (let j = 0; j < 1 + R() * 3; j++)
        palms.push({
          x: x + (R() - 0.5) * 9,
          z: z + (R() - 0.5) * 9,
          size: 7 + R() * 8,
          turn: R() * 6,
          lean: (R() - 0.5) * 0.24,
          tint: green(),
        });
    }
    put(palm(ground.high), palms);

    put(
      drum(),
      this.homes.map((h) => ({
        x: h.x,
        z: h.z,
        y: -0.1,
        size: 3.4 + R() * 0.5,
        turn: Math.atan2(h.yard.x - h.x, h.yard.z - h.z),
        trim: C(life.pick(['#7d3f45', '#4b4a68', '#96606a', '#a8743a'])),
      })),
      { SIZE: '3.65' },
    );
    put(
      pit(),
      TOWNS.map((t) => ({ x: t.x, z: t.z, size: 1.15 })),
    );
    // Lamps along the road to the hotel, and strings of them over each town.
    const posts: Prop[] = [];
    for (let k = 0; k < 8; k++)
      for (const s of [1, -1]) {
        const a = ROAD[k],
          b = ROAD[k + 1],
          L = Math.hypot(b.x - a.x, b.z - a.z),
          dx = (-(b.z - a.z) / L) * s, // toward the road
          dz = ((b.x - a.x) / L) * s,
          x = a.x - dx * 5.4,
          z = a.z - dz * 5.4;
        posts.push({ x, z, size: 1, turn: Math.atan2(-dz, dx) });
        life.light(x + dx * 0.92, 4.24, z + dz * 0.92, 2.2, C('#ffb468'), 0);
      }
    put(lamp(), posts);
    for (const t of TOWNS) {
      life.fire(t.x, t.z, 0.3, 5);
      const roofs = this.homes.filter((h) => h.yard === t).map((h) => V(h.x, this.height(h.x, h.z) + 7.2, h.z));
      for (let i = 0; i < roofs.length; i++) {
        life.cord(roofs[i], roofs[(i + 1) % roofs.length], 1.6, 7, (p, k) =>
          life.light(p.x, p.y - 0.2, p.z, 1.1, C(['#ffb27a', '#ffd09a', '#ff9a8a'][k % 3])),
        );
      }
    }
    life.birds(16, -50, -130, 26, 74, 1.5, C('#2a1c2c'));
  }
  /** Is this far enough from every stage, home and road for something to grow? */
  private free(x: number, z: number, room: number) {
    return (
      [...STAGES, ...TOWNS].every((s) => Math.hypot(s.x - x, s.z - z) > s.r + room) &&
      ROAD.every((p) => Math.hypot(p.x - x, p.z - z) > 9 + room)
    );
  }

  settle(folk: Folk[]) {
    const { ground, LAND, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 90 : 40); i++) {
      const h = this.homes[i % this.homes.length],
        { yard } = h,
        door = Math.atan2(yard.x - h.x, yard.z - h.z),
        // Everyone has their own place round the fire, so that nobody stands inside anybody else.
        j = Math.floor(i / 24) * 6 + (i % 6),
        b = j * 2.4 + R() * 0.2,
        ring = 3.5 + (j % 3) * 1.5,
        listening = i % 3 === 0, // some spend their days at a stage
        s = STAGES[Math.floor(R() * 4)],
        a = (R() - 0.5) * 1.6,
        c = j * 2.4 + 1.1;
      const work = listening
        ? { x: s.x + Math.sin(a) * (s.r - 6), z: s.z + Math.cos(a) * (s.r - 6), see: s }
        : { x: yard.x + Math.sin(c) * (6 + ring * 0.4), z: yard.z + Math.cos(c) * (6 + ring * 0.4), see: yard };
      people.push({
        home: listening
          ? ({ x: work.x + (R() - 0.5) * 8, z: work.z + 3, see: s } as Resident['home'])
          : { x: h.x + Math.sin(door) * 6, z: h.z + Math.cos(door) * 6 },
        work,
        rest: listening
          ? { x: s.x + Math.sin(a) * (s.r - 3), z: s.z + Math.cos(a) * (s.r - 3), see: s }
          : { x: yard.x + Math.sin(b) * ring, z: yard.z + Math.cos(b) * ring, see: yard },
      });
    }
    this.crowd = new Crowd(ground, this, LAND, folk, {
      models: ['wimbo-griot', 'wimbo-drummer'],
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => {
        const k = f.at ?? i;
        return { ...on(k, 4, 21), face: STAGES[k].turn + 0.1 };
      }),
      people,
    });
    const ride = new Flyer(this, ground, LAND, {
      model: turntable(),
      tint: '#17131a',
      trim: '#8a3f4a',
      size: 3.4,
      seat: V(0, 0.05, 0),
      high: 1.9,
      least: -4,
      pace: 14,
      rush: 34,
      beat: 0.3,
      glide: 0.6,
      back: 13,
      reach: 50,
      stop: 56,
    });
    ride.craft.mesh.material = carried(ground, LAND, C('#17131a'), C('#8a3f4a'));
    ground.shadows?.cast(ride.craft.mesh);
    this.ride = ride;
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#34222f';
    c.fillRect(0, 0, size, size);
    for (let x = -RIM; x < RIM; x += 8)
      for (let z = -RIM; z < RIM; z += 8) {
        c.fillStyle = '#c08f82';
        c.globalAlpha = Math.max(0, Math.min(0.85, (this.height(x, z) - 0.4) / 5));
        c.fillRect(at(x), at(z), at(9) - at(0), at(9) - at(0));
      }
    c.globalAlpha = 1;
    for (const s of STAGES)
      for (const [r, tone] of [
        [s.r, '#17131a'],
        [s.r * 0.3, '#b8792a'],
      ] as const) {
        c.fillStyle = tone;
        c.beginPath();
        c.arc(at(s.x), at(s.z), at(r) - at(0), 0, 7);
        c.fill();
      }
  }
}
