// Kōrero, the world for getting in touch: a still sea inside a cave so big that it has weather. Glow-worms cover the roof
// and the water repeats them. Three lighthouses stand where the roof is open. When one of them speaks, a ring of light
// runs out over the water, and the next one answers when it arrives.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import type { Ground } from './ground';
import type { Being, Life } from './life';
import { boat, C, house, person, V } from './models';
import { curve, type Layout, Realm, type XZ } from './realm';
import { Boat, skiff, WAKE_GLSL } from './sail';

const RIM = 330;
const LEVEL = -0.8; // the water
const LIGHTS = [
  { x: -96, z: -8 },
  { x: 8, z: -128 },
  { x: 112, z: 14 },
];
/** Smaller islands, where people live. */
const ISLES = [
  { x: -34, z: 74, r: 17 },
  { x: 92, z: 122, r: 20 },
  { x: -176, z: 82, r: 18 },
  { x: -128, z: -132, r: 21 },
  { x: 142, z: -120, r: 18 },
  { x: -36, z: 206, r: 18 },
  { x: 226, z: -10, r: 15 },
];
const ROOF = 74;

export function cavern(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    gates = [v2(-72, 74), v2(16, -44), v2(82, 86)];
  return {
    spots: LIGHTS.map((s, i) => ({ ...s, top: [38, 45, 36][i] })),
    gates,
    hearts: LIGHTS.map((s) => v2(s.x, s.z)),
    trails: [
      curve([v2(10, 128), v2(-4, 40), gates[0], v2(-66, 20)]),
      curve([v2(-4, 40), gates[1], v2(12, -98)]),
      curve([v2(-4, 40), v2(44, 60), gates[2], v2(104, 46)]),
      curve([v2(-66, 20), v2(-60, -80), v2(-26, -110)]),
      curve([v2(42, -110), v2(96, -70), v2(122, -20)]),
    ],
    views: [
      { eye: v3(12, 11, 136), aim: v3(6, 20, -60) },
      ...LIGHTS.map((s, i) => {
        const a = [0.5, -0.35, -0.5][i];
        return { eye: v3(s.x + Math.sin(a) * 52, 9, s.z + Math.cos(a) * 52), aim: v3(s.x, 19, s.z) };
      }),
    ],
  };
}

const f1 = (n: number) => n.toFixed(1),
  at2 = (p: XZ) => `vec2(${f1(p.x)}, ${f1(p.z)})`;
