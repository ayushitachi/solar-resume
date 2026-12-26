// What a visitor can do besides walk: slash, pull, push, throw fire, and open a gate under which everything is cut to
// pieces. This decides what each power does. magic.ts shows it, and loose.ts moves the things it touches.
import * as THREE from 'three';
import type { Ground } from './ground';
import { Loose, type Piece } from './loose';
import { Blade, Magic, Mote, Seal } from './magic';
import type { Realm } from './realm';

export type Power = 'slash' | 'pull' | 'push' | 'fire' | 'gate';
/** Seconds before each can be used again. */
export const REST: Record<Power, number> = { slash: 0.17, pull: 0.4, push: 1.1, fire: 0.9, gate: 13 };
/** Moments that make a sound. */
export type Cue = Power | 'cut' | 'release' | 'blast' | 'close';

const SPEED = 74, // metres a second, for a blade
  RANGE = 78,
  PULL = 46, // how far away things are drawn from
  GATE = 40, // how far the gate's circle reaches
  OPEN = 6.2; // seconds it stays open
/** How each slash of a series is tilted. The fourth is three at once. */
const TILTS = [[-0.62], [0.5], [1.42], [-0.8, 0.12, 0.95]];

interface Slash {
  from: THREE.Vector3;
  way: THREE.Vector3;
  along: THREE.Vector3;
  normal: THREE.Vector3;
  half: number;
  far: number;
  hit: Set<Piece>;
  scar: number;
  scored: number;
  marked: boolean;
}
interface Bolt {
  at: THREE.Vector3;
  way: THREE.Vector3;
  far: number;
}
const UP = new THREE.Vector3(0, 1, 0),
  p1 = new THREE.Vector3(),
  p2 = new THREE.Vector3(),
  p3 = new THREE.Vector3();

export class Powers {
  readonly loose: Loose;
  private magic: Magic;
  private slashes: Slash[] = [];
  private bolts: Bolt[] = [];
  private ready: Record<Power, number> = { slash: 0, pull: 0, push: 0, fire: 0, gate: 0 };
  private clock = 0;
  private series = 0;
  private lastSlash = -9;
  private pulling = false;
  private pulledFor = 0;
  private whirl = -1;
  private whirlBorn = 0;
  private nextHeld = 0;
  private gateFor = -1;
  private gateCuts = 0;
  /** People step back from this many metres while something is going on. */
  private awe = 0;
  private shake = 0;
  private casting = 0;
  private crumbs = 0;
  private me = new THREE.Vector3();
  private calm = false;
  onCue?: (cue: Cue, much: number) => void;

  constructor(
    private ground: Ground,
    private realm: Realm,
    LAND: string,
  ) {
    this.loose = new Loose(ground, realm, LAND);
    this.magic = new Magic(ground, LAND);
    this.loose.onDust = (at, much, tint) => {
      if (this.crumbs > 5) return; // enough for one frame
      this.crumbs++;
      this.magic.burst(Mote.Dust, 7, at, { spread: 2.6, up: 0.9, life: 1.3, size: 0.35 + much * 0.35, wide: much, tint: tint.toArray() }); // prettier-ignore
      if (much > 0.5) this.onCue?.('cut', much);
    };
  }

