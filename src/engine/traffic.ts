// Ships going about their business between the worlds. They fly under power, on curves from one world to the next, so gravity
// is left to the planets. Each kind is drawn in one go, and so are all the trails.
import * as THREE from 'three';
import type { Shaded, Triple, Uniforms } from '../types';
import { Hull, metal, type Paint } from './metal';

const { smoothstep, clamp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** A world, as a pilot sees it. */
export interface Port {
  key: string;
  radius: number;
  pos: THREE.Vector3;
  /** Which place on it faces this way. */
  nearest: (out: THREE.Vector3) => string;
}
export type Kind = 'cargo' | 'scout' | 'convoy';
export interface Craft {
  kind: Kind;
  /** Its place among the others of its kind. */
  i: number;
  pos: THREE.Vector3;
  /** The way it is heading. */
  dir: THREE.Vector3;
  /** Length in scene units. Nothing while it is on the ground. */
  size: number;
  full: number;
  from: number;
  to: number;
  /** How far along it is, from 0 to 1. Below 0 it is waiting to leave. */
  t: number;
  span: number;
  out: THREE.Vector3;
  in: THREE.Vector3;
}

const LANES = { cargo: { size: 1.5, speed: 3.6, wait: [2, 9] }, scout: { size: 0.5, speed: 8.5, wait: [1, 6] } };
/** The five ships of the convoy: to the right, up, back, and size. */
const FORMATION: [number, number, number, number][] = [
  [0, 0, 0, 3.4],
  [2.3, -0.2, 1.7, 1.1],
  [-2.3, -0.2, 1.7, 1.1],
  [3.9, 0.35, 3.5, 1.1],
  [-3.9, 0.35, 3.5, 1.1],
];
const SPOOKED = 17, // how close is too close for the convoy
  LEAP = 1.15; // seconds a jump takes

function cargoShape() {
  const h = new Hull(),
    frame: Paint = [0.3, 0.31, 0.34, 0],
    white: Paint = [0.74, 0.72, 0.68, 0],
    fire: Paint = [1, 0.62, 0.3, 5],
    lamp: Paint = [1, 0.85, 0.6, 3],
    boxes: Paint[] = [
      [0.62, 0.24, 0.13, 0],
      [0.72, 0.5, 0.2, 0],
      [0.17, 0.34, 0.42, 0],
      [0.52, 0.5, 0.45, 0],
      [0.22, 0.27, 0.24, 0],
    ];
  h.box([0, 0, 0.02], [0.05, 0.05, 0.86], frame);
  h.box([0, 0.02, -0.42], [0.13, 0.1, 0.15], white, 0.5).box([0, 0.055, -0.4], [0.09, 0.012, 0.05], lamp);
  for (let k = 0; k < 6; k++)
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const pick = (k * 7 + x * 3 + y * 5 + 11) % 6;
        if (pick < 5) h.box([x * 0.062, y * 0.052, -0.27 + k * 0.105], [0.105, 0.088, 0.096], boxes[pick]);
      }
  h.box([0, 0, 0.42], [0.2, 0.15, 0.13], frame, 0.8);
  for (const x of [-0.06, 0.06]) h.box([x, 0, 0.49], [0.07, 0.07, 0.02], fire);
  return h.build();
}
function scoutShape() {
  const h = new Hull(),
    white: Paint = [0.8, 0.78, 0.74, 0],
    dark: Paint = [0.12, 0.13, 0.16, 0],
    fire: Paint = [0.5, 0.8, 1, 5];
  h.tube(
    [
      [-0.5, 0.004, 0.004],
      [-0.1, 0.08, 0.06],
      [0.32, 0.09, 0.065],
      [0.42, 0.05, 0.04],
    ],
    6,
    (j, i) => (j === 0 && i < 3 && i > 0 ? dark : white),
  );
  h.cap([0.42, 0.05, 0.04], 6, fire);
  for (const s of [-1, 1]) {
    h.quad([s * 0.07, 0, 0], [s * 0.42, -0.05, 0.36], [s * 0.42, -0.05, 0.46], [s * 0.07, 0, 0.34], white);
    h.box([s * 0.42, -0.02, 0.4], [0.02, 0.1, 0.2], dark);
  }
  return h.build();
}
function convoyShape() {
  const h = new Hull(),
    pearl: Paint = [0.62, 0.64, 0.72, 0],
    dark: Paint = [0.1, 0.1, 0.15, 0],
    line: Paint = [0.7, 0.6, 1, 2.2],
    fire: Paint = [0.62, 0.5, 1, 6];
  h.tube(
    [
      [-0.5, 0.003, 0.003],
      [-0.28, 0.035, 0.022],
      [0.05, 0.062, 0.045],
      [0.3, 0.07, 0.05],
      [0.46, 0.045, 0.034],
    ],
    8,
    (j, i) => (i === 0 || i === 3 ? (j === 1 || j === 2 ? line : dark) : pearl),
  );
  h.cap([0.46, 0.045, 0.034], 8, fire);
  for (const s of [-1, 1]) {
    h.quad([s * 0.05, 0, -0.06], [s * 0.2, 0.012, 0.3], [s * 0.2, 0.012, 0.5], [s * 0.055, 0, 0.34], pearl);
    h.quad([s * 0.2, 0.012, 0.28], [s * 0.21, 0.09, 0.44], [s * 0.21, 0.09, 0.52], [s * 0.2, 0.012, 0.5], dark);
  }
  h.box([0, 0.066, 0.2], [0.03, 0.05, 0.16], pearl, 0.4);
  return h.build();
}

