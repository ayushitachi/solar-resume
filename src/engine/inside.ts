// The secret: what is inside the black hole. Six strings of light hang from home down to a still sea, one for each world.
// Playing one wakes something that lives there. Once all six are awake they sing the way the visitor came, and when it is
// played back to them, the sky opens.
import * as THREE from 'three';
import type { World } from '../types';
import { STORY, STRINGS } from '../content/inside';
import * as LOOK from './deep';

type Uniform = THREE.IUniform;
interface Being {
  born: number;
  seen: number;
  voice: number;
  u: Record<string, Uniform>;
  meshes: THREE.Object3D[];
}
interface Cord {
  key: string;
  u: Record<string, Uniform>;
  /** The two ends on the screen, in pixels: at the water, and at the way in. */
  foot: THREE.Vector2;
  head: THREE.Vector2;
}
/** What the page does when something happens in here. */
export interface Hooks {
  /** New words. Either may be left as it was. */
  say(title: string | null, line: string | null): void;
  /** One of the beings sings its note. */
  sing(note: number, side: number): void;
  /** Something comes up out of the water. */
  surface(note: number): void;
  /** The sky opens. */
  open(): void;
  /** The string to play next, or null. */
  cue(key: string | null): void;
}

const EYE = 1.4; // how high above the water we float
const HOME_FAR = 60; // how far away the way in is
const RIM = 0.128;
const TOUCH = 6,
  SPLASH = 7; // rings that belong to no string
const PATIENCE = 14; // seconds before they sing it again
// How each being is made: lobes, their depth, height, flatness, then size, beat, threads and how long those trail.
const FORMS: Record<string, [number, number, number, number, number, number, number, number]> = {
  yachay: [8, 0.12, 0.85, 1, 1.25, 1.5, 24, 5],
  taito: [5, 0.34, 0.55, 1, 1.45, 1.2, 25, 5.5],
  shigoto: [6, 0.2, 1.15, 1, 1.35, 1.35, 30, 7],
  afrek: [2, 0.78, 0.4, 0.42, 2.0, 1.0, 16, 7],
  srishti: [4, 0.42, 0.65, 1, 1.4, 1.1, 24, 6.5],
  korero: [3, 0.5, 0.6, 0.8, 1.6, 0.9, 21, 8],
};

export class Inside {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  keys = Object.keys(STRINGS);
  /** Where the foot of each string is on the screen, in pixels from the left. */
  x: number[] = [];
  /** The story so far: playing freely, listening to them, playing it back, and after the sky has opened. */
  act: 'wake' | 'sing' | 'answer' | 'open' = 'wake';
  private time = 20;
  private began = 20;
  private size = new THREE.Vector2(1, 1);
  private pitch = 0;
  private lean = new THREE.Vector2();
  private leanTo = new THREE.Vector2();
  private song: string[] = this.keys;
  private step = 0;
  private quietSince = 0;
  private plans: { at: number; run: () => void }[] = [];
  private cords: Cord[];
  private beings: Record<string, Being> = {};
  private feet: THREE.Vector3[];
  private heads: THREE.Vector3[];
  private colors: THREE.Color[];
  private opening = 0;
  private lift = 0;
  private share: Record<string, Uniform>;
  private place: THREE.ShaderMaterial;