  /** How long until a power can be used, from 1 down to 0. */
  wait(power: Power) {
    return Math.max(0, Math.min(1, (this.ready[power] - this.clock) / REST[power]));
  }
  get busy() {
    return this.pulling;
  }
  private use(power: Power) {
    if (this.clock < this.ready[power]) return false;
    this.ready[power] = this.clock + REST[power];
    return true;
  }
  /** Where a hand is. */
  private hand(out: THREE.Vector3) {
    const { walker } = this.ground,
      s = Math.sin(walker.turn),
      c = Math.cos(walker.turn);
    return out.set(this.me.x + s * 0.9 - c * 0.35, this.me.y + 1.75, this.me.z + c * 0.9 + s * 0.35);
  }
  /**
   * Which way to strike. With a point it is that point. Without one it is ahead of the camera, bending a little toward
   * whatever is nearest the middle, so that nobody has to aim well.
   */
  private toward(point: THREE.Vector3 | null): THREE.Vector3 {
    const { yaw } = this.ground.walker,
      from = this.hand(new THREE.Vector3());
    let goal = point;
    if (!goal) {
      let best = 0;
      const look = (x: number, y: number, z: number) => {
        const dx = x - from.x,
          dz = z - from.z,
          d = Math.hypot(dx, dz);
        if (d < 1.5 || d > 52) return;
        const near = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d,
          score = near < 0.84 ? 0 : (near - 0.78) * (1.3 - d / 60);
        if (score > best) {
          best = score;
          goal = new THREE.Vector3(x, y, z);
        }
      };
      for (const p of this.loose.pieces) if (p.on && p.held < 0 && p.r * p.size > 0.3) look(p.at.x, p.at.y, p.at.z);
      for (const p of this.near(from, 52)) look(p.x, this.realm.height(p.x, p.z) + p.h * 0.5, p.z);
    }
    const x = from.x + Math.sin(yaw) * 30,
      z = from.z + Math.cos(yaw) * 30,
      way = (goal ?? p1.set(x, Math.max(this.realm.height(x, z) + 1.4, from.y - 8), z)).clone().sub(from).normalize();
    this.ground.walker.face(Math.atan2(way.x, way.z));
    this.casting = 0.45;
    return way;
  }
  /** How far off something is. Height counts for less, so that someone in the air can still pull from the ground. */
  private off({ at }: Piece) {
    return Math.hypot(at.x - this.me.x, at.z - this.me.z, (at.y - this.me.y) * 0.4);
  }
  private near(at: THREE.Vector3, reach: number) {
    return this.realm.props.filter((p) => Math.hypot(p.x - at.x, p.z - at.z) < reach);
  }
  /** The first thing a ray meets: something loose, or the ground. */
  point(ray: THREE.Ray): THREE.Vector3 | null {
    let best = 150;
    const out = new THREE.Vector3(),
      ball = new THREE.Sphere();
    for (const p of this.loose.pieces)
      if (p.on && p.held < 0 && ray.intersectSphere(ball.set(p.at, p.r * p.size + 0.2), out)) {
        const d = p.at.distanceTo(ray.origin);
        if (d < best) best = d;
      }
    for (let t = 2; t < best; t += 0.7) {
      ray.at(t, out);
      if (out.y < this.realm.height(out.x, out.z)) {
        best = t;
        break;
      }
    }
    return best < 150 ? ray.at(best, out) : null;
  }

  /** point: what to aim at, or null to strike ahead. Returns whether anything happened. */
  cast(power: Power, point: THREE.Vector3 | null = null): boolean {
    if (!this.use(power)) return false;
    if (power === 'slash') this.slash(point);
    else if (power === 'pull') this.pull();
    else if (power === 'push') this.push();
    else if (power === 'fire') {
      const way = this.toward(point);
      this.bolts.push({ at: this.hand(new THREE.Vector3()), way, far: 0 });
      const at = this.hand(p1);
      this.magic.blade(Blade.Arrow, at, way.clone().multiplyScalar(3.4), UP.clone().multiplyScalar(0.75), way.clone().multiplyScalar(62), 1.6); // prettier-ignore
      this.magic.burst(Mote.Fire, 14, at, { spread: 3, life: 0.4, size: 0.4 });
    } else this.gate();
    this.onCue?.(power, 1);
    return true;
  }

