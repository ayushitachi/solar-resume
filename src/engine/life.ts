// Who lives here. Each world gets its own people, animals, boats, homes and customs, standing on the
// same ground as the landmarks. Everything moves in the vertex shader, so hundreds of them cost very little.
import * as THREE from 'three';
import type { Folk, Triple, View } from '../types';
import type { Ground } from './ground';
import { bird, C, V } from './models';

// Where something is right now. aA: from and to on the ground. aB: speed, phase, size, height at the start.
// aD: how it moves, which way it faces, height at the end, and whether heights are measured from zero or the ground.
const MOTION = /* glsl */ `
attribute vec4 aA, aB, aD; uniform vec3 uGuest;
float surfaceAt(vec2 p){
#if BIOME == 2
  return land(p);
#else
  return max(land(p), SEA);
#endif
}
vec3 place(out float turn, out float grow, out float pitch){
  float way = aD.x, t = 0.; vec2 p = aA.xy, d = vec2(sin(aD.y), cos(aD.y)); grow = 1.; pitch = 0.; float y = aB.w;
  if (way > 2.5){ // a whale, rising out of the water and going back in
    float cycle = fract(uTime / 21. + aB.y); vec2 run = aA.zw - aA.xy; d = normalize(run); float a = clamp(cycle / .34, 0., 1.); p += run * a; y = sin(a * 3.14159) * aB.w - aB.z * .55; pitch = -cos(a * 3.14159) * .85; grow = step(cycle, .34);
  } else if (way > 1.5){ // round and round
    float a = uTime * aB.x / aA.z + aB.y * 6.28318; p = aA.xy + vec2(cos(a), sin(a) * .7) * aA.z * (.8 + .2 * sin(a * 1.7 + aB.y * 9.)); d = vec2(-sin(a), cos(a) * .7); y = aA.w + sin(a * 2.3 + aB.y * 30.) * 1.6;
  } else if (way > .5){
    vec2 run = aA.zw - aA.xy; float len = length(run); t = fract(aB.y + uTime * aB.x / len); p += run * t; d = run / len; grow = smoothstep(0., .03, t) * smoothstep(1., .97, t); y = mix(aB.w, aD.z, t);
    vec2 g = p - uGuest.xy; float room = length(g) + .01; p += g / room * max(uGuest.z - room, 0.) * step(y, 3.); // out of the way of something big
#if BIOME == 0
    if (aD.w < -.5){ float z = p.y; p.x = river(z) + aA.x; d = normalize(vec2(river(z + sign(run.y)) - river(z), sign(run.y))); }
#endif
  }
  turn = atan(d.x, d.y); if (abs(aD.w) < .5 && way < 1.5) y += surfaceAt(p); if (aD.w < -.5) y -= .8;
  return vec3(p.x, y, p.y);
}
`;
export const BEING = (LAND: string) => ({
  vertexShader:
    LAND +
    MOTION +
    /* glsl */ `
attribute vec2 aR; attribute vec3 aC, aT; varying vec3 vN, vW, vP, vTint, vTrim; varying float vRole; varying float vId;
void main(){
  float turn, grow, pitch; vec3 at = place(turn, grow, pitch), q = position, m = normal; vRole = aR.x; vP = position; vId = aB.y;
  float pace = aB.x * uTime / max(aB.z, .2), going = step(.5, aD.x) * step(aD.x, 1.5);
#if BEING == 0
  if (aR.x == 4.) q.z += (.55 - q.y) * -sin(pace * 2.6 + aR.y * 1.57 + aB.y * 40.) * .42 * going;
  q.y += abs(sin(pace * 2.6 + aB.y * 40.)) * .022 * going; q.x += sin(uTime * .9 + aB.y * 50.) * .014 * q.y * (1. - going) * step(aB.z, 4.); // people at rest still breathe and shift
#elif BEING == 1
  if (aR.x == 4.){ float beat = sin(uTime * 7. + aB.y * 60.) * smoothstep(-.3, .5, sin(uTime * .6 + aB.y * 20.)); q.y += abs(q.x) * (beat * .55 + .12); }
#elif BEING == 2
  float roll = sin(uTime * .9 + aB.y * 30.) * .07, dip = sin(uTime * .7 + aB.y * 17.) * .05; q.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * q.xy; q.yz = mat2(cos(dip), sin(dip), -sin(dip), cos(dip)) * q.yz;
#elif BEING == 3
  q.y += sin(uTime * 2.4 + q.z * 2.) * .05 * smoothstep(.3, -1., q.z); q.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * q.yz; m.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * m.yz;
#endif
#if BEING == 4
  q.xz += vec2(sin(uTime * .8 + aA.x * .10 + q.y * 2.2), cos(uTime * .6 + aA.y * .10 + q.y * 2.)) * q.y * q.y * .13; // plants in a slow current
#elif BEING == 5
  q.x += sin(uTime * 8. + aB.y * 90. - q.z * 4.) * .10 * (.5 - q.z);
#elif BEING == 6
  if (aR.x == 4.) q.y += abs(q.x) * (sin(uTime * 1.5 + aB.y * 60.) * .34 + .05);
#elif BEING == 7
  float squeeze = sin(uTime * 1.9 + aB.y * 60. + min(q.y, 0.) * 1.6); q.xz *= 1. + squeeze * .13; q.y *= 1. - squeeze * .08;
#endif
  float c = cos(turn), s = sin(turn); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vN = normalize(R * m); vTint = aC; vTrim = aT; vW = at + R * q * aB.z * grow; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader:
    LAND +
    /* glsl */ `
varying vec3 vN, vW, vP, vTint, vTrim; varying float vRole, vId;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; int role = int(vRole + .5);
  vec3 a = vTint; if (role == 1) a = PALE; else if (role == 2) a = vTrim; else if (role == 5) a = vec3(.035, .028, .026);
#if WEAVE == 1
  if (role == 2){ float b = fract(vP.y * 13.); a = mix(a, vec3(.85, .16, .10), step(.62, b)); a = mix(a, vec3(.95, .68, .20), step(.84, b)); a *= .8 + .4 * step(.5, fract(atan(vP.x, vP.z) * 5.)) * step(.3, b); } // bands of colour, as in Andean cloth
#elif WEAVE == 2
  if (role == 0 && vP.y < .12) a = vTrim; if (role == 0 && vP.y > .17 && vP.y < .20) a = vTrim; // a border at the hem
#elif WEAVE == 3
  if (role == 2) a = mix(a, vec3(.03, .025, .02), step(.75, fract(vP.y * 9.)) * step(.5, fract(atan(vP.x, vP.z) * 3.5))); // a patterned cloak
#endif
  float sun = max(dot(n, uSunDir), 0.), side = pow(max(1. - abs(dot(n, rd)), 0.), 3.), under = .55 + .45 * n.y;
  vec3 c = a * (SUNLIGHT * sun + haze(vec3(0., 1., 0.)) * 2.2 * under + haze(normalize(vec3(rd.x, .12, rd.z))) * .5 + FILL * (.5 + .5 * max(dot(n, -rd), 0.)));
  c += haze(normalize(vec3(-rd.x, .1, -rd.z)) ) * side * .5 + SUNLIGHT * .16 * side * max(dot(rd, uSunDir), 0.) * (.3 + a);
  if (role == 6){ float f = vnoise(vP * 48.); c = mix(vTint * .45, mix(vTint, vec3(1.), .25), f) * (haze(vec3(0., 1., 0.)) * 1.6 + SUNLIGHT * .28 * (sun + .35) + vec3(dot(FILL, vec3(.6))) + .16) * (.7 + .3 * n.y); if (vnoise(vP * 62. + vId * 9.) < .34 + .25 * side) discard; }
  c += a * mix(vec3(1.), GLOWC, .45) * .55 * exp(-dist * .075) * (.35 + .65 * max(dot(n, -rd), 0.)); // up close, faces catch the light
  if (role == 3) c = GLOWC * (1.6 + .35 * sin(uTime * 3. + vId * 80.) + .2 * sin(uTime * 11. + vId * 30.));
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`,
});
/** The same, in the look of the world it is for. */
export function beingFor({ look }: Ground, LAND: string) {
  const shader = BEING(LAND);
  return look?.being ? { ...shader, fragmentShader: LAND + look.being } : shader;
}
// Lanterns, windows, fires and beads: soft points of light that move with whoever carries them.
const GLOW = (LAND: string) => ({
  vertexShader:
    LAND +
    MOTION +
    /* glsl */ `
attribute vec3 aC; attribute vec4 aO; varying vec3 vC; varying float vFire, vSeed;
void main(){
  float turn, grow, pitch; vec3 at = place(turn, grow, pitch); float c = cos(turn), s = sin(turn); at += mat3(c, 0., -s, 0., 1., 0., s, 0., c) * aO.xyz * grow;
  if (aD.y > 90.) at.y += sin(uTime * 1.1 + aB.y * 40.) * .10;
  vec4 m = viewMatrix * vec4(at, 1.); float size = abs(aO.w), px = uPx * projectionMatrix[1][1] * size / -m.z; vFire = step(aO.w, 0.); vSeed = aB.y; gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.5, 260.);
  vC = aC * grow * exp(-max(-m.z - 30., 0.) * uFog * .8) * min(1., px / 1.5) * (.88 + .12 * sin(uTime * 7. + aB.y * 90.));
}`,
  fragmentShader:
    LAND +
    /* glsl */ `
varying vec3 vC; varying float vFire, vSeed;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q), a = exp(-d * d * 26.) * 1.6 + exp(-d * d * 5.) * .20;
  if (vFire > .5){ vec2 f = vec2(q.x, -q.y + .15); f.x += (vnoise(vec3(f.y * 3. - uTime * 3.2, vSeed * 40., uTime)) - .5) * .5 * max(f.y + .2, 0.); float w = .24 * (1. - smoothstep(-.35, .75, f.y)) * smoothstep(-.42, -.2, f.y); a = smoothstep(w, w * .2, abs(f.x)) * step(.01, w) * 2.6 + exp(-d * d * 4.) * .30; }
  gl_FragColor = vec4(vC * a * smoothstep(1., .8, d), 1.); }`,
});
// Petals, fireflies, embers and snow.
const MOTE = (LAND: string) => ({
  vertexShader:
    LAND +
    /* glsl */ `
