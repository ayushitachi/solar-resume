// The boat that crosses Kōrero's water: planks, a lamp on the bow, and one long oar over the stern.
import * as THREE from 'three';
import { type Cloth, Figures, Rig } from './figure';
import type { Ground } from './ground';
import { GROTTO_THINGS, LEVEL } from './grotto';
import { C } from './models';
import type { Realm } from './realm';
import { type Going, Ride } from './ride';

/** Where things are on a boat whose half length is 1: the lamp, and the feet of whoever holds the oar. */
const LAMP = [0.42, 1.2],
  STERN = [0.004, -0.46];
/** How high the boat rides, for its size. */
const HIGH = 0.06;
const WAKE = 8;

/** Any number of boats. They are drawn, rocked and rowed here, and moved by whoever owns them. */
export class Skiffs {
  private figures: Figures;
  constructor(
    private ground: Ground,
    LAND: string,
    looks: Cloth[],
    near: number,
  ) {
    this.figures = new Figures(ground, LAND, 'korero-skiff', looks, {
      rig: Rig.Still,
      near,
      fragment: GROTTO_THINGS,
      defines: { MATTER: 2, MOSSY: '0.', AFLOAT: 1 },
    });
  }
  /** Put one on the water, and say where its lamp and its helm are. */
  set(i: number, x: number, z: number, turn: number, size: number, heel: number, lift: number, out: Aboard) {
    const time = this.ground.uniforms.uTime.value as number,
      own = i * 2.4 + 1,
      y = LEVEL + size * HIGH + Math.sin(time * 0.9 + own) * 0.03,
      pitch = lift + Math.sin(time * 0.7 + own * 3) * 0.011,
      roll = heel + Math.sin(time * 0.83 + own * 5) * 0.018,
      sin = Math.sin(turn),
      cos = Math.cos(turn),
      at = (v: THREE.Vector3, [up, along]: number[]) =>
        v.set(x + sin * along * size, y + (up + along * pitch) * size, z + cos * along * size);
    this.figures.set(i, x, y, z, turn, pitch, size, 2, roll);
    at(out.lamp, LAMP);
    at(out.helm, STERN);
  }
  send() {
    this.figures.send();
  }
}
export interface Aboard {
  lamp: THREE.Vector3;
  helm: THREE.Vector3;
}

/** The visitor's own. */
export class Skiff extends Ride {
  readonly pace = 11;
  readonly rush = 25;
  readonly agile = 1.25;
  readonly back = 14;
  readonly reach = 40;
  readonly stop = 44;
  readonly size = 5.8;
  readonly room = this.size * 0.55;
  override readonly leave = true;
  readonly lamp = new THREE.Vector3();
  private aboard: Aboard = { lamp: this.lamp, helm: this.seat };
  private boat: Skiffs;
  private heel = 0;
  private wake: THREE.Vector2[] = [];
  private last: Going = { x: 0, z: 0, turn: 0, speed: 0, lean: 0 };

  constructor(
    realm: Realm,
    private ground: Ground,
    LAND: string,
  ) {
    super(realm);
    this.boat = new Skiffs(ground, LAND, [{ tint: C('#86664a'), trim: C('#d2924a') }], 200);
  }
  put(x: number, z: number, turn: number) {
    this.wake = Array.from(
      { length: WAKE },
      (_, i) => new THREE.Vector2(x - Math.sin(turn) * (7 + i * 5), z - Math.cos(turn) * (7 + i * 5)),
    );
    this.heel = 0;
    this.update(0, { x, z, turn, speed: 0, lean: 0 }, true);
  }
  shift(dx: number, dz: number) {
    for (const w of this.wake) w.set(w.x + dx, w.y + dz);
  }
  update(dt: number, now: Going, ridden: boolean) {
    // Left alone, it stays where it was, rocking a little.
    if (ridden) this.last = now;
    const go = ridden ? now : Object.assign(this.last, { speed: 0, lean: 0 });
    this.heel += (go.lean * 0.13 - this.heel) * Math.min(1, dt * 2);
    this.boat.set(0, go.x, go.z, go.turn, this.size, this.heel, (go.speed / this.rush) * 0.05, this.aboard);
    this.boat.send();
    // The wake: a few points of where the stern has been.
    const { wake } = this,
      behind = this.size * 0.55,
      x = go.x - Math.sin(go.turn) * behind,
      z = go.z - Math.cos(go.turn) * behind;
    wake[0].set(x, z);
    if (Math.hypot(wake[1].x - x, wake[1].y - z) > 5) wake.unshift(wake.pop()!.set(x, z));
    (this.ground.uniforms.uBody.value as THREE.Vector4[]).forEach((b, i) =>
      b.set(wake[i].x, wake[i].y, i, Math.min(1, go.speed / this.pace) ** 2),
    );
  }
}