  private slash(point: THREE.Vector3 | null) {
    const way = this.toward(point);
    this.series = this.clock - this.lastSlash < 0.95 ? (this.series + 1) % TILTS.length : 0;
    this.lastSlash = this.clock;
    const last = this.series === TILTS.length - 1,
      side = p1.crossVectors(way, UP).normalize().clone(),
      top = p2.crossVectors(side, way).clone();
    for (const tilt of TILTS[this.series]) {
      const along = side.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(top, Math.sin(tilt)),
        half = last ? 6.5 : 4.6,
        from = this.hand(new THREE.Vector3());
      this.slashes.push({
        from,
        way,
        along,
        normal: new THREE.Vector3().crossVectors(along, way).normalize(),
        half,
        far: 0,
        hit: new Set(),
        scar: Math.abs(Math.sin(tilt)) > 0.3 ? this.magic.scar() : -1,
        scored: 0,
        marked: false,
      });
      const v = way.clone().multiplyScalar(SPEED),
        life = RANGE / SPEED;
      // Tipped back a little, so that its face can be seen from behind.
      const face = p3.crossVectors(along, way).normalize();
      if (face.y < 0 || (face.y < 0.3 && face.dot(side) < 0)) face.negate();
      this.magic.blade(
        Blade.Moon,
        from,
        along.clone().multiplyScalar(half * 1.1),
        way.clone().multiplyScalar(2.2).addScaledVector(face, 1.7),
        v,
        life,
      );
      this.magic.blade(Blade.Line, from.clone().addScaledVector(way, 1.4), along.clone().multiplyScalar(half * 0.93), UP.clone().multiplyScalar(0.42), v, life); // prettier-ignore
      // The swing itself, close to the hand.
      this.magic.blade(Blade.Line, from.clone().addScaledVector(way, 1.2), along.clone().multiplyScalar(2.4), UP.clone().multiplyScalar(0.2), new THREE.Vector3(), 0.2); // prettier-ignore
    }
    this.jolt(last ? 0.32 : 0.12);
    this.awe = Math.max(this.awe, 6);
  }
  private fly(s: Slash, dt: number) {
    const was = s.far;
    s.far += SPEED * dt;
    const meet = (at: THREE.Vector3, r: number) => {
      p1.copy(at).sub(s.from);
      const ahead = p1.dot(s.way);
      return (
        ahead > was - r &&
        ahead <= s.far + r &&
        Math.abs(p1.dot(s.along)) < s.half + r &&
        Math.abs(p1.dot(s.normal)) < r + 0.7
      );
    };
    for (const prop of this.near(p2.copy(s.from).addScaledVector(s.way, s.far), 10)) {
      if (meet(p3.set(prop.x, this.realm.height(prop.x, prop.z) + prop.h / 2, prop.z), prop.h / 2))
        this.loose.loosen(prop);
    }
    let cut = 0;
    for (const p of [...this.loose.pieces]) {
      if (!p.on || s.hit.has(p) || !meet(p.at, p.r * p.size)) continue;
      s.hit.add(p);
      const push = s.way.clone().multiplyScalar(2.2 + Math.random() * 1.6);
      push.y += 1.6;
      const before = this.loose.pieces.map((q) => q.on);
      if (this.loose.cut(p, s.normal, s.from, push)) cut++;
      this.loose.pieces.forEach((q, i) => q.on && !before[i] && s.hit.add(q)); // a blade cuts each thing once
      this.magic.burst(Mote.Spark, 16, p.at, { spread: 9, up: 2.5, life: 0.5, size: 0.075, tint: [5, 1.2, 0.6], wide: p.r * p.size, v: p2.copy(s.way).multiplyScalar(5) }); // prettier-ignore
    }
    if (cut) this.jolt(0.16);
    // Where the blade runs into the ground it leaves a scar and throws up dust.
    const tall = s.along.y;
    for (; s.scar >= 0 && s.scored < s.far; s.scored += 1.7) {
      p2.copy(s.from).addScaledVector(s.way, s.scored);
      let t = (this.realm.height(p2.x, p2.z) - p2.y) / tall;
      p3.copy(p2).addScaledVector(s.along, t);
      t = (this.realm.height(p3.x, p3.z) - p2.y) / tall;
      if (Math.abs(t) > s.half) continue;
      p3.copy(p2).addScaledVector(s.along, t);
      const y = this.realm.height(p3.x, p3.z);
      this.magic.score(s.scar, p3.x, y, p3.z, 0.17);
      this.magic.burst(Mote.Dust, 3, p3.setY(y), { spread: 2, up: 2.4, life: 1.2, size: 0.4, tint: DUST });
      if (Math.random() < 0.4) this.magic.burst(Mote.Spark, 4, p3, { spread: 4, up: 4, life: 0.45, size: 0.06 });
    }
    // Towers are too big to fall, so they keep a burn.
    p2.copy(s.from).addScaledVector(s.way, s.far);
    if (!s.marked && this.firm(p2)) {
      s.marked = true;
      while (this.firm(p2) && p2.distanceTo(s.from) > 1) p2.addScaledVector(s.way, -0.3);
      this.magic.blade(Blade.Burn, p2, s.along.clone().multiplyScalar(Math.min(s.half, 3.4)), UP.clone().multiplyScalar(0.42), new THREE.Vector3(), 6); // prettier-ignore
      this.magic.burst(Mote.Spark, 34, p2, { spread: 11, up: 3, life: 0.8, size: 0.09, tint: [5, 1.6, 0.7] });
      this.onCue?.('cut', 1.4);
    }
    return s.far < RANGE;
  }
  /** Is there something here that will not move? */
  private firm(at: THREE.Vector3) {
    const { solids, plot } = this.realm;
    if (this.realm.walled?.(at.x, at.y, at.z)) return true;
    if (!solids.inside(at.x, at.z, 0)) return false;
    const s = plot.spots.find((q) => Math.hypot(q.x - at.x, q.z - at.z) < 9);
    return at.y < (s ? s.top : this.realm.height(at.x, at.z) + 3);
  }

