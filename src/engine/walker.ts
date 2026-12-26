// The visitor on foot or on whatever carries them: where they are, the camera behind them, and the keys, mouse and touches that move them.
import * as THREE from 'three';
import { explorer, Pose, Shades, Troupe } from './crowd';
import { Act, Figures } from './figure';
import type { Ground } from './ground';
import type { Realm } from './realm';
import { C } from './models';

const SIZE = 2.5,
  WALK = 8.5,
  RUN = 19;
const KEYS: Record<string, string> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  shift: 'run',
};
const near = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class Walker {
  readonly at = new THREE.Vector3();
  /** Which way the camera looks, and which way the visitor faces. 0 is north. */
  yaw = 0;
  pitch = 0.17;
  turn = 0;
  /** Set once the visitor has moved by themselves since they last arrived somewhere. */
  roaming = false;
  /** Being carried, not walking. */
  riding = false;
  /** Using a power, so an arm is raised. */
  casting = false;
  /** Told when they come back round from the far side. */
  onRound?: () => void;
  private speed = 0;
  private stride = 0;
  private gait = 0;
  private held = new Set<string>();
  private goal: { x: number; z: number; near: number } | null = null;
  private lost = 0;
  private idle = 9;
  private back = 9;
  private lift = 0;
  private stick = { id: -1, x: 0, y: 0, from: [0, 0] };
  private look = { id: -1, x: 0, y: 0, moved: 0 };
  private body?: Troupe;
  /** The sculpted visitor, on a world that has the new look. */
  private figure?: Figures;
  private planted = 0;
  /** Speeds for things that ease toward their goal like a weight on a spring. */
  private drift = { x: 0, y: 0, z: 0, yaw: 0, back: 0 };
  private seen = new THREE.Vector3(NaN);
  private bank = 0;
  private hurry = 0;
  private shade: Shades;
  private pad: HTMLElement;
  private eye = new THREE.Vector3();
  private aim = new THREE.Vector3();

  constructor(
    private ground: Ground,
    private realm: Realm,
    LAND: string,
  ) {
    if (ground.look) {
      const { model, cloth, defines } = ground.look.visitor;
      this.figure = new Figures(ground, LAND, model, [cloth], { near: 90, defines });
    } else this.body = new Troupe(ground, LAND, explorer(), SIZE, [{ tint: C('#e9e4da'), trim: C('#e8923c') }]);
    this.shade = new Shades(ground, 1);
    this.pad = document.getElementById('stick')!;
    this.riding = !!realm.ride;
  }

  /** Stand here, looking at something. */
  put(x: number, z: number, look: { x: number; z: number }) {
    let p = { x, z };
    this.clear(p);
    if (!this.carried && this.realm.wet(p.x, p.z)) {
      const dry = this.nearby(p, 0, (a, b) => !this.realm.wet(a, b));
      if (dry) p = dry;
      else if (this.realm.ride?.leave) {
        this.riding = true; // nothing to stand on here, so they come by boat
        this.clear(p);
      }
    }
    this.at.set(p.x, this.realm.height(p.x, p.z), p.z);
    this.turn = Math.atan2(look.x - p.x, look.z - p.z);
    this.yaw = this.turn;
    this.pitch = 0.1;
    // Come alongside someone close by, rather than at them.
    if (this.carried && Math.hypot(look.x - p.x, look.z - p.z) < 18) this.turn += this.realm.ride!.berth ?? 0;
    if (this.carried) this.realm.ride!.put(p.x, p.z, this.turn);
    this.lift = this.carried ? this.realm.ride!.seat.y : this.at.y;
    this.back = 0; // found afresh on the next frame
    this.seen.set(NaN, NaN, NaN);
    this.speed = this.gait = 0;
    this.goal = null;
    this.roaming = false;
    this.idle = 9;
    this.halt();
  }
  /** Turn at once, as when a power is used in that direction. Someone on a ride turns only their arm. */
  face(way: number) {
    if (!this.carried) this.turn = way;
  }
  get carried() {
    return this.riding && !!this.realm.ride;
  }
  private clear(p: { x: number; z: number }): boolean {
    const { solids, bounds, ride } = this.realm;
    if (!this.carried) return solids.clear(p, 0.7);
    const a = !ride!.flies && solids.clear(p, ride!.room);
    return bounds.clear(p, ride!.room) || a;
  }
  /** The nearest place to a point that will do. */
  private nearby(from: { x: number; z: number }, near: number, good: (x: number, z: number) => boolean) {
    const side = this.turn + Math.PI / 2;
    for (let far = near; far < near + 26; far += 2)
      for (let i = 0; i < 12; i++) {
        const a = side + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.524,
          p = { x: from.x + Math.sin(a) * far, z: from.z + Math.cos(a) * far };
        if (good(p.x, p.z)) return p;
      }
    return null;
  }
  /** Get on or off, where that can be done. Returns whether anything changed. */
  mount(on: boolean): boolean {
    const { ride } = this.realm;
    if (!ride?.leave || on === this.riding) return false;
    const near = on ? 0 : ride.room + 2.5,
      p = this.nearby(on ? this.at : ride.seat, near, (x, z) => (on ? !ride.blocked(x, z) : !this.realm.wet(x, z)));
    if (!p) return false;
    this.riding = on;
    this.halt();
    this.goal = null;
    this.speed = 0;
    this.clear(p);
    this.at.set(p.x, this.realm.stand(p.x, p.z), p.z);
    if (on) ride.put(p.x, p.z, this.turn);
    else {
      this.lift = this.at.y;
      this.back = 0;
    }
    return true;
  }
  /** Let go of everything. */
  halt() {
    this.held.clear();
    this.stick.id = this.look.id = -1;
    this.stick.x = this.stick.y = 0;
    this.pad.classList.remove('on');
  }

  key(key: string, down: boolean): boolean {
    const k = KEYS[key.toLowerCase()];
    if (!k) return false;
    if (down) this.held.add(k);
    else this.held.delete(k);
    return true;
  }
  press(e: PointerEvent) {
    // On a touch screen the lower left moves and the rest looks around. A mouse only looks, and clicks to walk.
    if (
      e.pointerType !== 'mouse' &&
      this.stick.id < 0 &&
      e.clientX < innerWidth * 0.5 &&
      e.clientY > innerHeight * 0.4
    ) {
      this.stick = { id: e.pointerId, x: 0, y: 0, from: [e.clientX, e.clientY] };
      this.pad.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.pad.style.setProperty('--x', '0px');
      this.pad.style.setProperty('--y', '0px');
      this.pad.classList.add('on');
    } else if (this.look.id < 0) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  }
  drag(e: PointerEvent) {
    if (e.pointerId === this.stick.id) {
      const dx = e.clientX - this.stick.from[0],
        dy = e.clientY - this.stick.from[1],
        d = Math.hypot(dx, dy) || 1,
        k = Math.min(d, 56) / d;
      this.stick.x = (dx * k) / 56;
      this.stick.y = (dy * k) / 56;
      this.pad.style.setProperty('--x', `${(dx * k).toFixed(1)}px`);
      this.pad.style.setProperty('--y', `${(dy * k).toFixed(1)}px`);
    } else if (e.pointerId === this.look.id) {
      const dx = e.clientX - this.look.x,
        dy = e.clientY - this.look.y,
        k = 3.4 / innerHeight;
      this.look.x = e.clientX;
      this.look.y = e.clientY;
      this.look.moved += Math.abs(dx) + Math.abs(dy);
      this.yaw -= dx * k;
      this.pitch = Math.min(0.75, Math.max(-0.62, this.pitch + dy * k));
      this.idle = 0;
    }
  }
  /** Returns true when this was a tap, not a drag. */
  release(e: PointerEvent): boolean {
    if (e.pointerId === this.stick.id) {
      this.stick.id = -1;
      this.stick.x = this.stick.y = 0;
      this.pad.classList.remove('on');
    } else if (e.pointerId === this.look.id) {
      this.look.id = -1;
      return e.type === 'pointerup' && this.look.moved < 7;
    }
    return false;
  }
  /** Walk to the ground under a point on the screen. */
  walkTo(ray: THREE.Ray) {
    const p = new THREE.Vector3();
    for (let t = 2; t < (this.carried ? 420 : 140); t += 0.6) {
      ray.at(t, p);
      if (p.y > this.realm.height(p.x, p.z)) continue;
      if (this.carried ? !this.realm.ride!.blocked(p.x, p.z) : !this.realm.wet(p.x, p.z))
        this.goal = { x: p.x, z: p.z, near: this.carried ? this.realm.ride!.back : 0.8 };
      this.lost = 0;
      return;
    }
  }

  update(dt: number, { drop, tall, side, calm }: { drop: number; tall: boolean; side: number; calm: boolean }) {
    const h = (k: string) => (this.held.has(k) ? 1 : 0),
      push = Math.hypot(this.stick.x, this.stick.y);
    let mx = h('right') - h('left') + this.stick.x,
      my = h('up') - h('down') - this.stick.y,
      much = Math.hypot(mx, my),
      want = 0,
      way = this.turn;
    if (much > 0.12) {
      this.goal = null;
      much = Math.min(1, much);
      const sin = Math.sin(this.yaw),
        cos = Math.cos(this.yaw);
      way = Math.atan2(sin * my - cos * mx, cos * my + sin * mx);
      want = h('run') || push > 0.92 ? RUN : WALK * much;
    } else if (this.goal) {
      mx = this.goal.x - this.at.x;
      my = this.goal.z - this.at.z;
      const d = Math.hypot(mx, my);
      way = Math.atan2(mx, my);
      want = d > 26 ? RUN : WALK;
      if (d < this.goal.near || this.lost > 1.2) {
        this.goal = null;
        want = 0;
      }
    }
    if (want) this.roaming = true;
    const ride = this.carried ? this.realm.ride! : null;
    let lean = 0;
    if (ride) {
      // Something big gathers speed slowly, and turns in a wide curve.
      const off = near(this.turn, way);
      want *= (want > WALK ? ride.rush / RUN : ride.pace / WALK) * (0.4 + 0.6 * Math.max(0, Math.cos(off)));
      this.speed += (want - this.speed) * Math.min(1, dt * (want > this.speed ? 1.3 : 1.7));
      lean = Math.max(-1, Math.min(1, off * 1.6)) * Math.min(1, this.speed / ride.pace);
      this.turn += lean * ride.agile * dt;
    } else {
      const soft = !!this.figure;
      if (soft) want *= want > WALK ? 0.84 : 0.8; // a body with weight, in light gravity
      this.speed +=
        (want - this.speed) * Math.min(1, dt * (soft ? (want > this.speed ? 2.6 : 4.6) : want > this.speed ? 5 : 9));
      this.turn += near(this.turn, way) * Math.min(1, dt * (soft ? 6.5 - 2.5 * Math.min(1, this.speed / RUN) : 11));
    }
    if (this.speed < 0.05) this.speed = 0;
    if (this.speed) {
      const v = this.speed * dt,
        from = { x: this.at.x, z: this.at.z },
        p = { x: from.x + Math.sin(this.turn) * v, z: from.z + Math.cos(this.turn) * v };
      ride?.pull?.(p, dt);
      this.clear(p);
      const no = (x: number, z: number) =>
        ride ? ride.blocked(x, z) : this.realm.wet(x, z) && !((this.realm.floor?.(x, z, this.at.y) ?? 0) > 6);
      if (no(p.x, p.z)) {
        // Slide along the shore if one direction is still open.
        if (!no(p.x, from.z)) p.z = from.z;
        else if (!no(from.x, p.z)) p.x = from.x;
        else Object.assign(p, from);
      }
      if (this.goal && Math.hypot(p.x - from.x, p.z - from.z) < v * 0.3) this.lost += dt;
      this.at.x = p.x;
      this.at.z = p.z;
      const r = Math.hypot(p.x, p.z);
      if (r > this.realm.rim) {
        // The far side of the world: carry on in the same direction from the opposite edge.
        const k = -(this.realm.rim - 1.5) / r;
        const dx = p.x * k - p.x,
          dz = p.z * k - p.z;
        this.at.x += dx;
        this.at.z += dz;
        this.eye.x += dx;
        this.eye.z += dz;
        this.realm.ride?.shift?.(dx, dz);
        this.goal = null;
        this.onRound?.();
      }
    }
    const y = ride
      ? this.at.y
      : (this.realm.floor?.(this.at.x, this.at.z, this.at.y) ?? this.realm.height(this.at.x, this.at.z));
    this.at.y += (y - this.at.y) * Math.min(1, dt * 16);
    const run = ride
      ? Math.max(0, (this.speed - ride.pace) / (ride.rush - ride.pace))
      : Math.max(0, (this.speed - WALK) / (RUN - WALK));
    this.realm.ride?.update(dt, { x: this.at.x, z: this.at.z, turn: this.turn, speed: this.speed, lean }, !!ride);
    const feet = ride ? ride.seat : this.at;
    this.gait += ((ride ? 0 : Math.min(1, this.speed / WALK) * (0.85 + run * 0.35)) - this.gait) * Math.min(1, dt * 9);
    this.stride += (this.speed * dt * (2.1 - run * 0.65)) / (SIZE * 0.5);
    if (this.figure) this.tread(feet, !!ride);
    this.body?.set(
      0,
      feet.x,
      feet.y,
      feet.z,
      this.turn,
      this.stride,
      this.gait,
      this.casting ? Pose.Work : Pose.Idle,
      SIZE,
    );
    this.body?.send();
    this.shade.set(0, feet.x, feet.y, feet.z, ride || this.ground.shadows ? 0 : 0.85);
    this.shade.send();
    this.realm.crowd.guest.copy(feet);
    this.realm.crowd.room = ride && !ride.flies ? ride.room + 5 : 0;
    (this.ground.uniforms.uGuest.value as THREE.Vector3).set(feet.x, feet.z, this.realm.crowd.room);

    if (this.figure) {
      this.follow(dt, feet, ride, run, { drop, tall, side, calm });
      return;
    }
    // The camera swings round behind by itself, unless someone is looking around.
    this.idle += dt;
    if (this.idle > 1.4 && this.speed > 1) {
      const off = near(this.yaw, this.turn);
      if (Math.abs(off) < 2.4) this.yaw += off * Math.min(1, dt * 1.3 * Math.min(1, this.speed / (ride?.pace ?? WALK)));
      this.pitch += ((ride ? 0.24 : 0.15) - this.pitch) * Math.min(1, dt * 0.7);
    }
    this.lift += (feet.y - this.lift) * Math.min(1, dt * (ride ? 4 : 7));
    const far = (ride ? ride.back : 8.6) * (tall ? 1.22 : 1) + run * (ride ? 5 : 1.6),
      cos = Math.cos(this.pitch),
      dir = new THREE.Vector3(-Math.sin(this.yaw) * cos, Math.sin(this.pitch), -Math.cos(this.yaw) * cos),
      aside = ride?.aside ?? 0,
      head = new THREE.Vector3(
        feet.x - Math.cos(this.yaw) * aside,
        this.lift + SIZE * 1.12,
        feet.z + Math.sin(this.yaw) * aside,
      );
    let clear = far;
    const things = ride?.flies ? this.realm.bounds : this.realm.solids;
    for (let d = 1.2; d <= far; d += 0.4)
      if (
        things.inside(head.x + dir.x * d, head.z + dir.z * d, 0.35) ||
        this.realm.walled?.(head.x + dir.x * d, head.y + dir.y * d, head.z + dir.z * d)
      ) {
        clear = Math.max(1.6, d - 0.6);
        break;
      }
    if (!this.back) this.back = clear;
    this.back += (clear - this.back) * Math.min(1, dt * (clear < this.back ? 14 : 2.5));
    this.eye.copy(head).addScaledVector(dir, this.back);
    this.eye.y = Math.max(this.eye.y, this.realm.height(this.eye.x, this.eye.z) + (ride ? 2.4 : 0.7), 0.1);
    // Rising ground between the two must not hide the visitor.
    if (!ride)
      for (const t of [0.3, 0.55, 0.8]) {
        const h = this.realm.height(head.x + (this.eye.x - head.x) * t, head.z + (this.eye.z - head.z) * t) + 0.4;
        this.eye.y = Math.max(this.eye.y, Math.min(this.eye.y + 3, head.y + (h - head.y) / t));
      }
    this.aim.copy(head).addScaledVector(dir, -14);
    this.aim.y += 0.2;
    const c = this.ground.camera;
    c.fov = tall ? 62 : 52 + (calm ? 0 : run * 5);
    c.position.copy(this.eye);
    c.position.y += drop * 58;
    c.lookAt(this.aim.x, this.aim.y - drop * 26, this.aim.z);
    c.setViewOffset(
      innerWidth,
      innerHeight,
      tall ? 0 : side * innerWidth,
      tall ? side * -1.2 * innerHeight : 0,
      innerWidth,
      innerHeight,
    );
    c.updateMatrixWorld();
    const u = this.ground.uniforms;
    u.uYaw.value = Math.atan2(c.position.x - this.aim.x, c.position.z - this.aim.z);
    // Mist gathers at the far side of the world, where one edge meets the other.
    const r = Math.hypot(this.at.x, this.at.z),
      k = Math.min(1, Math.max(0, (r - this.realm.rim + 62) / 58));
    u.uFog.value = this.ground.mist + k * k * 0.075;
  }

  /** Show the visitor, and press their boots into the sand each time one comes down. */
  private tread(feet: THREE.Vector3, riding: boolean) {
    const f = this.figure!,
      { act = Act.Ride } = this.ground.look!.visitor,
      { x, y, z } = this.at,
      floor = this.realm.floor?.(x, z, y),
      raised = floor !== undefined && Math.abs(floor - this.realm.height(x, z)) > 0.05; // on a bridge or a deck
    f.set(
      0,
      feet.x,
      feet.y,
      feet.z,
      this.turn,
      this.casting ? Act.Cast : riding ? act : Act.Idle,
      SIZE,
      riding ? 0 : raised ? 2 : 1,
    );
    f.send();
    if (riding || raised) return;
    const [phase, v] = f.step(0),
      stride = 0.48 + 0.42 * v,
      share = Math.min(0.62, 0.66 / stride),
      down = (phase < 0.12 ? 1 : 0) + (phase >= 0.5 && phase < 0.62 ? 2 : 0);
    if (down && down !== this.planted && v > 0.25) {
      const side = down === 1 ? 1 : -1,
        ahead = (stride * share * (0.5 - (phase % 0.5) / share) + 0.02) * SIZE,
        sin = Math.sin(this.turn),
        cos = Math.cos(this.turn);
      this.ground.prints?.foot(
        feet.x + sin * ahead + cos * side * 0.057 * SIZE,
        feet.z + cos * ahead - sin * side * 0.057 * SIZE,
        this.turn,
        SIZE,
        0.8 + Math.min(0.7, v * 0.12),
      );
    }
    this.planted = down;
  }

  /**
   * The camera for the new look. Everything eases like a weight on a spring, so it never starts or stops at once: it hangs
   * back as the visitor sets off, looks a little ahead of them, leans into turns and glides over bumps.
   */
  private follow(
    dt: number,
    feet: THREE.Vector3,
    ride: Realm['ride'] | null,
    run: number,
    { drop, tall, side, calm }: { drop: number; tall: boolean; side: number; calm: boolean },
  ) {
    const { drift, seen } = this,
      fresh = Number.isNaN(seen.x),
      spring = (from: number, to: number, key: keyof typeof drift, time: number) => {
        // A spring that never overshoots, and gives the same answer at any frame rate.
        const w = 2 / time,
          x = w * dt,
          e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x),
          gap = from - to,
          t = (drift[key] + w * gap) * dt;
        drift[key] = (drift[key] - w * t) * e;
        return to + (gap + t) * e;
      };
    this.idle += dt;
    this.hurry += (run - this.hurry) * Math.min(1, dt * 1.8);
    if (this.idle > 1.6 && this.speed > 1) {
      const off = near(this.yaw, this.turn);
      if (Math.abs(off) < 2.4) this.yaw = spring(this.yaw, this.yaw + off, 'yaw', ride ? 0.95 : 1.25);
      this.pitch += ((ride ? 0.2 : 0.11) - this.pitch) * Math.min(1, dt * 0.6);
    } else {
      this.yaw += drift.yaw * dt; // let a turn run out, not stop dead
      drift.yaw *= Math.max(0, 1 - dt * 6);
    }
    const lead = ride ? 0 : Math.min(1.1, this.speed * 0.07),
      x = feet.x + Math.sin(this.turn) * lead,
      z = feet.z + Math.cos(this.turn) * lead;
    if (fresh || Math.hypot(x - seen.x, z - seen.z) > 30) {
      if (fresh) seen.set(x, feet.y, z);
      else seen.set(x, seen.y, z); // round the far side of the world
      drift.x = drift.z = 0;
      if (fresh) drift.y = drift.yaw = drift.back = 0;
    }
    seen.set(
      spring(seen.x, x, 'x', ride ? 0.12 : 0.2),
      spring(seen.y, feet.y, 'y', ride ? 0.55 : 0.34),
      spring(seen.z, z, 'z', ride ? 0.12 : 0.2),
    );
    const far = (ride ? ride.back : 7.4) * (tall ? 1.22 : 1) + this.hurry * (ride ? 6 : 1.8),
      cos = Math.cos(this.pitch),
      dir = new THREE.Vector3(-Math.sin(this.yaw) * cos, Math.sin(this.pitch), -Math.cos(this.yaw) * cos),
      aside = ride ? ride.aside : tall ? 0 : 0.85,
      head = new THREE.Vector3(
        seen.x - Math.cos(this.yaw) * aside,
        seen.y + SIZE * (ride ? 1.05 : 0.9),
        seen.z + Math.sin(this.yaw) * aside,
      );
    let clear = far;
    const things = ride?.flies ? this.realm.bounds : this.realm.solids;
    for (let d = 1.2; d <= far; d += 0.4)
      if (
        things.inside(head.x + dir.x * d, head.z + dir.z * d, 0.45) ||
        this.realm.walled?.(head.x + dir.x * d, head.y + dir.y * d, head.z + dir.z * d)
      ) {
        clear = Math.max(1.8, d - 0.6);
        break;
      }
    if (!this.back) this.back = clear;
    this.back = spring(this.back, clear, 'back', clear < this.back - 0.5 ? 0.22 : 0.8);
    const eye = this.eye.copy(head).addScaledVector(dir, this.back);
    // Stay above the sand, looking at a stretch of it so that the camera rises before it has to.
    let low = 0; // the surface, where there is water
    for (const [a, b] of [
      [0, 0],
      [1.6, 0],
      [-1.6, 0],
      [0, 1.6],
      [0, -1.6],
    ])
      low = Math.max(low, this.realm.height(eye.x + a, eye.z + b));
    for (const t of [0.35, 0.65]) {
      const h = this.realm.height(head.x + (eye.x - head.x) * t, head.z + (eye.z - head.z) * t) + (ride ? 1.2 : 0.5);
      low = Math.max(low, Math.min(low + 4, head.y + (h - head.y) / t) - (ride ? 2.2 : 0.9));
    }
    const least = low + (ride ? 2.2 : 0.9),
      over = eye.y - least,
      soft = 1.6;
    eye.y = over > soft ? eye.y : least + soft * Math.exp(Math.min(0, over - soft) / soft); // eases up to the limit
    this.aim.copy(head).addScaledVector(dir, -16);
    this.aim.y += ride ? 0.6 : 0.35;
    const c = this.ground.camera,
      t = this.ground.uniforms.uTime.value as number,
      live = calm ? 0 : 1,
      turning = near(this.yaw, this.turn),
      lean = Math.max(-1, Math.min(1, turning)) * Math.min(1, this.speed / (ride?.pace ?? RUN)) * -0.045 * live;
    this.bank += (lean - this.bank) * Math.min(1, dt * 1.6);
    c.fov = (tall ? 60 : 47) + live * this.hurry * 6;
    c.position.copy(eye);
    // Held by hand, just barely.
    const shake = live * (0.012 + 0.03 * this.hurry * (ride ? 1.6 : 0.6));
    c.position.x += Math.sin(t * 0.71) * shake;
    c.position.y += (Math.sin(t * 0.93 + 1) + 0.4 * Math.sin(t * 2.3)) * shake + drop * 58;
    c.up.set(Math.sin(this.bank) * -Math.cos(this.yaw), Math.cos(this.bank), Math.sin(this.bank) * Math.sin(this.yaw));
    c.lookAt(this.aim.x, this.aim.y - drop * 26, this.aim.z);
    c.setViewOffset(
      innerWidth,
      innerHeight,
      tall ? 0 : side * innerWidth,
      tall ? side * -1.2 * innerHeight : 0,
      innerWidth,
      innerHeight,
    );
    c.updateMatrixWorld();
    const u = this.ground.uniforms;
    u.uYaw.value = Math.atan2(c.position.x - this.aim.x, c.position.z - this.aim.z);
    // Mist gathers at the far side of the world, where one edge meets the other.
    const r = Math.hypot(this.at.x, this.at.z),
      k = Math.min(1, Math.max(0, (r - this.realm.rim + 62) / 58));
    u.uFog.value = this.ground.mist + k * k * 0.075;
  }
}
