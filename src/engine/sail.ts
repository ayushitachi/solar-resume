// Boats that visitors steer: they ride the waves, heel in a turn and leave a wake.
import * as THREE from 'three';
import type { Ground } from './ground';
import { type Piece, ball, BODY, box, build, C, DARK, LIGHT, rod, SKIN, TRIM, V } from './models';
import type { Realm } from './realm';
import { Craft, type Going, Ride } from './ride';

/** A long hull that turns up at both ends. */
function hull(wide: number, deep: number, rise: number) {
  const g = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(wide, deep, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = Math.abs(p.getZ(i));
    p.setXYZ(i, p.getX(i) * (1 - z ** 6 * 0.3), p.getY(i) + z ** 3 * rise, p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
}
/** A sail full of wind: three corners, with a belly between them. */
function sail(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, belly: number) {
  const n = 10,
    p: number[] = [],
    at = (u: number, v: number) => {
      const q = a
        .clone()
        .multiplyScalar(1 - u - v)
        .addScaledVector(b, u)
        .addScaledVector(c, v);
      q.x += belly * 27 * u * v * (1 - u - v) * 0.6 + belly * 0.4 * Math.sin(Math.PI * Math.min(1, u + v));
      return q.toArray();
    };
  for (let i = 0; i < n; i++)
    for (let k = 0; k < n - i; k++) {
      p.push(...at(i / n, k / n), ...at((i + 1) / n, k / n), ...at(i / n, (k + 1) / n));
      if (k < n - i - 1) p.push(...at((i + 1) / n, k / n), ...at((i + 1) / n, (k + 1) / n), ...at(i / n, (k + 1) / n));
    }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
/** The visitor's ship: two sails, carved ends, and lamps along the rail. */
export function ship(): THREE.BufferGeometry {
  const deck = new THREE.CircleGeometry(1, 28)
      .rotateX(-Math.PI / 2)
      .scale(0.235, 1, 0.86)
      .translate(0, 0.03, 0),
    poop = new THREE.CylinderGeometry(0.2, 0.17, 0.16, 20, 1).scale(1, 1, 1.25).translate(0, 0.09, -0.66),
    out: Piece[] = [
      [hull(0.26, 0.3, 0.17).translate(0, 0.1, 0), BODY],
      [hull(0.268, 0.05, 0.17).translate(0, 0.112, 0), TRIM],
      [poop, BODY],
      [
        new THREE.CircleGeometry(1, 20)
          .rotateX(-Math.PI / 2)
          .scale(0.2, 1, 0.25)
          .translate(0, 0.172, -0.66),
        TRIM,
      ],
      [deck, DARK],
      // masts and yards
      [rod(V(0, -0.06, 0.2), V(0, 1.18, 0.14), 0.018, 0.01), DARK],
      [rod(V(0, -0.06, -0.42), V(0, 0.8, -0.47), 0.014, 0.008), DARK],
      [rod(V(-0.01, 0.2, 0.86), V(-0.01, 1.36, -0.3), 0.011, 0.007), DARK],
      [rod(V(-0.01, 0.2, -0.12), V(-0.01, 0.98, -0.82), 0.009, 0.006), DARK],
      [sail(V(0, 0.22, 0.84), V(0, 1.34, -0.28), V(0, 0.2, -0.16), 0.3), SKIN],
      [sail(V(0, 0.22, -0.14), V(0, 0.96, -0.8), V(0, 0.18, -0.66), 0.2), SKIN],
      // the carved prow and stern
      [rod(V(0, 0.24, 0.96), V(0, 0.5, 1.12), 0.034, 0.02), TRIM],
      [ball(0.045, 0.045, 0.05, 0, 0.52, 1.12, 8), TRIM],
      [box(0.12, 0.07, 0.14, 0.02, 0.07, 0.46), TRIM],
      [box(0.1, 0.09, 0.1, 0.05, 0.08, -0.12), BODY],
      ...[1, -1].flatMap((s): Piece[] => [
        [rod(V(s * 0.15, 0.2, -0.86), V(s * 0.17, 0.4, -0.93), 0.014, 0.01), TRIM],
        [ball(0.028, 0.038, 0.028, s * 0.17, 0.44, -0.93, 8), LIGHT],
      ]),
    ];
  for (const s of [1, -1])
    for (let i = 0; i < 6; i++) {
      const z = -0.62 + i * 0.24,
        x = s * 0.255 * Math.sqrt(1 - z * z);
      out.push([ball(0.013, 0.018, 0.013, x, 0.145 + Math.abs(z) ** 3 * 0.17, z, 6), LIGHT]);
    }
  return build(...out);
}
/** A rowing boat with its oars out, and a lamp hung over the front. */
export function skiff(): THREE.BufferGeometry {
  return build(
    [hull(0.27, 0.24, 0.17), BODY],
    [hull(0.28, 0.05, 0.17).translate(0, 0.014, 0), TRIM],
    [
      new THREE.CircleGeometry(1, 24)
        .rotateX(-Math.PI / 2)
        .scale(0.25, 1, 0.84)
        .translate(0, -0.05, 0),
      SKIN,
    ],
    ...[-0.62, -0.05, 0.4].map((z): Piece => [box(0.5 - Math.abs(z) * 0.22, 0.025, 0.1, 0, 0.015, z), TRIM]),
    [rod(V(0, 0.15, 0.96), V(0, 0.62, 1.04), 0.016, 0.01), DARK],
    [rod(V(0, 0.61, 1.04), V(0, 0.58, 1.2), 0.01), DARK],
    [ball(0.055, 0.075, 0.055, 0, 0.49, 1.2, 8), LIGHT],
    [rod(V(0, 0.15, -0.95), V(0, 0.3, -1.03), 0.024, 0.014), TRIM],
    ...[1, -1].flatMap((s): Piece[] => [
      [rod(V(s * 0.12, 0.1, -0.1), V(s * 0.66, -0.06, 0.02), 0.014, 0.012), SKIN],
      [box(0.2, 0.015, 0.07, s * 0.72, -0.075, 0.03), SKIN],
    ]),
  );
}

export interface Rig {
  /** What it looks like: a model with two colours, or something that draws itself. */
  model?: THREE.BufferGeometry;
  tint?: string;
  trim?: string;
  craft?: Pick<Craft, 'go' | 'set' | 'at'>;
  size: number;
  /** Where the visitor stands, measured on the model. */
  seat: THREE.Vector3;
  pace: number;
  rush: number;
  agile: number;
  back: number;
  /** Moves the picture sideways, so that a sail doesn't hide what is ahead. */
  aside?: number;
  /** How far it turns away from someone it stops beside. */
  berth?: number;
  /** How far it sits above the water, for its size. */
  low?: number;
  /** How far behind its middle the wake begins, for its size. */
  stern?: number;
  reach: number;
  stop: number;
}
const WAKE = 8;
export class Boat extends Ride {
  readonly pace: number;
  readonly rush: number;
  readonly agile: number;
  readonly back: number;
  readonly reach: number;
  readonly stop: number;
  readonly room: number;
  override readonly aside: number;
  override readonly berth: number;
  override readonly leave = true;
  readonly craft: Pick<Craft, 'go' | 'set' | 'at'>;
  private heel = 0;
  private wake: THREE.Vector2[] = [];
  private level = NaN;
  private last: Going = { x: 0, z: 0, turn: 0, speed: 0, lean: 0 };

  constructor(
    realm: Realm,
    private ground: Ground,
    LAND: string,
    private rig: Rig,
  ) {
    super(realm);
    this.pace = rig.pace;
    this.rush = rig.rush;
    this.agile = rig.agile;
    this.back = rig.back;
    this.aside = rig.aside ?? 0;
    this.berth = rig.berth ?? 0;
    this.reach = rig.reach;
    this.stop = rig.stop;
    this.room = rig.size * 0.55;
    this.craft =
      rig.craft ??
      new Craft(
        ground,
        LAND,
        rig.model!,
        C(rig.tint!),
        C(rig.trim!),
        rig.size,
        // cloth that shakes a little in the wind, and oars that pull
        `if (abs(q.x) > .29 && q.z < .3){ q.z += sin(uTime * 3.2) * .16 * uGo; q.y += max(cos(uTime * 3.2), 0.) * .10 * uGo; } if (abs(aR.x - 1.) < .1) q.x += sin(q.y * 9. + q.z * 5. - uTime * 5.) * .012 * (1. + uGo);`,
      );
  }
  put(x: number, z: number, turn: number) {
    this.wake = Array.from(
      { length: WAKE },
      (_, i) => new THREE.Vector2(x - Math.sin(turn) * (7 + i * 5), z - Math.cos(turn) * (7 + i * 5)),
    );
    this.level = NaN;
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
    const { realm, rig, wake } = this,
      sin = Math.sin(go.turn),
      cos = Math.cos(go.turn),
      half = rig.size * 0.7,
      front = realm.height(go.x + sin * half, go.z + cos * half),
      rear = realm.height(go.x - sin * half, go.z - cos * half),
      left = realm.height(go.x + cos * 3, go.z - sin * 3),
      right = realm.height(go.x - cos * 3, go.z + sin * 3),
      y = (front + rear) / 2,
      fast = go.speed / this.rush;
    this.level = Number.isNaN(this.level) ? y : this.level + (y - this.level) * Math.min(1, dt * 6);
    this.heel += (go.lean * 0.2 - this.heel) * Math.min(1, dt * 2);
    this.craft.go.value = fast;
    this.craft.set(
      go.x,
      this.level + rig.size * (rig.low ?? 0),
      go.z,
      go.turn,
      Math.atan2(rear - front, half * 2) * 0.8 - fast * 0.05,
      Math.atan2(left - right, 6) * 0.5 + this.heel,
    );
    this.craft.at(rig.seat, this.seat);
    // The wake: a few points of where the stern has been.
    const stern = { x: go.x - sin * rig.size * (rig.stern ?? 0.8), z: go.z - cos * rig.size * (rig.stern ?? 0.8) };
    wake[0].set(stern.x, stern.z);
    if (wake[1].distanceTo(wake[0]) > 5) {
      const last = wake.pop()!;
      wake.unshift(last.set(stern.x, stern.z));
    }
    (this.ground.uniforms.uBody.value as THREE.Vector4[]).forEach((b, i) => {
      const w = wake[Math.min(WAKE - 1, i)];
      b.set(w.x, w.y, i, Math.min(1, go.speed / this.pace) ** 2);
    });
  }
}
/** The wake that a boat leaves, for the water to draw. Needs uBody. */
export const WAKE_GLSL = /* glsl */ `
uniform vec4 uBody[${WAKE}];
float wake(vec2 p){
  vec2 m = p - uBody[2].xy; if (dot(m, m) > 1600.) return 0.; float foam = 0.;
  for (int i = 0; i < ${WAKE - 1}; i++){ vec2 a = uBody[i].xy, d = uBody[i + 1].xy - a; float L = dot(d, d); if (L < .01) continue; float t = clamp(dot(p - a, d) / L, 0., 1.), raw = dot(p - a, d) / L, k = (float(i) + t) / ${WAKE}., off = length(p - a - d * t); if (raw < -.04 || raw > 1.04) continue; float wide = 1.2 + k * 9.;
    foam = max(foam, (exp(-square((off - wide) / (.35 + k * 1.3))) + .55 * smoothstep(wide, 0., off)) * (1. - k)); }
  return foam * uBody[0].w;
}
`;