  private pull() {
    this.pulling = true;
    this.pulledFor = 0;
    this.whirlBorn = this.ground.uniforms.uTime.value as number;
    this.whirl = this.magic.seal(Seal.Whirl, this.me.x, this.me.z, 13, 600);
    this.awe = 12;
  }
  /** Let go of what is being held, and throw it where the visitor looks. */
  release(point: THREE.Vector3 | null = null) {
    if (!this.pulling) return;
    this.pulling = false;
    this.ready.pull = this.clock + REST.pull;
    const t = this.ground.uniforms.uTime.value as number;
    this.magic.shift(
      this.whirl,
      Seal.Whirl,
      this.me.x,
      this.me.z,
      13,
      this.whirlBorn,
      Math.max(0.4, (t - this.whirlBorn) * 1.08),
    );
    const { yaw, pitch } = this.ground.walker,
      way = new THREE.Vector3(Math.sin(yaw), 0.16 - pitch * 0.5, Math.cos(yaw)).normalize();
    let thrown = 0;
    for (const p of this.loose.pieces) {
      if (!p.on || p.held < 0) continue;
      p.held = -1;
      if (p.at.distanceTo(p1.copy(this.me).setY(this.me.y + 3)) > 11) continue; // it hadn't arrived yet
      p2.copy(way).multiplyScalar(40);
      if (point) p2.copy(point).sub(p.at).setY(0).normalize().multiplyScalar(40).setY(4);
      this.loose.shove(
        p,
        p2.multiplyScalar(0.8 + Math.random() * 0.35).add(p3.random().subScalar(0.5).multiplyScalar(5)),
      );
      thrown++;
    }
    if (thrown) {
      this.ground.walker.face(yaw);
      this.casting = 0.5;
      this.jolt(0.3);
      this.magic.burst(Mote.Spark, 40, p1.copy(this.me).setY(this.me.y + 2.5), { spread: 8, life: 0.6, size: 0.1, tint: [0.9, 1.1, 4], v: p2.copy(way).multiplyScalar(16) }); // prettier-ignore
    }
    this.onCue?.('release', thrown);
  }

