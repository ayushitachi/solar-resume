// Afrek, the world of achievements: one desert that visitors cross on the back of a sand worm. Three stories are written
// into the ground: a click running between towers, two paths that become one, and a crack nobody else had noticed.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Caravans } from './caravans';
import { Crowd, type Resident } from './crowd';
import type { Ground } from './ground';
import type { Life } from './life';
import { Act, type Cloth, Figures, Rig } from './figure';
import { C } from './models';
import { curve, type Layout, Realm, smooth, type Trail, type XZ } from './realm';
import { Worm } from './worm';

const RIM = 430;
const BASE = 5; // height of the levelled ground around each landmark
/** Where each country's own ground is measured from. Its landmarks lie to the north of here. */
const FROM = [
  [-5, -98],
  [-235, 190],
  [215, 200],
];
const SPOTS: [country: number, x: number, z: number, top: number][] = [
  [0, 15, -52, 27],
  [0, 38, -96, 38],
  [0, 17, -158, 62],
  [1, 0.5, -68, 40],
  [1, 27.5, -98, 34],
  [2, 0.5, -68, 40],
  [2, 27.5, -98, 34],
];
/** The side each caravan comes home from. */
const LOST: XZ[] = [
  { x: 0.95, z: -0.3 },
  { x: -0.9, z: -0.44 },
  { x: 0.2, z: 0.98 },
  { x: 0.98, z: 0.2 },
];
/** Tents and a fire: one in the middle of the world, and one for each country. */
const CAMPS: XZ[] = [
  { x: 6, z: 26 },
  { x: 62, z: -128 },
  { x: -186, z: 158 },
  { x: 176, z: 162 },
];

export function dunes(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    spots = SPOTS.map(([c, x, z, top]) => ({ x: FROM[c][0] + x, z: FROM[c][1] + z, top })),
    [ox, oz] = FROM[0],
    gates = [v2(-6, -84), v2(-229, 212), v2(224, 222)],
    lines = [
      [gates[0], v2(6, -118), ...spots.slice(0, 3).map((s) => v2(s.x + 5, s.z + 4))],
      [gates[1], v2(-226, 160), v2(-221, 119), v2(-216, 30)],
      [gates[2], v2(232, 168), v2(232, 100), v2(230, 40)],
    ];
  return {
    spots,
    gates,
    hearts: [v2(18, -200), v2(-221, 107), v2(229, 117)],
    trails: [
      ...lines.map((l) => curve(l)),
      curve([gates[0], v2(-70, 0), v2(-150, 120), gates[1]]),
      curve([gates[1], v2(-110, 250), v2(100, 262), gates[2]]),
      curve([gates[2], v2(150, 90), v2(70, -20), gates[0]]),
    ],
    views: [
      { eye: v3(ox + 2, 23.5, oz + 9), aim: v3(ox + 18, 19.5, oz - 92) },
      ...spots.map((s, i) => ({
        eye: v3(s.x + (i % 2 ? 9 : -9), 24, s.z + 42),
        aim: v3(s.x, s.top * 0.64, s.z),
      })),
    ],
  };
}