uniform float uPx; attribute vec4 aS; varying vec3 vC; varying float vA;
void main(){ vec3 s = position, w; float k = aS.x, z = aS.y, size = .10;
#if MOTE == 0
  float fall = fract(s.y - uTime * (.020 + .014 * k)); w = vec3(s.x * 130. + uTime * (2. + 2. * k) + sin(uTime * .8 + k * 40.) * 2.5, fall * 64. + 1., s.z * 130. + sin(uTime * .5 + k * 60.) * 2.); w.xz = mod(w.xz - cameraPosition.xz + 65., 130.) - 65. + cameraPosition.xz; vC = mix(vec3(1., .46, .58), vec3(1., .78, .80), k) * .55; size = .20; vA = smoothstep(0., .1, fall) * smoothstep(1., .85, fall) * (.5 + .5 * abs(sin(uTime * 2. + k * 70.)));
#elif MOTE == 1
  w = vec3(s.x * 120. - 40. + sin(uTime * .31 + k * 50.) * 4., 0., -s.z * 130. - 8. + cos(uTime * .27 + k * 80.) * 4.); w.y = land(w.xz) + .6 + s.y * s.y * 9. + sin(uTime * .8 + k * 30.) * .6; vC = mix(uTintA, vec3(1., .85, .5), z) * 1.5; size = .16; vA = pow(.5 + .5 * sin(uTime * (.8 + k) + k * 90.), 4.);
#elif MOTE == 2
  float t = fract(k + uTime * (.16 + .10 * z)); w = s + vec3(sin(t * 9. + k * 50.) * .5 * t + t * t * 2.2, t * (4. + 4. * z), cos(t * 8. + z * 40.) * .5 * t); vC = mix(vec3(1., .55, .16), vec3(1., .14, .03), t) * 2.2; size = .09; vA = (1. - t) * smoothstep(0., .06, t);
#else
  float fall = fract(s.y - uTime * (.030 + .02 * k)); w = vec3(s.x * 90. + sin(uTime * .4 + k * 60.) * 3., fall * 50., s.z * 90. + uTime * .5); w.xz = mod(w.xz - cameraPosition.xz + 45., 90.) - 45. + cameraPosition.xz; vC = vec3(.55, .90, .86) * .34; size = .08; vA = smoothstep(0., .08, fall) * smoothstep(1., .85, fall);
#endif
  vec4 m = viewMatrix * vec4(w, 1.); float px = uPx * projectionMatrix[1][1] * size * 2. / -m.z; gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.6, 40.); vA *= min(1., px / 1.6) * exp(-max(-m.z - 40., 0.) * .012) * smoothstep(2., 9., -m.z);
}`,
  fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * vA * exp(-d * d * 4.) * smoothstep(1., .8, d), 1.); }`,
});