  private push() {
    const { x, y, z } = this.me;
    this.casting = 0.4;
    this.magic.seal(Seal.Shock, x, z, 34, 0.9);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283;
      this.magic.burst(Mote.Dust, 2, p1.set(x + Math.sin(a) * 2.4, y + 0.3, z + Math.cos(a) * 2.4), { spread: 1.5, up: 1, life: 1.5, size: 0.8, tint: DUST, v: p2.set(Math.sin(a) * 27, 0, Math.cos(a) * 27) }); // prettier-ignore
    }
    if (this.pulling) this.release();
    this.shove(p1.set(x, y - 1, z), 30, 26);
    this.jolt(0.4);
    this.awe = 15;
  }
  /** Send everything away from a point. Piles that belong to the world fall over. */
  private shove(from: THREE.Vector3, reach: number, force: number) {
    for (const prop of this.near(from, reach * 0.7)) this.loose.loosen(prop);
    for (const p of this.loose.pieces) {
      if (!p.on) continue;
      p2.copy(p.at).sub(from);
      const d = p2.length();
      if (d > reach) continue;
      p2.normalize().multiplyScalar(force * (1 - d / reach) ** 0.7);
      p2.y = Math.abs(p2.y) + force * 0.22;
      p.held = -1;
      this.loose.shove(p, p2);
    }
  }

  private blast(at: THREE.Vector3) {
    this.magic.burst(Mote.Fire, 70, at, { spread: 15, up: 3, life: 0.95, size: 1.5, wide: 1.4 });
    this.magic.burst(Mote.Spark, 90, at, { spread: 24, up: 7, life: 1.2, size: 0.11, tint: [5, 1.7, 0.5] });
    this.magic.burst(Mote.Dust, 36, at, { spread: 13, up: 3, life: 2.6, size: 1.5, wide: 2, tint: DUST });
    this.magic.seal(Seal.Scorch, at.x, at.z, 6.5, 9);
    this.magic.seal(Seal.Shock, at.x, at.z, 17, 0.6);
    const close = this.loose.pieces.filter((p) => p.on && p.at.distanceTo(at) < 6 + p.r * p.size);
    for (const p of close.slice(0, 6)) this.shatter(p, at);
    this.shove(p1.copy(at).setY(at.y - 1.2), 15, 21);
    this.jolt(0.55 * Math.min(1, 26 / Math.max(8, at.distanceTo(this.me))));
    this.onCue?.('blast', 1);
  }
  private shatter(p: Piece, from: THREE.Vector3) {
    const push = p.at.clone().sub(from).normalize().multiplyScalar(3);
    this.loose.cut(p, p3.randomDirection().clone(), p.at, push);
  }

  private gate() {
    const { x, y, z } = this.me,
      { yaw } = this.ground.walker,
      ride = this.ground.walker.riding,
      far = ride ? 34 : 23;
    this.ground.walker.face(yaw);
    this.casting = 1.2;
    this.gateFor = 0;
    this.gateCuts = 0;
    this.magic.circle.set(x, y, z, ride ? GATE * 1.4 : GATE);
    const gx = x + Math.sin(yaw) * far,
      gz = z + Math.cos(yaw) * far;
    this.magic.stand.set(gx, Math.max(y - 9, Math.min(this.realm.height(gx, gz), y + 3) - 0.3), gz, yaw + Math.PI);
    this.magic.seal(Seal.Realm, x, z, this.magic.circle.w, OPEN + 0.6);
    this.jolt(0.45);
    this.awe = 0;
  }
  private storm(dt: number) {
    const { open, circle } = this.magic;
    if (this.gateFor < 0) return;
    this.gateFor += dt;
    const t = this.gateFor;
    open.set(t, 1 - Math.min(1, Math.max(0, (t - OPEN) / 0.7)));
    this.casting = Math.max(this.casting, t < OPEN ? 0.1 : 0);
    if (t > OPEN + 0.7) {
      this.gateFor = -1;
      open.set(0, 0);
      return;
    }
    if (t < 1.35 || t > OPEN - 0.2) return;
    // Cuts from every side, more and more of them.
    this.gateCuts += dt * (this.calm ? 7 : 26 + 30 * Math.min(1, (t - 1.35) / 2));
    for (; this.gateCuts > 1; this.gateCuts--) {
      const live = this.loose.pieces.filter(
          (p) => p.on && p.held < 0 && Math.hypot(p.at.x - circle.x, p.at.z - circle.z) < circle.w,
        ),
        prop = Math.random() < 0.25 ? this.near(this.me, circle.w)[0] : undefined,
        // Mostly where the visitor is looking.
        a = this.ground.walker.yaw + (Math.random() + Math.random() + Math.random() - 1.5) * 2.1,
        far = 7 + Math.sqrt(Math.random()) * (circle.w - 14),
        at = new THREE.Vector3(circle.x + Math.sin(a) * far, 0, circle.z + Math.cos(a) * far),
        big = live.filter((p) => p.r * p.size > 0.42);
      at.y = Math.max(this.realm.height(at.x, at.z), circle.y - 4) + 0.5 + Math.random() * 7;
      if (prop) this.loose.loosen(prop);
      const p = Math.random() < 0.55 ? big[Math.floor(Math.random() * big.length)] : undefined,
        normal = new THREE.Vector3().randomDirection(),
        along = p3.randomDirection().cross(normal).normalize().clone();
      if (p) {
        at.copy(p.at);
        this.loose.cut(
          p,
          normal,
          p.at,
          p2
            .randomDirection()
            .multiplyScalar(2)
            .setY(2.5 + Math.random() * 3),
        );
        this.magic.burst(Mote.Spark, 8, at, { spread: 8, up: 2, life: 0.4, size: 0.08, tint: [5, 0.8, 0.4] });
      }
      const long = (p ? 3 : 4) + Math.random() * 5;
      this.magic.blade(Blade.Line, at, along.multiplyScalar(long), UP.clone().multiplyScalar(0.3 + Math.random() * 0.4), new THREE.Vector3(), 0.24 + Math.random() * 0.14); // prettier-ignore
      if (Math.random() < 0.5) this.onCue?.('cut', 0.7 + Math.random());
      const h = this.realm.height(at.x, at.z);
      if (Math.random() < 0.3) this.magic.burst(Mote.Dust, 5, p1.set(at.x, h, at.z), { spread: 3, up: 3, life: 1.1, size: 0.6, tint: [0.12, 0.02, 0.015] }); // prettier-ignore
    }
    this.jolt(0.1);
  }

  private jolt(much: number) {
    if (!this.calm) this.shake = Math.min(0.7, Math.max(this.shake, much));
  }

  /** After the walker has moved and before anything is drawn. */
  update(dt: number, calm: boolean) {
    const { walker, uniforms, camera } = this.ground,
      { hub } = this.magic;
    this.clock += dt;
    this.crumbs = 0;
    this.calm = calm;
    this.me.copy(walker.carried ? this.realm.ride!.seat : walker.at);
    this.slashes = this.slashes.filter((s) => this.fly(s, dt));
    this.bolts = this.bolts.filter((b) => {
      const go = 62 * dt;
      b.far += go;
      b.at.addScaledVector(b.way, go);
      this.magic.burst(Mote.Fire, 3, b.at, {
        spread: 1.6,
        up: 0.6,
        life: 0.5,
        size: 0.5,
        v: p1.copy(b.way).multiplyScalar(14),
      });
      const hit =
        b.at.y < this.realm.height(b.at.x, b.at.z) + 0.3 ||
        this.firm(b.at) ||
        this.near(b.at, 1.6).some((p) => b.at.y < this.realm.height(p.x, p.z) + p.h) ||
        this.loose.pieces.some((p) => p.on && p.held < 0 && p.at.distanceTo(b.at) < p.r * p.size + 0.6);
      if (hit) {
        this.magic.quench(Blade.Arrow);
        this.blast(b.at);
      }
      return !hit && b.far < 95;
    });
    this.storm(dt);

    hub.set(
      this.me.x + Math.sin(walker.yaw) * 3.6,
      this.me.y + 4.1,
      this.me.z + Math.cos(walker.yaw) * 3.6,
      hub.w + ((this.pulling ? 0.55 : 0) - hub.w) * Math.min(1, dt * 7),
    );
    if (this.pulling) {
      this.pulledFor += dt;
      this.casting = 0.2;
      this.awe = 12;
      this.magic.shift(this.whirl, Seal.Whirl, this.me.x, this.me.z, 13, this.whirlBorn, 600);
      const reach = Math.min(PULL, 10 + this.pulledFor * 34);
      for (const prop of this.near(this.me, reach * 0.5)) this.loose.loosen(prop);
      let held = 0;
      for (const p of this.loose.pieces) if (p.on && p.held >= 0) held++;
      for (const p of this.loose.pieces) {
        if (!p.on || p.held >= 0 || held > 14 || this.off(p) > reach) continue;
        p.held = this.nextHeld++ % 40;
        this.loose.shove(p, p1.set(0, 3, 0));
        held++;
      }
      // Dust and light stream in with them.
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * 6.283,
          far = 8 + Math.random() * 14,
          x = this.me.x + Math.sin(a) * far,
          z = this.me.z + Math.cos(a) * far;
        this.magic.burst(Mote.Drawn, 2, p1.set(x, this.realm.height(x, z) + 0.2 + Math.random() * 3, z), { spread: 0, up: 0, life: 1, size: 0.09, wide: 1.5, tint: [0.7, 0.9, 3.2] }); // prettier-ignore
      }
    }
    this.loose.update(dt, this.me, this.pulling ? p1.set(hub.x, hub.y, hub.z).clone() : null, walker.yaw);
    this.magic.send();

    // People give the visitor some room while this goes on.
    this.awe = Math.max(0, this.awe - dt * 5);
    if (this.awe > 2) {
      const { crowd } = this.realm;
      crowd.room = Math.max(crowd.room, this.awe);
      (uniforms.uGuest.value as THREE.Vector3).z = crowd.room;
    }
    this.casting = Math.max(0, this.casting - dt);
    walker.casting = this.casting > 0;
    if (this.shake > 0.003) {
      const t = this.clock,
        s = this.shake * this.shake * 1.6;
      camera.position.x += Math.sin(t * 61) * s;
      camera.position.y += Math.sin(t * 73 + 1) * s;
      camera.position.z += Math.sin(t * 67 + 2) * s;
      camera.updateMatrixWorld();
      this.shake *= Math.exp(-dt * 6);
    }
  }
  /** Stop whatever is being held down. */
  halt() {
    this.release();
  }
  dispose() {
    this.loose.dispose();
  }
}
/** The colour of dust before the light falls on it. */
const DUST = [0.42, 0.32, 0.24];
