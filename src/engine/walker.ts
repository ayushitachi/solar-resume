// The visitor on foot: where they are, the camera behind them, and the keys, mouse and touches that move them.
import * as THREE from 'three';
import { explorer, Pose, Shades, Troupe } from './crowd';
import { type Forest, LEVEL, RIM } from './forest';
import type { Ground } from './ground';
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
  readonly at = new THREE.Vector3(0, LEVEL, 0);
  /** Which way the camera looks, and which way the visitor faces. 0 is north. */
  yaw = 0;
  pitch = 0.17;
  turn = 0;
  /** Set once the visitor has moved by themselves since they last arrived somewhere. */
  roaming = false;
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
  private body: Troupe;
  private shade: Shades;
  private pad: HTMLElement;
  private eye = new THREE.Vector3();
  private aim = new THREE.Vector3();

  constructor(
    private ground: Ground,
    private forest: Forest,
    LAND: string,
  ) {
    this.body = new Troupe(ground, LAND, explorer(), SIZE, [{ tint: C('#e9e4da'), trim: C('#e8923c') }]);
    this.shade = new Shades(ground, 1);
    this.pad = document.getElementById('stick')!;
  }

  /** Stand here, looking at something. */
  put(x: number, z: number, look: { x: number; z: number }) {
    const p = { x, z };
    this.forest.solids.clear(p, 0.7);
    this.at.set(p.x, this.forest.height(p.x, p.z), p.z);
    this.turn = Math.atan2(look.x - p.x, look.z - p.z);
    this.yaw = this.turn;
    this.pitch = 0.1;
    this.lift = this.at.y;
    this.speed = this.gait = 0;
    this.goal = null;
    this.roaming = false;
    this.idle = 9;
    this.halt();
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
    for (let t = 2; t < 140; t += 0.6) {
      ray.at(t, p);
      if (p.y > this.forest.height(p.x, p.z)) continue;
      if (!this.forest.wet(p.x, p.z)) this.goal = { x: p.x, z: p.z, near: 0.8 };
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
    this.speed += (want - this.speed) * Math.min(1, dt * (want > this.speed ? 5 : 9));
    if (this.speed < 0.05) this.speed = 0;
    this.turn += near(this.turn, way) * Math.min(1, dt * 11);
    if (this.speed) {
      const v = this.speed * dt,
        from = { x: this.at.x, z: this.at.z },
        p = { x: from.x + Math.sin(this.turn) * v, z: from.z + Math.cos(this.turn) * v };
      this.forest.solids.clear(p, 0.7);
      if (this.forest.wet(p.x, p.z)) {
        // Slide along the shore if one direction is still dry.
        if (!this.forest.wet(p.x, from.z)) p.z = from.z;
        else if (!this.forest.wet(from.x, p.z)) p.x = from.x;
        else Object.assign(p, from);
      }
      if (this.goal && Math.hypot(p.x - from.x, p.z - from.z) < v * 0.3) this.lost += dt;
      this.at.x = p.x;
      this.at.z = p.z;
      const r = Math.hypot(p.x, p.z);
      if (r > RIM) {
        // The far side of the world: carry on in the same direction from the opposite edge.
        const k = -(RIM - 1.5) / r;
        const dx = p.x * k - p.x,
          dz = p.z * k - p.z;
        this.at.x += dx;
        this.at.z += dz;
        this.eye.x += dx;
        this.eye.z += dz;
        this.goal = null;
        this.onRound?.();
      }
    }
    const y = this.forest.height(this.at.x, this.at.z);
    this.at.y += (y - this.at.y) * Math.min(1, dt * 16);
    const run = Math.max(0, (this.speed - WALK) / (RUN - WALK));
    this.gait += (Math.min(1, this.speed / WALK) * (0.85 + run * 0.35) - this.gait) * Math.min(1, dt * 9);
    this.stride += (this.speed * dt * (2.1 - run * 0.65)) / (SIZE * 0.5);
    this.body.set(0, this.at.x, this.at.y, this.at.z, this.turn, this.stride, this.gait, Pose.Idle, SIZE);
    this.body.send();
    this.shade.set(0, this.at.x, this.at.y, this.at.z, 0.85);
    this.shade.send();
    this.forest.crowd.guest.copy(this.at);

    // The camera swings round behind by itself, unless someone is looking around.
    this.idle += dt;
    if (this.idle > 1.4 && this.speed > 1) {
      const off = near(this.yaw, this.turn);
      if (Math.abs(off) < 2.4) this.yaw += off * Math.min(1, dt * 1.3 * Math.min(1, this.speed / WALK));
      this.pitch += (0.15 - this.pitch) * Math.min(1, dt * 0.7);
    }
    this.lift += (this.at.y - this.lift) * Math.min(1, dt * 7);
    const far = (tall ? 10.5 : 8.6) + run * 1.6,
      cos = Math.cos(this.pitch),
      dir = new THREE.Vector3(-Math.sin(this.yaw) * cos, Math.sin(this.pitch), -Math.cos(this.yaw) * cos),
      head = new THREE.Vector3(this.at.x, this.lift + SIZE * 1.12, this.at.z);
    let clear = far;
    for (let d = 1.2; d <= far; d += 0.4)
      if (this.forest.solids.inside(head.x + dir.x * d, head.z + dir.z * d, 0.35)) {
        clear = Math.max(1.6, d - 0.6);
        break;
      }
    this.back += (clear - this.back) * Math.min(1, dt * (clear < this.back ? 14 : 2.5));
    this.eye.copy(head).addScaledVector(dir, this.back);
    this.eye.y = Math.max(this.eye.y, this.forest.height(this.eye.x, this.eye.z) + 0.7, 0.1);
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
      k = Math.min(1, Math.max(0, (r - RIM + 62) / 58));
    u.uFog.value = 0.0062 + k * k * 0.075;
  }
}