/** One flat ribbon behind each ship, turned to face the camera, and never too thin to be seen. */
const TRAIL = {
  vertexShader: /* glsl */ `
attribute vec3 iPos, iBack; attribute vec4 iCol; attribute float iWide; varying vec2 vQ; varying vec4 vC; uniform float uPix;
void main(){
  vQ = position.xy; vC = iCol; vec3 w = iPos + iBack * position.y; float d = length(cameraPosition - w), wide = max(iWide, uPix * d * 1.5);
  vC.a *= iWide > 0. ? sqrt(clamp(iWide / wide, 0., 1.)) : 0.;
  vec3 side = cross(iBack, cameraPosition - w); side /= max(length(side), 1e-5);
  gl_Position = projectionMatrix * viewMatrix * vec4(w + side * position.x * wide, 1.);
}`,
  fragmentShader: /* glsl */ `varying vec2 vQ; varying vec4 vC;
void main(){ float a = clamp(1. - abs(vQ.x), 0., 1.), k = clamp(1. - vQ.y, 0., 1.); gl_FragColor = vec4(vC.rgb * vC.a * a * a * k * k * k, 1.); }`,
};
const GLOW: Record<Kind, Triple> = { cargo: [1, 0.62, 0.3], scout: [0.45, 0.78, 1], convoy: [0.66, 0.5, 1] };

interface Around {
  shared: Uniforms;
  glow: (color: Triple, size: number, amount: number) => Shaded;
  /** Half as many ships, for slower devices. */
  lite: boolean;
  /** Heard when the convoy jumps away. */
  leap: () => void;
}

export class Traffic {
  /** Everything here, to be added to the scene. */
  group = new THREE.Group();
  crafts: Craft[] = [];
  /** The ship the camera is behind. */
  followed: Craft | null = null;
  /** Which way to look while following, eased so that turns are soft. */
  heading = V(0, 0, -1);
  /** Called when the ship being followed is gone: the world and place it landed at, or null if it jumped away. */
  onEnd: (port: Port | null, place: string) => void = () => {};
  private hulls: Record<Kind, THREE.InstancedMesh>;
  private trails: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private flash: Shaded;
  /** The convoy as a whole. `state` says what it is doing, and `t` for how long. */
  private fleet = { state: 'away' as 'away' | 'coming' | 'here' | 'going', t: 0, wait: 6, at: V(), dir: V(0, 0, -1) };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = V();
  private a = V();
  private b = V();
  private c = V();
  private leap: () => void;

  constructor(
    private ports: Port[],
    { shared, glow, lite, leap }: Around,
  ) {
    this.leap = leap;
    const count = { cargo: lite ? 6 : 13, scout: lite ? 5 : 12, convoy: FORMATION.length },
      make = (kind: Kind, shape: THREE.BufferGeometry) => {
        const mesh = new THREE.InstancedMesh(shape, metal(shared), count[kind]);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        this.group.add(mesh);
        for (let i = 0; i < count[kind]; i++) {
          const c: Craft = {
            kind,
            i,
            pos: V(),
            dir: V(0, 0, -1),
            size: 0,
            full: kind === 'convoy' ? FORMATION[i][3] : LANES[kind].size * between(0.85, 1.2),
            from: 0,
            to: 0,
            t: -1,
            span: 1,
            out: V(),
            in: V(),
          };
          if (kind !== 'convoy') {
            c.to = Math.floor(Math.random() * ports.length);
            this.dispatch(c);
            c.t = Math.random(); // already on its way when the visitor arrives
          }
          this.crafts.push(c);
        }
        return mesh;
      };
    this.hulls = {
      cargo: make('cargo', cargoShape()),
      scout: make('scout', scoutShape()),
      convoy: make('convoy', convoyShape()),
    };
    const n = this.crafts.length,
      g = new THREE.InstancedBufferGeometry(),
      live = (size: number) =>
        new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPos', live(3));
    g.setAttribute('iBack', live(3));
    g.setAttribute('iCol', live(4));
    g.setAttribute('iWide', live(1));
    g.instanceCount = n;
    this.trails = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...TRAIL,
        uniforms: { uPix: shared.uPix },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.trails.frustumCulled = false;
    this.trails.renderOrder = 6;
    this.group.add(this.trails);
    this.flash = glow([0.72, 0.62, 1], 26, 0);
    this.flash.visible = false;
  }