// How light falls on living things in each landscape, as shader constants: sunlight, fill, skin, lamp.
const LOOK: [sun: string, fill: string, skin: string, lamp: string, weave: number][] = [
  ['vec3(.30, .17, .09)', 'vec3(.80, .54, .34)', 'vec3(.42, .27, .19)', 'vec3(1., .60, .26)', 0],
  ['(sunlight() * .9 * lit(vW.xz))', 'vec3(.30, .28, .28)', 'vec3(.55, .42, .34)', 'vec3(1., .62, .28)', 0],
  ['vec3(3.2, 2.1, 1.35)', 'vec3(.26, .27, .30)', 'vec3(.50, .33, .22)', 'vec3(1., .66, .26)', 2],
  ['vec3(4.2, 2.5, 1.3)', 'vec3(.34, .20, .14)', 'vec3(.48, .32, .22)', 'vec3(1., .56, .20)', 0],
  ['vec3(2.5, 2.05, 1.5)', 'vec3(.17, .19, .25)', 'vec3(.46, .30, .22)', 'vec3(1., .62, .28)', 1],
  ['(cavelight(vW, n) * 1.4)', 'vec3(.20, .24, .28)', 'vec3(.42, .27, .19)', 'vec3(1., .60, .26)', 3],
  ['vec3(3.6, 2.0, 1.5)', 'vec3(.34, .20, .28)', 'vec3(.48, .32, .22)', 'vec3(1., .62, .34)', 0],
  [
    '(vec3(.9, 1.35, 1.2) * (.8 + 1.6 * threads(vW.xz + vW.y * .5)))',
    'vec3(.20, .26, .26)',
    'vec3(.50, .36, .27)',
    'vec3(1., .74, .42)',
    0,
  ],
  ['vec3(1.7, 1.8, 1.95)', '(vec3(.15) + thrown(vW, n) * 3.)', 'vec3(.50, .47, .45)', 'vec3(1., .78, .48)', 0],
];

