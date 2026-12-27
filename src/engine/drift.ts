// The orbit challenge. The engine is off: one push, and then only gravity decides where the ship goes. The line on screen is
// not a guess. It is worked out with the same law that moves the planets, and the ship then follows it exactly.
import * as THREE from 'three';
import { LEVELS } from '../content/physics';
import type { Body, Mover, PathLine, Shaded, Triple } from '../types';
import { COMET_BOOST, GM_SUN, Gravity, SUN_RADIUS } from './physics';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const STEP = 0.02; // time between two points of a path
const SPAN = 70; // how far ahead to look
const STEPS = SPAN / STEP;
const POINTS = 600; // drawn along the line
const PACE = 5; // how much faster than usual time runs while drifting
const REACH = 2.5; // how far above a world still counts as getting there
const ARM = 11; // units of arrow for each unit of push
const LINE = { free: [0.5, 0.95, 1.4], good: [0.6, 1.5, 0.75], bad: [1.7, 0.5, 0.3] } as const;

type Planet = Body & { pos: THREE.Vector3 };
/** How a drift ends. */
type End = { how: 'there' | 'crash' | 'sun' | 'missed'; key?: string; step: number };
interface Kit {
  gravity: Gravity<Planet, Mover>;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hull: Shaded;
  pathLine: (color: THREE.Color, points: number, t: Float32Array) => PathLine;
  name: (key: string) => string;
  /** Something was reached, with how well it went from 1 to 3. */
  cheer: (at: THREE.Vector3, stars: number) => void;
  /** Hide a jump in the planets' places. */
  blink: () => void;
  /** A challenge has been set out. */
  opened: () => void;
  closed: () => void;
}
const RING = {
  vertexShader:
    'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uColor; uniform float uAlpha;
void main(){ float r = length(vP), w = max(fwidth(r) * 1.3, .012); gl_FragColor = vec4(uColor * uAlpha * (smoothstep(w, 0., abs(r - 1.)) + .10 * step(r, 1.)), 1.); }`,
};

export class Drift {
  on = false;
  /** How far the camera stands off, next to the usual view of the whole system. */
  reach = 1;
  /** Which way round to look from, so that the way there is not behind the words. */
  turn = 0;
  private act: 'aim' | 'drift' | 'done' = 'aim';
  private level = 0;
  private push = new THREE.Vector2();
  private at = new THREE.Vector3();
  private start: Mover = { r: [0, 0, 0], v: [0, 0, 0], a: [0, 0, 0] };
  /** The way the first world moves, and the way out to its right. */
  private ahead = new THREE.Vector2();
  private aside = new THREE.Vector2();
  /** Where every planet will be at every step. They don't feel the ship, so this is worked out once. */
  private tracks = new Float32Array(0);
  private path = new Float32Array((STEPS + 1) * 3);
  private end: End = { how: 'missed', step: STEPS };
  private closest = { gap: Infinity, step: 0 };
  private time = 0;
  private stale = false;
  private helped = false;
  private kept: { r: Triple; v: Triple; a: Triple }[] = [];
  private line: PathLine;
  private arrow: PathLine;
  private goal: Shaded;
  private ghost: Shaded;
  private boat: Shaded;
  private group = new THREE.Group();

  constructor(private kit: Kit) {
    const ramp = (n: number, k: number) => new Float32Array(n).map((_, i) => (i / n) * k);
    this.line = kit.pathLine(new THREE.Color(), POINTS, ramp(POINTS, 0.45));
    this.arrow = kit.pathLine(new THREE.Color(1.6, 1.15, 0.6), 2, ramp(2, 0));
    this.line.material.uniforms.uAlpha.value = 1.5;
    this.arrow.material.uniforms.uAlpha.value = 1.5;
    const ring = (alpha: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({
          ...RING,
          uniforms: { uColor: { value: new THREE.Color(...LINE.good) }, uAlpha: { value: alpha } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
      );
      m.renderOrder = 4;
      this.group.add(m);
      return m;
    };
    this.goal = ring(0.9);
    this.ghost = ring(0.5);
    this.boat = new THREE.Mesh(kit.hull.geometry, kit.hull.material);
    this.boat.frustumCulled = false;
    this.group.add(this.boat);
    kit.scene.add(this.group);
    this.show(false);
    $('driftGo').addEventListener('click', () => this.release());
    $('driftAgain').addEventListener('click', () => this.again());
    $('driftNext').addEventListener('click', () => this.open((this.level + 1) % LEVELS.length));
    $('driftHelp').addEventListener('click', () => this.help());
    $('driftLeave').addEventListener('click', () => this.kit.closed());
  }
  private get plan() {
    return LEVELS[this.level];
  }
  private body(key: string) {
    return this.kit.gravity.planets.find((p) => p.key === key)!;
  }
  private show(on: boolean) {
    this.group.visible = this.line.visible = this.arrow.visible = on;
  }

  /** Set out one challenge, with every planet in its own fixed place. */
  open(level = this.level) {
    const { gravity } = this.kit;
    this.level = level;
    this.on = true;
    this.helped = false;
    this.push.set(0, 0);
    gravity.reset();
    // The belt can stay where it is. It pulls on nothing, and this is over sooner without it.
    const run = this.copy();
    run.advance(0);
    for (let t = 0; t < this.plan.wait - 1e-6; t += STEP) run.advance(STEP);
    gravity.planets.forEach((p, i) => {
      p.r = [...run.planets[i].r] as Triple;
      p.v = [...run.planets[i].v] as Triple;
      p.a = [...run.planets[i].a] as Triple;
    });
    for (const m of gravity.moons) gravity.placeMoon(m);
    this.kept = [...gravity.planets, ...gravity.moons].map(({ r, v, a }) => ({ r: [...r], v: [...v], a: [...a] }));
    const n = gravity.planets.length;
    this.tracks = new Float32Array((STEPS + 1) * n * 3);
    for (let s = 0; s <= STEPS; s++) {
      run.planets.forEach((p, i) => this.tracks.set(p.r, (s * n + i) * 3));
      run.advance(STEP);
    }
    // The ship starts a little ahead of its world, on the same orbit.
    const p = this.body(this.plan.from),
      r = new THREE.Vector3(...p.r),
      v = new THREE.Vector3(...p.v),
      [far, fast] = [r.length(), v.length()],
      turn = (p.radius * 2.2 + 1) / far,
      to = (a: THREE.Vector3, b: THREE.Vector3, k: number) =>
        a
          .clone()
          .multiplyScalar(Math.cos(turn))
          .addScaledVector(b, Math.sin(turn) * k)
          .toArray();
    this.start = { r: to(r, v, far / fast), v: to(v, r, -fast / far), a: [0, 0, 0] };
    this.ahead.set(this.start.v[0], this.start.v[2]).normalize();
    this.aside.set(-this.ahead.y, this.ahead.x);
    const [along, aside] = this.plan.best;
    this.set(this.ahead.clone().multiplyScalar(along).addScaledVector(this.aside, aside));
    this.solve();
    // Both ends of the way go in the upper half of the picture, clear of the words.
    const i = this.closest.step * 3,
      a = new THREE.Vector2(this.start.r[0], this.start.r[2]).normalize(),
      b = new THREE.Vector2(this.path[i], this.path[i + 2]).normalize();
    this.turn = Math.atan2(-a.x - b.x, -a.y - b.y) - 0.12; // the usual view stands a little to one side
    this.push.set(0, 0);
    this.show(true);
    this.kit.blink();
    this.aim();
    this.kit.opened();
    $('drift').hidden = false;
    document.body.classList.add('drifting');
  }
  close() {
    this.on = false;
    this.show(false);
    $('drift').hidden = true;
    document.body.classList.remove('drifting');
  }
  /** The planets alone, to run ahead with. */
  private copy() {
    const g = Object.create(Gravity.prototype) as Gravity;
    return Object.assign(g, {
      sun: 1,
      planets: this.kit.gravity.planets.map((p) => ({ ...(p as Body), r: [...p.r], v: [...p.v], a: [...p.a] })),
      comets: [],
      moons: [],
      beltPos: new Float32Array(0),
      beltVel: new Float32Array(0),
    });
  }
  private aim() {
    this.act = 'aim';
    this.time = 0;
    this.stale = true;
    this.at.set(...this.start.r);
    this.write();
  }
  private again() {
    const { planets, moons } = this.kit.gravity;
    [...planets, ...moons].forEach((b, i) => {
      const { r, v, a } = this.kept[i];
      b.r = [...r];
      b.v = [...v];
      b.a = [...a];
    });
    this.kit.blink();
    this.aim();
    $('driftGo').focus({ preventScroll: true });
  }
  private help() {
    if (this.act !== 'aim') this.again();
    const [along, aside] = this.plan.best;
    this.helped = true;
    this.set(this.ahead.clone().multiplyScalar(along).addScaledVector(this.aside, aside));
    this.write();
  }
  private set(push: THREE.Vector2) {
    this.push.copy(push).clampLength(0, this.plan.most);
    this.stale = true;
  }
  private release() {
    if (this.act !== 'aim') return;
    if (this.stale) this.solve();
    this.act = 'drift';
    this.time = 0;
    this.write();
  }

  // ---------------------------------------------------------------- steering
  /** Pull toward a point on the plane of the planets. */
  drag(to: THREE.Vector3) {
    if (this.act !== 'aim') return;
    this.helped = false;
    this.set(new THREE.Vector2(to.x - this.start.r[0], to.z - this.start.r[2]).divideScalar(ARM * this.reach));
  }
  get aiming() {
    return this.act === 'aim';
  }
  /** Turn the push with left and right, and change its strength with up and down. Returns true for a key it used. */
  key(key: string, fine: boolean) {
    if (key === 'Escape') {
      this.kit.closed();
      return true;
    }
    if (this.act !== 'aim' || !key.startsWith('Arrow')) return false;
    const by = fine ? 0.2 : 1;
    this.helped = false;
    if (this.push.length() < 0.01) this.set(this.ahead.clone().multiplyScalar(0.05));
    if (key === 'ArrowLeft' || key === 'ArrowRight')
      this.set(this.push.clone().rotateAround(new THREE.Vector2(), (key === 'ArrowLeft' ? -0.03 : 0.03) * by));
    else {
      const long = this.push.length() + (key === 'ArrowUp' ? 0.05 : -0.05) * by;
      this.set(this.push.clone().setLength(Math.max(long, 0.01)));
    }
    return true;
  }

  // ---------------------------------------------------------------- the sums
  private solve() {
    this.stale = false;
    const { planets } = this.kit.gravity,
      n = planets.length,
      goal = planets.findIndex((p) => p.key === this.plan.to),
      { tracks: T, path } = this;
    let [x, y, z] = this.start.r,
      [vx, vy, vz] = this.start.v,
      ax = 0,
      ay = 0,
      az = 0;
    vx += this.push.x;
    vz += this.push.y;
    this.closest = { gap: Infinity, step: 0 };
    /** What pulls here at a step. Returns how it ends, if it ends. */
    const pull = (s: number): End | null => {
      let d2 = x * x + y * y + z * z + 0.05,
        k = -GM_SUN / (d2 * Math.sqrt(d2));
      ax = x * k;
      ay = y * k;
      az = z * k;
      if (d2 < (SUN_RADIUS + 0.5) ** 2) return { how: 'sun', step: s };
      for (let i = 0; i < n; i++) {
        const j = (s * n + i) * 3,
          dx = T[j] - x,
          dy = T[j + 1] - y,
          dz = T[j + 2] - z,
          p = planets[i];
        d2 = dx * dx + dy * dy + dz * dz + 0.08;
        const d = Math.sqrt(d2);
        k = (p.gm * COMET_BOOST) / (d2 * d);
        ax += dx * k;
        ay += dy * k;
        az += dz * k;
        if (i === goal && d - p.radius < this.closest.gap) this.closest = { gap: d - p.radius, step: s };
        if (i === goal && d < p.radius + REACH) return { how: 'there', key: p.key, step: s };
        if (d < p.radius) return { how: 'crash', key: p.key, step: s };
      }
      return null;
    };
    path.set([x, y, z], 0);
    let end = pull(0);
    const h = STEP;
    for (let s = 1; s <= STEPS && !end; s++) {
      vx += (ax * h) / 2;
      vy += (ay * h) / 2;
      vz += (az * h) / 2;
      x += vx * h;
      y += vy * h;
      z += vz * h;
      path.set([x, y, z], s * 3);
      end = pull(s);
      vx += (ax * h) / 2;
      vy += (ay * h) / 2;
      vz += (az * h) / 2;
    }
    this.end = end ?? { how: 'missed', step: STEPS };
    this.draw(goal, n);
    this.write();
  }
  private draw(goal: number, n: number) {
    const a = this.line.geometry.attributes.position,
      last = this.end.step;
    for (let i = 0; i < POINTS; i++) {
      const s = Math.round((i / (POINTS - 1)) * last) * 3;
      a.setXYZ(i, this.path[s], this.path[s + 1], this.path[s + 2]);
    }
    a.needsUpdate = true;
    const { how } = this.end;
    this.line.material.uniforms.uColor.value.setRGB(
      ...(how === 'there' ? LINE.good : how === 'missed' ? LINE.free : LINE.bad),
    );
    const j = (this.closest.step * n + goal) * 3;
    this.ghost.position.set(this.tracks[j], this.tracks[j + 1], this.tracks[j + 2]);
    const [x, y, z] = this.start.r,
      far = ARM * this.reach,
      b = this.arrow.geometry.attributes.position;
    b.setXYZ(0, x, y, z);
    b.setXYZ(1, x + this.push.x * far, y, z + this.push.y * far);
    b.needsUpdate = true;
  }

  // ---------------------------------------------------------------- every frame
  /** How far the planets may move on in this frame. They wait while someone is aiming. */
  step(dt: number) {
    if (this.act !== 'drift') return 0;
    return Math.min(dt * PACE, this.end.step * STEP - this.time);
  }
  update(dt: number, moved: number) {
    if (!this.on) return;
    if (this.act === 'aim' && this.stale) this.solve();
    const to = this.body(this.plan.to),
      from = this.body(this.plan.from),
      wide = Math.max(from.orbit, to.orbit) / 92 + 0.32;
    this.reach += (wide - this.reach) * (dt ? 1 - Math.exp(-dt * 2.4) : 1);
    this.time += moved;
    const f = Math.min(this.time / STEP, this.end.step),
      s = Math.min(Math.floor(f), Math.max(0, this.end.step - 1)),
      point = (i: number, out = new THREE.Vector3()) => out.fromArray(this.path, i * 3),
      here = point(s),
      next = point(s + 1);
    if (this.end.step > 0) this.at.copy(here).lerp(next, f - s);
    const way =
      this.act === 'aim' && this.push.length() > 0.02 ? new THREE.Vector3(this.push.x, 0, this.push.y) : next.sub(here);
    this.boat.position.copy(this.at);
    if (way.lengthSq() > 1e-9) this.boat.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), way.normalize());
    this.boat.scale.setScalar(this.kit.camera.position.distanceTo(this.at) * 0.04);
    this.goal.position.set(...to.r);
    this.goal.scale.setScalar(to.radius + REACH);
    this.ghost.scale.setScalar(to.radius + REACH);
    this.ghost.visible = this.act === 'aim' && this.push.length() > 0.02;
    this.arrow.visible = this.act === 'aim';
    if (this.act === 'drift' && this.time >= this.end.step * STEP - 1e-6) this.finish();
  }
  private finish() {
    this.act = 'done';
    if (this.end.how === 'there') this.kit.cheer(this.at, this.stars);
    this.write();
    $(this.end.how === 'there' ? 'driftNext' : 'driftAgain').focus({ preventScroll: true });
  }
  private get stars() {
    const best = Math.hypot(...this.plan.best),
      used = this.push.length();
    return used <= best * 1.15 + 0.03 ? 3 : used <= best * 1.7 + 0.1 ? 2 : 1;
  }

  // ---------------------------------------------------------------- words
  private write() {
    const { plan, act, end } = this,
      { name } = this.kit,
      goal = name(plan.to),
      used = this.push.length(),
      put = (id: string, text: string) => {
        const e = $(id);
        if (e.textContent !== text) e.textContent = text;
      };
    let title = plan.title,
      text = plan.text;
    if (act === 'done') {
      title = {
        there: `You reached ${goal}`,
        crash: `You hit ${end.key ? name(end.key) : ''}`,
        sun: 'You fell into the Sun',
        missed: `You missed ${goal}`,
      }[end.how];
      text =
        end.how === 'there'
          ? this.helped
            ? 'That was the push I know. Try to find your own.'
            : `${'★'.repeat(this.stars)}${'☆'.repeat(3 - this.stars)} You used ${used.toFixed(2)}. The least I know of is ${Math.hypot(...plan.best).toFixed(2)}.`
          : end.how === 'missed'
            ? `You passed it by ${this.closest.gap.toFixed(1)}. The planets are back in their places when you try again.`
            : 'Gravity did the rest. Try a different push.';
    }
    put('driftCount', `Orbit challenge ${this.level + 1} of ${LEVELS.length}: ${name(plan.from)} to ${goal}`);
    put('driftTitle', title);
    put('driftText', text);
    put(
      'driftState',
      act === 'drift'
        ? 'Engine off. Only gravity is steering.'
        : act === 'done'
          ? ''
          : used < 0.02
            ? 'Drag from anywhere to aim your push.'
            : `Push ${used.toFixed(2)} of ${plan.most.toFixed(2)}. ${
                end.how === 'there'
                  ? `On course for ${goal}.`
                  : end.how === 'crash'
                    ? `On course to hit ${name(end.key!)}.`
                    : end.how === 'sun'
                      ? 'On course into the Sun.'
                      : `Misses ${goal} by ${this.closest.gap.toFixed(1)}.`
              }`,
    );
    $('driftState').classList.toggle('good', act === 'aim' && used >= 0.02 && end.how === 'there');
    $('driftGo').hidden = act !== 'aim';
    $('driftHelp').hidden = act === 'drift' || (act === 'done' && end.how === 'there');
    $('driftAgain').hidden = act === 'aim';
    $('driftNext').hidden = act !== 'done' || end.how !== 'there';
    put('driftNext', this.level + 1 < LEVELS.length ? 'Next challenge' : 'Back to the first');
  }
}
