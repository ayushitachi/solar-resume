// People who go about their day: to work in the trees, to the fire to eat, and home again. A few hundred numbers are moved
// on the processor each frame, and the graphics card does the rest.
import * as THREE from 'three';
import type { Folk, View } from '../types';
import type { Ground } from './ground';
import type { Realm, XZ } from './realm';
import { BEING } from './life';
import { Act, type Cloth, Figures } from './figure';
import { ball, BODY, box, build, C, DARK, lathe, LIGHT, LIMB, type Piece, rod, SKIN, TRIM, V } from './models';

const ARM = 7; // swings from the shoulder
const DAY = 170; // seconds from one morning to the next
/** What someone is doing with their hands. */
export enum Pose {
  Idle,
  Work,
  Sit,
}

function limbs(hand: number): Piece[] {
  return [1, -1].flatMap((s): Piece[] => [
    [rod(V(s * 0.065, 0.36, 0), V(s * 0.07, 0.07, 0), 0.052, 0.04, 7), LIMB, s],
    [ball(0.05, 0.045, 0.085, s * 0.07, 0.045, 0.025, 7), LIMB, s],
    [rod(V(s * 0.125, 0.72, 0), V(s * 0.17, 0.47, 0.05), 0.043, 0.034, 7), ARM, -s],
    [ball(0.036, 0.042, 0.036, s * 0.172, 0.445, 0.058, 6), hand, -s],
  ]);
}
/** Someone who lives in the forest: a belted wool coat, a knitted hat with a bobble, and a scarf. */
export function villager() {
  return build(
    ...limbs(SKIN),
    [
      lathe([
        [0, 0.3],
        [0.15, 0.3],
        [0.125, 0.5],
        [0.135, 0.66],
        [0.11, 0.76],
        [0.045, 0.8],
        [0, 0.8],
      ]),
      BODY,
    ],
    [
      lathe([
        [0.131, 0.47],
        [0.139, 0.49],
        [0.131, 0.515],
      ]),
      TRIM,
    ],
    [
      lathe([
        [0.09, 0.75],
        [0.112, 0.79],
        [0.085, 0.825],
      ]),
      TRIM,
    ],
    [box(0.05, 0.17, 0.03, 0.05, 0.7, 0.115), TRIM],
    [ball(0.072, 0.082, 0.076, 0, 0.885, 0.01), SKIN],
    [ball(0.0105, 0.014, 0.008, 0.029, 0.89, 0.084, 6), DARK],
    [ball(0.0105, 0.014, 0.008, -0.029, 0.89, 0.084, 6), DARK],
    [ball(0.082, 0.07, 0.086, 0, 0.935, 0), TRIM],
    [ball(0.028, 0.028, 0.028, 0, 1.015, 0, 6), SKIN],
  );
}
/** The visitor: a suit, a round helmet and a pack with a light on it. */
export function explorer() {
  return build(
    ...limbs(TRIM),
    [
      lathe([
        [0, 0.32],
        [0.115, 0.32],
        [0.125, 0.45],
        [0.142, 0.62],
        [0.12, 0.75],
        [0, 0.79],
      ]),
      BODY,
    ],
    [
      lathe([
        [0.122, 0.42],
        [0.133, 0.44],
        [0.125, 0.47],
      ]),
      TRIM,
    ],
    [ball(0.112, 0.108, 0.112, 0, 0.885, 0, 14), BODY],
    [ball(0.088, 0.07, 0.05, 0, 0.89, 0.075, 12), DARK],
    [
      lathe([
        [0.08, 0.77],
        [0.1, 0.785],
        [0.08, 0.8],
      ]),
      TRIM,
    ],
    [box(0.2, 0.27, 0.1, 0, 0.61, -0.155), TRIM],
    [box(0.12, 0.045, 0.012, 0, 0.67, -0.208), LIGHT],
    [rod(V(0.075, 0.74, -0.16), V(0.085, 1.03, -0.17), 0.007), DARK],
    [ball(0.016, 0.016, 0.016, 0.085, 1.04, -0.17, 6), LIGHT],
  );
}