type XZ = [x: number, z: number];
/** A light that someone or something carries. */
interface Lamp {
  o: Triple;
  size: number;
  c?: THREE.Color;
}
interface Dress {
  tint: THREE.Color;
  trim?: THREE.Color;
}
/** One person, animal, boat or home, and how it moves. */
export interface Being extends Dress {
  at: XZ;
  /** Where it walks to, or the size of its circle for things that fly. */
  to?: XZ;
  size: number;
  y?: number;
  y2?: number;
  speed?: number;
  phase?: number;
  turn?: number;
  /** 1 measures height from zero, -1 follows the river, and 0 stands on the ground. */
  fixed?: number;
  /** 0 stands, 1 walks, 2 circles and 3 leaps. */
  way?: number;
  lamp?: Lamp | null;
  pack?: boolean;
}
interface Light {
  a: number[];
  b: number[];
  d: number[];
  c: THREE.Color;
  o: Triple;
  size: number;
}

export class Life {
  /** folk: the people here who have something to say. Fills this.people with { head, spot }. */
  people: { head: THREE.Vector3; spot: number; view: View }[] = [];
  private R: () => number;
  private lights: Light[] = [];
  private fires: number[][] = [];
  private cords: THREE.Vector3[] = [];
  readonly defs: Record<string, string | number>;
  private lamp: THREE.Color;
  private many: number;

