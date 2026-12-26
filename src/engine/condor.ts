// The condor of Yachay. Its body is sculpted, and every feather that can be seen on its wings and tail is a shape of its
// own, laid along the bones of the wing. It soars more than it beats, as heavy birds do, and lies into its turns.
import * as THREE from 'three';
import { shape } from './figure';
import type { Ground } from './ground';
import { C } from './models';
import type { Realm } from './realm';
import { type Going, Ride } from './ride';

const SIZE = 6.6;
const HIGH = 13; // metres above what is below
const LEAST = 66; // and never lower than this
/** Wing bones: how long each is, and how far it points forward. */
const BONES = [
  { long: 0.36, ahead: -0.2 },
  { long: 0.5, ahead: 0.24 },
  { long: 0.34, ahead: -0.12 },
];
/** What lies where. The shader reads these. */
enum Row {
  Wing,
  Tail,
}

const WING = /* glsl */ `
uniform vec3 uJoint[4]; uniform vec4 uPose; // uPose: how fast the wings go down, how much air they hold, how far the tail tips and turns
vec3 bone(float u){ // a smooth curve through the joints of one wing
  float k = clamp(u, 0., 1.) * 3., i = min(floor(k), 2.), f = k - i; int a = int(i); vec3 p1 = uJoint[a], p2 = uJoint[a + 1], p0 = a > 0 ? uJoint[a - 1] : p1 * 2. - p2, p3 = a < 2 ? uJoint[a + 2] : p2 * 2. - p1;
  return .5 * (2. * p1 + (p2 - p0) * f + (2. * p0 - 5. * p1 + 4. * p2 - p3) * f * f + (3. * p1 - p0 - 3. * p2 + p3) * f * f * f);
}`;
const FEATHERS = {
  vertexShader: /* glsl */ `
${WING}
attribute vec4 aF, aG; attribute vec3 aH; varying vec3 vN, vW, vT; varying vec2 vQ; varying vec3 vH; varying float vTop;
void main(){ // aF: side, place along the wing, set back, set up. aG: which way it points, length, width, row. aH: white, curl, own number.
  float x = position.x, y = position.y, l = aG.y; vec3 root, go, across, up;
  if (aG.w < .5){
    vec3 a = bone(aF.y - .01), b = bone(aF.y + .01); vec3 out2 = normalize(b - a); vec3 back = normalize(vec3(0., 0., -1.) + out2 * out2.z); up = normalize(cross(back, out2)); if (up.y < 0.) up = -up;
    root = bone(aF.y) + back * aF.z + up * aF.w; go = out2 * cos(aG.x) + back * sin(aG.x);
    float free = smoothstep(.62, 1., aF.y) * step(.3, l); up = normalize(up + out2 * -.10 * free); go = normalize(go + up * (aH.y + free * (.10 + .10 * aH.z) * uPose.y));
    float bend = (.10 + .34 * free) * uPose.y + uPose.x * (.10 + .55 * free); root += up * bend * y * y * l; up = normalize(up - go * bend * 1.6 * y);
    root += go * .004 * free * sin(uTime * 9. + aH.z * 40.) * y; root += up * y * y * .012 * free * sin(uTime * 11. + aH.z * 50.);
  } else { // the tail spreads like a fan
    float t = aF.y; go = normalize(vec3(sin(t * aG.x), uPose.z - .05, -cos(t * aG.x))); up = normalize(vec3(-t * .30 + uPose.w, 1., uPose.z)); root = vec3(t * .075, .012 + aF.w - abs(t) * .012, -.44 + aF.z); root.x += uPose.w * .1; root += up * y * y * -.02;
  }
  across = normalize(cross(up, go)); float w = aG.z * (y < .04 ? .35 : 1.) * mix(1., .74, smoothstep(.45, .8, y) * step(.45, l)) * sqrt(max(1. - pow(max(y - .80, 0.) / .205, 2.), 0.)); float side = aG.w > .5 ? 1. : aF.x;
  vec3 p = root + go * y * l + across * x * w - up * x * x * w * .42; vec3 n = normalize(up + across * x * 1.1);
  if (aG.w < .5){ p.x *= aF.x; n.x *= aF.x; go.x *= aF.x; }
  vec4 at = modelMatrix * vec4(p, 1.); vW = at.xyz; vN = mat3(modelMatrix) * n; vT = mat3(modelMatrix) * go; vQ = vec2(x, y); vH = vec3(aH.x, l, aH.z); vTop = 1.; gl_Position = projectionMatrix * viewMatrix * at;
}`,
  fragmentShader: /* glsl */ `
varying vec3 vN, vW, vT; varying vec2 vQ; varying vec3 vH;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), t = normalize(vT); bool under = !gl_FrontFacing; float x = vQ.x * 2., y = vQ.y, near = exp(-dist * .022); if (dot(n, rd) > 0.) n = -n; vec3 s = normalize(cross(n, t));
  // Fine barbs run outward from the quill, and part here and there.
  float run = y * vH.y * 6.6 - abs(x) * .16, barb = .5 + .5 * sin(run * 160.), split = texture2D(uDetail, vec2(run * .9 + vH.z * 5., vH.z * 9. + sign(x) * .3)).g, quill = smoothstep(.10, .03, abs(x)) * (1. - y * .6);
  if (abs(x) > .74 + .45 * split && y > .2) discard;
  float white = vH.x * smoothstep(.98, .80, y + .05 * split); vec3 a = mix(vec3(.022, .021, .025) * (1. + .9 * vH.z), vec3(.60, .575, .53), white * (.86 + .14 * vH.z)); a *= .70 + .42 * mix(.5, barb, near) + .25 * split; a = mix(a, a * .55, smoothstep(.80, 1., abs(x))); a = mix(a, mix(vec3(.10, .085, .07), vec3(.5, .45, .36), white), quill * .7);
  a *= mix(.62, 1., smoothstep(0., .45, y)); n = normalize(n + s * (sign(x) * .16 + (barb - .5) * .30 * near) + t * (split - .5) * .35);
  float lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 4.); vec3 c = a * (SUNC * lit + ambient(n));
  vec3 r = reflect(rd, n), h = normalize(uSunDir - rd); float th = dot(t, h), gloss = pow(max(1. - th * th, 0.), 34.); c += (haze(normalize(vec3(r.x, abs(r.y) + .04, r.z))) * (.030 + .30 * graze) + SUNC * vec3(.85, .92, 1.) * gloss * .055 * lit) * (1. - .6 * white); // sheen
  c += a * SUNC * .45 * pow(max(dot(rd, uSunDir), 0.), 2.) * step(dot(n, uSunDir), 0.) * white + SUNC * vec3(.030, .020, .012) * pow(max(dot(rd, uSunDir), 0.), 4.); // the Sun shines through
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};
const BODY = {
  vertexShader: /* glsl */ `
attribute vec4 aN, aLa, aLb; varying vec3 vN, vW, vP; varying vec4 vLa, vLb; varying float vOpen;
void main(){ vec3 p = position * SPAN; vP = p; vLa = aLa; vLb = aLb; vOpen = aN.w; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix) * aN.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
uniform vec3 uTint, uTrim; varying vec3 vN, vW, vP; varying vec4 vLa, vLb; varying float vOpen;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > .25) n = -n; vec4 la = clamp(vLa, 0., 1.); float glass = clamp(vLb.x, 0., 1.), rest = max(1. - la.x - la.y - la.z - la.w - glass, 0.), near = exp(-dist * .022); vec4 d = texture2D(uDetail, vP.xy * 2.1 + vP.z * vec2(.6, 2.6)), d2 = texture2D(uDetail, vP.zy * 7. + vP.x * 3.);
  // Small feathers lie over the body in rows.
  float round2 = atan(vP.x, vP.y + .02) * 5.2, z = vP.z * 21.; vec2 q = vec2(round2 + mod(floor(z), 2.) * .5, z); vec2 f = vec2(fract(q.x) - .5, fract(q.y)); float edge = smoothstep(.02, .16, f.y - f.x * f.x * 1.6 + .1) * near * la.y; vec3 a = vec3(.026, .025, .030) * (.7 + .8 * f.y) * la.y * (.8 + .4 * d.r);
  n = normalize(n + (d2.xyz - .5) * vec3(.5, .5, .5) * near + vec3(vP.x > 0. ? 1. : -1., 0., 0.) * f.x * .35 * edge);
  vec3 cloth = uTrim; woven(cloth, n, vec3(vP.x * 1.3, vP.z * 1.9, vP.x), 1., dist); a += cloth * la.x + uTint * rest * (.8 + .35 * d2.g) + vec3(.27, .115, .085) * (.7 + .6 * d.r) * la.w + vec3(.42, .37, .30) * la.z;
  float lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 4.), open = clamp(vOpen, 0., 1.); vec3 c = a * (SUNC * lit + ambient(n) * (.25 + .75 * open)); vec3 r = reflect(rd, n);
  c += haze(normalize(vec3(r.x, abs(r.y) + .04, r.z))) * (.03 + .32 * graze) * open * (la.y + glass * 3.) + SUNC * pow(max(dot(r, uSunDir), 0.), 40.) * lit * (glass * 4. + la.z * .4); c += a * SUNC * .25 * rest * pow(max(dot(rd, uSunDir), 0.), 3.);
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};