  constructor(
    worlds: World[],
    private hooks: Hooks,
    private calm: boolean,
    small: boolean,
  ) {
    // A little stronger than the colours used for words, because light washes them out.
    this.colors = this.keys.map((key) => {
      const c = new THREE.Color(worlds.find((w) => w.key === key)!.color),
        hsl = { h: 0, s: 0, l: 0 };
      c.getHSL(hsl);
      return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.15 + 0.1), hsl.l * 0.84);
    });
    this.feet = this.keys.map(() => new THREE.Vector3());
    this.heads = this.keys.map(() => new THREE.Vector3());
    this.share = {
      uTime: { value: 0 },
      uCalm: { value: calm ? 1 : 0 },
      uOpen: { value: 0 },
      uAspect: { value: 1 },
      uRings: { value: Array.from({ length: LOOK.RINGS }, () => new THREE.Vector4(0, 0, -100, 0)) },
      uRingCol: { value: Array.from({ length: LOOK.RINGS }, () => new THREE.Color(0.5, 0.85, 1)) },
      uHeart: { value: new THREE.Vector3() },
      uRound: { value: 10 },
    };
    this.place = new THREE.ShaderMaterial({
      ...LOOK.placeShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...this.share,
        uBeat: { value: 0 },
        uTint: { value: new THREE.Color(1, 0.8, 0.5) },
        uLens: { value: new THREE.Vector2() },
        uTurn: { value: new THREE.Matrix3() },
        uEye: { value: this.camera.position },
        uHome: { value: new THREE.Vector3(0, 0, -1) },
        uCols: { value: this.colors },
      },
    });
    this.add(new THREE.PlaneGeometry(2, 2), this.place, -1);

    const line = new THREE.PlaneGeometry(1, 1, 1, 160);
    this.cords = this.keys.map((key, i) => {
      const u = {
        ...this.share,
        uHit: { value: -100 },
        uPull: { value: 0 },
        uPick: { value: 0.5 },
        uWide: { value: 0.05 },
        uCue: { value: 0 },
        uShow: { value: 0 },
        uA: { value: new THREE.Vector2() },
        uB: { value: new THREE.Vector2() },
        uCol: { value: this.colors[i] },
        uMirror: { value: 0 },
      };
      this.add(line, this.light(LOOK.stringShader, u), 1);
      return { key, u, foot: new THREE.Vector2(), head: new THREE.Vector2() };
    });

    const bell = new THREE.PlaneGeometry(1, 1, small ? 40 : 64, small ? 14 : 22);
    this.keys.forEach((key, i) => {
      const [lobes, deep, tall, flat, size, rate, threads, long] = FORMS[key];
      const u = {
        ...this.share,
        uForm: { value: new THREE.Vector4(lobes, deep, tall, flat) },
        uSize: { value: size },
        uRate: { value: rate },
        uLong: { value: long },
        uSeat: { value: i },
        uBorn: { value: 0 },
        uGather: { value: 1e6 },
        uFrom: { value: new THREE.Vector3() },
        uMid: { value: new THREE.Vector3() },
        uSweep: { value: new THREE.Vector3() },
        uPace: { value: new THREE.Vector3(0.11 + i * 0.011, 0.17 - i * 0.012, 0.09 + ((i * 5) % 6) * 0.012) },
        uStart: { value: new THREE.Vector3(i * 1.9, i * 2.7, i * 1.3) },
        uCol: { value: this.colors[i] },
        uVoice: { value: 0 },
        uSeen: { value: 0 },
        uMirror: { value: 0 },
      };
      const strands = trail(small ? Math.ceil(threads * 0.6) : threads, small ? 26 : 40),
        meshes = [0, 1].flatMap((mirror) => {
          const at = { ...u, uMirror: { value: mirror } };
          return [
            this.add(bell, this.light(LOOK.bellShader, at), mirror ? 0 : 3),
            this.add(strands, this.light(LOOK.threadShader, at), mirror ? 0 : 2),
          ];
        });
      this.beings[key] = { born: -1, seen: 0, voice: 0, u, meshes };
    });

    const count = small ? 420 : 1100,
      at = new Float32Array(count * 3),
      rnd = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const z = -3 - 42 * Math.random() ** 1.5;
      at.set([(Math.random() - 0.5) * (10 - z * 1.3), Math.random() * 12, z], i * 3);
      rnd.set([Math.random(), Math.random(), Math.random()], i * 3);
    }
    const motes = new THREE.BufferGeometry();
    motes.setAttribute('position', new THREE.BufferAttribute(at, 3));
    motes.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 3));
    this.share.uLift = { value: 0 };
    this.share.uPx = { value: 1 };
    const points = new THREE.Points(motes, this.light(LOOK.moteShader, this.share));
    points.frustumCulled = false;
    points.renderOrder = 4;
    this.scene.add(points);
  }
  private light(shader: { vertexShader: string; fragmentShader: string }, uniforms: Record<string, Uniform>) {
    return new THREE.ShaderMaterial({
      ...shader,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }
  private add(geometry: THREE.BufferGeometry, material: THREE.Material, order: number) {
    const m = new THREE.Mesh(geometry, material);
    m.frustumCulled = false;
    m.renderOrder = order;
    this.scene.add(m);
    return m;
  }

  /** Arrive. `song` is the order in which the worlds were found. Everything in here is asleep again. */
  enter(song: string[]) {
    this.song = song;
    this.act = 'wake';
    this.step = this.opening = this.lift = 0;
    this.began = this.time;
    this.plans = [];
    this.leanTo.set(0, 0);
    this.lean.set(0, 0);
    for (const b of Object.values(this.beings)) {
      b.born = -1;
      b.seen = b.voice = 0;
      b.u.uGather.value = 1e6;
    }
    for (const r of this.share.uRings.value as THREE.Vector4[]) r.w = 0;
    for (const c of this.cords) c.u.uPull.value = c.u.uCue.value = 0;
    this.update(0);
  }
  /** Fit everything to the screen. `floor` is the height, in pixels from the bottom, of the words under the strings. */
  resize(w: number, h: number, floor: number) {
    const tall = h > w,
      cam = this.camera;
    this.size.set(w, h);
    cam.fov = tall ? 62 : 50;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const half = Math.tan((cam.fov * Math.PI) / 360),
      foot = Math.min(-0.12, (2 * (floor + 12)) / h - 1), // where the strings meet the water, from -1 to 1
      horizon = Math.max(tall ? -0.12 : -0.2, foot + 0.24),
      up = (at: number) => this.pitch + Math.atan(at * half);
    this.pitch = -Math.atan(horizon * half);
    const deep = Math.min(26, EYE / Math.tan(Math.max(0.05, -up(foot)))),
      wide = Math.min(half * cam.aspect * deep * (tall ? 0.8 : 0.74), deep * 0.78),
      high = Math.tan(up(tall ? 0.24 : Math.max(0.2, horizon + 0.42)));
    const home = new THREE.Vector3(0, high, -1).normalize();
    this.place.uniforms.uHome.value.copy(home);
    this.place.uniforms.uLens.value.set(half * cam.aspect, half);
    this.share.uAspect.value = w / h;
    this.share.uHeart.value.set(0, high * 32 + EYE, -32);
    this.share.uRound.value = Math.min(9.5, half * cam.aspect * 32 * 0.72);
    const across = new THREE.Vector3(1, 0, 0),
      over = new THREE.Vector3().crossVectors(across, home);
    this.keys.forEach((key, i) => {
      const k = (i / (this.keys.length - 1)) * 2 - 1,
        a = k * 1.15;
      this.feet[i].set(k * wide, 0, -deep);
      this.heads[i]
        .copy(home)
        .addScaledVector(across, Math.sin(a) * RIM)
        .addScaledVector(over, -Math.cos(a) * RIM)
        .multiplyScalar(HOME_FAR)
        .add(new THREE.Vector3(0, EYE, 0));
      this.cords[i].u.uWide.value = tall ? 0.03 : 0.045;
      const u = this.beings[key].u,
        room = tall ? 0.5 : 1,
        back = 15 + ((i * 7) % 6) * 2.2;
      u.uFrom.value.set(k * wide * 1.3, -4, -deep - 3);
      u.uMid.value.set(k * 7 * room, 4.4 + (i % 3) * 1.1, -back);
      u.uSweep.value.set((5.5 + (i % 2) * 2) * room, 1.8, 5.5);
    });
    this.camera.position.set(0, EYE, 0);
    this.aim();
    this.x = this.cords.map((c) => c.foot.x);
  }
  /** How high the drawing is, in real pixels. Points of light are sized by it. */
  set pixels(n: number) {
    this.share.uPx.value = n / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }
  /** Turn the camera, and work out where the strings are on the screen. */
  private aim() {
    const cam = this.camera;
    cam.rotation.set(this.pitch + this.lean.y * 0.018, -this.lean.x * 0.03, -this.lean.x * 0.008, 'YXZ');
    cam.updateMatrixWorld();
    this.place.uniforms.uTurn.value.setFromMatrix4(cam.matrixWorld);
    const p = new THREE.Vector3();
    this.cords.forEach((c, i) => {
      p.copy(this.feet[i]).project(cam);
      c.u.uA.value.set(p.x, p.y);
      c.foot.set(((p.x + 1) / 2) * this.size.x, ((1 - p.y) / 2) * this.size.y);
      p.copy(this.heads[i]).project(cam);
      c.u.uB.value.set(p.x, p.y);
      c.head.set(((p.x + 1) / 2) * this.size.x, ((1 - p.y) / 2) * this.size.y);
    });
  }
  /** The world leans a little toward the pointer. Both numbers run from -1 to 1. */
  look(x: number, y: number) {
    if (!this.calm) this.leanTo.set(x, y);
  }
  update(dt: number) {
    this.time += dt;
    const t = this.time,
      since = t - this.began,
      ease = 1 - Math.exp(-dt * 2),
      share = this.share,
      place = this.place.uniforms;
    share.uTime.value = t;
    this.opening = this.act === 'open' ? Math.min(1, this.opening + dt / 9) : 0;
    share.uOpen.value = this.opening * this.opening * (3 - 2 * this.opening);
    this.lift = (this.lift + dt * (0.12 + share.uOpen.value * 0.9) * (this.calm ? 0.3 : 1)) % 1200;
    share.uLift.value = this.lift;
    place.uBeat.value *= Math.exp(-dt * 1.3);
    this.lean.lerp(this.leanTo, ease);
    const sink = this.calm ? 0 : Math.exp(-since * 0.75) * 9; // come down onto the water
    this.camera.position.set(0, EYE + sink + (this.calm ? 0 : Math.sin(t * 0.4) * 0.03), 0);
    this.aim();
    const cue = this.act === 'answer' ? this.song[this.step] : null;
    this.cords.forEach((c, i) => {
      c.u.uShow.value = this.calm ? 1 : Math.min(1, Math.max(0, (since - 1.2 - i * 0.2) / 1.4));
      const want = c.key === cue ? 1 : 0;
      c.u.uCue.value += (want - c.u.uCue.value) * (1 - Math.exp(-dt * 5));
    });
    for (const b of Object.values(this.beings)) {
      const on = b.born >= 0;
      b.seen = on ? Math.min(1, b.seen + dt / 2.5) : 0;
      b.voice *= Math.exp(-dt * 1.1);
      b.u.uBorn.value = b.born;
      b.u.uSeen.value = b.seen;
      b.u.uVoice.value = b.voice;
      for (const m of b.meshes) m.visible = on;
    }
    const due = this.plans.filter((p) => p.at <= t);
    if (due.length) {
      this.plans = this.plans.filter((p) => p.at > t);
      for (const p of due) p.run();
    }
    if (this.act === 'answer' && t - this.quietSince > PATIENCE) this.sing();
  }
  private later(seconds: number, run: () => void) {
    this.plans.push({ at: this.time + seconds, run });
  }
  private ring(i: number, x: number, z: number, force: number, color?: THREE.Color) {
    this.share.uRings.value[i].set(x, z, this.time, this.calm ? force * 0.45 : force);
    if (color) this.share.uRingCol.value[i].copy(color);
  }

  /** How far to the right of a string a point is, in pixels. Undefined above the way in. */
  private right(c: Cord, x: number, y: number) {
    if (y < c.head.y) return undefined;
    const k = Math.min(1, (y - c.head.y) / Math.max(1, c.foot.y - c.head.y));
    return x - (c.head.x + (c.foot.x - c.head.x) * k);
  }
  /** Which strings lie between two pointer positions? */
  crossed(from: { x: number; y: number }, to: { x: number; y: number }) {
    const hit = this.cords.filter((c) => {
      const a = this.right(c, from.x, from.y),
        b = this.right(c, to.x, to.y);
      return a !== undefined && b !== undefined && a !== b && a * b <= 0 && a !== 0;
    });
    if (to.x < from.x) hit.reverse();
    return hit.map((c) => c.key);
  }
  /** The string under a point, if there is one within reach. */
  near(x: number, y: number, reach: number) {
    let best: string | null = null;
    for (const c of this.cords) {
      const d = Math.abs(this.right(c, x, y) ?? Infinity);
      if (d < reach) {
        reach = d;
        best = c.key;
      }
    }
    return best;
  }
  /** Where along its string a point is, from 0 at the water to 1. */
  along(key: string, y: number) {
    const c = this.cords.find((q) => q.key === key)!;
    return Math.min(1, Math.max(0, (c.foot.y - y) / Math.max(1, c.foot.y - c.head.y)));
  }
  /** Touch the water. Returns false when the point is in the sky. */
  touch(x: number, y: number) {
    const d = new THREE.Vector3((x / this.size.x) * 2 - 1, 1 - (y / this.size.y) * 2, 0.5)
      .unproject(this.camera)
      .sub(this.camera.position)
      .normalize();
    if (d.y > -0.02) return false;
    const far = this.camera.position.y / -d.y;
    this.ring(TOUCH, d.x * far, d.z * far, 0.7);
    return true;
  }
  /** Play a string. A quiet one is only for show, and nothing hears it. */
  pluck(key: string, force = 1, at = 0.5, quiet = false) {
    const i = this.keys.indexOf(key),
      c = this.cords[i];
    c.u.uHit.value = this.time;
    c.u.uPull.value = force;
    c.u.uPick.value = at;
    this.ring(i, this.feet[i].x, this.feet[i].z, 0.45 + force * 0.55, this.colors[i]);
    this.place.uniforms.uBeat.value = Math.min(1, 0.4 + force * 0.6) * (this.calm ? 0.4 : 1);
    this.place.uniforms.uTint.value.copy(this.colors[i]);
    if (!quiet) this.heard(key);
    return STRINGS[key];
  }
  private heard(key: string) {
    const b = this.beings[key];
    this.quietSince = this.time;
    b.voice = 1;
    if (b.born < 0) this.wake(key);
    if (this.act === 'answer' && key === this.song[this.step]) {
      this.step++;
      if (this.step === this.song.length) this.finish();
      else this.hooks.cue(this.song[this.step]);
    } else if (this.act === 'open') this.later(0.95, () => this.answer(key));
  }
  private wake(key: string) {
    const b = this.beings[key],
      from = b.u.uFrom.value as THREE.Vector3,
      all = this.keys.length;
    b.born = this.time;
    this.later(this.calm ? 0.2 : 2.3, () => {
      this.ring(SPLASH, from.x, from.z - 1, 1, this.colors[this.keys.indexOf(key)]);
      this.hooks.surface(STRINGS[key].note);
    });
    const n = Object.values(this.beings).filter((q) => q.born >= 0).length;
    this.hooks.say(n === 1 ? STORY.first : STORY.awake(n, all), null);
    if (n === all) this.later(5.5, () => this.sing());
  }
  /** One of them sings, and its string moves with it. */
  private answer(key: string) {
    const i = this.keys.indexOf(key);
    this.beings[key].voice = 1.25;
    this.pluck(key, this.calm ? 0.1 : 0.35, 0.5, true);
    this.hooks.sing(STRINGS[key].note, (i / (this.keys.length - 1)) * 1.4 - 0.7);
  }
  private sing() {
    this.act = 'sing';
    this.step = 0;
    this.hooks.cue(null);
    this.hooks.say(STORY.sing, this.song.map((key) => STRINGS[key].line.split(':')[0]).join(', '));
    this.song.forEach((key, i) => this.later(1.4 + i * 0.85, () => this.answer(key)));
    this.later(2.2 + this.song.length * 0.85, () => {
      this.act = 'answer';
      this.quietSince = this.time;
      this.hooks.say(STORY.answer, STORY.follow);
      this.hooks.cue(this.song[0]);
    });
  }
  private finish() {
    this.act = 'open';
    this.hooks.cue(null);
    this.hooks.open();
    this.keys.forEach((key, i) => {
      this.beings[key].u.uGather.value = this.time + (this.calm ? 0 : i * 0.35);
      this.later(0.5 + i * 0.3, () => this.answer(key));
    });
    this.later(2.6, () => this.hooks.say(STORY.open, STORY.echo));
    this.later(12, () => this.hooks.say('', null)); // leave the sky clear
  }
}

/** The threads behind a being: x runs along a thread, y across it, and z says which thread. */
function trail(count: number, steps: number) {
  const at: number[] = [],
    index: number[] = [];
  for (let i = 0; i < count; i++)
    for (let j = 0; j <= steps; j++) {
      const n = at.length / 3;
      at.push(j / steps, -1, i / count, j / steps, 1, i / count);
      if (j < steps) index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}