  /** Send a ship on from wherever it is to somewhere else. */
  private dispatch(c: Craft) {
    const { ports } = this;
    c.from = c.to;
    c.to = (c.from + 1 + Math.floor(Math.random() * (ports.length - 1))) % ports.length;
    const a = ports[c.from].pos,
      b = ports[c.to].pos,
      way = b.clone().sub(a).normalize(),
      loose = () => V(between(-1, 1), between(-0.5, 0.9), between(-1, 1)).multiplyScalar(0.75);
    c.out.copy(way).add(loose()).normalize();
    c.in.copy(way).negate().add(loose()).normalize();
    const { speed, wait } = LANES[c.kind as 'cargo' | 'scout'];
    c.span = (a.distanceTo(b) * 1.12 + 4) / (speed * between(0.85, 1.15));
    c.t = -between(wait[0], wait[1]) / c.span;
  }
  /** Where a ship is on its curve. Both ends move with their worlds. */
  private along(c: Craft, t: number, out: THREE.Vector3) {
    const A = this.ports[c.from],
      B = this.ports[c.to],
      reach = Math.min(20, A.pos.distanceTo(B.pos) * 0.36),
      u = 1 - t;
    this.a.copy(A.pos).addScaledVector(c.out, A.radius);
    this.b.copy(B.pos).addScaledVector(c.in, B.radius);
    out
      .set(0, 0, 0)
      .addScaledVector(this.a, u * u * u + 3 * u * u * t)
      .addScaledVector(c.out, 3 * u * u * t * (reach + A.radius))
      .addScaledVector(this.b, t * t * t + 3 * u * t * t)
      .addScaledVector(c.in, 3 * u * t * t * (reach + B.radius));
    // Over the Sun, not through it, and round any world that is in the way.
    const sun = Math.hypot(out.x, out.z);
    if (sun < 26) out.y += (1 - smoothstep(sun, 0, 26)) * 17;
    if (t > 0.05 && t < 0.95)
      for (const p of this.ports) {
        const d = out.distanceTo(p.pos),
          clear = p.radius * 1.25;
        if (d < clear)
          out
            .sub(p.pos)
            .multiplyScalar(clear / Math.max(d, 0.01))
            .add(p.pos);
      }
    return out;
  }

