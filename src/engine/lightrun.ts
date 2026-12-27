// A trip to the speed of light. It starts among the planets and passes one of them. Once they are far behind, it moves to a
// scene of its own with only the sky and the ship in it, so from there on almost nothing is drawn.
//
// Everything on the clocks is worked out in real units from one number, the ship's rapidity. See src/content/light.ts.
import * as THREE from 'three';
import { ARRIVE, BEATS, END, GALAXY, PUSH } from '../content/light';
import type { Shaded, Triple } from '../types';
import { NOISE } from './shaders';
import { LIGHT, type Relativity } from './relativity';
import type { Score } from './sound';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const GONE = 9.2; // when the planets are far enough behind to leave them out
const RUN_UP = 150; // how far before the first planet it starts
const YEAR = 365.25 * 86400;
const SIZE = 0.42;

/** The rapidity after so many seconds, with no jerks in it. */
function pushAt(t: number) {
  const i = PUSH.findLastIndex(([s]) => t >= s),
    a = PUSH[Math.max(i, 0)],
    b = PUSH[i + 1];
  if (!b) return a[1];
  // A curve through the points that never overshoots, because they always rise.
  const slope = (j: number) => {
      const p = PUSH[j - 1],
        q = PUSH[j],
        n = PUSH[j + 1];
      if (!p) return (n[1] - q[1]) / (n[0] - q[0]);
      if (!n) return 0;
      const l = (q[1] - p[1]) / (q[0] - p[0]),
        r = (n[1] - q[1]) / (n[0] - q[0]);
      return (2 * l * r) / (l + r);
    },
    h = b[0] - a[0],
    k = (t - a[0]) / h,
    k2 = k * k,
    k3 = k2 * k;
  return (
    (2 * k3 - 3 * k2 + 1) * a[1] +
    (k3 - 2 * k2 + k) * h * slope(i) +
    (3 * k2 - 2 * k3) * b[1] +
    (k3 - k2) * h * slope(i + 1)
  );
}