const at2 = ([x, z]: number[]) => `vec2(${x.toFixed(1)}, ${z.toFixed(1)})`;
/** The shape of the desert. */
export const DESERT = /* glsl */ `
#define TOWER_WIDE .058
#if BIOME == 3
float calm(vec2 p){ return max(smoothstep(200., 110., distance(p, ${at2([-221, 107])})), smoothstep(200., 110., distance(p, ${at2([229, 117])}))); } // the dunes lie low around two of the stories
float dunes(vec2 p){
  float w1 = vnoise(vec3(p * .011, 1. + uSeed)) * 2.1 + vnoise(vec3(p * .031, 2. + uSeed)) * .38;
  float h = ridge(dot(p, vec2(.0118, .0062)) + w1) * 13. * (.30 + .95 * vnoise(vec3(p * .0085, 4. + uSeed)));
  float w2 = vnoise(vec3(p * .026, 7. + uSeed)) * 1.7; h += ridge(dot(p, vec2(.030, -.016)) + w2) * 2.5;
  h += vnoise(vec3(p * .006, 9. + uSeed)) * 7.;
  h *= 1. + .9 * smoothstep(${RIM - 60}., ${RIM + 160}., length(p)); // higher toward the far side
  h = mix(h, h * .50 + 1., calm(p));
  // Cliffs stand round the edge of the world, broken by gaps where the dunes run through.
  float r = length(p); if (r > ${RIM + 40}.){ float m = vnoise(vec3(p * .0042, 21.)) * .62 + vnoise(vec3(p * .0125, 23.)) * .26 + vnoise(vec3(p * .041, 25.)) * .12, k = smoothstep(.50, .57, m), tall = (46. + 95. * vnoise(vec3(p * .0021, 27.))) * smoothstep(${RIM + 40}., ${RIM + 190}., r); h += tall * (k * .62 + .38 * smoothstep(.60, .645, m) + .10 * smoothstep(.45, .51, m)); float bed = 17. + 5. * vnoise(vec3(p * .003, 31.)), u = h / bed; h = mix(h, bed * (floor(u) + smoothstep(.45, .95, fract(u))), .75 * smoothstep(20., 45., h)); }
  return h;
}
/** The shade of the towers, which reaches a long way with the Sun this low. */
float towers(vec3 w){
  float flat2 = length(uSunDir.xz), s = 1.; vec2 to = uSunDir.xz / flat2;
  for (int i = 0; i < COUNT; i++){ vec2 q = uSpots[i].xy - w.xz; float t = dot(q, to), wide = TOWER_WIDE * uSpots[i].w; if (t < 0.) continue; float off = abs(dot(q, vec2(-to.y, to.x))), soft = .12 + t * .012, y = w.y + t * uSunDir.y / flat2; s = min(s, max(smoothstep(wide - soft, wide + soft, off), smoothstep(-soft * 2., soft * 2., y - uSpots[i].w))); }
  return s;
}
#endif
`;
/** What is drawn on it. */
export const DESERT_FLOOR = /* glsl */ `
#if BIOME == 3
uniform vec4 uBody[8]; uniform float uLit[COUNT], uRun;
vec2 track(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return vec2(length(p - a - d * t), t * length(d)); }
vec3 tracks(vec3 c, vec2 p, float dist){
  float d = 1e3, s = 0., on = uLit[3]; vec3 beam = vec3(.35, .85, 1.);
  if (distance(p, ${at2([18, -200])}) < 210.){
    float run = 0.; vec2 from = ${at2([FROM[0][0] - 14, FROM[0][1] + 6])};
    for (int i = 0; i < 3; i++){ vec2 q = track(p, from, uSpots[i].xy); if (q.x < d){ d = q.x; s = run + q.y; } run += length(uSpots[i].xy - from); from = uSpots[i].xy; } on = smoothstep(uRun + 1., uRun - 1., s); // one path through every station, as far as the light has come
  } else if (distance(p, ${at2([-221, 107])}) < 200.){
    vec2 m = (uSpots[3].xy + uSpots[4].xy) * .5 + vec2(0., 12.), o = ${at2(FROM[1])}, a = track(p, o + vec2(-46., 26.), m), b = track(p, o + vec2(64., 20.), m), e = track(p, m, m + vec2(6., -120.));
    d = a.x; s = a.y; if (b.x < d){ d = b.x; s = b.y; } if (e.x < d){ d = e.x; s = 78. + e.y; } // two paths become one
  } else if (distance(p, ${at2([229, 117])}) < 200.){
    vec2 q = p - ${at2(FROM[2])}; float z = q.y, x = 18. + (vnoise(vec3(z * .05, 1., 1.)) - .5) * 34. + (vnoise(vec3(z * .31, 2., 1.)) - .5) * 6., ends = smoothstep(-200., -170., z) * smoothstep(60., 30., z);
    d = abs(q.x - x) * .8 + (1. - ends) * 20.; s = -z; c *= 1. - .93 * smoothstep(1.6 + dist * .003, .4, d); beam = vec3(1., .32, .10); // the ground itself has split
  }
  if (d < 30.){ // light that travels just under the sand, brightest where the grains thin out over it
    float w = .11 + dist * .0012, f = fract((s - uTime * 15.) / 46.), pulse = pow(max(f, 0.), 14.) + pow(max(f, 0.), 4.) * .09; float g = texture2D(uDetail, p * .9).g, h = texture2D(uDetail, p * .21).r, core = exp(-d * d / (w * w)) * smoothstep(.22, .72, g * .5 + h * .5 + .12);
    pulse *= on; core *= on; c += beam * (core * (pulse * 9. + .16) + exp(-d * 1.5) * pulse * .55 + exp(-d * .38) * pulse * .10); }
  vec2 mid = p - uBody[3].xy; if (dot(mid, mid) < 9000.){ float shade = 0.; for (int i = 0; i < 7; i++){ vec4 a = uBody[i], b = uBody[i + 1]; vec2 m = p - (a.xy + b.xy) * .5; if (dot(m, m) > 420.) continue; vec2 q = track(p, a.xy, b.xy); shade = max(shade, smoothstep(a.w * 1.7, a.w * .6, q.x) * smoothstep(-a.w * 1.2, 0., a.z)); }
    c *= 1. - .55 * shade; } // where the worm lies, less of the sky can be seen
  return c;
}
#endif
`;