/** One feather, to be bent and copied: across from -0.5 to 0.5, and along from 0 to 1. */
function feather(high: boolean) {
  const along = high ? [0, 0.05, 0.3, 0.55, 0.72, 0.84, 0.92, 0.97, 1] : [0, 0.05, 0.45, 0.8, 0.94, 1],
    p: number[] = [],
    index: number[] = [];
  along.forEach((y, j) => {
    for (const x of [-0.5, 0, 0.5]) p.push(x, y, 0);
    if (j)
      for (const i of [0, 1]) {
        const a = j * 3 + i;
        index.push(a, a - 3, a - 2, a, a - 2, a + 1);
      }
  });
  return { position: new THREE.Float32BufferAttribute(p, 3), index };
}
/** Every feather of both wings and the tail, as the three attributes the shader reads. */
function plumage(high: boolean) {
  const f: number[] = [],
    g: number[] = [],
    h: number[] = [];
  let id = 0;
  const own = () => (++id * 0.618) % 1,
    mix = (a: number, b: number, t: number) => a + (b - a) * t;
  /** Which way feathers point where they grow: back along the arm, and fanning outward over the hand. */
  const way = (u: number) => (u < 0.68 ? mix(1.72, 1.42, u / 0.68) : mix(1.42, 0.12, ((u - 0.68) / 0.32) ** 0.85));
  const row = (
    n: number,
    [from, to]: [number, number],
    make: (
      t: number,
      u: number,
    ) => { long: number; wide: number; white?: number; back?: number; up?: number; curl?: number },
  ) => {
    const many = high ? n : Math.ceil(n * 0.7);
    for (const s of [1, -1])
      for (let i = 0; i < many; i++) {
        const t = i / (many - 1),
          u = mix(from, to, t),
          { long, wide, white = 0, back = 0, up = 0, curl = 0 } = make(t, u),
          k = own();
        f.push(s, u, back, up + (i % 2) * 0.0022);
        g.push(way(u) + (k - 0.5) * 0.05, long * (0.97 + 0.06 * k), wide * (high ? 1 : 1.35), Row.Wing);
        h.push(white, curl, k);
      }
  };
  // The hand carries ten long ones that spread like fingers.
  row(10, [0.71, 1], (t) => ({ long: 0.42 + 0.22 * Math.sin(t * 2.5), wide: 0.088 - 0.02 * t }));
  row(17, [0.0, 0.7], (t) => ({ long: 0.4 - 0.03 * Math.sin(t * 3), wide: 0.098, white: 0.72 }));
  row(24, [0.0, 0.97], (t) => ({ long: 0.235 - 0.05 * t, wide: 0.08, white: t < 0.7 ? 1 : 0, up: 0.011 }));
  row(24, [0.0, 0.98], (t) => ({
    long: 0.165 - 0.05 * t,
    wide: 0.07,
    white: t > 0.12 && t < 0.62 ? 0.9 : 0,
    up: 0.02,
  }));
  row(26, [0.0, 0.99], (t) => ({ long: 0.12 - 0.03 * t, wide: 0.062, back: -0.012, up: 0.026 }));
  row(28, [0.0, 1], (t) => ({ long: 0.09 - 0.02 * t, wide: 0.058, back: -0.036, up: 0.026, curl: 0.06 }));
  row(30, [0.0, 1], (t) => ({ long: 0.066 - 0.012 * t, wide: 0.054, back: -0.056, up: 0.012, curl: 0.26 }));
  // Underneath.
  row(22, [0.0, 0.97], (t) => ({ long: 0.21 - 0.05 * t, wide: 0.084, up: -0.012 }));
  row(26, [0.0, 1], (t) => ({ long: 0.12 - 0.03 * t, wide: 0.066, back: -0.034, up: -0.016, curl: -0.04 }));
  row(28, [0.0, 1], () => ({ long: 0.075, wide: 0.056, back: -0.058, up: 0, curl: -0.2 }));
  for (const [n, long, wide, up, back] of [
    [12, 0.4, 0.078, 0, 0],
    [9, 0.2, 0.07, 0.01, 0.02],
    [7, 0.13, 0.066, 0.018, 0.05],
  ])
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * 2 - 1;
      f.push(1, t, back, up + (1 - Math.abs(t)) * 0.012);
      g.push(0.42, long * (1 - 0.1 * t * t), wide, Row.Tail);
      h.push(0, 0, own());
    }
  return { f, g, h };
}