/** A model whose copies are moved one by one. */
export class Troupe {
  readonly mesh: THREE.Mesh;
  private where: THREE.InstancedBufferAttribute;
  private doing: THREE.InstancedBufferAttribute;

  constructor(
    ground: Ground,
    LAND: string,
    model: THREE.BufferGeometry,
    readonly size: number,
    looks: { tint: THREE.Color; trim: THREE.Color }[],
  ) {
    const g = new THREE.InstancedBufferGeometry(),
      n = looks.length;
    for (const k of ['position', 'normal', 'aR']) g.setAttribute(k, model.attributes[k]);
    this.where = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.doing = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', this.where)
      .setAttribute('aQ', this.doing)
      .setAttribute(
        'aC',
        new THREE.InstancedBufferAttribute(new Float32Array(looks.flatMap((l) => l.tint.toArray())), 3),
      )
      .setAttribute(
        'aT',
        new THREE.InstancedBufferAttribute(new Float32Array(looks.flatMap((l) => l.trim.toArray())), 3),
      );
    g.instanceCount = n;
    const { fragmentShader } = BEING(LAND);
    this.mesh = new THREE.Mesh(
      g,
      ground.material(
        {
          fragmentShader,
          vertexShader:
            LAND +
            /* glsl */ `
attribute vec4 aP, aQ; attribute vec2 aR; attribute vec3 aC, aT; varying vec3 vN, vW, vP, vTint, vTrim; varying float vRole, vId;
void main(){ // aP: place and turn. aQ: stride, how far it swings, pose, size.
  vec3 q = position, m = normal; float swing = sin(aQ.x) * aQ.y, work = step(.5, aQ.z) * step(aQ.z, 1.5), sit = step(1.5, aQ.z); vRole = aR.x; vP = position; vId = fract(aP.w * .37 + aQ.w);
  bool arm = aR.x > 6.5 || (aR.y != 0. && q.y > .40 && abs(q.x) > .12), leg = aR.x > 3.5 && aR.x < 4.5;
  if (leg){ q.z += max(HIP - q.y, 0.) * swing * aR.y * 1.15; q.y += max(-swing * aR.y, 0.) * (HIP - q.y) * .28; }
  if (arm){ float drop = max(.74 - q.y, 0.), lift = work * (.75 + .55 * sin(uTime * 3.2 + vId * 20.)); q.z += drop * (swing * aR.y * 1.1 + sin(lift) * 1.1); q.y += drop * (1. - cos(lift)) * 1.1; }
  if (sit > .5){ if (leg) q.z += (HIP - q.y) * .8; q.y -= .15; } q.y += abs(cos(aQ.x)) * .025 * aQ.y; q.x += sin(uTime * .9 + vId * 50.) * .012 * q.y * (1. - min(aQ.y, 1.)); q.z += q.y * .10 * aQ.y * aQ.y;
  if (vRole > 6.5) vRole = 0.; float c = cos(aP.w), s = sin(aP.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vN = normalize(R * m); vTint = aC; vTrim = aT; vW = aP.xyz + R * q * aQ.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
        },
        { side: THREE.DoubleSide },
        { ...ground.life.defs, HIP: size > 2.55 ? '.52' : '.36' },
      ),
    );
    this.mesh.frustumCulled = false;
    ground.scene.add(this.mesh);
  }
  set(
    i: number,
    x: number,
    y: number,
    z: number,
    turn: number,
    stride: number,
    gait: number,
    pose: number,
    size: number,
  ) {
    this.where.setXYZW(i, x, y, z, turn);
    this.doing.setXYZW(i, stride, gait, pose, size);
  }
  send() {
    this.where.needsUpdate = this.doing.needsUpdate = true;
  }
}

/** Soft dark spots that keep everyone's feet on the ground. */
export class Shades {
  private at: THREE.InstancedBufferAttribute;
  constructor(ground: Ground, n: number) {
    const g = new THREE.InstancedBufferGeometry(),
      base = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', this.at);
    g.instanceCount = n;
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `attribute vec4 aP; varying vec2 vQ; void main(){ vQ = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(aP.xyz + vec3(position.x, .12, position.z) * vec3(aP.w, 1., aP.w), 1.); }`,
        fragmentShader: `varying vec2 vQ; void main(){ gl_FragColor = vec4(0., 0., 0., .5 * smoothstep(1., .1, length(vQ))); }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 3;
    ground.scene.add(m);
  }
  set(i: number, x: number, y: number, z: number, size: number) {
    this.at.setXYZW(i, x, y, z, size);
  }
  send() {
    this.at.needsUpdate = true;
  }
}

/** Somewhere to be, and what to look at from there. */
type Post = XZ & { see: XZ };
/** Someone's home, where they work and where they rest. */
export interface Resident {
  home: XZ;
  work: Post;
  rest: Post;
  /** Stays at work, at this height above zero, as on a platform or a boat. */
  up?: number;
}
export interface Cast {
  /** What people look like: one shape for all, or sculpted figures shared out between them. */
  model?: THREE.BufferGeometry;
  models?: string[];
  /** Settings for the shader of those figures. */
  defines?: Record<string, string | number>;
  robes: string[];
  trims: string[];
  /** Where the ones who have something to say stand. up: at this height, not on the ground. */
  speakers: (XZ & { face: number; up?: number })[];
  people: Resident[];
  herd?: { model: THREE.BufferGeometry; hides: string[]; size: number; at: XZ[]; roam?: number };
}

interface Soul extends XZ {
  y: number;
  turn: number;
  /** Where they are heading, and what they will do there. */
  to: XZ & { face: number; pose: Pose };
  speed: number;
  size: number;
  stride: number;
  gait: number;
  /** How far ahead of everyone else their day runs, from 0 to 1. */
  early: number;
  part: number;
  home: XZ;
  life?: Resident;
  up?: number;
  /** Which speaker this is. */
  voice?: number;
  stuck: number;
  /** Which sculpted model they use, and which copy of it. */
  cast?: [model: number, copy: number];
  /** Speed right now, where people gather it and lose it gradually. */
  now?: number;
}

export class Crowd {
  readonly people: { head: THREE.Vector3; spot: number; view: View }[] = [];
  /** Where the visitor is, so that people can turn to greet them, and how much room they take up. */
  readonly guest = new THREE.Vector3(0, -999, 0);
  room = 0;
  private souls: Soul[] = [];
  private herd: Soul[] = [];
  private troupe?: Troupe;
  /** Sculpted people, one troupe for each model. */
  private figures: Figures[] = [];
  private beasts?: Troupe;
  private shades: Shades;
  private clock = 20;
  /** How far animals wander. */
  private roam: number;

  constructor(
    private ground: Ground,
    private realm: Realm,
    LAND: string,
    folk: Folk[],
    cast: Cast,
  ) {
    const R = ground.random,
      pick = <T>(l: T[]) => l[Math.floor(R() * l.length) % l.length],
      looks: { tint: THREE.Color; trim: THREE.Color }[] = [],
      soul = ({ x, z }: XZ, size: number, up?: number): Soul => ({
        x,
        y: up ?? 0,
        z,
        turn: R() * 6.28,
        to: { x, z, face: 0, pose: Pose.Idle },
        speed: 3 + R() * 1.2,
        size,
        stride: R() * 6,
        gait: 0,
        early: R(),
        part: -1,
        home: { x, z },
        up,
        stuck: 0,
      }),
      dress = () => looks.push({ tint: C(pick(cast.robes)), trim: C(pick(cast.trims)) });
    cast.speakers.forEach((s, i) => {
      const p = soul(s, 2.5, s.up);
      p.voice = i;
      p.turn = p.to.face = s.face;
      this.souls.push(p);
      dress();
      this.people[i] = {
        head: V(p.x, p.y + 2.7, p.z),
        spot: (folk[i].at ?? 0) + 1,
        view: { eye: V(), aim: V() },
      };
    });
    for (const r of cast.people) {
      const p = soul(r.up === undefined ? r.home : r.work, 2.2 + R() * 0.45, r.up);
      if (R() < 0.13) p.size *= 0.62; // children
      p.life = r;
      if (r.up !== undefined) {
        p.turn = Math.atan2(r.work.see.x - p.x, r.work.see.z - p.z);
        p.to = { x: p.x, z: p.z, face: p.turn, pose: Pose.Work };
      }
      this.souls.push(p);
      dress();
    }
    this.roam = cast.herd?.roam ?? 26;
    if (cast.models) {
      const shared: Cloth[][] = cast.models.map(() => []);
      this.souls.forEach((p, i) => {
        p.speed = 2.1 + R() * 0.6; // a walk at a natural pace for their height
        const k = i % shared.length;
        p.cast = [k, shared[k].push(looks[i]) - 1];
      });
      this.figures = cast.models.map((m, k) => new Figures(ground, LAND, m, shared[k], { defines: cast.defines }));
    } else this.troupe = new Troupe(ground, LAND, cast.model!, 2.5, looks);
    if (cast.herd) {
      const { at, size, hides, model } = cast.herd,
        coats = at.map((a) => {
          const p = soul(a, size + R() * 0.7);
          p.speed = 2.2 + R();
          this.herd.push(p);
          const tint = C(pick(hides));
          return { tint, trim: tint };
        });
      this.beasts = new Troupe(ground, LAND, model, 2.6, coats);
    }
    this.shades = new Shades(ground, this.souls.length + this.herd.length);
    ground.life.people = this.people;
    this.update(0);
  }

  /** The ground is known now, so put everyone on it. */
  place() {
    // Nobody lives or works under water: move such places toward the fire until they are dry.
    for (const p of this.souls) {
      if (!p.life || p.up !== undefined) continue;
      const { home, work, rest } = p.life,
        dry = (q: XZ) => {
          for (let i = 0; i < 12 && this.realm.wet(q.x, q.z); i++) {
            q.x += (rest.x - q.x) * 0.15;
            q.z += (rest.z - q.z) * 0.15;
          }
        };
      [home, work, p, p.to].forEach(dry);
    }
    for (let i = 0; i < 40; i++) this.update(0.5); // start in the middle of a day, not at the beginning of one
  }

  private plan(p: Soul, part: number) {
    const { home, work, rest } = p.life!,
      goal = [work, rest, work, { ...home, see: { x: 0, z: 0 } }][part];
    p.part = part;
    p.to = {
      x: goal.x,
      z: goal.z,
      face: Math.atan2(goal.see.x - goal.x, goal.see.z - goal.z),
      pose: part === 1 ? Pose.Sit : part === 3 ? Pose.Idle : Pose.Work,
    };
    p.stuck = 0;
  }

  update(dt: number) {
    const f = this.realm,
      { solids } = f,
      R = this.ground.random,
      at = { x: 0, z: 0 };
    this.clock += dt;
    const step = (p: Soul, i: number, troupe: Troupe | undefined, shade: number) => {
      const dx = p.to.x - p.x,
        dz = p.to.z - p.z,
        d = Math.hypot(dx, dz),
        go = d > 0.8 && !(p.voice !== undefined && this.near(p, 9));
      let pose = Pose.Idle,
        want: number;
      if (go) {
        if (p.cast) p.now = (p.now ?? 0) + (Math.min(p.speed, 0.4 + d * 0.9) - (p.now ?? 0)) * Math.min(1, dt * 2.6);
        const v = Math.min((p.now ?? p.speed) * dt, d);
        at.x = p.x + (dx / d) * v;
        at.z = p.z + (dz / d) * v;
        if (solids.clear(at, 0.45)) {
          // Slide round whatever is in the way, always to the same side.
          at.x += (-dz / d) * v * 0.9;
          at.z += (dx / d) * v * 0.9;
          solids.clear(at, 0.45);
          p.stuck += dt;
        }
        if (f.wet(at.x, at.z)) {
          at.x = p.x + (-dz / d) * v; // keep to the shore
          at.z = p.z + (dx / d) * v;
          p.stuck += dt;
        }
        want = Math.atan2(at.x - p.x, at.z - p.z);
        p.x = at.x;
        p.z = at.z;
        if (p.stuck > 14) Object.assign(p.to, { x: p.x, z: p.z });
      } else {
        pose = p.to.pose;
        want = p.to.face;
        if (p.now) p.now = 0;
      }
      if (this.near(p, 9) && p.voice !== undefined) want = Math.atan2(this.guest.x - p.x, this.guest.z - p.z);
      if (this.room && p.up === undefined && this.near(p, this.room)) {
        // Out of the way of something big.
        const a = Math.atan2(p.x - this.guest.x, p.z - this.guest.z);
        p.x += Math.sin(a) * dt * 11;
        p.z += Math.cos(a) * dt * 11;
        solids.clear(p, 0.45);
        want = a;
        p.gait = 1;
      }
      p.gait += ((go ? 1 : 0) - p.gait) * Math.min(1, dt * 6);
      p.stride += (dt * p.speed * 2.5) / (p.size * 0.5);
      p.turn += Math.atan2(Math.sin(want - p.turn), Math.cos(want - p.turn)) * Math.min(1, dt * (p.cast ? 3.2 : 5));
      p.y = p.up ?? f.stand(p.x, p.z);
      if (p.cast) {
        const [k, copy] = p.cast,
          near = this.near(p, 11),
          to = Math.atan2(this.guest.x - p.x, this.guest.z - p.z) - p.turn,
          look = near ? Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(to), Math.cos(to)))) : 0; // heads turn to whoever comes by
        this.figures[k].set(
          copy,
          p.x,
          p.y,
          p.z,
          p.turn,
          near && p.voice !== undefined ? Act.Talk : pose,
          p.size,
          Math.abs(p.y - this.realm.height(p.x, p.z)) > 0.05 ? 2 : 1, // on the ground, or on a deck
          look,
        );
        this.shades.set(shade, p.x, p.y, p.z, this.ground.shadows ? 0 : p.size * 0.3);
        return;
      }
      troupe!.set(i, p.x, p.y, p.z, p.turn, p.stride, p.gait, pose, p.size);
      this.shades.set(shade, p.x, p.y, p.z, p.size * 0.3);
    };
    this.souls.forEach((p, i) => {
      if (p.life && p.up === undefined) {
        const t = (this.clock / DAY + p.early * 0.22) % 1,
          part = t < 0.36 ? 0 : t < 0.56 ? 1 : t < 0.8 ? 2 : 3;
        if (part !== p.part) this.plan(p, part);
      }
      step(p, i, this.troupe, i);
      if (p.voice !== undefined) this.people[p.voice].head.set(p.x, p.y + p.size * 1.12, p.z);
    });
    this.herd.forEach((p, i) => {
      // Animals graze, wander a little, and graze again.
      p.early -= dt * 0.09;
      if (p.early < 0) {
        p.early = 1 + R();
        const a = R() * 6.283,
          r = this.roam * (0.3 + R());
        p.to = { x: p.home.x + Math.cos(a) * r, z: p.home.z + Math.sin(a) * r, face: p.turn, pose: Pose.Idle };
        p.stuck = 0;
      }
      if (Math.hypot(p.to.x - p.x, p.to.z - p.z) <= 0.8) p.to.face = p.turn;
      if (this.near(p, 6 + this.room)) {
        // and keep their distance
        const a = Math.atan2(p.x - this.guest.x, p.z - this.guest.z);
        p.to = { x: p.x + Math.sin(a) * 14, z: p.z + Math.cos(a) * 14, face: a, pose: Pose.Idle };
        p.stuck = 0;
      }
      step(p, i, this.beasts!, this.souls.length + i);
    });
    this.troupe?.send();
    for (const f of this.figures) f.send();
    this.beasts?.send();
    this.shades.send();
  }
  private near(p: Soul, room: number) {
    return Math.hypot(this.guest.x - p.x, this.guest.z - p.z) < room;
  }
}
