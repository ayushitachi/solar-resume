// Rare events: a supernova, a whale and a lost signal. Each is built once, compiled with everything else,
// and stays invisible, so it costs nothing until it happens.
import * as THREE from 'three';
import { EVENTS, type EventName } from '../content/events';
import { SIGNAL } from '../content/tale';
import { STRINGS } from '../content/inside';
import { NOISE } from './shaders';
import type { Score } from './sound';
import { tale } from './tale';
import type { Shaded } from '../types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const { smoothstep, clamp } = THREE.MathUtils;
const NAMES = Object.keys(EVENTS) as EventName[];
const KEY = 'ayush-solar-events';
const SECONDS: Record<EventName, number> = { supernova: 26, whale: 46, signal: 60 };
const between = (a: number, b: number) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- supernova
const NOVA = {
  vertexShader: /* glsl */ `varying vec2 vP; uniform float uSize;
void main(){ vP = position.xy * 2.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`,
  fragmentShader:
    NOISE +
    /* glsl */ `varying vec2 vP; uniform float uAge;
void main(){
  float r = length(vP); if (r >= 1.) discard; vec2 d = vP / max(r, 1e-4);
  float rise = smoothstep(0., .07, uAge), fall = exp(-max(uAge - .07, 0.) * 5.), end = smoothstep(1., .72, uAge);
  float core = exp(-r * r * mix(900., 260., rise * fall)) * (rise * fall * 16. + .5), halo = exp(-r * 9.) * rise * fall * 1.1;
  float ray = max(exp(-abs(vP.x) * 150.) * exp(-abs(vP.y) * 7.), exp(-abs(vP.y) * 150.) * exp(-abs(vP.x) * 7.)) * rise * fall * 3.;
  // The shell it throws off, torn into threads.
  float R = .06 + .62 * sqrt(max(uAge - .04, 0.)), w = fbm(vec3(d * 2.4, uAge * 1.1)) * .72 + fbm(vec3(d * 13., uAge * 2. + r * 5.)) * .34, x = (r - R * (.80 + .36 * w)) / (.014 + .042 * uAge);
  float shell = exp(-x * x) * (.25 + 1.5 * w * w) * smoothstep(.05, .16, uAge) * (1. - uAge * .55), dust = smoothstep(R, R * .35, r) * w * w * smoothstep(.06, .3, uAge) * .30;
  vec3 c = vec3(.86, .92, 1.) * (core + halo + ray) + mix(vec3(1., .36, .20), vec3(.25, .72, 1.), clamp(w * 1.7 - .35, 0., 1.)) * shell * 1.5 + vec3(.50, .22, .62) * dust;
  gl_FragColor = vec4(c * end * smoothstep(1., .8, r), 1.);
}`,
};

