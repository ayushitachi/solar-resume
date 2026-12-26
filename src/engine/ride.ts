// What carries the visitor on a world that is not explored on foot. The Walker steers, and a ride decides how that feels
// and what it looks like.
import * as THREE from 'three';
import type { Ground } from './ground';
import { beingFor } from './life';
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
  /** How far to the left of the picture it stays, in metres. */
  readonly aside: number = 0;
  /** How far it turns away from someone it stops beside. */
  readonly berth: number = 0;
  /** The visitor can also get off and walk. */
  readonly leave: boolean = false;
  /** It passes over people, so they need not step aside. */
  readonly flies: boolean = false;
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
  /** A current, or a slope, that carries it along. */
  pull?(p: { x: number; z: number }, dt: number): void;
  /** Is there something here it can't cross? */
  blocked: (x: number, z: number) => boolean = () => false;
}

/** One model that is moved and turned as a whole, lit like everything else that lives here. */
export class Craft {
  readonly mesh: THREE.Mesh;
  /** bend: GLSL that may move q, the point, and m, its normal. It can use time, aR for the material and uGo for speed. */
  readonly go = { value: 0 };
  constructor(
    ground: Ground,
    LAND: string,
    model: THREE.BufferGeometry,
    tint: THREE.Color,
    trim: THREE.Color,
    readonly size: number,
    bend = '',
  ) {
    const material = ground.material(
      {
        fragmentShader: beingFor(ground, LAND).fragmentShader,
        vertexShader:
          LAND +
          /* glsl */ `
attribute vec2 aR; uniform vec3 uTint, uTrim; uniform float uGo; varying vec3 vN, vW, vP, vTint, vTrim; varying float vRole, vId;
void main(){ vec3 q = position, m = normal; vRole = aR.x; vP = position; vId = .4; vTint = uTint; vTrim = uTrim; ${bend}
  vec4 w = modelMatrix * vec4(q, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * m); gl_Position = projectionMatrix * viewMatrix * w; }`,
      },
      { side: THREE.DoubleSide },
      ground.life.defs,
    );
    material.uniforms = { ...ground.uniforms, uTint: { value: tint }, uTrim: { value: trim }, uGo: this.go };
    this.mesh = new THREE.Mesh(model, material);
    this.mesh.frustumCulled = false;
    this.mesh.rotation.order = 'YXZ';
    this.mesh.scale.setScalar(size);
    ground.scene.add(this.mesh);
  }
  /** pitch: nose down. roll: right side down. */
  set(x: number, y: number, z: number, turn: number, pitch: number, roll: number) {
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(pitch, turn, roll);
  }
  /** Where a point of the model is now. */
  at(p: THREE.Vector3, out: THREE.Vector3) {
    this.mesh.updateMatrixWorld();
    return out.copy(p).applyMatrix4(this.mesh.matrixWorld);
  }
}
