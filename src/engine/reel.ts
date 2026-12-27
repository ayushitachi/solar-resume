// Eiga, the world of films: a silver plain where colour only comes from the screens. Four of them stand here, each with
// its own film and its own audience, and visitors fly past on the back of a dragon.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import { Act, type Cloth, Figures, Rig } from './figure';
import { Dragon } from './dragon';
import { FILMS, Films } from './films';

import type { Ground } from './ground';
import type { Life } from './life';
import { Stuff } from './loose';
import { C, V } from './models';
import { curve, type Layout, Realm, type XZ } from './realm';
import { aisleLamp, booth, filmCamera, habitat, lounger, mast, type Place, Props, stand } from './studio';

const RIM = 330;
/** A screen, and how far above the ground it starts. */
export const WIDE = 58,
  TALL = 29,
  FOOT = 7;
/** Every screen, and which way it faces. The order is that of the landmarks. */
const SCREENS = [
  { x: -176, z: -70, turn: 0.5 },
  { x: -72, z: -132, turn: 0.12 },
  { x: 72, z: -132, turn: -0.12 },
  { x: 176, z: -70, turn: -0.5 },
];
const front = (i: number, far: number, side = 0) => {
  const s = SCREENS[i];
  return {
    x: s.x + Math.sin(s.turn) * far + Math.cos(s.turn) * side,
    z: s.z + Math.cos(s.turn) * far - Math.sin(s.turn) * side,
  };
};
const BOOTH = 78; // from a screen to its projector
/** Where people live. */
const TOWNS: XZ[] = [
  { x: 0, z: 70 },
  { x: -214, z: 96 },
  { x: 214, z: 96 },
];

export function cinema(): Layout {
  const v2 = (p: XZ) => new THREE.Vector2(p.x, p.z),
    v3 = (p: XZ, y: number) => new THREE.Vector3(p.x, y, p.z),
    gates = [new THREE.Vector2(-104, 22), new THREE.Vector2(104, 22)];
  return {
    spots: SCREENS.map(({ x, z }) => ({ x, z, top: FOOT + TALL + 2 })),
    gates,
    hearts: [new THREE.Vector2(-124, -101), new THREE.Vector2(124, -101)],
    trails: [
      curve([gates[0], v2(front(0, 64)), v2(front(0, 30)), v2(front(1, 34)), v2(front(1, 60))]),
      curve([gates[1], v2(front(3, 64)), v2(front(3, 30)), v2(front(2, 34)), v2(front(2, 60))]),
      curve([gates[0], new THREE.Vector2(-40, 44), new THREE.Vector2(40, 44), gates[1]]),
      curve([v2(front(1, 34)), v2(front(2, 34))]),
    ],
    views: [
      { eye: new THREE.Vector3(-70, 34, 62), aim: new THREE.Vector3(-108, 16, -100) },
      ...SCREENS.map((s, i) => ({ eye: v3(front(i, 62, 12), 17), aim: v3(s, 20) })),
    ],
  };
}