  constructor(
    private ground: Ground,
    private world: string,
    folk: Folk[],
    private LAND: string,
  ) {
    this.R = ground.random;
    ground.uniforms.uPx ??= { value: 400 };
    const [sun, fill, pale, lamp, weave] = LOOK[ground.biome];
    this.defs = { SUNLIGHT: sun, FILL: fill, PALE: pale, GLOWC: lamp, WEAVE: weave };
    this.lamp = [
      C('#ffb45e'),
      C('#ffb866'),
      C('#ffbe5c'),
      C('#ff9a48'),
      C('#ffb968'),
      C('#ffae62'),
      C('#ffa870'),
      C('#ffcf7a'),
      C('#ffd9a0'),
    ][ground.biome];
    this.many = ground.high ? 1 : 0.45;
    ground.realm.furnish(this);
    this.finish();
  }
  n(k: number) {
    return Math.max(1, Math.round(k * this.many));
  }
  pick<T>(list: T[]): T {
    return list[Math.floor(this.R() * list.length) % list.length];
  }

  add(model: THREE.BufferGeometry, things: Being[], being = 0) {
    if (!things.length) return;
    const g = new THREE.InstancedBufferGeometry(),
      a: number[] = [],
      b: number[] = [],
      c: number[] = [],
      t: number[] = [],
      d: number[] = [];
    for (const k of ['position', 'normal', 'aR']) g.setAttribute(k, model.attributes[k]);
    for (const q of things) {
      const to = q.to || q.at;
      a.push(q.at[0], q.at[1], to[0], to[1]);
      b.push(q.speed || 0, q.phase ?? this.R(), q.size, q.y || 0);
      d.push(q.way ?? (q.to ? 1 : 0), q.turn || 0, q.y2 ?? q.y ?? 0, q.fixed || 0);
      c.push(q.tint.r, q.tint.g, q.tint.b);
      const m = q.trim || q.tint;
      t.push(m.r, m.g, m.b);
      if (q.lamp)
        this.lights.push({
          a: a.slice(-4),
          b: b.slice(-4),
          d: d.slice(-4),
          c: q.lamp.c || this.lamp,
          o: q.lamp.o,
          size: q.lamp.size,
        });
    }
    for (const [k, v, s] of [
      ['aA', a, 4],
      ['aB', b, 4],
      ['aD', d, 4],
      ['aC', c, 3],
      ['aT', t, 3],
    ] as const)
      g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), s));
    g.instanceCount = things.length;
    const m = new THREE.Mesh(
      g,
      this.ground.material(
        beingFor(this.ground, this.LAND),
        { side: THREE.DoubleSide },
        { ...this.defs, BEING: being },
      ),
    );
    m.frustumCulled = false;
    this.ground.scene.add(m);
  }
  light(x: number, y: number, z: number, size: number, c = this.lamp, fixed = 1) {
    this.lights.push({ a: [x, z, x, z], b: [0, this.R(), 1, y], d: [0, 0, y, fixed], c, o: [0, 0, 0], size });
  }
  fire(x: number, z: number, y: number, size = 5) {
    this.light(x, y + size * 0.13, z, -size, C('#ff8a3a'));
    for (let i = 0; i < this.n(26); i++)
      this.fires.push([x + (this.R() - 0.5) * 0.5, y + 0.3, z + (this.R() - 0.5) * 0.5, this.R(), this.R()]);
  }
  motes(kind: number, count = 0) {
    const p: number[] = [],
      s: number[] = [];
    if (kind === 2)
      this.fires.forEach((f) => {
        p.push(f[0], f[1], f[2]);
        s.push(f[3], f[4], 0, 0);
      });
    else
      for (let i = 0; i < this.n(count); i++) {
        p.push(this.R(), this.R(), this.R());
        s.push(this.R(), this.R(), 0, 0);
      }
    if (!p.length) return;
    const g = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
        .setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)),
      m = new THREE.Points(
        g,
        this.ground.material(
          MOTE(this.LAND),
          { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
          { MOTE: kind },
        ),
      );
    m.frustumCulled = false;
    this.ground.scene.add(m);
  }
  /** A cord that sags between two points, with something hanging along it. */
  cord(a: THREE.Vector3, b: THREE.Vector3, sag: number, beads: number, each: (at: THREE.Vector3, i: number) => void) {
    const at = (t: number) =>
        V()
          .lerpVectors(a, b, t)
          .setY(a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * sag),
      p = [];
    for (let i = 0; i < 24; i++) p.push(at(i / 24), at((i + 1) / 24));
    this.cords.push(...p);
    for (let i = 1; i <= beads; i++) each(at(i / (beads + 1)), i);
  }
  /** A string that hangs straight down. */
  hang(from: THREE.Vector3, long: number) {
    this.cords.push(from.clone(), from.clone().setY(from.y - long));
  }
  private finish() {
    this.motes(2);
    if (this.cords.length) {
      const l = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(this.cords),
        new THREE.LineBasicMaterial({ color: C(this.world === 'yachay' ? '#c9a06a' : '#3a2a20') }),
      );
      l.frustumCulled = false;
      this.ground.scene.add(l);
    }
    if (!this.lights.length) return;
    const g = new THREE.BufferGeometry(),
      f = (k: (l: Light) => number[], s: number) => new THREE.Float32BufferAttribute(this.lights.flatMap(k), s);
    g.setAttribute(
      'position',
      f(() => [0, 0, 0], 3),
    )
      .setAttribute(
        'aA',
        f((l) => l.a, 4),
      )
      .setAttribute(
        'aB',
        f((l) => l.b, 4),
      )
      .setAttribute(
        'aD',
        f((l) => l.d, 4),
      )
      .setAttribute(
        'aC',
        f((l) => [l.c.r, l.c.g, l.c.b], 3),
      )
      .setAttribute(
        'aO',
        f((l) => [...l.o, l.size], 4),
      );
    const s = GLOW(this.LAND);
    s.vertexShader = s.vertexShader.replace('attribute vec3 aC;', 'uniform float uPx; attribute vec3 aC;');
    const m = new THREE.Points(
      g,
      this.ground.material(s, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.frustumCulled = false;
    this.ground.scene.add(m);
  }
  /** Someone who will talk to you. */
  dress(robes: string[], trims: string[]): Dress {
    return { tint: C(this.pick(robes)), trim: C(this.pick(trims)) };
  }
  birds(count: number, x: number, z: number, r: number, y: number, size: number, tint: THREE.Color) {
    this.add(
      bird(),
      Array.from({ length: this.n(count) }, () => ({
        at: [x + (this.R() - 0.5) * 24, z + (this.R() - 0.5) * 24],
        to: [r * (0.6 + this.R() * 0.7), y + this.R() * 9],
        way: 2,
        speed: 7 + this.R() * 4,
        size: size * (0.8 + this.R() * 0.4),
        tint,
      })),
      1,
    );
  }
}