export class Condor extends Ride {
  readonly pace = 22;
  readonly rush = 48;
  readonly agile = 1.05;
  readonly room = 3.4;
  readonly back = 19;
  readonly reach = 46;
  readonly stop = 62;
  override readonly leave = true;
  override readonly flies = true;
  private bird = new THREE.Group();
  private joints = Array.from({ length: 4 }, () => new THREE.Vector3());
  private pose = new THREE.Vector4(0, 1, 0, 0);
  private y = NaN;
  private climb = 0;
  private roll = 0;
  private pitch = 0;
  private phase = 0;
  private effort = 0;
  private drop = 0;
  private rest = 0;
  private swing = 0;

  constructor(realm: Realm, ground: Ground, LAND: string) {
    super(realm);
    const { high } = ground,
      { attributes, index, span } = shape(high ? 'yachay-condor' : 'yachay-condor-light'),
      body = new THREE.BufferGeometry();
    for (const k in attributes) body.setAttribute(k, attributes[k]);
    body.setIndex(index);
    const quills = new THREE.InstancedBufferGeometry(),
      one = feather(high),
      { f, g, h } = plumage(high);
    quills.setAttribute('position', one.position).setIndex(one.index);
    quills
      .setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(f), 4))
      .setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(g), 4))
      .setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(h), 3));
    quills.instanceCount = h.length / 3;
    const shade = (part: typeof BODY, defines = {}) => {
      const m = ground.material(
        { vertexShader: LAND + part.vertexShader, fragmentShader: LAND + part.fragmentShader },
        { side: THREE.DoubleSide },
        defines,
      );
      m.uniforms = {
        ...ground.uniforms,
        uJoint: { value: this.joints },
        uPose: { value: this.pose },
        uTint: { value: C('#e9e2d4') },
        uTrim: { value: C('#a8281f') },
      };
      return m;
    };
    for (const mesh of [
      new THREE.Mesh(body, shade(BODY, { SPAN: span.toFixed(6) })),
      new THREE.Mesh(quills, shade(FEATHERS)),
    ]) {
      mesh.frustumCulled = false;
      this.bird.add(mesh);
      ground.shadows?.cast(mesh);
    }
    this.bird.rotation.order = 'YXZ';
    this.bird.scale.setScalar(SIZE);
    ground.scene.add(this.bird);
    this.spread(0);
  }
  put(x: number, z: number, turn: number) {
    this.y = NaN;
    this.climb = this.roll = this.pitch = this.rest = 0;
    this.update(0, { x, z, turn, speed: 0, lean: 0 }, true);
  }
  /** Set the bones of the wing. The arm leads and the hand follows a little later. */
  private spread(dt: number) {
    const { phase, effort, rest, joints } = this,
      beat = (late: number) => Math.sin(phase - late) * effort,
      up = [
        0.2 + 0.62 * beat(0) - 0.24 * rest,
        0.04 + 0.52 * beat(0.45) - 0.3 * rest,
        0.12 + 0.6 * beat(1) - 0.2 * rest,
      ],
      // On the way up the hand folds back, so that it meets less air.
      tuck = Math.max(0, Math.cos(phase - 0.6)) * effort * (1 - rest);
    joints[0].set(0.1, 0.062, 0.17);
    BONES.forEach(({ long, ahead }, i) => {
      const e = i ? up[i] * 0.75 + up[0] * 0.35 - 0.03 : up[0],
        a = ahead + (i === 2 ? -0.62 : i ? 0.2 : -0.12) * tuck + ([-0.62, 0.42, -0.95][i] - ahead) * rest,
        flat = Math.cos(e) * long;
      joints[i + 1].copy(joints[i]);
      joints[i + 1].x += flat * Math.cos(a);
      joints[i + 1].y += Math.sin(e) * long;
      joints[i + 1].z += flat * Math.sin(a);
    });
    // Feathers bend against the air: up on the way down, and down on the way up.
    const push = -Math.cos(phase - 0.5) * effort;
    this.swing += (push - this.swing) * Math.min(1, dt * 12);
    this.pose.x = this.swing * 0.55;
    this.pose.y = 1 - rest * 0.8;
  }
  update(dt: number, go: Going, ridden: boolean) {
    const { realm, bird } = this;
    this.rest += ((ridden ? 0 : 1) - this.rest) * Math.min(1, dt * 1.5);
    if (!ridden && !Number.isNaN(this.y)) {
      // It comes down beside the visitor and waits, with its wings half folded.
      const at = bird.position,
        floor = realm.under(at.x, at.z) + SIZE * 0.17;
      this.y += (floor - this.y) * Math.min(1, dt * 1.6);
      this.effort += ((this.y > floor + 0.6 ? 0.7 : 0.015) - this.effort) * Math.min(1, dt * 2);
      this.phase += dt * (this.effort > 0.1 ? 4.6 : 1.2);
      this.roll += -this.roll * Math.min(1, dt * 2);
      this.pitch += (-0.1 - this.pitch) * Math.min(1, dt * 2);
      this.pose.z += (0.05 - this.pose.z) * Math.min(1, dt * 2);
      at.y = this.y;
    } else {
      // Look ahead, so that it is already climbing when a slope arrives.
      const sin = Math.sin(go.turn),
        cos = Math.cos(go.turn);
      let below = LEAST - HIGH;
      for (const d of [0, 14, 30, 50]) below = Math.max(below, realm.under(go.x + sin * d, go.z + cos * d) - d * 0.12);
      const want = below + HIGH;
      if (Number.isNaN(this.y)) this.y = want;
      // Gravity helps it down and the wings bring it up, so it speeds up and slows down on the way.
      const rate = Math.max(-9, Math.min(15, (want - this.y) * (want > this.y ? 1.5 : 0.7)));
      this.climb += (rate - this.climb) * Math.min(1, dt * 2.6);
      this.y += this.climb * dt;
      this.roll += (go.lean * 0.6 - this.roll) * Math.min(1, dt * 2);
      this.pitch +=
        (-Math.atan2(this.climb, Math.max(12, go.speed)) * 0.75 - (go.speed < 3 ? 0.12 : 0) - this.pitch) *
        Math.min(1, dt * 3);
      // Beating hard to climb, to hurry or to stay in one place, and gliding the rest of the time.
      const hurry = Math.max(0, (go.speed - this.pace) / (this.rush - this.pace)),
        now = Math.max(0.05, Math.min(1, this.climb * 0.11 + hurry * 0.55), go.speed < 3 ? 0.62 : 0);
      this.effort += (now - this.effort) * Math.min(1, dt * 1.6);
      this.phase += dt * (2.6 + this.effort * 2.4);
      this.drop = Math.cos(this.phase) * this.effort * SIZE * 0.045;
      this.pose.z += (this.pitch * -0.5 + (go.speed < 3 ? -0.22 : 0) - this.pose.z) * Math.min(1, dt * 3);
      this.pose.w += (go.lean * 0.3 - this.pose.w) * Math.min(1, dt * 3);
      bird.position.set(go.x, this.y + this.drop, go.z);
      bird.rotation.y = go.turn;
    }
    this.spread(dt);
    bird.rotation.x = this.pitch;
    bird.rotation.z = this.roll;
    bird.updateMatrixWorld();
    // The hips of the visitor rest on the blanket. Their feet would be half their height below.
    this.seat.set(0, 0.185, 0.0).applyMatrix4(bird.matrixWorld);
    this.seat.y -= 1.2;
  }
}