const f1 = (n: number) => n.toFixed(2);
const v2 = (p: XZ) => `vec2(${f1(p.x)}, ${f1(p.z)})`;
export const REEL = /* glsl */ `
#if BIOME == 8
uniform sampler2D uFilm;
const vec3 SHINE[4] = vec3[4](vec3(1., .66, .36), vec3(1., .50, .20), vec3(.36, .62, 1.), vec3(.86, .92, .46));
const vec2 STOOD[4] = vec2[4](${SCREENS.map(v2).join(', ')});
const vec2 FACES[4] = vec2[4](${SCREENS.map((s) => v2({ x: Math.sin(s.turn), z: Math.cos(s.turn) })).join(', ')});
/** One crater to a square at most: a bowl, a raised rim, and what was thrown out round it. */
float crater(vec2 p, float cell, float seed, float many){
  vec2 b = floor(p / cell); vec3 h = hash33(vec3(b, seed)); if (h.z > many) return 0.; float k = h.z / many, size = .10 + .17 * fract(k * 43.7), old = fract(k * 91.3), r = length(p / cell - b - .5 - (h.xy - .5) * (1. - size * 3.8)) / size; if (r > 1.9) return 0.;
  float deep = size * cell * mix(.42, .13, old), rim = mix(.26, .12, old); if (r > 1.) return deep * rim * square(square((1.9 - r) / .9));
  float q = r * r * (1. + rim) - 1.; return deep * max(q, -.82 + .10 * r); // big ones have a flat floor
}
float silver(vec2 p){
  float far = length(p), level = 1.; for (int i = 0; i < 4; i++) level = min(level, smoothstep(44., 80., distance(p, STOOD[i] + FACES[i] * 34.)));
  level = min(level, smoothstep(24., 56., distance(p, ${v2(TOWNS[0])}))); level = min(level, smoothstep(22., 52., distance(vec2(abs(p.x), p.y), ${v2(TOWNS[2])})));
  float roll = (vnoise(vec3(p * .0105, 2.)) - .5) * 15. + (vnoise(vec3(p * .034, 5.)) - .5) * 4.2, holes = crater(p + 40., 171., 3., .8) + crater(p, 76., 8., .75) + crater(p + 13., 31., 11., .62) + crater(p + 5., 12.7, 14., .5);
  float h = (roll + holes) * level + roll * .10 * (1. - level) + (vnoise(vec3(p * .31, 1.)) - .5) * .28;
  // Old round mountains stand about the plain, highest in the north, under the Earth.
  if (far > 330.){ float north = -p.y / far, m = vnoise(vec3(p * .0043, 4.)) * .66 + vnoise(vec3(p * .0105, 7.)) * .27 + vnoise(vec3(p * .029, 9.)) * .07; h += smoothstep(340., 660., far) * (10. + 118. * smoothstep(.28, .86, m) * (.62 + .45 * smoothstep(-.2, .9, north))) + crater(p + 90., 330., 21., .6) * smoothstep(400., 700., far); }
  return h;
}
/** A place on one of the films. q: x from -1 to 1, y from -.5 to .5. lod: how much to blur it. */
vec3 reel(int film, vec2 q, float lod){ vec2 cell = vec2(film % 2, film / 2); q = clamp(vec2(q.x * .5, q.y), -.49, .49); return textureLod(uFilm, (cell + .5 + q) * .5, lod).rgb; }
/** The screens as seen along a ray from w: their colour, and whether there is one there. */
vec4 seen(vec3 w, vec3 r, float lod){
  for (int i = 0; i < 4; i++){ vec2 f = FACES[i]; float k = dot(r.xz, f); if (k > -.02) continue; vec2 to = STOOD[i] - w.xz; float t = dot(to, f) / k; if (t < 0.) continue; vec2 q = vec2(dot(w.xz + r.xz * t - STOOD[i], vec2(f.y, -f.x)) * ${f1(2 / WIDE)}, (w.y + r.y * t - ${f1(FOOT + TALL / 2)}) * ${(1 / TALL).toFixed(4)}); vec2 e = smoothstep(vec2(1., .5) * (1.03 + lod * .03), vec2(1., .5) * (.97 - lod * .03), abs(q)); if (e.x * e.y > 0.) return vec4(reel(i, q, lod), e.x * e.y); }
  return vec4(0.);
}
vec3 screened(vec3 w, vec3 r, vec3 c){ vec4 s = seen(w, r, 2.); return mix(c, s.rgb * 1.3, s.a); }
/** Colour that the screens throw on whatever is in front of them, and the lamps of the towns. */
vec3 thrown(vec3 w, vec3 n){
  vec3 c = vec3(0.); float lod = log2(float(textureSize(uFilm, 0).x)) - 3.;
  for (int i = 0; i < 4; i++){ vec3 to = vec3(STOOD[i].x, ${f1(FOOT + TALL / 2)}, STOOD[i].y) - w; float d = length(to), k = max(-dot(to.xz, FACES[i]) / d, 0.); if (k <= 0. || d > 240.) continue; vec3 a = reel(i, vec2(0.), lod); a = mix(a, SHINE[i] * dot(a, vec3(.4)), .45); c += a * k * (.22 + .78 * max(dot(n, to) / d, 0.)) * 2.6 / (1. + d * d / 900.) * smoothstep(240., 150., d); }
  vec3 lamp = vec3(0., 3.4, ${f1(TOWNS[0].z)}) - w; if (dot(lamp, lamp) > 1600.) lamp = vec3(${f1(TOWNS[2].x)} * sign(w.x), 3.4, ${f1(TOWNS[2].z)}) - w; float d2 = dot(lamp, lamp); if (d2 < 1600.) c += vec3(1., .62, .30) * (.3 + .7 * max(dot(n, lamp) / sqrt(d2), 0.)) * 1.5 / (1. + d2 / 26.) * smoothstep(1600., 500., d2);
  return c;
}
#endif
`;

