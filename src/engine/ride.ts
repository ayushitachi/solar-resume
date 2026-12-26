// What carries the visitor on a world that is not explored on foot. The Walker steers, and a ride decides how that feels
// and what it looks like.
import * as THREE from 'three';
import type { Realm } from './realm';

/** What a ride needs to know each frame. */
export interface Going {
  /** Where the front of it is on the ground, and which way it heads. */
  x: number;
  z: number;
  turn: number;
  speed: number;
  /** How hard it is turning, from -1 to 1. */
  lean: number;
}
export abstract class Ride {
  /** Metres a second, at ease and in a hurry. */
  abstract readonly pace: number;
  abstract readonly rush: number;
  /** The sharpest turn, in radians a second. */
  abstract readonly agile: number;
  /** How much room it needs to get past things. */
  abstract readonly room: number;
  /** How far behind the visitor the camera stays, and how far away a landmark counts as found. */
  abstract readonly back: number;
  abstract readonly reach: number;
  /** The visitor can also get off and walk. */
  readonly leave: boolean = false;
  /** How far in front of a landmark it stops. */
  abstract readonly stop: number;
  /** Where the visitor is on it. */
  readonly seat = new THREE.Vector3();
  constructor(protected realm: Realm) {}
  /** Put it down somewhere, at rest. */
  abstract put(x: number, z: number, turn: number): void;
  /** Everything moved by this much at once, coming round the far side of the world. */
  shift?(dx: number, dz: number): void;
  /** ridden: false while it waits for the visitor to come back. */
  abstract update(dt: number, go: Going, ridden: boolean): void;
  /** Can it go here? */
  blocked: (x: number, z: number) => boolean = () => false;
}
