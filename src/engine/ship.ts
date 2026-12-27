// A small ship that obeys the same law as the planets: thrust is the pilot's, everything else is gravity.
import * as THREE from 'three';
import type { Body, PathLine, Shaded, Triple } from '../types';
import type { Gravity } from './physics';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, smoothstep } = THREE.MathUtils;
export const RATE = 0.7; // how fast the planets run while you fly
const SUN_PULL = 520,
  WELL = 7; // a world pulls 7 units/s² at its surface, whatever its size, so a close pass bends your path
const CRUISE = 24,
  BOOST = 150,
  THRUST = 13,
  LIFT = 4.5; // how many times stronger the engines are with boost
// The black hole pulls by the Paczynski-Wiita formula, GM / (r - rs)². It is the usual stand-in for general relativity:
// it grows without limit toward the horizon, and has no stable orbit within 3 rs, just as the full theory says.
const HOLE_GM = 60000,
  ORBIT = 160, // where the autopilot parks
  BRAKE = 22; // the most the brakes can do against that pull

/** Nose along -z, one unit long before scaling. Vertex colour is the paint; alpha above 1 glows. */
type Paint = number[];
type Side = (x: number, y: number, z: number) => Triple;
function hull() {
  const pos: number[] = [],
    col: number[] = [];
  const tri = (a: Triple, b: Triple, c: Triple, k: Paint) => {
    for (const p of [a, b, c]) {
      pos.push(...p);
      col.push(...k);
    }
  };
  const quad = (a: Triple, b: Triple, c: Triple, d: Triple, k: Paint) => {
    tri(a, b, c, k);
    tri(a, c, d, k);
  };
  const both = (f: (side: Side, flip: boolean) => void) => {
    f((x, y, z) => [x, y, z], false);
    f((x, y, z) => [-x, y, z], true);
  };
  const white = [0.8, 0.77, 0.71, 0],
    dark = [0.1, 0.1, 0.12, 0],
    gold = [0.85, 0.52, 0.2, 0],
    glass = [0.03, 0.06, 0.09, 0.02],
    fire = [1, 0.62, 0.3, 3];
  // the body: rings of eight points, from the nose back
  const rings = [
    [-0.62, 0.004, 0.004, 0],
    [-0.42, 0.045, 0.03, 0],
    [-0.16, 0.085, 0.06, 0.008],
    [0.14, 0.105, 0.07, 0.01],
    [0.36, 0.08, 0.056, 0.006],
    [0.4, 0.055, 0.04, 0.006],
  ];
  const at = (r: number[], i: number): Triple => {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    return [Math.cos(a) * r[1], Math.sin(a) * r[2] + r[3], r[0]];
  };
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < 8; i++)
      quad(
        at(rings[j], i),
        at(rings[j], i + 1),
        at(rings[j + 1], i + 1),
        at(rings[j + 1], i),
        j === 4 ? dark : (i === 1 || i === 2) && j === 1 ? glass : j === 2 && (i === 0 || i === 3) ? gold : white,
      );
  for (let i = 0; i < 8; i++) tri(at(rings[5], i), at(rings[5], i + 1), [0, 0.006, 0.4], fire);
  both((m, flip) => {
    const wing = (a: Triple, b: Triple, c: Triple, d: Triple, k: Paint) =>
      flip ? quad(a, d, c, b, k) : quad(a, b, c, d, k);
    const A = m(0.08, 0.004, -0.1),
      B = m(0.5, -0.035, 0.24),
      C = m(0.5, -0.035, 0.34),
      D = m(0.08, 0.004, 0.32),
      lift = (p: Triple, y: number): Triple => [p[0], p[1] + y, p[2]];
    wing(lift(A, 0.012), lift(D, 0.012), lift(C, 0.003), lift(B, 0.003), white);
    wing(lift(A, -0.012), lift(B, -0.003), lift(C, -0.003), lift(D, -0.012), dark);
    wing(lift(A, 0.012), lift(B, 0.003), lift(B, -0.003), lift(A, -0.012), gold);
    wing(lift(D, -0.012), lift(C, -0.003), lift(C, 0.003), lift(D, 0.012), dark);
    wing(m(0.494, -0.035, 0.18), m(0.494, 0.075, 0.36), m(0.5, 0.075, 0.4), m(0.5, -0.035, 0.36), gold); // tip fins
    for (let i = 0; i < 6; i++) {
      // engine pods
      const p = (k: number, z: number, s: number) =>
        m(0.205 + Math.cos((k / 6) * 6.283) * s, -0.002 + Math.sin((k / 6) * 6.283) * s, z);
      wing(p(i, 0.02, 0.018), p(i, 0.4, 0.038), p(i + 1, 0.4, 0.038), p(i + 1, 0.02, 0.018), i % 3 ? white : dark);
      const mid = m(0.205, -0.002, 0.395);
      if (flip) tri(mid, p(i, 0.395, 0.034), p(i + 1, 0.395, 0.034), fire);
      else tri(p(i + 1, 0.395, 0.034), p(i, 0.395, 0.034), mid, fire);
    }
  });
  quad([0, 0.07, 0.1], [0, 0.07, 0.36], [0, 0.19, 0.42], [0, 0.19, 0.34], gold);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPaint', new THREE.Float32BufferAttribute(col, 4));
  return g;
}
const SHADE = {
  vertexShader:
    'attribute vec4 aPaint; varying vec4 vPaint; varying vec3 vP; void main(){ vPaint = aPaint; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `varying vec4 vPaint; varying vec3 vP; uniform float uFire, uSunPower;
void main(){
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(cameraPosition - vP), l = normalize(-vP); if (dot(n, v) < 0.) n = -n;
  float day = max(dot(n, l), 0.), rim = pow(1. - min(max(dot(n, v), 0.), 1.), 3.), spec = pow(max(dot(n, normalize(l + v)), 0.), 40.);
  vec3 c = vPaint.rgb * (day * vec3(1.5, 1.32, 1.1) * uSunPower + vec3(.10, .12, .17) + .05 * max(n.y, 0.)) + rim * vec3(.20, .27, .38) * .6 + spec * vec3(1., .9, .75) * .8;
  c = mix(c, vPaint.rgb * (1.1 + uFire * 4.), step(1., vPaint.a));
  gl_FragColor = vec4(c, 1.);
}`,
};

/** A planet the ship can feel, with its place in the scene. */
export type Pilotable = Body & { pos: THREE.Vector3 };
export type Spark = (
  r: Triple,
  v: Triple,
  color: Triple,
  size: number,
  span: number,
  beta: number,
  bright: number,
) => void;
interface Surroundings {
  scene: THREE.Scene;
  gravity: Gravity<Pilotable>;
  /** Where it is, its radius, and the axis it spins about. */
  hole: { at: THREE.Vector3; rs: number; axis: THREE.Vector3 };
  sunRadius: number;
  glow: (color: Triple, size: number, amount: number) => Shaded;
  spark: Spark;
  pathLine: (color: THREE.Color, points: number, t: Float32Array) => PathLine;
  power: THREE.IUniform<number>;
}
/** Something to steer by. */
interface Beacon {
  key: string;
  p?: Pilotable;
  at: THREE.Vector3;
  radius: number;
  v: THREE.Vector3;
}
/** What happened to the ship in one step. */
export interface Events {
  arrived?: string;
  crashed?: string;
  manual?: boolean;
  burned?: boolean;
  fell?: boolean;
  lost?: boolean;
  /** Just went past the point where even boost can't get away. */
  caught?: boolean;
  sling?: { key: string; gain: number };
}

export class Ship {
  private gravity: Gravity<Pilotable>;
  private hole: Surroundings['hole'];
  private sunRadius: number;
  private spark: Spark;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  pitch: number;
  bank: number;
  turn: THREE.Vector3;
  fire: number;
  private emit: number;
  input: { x: number; y: number; thrust: boolean; brake: boolean; boost: boolean };
  /** Where the autopilot is heading. */
  course: string | null;
  /** The world this ship is parked at while its pilot is on the ground. */
  docked: string | null;
  near!: Beacon & { gap: number };
  /** Places adrift that have no pull of their own but can be steered for and stopped at. */
  sites: (Body & { pos: THREE.Vector3; door?: THREE.Vector3 })[] = [];
  /** The place the ship is beside, how firmly it keeps pace with it, and how fast that is. */
  private berth = { key: '', k: 0, v: new THREE.Vector3() };
  private pass: { key: string; v: number; clean: boolean; close: number } | null;
  speed: number;
  mesh: Shaded;
  private plume: Shaded;
  private steps: number;
  private path: PathLine;
  private tick: number;
  private lag?: THREE.Vector3;
  /** How hard the black hole pulls here, in the units of thrust. */
  weight = 0;
  /** From 0, far from the hole, to 1 at its edge. It stretches the ship and shakes the view. */
  strain = 0;
  /** Looking back over the tail instead of ahead, and how far the view has turned that way. */
  lookBack = false;
  glance = 0;
  /** Parked in orbit around the hole, until someone takes the controls. */
  private orbiting = false;
  private caught = false;

  constructor({ scene, gravity, hole, sunRadius, glow, spark, pathLine, power }: Surroundings) {
    this.gravity = gravity;
    this.hole = hole;
    this.sunRadius = sunRadius;
    this.spark = spark;
    this.pos = V();
    this.vel = V();
    this.yaw = 0;
    this.pitch = 0;
    this.bank = 0;
    this.turn = V();
    this.fire = 0;
    this.emit = 0;
    this.input = { x: 0, y: 0, thrust: false, brake: false, boost: false };
    this.course = null;
    this.docked = null;
    this.pass = null;
    this.speed = 0;
    this.mesh = new THREE.Mesh(
      hull(),
      new THREE.ShaderMaterial({
        ...SHADE,
        side: THREE.DoubleSide,
        uniforms: { uFire: { value: 0 }, uSunPower: power },
      }),
    );
    this.mesh.scale.setScalar(0.42);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.plume = glow([1, 0.66, 0.34], 0.3, 0);
    this.plume.visible = false;
    this.steps = 200;
    this.path = pathLine(
      new THREE.Color(0.55, 1.05, 1.5),
      this.steps,
      new Float32Array(this.steps).map((_, i) => i / this.steps),
    );
    this.path.visible = false;
    this.path.material.uniforms.uAlpha.value = 0.55;
    this.tick = 0;
  }
  get nose() {
    return V(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
  }
  face(dir: THREE.Vector3) {
    const d = dir.clone().normalize();
    this.yaw = Math.atan2(-d.x, -d.z);
    this.pitch = Math.asin(clamp(d.y, -0.99, 0.99));
  }
  show(on: boolean) {
    this.mesh.visible = this.plume.visible = this.path.visible = on;
    if (on) this.settle();
  }
  /** Start near a world, on the side facing away from the Sun, looking back in. */
  launch(p: Pilotable, away = 3.4) {
    const out = p.pos.clone().normalize(),
      side = V(out.z, 0.35, -out.x).normalize();
    this.pos
      .copy(p.pos)
      .addScaledVector(out, p.radius * away * 0.75)
      .addScaledVector(side, p.radius * away * 0.65 + 0.8);
    this.vel.set(...p.v).multiplyScalar(RATE);
    this.course = null;
    this.docked = null;
    this.pass = null;
    this.face(
      p.pos
        .clone()
        .addScaledVector(side, p.radius * 1.7)
        .sub(this.pos),
    );
    this.settle();
    this.update(0);
  }
  settle() {
    this.bank = 0;
    this.turn.set(0, 0, 0);
    this.lag = this.nose;
  }

  /** What pulls on something here. Bodies may be moved ahead by dt for looking into the future. */
  pull(r: THREE.Vector3, ahead = 0, out = V()) {
    const d2 = r.lengthSq() + 0.5;
    out.copy(r).multiplyScalar((-SUN_PULL * this.gravity.sun) / (d2 * Math.sqrt(d2)));
    for (const p of this.gravity.planets) {
      const x = p.r[0] + p.v[0] * ahead - r.x,
        y = p.r[1] + p.v[1] * ahead - r.y,
        z = p.r[2] + p.v[2] * ahead - r.z,
        e2 = x * x + y * y + z * z,
        R2 = p.radius * p.radius,
        g = (WELL * R2) / (Math.max(e2, R2) * Math.sqrt(Math.max(e2, R2)));
      out.x += x * g;
      out.y += y * g;
      out.z += z * g;
    }
    const { at: h, rs, axis } = this.hole,
      x = h.x - r.x,
      y = h.y - r.y,
      z = h.z - r.z,
      d = Math.sqrt(x * x + y * y + z * z) || 1,
      g = this.holePull(d) / d,
      // A spinning hole drags space round with it, so close in the pull has a sideways part too.
      s = -g * 0.4 * (1 - smoothstep(d, rs * 3, rs * 9));
    out.x += x * g + (axis.y * z - axis.z * y) * s;
    out.y += y * g + (axis.z * x - axis.x * z) * s;
    out.z += z * g + (axis.x * y - axis.y * x) * s;
    return out;
  }
  /** Its pull at a distance. It fades a little faster than it should far away, so that it leaves the planets' side alone. */
  private holePull(d: number) {
    const e = Math.max(d - this.hole.rs, 6);
    return (HOLE_GM / (e * e)) * (1 - 0.8 * smoothstep(d, 420, 900));
  }
  /** Inside this distance the pull beats the engines. */
  reachOf(boost: boolean) {
    return this.hole.rs + Math.sqrt(HOLE_GM / (THRUST * (boost ? LIFT : 1)));
  }
  get thrust() {
    return { plain: THRUST, boost: THRUST * LIFT };
  }
  private bodies(): Beacon[] {
    return [
      ...this.gravity.planets.map((p) => ({
        key: p.key,
        p,
        at: p.pos,
        radius: p.radius,
        v: V(...p.v).multiplyScalar(RATE),
      })),
      { key: 'sun', at: V(), radius: this.sunRadius, v: V() },
      { key: 'hole', at: this.hole.at, radius: this.hole.rs * 2.6, v: V() },
    ];
  }
  /** Beside something adrift, the ship falls round the Sun together with it, so there it feels as if both stood still. */
  private moor() {
    const { berth } = this,
      was = berth.v.clone(),
      key = berth.key;
    berth.k = 0;
    for (const s of this.sites) {
      const k = 1 - smoothstep(this.pos.distanceTo(s.pos), s.radius * 1.7, s.radius * 3.6);
      if (k <= berth.k) continue;
      berth.k = k;
      berth.key = s.key;
      berth.v.set(...s.v).multiplyScalar(RATE);
    }
    if (berth.k && berth.key === key) this.vel.addScaledVector(berth.v.clone().sub(was), berth.k);
    if (!berth.k) berth.key = '';
  }
  /** Fly toward a world, slow down, and stop beside it. */
  private autopilot(all: Beacon[], dt: number): string | null {
    const b = all.find((q) => q.key === this.course) ?? this.adrift(this.course!),
      isHole = b.key === 'hole',
      door = this.sites.find((s) => s.key === b.key)?.door,
      goal = door ?? b.at,
      stop = isHole ? ORBIT : door ? 0.5 : b.radius * 2.7 + 0.5,
      to = goal.clone().sub(this.pos),
      d = to.length();
    // Nothing can hover beside the hole for free, so slide into an orbit around it instead.
    const { rs, axis } = this.hole,
      round = isHole
        ? V()
            .crossVectors(axis, to)
            .normalize()
            .multiplyScalar(-Math.sqrt(this.holePull(d) * d))
        : V();
    if (isHole) b.v.copy(round).multiplyScalar(1 - smoothstep(d, stop + rs, stop * 1.7));
    const dir = to.clone().normalize();
    if (b.key !== 'sun') {
      // go over the Sun, not through it
      const along = clamp(-this.pos.dot(dir), 0, d),
        miss = this.pos.clone().addScaledVector(dir, along);
      if (along > 0 && along < d && miss.length() < this.sunRadius * 2.6)
        dir
          .copy(b.at)
          .add(V(0, 30, 0))
          .sub(this.pos)
          .normalize();
    }
    if (door) {
      // Round the outside to the way in, if it is on the far side.
      const along = clamp(b.at.clone().sub(this.pos).dot(dir), 0, d),
        miss = this.pos.clone().addScaledVector(dir, along).sub(b.at);
      if (along > 0 && along < d && miss.length() < b.radius * 1.7) {
        if (miss.length() < 0.1) miss.set(0, 1, 0);
        dir
          .copy(b.at)
          .addScaledVector(miss.normalize(), b.radius * 2.4)
          .sub(this.pos)
          .normalize();
      }
    }
    const want = clamp((d - stop) * 0.75, 0, d > 220 ? BOOST : 30),
      n = this.nose,
      turn = 1 - Math.exp(-dt * 2.1);
    n.lerp(door && d < 5 ? b.at.clone().sub(this.pos).normalize() : dir, turn).normalize(); // stop facing the way in
    const before = this.yaw;
    this.face(n);
    let dy = this.yaw - before;
    if (dy > Math.PI) dy -= Math.PI * 2;
    if (dy < -Math.PI) dy += Math.PI * 2;
    this.turn.y += (dy / Math.max(dt, 1e-3) - this.turn.y) * (1 - Math.exp(-dt * 4));
    this.vel.lerp(
      dir
        .multiplyScalar(want * (door && d < 5 ? 1 : smoothstep(n.dot(door ? dir : to.normalize()), -0.2, 0.9)))
        .add(b.v),
      1 - Math.exp(-dt * 1.7),
    );
    this.fire += (clamp(want / 26, 0.15, 1.3) - this.fire) * (1 - Math.exp(-dt * 3));
    if (isHole && d < stop + 5 && this.vel.distanceTo(round) < 5) {
      this.vel.copy(round);
      this.course = null;
      this.orbiting = true;
      return b.key;
    }
    if (!isHole && d < stop + 0.35 && this.vel.distanceTo(b.v) < 1.2) {
      this.course = null;
      return b.key;
    }
    return null;
  }
  private adrift(key: string): Beacon {
    const s = this.sites.find((q) => q.key === key)!;
    return { key, at: s.pos, radius: s.radius, v: V(...s.v).multiplyScalar(RATE) };
  }
  /** Move on by dt. Returns what happened: { arrived, crashed, burned, fell, sling }. */
  update(dt: number): Events {
    const out: Events = {},
      i = this.input,
      all = this.bodies(),
      steering = Math.hypot(i.x, i.y) > 0.02 || i.thrust || i.brake;
    let near = all[0],
      gap = Infinity;
    for (const b of all) {
      const g = b.at.distanceTo(this.pos) - b.radius;
      if (g < gap) {
        gap = g;
        near = b;
      }
    }
    for (const s of this.sites) {
      const g = s.pos.distanceTo(this.pos) - s.radius;
      if (g < gap) {
        gap = g;
        near = this.adrift(s.key);
      }
    }
    this.near = { ...near, gap };
    const deep = this.pos.distanceTo(this.hole.at),
      noReturn = this.reachOf(true);
    this.weight = this.holePull(deep);
    this.strain = 1 - smoothstep(deep, this.hole.rs * 3, this.hole.rs * 10);
    if (steering || this.course) this.orbiting = false;
    if (deep > noReturn * 1.2) this.caught = false;
    else if (deep < noReturn && !this.caught) this.caught = out.caught = true;
    if (this.course && steering) {
      this.course = null;
      out.manual = true;
    }
    if (dt > 0) {
      const n = Math.max(1, Math.ceil(dt / 0.02)),
        h = dt / n;
      if (this.course) {
        const done = this.autopilot(all, dt);
        if (done) out.arrived = done;
        this.pos.addScaledVector(this.vel, dt);
      } else {
        const ease = 1 - Math.exp(-dt * 5);
        this.turn.x += (-i.y * 1.25 - this.turn.x) * ease;
        this.turn.y += (-i.x * 1.6 - this.turn.y) * ease;
        if (this.orbiting)
          this.face(this.nose.lerp(this.hole.at.clone().sub(this.pos).normalize(), 1 - Math.exp(-dt * 0.8)));
        this.yaw += this.turn.y * dt;
        this.pitch = clamp(this.pitch + this.turn.x * dt, -1.35, 1.35);
        this.moor();
        const nose = this.nose,
          { k: held, v: pace } = this.berth,
          a = V(),
          push = i.thrust || i.boost ? THRUST * (i.boost ? LIFT : 1) : 0,
          // The speed limit gives way to whatever the hole gives you on the way down.
          cap = Math.max(
            i.boost ? BOOST : CRUISE,
            1.3 * Math.sqrt((2 * HOLE_GM) / Math.max(deep - this.hole.rs, 6)) * smoothstep(this.weight, 0.5, 2),
          );
        for (let s = 0; s < n; s++) {
          this.pull(this.pos, 0, a);
          this.vel.addScaledVector(a, h * (1 - held)).addScaledVector(nose, push * h * (1 - held * 0.55));
          this.pos.addScaledVector(this.vel, h);
        }
        const v = this.vel.length();
        if (push) {
          const drift = this.vel.clone().addScaledVector(pace, -held),
            side = drift.addScaledVector(nose, -drift.dot(nose));
          this.vel.addScaledVector(side, -(1 - Math.exp((-dt * 1.1) / (1 + this.weight))));
        } // thrusters trim the drift, only while you push
        if (v > cap) this.vel.multiplyScalar(1 + (cap / v - 1) * (1 - Math.exp(-dt * (i.boost ? 2 : 0.5))));
        if (i.brake && deep > noReturn) {
          const slow = (held ? pace.clone() : near.p && gap < near.radius * 5 + 4 ? near.v.clone() : V()) // near a world, brake to its pace
            .sub(this.vel)
            .multiplyScalar(1 - Math.exp(-dt * 2.4));
          if (this.weight > 0.6) slow.clampLength(0, BRAKE * dt);
          this.vel.add(slow);
        }
        if (held) {
          // Come in gently, and hold still when nobody is pushing.
          const drift = this.vel.clone().sub(pace),
            fast = drift.length(),
            most = 5 + (1 - held) * 40,
            ease = push ? (fast > most ? (1 - most / fast) * (1 - Math.exp(-dt * 5)) : 0) : 1 - Math.exp(-dt * held);
          this.vel.addScaledVector(drift, -ease);
        }
        this.fire += ((push ? (i.boost ? 1.8 : 1) : 0.12) - this.fire) * (1 - Math.exp(-dt * 7));
      }
      // Slingshots: compare the speed coming in with the speed going out, if only gravity did the work.
      const well = near.p && gap < near.radius * 4 + 2;
      if (well) {
        const pass =
          this.pass?.key === near.key ? this.pass : { key: near.key, v: this.vel.length(), clean: true, close: gap };
        pass.close = Math.min(pass.close, gap);
        if (i.thrust || i.boost || i.brake || this.course) pass.clean = false;
        this.pass = pass;
      } else if (this.pass) {
        const gain = this.vel.length() - this.pass.v;
        if (this.pass.clean && this.pass.close < 6 && Math.abs(gain) > 0.4) out.sling = { key: this.pass.key, gain };
        this.pass = null;
      }
      for (const b of all) {
        const away = this.pos.clone().sub(b.at),
          d = away.length();
        if (b.key === 'hole') {
          if (d < this.hole.rs * 3.1) out.fell = true;
        } else if (b.key === 'sun') {
          if (d < b.radius * 1.12) out.burned = true;
        } else if (d < b.radius * 1.07 + 0.1) {
          away.normalize();
          this.pos.copy(b.at).addScaledVector(away, b.radius * 1.07 + 0.11);
          const rel = this.vel.clone().sub(b.v),
            into = rel.dot(away);
          if (into < 0) {
            this.vel.addScaledVector(away, -1.4 * into);
            if (into < -3) out.crashed = b.key;
          }
        }
      }
      if (this.pos.length() > 1500) out.lost = true;
    }
    this.speed = this.vel.clone().addScaledVector(this.berth.v, -this.berth.k).length(); // beside something adrift, as seen from there
    this.bank += (clamp(this.turn.y * 0.55, -0.9, 0.9) - this.bank) * (1 - Math.exp(-dt * 4));
    this.mesh.position.copy(this.pos);
    const pinch = this.strain * this.strain;
    this.mesh.scale.set(1 - pinch * 0.45, 1 - pinch * 0.45, 1 + pinch * 1.3).multiplyScalar(0.42); // drawn out thin by the tide
    this.mesh.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, this.bank, 'YXZ'));
    const back = this.nose.multiplyScalar(-1),
      u = this.plume.material.uniforms;
    this.plume.position.copy(this.pos).addScaledVector(back, 0.21);
    this.mesh.material.uniforms.uFire.value = this.fire;
    u.uAmt.value = 0.25 + this.fire * 1.1;
    u.uSize.value = 0.16 + this.fire * 0.22;
    this.emit += dt * this.fire * 46;
    while (this.emit > 1) {
      this.emit--;
      const r = () => (Math.random() - 0.5) * 0.5;
      this.spark(
        this.plume.position.toArray(),
        this.vel
          .clone()
          .addScaledVector(back, 5)
          .add(V(r(), r(), r()))
          .toArray(),
        [1, 0.66, 0.36],
        0.07,
        0.1 + Math.random() * 0.11,
        1,
        0.7,
      );
    }
    if (this.tick++ % 3 === 0 && this.path.visible) this.look();
    return out;
  }
  /** The path ahead if the pilot does nothing. */
  private look() {
    const a = this.path.geometry.attributes.position.array,
      r = this.pos.clone(),
      v = this.vel.clone(),
      g = V(),
      h = 0.05;
    let hit = false;
    for (let i = 0; i < this.steps; i++) {
      if (!hit) {
        this.pull(r, i * h * RATE, g);
        v.addScaledVector(g, h);
        r.addScaledVector(v, h);
        for (const p of this.gravity.planets)
          if (
            Math.hypot(
              r.x - p.r[0] - p.v[0] * i * h * RATE,
              r.y - p.r[1] - p.v[1] * i * h * RATE,
              r.z - p.r[2] - p.v[2] * i * h * RATE,
            ) < p.radius
          )
            hit = true;
        if (r.distanceTo(this.hole.at) < this.hole.rs * 3) hit = true;
      }
      a[i * 3] = r.x;
      a[i * 3 + 1] = r.y;
      a[i * 3 + 2] = r.z;
    }
    this.path.geometry.attributes.position.needsUpdate = true;
  }
  /** The pilot's view: behind, a little above, trailing the turns. */
  chase(dt: number, tall: boolean) {
    const n = this.nose;
    this.lag ||= n.clone();
    this.lag.lerp(n, dt ? 1 - Math.exp(-dt * 4.2) : 1).normalize();
    this.glance += ((this.lookBack ? 1 : 0) - this.glance) * (dt ? 1 - Math.exp(-dt * 5.5) : 1);
    const lag = this.lag.clone(),
      round = this.glance * Math.PI;
    if (this.glance > 0.002) for (const d of [n, lag]) d.applyAxisAngle(V(0, 1, 0), round).setY(d.y * Math.cos(round));
    const back = tall ? 1.7 : 1.15,
      pos = this.pos
        .clone()
        .addScaledVector(lag, -back)
        .add(V(0, 0.3, 0)),
      aim = this.pos
        .clone()
        .addScaledVector(n, 3)
        .add(V(0, tall ? -0.55 : 0.16, 0));
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, aim, V(0, 1, 0)));
    quat.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), this.bank * 0.22));
    return { pos, quat, fov: 50 + smoothstep(this.speed, 6, BOOST) * 34, sx: 0, sy: 0, centre: this.pos };
  }
}