// Undyed wool, indigo, madder and walnut: colours the desert itself can give.
const ROBES = ['#a8947a', '#7d6654', '#c2ae90', '#4d6072', '#94523e', '#75675a', '#d6c6aa'],
  TRIMS = ['#96604a', '#dccaa8', '#465a6e', '#b8925a', '#6e5644'];

/** Two tapering blades that stand close together, cut off at a slant, and the light between them. One unit tall. */
function blades() {
  const p: number[] = [],
    face = (...q: number[][]) => {
      for (let i = 1; i < q.length - 1; i++) p.push(...q[0], ...q[i], ...q[i + 1]);
    };
  const post = (x0: number, x1: number, z: number, top: number, slant: number, cut: number) => {
    const ring = (y: number, k: number, tilt: number) => {
      const a = (x0 + x1) / 2 < 0 ? x1 : x0, // the side toward the gap stays upright
        w = (x: number) => a + (x - a) * k,
        d = z * k,
        c = cut;
      return [
        [w(x0) + c, -d],
        [w(x1) - c, -d],
        [w(x1), -d + c],
        [w(x1), d - c],
        [w(x1) - c, d],
        [w(x0) + c, d],
        [w(x0), d - c],
        [w(x0), -d + c],
      ].map(([x, zz]) => [x, y + tilt * (Math.abs(x) - 0.05), zz]);
    };
    const levels = [ring(-0.5, 1, 0), ring(-0.1, 0.94, 0), ring(0.25, 0.84, 0), ring(top, 0.7, slant)];
    for (let l = 0; l < 3; l++)
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        face(levels[l][j], levels[l][i], levels[l + 1][i], levels[l + 1][j]);
      }
    face(...levels[3]);
  };
  post(0.055, 0.5, 0.29, 0.5, -0.07, 0.035);
  post(-0.44, -0.055, 0.25, 0.455, -0.07, 0.035);
  post(-0.018, 0.018, 0.13, 0.44, 0, 0.004);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** Everyone who crosses the desert in a line, one after another, from camp to camp and back. */
interface Traveller {
  troupe: Figures;
  i: number;
  /** How far behind the front of the line, in metres. */
  behind: number;
  way: Trail;
  long: number;
  size: number;
  /** Where they come home from, once they can find the way. */
  from: XZ;
  /** Someone on this animal's back. */
  rider?: number;
}