const SCREEN = {
  vertex: `attribute vec4 aA; varying vec2 vQ; varying vec3 vW, vN; varying float vI; void main(){ vQ = position.xy; vI = aA.w; float c = cos(aA.z), s = sin(aA.z), x = position.x * ${f1(WIDE + 1.6)}, z = position.x * position.x * 8.8 + position.z; vW = vec3(aA.x + x * c + z * s, ${f1(FOOT - 0.8)} + (position.y + .5) * ${f1(TALL + 1.6)}, aA.y - x * s + z * c); vec2 m = normalize(vec2(-position.x * ${f1(17.6 / WIDE)}, 1.)); vN = vec3(m.x * c + m.y * s, 0., -m.x * s + m.y * c); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW, vN; varying float vI;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), c; vec2 m = vec2(vQ.x * ${f1(WIDE + 1.6)}, vQ.y * ${f1(TALL + 1.6)}); bool back = dot(n, rd) > 0.;
  if (back){ // sheets of metal on ribs
    n = -n; vec2 g = abs(fract(m / vec2(4.1, 3.6)) - .5); float seam = smoothstep(.485, .495, max(g.x, g.y)); vec4 d = texture2D(uDetail, m * .07), d2 = texture2D(uDetail, m * vec2(.9, .05)); float tone = hash13(vec3(floor(m / vec2(4.1, 3.6)), 3.)); n = normalize(n + (d.b - .5) * .10 + (tone - .5) * .05);
    vec3 a = vec3(.20, .20, .205) * (.72 + .3 * tone + .35 * (d.r - .5) - .22 * d2.g) * (1. - .75 * seam); vec2 u = abs(fract(m / vec2(4.1, 3.6)) - .5) * vec2(4.1, 3.6); a *= 1. - .6 * smoothstep(.05, .02, length(u - vec2(1.85, 1.6))); c = a * (SUNC * max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist) + ambient(n)); vec3 r = reflect(rd, n); c += haze(r) * .3 + SUNC * .05 * pow(max(dot(r, uSunDir), 0.), 18.) * (1. - seam); }
  else {
    int i = int(vI + .5); vec2 q = m / vec2(${f1(WIDE / 2)}, ${f1(TALL)}), uv = (vec2(i % 2, i / 2) + .5 + clamp(vec2(q.x * .5, q.y), -.4985, .4985)) * .5; vec2 e = smoothstep(vec2(1., .5), vec2(.994, .492), abs(q)); c = texture2D(uFilm, uv).rgb * 1.42;
    float weave = smoothstep(16., 5., dist); c *= 1. - weave * .22 * smoothstep(.30, .42, length(fract(m * 9.) - .5)) ; c *= .985 + .03 * hash13(vec3(floor(uTime * 24.), vI, 1.)); vec2 mote = floor(vec2(q.x, q.y) * 260.); c += step(.99994, hash13(vec3(mote, floor(uTime * 12.)))) * .35;
    float lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist); c = mix(vec3(.010) + .02 * SUNC * lit, c + .10 * SUNC * lit, e.x * e.y); }
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};
/** Light on its way from a projector to a screen, seen in the dust that hangs there. The film is in it already. */
const LONG = BOOTH - 7.4;
const BEAM = {
  vertex: `attribute vec4 aA; varying vec3 vW; varying float vI; flat varying vec4 vA; void main(){ vA = aA; vI = aA.w; float k = position.z, c = cos(aA.z), s = sin(aA.z); vec2 w = position.xy * mix(vec2(${f1(WIDE / 2)}, ${f1(TALL / 2)}), vec2(.5, .35), k); vec3 q = vec3(w.x, mix(${f1(FOOT + TALL / 2)}, 15.5, k) + w.y, 2.6 + k * ${f1(LONG)}); vW = vec3(aA.x + q.x * c + q.z * s, q.y, aA.y - q.x * s + q.z * c); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec3 vW; varying float vI; flat varying vec4 vA;
vec3 local(vec3 w){ float c = cos(vA.z), s = sin(vA.z); return vec3(w.x * c - w.z * s, w.y, w.x * s + w.z * c); }
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, o = local(cameraPosition - vec3(vA.x, 0., vA.y)), d = local(rd); float a = 0., b = dist;
  // Where the ray is inside the beam: six flat sides, each a straight sum.
  vec4 wide = vec4(${f1(WIDE / 2)}, ${((0.5 - WIDE / 2) / LONG).toFixed(5)}, ${f1(TALL / 2)}, ${((0.35 - TALL / 2) / LONG).toFixed(5)}); float fall = ${((15.5 - FOOT - TALL / 2) / LONG).toFixed(5)}; float z0 = o.z - 2.6, y0 = o.y - ${f1(FOOT + TALL / 2)} - z0 * fall, dy = d.y - d.z * fall;
  for (int i = 0; i < 4; i++){ float g = i < 2 ? 1. : 0., s = i % 2 == 0 ? 1. : -1., f0 = g > .5 ? s * o.x - wide.x - wide.y * z0 : s * y0 - wide.z - wide.w * z0, f1 = g > .5 ? s * d.x - wide.y * d.z : s * dy - wide.w * d.z; if (abs(f1) < 1e-5) continue; float t = -f0 / f1; if (f1 > 0.) b = min(b, t); else a = max(a, t); }
  float l = b - a; if (l <= .01){ gl_FragColor = vec4(0.); return; } int film = int(vI + .5); vec3 c = vec3(0.); float jit = hash13(vec3(gl_FragCoord.xy, 3.));
  for (int i = 0; i < STEPS; i++){ float t = a + l * (float(i) + jit) / float(STEPS), z = z0 + d.z * t; vec2 q = vec2((o.x + d.x * t) / (wide.x + wide.y * z), (y0 + dy * t) / (wide.z + wide.w * z)); vec3 w = cameraPosition + rd * t; float dust = texture2D(uDetail, w.xz * .013 + w.y * .021 + uTime * .0012).r * .7 + texture2D(uDetail, w.xy * .05 - uTime * .002).r * .5; vec2 e = smoothstep(vec2(1.), vec2(.86), abs(q)); float k = z / ${f1(LONG)}; c += reel(film, q * vec2(1., .5), 5.) * e.x * e.y * dust * (.10 + 1.5 * k * k * k * k + .25 * k * k); }
  c *= l / float(STEPS) * .013 * smoothstep(0., 16., dist); gl_FragColor = vec4(c / (1. + dot(c, vec3(.3))), 1.);
}`,
};

// Suits that keep people alive out here, with bright bands so that they can find one another.
const ROBES = ['#c9c6be', '#a7a59e', '#8b8e96', '#d6d0c2', '#6a6d75', '#b9a98c'],
  TRIMS = ['#b5532a', '#3a3d45', '#c29033', '#dcd8ce', '#7c2f24'];

export class Reel extends Realm {
  protected override raised = 15;
  readonly words = {
    found: 'screens',
    touch: 'Drag on the left to steer the dragon, and on the right to look around. Push further to fly faster.',
    keys: 'Steer the dragon with W, A, S and D or the arrows, and hold Shift to fly faster. Drag to look around. E lands, so you can walk among the audience.',
    on: 'Fly the dragon',
    off: 'Land and walk',
  };
  private homes: (XZ & { yard: XZ })[] = [];
  private rows: (XZ & { i: number })[] = [];
  private sets: XZ[] = [];
  private films: Films;
  /** Things that stand still. They are put on the ground once its shape is known. */
  private built: Props[] = [];
  private figures: Figures[] = [];
  private standing: [Figures, (XZ & { up: number; turn: number; act: Act; size: number })[]][] = [];
  private ahead = V();
  private toward = V();

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    this.films = new Films(ground);
    ground.uniforms.uFilm = { value: this.films.texture };
    const add = (
      g: THREE.BufferGeometry,
      s: { vertex: string; fragment: string },
      extra: THREE.ShaderMaterialParameters = {},
      defines: Record<string, number> = {},
    ) => {
      const many = new THREE.InstancedBufferGeometry();
      many.index = g.index;
      many.setAttribute('position', g.attributes.position);
      many.setAttribute(
        'aA',
        new THREE.InstancedBufferAttribute(new Float32Array(SCREENS.flatMap((q, i) => [q.x, q.z, q.turn, i])), 4),
      );
      many.instanceCount = SCREENS.length;
      const m = new THREE.Mesh(
        many,
        ground.material({ vertexShader: LAND + s.vertex, fragmentShader: LAND + s.fragment }, extra, defines),
      );
      m.frustumCulled = false;
      ground.scene.add(m);
      return m;
    };
    const screens = add(new THREE.PlaneGeometry(1, 1, 32, 1), SCREEN, { side: THREE.DoubleSide });
    ground.shadows?.cast(screens);
    // Only the far sides of the beam are drawn. Each looks back through it to where the ray came in.
    add(
      new THREE.BoxGeometry(2, 2, 1).translate(0, 0, 0.5),
      BEAM,
      { transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending },
      { STEPS: ground.high ? 10 : 5 },
    ).renderOrder = 4;
    SCREENS.forEach((s, i) => {
      for (let k = -7; k <= 7; k++) {
        const q = front(i, -1, k * 4.1);
        this.solids.put(q.x, q.z, 2.2, 7);
        this.bounds.put(q.x, q.z, 2.6, 7);
      }
      const b = front(i, BOOTH);
      this.solids.put(b.x, b.z, 3.4, 7);
      this.bounds.put(b.x, b.z, 3, 7);
      for (let row = 0; row < 5; row++)
        for (let k = -6; k <= 6; k++)
          if (k) {
            const q = front(i, 24 + row * 5, k * 2.7 - Math.sign(k) * 0.6);
            this.rows.push({ ...q, i });
            this.solids.put(q.x, q.z, 0.5);
          }
    });
    for (const yard of TOWNS) {
      const from = R() * 6.283,
        n = yard === TOWNS[0] ? 7 : 5;
      this.solids.put(yard.x, yard.z, 1.4);
      for (let k = 0; k < n; k++) {
        const a = from + ((k + (R() - 0.5) * 0.3) / n) * 6.283,
          r = 19 + R() * 4;
        this.homes.push({ x: yard.x + Math.sin(a) * r, z: yard.z + Math.cos(a) * r, yard });
      }
    }
    for (const h of this.homes) this.solids.put(h.x, h.z, 4.9);
    // Film cameras, left where something is being shot.
    for (let guard = 0; this.sets.length < 14 && guard < 400; guard++) {
      const a = R() * 6.283,
        r = 34 + Math.sqrt(R()) * 210,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (this.solids.inside(x, z, 5) || this.rows.some((q) => Math.hypot(q.x - x, q.z - z) < 9)) continue;
      this.sets.push({ x, z });
      this.solids.put(x, z, 0.9);
    }
  }

  furnish(life: Life) {
    const { R, ground, LAND } = this,
      fine = ground.high,
      put = (model: THREE.BufferGeometry, places: Place[]) => {
        const p = new Props(ground, LAND, model, places);
        this.built.push(p);
        return p;
      },
      white = C('#c4c2bc'),
      grey = C('#6c6f76'),
      rust = C('#a8482a');
    put(
      stand(WIDE, TALL, FOOT, fine),
      SCREENS.map((s) => ({ x: s.x, z: s.z, turn: s.turn, tint: grey, trim: C('#b9bbc0') })),
    );
    put(
      booth(fine),
      SCREENS.map((s, i) => ({ ...front(i, BOOTH), turn: s.turn, tint: white, trim: rust })),
    );
    const reds = ['#8e2f22', '#7a2a20', '#99402a'];
    put(
      lounger(),
      this.rows.map((q) => ({
        ...q,
        turn: SCREENS[q.i].turn + Math.PI,
        tint: C(life.pick(reds)),
        trim: C('#9a9ca2'),
      })),
    );
    put(
      habitat(fine),
      this.homes.map((h) => ({
        ...h,
        turn: Math.atan2(h.yard.x - h.x, h.yard.z - h.z),
        size: 0.92 + R() * 0.3,
        tint: C(life.pick(['#bdbbb5', '#a9a8a4', '#c9c4b8'])),
        trim: C(life.pick(['#a8482a', '#4c5058', '#b8862e'])),
      })),
    );
    put(
      mast(fine),
      TOWNS.map((t) => ({ ...t, turn: R() * 6, tint: grey, trim: rust })),
    );
    const shoots = this.sets.map((t) => ({
        ...t,
        turn: R() * 6.283,
        size: 1.05 + R() * 0.35,
        tint: C('#3b3d43'),
        trim: white,
      })),
      cameras = put(filmCamera(), shoots);
    shoots.forEach(({ x, z, size, tint }, i) =>
      this.props.push({ x, z, r: 0.5, h: 2.3 * size, tint, stuff: Stuff.Metal, hide: (gone) => cameras.hide(i, gone) }),
    );
    put(
      aisleLamp(),
      SCREENS.flatMap((s, i) =>
        [0, 1, 2, 3, 4, 5].flatMap((row) =>
          [1, -1].map((side) => ({ ...front(i, 21.5 + row * 5, side * 1.15), turn: s.turn, tint: grey, trim: grey })),
        ),
      ),
    );
    // Rock thrown out of the craters, most of it small.
    const rocks: (XZ & { up: number; turn: number; act: Act; size: number })[] = [];
    for (let guard = 0; rocks.length < life.n(190) && guard < 2000; guard++) {
      const a = R() * 6.283,
        r = 12 + Math.sqrt(R()) * 330,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        size = 0.55 + R() ** 5 * 7.5;
      if (this.solids.inside(x, z, size * 0.7 + 1.5) || this.rows.some((q) => Math.hypot(q.x - x, q.z - z) < 7))
        continue;
      rocks.push({ x, z, up: -0.16 * size, turn: R() * 6.283, act: Act.Idle, size });
      if (size > 1.3) this.solids.put(x, z, size * 0.42);
    }
    const stone = C('#8d8a86'),
      boulders = new Figures(
        ground,
        LAND,
        'eiga-boulder',
        rocks.map(() => ({ tint: stone.clone().multiplyScalar(0.75 + R() * 0.45), trim: stone })),
        { rig: Rig.Still, near: 46, defines: { WEAVE: '1.1', ROUGH: '1.5', DUSTY: '1.1' } },
      );
    this.figures.push(boulders);
    this.standing.push([boulders, rocks]);
    // Powers can break the ones that are no taller than a house.
    for (const [i, { x, z, up, turn, size }] of rocks.entries())
      if (size > 1 && size < 5)
        this.props.push({
          x,
          z,
          r: size * 0.42,
          h: size * 0.7,
          tint: stone,
          hide: (gone) => boulders.set(i, x, this.height(x, z) + up, z, turn, Act.Idle, gone ? 0 : size, 0),
        });
    // Most of the seats are taken.
    const taken = this.rows.filter(() => R() < 0.48).slice(0, 200),
      seated = taken.filter((_, i) => fine || i % 5 < 2);
    ['eiga-filmgoer', 'eiga-crew'].forEach((model, k) => {
      const here = seated.filter((_, i) => (i % 4 ? 0 : 1) === k),
        them = new Figures(
          ground,
          LAND,
          model,
          here.map(() => life.dress(ROBES, TRIMS) as Cloth),
          { near: 15 },
        );
      this.figures.push(them);
      this.standing.push([
        them,
        here.map((q) => ({
          ...q,
          up: 0.25,
          turn: SCREENS[q.i].turn + Math.PI + (R() - 0.5) * 0.12,
          act: Act.Sit,
          size: 2.1 + R() * 0.25,
        })),
      ]);
    });
    this.settleDown();
  }
  /** Put everything that stands still on the ground. */
  private settleDown() {
    const at = (x: number, z: number) => this.height(x, z);
    for (const p of this.built) p.place(at);
    for (const [f, list] of this.standing)
      list.forEach(({ x, z, up, turn, act, size }, i) => f.set(i, x, at(x, z) + up, z, turn, act, size, 0));
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 60 : 26); i++) {
      const h = this.homes[i % this.homes.length],
        { yard } = h,
        door = Math.atan2(yard.x - h.x, yard.z - h.z),
        a = R() * 6.283,
        b = R() * 6.283,
        near = [...this.sets].sort((p, q) => Math.hypot(p.x - h.x, p.z - h.z) - Math.hypot(q.x - h.x, q.z - h.z)),
        // Every other one films something. The rest have things to do at home.
        shoot = i % 2 ? near[Math.floor(R() * 3) % near.length] : null,
        see = shoot ?? yard,
        far = shoot ? 1.9 + R() * 1.6 : 7 + R() * 4;
      people.push({
        home: { x: h.x + Math.sin(door) * 8, z: h.z + Math.cos(door) * 8 },
        work: { x: see.x + Math.sin(a) * far, z: see.z + Math.cos(a) * far, see },
        rest: { x: yard.x + Math.sin(b) * 3.6, z: yard.z + Math.cos(b) * 3.6, see: yard },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['eiga-filmgoer', 'eiga-crew'],
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => ({ ...front(f.at ?? i, 15, 3), face: SCREENS[f.at ?? i].turn })),
      people,
    });
    this.ride = new Dragon(this, ground, this.LAND);
  }

  override update(dt: number, eye: THREE.Vector3) {
    super.update(dt, eye);
    for (const f of this.figures) f.send();
  }
  /** Move the films on, those in sight first. */
  override prepare(renderer: THREE.WebGLRenderer) {
    const { camera } = this.ground,
      { ahead, toward } = this;
    camera.getWorldDirection(ahead);
    const seen = SCREENS.map((s) => {
      toward.set(s.x, FOOT + TALL / 2, s.z).sub(camera.position);
      const far = toward.length(),
        faces = -(toward.x * Math.sin(s.turn) + toward.z * Math.cos(s.turn));
      return faces > 0 && toward.dot(ahead) > far * 0.55 - 30 ? 1 : 0;
    });
    this.films.run(renderer, seen);
  }
  override bake(renderer: THREE.WebGLRenderer) {
    return [
      ...super.bake(renderer),
      () => this.settleDown(),
      ...Array.from({ length: FILMS }, (_, i) => () => this.films.show(renderer, i)),
    ];
  }
  override dispose() {
    super.dispose();
    this.films.dispose();
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#44464c';
    c.fillRect(0, 0, size, size);
    for (let x = -RIM; x < RIM; x += 10)
      for (let z = -RIM; z < RIM; z += 10) {
        const h = this.height(x, z);
        c.fillStyle = h > 0 ? '#a8aab2' : '#17181c';
        c.globalAlpha = Math.min(0.5, Math.abs(h) / 14);
        c.fillRect(at(x), at(z), at(11) - at(0), at(11) - at(0));
      }
    c.globalAlpha = 1;
    c.lineWidth = Math.max(2, at(5) - at(0));
    SCREENS.forEach((s, i) => {
      const a = front(i, 0, -WIDE / 2),
        b = front(i, 0, WIDE / 2);
      c.strokeStyle = ['#ffb060', '#ff8a34', '#6ab0ff', '#a8e070'][i];
      c.beginPath();
      c.moveTo(at(a.x), at(a.z));
      c.lineTo(at(b.x), at(b.z));
      c.stroke();
    });
  }
}