// ---------------------------------------------------------------- numbers as words
/** A share of the speed of light, with as many nines as it takes. */
export function nines(rapidity: number) {
  const short = 200 / (Math.exp(2 * rapidity) + 1); // how many percent are missing
  if (short > 1) return `${Math.floor(100 - short)}%`;
  const places = Math.ceil(-Math.log10(short)) + 1,
    tail = Math.min(99, Math.max(1, Math.round(short * 10 ** places)));
  return `99.${'9'.repeat(places - 2)}${String(100 - tail).padStart(2, '0')}%`;
}
const round = (n: number) => {
  const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(n, 1))) - 1);
  return (Math.round(n / k) * k).toLocaleString('en');
};
/** Light years while there are any, and then kilometres. */
export function distance(lightYears: number) {
  if (lightYears >= 1 && lightYears < 9.5) return `${lightYears.toFixed(1)} light years`;
  if (lightYears >= 1) return `${round(lightYears)} light years`;
  const km = lightYears * 9.461e12;
  for (const [size, word] of [
    [1e12, 'trillion'],
    [1e9, 'billion'],
    [1e6, 'million'],
  ] as const)
    if (km >= size) return `${km / size < 10 ? (km / size).toFixed(1) : round(km / size)} ${word} km`;
  return `${round(km)} km`;
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function elapsed(s: number) {
  const say = (n: number, word: string) => `${Math.floor(n)} ${word}${Math.floor(n) === 1 ? '' : 's'}`;
  if (s < 3600) return clock(s);
  if (s < 2 * 86400) return say(s / 3600, 'hour');
  if (s < 60 * 86400) return say(s / 86400, 'day');
  if (s < 2 * YEAR) return say(s / (YEAR / 12), 'month');
  return say(s / YEAR, 'year');
}

// ---------------------------------------------------------------- what burns
/** The gas the ship runs into, lit up as it sweeps back over the shield. */
const SHIELD = {
  vertexShader: /* glsl */ `varying vec3 vP, vN, vV;
void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
  fragmentShader:
    NOISE +
    /* glsl */ `varying vec3 vP, vN, vV; uniform float uAmt, uHot, uTime;
void main(){
  float back = clamp((vP.z + .8) / 3.2, 0., 1.), rim = 1. - abs(dot(normalize(vN), normalize(vV)));
  vec2 way = normalize(vP.xy + 1e-4); float run = vnoise(vec3(way * 7., vP.z * 1.1 - uTime * 7.)) * .6 + vnoise(vec3(way * 19., vP.z * 2.3 - uTime * 12.)) * .4;
  float a = square(rim) * (1. - smoothstep(.62, 1., rim)) * 1.7 * (.35 + 1.5 * smoothstep(.35, .8, run)) * square(1. - back) + .35 * exp(-back * 26.);
  vec3 c = mix(mix(vec3(1., .34, .10), vec3(1., .72, .46), uHot), vec3(.50, .72, 1.), smoothstep(.45, 1., uHot));
  gl_FragColor = vec4(c * a * uAmt, 1.);
}`,
};
/** Specks of gas flying past, drawn out along the way. Blue on the way in, and red once they are behind. */
const STREAKS = {
  vertexShader: /* glsl */ `attribute vec3 aSeed; attribute float aEnd; uniform float uGone, uLong; varying float vA, vZ;
void main(){
  float z = mod(aSeed.z * 120. + uGone, 120.) - 90., r = .9 + aSeed.y * aSeed.y * 15., a = aSeed.x * 6.2831853;
  vec3 p = vec3(cos(a) * r, sin(a) * r, z - aEnd * uLong * (.5 + aSeed.y)); vZ = z;
  vA = smoothstep(-90., -50., z) * smoothstep(30., 8., z) * (1. - aEnd * .9);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`,
  fragmentShader: /* glsl */ `varying float vA, vZ; uniform float uAmt;
void main(){ gl_FragColor = vec4(mix(vec3(.42, .66, 1.), vec3(1., .30, .14), smoothstep(-6., 10., vZ)) * vA * uAmt, 1.); }`,
};

/** A planet to fly past. */
interface Sight {
  pos: THREE.Vector3;
  radius: number;
  ringed: boolean;
}
interface Kit {
  /** Where the planets are, for the first few seconds. */
  system: THREE.Scene;
  sky: Shaded;
  hull: Shaded;
  glow: (color: Triple, size: number, amount: number) => Shaded;
  relativity: Relativity;
  score: Score;
  reduced: boolean;
  small: boolean;
}

export class LightRun {
  on = false;
  /** Looking back. */
  lookBack = false;
  /** Empty space, for once the planets are left behind. */
  readonly scene = new THREE.Scene();
  readonly pos = V();
  /** The pilot's seconds, and everyone else's. */
  time = 0;
  home = 0;
  rapidity = 0;
  private way = V(0, 0, -1);
  private glance = 0;
  private turn = new THREE.Quaternion();
  private group = new THREE.Group();
  private boat: Shaded;
  private plume: Shaded;
  private shield: Shaded;
  private flare: Shaded;
  private point: Shaded;
  private sun: Shaded;
  private streaks: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private beat = -1;
  private shown: Record<string, string> = {};

  constructor(private kit: Kit) {
    const { glow, small } = kit,
      add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    this.boat = new THREE.Mesh(kit.hull.geometry, kit.hull.material.clone());
    this.boat.scale.setScalar(SIZE);
    this.plume = glow([1, 0.66, 0.34], 0.4, 0);
    this.plume.position.z = 0.21;
    this.flare = glow([0.6, 0.78, 1], 1, 0);
    this.flare.position.z = -0.42;
    const shape = [...Array(26)].map((_, i) => {
      const s = (i / 25) ** 2;
      return new THREE.Vector2(0.95 * Math.sqrt(s), s * 3.2 - 0.8);
    });
    this.shield = new THREE.Mesh(
      new THREE.LatheGeometry(shape, 40).rotateX(Math.PI / 2),
      new THREE.ShaderMaterial({
        ...SHIELD,
        uniforms: { uAmt: { value: 0 }, uHot: { value: 0 }, uTime: { value: 0 } },
        side: THREE.DoubleSide,
        ...add,
      }),
    );
    this.shield.renderOrder = 8;
    const n = small ? 120 : 260,
      seed = new Float32Array(n * 6),
      end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const s = [Math.random(), Math.random(), Math.random()];
      seed.set([...s, ...s], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.streaks = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        ...STREAKS,
        uniforms: { uGone: { value: 0 }, uLong: { value: 1 }, uAmt: { value: 0 } },
        ...add,
      }),
    );
    this.streaks.frustumCulled = this.boat.frustumCulled = this.shield.frustumCulled = false;
    this.streaks.renderOrder = 6;
    this.group.add(this.boat, this.plume, this.flare, this.shield, this.streaks);
    this.point = glow([1, 0.95, 0.86], 1, 0);
    this.sun = glow([1, 0.42, 0.16], 60, 0);
    const look = kit.sky.material.clone(),
      sky = new THREE.Mesh(kit.sky.geometry, look);
    look.uniforms = kit.sky.material.uniforms; // the same numbers, not a copy of them
    look.defines = { ...look.defines, FASTEST: 1 };
    sky.renderOrder = -10;
    this.scene.add(sky, this.point, this.sun);
  }

  /** Is the visitor still among the planets? */
  get near() {
    return this.time < GONE;
  }
  /** Set off past the planet that is best placed, and well away from the places in `avoid`. */
  open(sights: Sight[], avoid: THREE.Vector3[]) {
    const not = avoid.map((a) => a.clone().normalize());
    let least = Infinity;
    for (const s of sights)
      for (const side of [1, -1]) {
        const way = s.pos
            .clone()
            .normalize()
            .applyAxisAngle(UP, 0.36 * side)
            .setY(0.05)
            .normalize(),
          near = Math.max(...not.map((a) => way.dot(a)));
        if (near >= least) continue;
        least = near;
        this.way.copy(way);
        // By it on the side away from the Sun's line, near enough to fill the window for a moment.
        const across = V().crossVectors(way, UP).normalize(),
          off = s.radius * (s.ringed ? 3.4 : 2.1) + 0.8;
        this.pos
          .copy(s.pos)
          .addScaledVector(across, off * side)
          .addScaledVector(way, -RUN_UP)
          .add(V(0, s.radius * 0.35, 0));
      }
    this.on = true;
    this.lookBack = false;
    this.time = this.home = this.glance = 0;
    this.beat = -1;
    this.shown = {};
    this.turn.setFromUnitVectors(V(0, 0, -1), this.way);
    this.group.quaternion.copy(this.turn);
    this.kit.system.add(this.group);
    $('light').hidden = false;
    this.kit.score.rush(true);
    this.update(0);
  }
  close() {
    this.on = false;
    this.group.removeFromParent();
    this.kit.relativity.set(this.way, 0);
    this.kit.score.rush(false);
    $('light').hidden = true;
  }
  /** Move on by dt. Returns true when the trip is over. */
  update(dt: number) {
    const { reduced, relativity, score } = this.kit;
    this.time = Math.min(END, this.time + dt);
    const t = this.time,
      r = (this.rapidity = pushAt(t)),
      light = smoothstep(t, ARRIVE, ARRIVE + 1.5); // how far it is past what a ship can do
    this.home += dt * Math.cosh(r);
    relativity.set(this.way, r);
    if (this.near) this.pos.addScaledVector(this.way, dt * LIGHT * Math.tanh(r));
    else if (this.group.parent !== this.scene) this.scene.add(this.group);
    this.group.position.copy(this.pos);
    this.glance += ((this.lookBack ? 1 : 0) - this.glance) * (dt ? 1 - Math.exp(-dt * 4.5) : 0);

    const burn = smoothstep(r, 3, 5.2),
      hot = smoothstep(r, 3.6, 9),
      calm = 1 - light,
      flicker = reduced ? 1 : 0.94 + 0.06 * Math.sin(t * 23) * Math.sin(t * 7.3);
    this.boat.material.uniforms.uFire.value = 1.8 * calm;
    this.boat.material.uniforms.uSunPower.value = 1 - 0.8 * smoothstep(r, 1, 3);
    this.plume.material.uniforms.uAmt.value = 2 * calm;
    const u = this.shield.material.uniforms;
    u.uAmt.value =
      burn *
      calm *
      1.5 *
      flicker *
      (1 - 0.6 * smoothstep(r, 5.4, 6.6) * (1 - smoothstep(r, 9, 11))) *
      (1 - 0.6 * this.glance); // makes way for the glow ahead
    u.uHot.value = hot;
    u.uTime.value = reduced ? t * 0.2 : t;
    this.shield.visible = burn * calm > 0.002;
    this.flare.material.uniforms.uAmt.value = burn * calm * 1.3 * flicker;
    this.flare.material.uniforms.uColor.value.setRGB(1 - 0.45 * hot, 0.5 + 0.26 * hot, 0.2 + 0.8 * hot);
    const s = this.streaks.material.uniforms,
      quick = reduced ? 0.15 : 1;
    s.uGone.value += dt * lerp(14, 150, smoothstep(r, 0.3, 4)) * quick;
    s.uLong.value = lerp(0.4, 13, smoothstep(r, 0.6, 5)) * quick;
    s.uAmt.value = smoothstep(r, 0.5, 2.4) * lerp(0.5, 0.26, smoothstep(r, 8, 16)) * calm;

    // All that is left ahead: one point, holding every star there is.
    this.point.position.copy(this.pos).addScaledVector(this.way, 400);
    const swell = smoothstep(t, ARRIVE + 1.5, END);
    this.point.material.uniforms.uAmt.value = smoothstep(r, 9, 15) * (1.6 + 1.6 * swell);
    this.point.material.uniforms.uSize.value = 26 + 1500 * swell * swell;
    this.sun.position.set(0, 0, 0);
    this.sun.material.uniforms.uAmt.value = 1.6 * (1 - smoothstep(r, 1.8, 4));
    score.push(smoothstep(r, 0, 14) * calm, calm);
    this.write(t, r);
    return t >= END;
  }
  /** What the pilot's clock says. At the speed of light it stops. */
  get mine() {
    return Math.min(this.time, ARRIVE);
  }
  /** How white the window has gone, from 0 to 1. It comes up slowly, once. */
  get veil() {
    return smoothstep(this.time, END - 2.4, END);
  }
  /** Where the camera goes: behind the ship, turned as far as the visitor has looked round. */
  view(yaw: number, pitch: number, tall: boolean) {
    const round = yaw + this.glance * Math.PI,
      n = this.way
        .clone()
        .applyAxisAngle(V().crossVectors(this.way, UP).normalize(), clamp(pitch, -1.1, 1.1) * -1)
        .applyAxisAngle(UP, round),
      pos = this.pos
        .clone()
        .addScaledVector(n, tall ? -2 : -1.35)
        .add(V(0, 0.34, 0)),
      aim = this.pos
        .clone()
        .addScaledVector(n, 5)
        .add(V(0, 0.1, 0)),
      quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, aim, UP));
    return {
      pos,
      quat,
      fov: 50 + 26 * smoothstep(this.rapidity, 0.2, 2.6),
      sx: 0,
      sy: 0.09, // room for the words
      centre: this.pos,
    };
  }

  // ---------------------------------------------------------------- words
  private write(t: number, r: number) {
    const put = (id: string, text: string) => {
        if (this.shown[id] === text) return;
        this.shown[id] = text;
        $(id).textContent = text;
      },
      i = BEATS.findLastIndex((b) => t >= b.at),
      there = t >= ARRIVE;
    if (i !== this.beat) {
      this.beat = i;
      put('lightTruth', BEATS[i].truth);
      put('lightTitle', BEATS[i].title);
      put('lightText', BEATS[i].text);
      $('lightTruth').classList.toggle('imagined', BEATS[i].truth === 'Imagined');
    }
    put('lightSpeed', there ? '100%' : nines(r));
    put('lightMine', clock(this.mine));
    put('lightHome', elapsed(this.home));
    put('lightFar', there ? 'No distance at all' : distance(GALAXY / Math.cosh(r)));
  }
}