export class Desert extends Realm {
  readonly words = {
    found: 'landmarks',
    touch: 'Drag on the left to steer the worm, and on the right to look around. Push further to go faster.',
    keys: 'Steer the worm with W, A, S and D or the arrows, and hold Shift to go faster. Drag to look around. E gets you off and on.',
    on: 'Ride the worm',
    off: 'Get off and walk',
  };
  readonly tale: Caravans;
  private wild: Worm[] = [];
  private still: Figures[] = [];
  private lines: Traveller[] = [];
  private riders?: Figures;
  private tents: (XZ & { camp: number })[] = [];
  private clock = 0;
  /** Things that stand still, and where. They are placed again once the ground is known. */
  private standing: [Figures, number[][]][] = [];
  private moving: Figures[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, BASE);
    const { spots } = this.plot,
      R = this.R;
    ground.uniforms.uBody = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 9999, -99, 1)) };
    this.tale = new Caravans(ground, LAND, spots);
    // The two over the crack burn like embers.
    ground.add(
      blades(),
      spots.map((s, i) => {
        const h = s.top + 26,
          w = s.top * 0.116;
        this.solids.put(s.x, s.z, w * 0.62, 7);
        return {
          at: [s.x, s.top - h / 2, s.z],
          turn: 0.5 - (i % 3) * 0.4,
          size: [w, h, w],
          tone: i,
          tint: i > 4 ? new THREE.Color(1, 0.36, 0.12) : new THREE.Color(0.5, 0.82, 1),
        };
      }),
      3,
    );
    CAMPS.forEach((c, camp) => {
      this.bounds.put(c.x, c.z, 15, 8);
      this.solids.put(c.x, c.z, 1);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + 0.4 + camp,
          far = 11.5 + R() * 2;
        this.tents.push({ x: c.x + Math.cos(a) * far, z: c.z + Math.sin(a) * far, camp });
      }
    });
    for (const t of this.tents) this.solids.put(t.x, t.z, 3.6);
  }

  furnish(life: Life) {
    const R = this.R,
      { ground, LAND } = this,
      { spots, trails } = this.plot,
      stones: [x: number, z: number, h: number, turn: number, look: Cloth][] = [],
      put = (x: number, z: number, h: number) =>
        stones.push([x, z, h, R() * 6, { tint: C(life.pick(['#a38a70', '#b0957a', '#8d7a68'])), trim: C('#c2a888') }]);
    // Piles of stones mark the way from one country to the next.
    for (const t of trails)
      for (let i = 4; i < t.length; i += 17) {
        const side = i % 2 ? 1 : -1,
          a = t[i],
          b = t[Math.min(t.length - 1, i + 1)],
          d = b.clone().sub(a).normalize();
        put(a.x - d.y * 7 * side + R() * 2, a.y + d.x * 7 * side + R() * 2, 1.7 + R() * 1.5);
      }
    for (const s of spots) put(s.x + s.top * 0.1 + 2.6, s.z + 3.4, 2.5);
    const fixed = (model: string, near: number, list: typeof stones, defines = {}) => {
      const f = new Figures(
        ground,
        LAND,
        model,
        list.map((l) => l[4]),
        { rig: Rig.Still, near, defines },
      );
      list.forEach(([x, z, h, turn], i) => f.set(i, x, -0.03 * h, z, turn, 0, h, 0));
      this.still.push(f);
      this.standing.push([f, list.map(([x, z, h, turn]) => [x, z, h, turn])]);
      return f;
    };
    const piles = fixed('cairn', 34, stones, { WEAVE: '1.7', ROUGH: '1.5' });
    stones.forEach(([x, z, h, turn, { tint }], i) =>
      this.props.push({
        x,
        z,
        r: h * 0.3,
        h,
        tint,
        hide: (gone) => piles.set(i, x, this.height(x, z) - 0.04 * h, z, turn, 0, gone ? 0 : h, 0),
      }),
    );
    fixed(
      'tent',
      70,
      this.tents.map((t) => {
        const c = CAMPS[t.camp];
        return [
          t.x,
          t.z,
          3.5 + R() * 0.6,
          Math.atan2(c.x - t.x, c.z - t.z),
          {
            tint: C(life.pick(['#8a6d50', '#a88762', '#6f5a48', '#b89a72'])),
            trim: C(life.pick(['#8c3f2a', '#c3a878', '#2f3b48'])),
          },
        ];
      }),
      { HEARTH: 1, SLOPED: '.55', DUSTY: '.7', ROUGH: '1.3' },
    );
    fixed(
      'hearth',
      30,
      CAMPS.map((c, i) => [c.x, c.z, 1.7, i, { tint: C('#5a4c42'), trim: C('#7a6350') }]),
    );

    // Caravans: a line of animals and people going round between the camps.
    const looks = () => life.dress(ROBES, TRIMS) as Cloth,
      coats = () => ({ tint: C(life.pick(['#9a7650', '#b8966a', '#7a583a', '#c9ad84'])), trim: C(life.pick(TRIMS)) }),
      cast: Record<'camel' | 'pack' | 'drover' | 'rider', Cloth[]> = { camel: [], pack: [], drover: [], rider: [] },
      rounds: Trail[] = [],
      line: (Omit<Traveller, 'troupe'> & { of: 'camel' | 'pack' | 'drover' })[] = [];
    [
      [0, 1],
      [2, 0],
      [0, 3],
      [3, 2],
    ].forEach(([p, q], w) => {
      const a = CAMPS[p],
        b = CAMPS[q],
        L = Math.hypot(b.x - a.x, b.z - a.z),
        u = new THREE.Vector2((b.x - a.x) / L, (b.z - a.z) / L),
        at = (along: number, side: number) =>
          new THREE.Vector2(a.x + u.x * along - u.y * side, a.z + u.y * along + u.x * side),
        round = [
          at(27, 9),
          at(L * 0.3, 15),
          at(L * 0.6, 7),
          at(L - 27, 10),
          at(L - 22, 0),
          at(L - 27, -10),
          at(L * 0.6, -13),
          at(L * 0.3, -7),
          at(27, -9),
          at(22, 0),
        ],
        path = new THREE.SplineCurve([...round, round[0]]),
        long = path.getLength(),
        way = path.getSpacedPoints(Math.ceil(long / 2));
      rounds.push(way);
      let behind = w * 40;
      for (let k = 0, n = life.n(9); k < n; k++) {
        const of = k % 4 === 0 ? 'drover' : k % 4 === 2 ? 'camel' : 'pack';
        line.push({
          of,
          i: cast[of].push(of === 'drover' ? looks() : coats()) - 1,
          behind,
          way,
          long,
          from: LOST[w],
          size: of === 'drover' ? 2.35 + R() * 0.2 : 2.7 + R() * 0.35,
          rider: of === 'camel' ? cast.rider.push(looks()) - 1 : undefined,
        });
        behind += of === 'drover' ? 5 : 6.6;
      }
    });
    this.tale.build(rounds);
    const troupes = {
      camel: new Figures(ground, LAND, 'camel', cast.camel, { rig: Rig.Beast, near: 34, defines: { DUSTY: '.7' } }),
      pack: new Figures(ground, LAND, 'pack', cast.pack, { rig: Rig.Beast, near: 34, defines: { DUSTY: '.7' } }),
      drover: new Figures(ground, LAND, 'drover', cast.drover),
    };
    this.riders = new Figures(ground, LAND, 'nomad', cast.rider);
    this.lines = line.map(({ of, ...t }) => ({ ...t, troupe: troupes[of] }));
    this.moving = [...Object.values(troupes), this.riders];
    for (const c of CAMPS) life.light(c.x, 1.0, c.z, -4.6, C('#ff8a3a'), 0);
    life.birds(8, 0, -100, 60, 40, 2.0, C('#2a1c18'));
    life.birds(6, -200, 100, 50, 38, 2.0, C('#2a1c18'));
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      { spots } = this.plot,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 84 : 40); i++) {
      const t = this.tents[i % this.tents.length],
        c = CAMPS[t.camp],
        // The ones in the middle look after the piles of stones along the ways.
        near = t.camp ? spots.filter((_, k) => (k < 3 ? 1 : k < 5 ? 2 : 3) === t.camp) : [],
        way = this.plot.trails[3 + (i % 3)],
        s = near.length ? near[i % near.length] : { x: way[(i * 7) % 24].x, z: way[(i * 7) % 24].y },
        a = R() * 6.283,
        out = Math.atan2(c.x - t.x, c.z - t.z) + (R() - 0.5) * 0.8,
        rest = 3 + R() * 2;
      people.push({
        home: { x: t.x + Math.sin(out) * 4.4, z: t.z + Math.cos(out) * 4.4 },
        work: { x: s.x + Math.sin(a) * 5.5, z: s.z + Math.cos(a) * 5.5, see: s },
        rest: { x: c.x + Math.sin(a) * rest, z: c.z + Math.cos(a) * rest, see: c },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['nomad', 'drover'],
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => {
        const s = spots[f.at ?? 0],
          a = i % 2 ? 0.7 : -0.7;
        return { x: s.x + Math.sin(a) * 6, z: s.z + Math.cos(a) * 6, face: a };
      }),
      people,
    });
    this.ride = new Worm(this, ground, this.LAND);
    // Two more live out here, and now and then they leap.
    this.wild = [3.4, 2.6].map((big) => new Worm(this, ground, this.LAND, big));
  }

  override update(dt: number, eye: THREE.Vector3) {
    this.clock += dt;
    this.wild.forEach((w, i) => w.wander(dt, this.clock, i));
    super.update(dt, eye);
    this.tale.update(dt);
    this.travel();
    for (const f of this.still) f.send();
  }
  /** Move the caravans along, and out of the way of the worm. */
  private travel() {
    const { guest, room } = this.crowd,
      home = this.tale.filming ? 1 : this.tale.home,
      away = (1 - home) ** 1.5,
      seen = smooth(home, 0.02, 0.09);
    for (const t of this.lines) {
      const n = t.way.length - 1,
        at = ((((this.clock * 1.75 - t.behind) / t.long) % 1) + 1) % 1,
        k = Math.min(n - 0.001, at * n),
        i = Math.floor(k),
        a = t.way[i],
        b = t.way[i + 1],
        c = t.way[(i + 2) % n],
        f = k - i;
      let x = a.x + (b.x - a.x) * f,
        z = a.y + (b.y - a.y) * f;
      const pace = 9 * Math.sqrt(1 - home), // how fast they come in, against the pace of their rounds
        turn = Math.atan2(
          (b.x - a.x) * (1 - f) + (c.x - b.x) * f - t.from.x * pace,
          (b.y - a.y) * (1 - f) + (c.y - b.y) * f - t.from.z * pace,
        ),
        dx = x - guest.x,
        dz = z - guest.z,
        d = Math.hypot(dx, dz) || 1,
        push = room ? Math.max(0, room + 6 - d) ** 2 / (room + 6) : 0;
      x += (dx / d) * push;
      z += (dz / d) * push;
      // Until the light is back they are lost, and then they walk in from far out.
      const out = away * 170;
      x += t.from.x * out;
      z += t.from.z * out;
      const y = this.height(x, z);
      t.troupe.set(t.i, x, y, z, turn, Act.Idle, t.size * seen);
      if (t.rider !== undefined) {
        const step = t.troupe.step(t.i)[0] * Math.PI * 2;
        this.riders!.set(
          t.rider,
          x + Math.sin(turn) * -0.1,
          y + t.size * 1.17 - 2.25 * 0.5 + Math.cos(step * 2) * 0.03,
          z,
          turn,
          Act.Astride,
          2.25 * seen,
          0,
        );
      }
    }
    for (const f of this.moving) f.send();
  }
  override bake(renderer: THREE.WebGLRenderer) {
    return [
      ...super.bake(renderer),
      () => {
        for (const [f, list] of this.standing)
          list.forEach(([x, z, h, turn], i) => f.set(i, x, this.height(x, z) - 0.04 * h, z, turn, 0, h, 0));
      },
    ];
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#8a4a26';
    c.fillRect(0, 0, size, size);
    c.strokeStyle = 'rgb(60 26 14 / 0.4)';
    c.lineWidth = 2;
    for (let i = -2; i < 12; i++) {
      c.beginPath();
      for (let x = 0; x <= size; x += 6) c.lineTo(x, i * 15 + x * 0.5 + Math.sin(x * 0.07 + i * 1.7) * 6);
      c.stroke();
    }
    c.fillStyle = '#ffce8a';
    for (const p of CAMPS) {
      c.beginPath();
      c.moveTo(at(p.x) - 3, at(p.z) + 2.5);
      c.lineTo(at(p.x), at(p.z) - 3);
      c.lineTo(at(p.x) + 3, at(p.z) + 2.5);
      c.fill();
    }
  }
}