// ---------------------------------------------------------------- whale
/** Nose toward +z, one unit long. aT runs from nose (0) to tail (1), for the swimming. */
function whaleShape() {
  const pos: number[] = [],
    along: number[] = [],
    index: number[] = [];
  const AROUND = 20,
    RINGS = 34;
  // distance from the nose, half width, half height, how high the middle sits
  const line = [
    [0, 0.006, 0.006, -0.01],
    [0.03, 0.05, 0.034, -0.008],
    [0.1, 0.083, 0.066, -0.004],
    [0.22, 0.102, 0.098, 0],
    [0.36, 0.1, 0.104, 0],
    [0.52, 0.076, 0.083, 0.006],
    [0.68, 0.045, 0.055, 0.014],
    [0.82, 0.022, 0.033, 0.018],
    [0.93, 0.012, 0.016, 0.018],
    [1, 0.004, 0.006, 0.018],
  ];
  const shape = (t: number) => {
    const i = Math.min(
        line.length - 2,
        line.findLastIndex((l) => t >= l[0]),
      ),
      k = smoothstep((t - line[i][0]) / (line[i + 1][0] - line[i][0]), 0, 1);
    return line[i].map((v, j) => v + (line[i + 1][j] - v) * k);
  };
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS,
      [, w, h, y] = shape(t);
    for (let a = 0; a < AROUND; a++) {
      const q = (a / AROUND) * Math.PI * 2;
      pos.push(Math.cos(q) * w, Math.sin(q) * h + y, 0.5 - t);
      along.push(t);
      if (r === RINGS) continue;
      const b = (a + 1) % AROUND,
        [p, n] = [r * AROUND, (r + 1) * AROUND];
      index.push(p + a, n + a, p + b, p + b, n + a, n + b);
    }
  }
  /** A fin: a flat, curved blade given by its front and back edges. */
  const blade = (front: number[][], back: number[][]) => {
    const start = pos.length / 3;
    front.forEach((f, i) => {
      for (const p of [f, back[i]]) {
        pos.push(...p);
        along.push(0.5 - p[2]);
      }
      if (i) {
        const n = start + i * 2;
        index.push(n - 2, n - 1, n, n, n - 1, n + 1);
      }
    });
  };
  for (const s of [-1, 1]) {
    // flippers
    blade(
      [
        [0.08 * s, -0.035, 0.27],
        [0.15 * s, -0.07, 0.235],
        [0.225 * s, -0.095, 0.165],
        [0.275 * s, -0.1, 0.085],
      ],
      [
        [0.08 * s, -0.04, 0.2],
        [0.14 * s, -0.075, 0.17],
        [0.205 * s, -0.098, 0.115],
        [0.272 * s, -0.1, 0.075],
      ],
    );
    // flukes
    blade(
      [
        [0, 0.018, -0.42],
        [0.05 * s, 0.018, -0.45],
        [0.11 * s, 0.02, -0.5],
        [0.165 * s, 0.026, -0.565],
      ],
      [
        [0, 0.018, -0.505],
        [0.05 * s, 0.018, -0.53],
        [0.105 * s, 0.02, -0.55],
        [0.163 * s, 0.026, -0.575],
      ],
    );
  }
  blade(
    [
      [0, 0.075, -0.09],
      [0, 0.105, -0.14],
      [0, 0.118, -0.18],
    ],
    [
      [0, 0.055, -0.2],
      [0, 0.09, -0.195],
      [0, 0.116, -0.19],
    ],
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(along, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const WHALE = {
  vertexShader: /* glsl */ `
attribute float aT; uniform float uTime; varying vec3 vN; varying vec3 vP; varying vec3 vW;
void main(){
  vP = position; float t = max(aT - .18, 0.), beat = uTime * 1.15 - aT * 3.4; vec3 p = position; p.y += sin(beat) * t * t * .17 - sin(uTime * 1.15) * .006;
  p.y += sin(uTime * 1.15 + 1.) * smoothstep(.10, .28, abs(position.x)) * .035 * step(aT, .6);
  vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vN; varying vec3 vP; varying vec3 vW; uniform float uShow, uTime;
void main(){
  vec3 v = normalize(cameraPosition - vW), n = normalize(vN + 1e-5); float face = clamp(abs(dot(n, v)), 0., 1.), rim = 1. - face; rim = rim * rim * sqrt(max(rim, 0.));
  float sun = clamp(dot(n, normalize(-vW)) * .5 + .5, 0., 1.), under = smoothstep(.02, -.05, vP.y) * smoothstep(-.12, .12, vP.z);
  float skin = fbm(vP * 26.), pleat = under * smoothstep(.35, .9, .5 + .5 * sin(atan(vP.x, vP.y - .02 + 1e-5) * 46.));
  // It carries its own stars.
  vec3 cell = floor(vP * 120.), h = hash33(cell); float d = length(fract(vP * 120.) - .3 - .4 * h), star = step(.955, h.x) * smoothstep(.34, 0., d) * (.6 + .4 * sin(uTime * 2. + h.y * 40.));
  vec3 c = mix(vec3(.010, .030, .060), vec3(.035, .095, .150), skin) * (.35 + 1.3 * sun) + vec3(.10, .17, .22) * under * (.4 + .7 * sun) * (1. - pleat * .55);
  c += vec3(.22, .55, .85) * rim * (.35 + .8 * sun) + vec3(1., .72, .42) * rim * sun * sun * .45 + vec3(.75, .92, 1.) * star * 1.8;
  gl_FragColor = vec4(c * uShow, uShow * .93);
}`,
};

export class Rare {
  /** Everything here, to be added to the scene. */
  group = new THREE.Group();
  now: EventName | null = null;
  private t = 0;
  private wait: number;
  private seen: EventName[] = [];
  private next: EventName | null = null;
  private nova: Shaded;
  private whale: Shaded;
  private beacon: Shaded;
  private path = { from: new THREE.Vector3(), via: new THREE.Vector3(), to: new THREE.Vector3() };
  private tuner: { text: string; target: number; held: number; done: boolean; drawn: number } | null = null;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private score: Score,
    beacon: Shaded,
    private reduced: boolean,
  ) {
    const flat = { transparent: true, depthWrite: false };
    this.nova = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        ...NOVA,
        ...flat,
        blending: THREE.AdditiveBlending,
        uniforms: { uAge: { value: 0 }, uSize: { value: 1500 } },
      }),
    );
    this.whale = new THREE.Mesh(
      whaleShape(),
      new THREE.ShaderMaterial({
        ...WHALE,
        transparent: true,
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uShow: { value: 0 } },
      }),
    );
    this.beacon = beacon;
    this.whale.scale.setScalar(36);
    for (const m of [this.nova, this.whale, this.beacon]) {
      m.frustumCulled = false;
      m.visible = false;
      this.group.add(m);
    }
    this.nova.renderOrder = 1;
    this.whale.renderOrder = 4;
    try {
      const old: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(old)) this.seen = old.filter((n) => NAMES.includes(n));
    } catch {
      /* private windows keep no notes; the order is then random each time */
    }
    // ?event=whale brings one on at once, to show it to someone or to work on it.
    const asked = new URLSearchParams(location.search).get('event') as EventName | null;
    this.next = asked && NAMES.includes(asked) ? asked : null;
    this.wait = this.next ? 2 : tale.heard ? between(35, 75) : 9;
    $('omenGo').addEventListener('click', () => this.tune());
    $('dial').addEventListener('input', () => this.drawSignal(true));
    $('signalClose').addEventListener('click', () => this.stop());
    $('signal').addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      this.stop();
    });
  }

  /** The one this visitor has gone longest without. */
  private choose(): EventName {
    if (!tale.heard) return 'signal'; // it is where the story begins
    const pool = this.reduced ? (['signal'] as EventName[]) : NAMES,
      fresh = pool.filter((n) => !this.seen.includes(n));
    return fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : this.seen.find((n) => pool.includes(n))!;
  }
  start(name: EventName) {
    this.stop();
    this.now = name;
    this.t = 0;
    this.seen = [...this.seen.filter((n) => n !== name), name];
    try {
      localStorage.setItem(KEY, JSON.stringify(this.seen));
    } catch {
      /* as above */
    }
    const { position: eye, quaternion } = this.camera,
      ahead = (x: number, y: number, far: number) => {
        const h = Math.tan((this.camera.fov * Math.PI) / 360);
        return new THREE.Vector3(x * h * this.camera.aspect, y * h, -1)
          .multiplyScalar(far)
          .applyQuaternion(quaternion)
          .add(eye);
      };
    if (name === 'supernova') {
      this.nova.position.copy(ahead(between(-0.55, 0.45), 0.55, 3200));
      this.score.boom();
    } else if (name === 'whale') {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.path.from.copy(ahead(-2.3 * side, 0.5, 130));
      this.path.via.copy(ahead(0.1 * side, -0.35, 62));
      this.path.to.copy(ahead(2.6 * side, 0.7, 150));
      this.score.song();
    } else this.beacon.position.copy(ahead(between(-0.4, 0.4), 0.42, 120));
    $('omenText').textContent = EVENTS[name];
    $('omenGo').hidden = name !== 'signal';
    $('omen').hidden = false;
    document.body.classList.add('omened');
  }
  /** End whatever is happening, and wait for the next one. */
  stop() {
    this.now = null;
    this.tuner = null;
    this.wait = tale.heard ? between(90, 200) : 40;
    this.nova.visible = this.whale.visible = this.beacon.visible = false;
    $('omen').hidden = $('signal').hidden = true;
    document.body.classList.remove('omened', 'tuning');
  }
  /** `calm` is true while the visitor is looking at the whole system with nothing else going on. */
  update(dt: number, calm: boolean) {
    if (!this.now) {
      if (calm && (this.wait -= dt) < 0) {
        this.start(this.next ?? this.choose());
        this.next = null;
      }
      return;
    }
    if (!calm) return this.stop();
    this.t += dt;
    const k = this.t / SECONDS[this.now];
    if (k >= 1 && !this.tuner) return this.stop();
    if (this.t > 9 && this.now !== 'signal' && !$('omen').hidden) {
      $('omen').hidden = true;
      document.body.classList.remove('omened');
    }
    if (this.now === 'supernova') {
      this.nova.visible = true;
      this.nova.material.uniforms.uAge.value = k;
    } else if (this.now === 'whale') this.swim(k);
    else {
      const beat = this.t % 2.4;
      this.beacon.visible = true;
      this.beacon.material.uniforms.uAmt.value = this.reduced
        ? 1.2
        : 0.25 + 2.4 * (Math.exp(-beat * 6) + 0.7 * Math.exp(-Math.abs(beat - 0.45) * 9));
      if (this.tuner) this.drawSignal();
    }
  }
  private swim(k: number) {
    const { from, via, to } = this.path,
      a = (1 - k) ** 2,
      b = 2 * k * (1 - k),
      c = k * k,
      m = this.whale;
    m.visible = true;
    m.position.set(0, 0, 0).addScaledVector(from, a).addScaledVector(via, b).addScaledVector(to, c);
    const way = via
      .clone()
      .sub(from)
      .multiplyScalar(1 - k)
      .addScaledVector(to.clone().sub(via), k);
    m.lookAt(m.position.clone().add(way)); // an object's front is +z
    m.rotateZ(Math.sin(this.t * 0.23) * 0.16);
    m.material.uniforms.uTime.value = this.t;
    m.material.uniforms.uShow.value = smoothstep(k, 0, 0.1) * (1 - smoothstep(k, 0.9, 1));
  }

  // ---------------------------------------------------------------- tuning in
  private tune() {
    const text = tale.found.length ? SIGNAL.later : SIGNAL.first;
    this.tuner = { text, target: Math.round(between(18, 88)), held: 0, done: false, drawn: 0 };
    $('omen').hidden = $('signalGo').hidden = true;
    $('signal').hidden = false;
    document.body.classList.add('tuning');
    $('signalNote').textContent = 'Turn the dial until the words come clear.';
    const dial = $<HTMLInputElement>('dial');
    dial.disabled = false;
    dial.value = String(this.tuner.target > 50 ? 4 : 96);
    dial.focus({ preventScroll: true });
    this.drawSignal(true);
  }
  private drawSignal(now?: boolean) {
    const u = this.tuner;
    if (!u || (!now && this.t - u.drawn < 0.08)) return;
    const since = this.t - u.drawn;
    u.drawn = this.t;
    const off = Math.abs(+$<HTMLInputElement>('dial').value - u.target),
      clear = u.done ? 1 : clamp(1 - (off - 1) / 26, 0, 1);
    if (!u.done) {
      u.held = off <= 2 ? u.held + since : 0;
      if (u.held > 0.5) {
        u.done = true;
        $<HTMLInputElement>('dial').disabled = true;
        $('signalNote').textContent = 'Signal found.';
        tale.hear();
        $('signalGo').hidden = tale.found.length > 0;
        // The whole song, but only the notes that have been found are more than a whisper.
        Object.entries(STRINGS).forEach(([key, { note }], i) =>
          setTimeout(() => this.score.pluck(note, (i / 5) * 1.2 - 0.6, tale.found.includes(key) ? 0.8 : 0.1), i * 420),
        );
      }
    }
    const NOISY = '#%&/=+*<>?~';
    $('signalText').textContent = [...u.text]
      .map((c) => (c === ' ' || u.done || Math.random() < clear ** 2 ? c : NOISY[Math.floor(Math.random() * 11)]))
      .join('');
    const wave = $<HTMLCanvasElement>('wave'),
      g = wave.getContext('2d')!,
      { width: w, height: h } = wave;
    g.clearRect(0, 0, w, h);
    g.lineWidth = 2;
    g.strokeStyle = u.done ? '#f4c98f' : '#c9c1b4';
    g.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const e = Math.sin((x / w) * Math.PI),
        y = Math.sin(x * 0.045 + this.t * 3) * clear + (Math.random() * 2 - 1) * (1 - clear);
      g.lineTo(x, h / 2 + y * e * h * 0.42);
    }
    g.stroke();
  }
}
