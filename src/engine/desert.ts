// Afrek, the world of achievements: one desert that visitors cross on the back of a sand worm. Three stories are written
// into the ground: a click running between towers, two paths that become one, and a crack nobody else had noticed.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import type { Ground } from './ground';
import type { Being, Life } from './life';
import { beast, C, cairn, person, tent } from './models';
import { curve, type Layout, Realm, type XZ } from './realm';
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
  [0, 15, -52, 15],
  [0, 38, -96, 21],
  [0, 17, -158, 33],
  [1, 0.5, -68, 21],
  [1, 27.5, -98, 18],
  [2, 0.5, -68, 21],
  [2, 27.5, -98, 18],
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
#if BIOME == 3
float calm(vec2 p){ return max(smoothstep(200., 110., distance(p, ${at2([-221, 107])})), smoothstep(200., 110., distance(p, ${at2([229, 117])}))); } // the dunes lie low around two of the stories
float dunes(vec2 p){
  float w1 = vnoise(vec3(p * .011, 1. + uSeed)) * 2.1 + vnoise(vec3(p * .031, 2. + uSeed)) * .38;
  float h = ridge(dot(p, vec2(.0118, .0062)) + w1) * 13. * (.30 + .95 * vnoise(vec3(p * .0085, 4. + uSeed)));
  float w2 = vnoise(vec3(p * .026, 7. + uSeed)) * 1.7; h += ridge(dot(p, vec2(.030, -.016)) + w2) * 2.5;
  h += vnoise(vec3(p * .006, 9. + uSeed)) * 7.;
  h *= 1. + .9 * smoothstep(${RIM - 60}., ${RIM + 160}., length(p)); // higher toward the far side
  return mix(h, h * .50 + 1., calm(p));
}
#endif
`;
/** What is drawn on it. */
export const DESERT_FLOOR = /* glsl */ `
#if BIOME == 3
uniform vec4 uBody[8];
vec2 track(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return vec2(length(p - a - d * t), t * length(d)); }
vec3 tracks(vec3 c, vec2 p, float dist){
  float d = 1e3, s = 0.; vec3 beam = vec3(.35, .85, 1.);
  if (distance(p, ${at2([18, -200])}) < 210.){
    float run = 0.; vec2 from = ${at2([FROM[0][0] - 14, FROM[0][1] + 6])};
    for (int i = 0; i < 3; i++){ vec2 q = track(p, from, uSpots[i].xy); if (q.x < d){ d = q.x; s = run + q.y; } run += length(uSpots[i].xy - from); from = uSpots[i].xy; } // one path through every station
  } else if (distance(p, ${at2([-221, 107])}) < 200.){
    vec2 m = (uSpots[3].xy + uSpots[4].xy) * .5 + vec2(0., 12.), o = ${at2(FROM[1])}, a = track(p, o + vec2(-46., 26.), m), b = track(p, o + vec2(64., 20.), m), e = track(p, m, m + vec2(6., -120.));
    d = a.x; s = a.y; if (b.x < d){ d = b.x; s = b.y; } if (e.x < d){ d = e.x; s = 78. + e.y; } // two paths become one
  } else if (distance(p, ${at2([229, 117])}) < 200.){
    vec2 q = p - ${at2(FROM[2])}; float z = q.y, x = 18. + (vnoise(vec3(z * .05, 1., 1.)) - .5) * 34. + (vnoise(vec3(z * .31, 2., 1.)) - .5) * 6., ends = smoothstep(-200., -170., z) * smoothstep(60., 30., z);
    d = abs(q.x - x) * .8 + (1. - ends) * 20.; s = -z; c *= 1. - .93 * smoothstep(1.6 + dist * .003, .4, d); beam = vec3(1., .32, .10); // the ground itself has split
  }
  if (d < 40.){ float w = .10 + dist * .0022, f = fract((s - uTime * 17.) / 31.), pulse = pow(max(f, 0.), 9.) + pow(max(f, 0.), 2.5) * .10; c += beam * (exp(-d * d / (w * w)) * (pulse * 13. + .10) + exp(-d * .55) * pulse * .55); }
  // The worm shades the sand beside it, and turns up darker sand as it goes.
  vec2 mid = p - uBody[3].xy; if (dot(mid, mid) < 3600.){ float shade = 0.; for (int i = 0; i < 7; i++){ vec4 a = uBody[i], b = uBody[i + 1]; vec2 m = p - (a.xy + b.xy) * .5; if (dot(m, m) > 150.) continue; vec2 q = track(p, a.xy, b.xy); shade = max(shade, smoothstep(a.w * 2.1, a.w * .7, q.x) * smoothstep(-a.w * 1.3, 0., a.z)); }
    c *= 1. - .62 * shade; }
  return c;
}
#endif
`;

const ROBES = ['#3f3a4a', '#6d3426', '#8a6a44', '#2f4a50', '#51303a'],
  TRIMS = ['#e0b060', '#d8cbb2', '#a63f2c'];

export class Desert extends Realm {
  readonly words = {
    found: 'landmarks',
    touch: 'Drag on the left to steer the worm, and on the right to look around. Push further to go faster.',
    keys: 'Steer the worm with W, A, S and D or the arrows, and hold Shift to go faster. Drag to look around. E gets you off and on.',
    on: 'Ride the worm',
    off: 'Get off and walk',
  };
  private wild: Worm[] = [];
  private tents: (XZ & { camp: number })[] = [];
  private clock = 0;

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, BASE);
    const { spots } = this.plot,
      R = this.R;
    ground.uniforms.uBody = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 9999, -99, 1)) };
    // Standing slabs, each with a strip of light. The two over the crack burn like embers.
    ground.add(
      new THREE.BoxGeometry(1, 1, 1),
      spots.map((s, i) => {
        const k = i < 3 ? i : (i - 3) % 2,
          w = 1.5 + k * 0.7,
          h = s.top + 30;
        this.solids.put(s.x, s.z, w * 0.75, 7);
        return {
          at: [s.x, s.top - h / 2, s.z],
          turn: 0.35 - k * 0.3,
          size: [w, h, w * 0.42],
          tone: k,
          tint: i > 4 ? new THREE.Color(1, 0.36, 0.12) : new THREE.Color(0.35, 0.85, 1),
        };
      }),
      3,
    );
    CAMPS.forEach((c, camp) => {
      this.bounds.put(c.x, c.z, 15, 8);
      this.solids.put(c.x, c.z, 1);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + 0.4 + camp,
          far = 10 + R() * 2;
        this.tents.push({ x: c.x + Math.cos(a) * far, z: c.z + Math.sin(a) * far, camp });
      }
    });
    for (const t of this.tents) this.solids.put(t.x, t.z, 3.2);
  }

  furnish(life: Life) {
    const R = this.R,
      { spots, trails } = this.plot,
      stones: Being[] = [],
      put = (x: number, z: number, h: number) =>
        stones.push({
          at: [x, z],
          y: -0.2,
          size: h,
          turn: R() * 6,
          tint: C(life.pick(['#5a4238', '#6d5142', '#4a3a36'])),
          trim: C('#8a6a54'),
        });
    // Piles of stones mark the way from one country to the next.
    for (const t of trails)
      for (let i = 4; i < t.length; i += 9) {
        const side = i % 2 ? 1 : -1,
          a = t[i],
          b = t[Math.min(t.length - 1, i + 1)],
          d = b.clone().sub(a).normalize();
        put(a.x - d.y * 6 * side + R() * 2, a.y + d.x * 6 * side + R() * 2, 2 + R() * 1.7);
      }
    for (const s of spots) {
      put(s.x + 3.4, s.z + 2.2, 3);
      put(s.x - 7.5, s.z - 3, 2.2);
    }
    // Caravans, one animal behind another, going round between the camps.
    const herd: Being[] = [],
      riders: Being[] = [],
      looks = () => life.dress(ROBES, TRIMS),
      ways: [number, number][] = [
        [0, 1],
        [2, 0],
        [0, 3],
        [3, 2],
      ];
    ways.forEach(([p, q], i) => {
      const from = CAMPS[p],
        to = CAMPS[q],
        L = Math.hypot(to.x - from.x, to.z - from.z),
        ux = (to.x - from.x) / L,
        uz = (to.z - from.z) / L,
        a: [number, number] = [from.x + ux * 19 - uz * 8, from.z + uz * 19 + ux * 8],
        b: [number, number] = [to.x - ux * 19 - uz * 8, to.z - uz * 19 + ux * 8],
        n = life.n(11);
      for (let k = 0; k < n; k++) {
        const phase = i * 0.31 + 0.25 - (k * 5.2) / (L - 38),
          ride = k % 3 === 0;
        if (k % 4 === 1)
          riders.push({ at: a, to: b, phase, speed: 1.7, size: 2.4, ...looks(), lamp: { o: [0.4, 1, 0.5], size: 2 } });
        else {
          herd.push({
            at: a,
            to: b,
            phase,
            speed: 1.7,
            size: 2.5,
            tint: C(life.pick(['#5a3a28', '#8a6040', '#c8a780', '#3a2a24'])),
            trim: C(life.pick(['#a63f2c', '#c98a3c', '#3f5a62'])),
            pack: !ride,
          });
          if (ride) riders.push({ at: a, to: b, phase, speed: 1.7, y: 1.15, y2: 1.15, size: 2.1, ...looks() });
        }
      }
    });
    const horse = { leg: 0.5, long: 0.44, neck: 0.42, lean: 0.75, mane: true };
    life.add(
      beast({ ...horse, pack: true }),
      herd.filter((h) => h.pack),
    );
    life.add(
      beast(horse),
      herd.filter((h) => !h.pack),
    );
    life.add(person('afrek'), riders);
    life.add(cairn(), stones);
    life.add(
      tent(),
      this.tents.map((t) => {
        const c = CAMPS[t.camp];
        return {
          at: [t.x, t.z],
          y: -0.35,
          size: 3.2 + R(),
          turn: Math.atan2(c.x - t.x, c.z - t.z),
          tint: C(life.pick(['#a5573a', '#b98a58', '#7c3f34'])),
        };
      }),
    );
    for (const c of CAMPS) life.light(c.x, 0.8, c.z, -5.5, C('#ff8a3a'), 0);
    life.birds(8, 0, -100, 60, 40, 2.0, C('#2a1c18'));
    life.birds(6, -200, 100, 50, 38, 2.0, C('#2a1c18'));
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      { spots } = this.plot,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 84 : 36); i++) {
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
      model: person('afrek'),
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
    this.wild = [0, 1].map(() => new Worm(this, ground, this.LAND, true));
  }

  override update(dt: number, eye: THREE.Vector3) {
    this.clock += dt;
    this.wild.forEach((w, i) => w.wander(dt, this.clock, i));
    super.update(dt, eye);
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
