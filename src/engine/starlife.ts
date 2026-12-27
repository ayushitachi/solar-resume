// The life of a heavy star, from a cold cloud to a pulsar. It has a scene of its own, so nothing else is drawn meanwhile.
import * as THREE from 'three';
import { AFTER, AGE, KELVIN, STAGES, WIDTH, type Track } from '../content/physics';
import type { Score } from './sound';
import type { Shaded, Triple } from '../types';
import { NOISE } from './shaders';
import { KINDS_OF_STAR, Star } from './star';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const RUN = 62; // seconds to play it all
const BANG = STAGES[4].from;
const TURN = 2.6; // seconds for one turn of the pulsar

/** The value of a track at a point. */
function read(track: Track, at: number) {
  const i = track.findLastIndex(([t]) => t <= at);
  if (i < 0) return track[0][1];
  const next = track[i + 1];
  if (!next) return track[i][1];
  return lerp(track[i][1], next[1], smoothstep(at, track[i][0], next[0]));
}
/** Sizes and temperatures span so much that they are blended by their ratios. */
const readRatio = (track: Track, at: number) =>
  Math.exp(
    read(
      track.map(([t, v]) => [t, Math.log(v)]),
      at,
    ),
  );

// How it all looks, from 0 to 1 along the slider. Sizes are in units of the scene, and follow the real ones only loosely:
// next to the giant, the young star would be too small to see.
const RADIUS: Track = [
  [0.05, 0.12],
  [0.12, 1.5],
  [0.16, 1],
  [0.38, 1.12],
  [0.56, 4.3],
  [0.62, 4.6],
  [0.692, 4.35],
  [0.7, 3.7],
];
const STAND: Track = [
  [0, 15],
  [0.16, 6.4],
  [0.38, 6.4],
  [0.56, 17],
  [0.7, 17],
  [0.78, 21],
  [0.86, 21],
  [1, 8.5],
];

