// Things that fly with the visitor on their back. They keep a steady height over whatever is below, so the visitor only
// has to steer.
import * as THREE from 'three';
import type { Ground } from './ground';
import { ball, BODY, box, build, C, DARK, LIGHT, LIMB, type Piece, rod, SKIN, TRIM, V } from './models';
import type { Realm } from './realm';
import { Craft, type Going, Ride } from './ride';

/** A flat shape through a list of points, given as [x, y, z]. */
function sheet(...points: number[][]): THREE.BufferGeometry {
  const p: number[] = [];
  for (let i = 1; i + 1 < points.length; i++) p.push(...points[0], ...points[i], ...points[i + 1]);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** An Andean condor: black, with white on the wings and a white ruff. Its long feathers spread like fingers. */
export function condor() {
  const out: Piece[] = [
    [ball(0.16, 0.15, 0.46, 0, 0, 0, 14), BODY],
    [ball(0.13, 0.11, 0.09, 0, 0.05, 0.42, 10), TRIM],
    [rod(V(0, 0.05, 0.44), V(0, 0.09, 0.62), 0.05, 0.045, 8), SKIN],
    [ball(0.058, 0.058, 0.08, 0, 0.1, 0.65, 10), SKIN],
    [rod(V(0, 0.1, 0.71), V(0, 0.065, 0.8), 0.028, 0.008, 6), TRIM],
    [ball(0.012, 0.014, 0.012, 0.052, 0.12, 0.68, 6), DARK],
    [ball(0.012, 0.014, 0.012, -0.052, 0.12, 0.68, 6), DARK],
    [sheet([-0.1, 0, -0.36], [0.1, 0, -0.36], [0.2, -0.01, -0.78], [0, -0.01, -0.84], [-0.2, -0.01, -0.78]), BODY],
    // a blanket to sit on
    [ball(0.18, 0.05, 0.16, 0, 0.125, 0.02, 10), TRIM],
  ];
  for (const s of [1, -1]) {
    // LIMB pieces are the ones that beat, the further out the more
    out.push(
      [
        sheet(
          [s * 0.1, 0.04, 0.3],
          [s * 0.75, 0.06, 0.36],
          [s * 1.25, 0.05, 0.22],
          [s * 1.2, 0.03, -0.1],
          [s * 0.7, 0.02, -0.26],
          [s * 0.1, 0, -0.3],
        ),
        LIMB,
        1,
      ],
      [
        sheet(
          [s * 0.24, 0.055, 0.0],
          [s * 1.12, 0.06, 0.06],
          [s * 1.16, 0.045, -0.09],
          [s * 0.7, 0.035, -0.23],
          [s * 0.24, 0.03, -0.25],
        ),
        8,
        1,
      ],
    );
    for (let i = 0; i < 6; i++) {
      const a = 0.28 - i * 0.2,
        x = s * (1.18 + Math.sin(i * 0.5) * 0.02),
        z = 0.2 - i * 0.055,
        L = 0.52 - i * 0.045;
      out.push([
        sheet(
          [x, 0.05, z + 0.028],
          [x + s * Math.cos(a) * L, 0.09 - i * 0.005, z + Math.sin(a) * L * 0.6 + 0.012],
          [x + s * Math.cos(a) * L, 0.09 - i * 0.005, z + Math.sin(a) * L * 0.6 - 0.02],
          [x, 0.045, z - 0.035],
        ),
        LIMB,
        1,
      ]);
    }
  }
  return build(...out);
}

/** A crane folded from one sheet of paper. */
export function crane() {
  const out: Piece[] = [
    // body: a folded keel
    [sheet([0, 0.1, 0.42], [0.2, 0.02, 0], [0, -0.16, 0.05]), BODY],
    [sheet([0, 0.1, 0.42], [-0.2, 0.02, 0], [0, -0.16, 0.05]), BODY],
    [sheet([0, 0.1, -0.42], [0.2, 0.02, 0], [0, -0.16, -0.05]), BODY],
    [sheet([0, 0.1, -0.42], [-0.2, 0.02, 0], [0, -0.16, -0.05]), BODY],
    [sheet([0, 0.1, 0.42], [0.2, 0.02, 0], [0, 0.1, -0.42], [-0.2, 0.02, 0]), TRIM],
    // neck and head
    [sheet([0.045, 0.02, 0.26], [0, 0.72, 0.86], [0, -0.02, 0.4]), BODY],
    [sheet([-0.045, 0.02, 0.26], [0, 0.72, 0.86], [0, -0.02, 0.4]), BODY],
    [sheet([0, 0.74, 0.86], [0.03, 0.64, 0.82], [0, 0.6, 1.12]), TRIM],
    [sheet([0, 0.74, 0.86], [-0.03, 0.64, 0.82], [0, 0.6, 1.12]), TRIM],
    // tail
    [sheet([0.045, 0.02, -0.26], [0, 0.62, -1.02], [0, -0.02, -0.4]), BODY],
    [sheet([-0.045, 0.02, -0.26], [0, 0.62, -1.02], [0, -0.02, -0.4]), BODY],
  ];
  for (const s of [1, -1])
    out.push(
      [
        sheet([s * 0.06, 0.09, 0.32], [s * 0.75, 0.16, 0.22], [s * 0.72, 0.13, -0.18], [s * 0.06, 0.07, -0.32]),
        LIMB,
        1,
      ],
      [sheet([s * 0.75, 0.16, 0.22], [s * 1.55, 0.12, -0.12], [s * 0.72, 0.13, -0.18]), LIMB, 1],
      [
        sheet(
          [s * 0.12, 0.1, 0.05],
          [s * 0.72, 0.165, 0.03],
          [s * 1.4, 0.135, -0.1],
          [s * 0.7, 0.145, -0.04],
          [s * 0.12, 0.09, -0.02],
        ),
        8,
        1,
      ],
    );
  return build(...out);
}

/** A manta ray: wide wings that taper to a point, two horns, and a long tail. */
export function manta() {
  const out: Piece[] = [
    [ball(0.3, 0.095, 0.5, 0, 0, 0, 16), BODY],
    [ball(0.27, 0.08, 0.44, 0, -0.03, 0.03, 14), TRIM],
    [rod(V(0, 0.01, -0.4), V(0, 0.03, -1.5), 0.03, 0.006, 6), BODY],
    [sheet([0, 0.05, -0.36], [0, 0.17, -0.55], [0, 0.03, -0.58]), BODY],
    [ball(0.14, 0.03, 0.12, 0, 0.09, 0.05, 10), SKIN],
  ];
  for (const s of [1, -1]) {
    out.push(
      [rod(V(s * 0.17, -0.01, 0.42), V(s * 0.12, -0.05, 0.68), 0.05, 0.02, 6), BODY],
      [ball(0.018, 0.022, 0.022, s * 0.285, 0.03, 0.26, 6), DARK],
    );
    // Each wing is a row of strips, so that it curls as it beats.
    const edge = (t: number, back: boolean) => [
      s * (0.16 + t * 1.2),
      0.05 * (1 - t) - 0.01,
      back ? -0.36 + t * 0.12 - Math.sin(t * 3.1) * 0.02 : 0.4 - t * t * 0.62 + t * 0.06,
    ];
    for (let i = 0; i < 7; i++) {
      const a = i / 7,
        b = (i + 1) / 7;
      out.push([sheet(edge(a, false), edge(b, false), edge(b, true), edge(a, true)), LIMB, 1]);
    }
    out.push([sheet([s * 0.3, 0.07, 0.3], [s * 0.62, 0.052, 0.24], [s * 0.36, 0.066, 0.17]), 8, 1]);
  }
  return build(...out);
}

/** A record, with a label in the middle to stand on. */
export function disc() {
  const out: Piece[] = [
    [new THREE.CylinderGeometry(1, 1, 0.045, 56), BODY],
    [new THREE.TorusGeometry(1, 0.026, 6, 56).rotateX(Math.PI / 2), LIGHT],
    [new THREE.CylinderGeometry(0.34, 0.34, 0.06, 30), TRIM],
    [new THREE.CylinderGeometry(0.05, 0.05, 0.075, 12), SKIN],
    [box(0.2, 0.064, 0.05, 0.19, 0, 0), SKIN],
    [new THREE.ConeGeometry(0.5, 0.24, 28, 1, true).rotateX(Math.PI).translate(0, -0.14, 0), TRIM],
  ];
  for (const r of [0.5, 0.64, 0.78, 0.9])
    out.push([new THREE.TorusGeometry(r, 0.007, 4, 48).rotateX(Math.PI / 2).translate(0, 0.024, 0), DARK]);
  // A streak of light on the grooves shows that it turns.
  for (const a of [0.4, 3.5])
    out.push([new THREE.RingGeometry(0.4, 0.95, 6, 1, a, 0.16).rotateX(-Math.PI / 2).translate(0, 0.029, 0), SKIN]);
  return build(...out);
}

/** A long silver dragon with leather wings and a ridge of plates down its back. */
export function dragon() {
  const spine = new THREE.CatmullRomCurve3([
      V(0, 0.1, 1.0),
      V(0, 0.17, 0.78),
      V(0, 0.04, 0.45),
      V(0, 0, 0.1),
      V(0, 0, -0.3),
      V(0, 0.04, -0.8),
      V(0, 0.0, -1.3),
      V(0, 0.08, -1.75),
    ]),
    thick = (t: number) => 0.045 + 0.105 * Math.exp(-(((t - 0.36) / 0.17) ** 2)) - Math.max(0, t - 0.55) * 0.075,
    out: Piece[] = [];
  for (let i = 0; i < 22; i++) {
    const a = i / 22,
      b = (i + 1) / 22;
    out.push([rod(spine.getPointAt(a), spine.getPointAt(b), thick(a), thick(b), 9), BODY]);
    if (i > 1) {
      const p = spine.getPointAt(a),
        r = thick(a);
      out.push([
        sheet(
          [0, p.y + r * 0.8, p.z + 0.05],
          [0, p.y + r + 0.035 + r * 0.35, p.z - 0.05],
          [0, p.y + r * 0.8, p.z - 0.05],
        ),
        TRIM,
      ]);
    }
  }
  out.push(
    [ball(0.068, 0.058, 0.1, 0, 0.12, 1.03, 10), BODY],
    [rod(V(0, 0.115, 1.06), V(0, 0.085, 1.24), 0.05, 0.026, 8), BODY],
    [rod(V(0, 0.07, 1.05), V(0, 0.04, 1.2), 0.03, 0.014, 6), TRIM],
    [sheet([0, 0.08, -1.7], [0.12, 0.08, -1.86], [0, 0.09, -2.04], [-0.12, 0.08, -1.86]), TRIM],
    [ball(0.1, 0.03, 0.12, 0, 0.145, 0.06, 8), DARK],
  );
  for (const s of [1, -1]) {
    out.push(
      [rod(V(s * 0.04, 0.16, 0.99), V(s * 0.1, 0.27, 0.76), 0.02, 0.004, 6), TRIM],
      [rod(V(s * 0.05, 0.13, 0.97), V(s * 0.13, 0.15, 0.82), 0.014, 0.003, 5), TRIM],
      [ball(0.014, 0.013, 0.018, s * 0.055, 0.145, 1.08, 6), LIGHT],
      [rod(V(s * 0.09, -0.06, -0.2), V(s * 0.14, -0.13, -0.5), 0.045, 0.02, 6), BODY],
      [rod(V(s * 0.08, -0.05, 0.28), V(s * 0.12, -0.15, 0.12), 0.035, 0.016, 6), BODY],
    );
    // Four long fingers hold each wing open, with the skin hung between them.
    const root = [s * 0.1, 0.08, 0.26],
      wrist = [s * 0.62, 0.13, 0.42],
      tips = [
        [s * 1.6, 0.1, 0.16],
        [s * 1.42, 0.07, -0.24],
        [s * 1.02, 0.05, -0.46],
        [s * 0.5, 0.03, -0.5],
        [s * 0.1, 0.02, -0.4],
      ],
      dip = (a: number[], b: number[]) => a.map((v, i) => ((v + b[i]) / 2) * 0.86 + wrist[i] * 0.14);
    out.push([sheet(root, wrist, tips[3], tips[4]), LIMB, 1]);
    for (let i = 0; i < 3; i++) out.push([sheet(wrist, tips[i], dip(tips[i], tips[i + 1]), tips[i + 1]), LIMB, 1]);
    const bone = (a: number[], b: number[], r: number) =>
      out.push([
        rod(V(...(a as [number, number, number])), V(...(b as [number, number, number])), r, r * 0.4, 5),
        8,
        1,
      ]);
    bone(root, wrist, 0.036);
    for (const t of tips.slice(0, 4)) bone(wrist, t, 0.022);
  }
  return build(...out);
}

export interface Wings {
  model: THREE.BufferGeometry;
  tint: string;
  trim: string;
  /** Paper that glows from within. */
  shine?: number;
  size: number;
  /** Where the visitor sits, measured on the model. */
  seat: THREE.Vector3;
  /** Turns round and round, in radians a second, instead of beating wings. */
  spin?: number;
  /** How high it flies above what is below. */
  high: number;
  /** It never goes lower than this. */
  least: number;
  pace: number;
  rush: number;
  /** Beats a second, and how much of the time it only glides. */
  beat: number;
  glide: number;
  back: number;
  reach: number;
  stop: number;
}
export class Flyer extends Ride {
  readonly pace: number;
  readonly rush: number;
  readonly agile = 1.15;
  readonly back: number;
  readonly reach: number;
  readonly stop: number;
  readonly room: number;
  override readonly flies = true;
  override readonly leave = true;
  readonly craft: Craft;
  private y = NaN;
  private climb = 0;
  private roll = 0;
  private phase = 0;
  private flap = { value: 0 };

  constructor(
    realm: Realm,
    ground: Ground,
    LAND: string,
    private wings: Wings,
  ) {
    super(realm);
    this.pace = wings.pace;
    this.rush = wings.rush;
    this.back = wings.back;
    this.reach = wings.reach;
    this.stop = wings.stop;
    this.room = wings.size * 0.8;
    this.craft = new Craft(
      ground,
      LAND,
      wings.model,
      C(wings.tint).multiplyScalar(wings.shine ?? 1),
      C(wings.trim),
      wings.size,
      // The wings bend as they beat. Material 8 is the band of colour on them.
      `${wings.spin ? `float a = uTime * ${wings.spin.toFixed(2)}, k = cos(a), l = sin(a); q.xz = mat2(k, l, -l, k) * q.xz; m.xz = mat2(k, l, -l, k) * m.xz; ` : ''}if (aR.y > .5){ float w = abs(q.x); q.y += uGo * (w * .34 + w * w * .22); q.x *= 1. - abs(uGo) * w * .10; } if (abs(aR.x - 8.) < .1) vRole = 2.; else if (abs(aR.x - 4.) < .1) vRole = 0.;`,
    );
  }
  put(x: number, z: number, turn: number) {
    this.y = NaN;
    this.climb = this.roll = 0;
    this.update(0, { x, z, turn, speed: 0, lean: 0 }, true);
  }
  update(dt: number, go: Going, ridden: boolean) {
    const { realm, wings } = this;
    if (!ridden && !Number.isNaN(this.y)) {
      // It comes down beside the visitor, and folds its wings a little.
      const at = this.craft.mesh.position,
        floor = realm.under(at.x, at.z) + wings.size * 0.17;
      this.y += (floor - this.y) * Math.min(1, dt * 1.6);
      this.flap.value += (-0.25 - this.flap.value) * Math.min(1, dt * 2);
      this.craft.go.value = this.flap.value;
      this.craft.set(at.x, this.y, at.z, this.craft.mesh.rotation.y, 0, 0);
      this.craft.at(wings.seat, this.seat);
      return;
    }
    // Look ahead, so that it is already climbing when a slope arrives.
    const sin = Math.sin(go.turn),
      cos = Math.cos(go.turn);
    let below = wings.least - wings.high;
    for (const d of [0, 14, 30, 50]) below = Math.max(below, realm.under(go.x + sin * d, go.z + cos * d) - d * 0.12);
    const want = below + wings.high,
      was = this.y;
    if (Number.isNaN(this.y)) this.y = want;
    this.y += (want - this.y) * Math.min(1, dt * (want > this.y ? 1.7 : 0.8));
    if (dt) this.climb += ((this.y - was) / dt - this.climb) * Math.min(1, dt * 3);
    this.roll += (go.lean * 0.62 - this.roll) * Math.min(1, dt * 2.4);
    // Beating hard to climb or hurry, and gliding the rest of the time.
    const effort = Math.max(
      1 - wings.glide,
      Math.min(1, this.climb * 0.12 + go.speed / this.rush - 0.25),
      go.speed < 3 ? 0.7 : 0,
    );
    this.phase += dt * wings.beat * 6.283 * (0.7 + effort * 0.5);
    this.flap.value += (Math.sin(this.phase) * effort + 0.12 - this.flap.value) * Math.min(1, dt * 9);
    this.craft.go.value = this.flap.value;
    this.craft.set(
      go.x,
      this.y - Math.sin(this.phase) * effort * wings.size * 0.05,
      go.z,
      go.turn,
      -Math.atan2(this.climb, Math.max(12, go.speed)) * 0.7,
      this.roll,
    );
    this.craft.at(wings.seat, this.seat);
  }
}