  /** `dt` is their own time, `real` the visitor's. `watcher` is whoever might scare the convoy off. */
  update(dt: number, real: number, watcher: THREE.Vector3 | null) {
    for (const c of this.crafts) {
      if (c.kind === 'convoy') continue;
      c.t += dt / c.span;
      if (c.t >= 1) {
        const port = this.ports[c.to];
        if (this.followed === c) {
          this.followed = null;
          this.onEnd(port, port.nearest(c.in));
        }
        this.dispatch(c);
      }
      if (c.t < 0) {
        c.size = 0;
        continue;
      }
      const ease = (t: number) => t + (t * t * (3 - 2 * t) - t) * 0.75,
        e = ease(c.t),
        on = Math.min(1, e + 0.004);
      this.along(c, e, c.pos);
      this.along(c, on, this.c).sub(c.pos);
      if (this.c.lengthSq() > 1e-9) c.dir.copy(this.c).normalize();
      c.size = c.full * smoothstep(e, 0, 0.05) * smoothstep(1 - e, 0, 0.04);
    }
    this.sail(dt, watcher);
    if (this.followed) this.heading.lerp(this.followed.dir, 1 - Math.exp(-real * 1.8)).normalize();
    this.draw();
  }
  private sail(dt: number, watcher: THREE.Vector3 | null) {
    const f = this.fleet;
    f.t += dt;
    if (f.state === 'away' && f.t > f.wait) {
      const a = Math.random() * Math.PI * 2,
        far = between(72, 98);
      f.at.set(Math.cos(a) * far, between(9, 17), Math.sin(a) * far);
      f.dir.set(-Math.sin(a), between(-0.04, 0.04), Math.cos(a)).normalize();
      this.turn('coming');
    } else if (f.state === 'coming' && f.t > LEAP) this.turn('here');
    else if (f.state === 'here' && (f.t > 55 || (f.t > 1 && watcher && watcher.distanceTo(f.at) < SPOOKED)))
      this.turn('going');
    else if (f.state === 'going' && f.t > LEAP) {
      if (this.followed?.kind === 'convoy') {
        this.followed = null;
        this.onEnd(null, '');
      }
      f.wait = between(14, 26);
      this.turn('away');
    }
    f.dir.applyAxisAngle(UP, -dt * 0.045); // a wide, slow bend round the Sun
    f.at.addScaledVector(f.dir, dt * 4);
    // A jump: drawn out along the way it is going, then gone.
    const k = f.state === 'going' ? clamp(f.t / LEAP, 0, 1) : f.state === 'coming' ? clamp(1 - f.t / LEAP, 0, 1) : 0,
      pull = k ** 4;
    const right = this.a.crossVectors(f.dir, UP).normalize();
    for (const c of this.crafts) {
      if (c.kind !== 'convoy') continue;
      const [x, y, back, size] = FORMATION[c.i];
      c.dir.copy(f.dir);
      c.pos
        .copy(f.at)
        .addScaledVector(right, x)
        .addScaledVector(f.dir, -back + pull * (f.state === 'going' ? 90 : -90));
      c.pos.y += y;
      c.size = f.state === 'away' || k === 1 ? 0 : size;
      c.t = pull; // how far it is drawn out
    }
    const flare = f.state === 'away' || !k ? 0 : Math.exp(-square((k - 0.82) * 9)) * 2.6;
    this.flash.visible = this.group.visible && flare > 0.01;
    this.flash.position.copy(f.at);
    this.flash.material.uniforms.uAmt.value = flare;
  }
  private turn(to: Traffic['fleet']['state']) {
    this.fleet.state = to;
    this.fleet.t = 0;
    if (to === 'going' && this.group.visible) this.leap();
  }
  private draw() {
    const g = this.trails.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>;
    this.crafts.forEach((c, n) => {
      const jump = c.kind === 'convoy' ? c.t : 0;
      this.q.setFromUnitVectors(NOSE, this.a.set(0, c.dir.y, -Math.hypot(c.dir.x, c.dir.z)).normalize());
      this.q.premultiply(this.turnQ.setFromAxisAngle(UP, Math.atan2(-c.dir.x, -c.dir.z)));
      this.s.set(c.size * (1 - jump * 0.6), c.size * (1 - jump * 0.6), c.size * (1 + jump * 26));
      this.hulls[c.kind].setMatrixAt(c.i, this.m.compose(c.pos, this.q, this.s));
      const long = c.size * (c.kind === 'scout' ? 9 : c.kind === 'cargo' ? 3.4 : 3 + jump * 40),
        [r, green, blue] = GLOW[c.kind],
        // Coming down through the air, it burns.
        air = c.kind === 'convoy' ? 0 : smoothstep(c.t, 0.93, 0.985),
        tail = c.size * 0.46;
      g.iPos.setXYZ(n, c.pos.x - c.dir.x * tail, c.pos.y - c.dir.y * tail, c.pos.z - c.dir.z * tail);
      g.iBack.setXYZ(n, -c.dir.x * long, -c.dir.y * long, -c.dir.z * long);
      g.iCol.setXYZW(n, r + air * 0.6, green, blue * (1 - air * 0.6), 1.5 + jump * 8 + air * 3);
      g.iWide.setX(n, c.size * (c.kind === 'cargo' ? 0.085 : 0.07));
    });
    for (const k of ['iPos', 'iBack', 'iCol', 'iWide']) g[k].needsUpdate = true;
    for (const k of KINDS) this.hulls[k].instanceMatrix.needsUpdate = true;
  }
  private turnQ = new THREE.Quaternion();

  /** Show or hide all of it. */
  set shown(on: boolean) {
    this.group.visible = on;
    if (!on) this.flash.visible = false;
  }
  get shown() {
    return this.group.visible;
  }
  follow(c: Craft) {
    this.followed = c;
    this.heading.copy(c.dir);
  }
  /** Can it be followed now? Not while it is on the ground, landing, or in the middle of a jump. */
  aloft(c: Craft) {
    return c.size > 0 && (c.kind === 'convoy' ? this.fleet.state === 'here' : c.t > 0.04 && c.t < 0.93);
  }
  /** Where it has come from and where it is going. The convoy never says. */
  ends(c: Craft): [Port, Port] | null {
    return c.kind === 'convoy' ? null : [this.ports[c.from], this.ports[c.to]];
  }
  /** Bring the convoy in now, at a given place. Used by tests, and for taking pictures. */
  summon(at: THREE.Vector3, dir: THREE.Vector3) {
    this.fleet.at.copy(at);
    this.fleet.dir.copy(dir).normalize();
    this.turn('here');
  }
}
const KINDS: Kind[] = ['cargo', 'scout', 'convoy'],
  UP = V(0, 1, 0),
  NOSE = V(0, 0, -1);
const square = (x: number) => x * x;