/** Gas in space, thick or thin, as light added along the line of sight. It is a cloud before the star, and a shell after. */
const GAS = {
  vertexShader:
    'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vP; uniform float uR, uShell, uAmt, uGrain, uTime, uHot; uniform vec3 uInner, uOuter;
void main(){
  vec3 rd = normalize(vP - cameraPosition), ro = cameraPosition; float b = dot(ro, rd), q = b * b - dot(ro, ro) + uR * uR; if (q <= 0.) discard;
  q = sqrt(q); float a = max(-b - q, 0.), z = -b + q, len = (z - a) / float(STEPS), t = a + len * hash13(vec3(gl_FragCoord.xy, fract(uTime) * 60.)); vec3 light = vec3(0.); float through = 1.;
  for (int i = 0; i < STEPS; i++, t += len){
    vec3 p = (ro + rd * t) / uR; float r = length(p); if (r > 1.) continue;
    vec3 s = p * uGrain + uTime * .015; vec4 wide = dnoise(s * 1.3 + 3.); s += wide.yzw * .45; float n = vnoise(s * 2.6), f = vnoise(s * 6.3 + 9.);
    float thread = 1. - abs(n * 2. - 1.); thread = thread * thread * thread * (.35 + 1.3 * f);
    // Before: thickest in the middle, with dark lanes. After: torn threads near the edge, and a faint glow inside.
    float cloud = smoothstep(1., .15, r + (wide.x - .5) * .9) * smoothstep(.34, .72, n * .65 + f * .35 + (1. - r) * .25);
    float edge = .80 + (wide.x - .5) * .34, d = (r - edge) * 6.8, shell = exp(-d * d) * (thread * 2.4 + .10) + smoothstep(edge, .1, r) * (.05 + thread * .22) * uHot;
    float thick = mix(cloud, shell, uShell) * smoothstep(1., .93, r);
    vec3 tone = mix(uInner, uOuter, smoothstep(.15, .95, mix(r, r + (f - .5) * .9, uShell)));
    float heart = (1. - uShell) * uHot / (.02 + r * r * 5.);
    light += through * thick * (tone * (1. + heart) + (1. - uShell) * uHot * vec3(.5, .22, .08) / (.05 + r * r * 14.)) * len / uR; through *= exp(-thick * (1. - uShell) * len / uR * 2.2);
  }
  gl_FragColor = vec4(light * uAmt, clamp(1. - through, 0., 1.) * min(uAmt, 1.));
}`,
};
/** A beam from a magnetic pole: thin at the star, and fading as it spreads. */
const BEAM = {
  vertexShader: /* glsl */ `varying vec3 vN, vV; varying float vA;
void main(){ vA = uv.y; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`,
  fragmentShader: /* glsl */ `varying vec3 vN, vV; varying float vA; uniform float uAmt;
void main(){ float f = abs(dot(normalize(vN), normalize(vV))), a = clamp(vA, 0., 1.); gl_FragColor = vec4(vec3(.42, .66, 1.) * f * f * f * a * a * uAmt * 1.5, 1.); }`,
};

interface Kit {
  /** The sky of the first system. */
  sky: THREE.Mesh;
  glow: (color: Triple, size: number, amount: number) => Shaded;
  score: Score;
  reduced: boolean;
  lite: boolean;
  closed: () => void;
}

export class StarLife {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.05, 9000);
  on = false;
  playing = false;
  private at = 0;
  private now = 0;
  private yaw = 0.4;
  private pitch = 0.16;
  private far = STAND[0][1];
  private star: Star;
  private look = {
    uTime: { value: 0 },
    uPower: { value: 1 },
    uFlare: { value: 0 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
  };
  private gas: Shaded;
  private flash: Shaded;
  private halo: Shaded;
  private pulsar = new THREE.Group();
  private spinner = new THREE.Group();
  private field: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private beams: Shaded[] = [];
  private beat = 0;
  private shown = -1;
  private words = '';
  private slider = $<HTMLInputElement>('lifeAt');

  constructor(private kit: Kit) {
    const { glow } = kit,
      add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const sky = new THREE.Mesh(kit.sky.geometry, kit.sky.material);
    sky.renderOrder = -10;
    this.star = new Star({ ...KINDS_OF_STAR.sun, radius: 1 }, this.look, !kit.lite);
    this.gas = new THREE.Mesh(
      new THREE.SphereGeometry(1.02, 40, 26),
      new THREE.ShaderMaterial({
        ...GAS,
        defines: { STEPS: kit.lite ? 10 : 22 },
        uniforms: {
          uR: { value: 1 },
          uShell: { value: 0 },
          uAmt: { value: 1 },
          uGrain: { value: 2 },
          uTime: this.look.uTime,
          uHot: { value: 0 },
          uInner: { value: new THREE.Vector3() },
          uOuter: { value: new THREE.Vector3() },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        // Its own light is added, and what is behind it shows through as far as it is thin.
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    this.gas.renderOrder = 8;
    this.flash = glow([0.86, 0.92, 1], 1, 0);
    this.halo = glow([0.6, 0.78, 1], 1.6, 0);
    this.scene.add(sky, this.star.mesh, this.star.corona, this.gas, this.flash, this.halo, this.pulsar);

    // The pulsar: a tiny ball, turning about one axis with its magnetism along another.
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 32, 20),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.8, 5) }),
    );
    for (const s of [1, -1]) {
      const long = 9,
        cone = new THREE.CylinderGeometry(0.03, 0.75, long, 40, 1, true).translate(0, -long / 2, 0);
      if (s > 0) cone.rotateX(Math.PI);
      const m = new THREE.Mesh(
        cone,
        new THREE.ShaderMaterial({ ...BEAM, uniforms: { uAmt: { value: 1 } }, side: THREE.DoubleSide, ...add }),
      );
      m.renderOrder = 9;
      this.beams.push(m);
      this.spinner.add(m);
    }
    this.field = new THREE.LineSegments(
      dipole(),
      new THREE.LineBasicMaterial({ color: new THREE.Color(0.1, 0.2, 0.42), ...add }),
    );
    this.field.renderOrder = 9;
    this.spinner.add(ball, this.field);
    this.spinner.rotation.z = 0.86; // so that a beam can sweep across us
    const turning = new THREE.Group();
    turning.add(this.spinner);
    this.pulsar.add(turning);
    this.pulsar.rotation.z = 0.12;

    for (const s of STAGES) {
      const b = document.createElement('button');
      b.textContent = s.stop;
      b.style.setProperty('--at', String(s.from));
      b.addEventListener('click', () => {
        this.seek(s.from + 0.001);
        this.play(true);
      });
      $('lifeStops').append(b);
    }
    this.slider.addEventListener('input', () => {
      this.play(false);
      this.seek(+this.slider.value / 1000);
    });
    $('lifePlay').addEventListener('click', () => this.toggle());
    $('lifeLeave').addEventListener('click', kit.closed);
  }

  open() {
    this.on = true;
    this.seek(0);
    this.far = STAND[0][1];
    this.play(!this.kit.reduced);
    $('starlife').hidden = false;
  }
  close() {
    this.on = this.playing = false;
    $('starlife').hidden = true;
  }
  toggle() {
    if (!this.playing && this.at >= 1) this.seek(0);
    this.play(!this.playing);
  }
  private play(on: boolean) {
    this.playing = on;
    $('lifePlay').textContent = on ? 'Pause' : 'Play';
  }
  seek(at: number) {
    this.at = clamp(at, 0, 1);
    this.write();
  }

  /** Move on by dt, seen from as far round and as far off as the visitor has turned and zoomed. */
  update(dt: number, rig: { yaw: number; pitch: number; dist: number }, narrow: boolean) {
    const { reduced, score } = this.kit,
      before = this.at;
    this.now += dt;
    if (this.playing) {
      this.at = Math.min(1, this.at + dt / RUN);
      if (this.at === 1) this.play(false);
      this.write();
      if (before < BANG && this.at >= BANG) score.boom(0);
    }
    const t = this.at,
      since = clamp((t - BANG) / (1 - BANG), 0, 1);
    this.look.uTime.value = this.now;
    this.shine(t);
    this.fill(t, since);

    // The blast: bright at once, then a long fall.
    const x = (t - BANG) * RUN,
      up = smoothstep(x, 0, reduced ? 1.6 : 0.35),
      boom = x < 0 ? 0 : up * Math.exp(-x * 1.05);
    this.flash.visible = boom > 0.003;
    this.flash.material.uniforms.uSize.value = 8 + 34 * up;
    this.flash.material.uniforms.uAmt.value = boom * (reduced ? 1.2 : 5);
    this.spin(dt, since);

    if (!reduced && this.playing) this.yaw += dt * 0.03;
    this.far += (read(STAND, t) - this.far) * (dt ? 1 - Math.exp(-dt * 2.6) : 1);
    const yaw = this.yaw + rig.yaw,
      pitch = clamp(this.pitch + rig.pitch, -1.4, 1.4),
      far = this.far * rig.dist * (narrow ? 1.5 : 1),
      cam = this.camera;
    cam.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(far);
    cam.lookAt(0, 0, 0);
    // Room for the words underneath.
    cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.14, innerWidth, innerHeight);
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  /** The star itself: how large, how hot and how rough it is. */
  private shine(t: number) {
    const s = this.star,
      size = read(RADIUS, t),
      red = smoothstep(t, 0.4, 0.55), // how far it has gone toward a red giant
      young = 1 - smoothstep(t, 0.09, 0.16),
      cool = Math.max(red, young),
      seen = t > 0.05 && t < BANG + 0.004;
    s.mesh.visible = s.corona.visible = seen;
    if (!seen) return;
    // A giant swells and sinks as it breathes, and it falters just before the end.
    const last = smoothstep(t, 0.62, BANG),
      breath = this.kit.reduced ? 0 : Math.sin(this.now * 1.1) * 0.018 * red + Math.sin(this.now * 9) * 0.006 * last;
    s.resize(size * (1 + breath));
    s.update(this.now);
    const m = s.mesh.material.uniforms,
      c = s.corona.material.uniforms,
      mix = (v: THREE.Vector3, hot: Triple, cold: Triple) =>
        v.set(lerp(hot[0], cold[0], cool), lerp(hot[1], cold[1], cool), lerp(hot[2], cold[2], cool));
    mix(m.uBase.value, [0.3, 0.55, 1.35], [1.5, 0.3, 0.05]);
    mix(c.uInner.value, [0.26, 0.42, 0.9], [0.8, 0.2, 0.05]);
    mix(c.uOuter.value, [0.28, 0.42, 0.85], [0.6, 0.2, 0.07]);
    m.uBoil.value = lerp(0.7, 1.9, cool); // a giant has only a few cells, each as wide as an orbit
    this.look.uPower.value = lerp(1, 1.25, last) * smoothstep(t, 0.05, 0.1);
    this.look.uFlare.value = last * last * 0.5;
  }
  /** The gas around it: the cloud it is made from, and the shell it leaves. */
  private fill(t: number, since: number) {
    const u = this.gas.material.uniforms,
      after = t >= BANG,
      gone = smoothstep(t, 0.1, 0.24);
    this.gas.visible = after ? since > 0.004 : gone < 0.995;
    u.uShell.value = after ? 1 : 0;
    if (after) {
      // Fast at first, and slower as it ploughs into what lies around.
      u.uR.value = 1 + 7.4 * Math.pow(since, 0.42);
      u.uAmt.value = lerp(4, 0.75, smoothstep(since, 0, 0.55)) * (1 - 0.5 * smoothstep(since, 0.6, 1));
      u.uGrain.value = 2.3;
      u.uHot.value = 1;
      u.uInner.value.set(0.1, 0.52, 0.95);
      u.uOuter.value.set(1.5, 0.27, 0.1);
    } else {
      u.uR.value = lerp(9.5, 5.2, smoothstep(t, 0, 0.13)) + gone * 6;
      u.uAmt.value = 1.9 * (1 - gone);
      u.uGrain.value = 2.7;
      u.uHot.value = smoothstep(t, 0.02, 0.12);
      u.uInner.value.set(0.62, 0.23, 0.12);
      u.uOuter.value.set(0.09, 0.13, 0.3);
    }
    this.gas.scale.setScalar(u.uR.value);
  }
  private spin(dt: number, since: number) {
    const on = smoothstep(since, 0.12, 0.42);
    this.pulsar.visible = on > 0.01;
    this.halo.visible = this.pulsar.visible;
    if (!on) return;
    const turn = this.pulsar.children[0];
    turn.rotation.y += (dt * Math.PI * 2) / (this.kit.reduced ? TURN * 3 : TURN);
    turn.updateWorldMatrix(true, true);
    // A flash whenever a beam points at the camera, which is all that anyone ever sees of a real one.
    const pole = new THREE.Vector3(0, 1, 0).transformDirection(this.spinner.matrixWorld),
      facing = Math.abs(pole.dot(this.camera.position.clone().normalize())),
      pulse = smoothstep(facing, 0.9, 0.995);
    this.halo.material.uniforms.uAmt.value = on * (0.9 + pulse * (this.kit.reduced ? 0.8 : 4));
    this.halo.material.uniforms.uSize.value = 1.3 + pulse * 1.6;
    for (const b of this.beams) b.material.uniforms.uAmt.value = on;
    this.field.material.opacity = on;
    if (pulse > 0.5 && this.beat <= 0.5 && this.playing) this.kit.score.pluck(74, 0, 0.45);
    this.beat = pulse;
  }

  // ---------------------------------------------------------------- words
  private write() {
    const t = this.at,
      i = STAGES.findLastIndex((s) => t >= s.from),
      s = STAGES[i];
    this.slider.value = String(Math.round(t * 1000));
    if (i !== this.shown) {
      this.shown = i;
      $('lifeTitle').textContent = s.title;
      $('lifeText').textContent = s.text;
      this.slider.setAttribute('aria-valuetext', s.title);
      [...$('lifeStops').children].forEach((b, j) => b.classList.toggle('on', j === i));
    }
    const text = this.facts(t);
    if (text === this.words) return;
    this.words = text;
    $('lifeFacts').textContent = text;
  }
  private facts(t: number) {
    if (t >= BANG) {
      const years = read(AFTER, t);
      return years < 1 ? 'The day it explodes' : `${tidy(years)} ${years < 1.5 ? 'year' : 'years'} after the explosion`;
    }
    const age = read(AGE, t),
      heat = Math.round(readRatio(KELVIN, t) - 273),
      parts = [age < 1000 ? 'Before the beginning' : `${tidy(age)} years old`, `${tidy(heat)} °C`];
    if (t >= WIDTH[0][0]) parts.push(`${tidy(readRatio(WIDTH, t))} times as wide as the Sun`);
    return parts.join(' · ');
  }
}

/** Round to two figures, and put it in words when it is large. */
function tidy(n: number) {
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1)} million`;
  const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(Math.abs(n), 1))) - 1);
  return (Math.round(n / k) * k).toLocaleString('en');
}
/** The lines of a magnet's field, out of one pole and back into the other. */
function dipole() {
  const pos: number[] = [];
  for (const wide of [0.55, 1.05])
    for (let a = 0; a < 7; a++) {
      const turn = (a / 7) * Math.PI * 2,
        point = (i: number) => {
          const th = 0.28 + (i / 40) * (Math.PI - 0.56),
            r = wide * Math.sin(th) ** 2;
          return [r * Math.sin(th) * Math.cos(turn), r * Math.cos(th), r * Math.sin(th) * Math.sin(turn)];
        };
      for (let i = 0; i < 40; i++) pos.push(...point(i), ...point(i + 1));
    }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}