export const CAVE = /* glsl */ `
#if BIOME == 5
float isles(vec2 p){
  float w = (vnoise(vec3(p * .055, 2.)) - .5) * 12. + (vnoise(vec3(p * .19, 5.)) - .5) * 4., d = 1e3;
  ${LIGHTS.map((s) => `d = min(d, distance(p, ${at2(s)}) - 23.);`).join(' ')}
  ${ISLES.map((s) => `d = min(d, distance(p, ${at2(s)}) - ${f1(s.r)});`).join(' ')}
  return mix(2.6, -6., smoothstep(-7., 8., d + w * .8)) + (vnoise(vec3(p * .3, 1.)) - .5) * .8;
}
float open(vec2 p){ float d = 1e3; ${LIGHTS.map((s) => `d = min(d, distance(p, ${at2(s)}));`).join(' ')} return d + (vnoise(vec3(p * .07, 8.)) - .5) * 20.; }
/** The underside of the roof. */
float roof(vec2 p){
  float o = open(p), big = vnoise(vec3(p * .013, 4.)), mid = vnoise(vec3(p * .05, 6.)), teeth = pow(max(vnoise(vec3(p * .17, 7.)), 0.), 4.) * 46. * smoothstep(.45, .7, big + (mid - .5) * .5);
  return ${f1(ROOF)} + (big - .5) * 46. + (mid - .5) * 15. - teeth * smoothstep(30., 60., o) + 46. * square(smoothstep(52., 24., o));
}
/** Glow-worms: points of light on the roof, thickest in drifts. far: metres to the eye, so that points never get too small to draw. */
float worms(vec2 p, float far){
  float drift = smoothstep(.36, .72, vnoise(vec3(p * .024, 3.)) * .65 + vnoise(vec3(p * .09, 9.)) * .35), s = 0.;
  for (int k = 0; k < 2; k++){ float cell = k == 0 ? 3.1 : 1.3; vec2 q = p / cell + float(k) * 17.3; vec3 h = hash33(vec3(floor(q), 5.)); float size = max(k == 0 ? .17 : .08, far * .0011), r = length(fract(q) - .5 - (h.xy - .5) * .6) * cell;
    float fade = smoothstep(cell * .42, cell * .22, size); if (fade <= 0.){ s += .05 * drift; continue; } s += step(h.z, .25 + drift * .7) * exp(-r * r / (size * size)) * min(1., square((k == 0 ? .30 : .13) / size)) * fade * (.55 + .45 * sin(uTime * (.5 + h.x) + h.y * 40.)) * (k == 0 ? 1.5 : 1.) + (1. - fade) * .05 * drift; }
  return s * (.15 + drift);
}
/** The rings of light that carry a conversation from one lighthouse to the next. */
vec3 talk(vec2 p, vec3 tones[3]){
  vec3 c = vec3(0.); vec2 at[3]; ${LIGHTS.map((s, i) => `at[${i}] = ${at2(s)};`).join(' ')}
  for (int i = 0; i < 3; i++){ float t = mod(uTime * .9 - float(i) * 7., 21.), d = distance(p, at[i]), r = t * 23., back = (r - d) / 9.; float front = exp(-square((d - r) / 1.7)), tail = back > 0. ? exp(-back) * .28 * (.5 + .5 * sin(d * 1.3)) : 0.; c += tones[i] * (front + tail) * exp(-r / 120.) * smoothstep(21., 15., t); }
  return c;
}
const vec3 TONES[3] = vec3[3](vec3(1., .66, .28), vec3(.30, .72, 1.), vec3(1., .40, .55));
const vec3 WORM = vec3(.22, .86, 1.);
/** Light that reaches a point from the lighthouses, the openings above them, and the worms. */
vec3 cavelight(vec3 q, vec3 n){
  vec3 c = vec3(.045, .115, .155) * (.55 - .45 * n.y) + vec3(.012, .030, .046); vec2 at[3]; ${LIGHTS.map((s, i) => `at[${i}] = ${at2(s)};`).join(' ')}
  for (int i = 0; i < 3; i++){ vec3 l = vec3(at[i].x, 30., at[i].y) - q; float d2 = dot(l, l); c += TONES[i] * vec3(1., .85, .7) * (.35 + .65 * max(dot(n, l) / sqrt(d2 + .01), 0.)) * 2.4 / (1. + d2 / 420.); vec2 o = q.xz - at[i]; c += vec3(.55, .66, 1.) * max(n.y, 0.) * exp(-dot(o, o) / 900.) * .55; }
  return c;
}
vec3 cavestone(vec3 q, vec3 n, float close){
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; float a = vnoise(q * .23) * .6 + vnoise(q * .9 + 3.) * .4, b = vnoise(vec3(q.xz * .8, q.y * 2.6)), g = close > .04 ? vnoise(q * 5.) : .5;
  return mix(vec3(.13, .12, .13), vec3(.46, .40, .36), a * .6 + b * .4) * (.75 + .5 * g) * (1. - .35 * smoothstep(.55, .75, b));
}
#endif
`;
export const CAVE_FLOOR = /* glsl */ `
#if BIOME == 5
${WAKE_GLSL}
vec3 grotto(vec2 p, vec3 n, vec3 rd, float h0, float close, float dist){
  vec3 rings = talk(p, TONES), c;
  if (h0 > SEA){
    float f = vnoise(vec3(p * .35, 2.)) * .6 + vnoise(vec3(p * 3., 2.)) * .4, wet = smoothstep(.9, -.7, h0); vec3 q = vec3(p.x, h0, p.y), rock = cavestone(q, n, close);
    rock = mix(rock, mix(vec3(.055, .125, .060), vec3(.17, .25, .09), f), smoothstep(.62, .88, n.y + (f - .5) * .3) * smoothstep(-.1, 1.2, h0)); // moss and fern under the openings
    c = rock * (1. - .5 * wet) * cavelight(q, n) * 3.6; float tuft = smoothstep(.72, .9, vnoise(vec3(p * 2.2, 7.))); c += WORM * tuft * smoothstep(.4, 1.6, h0) * .05; c += rings * .10 * wet;
    c += WORM * smoothstep(.55, .0, abs(h0 - SEA)) * (.10 + .16 * vnoise(vec3(p * 1.2, uTime * .6)));
  } else {
    // Black water that carries the roof upside down.
    vec3 w = normalize(vec3((vnoise(vec3(p * vec2(.5, .8), uTime * .32)) - .5) * .055, 1., (vnoise(vec3(p * vec2(.7, 1.0), uTime * .36 + 5.)) - .5) * .055) + vec3(rings.g, 0., rings.b) * .02), r = reflect(rd, w); r.y = max(abs(r.y), .02);
    float t = (${f1(ROOF - 6)} - SEA) / r.y, far = t + dist, fr = .16 + .84 * pow(1. - min(max(dot(w, -rd), 0.), 1.), 3.); vec2 q = p + r.xz * t; float air = exp(-pow(far * uFog, 1.25));
    vec3 up = haze(r) + WORM * worms(q, far) * 6.5 * air; if (min(min(distance(q, ${at2(LIGHTS[0])}), distance(q, ${at2(LIGHTS[1])})), distance(q, ${at2(LIGHTS[2])})) < 42. && open(q) < 30.) up = mix(up, heavenIn(r, 1.), air); c = mix(vec3(.002, .016, .026), up, fr);
    // The lighthouses, drawn out into columns of light on the water.
    ${LIGHTS.map((s, i) => `{ vec2 l = ${at2(s)} - p, v = rd.xz / max(length(rd.xz), .001); float along = dot(l, v), side = abs(l.x * v.y - l.y * v.x); if (along > 0. && side < 9.) c += TONES[${i}] * exp(-side * side / (1.5 + along * .10)) * (.4 + 1.2 * vnoise(vec3(p.x * .7, p.y * 1.4, uTime * .5))) * .75 / (1. + along * .018); }`).join('\n    ')}
    if (rings.r + rings.b > .004) c += rings * (1.1 + 1.1 * vnoise(vec3(p * 1.1, uTime * .5)));
    // Living light: stirred by the boat, along the shores, and in slow shoals far down.
    float trail = wake(p); if (trail > .003){ float spark = vnoise(vec3(p * 2.4, uTime * .7)); c += vec3(.10, .80, 1.) * trail * (.18 + 1.5 * smoothstep(.45, .85, spark * .6 + .4 * vnoise(vec3(p * 7., uTime)))); }
    float rim = smoothstep(-3.6, -.8, h0); if (rim > 0.) c += vec3(.08, .55, .80) * rim * rim * (.12 + .75 * smoothstep(.45, .8, vnoise(vec3(p * .9, uTime * .4)))) * .55;
    float shoal = smoothstep(.70, .86, vnoise(vec3(p * .085 + vec2(uTime * .05, 0.), 4. + uTime * .015))); if (shoal > 0.){ vec2 f = p * .9 + vec2(uTime * .8, uTime * .3); vec3 h = hash33(vec3(floor(f), 2.)); c += vec3(.12, .55, .75) * shoal * exp(-dot(fract(f) - .5 - (h.xy - .5) * .6, fract(f) - .5 - (h.xy - .5) * .6) * 26.) * (1. - fr) * step(h.z, .5) * .8; }
  }
  return c;
}
#endif
`;
const FAN = `float deep = pow(max(position.y * .5 + .5, 0.), 1.9) * 900. - 40.; vec2 q = vec2(position.x * (60. + max(deep, 0.) * FAN), -deep); float c = cos(uYaw), s = sin(uYaw); vec2 p = vec2(q.x * c + q.y * s, -q.x * s + q.y * c) + cameraPosition.xz;`;
const OVERHEAD = {
  vertex: `varying vec3 vW, vN; void main(){ ${FAN} float e = .8 + max(deep, 0.) * .01, h = roof(p); vW = vec3(p.x, h, p.y); vN = vec3(roof(p + vec2(e, 0.)) - h, -e, roof(p + vec2(0., e)) - h); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec3 vW, vN; void main(){ vec2 p = vW.xz; float o = open(p); if (o < 27.) discard; vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec3 n = normalize(vN);
  vec3 c = mix(vec3(.16, .15, .155), vec3(.42, .37, .34), vnoise(vW * .5)) * cavelight(vW, n) * 1.5 + WORM * worms(p, dist) * 5. * smoothstep(27., 46., o) + WORM * .012; c += vec3(.42, .40, .62) * smoothstep(42., 27., o) * .35; c += talk(p, TONES) * .22; gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.); }`,
};
/** Pillars of stone between the water and the roof, narrow in the middle. */
const PILLAR = {
  vertex: /* glsl */ `attribute vec4 aA; varying vec3 vN, vW; void main(){ float t = position.y, a = atan(position.z, position.x), k = abs(t * 2. - .92), wide = aA.z * (.42 + 1.5 * pow(k, 3.2)), top = roof(aA.xy) + 8., y = mix(-7., top, t); vec2 d = position.xz; vec3 q = vec3(aA.x + d.x * wide, y, aA.y + d.y * wide); float lump = (vnoise(vec3(d * 1.6 + aA.w, y * .09)) - .5) * .7 + (vnoise(vec3(d * 4. + aA.w, y * .22)) - .5) * .28; q.xz += d * wide * lump; vN = vec3(d.x, (t < .46 ? 1. : -1.) * k * k * .9, d.y); vW = q; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
  fragment: /* glsl */ `varying vec3 vN, vW; void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), s = vec3(vnoise(vec3(vW.xz * .9, vW.y * .3)), 0., vnoise(vec3(vW.zx * .9, vW.y * .3 + 7.))) - vec3(.5, 0., .5); n = normalize(n + s * .8); vec3 c = cavestone(vW, n, exp(-dist * .02)) * cavelight(vW, n) * 2.2; float up = smoothstep(18., 60., vW.y); c += WORM * worms(vec2(atan(vN.z, vN.x) * 9., vW.y), dist) * up * 3.2; c += talk(vW.xz, TONES) * exp(-max(vW.y, 0.) * .16) * .35; c += WORM * .10 * exp(-max(vW.y + .8, 0.) * 1.4); gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.); }`,
};
/** Threads that the worms let down, with beads of light on them. */
const THREADS = {
  vertex: /* glsl */ `attribute vec4 aA; varying float vT, vK; void main(){ vec2 p = aA.xy; float len = 2. + aA.z * 9.; vT = position.y; vK = open(p) < 32. ? 0. : aA.w; vec3 w = vec3(p.x + sin(uTime * .6 + aA.w * 40.) * vT * .3, roof(p) - vT * len, p.y); vK *= exp(-distance(w, cameraPosition) * .012); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  fragment: `varying float vT, vK; void main(){ float bead = smoothstep(.6, 1., sin(vT * 60. - uTime * .7 + vK * 30.)); gl_FragColor = vec4(WORM * vK * (.10 + .9 * bead) * (1. - vT * .6), 1.); }`,
};
/** Daylight that falls through an opening. */
const SHAFT = {
  vertex: `attribute vec4 aA; varying vec3 vN, vW; varying float vY; void main(){ vY = position.y; float r = mix(30., 23., vY); vN = vec3(position.x, 0., position.z); vW = vec3(aA.x + position.x * r + (1. - vY) * 10., vY * 110. - 1., aA.y + position.z * r + (1. - vY) * 8.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: `varying vec3 vN, vW; varying float vY; void main(){ vec3 rd = normalize(vW - cameraPosition); float a = pow(abs(dot(normalize(vN), normalize(vec3(rd.x, 0., rd.z) + 1e-4))), 2.4) * smoothstep(0., .5, vY + .12) * smoothstep(1., .75, vY), ray = .45 + .55 * vnoise(vec3(atan(vN.z, vN.x) * 7., uTime * .10, 2.)); gl_FragColor = vec4(vec3(.42, .52, .95) * a * ray * .085, 1.); }`,
};

const ROBES = ['#6a3a2c', '#34505c', '#7a5a3e', '#5a3350', '#8a4a34'],
  TRIMS = ['#d9a866', '#b04a38', '#e6dcc4'];

export class Cave extends Realm {
  readonly words = {
    found: 'lighthouses',
    touch: 'Drag on the left to steer your boat, and on the right to look around. Push further to go faster.',
    keys: 'Steer your boat with W, A, S and D or the arrows, and hold Shift to go faster. Drag to look around. E steps ashore when an island is close.',
    on: 'Take the boat',
    off: 'Step ashore',
    no: 'Steer closer to an island first.',
  };
  private homes: (XZ & { fire: XZ })[] = [];
  private fires: XZ[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    ground.uniforms.uBody = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 9999, 0, 0)) };
    const add = (
      g: THREE.BufferGeometry,
      s: { vertex: string; fragment: string },
      at?: number[][],
      extra: THREE.ShaderMaterialParameters = {},
      line = false,
    ) => {
      let geometry = g;
      if (at) {
        const many = new THREE.InstancedBufferGeometry();
        many.index = g.index;
        many.setAttribute('position', g.attributes.position);
        many.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(at.flat()), 4));
        many.instanceCount = at.length;
        geometry = many;
      }
      const m = ground.material({ vertexShader: LAND + s.vertex, fragmentShader: LAND + s.fragment }, extra),
        mesh = line ? new THREE.LineSegments(geometry, m) : new THREE.Mesh(geometry, m);
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      return mesh;
    };
    const seg = ground.high ? 220 : 120;
    add(new THREE.PlaneGeometry(2, 2, seg, seg), OVERHEAD, undefined, { side: THREE.DoubleSide }).renderOrder = 1;
    // Pillars, clear of the islands and of the ways between them.
    const pillars: number[][] = [],
      clear = (x: number, z: number, room: number) =>
        LIGHTS.every((s) => Math.hypot(s.x - x, s.z - z) > 46 + room) &&
        ISLES.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + 14 + room) &&
        this.plot.gates.every((g) => Math.hypot(g.x - x, g.y - z) > 16 + room) &&
        this.plot.trails.every((t) => t.every((q) => Math.hypot(q.x - x, q.y - z) > 9 + room)) &&
        pillars.every((q) => Math.hypot(q[0] - x, q[1] - z) > 34);
    for (let i = 0; i < 900 && pillars.length < 34; i++) {
      const a = R() * 6.283,
        far = 30 + Math.sqrt(R()) * 300,
        x = Math.cos(a) * far,
        z = Math.sin(a) * far,
        r = 5 + R() * 6;
      if (clear(x, z, r)) pillars.push([x, z, r, R() * 50]);
    }
    for (const [x, z, r] of pillars) this.solids.put(x, z, r * 1.25, 6);
    add(new THREE.CylinderGeometry(1, 1, 1, ground.high ? 30 : 18, 26, true).translate(0, 0.5, 0), PILLAR, pillars, {
      side: THREE.DoubleSide,
    });
    const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    add(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3)),
      THREADS,
      Array.from({ length: ground.high ? 5200 : 1600 }, () => [(R() - 0.5) * 640, (R() - 0.5) * 640, R() ** 2, R()]),
      glow,
      true,
    ).renderOrder = 4;
    add(
      new THREE.CylinderGeometry(1, 1, 1, 40, 8, true).translate(0, 0.5, 0),
      SHAFT,
      LIGHTS.map((s) => [s.x, s.z, 0, 0]),
      { ...glow, side: THREE.DoubleSide },
    ).renderOrder = 4;

    LIGHTS.forEach((s) => this.solids.put(s.x, s.z, 4.2, 6));
    const camp = (x: number, z: number, n: number, far: number) => {
      const fire = { x, z },
        from = R() * 6.283;
      this.fires.push(fire);
      this.solids.put(x, z, 1.1);
      for (let i = 0; i < n; i++) {
        const a = from + (i / n) * 5.2;
        this.homes.push({ x: x + Math.sin(a) * far, z: z + Math.cos(a) * far, fire });
      }
    };
    for (const s of ISLES) camp(s.x, s.z, s.r > 17.5 ? 5 : 4, s.r * 0.55);
    LIGHTS.forEach((s) => {
      const a = Math.atan2(-s.x, 60 - s.z);
      camp(s.x + Math.sin(a) * 11, s.z + Math.cos(a) * 11, 0, 0);
    });
    for (const h of this.homes) this.solids.put(h.x, h.z, 2.5);
  }

  /** The top of the water, where there is water. */
  override height(x: number, z: number) {
    return Math.max(LEVEL, super.height(x, z));
  }
  override wet = (x: number, z: number) => super.height(x, z) < LEVEL + 0.15;
  /** Rowing boats are left here for anyone. */
  furnish(life: Life) {
    const R = this.R,
      { spots } = this.plot;
    life.add(
      house(0.72),
      this.homes.map((h) => ({
        at: [h.x, h.z],
        y: -0.25,
        size: 3.6 + R() * 0.7,
        turn: Math.atan2(h.fire.x - h.x, h.fire.z - h.z),
        tint: C(life.pick(['#8a5a42', '#7a4a38', '#a0785a'])),
        trim: C(life.pick(['#5a2f26', '#4a3a30', '#6a3f2c'])),
      })),
    );
    for (const f of this.fires) {
      life.light(f.x, 0.6, f.z, -4.6, C('#ff8a3a'), 0);
      life.light(f.x, 1.2, f.z, 5, C('#ff9a4a'), 0);
    }
    // A string of lamps from each light down to its own shore.
    spots.forEach((s, i) => {
      for (const k of [-1, 0, 1]) {
        const a = Math.atan2(-s.x, 60 - s.z) + k * 0.9;
        life.cord(V(s.x, s.top * 0.8, s.z), V(s.x + Math.sin(a) * 25, 3.4, s.z + Math.cos(a) * 25), 5, 12, (p) => {
          life.hang(p, 0.5);
          life.light(p.x, p.y - 0.6, p.z, 1.6, C(['#ffcf8a', '#9fd8ff', '#ffb0c0'][i]));
        });
      }
    });
    // Boats go back and forth between the lights, carrying lamps.
    const boats: Being[] = [];
    for (let i = 0; i < life.n(34); i++) {
      const a = life.pick([...ISLES, ...LIGHTS.map((s) => ({ ...s, r: 24 }))]),
        t = R() * 6.283,
        x = a.x + Math.sin(t) * (a.r + 14),
        z = a.z + Math.cos(t) * (a.r + 14),
        far = 50 + R() * 70,
        b = t + (R() - 0.5) * 1.4,
        to: [number, number] = [x + Math.sin(b) * far, z + Math.cos(b) * far],
        free = (px: number, pz: number) =>
          !this.solids.inside(px, pz, 5) &&
          LIGHTS.every((s) => Math.hypot(s.x - px, s.z - pz) > 33) &&
          ISLES.every((s) => Math.hypot(s.x - px, s.z - pz) > s.r + 10);
      if ([0, 0.15, 0.3, 0.45, 0.6, 0.8, 1].every((k) => free(x + (to[0] - x) * k, z + (to[1] - z) * k)))
        boats.push({
          at: [x, z],
          to,
          speed: 1.6 + R() * 1.4,
          size: 3.8 + R(),
          fixed: 1,
          y: LEVEL,
          tint: C('#5a3220'),
          trim: C(life.pick(ROBES)),
          lamp: { o: [0, 2.4, 3], size: 4 },
        });
    }
    life.add(boat(false), boats, 2);
    // Floating lamps, one for every message on its way.
    for (let i = 0; i < life.n(150); i++) {
      const a = R() * 6.283,
        r = 30 + Math.sqrt(R()) * 240,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (
        LIGHTS.every((s) => Math.hypot(s.x - x, s.z - z) > 32) &&
        ISLES.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + 9) &&
        !this.solids.inside(x, z, 3)
      )
        life.light(x, LEVEL + 0.35, z, 1.9, C(life.pick(['#ffb45e', '#ffc98a', '#ff9a6a'])));
    }
    life.birds(14, -96, -8, 16, 50, 1.4, C('#e6dcd0'));
    life.birds(14, 112, 14, 16, 48, 1.4, C('#e6dcd0'));
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 84 : 38); i++) {
      const h = this.homes[i % this.homes.length],
        { fire } = h,
        isle = ISLES.find((s) => s.x === fire.x)!,
        door = Math.atan2(fire.x - h.x, fire.z - h.z),
        a = R() * 6.283,
        b = R() * 6.283,
        edge = isle.r * (0.72 + R() * 0.12);
      people.push({
        home: { x: h.x + Math.sin(door) * 3.2, z: h.z + Math.cos(door) * 3.2 },
        work: {
          x: fire.x + Math.sin(a) * edge,
          z: fire.z + Math.cos(a) * edge,
          see: { x: fire.x + Math.sin(a) * 99, z: fire.z + Math.cos(a) * 99 },
        },
        rest: { x: fire.x + Math.sin(b) * 3, z: fire.z + Math.cos(b) * 3, see: fire },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      model: person('korero'),
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => {
        const s = LIGHTS[f.at ?? i % 3],
          a = Math.atan2(-s.x, 60 - s.z);
        return { x: s.x + Math.sin(a + 0.2) * 14.4, z: s.z + Math.cos(a + 0.2) * 14.4, face: a };
      }),
      people,
    });
    const boat = new Boat(this, ground, this.LAND, {
      model: skiff(),
      tint: '#9a6238',
      trim: '#e8b070',
      size: 5.8,
      seat: V(0, -0.06, -0.42),
      pace: 11,
      rush: 25,
      agile: 1.25,
      back: 14,
      low: 0.06,
      stern: 0.55,
      reach: 40,
      stop: 44,
    });
    boat.blocked = (x, z) => super.height(x, z) > LEVEL - 1.1;
    this.ride = boat;
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#0a2634';
    c.fillRect(0, 0, size, size);
    const disc = (p: XZ, r: number, tone: string) => {
      c.fillStyle = tone;
      c.beginPath();
      c.arc(at(p.x), at(p.z), at(r) - at(0), 0, 7);
      c.fill();
    };
    LIGHTS.forEach((s, i) => {
      disc(s, 46, ['#3a3326', '#1d3c52', '#40303a'][i]);
      disc(s, 23, '#5d7a52');
    });
    ISLES.forEach((s) => disc(s, s.r, '#4f6a4a'));
  }
}
