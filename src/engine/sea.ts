// Srishti, the world of projects: a sea that pours into a round abyss. Whatever is made here begins down there as a drop,
// and rises. Four great drops hang over the edge, each with a small world inside. Further out, three heavy worlds float
// over the water and dent it with their weight, because that project is this page and its gravity.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import type { Ground } from './ground';
import type { Being, Life } from './life';
import { ball, bird, boat, BODY, box, build, C, DARK, house, lathe, LIGHT, lotus, person, type Piece } from './models';
import { rod, SKIN, TRIM, tree, V, whale } from './models';
import { curve, type Layout, Realm, smooth, type XZ } from './realm';
import { Boat, ship, WAKE_GLSL } from './sail';

const RIM = 390;
/** The abyss, and where the three heavy worlds float. */
const ABYSS = { x: 0, z: -150, r: 74 };
const HEAVY = [
  { x: 150, z: 118 },
  { x: 236, z: 40 },
  { x: 246, z: 158 },
];
const DENT = 14,
  WIDE = 21;
/** Villages on rafts: where they float and how big they are. */
const RAFTS = [
  { x: -78, z: 36, r: 19 },
  { x: 88, z: -22, r: 14 },
  { x: -150, z: -120, r: 15 },
  { x: 128, z: 196, r: 14 },
  { x: -170, z: 160, r: 16 },
];
const DECK = 1.9;
const HANG = 27; // height of the middle of a great drop
const BIG = 12.5;

export function water(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    drops = [0.62, 2.08, 3.7, 5.35].map((a) => ({
      x: ABYSS.x + Math.sin(a) * (ABYSS.r + 34),
      z: ABYSS.z + Math.cos(a) * (ABYSS.r + 34),
      top: HANG + BIG,
    })),
    round = Array.from({ length: 9 }, (_, i) => {
      const a = 0.15 + (i / 8) * 5.9;
      return v2(ABYSS.x + Math.sin(a) * (ABYSS.r + 52), ABYSS.z + Math.cos(a) * (ABYSS.r + 52));
    }),
    spots = [...drops, ...HEAVY.map((h) => ({ ...h, top: 13 }))],
    gates = [v2(8, 12), v2(98, 92)];
  return {
    spots,
    gates,
    hearts: [v2(ABYSS.x, ABYSS.z), v2(210, 106)],
    trails: [
      curve([gates[0], ...round]),
      curve([gates[1], v2(182, 92), v2(206, 124), v2(262, 92), v2(286, 168)]),
      curve([gates[0], v2(40, 60), gates[1]]),
      curve([gates[0], v2(-40, 70), v2(-120, 100), v2(-200, 60), v2(-190, -80), round[7]]),
    ],
    views: [
      { eye: v3(16, 34, 16), aim: v3(4, 6, -120) },
      ...spots.map((s, i) => {
        const a = i < 4 ? Math.atan2(s.x - ABYSS.x, s.z - ABYSS.z) + 0.5 : 0.4;
        return {
          eye: v3(s.x + Math.sin(a) * 42, i < 4 ? 17 : 14, s.z + Math.cos(a) * 42),
          aim: v3(s.x, i < 4 ? HANG - 3 : 2, s.z),
        };
      }),
    ],
  };
}

const f1 = (n: number) => n.toFixed(1),
  at2 = (p: XZ) => `vec2(${f1(p.x)}, ${f1(p.z)})`;
/** The height of the water. tide() below has the same sum. */
export const SEA_GLSL = /* glsl */ `
#if BIOME == 2
float dent(vec2 p){ float s = 0.; ${HEAVY.map((h) => `{ vec2 q = p - ${at2(h)}; s += exp(-dot(q, q) / ${f1(2 * WIDE * WIDE)}); }`).join(' ')} return s; }
float tide(vec2 p){
  float t = uTime, r = distance(p, ${at2(ABYSS)}), k = 1. - smoothstep(${f1(ABYSS.r)}, ${f1(ABYSS.r + 34)}, r), d = dent(p);
  float w = sin(p.x * .035 - t * .45 + p.y * .028) * .95 + sin(p.x * .11 + t * .8 + p.y * .05) * .5 + sin(p.y * .16 - t * 1.05 + p.x * .07) * .36 + sin(p.x * .31 + p.y * .23 + t * 1.6) * .13;
  return w * (1. - k) * (1. - .8 * min(d, 1.)) - d * ${f1(DENT)} - 11. * k * k;
}
#endif
`;
export const SEA_FLOOR = /* glsl */ `
#if BIOME == 2
${WAKE_GLSL}
vec3 swell(vec2 p, vec3 n, vec3 rd, float h0, float close, float dist){
  vec2 q = p - ${at2(ABYSS)}; float r = length(q); if (r < ${f1(ABYSS.r)}) discard; // the falls begin here
  float brink = 1. - smoothstep(${f1(ABYSS.r)}, ${f1(ABYSS.r + 34)}, r), a = atan(q.y, q.x);
  n = normalize(n + vec3(vnoise(vec3(p * 1.3, uTime * .9)) - .5, 0., vnoise(vec3(p * 1.3, uTime * .9 + 9.)) - .5) * (.05 + .20 * close));
  float fr = .03 + .97 * pow(1. - min(max(dot(n, -rd), 0.), 1.), 5.), lift = smoothstep(-1.6, 2.2, h0 + brink * 8.);
  vec3 sun = vec3(1., .66, .40), deep = mix(vec3(.002, .040, .080), vec3(.004, .185, .215), lift), back = vec3(pow(max(dot(rd, uSunDir), 0.), 3.));
  vec3 refl = reflect(rd, n); refl.y = abs(refl.y) + .01; vec3 c = mix(deep + vec3(.02, .30, .27) * lift * lift * (.25 + back), haze(normalize(refl)) * vec3(.75, .92, 1.), clamp(fr, 0., 1.) * .82);
  c += sun * pow(max(dot(refl, uSunDir), 0.), 190.) * 7. + sun * pow(max(dot(refl, uSunDir), 0.), 24.) * .28;
  // Foam: on the crests, in the wake, and drawn out into threads toward the falls.
  float cap = smoothstep(1.15, 1.9, h0) * smoothstep(.52, .78, vnoise(vec3(p * .8, uTime * .5))) * (1. - brink), thread = smoothstep(.42, .80, vnoise(vec3(a * 46., (r + uTime * (6. + 22. * brink)) * .10, 1.)) * .65 + vnoise(vec3(a * 130., (r + uTime * 24.) * .16, 4.)) * .35);
  float foam = max(cap * .7, thread * brink * 1.1), trail = wake(p); foam = max(foam, trail * smoothstep(.25, .7, vnoise(vec3(p * 1.6, uTime * .4)) + trail * .35));
  c = mix(c, vec3(.72, .80, .80) * (.55 + .5 * max(n.y, 0.)) + sun * .22, clamp(foam, 0., 1.) * .72);
  c += vec3(1., .62, .26) * brink * brink * .16; // lit from below
  // Around the heavy worlds the pull is drawn on the water, as in a physics book.
  float d = dent(p); if (d > .012){ vec2 g = abs(fract(p / 7. + .5) - .5) * 7.; float w = .05 + dist * .0016, line = max(smoothstep(w, 0., g.x), smoothstep(w, 0., g.y)); vec3 beam = mix(vec3(.30, .85, 1.), vec3(1., .74, .34), smoothstep(.2, .95, d)); c = mix(c, c * .45, smoothstep(.02, .5, d)); c += beam * line * (smoothstep(.012, .22, d) * .85 + .8 * smoothstep(.06, 0., abs(fract(d * 1.6 + uTime * .22) - .5) - .02) * smoothstep(.02, .2, d)); }
  return c;
}
#endif
`;

const FALLS = {
  // position.x goes round, position.y goes down.
  vertex: /* glsl */ `varying vec3 vW; varying vec2 vQ; void main(){ float a = position.x, t = position.y, r = ${f1(ABYSS.r + 0.6)} - 20. * (1. - exp(-t * 7.)) - 16. * t; vQ = vec2(a, t); vW = vec3(${f1(ABYSS.x)} + cos(a) * r, -11. - 210. * pow(max(t, 0.), 1.4), ${f1(ABYSS.z)} + sin(a) * r); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec3 vW; varying vec2 vQ; void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; float run = sqrt(max(vQ.y, 0.)) * 9. - uTime * .75;
  float s = vnoise(vec3(vQ.x * 34., run * 1.1, 2.)) * .5 + vnoise(vec3(vQ.x * 96., run * 2.3, 5.)) * .3 + vnoise(vec3(vQ.x * 11., run * .5, 8.)) * .2, foam = smoothstep(.38, .72, s + vQ.y * .16), in1 = max(-dot(normalize(vec3(vW.x - ${f1(ABYSS.x)}, 0., vW.z - ${f1(ABYSS.z)})), uSunDir), 0.);
  vec3 c = mix(vec3(.010, .125, .155), vec3(.62, .74, .76), foam) * (.34 + .9 * in1); vec3 glow = vec3(1., .56, .20) * 2.; c += glow * pow(min(max(vQ.y, 0.), 1.), 1.2) * (.55 + .6 * foam); c = mix(c, glow * .9, smoothstep(.45, 1., vQ.y)); gl_FragColor = vec4(mix(c, veil(c, rd, dist, vW.y), .6), 1.); }`,
};
/** Light that stands over the abyss. */
const SHAFT = {
  vertex: /* glsl */ `varying vec3 vN, vW; varying float vY; void main(){ vY = position.y; float r = mix(52., 74., vY); vN = vec3(position.x, 0., position.z); vW = vec3(${f1(ABYSS.x)} + position.x * r, -120. + vY * 460., ${f1(ABYSS.z)} + position.z * r); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec3 vN, vW; varying float vY; void main(){ vec3 rd = normalize(vW - cameraPosition); float f = abs(dot(normalize(vN), normalize(vec3(rd.x, 0., rd.z) + 1e-4))), a = pow(f, 2.2) * smoothstep(1., .22, vY) * smoothstep(0., .16, vY), ray = .6 + .4 * vnoise(vec3(atan(vN.z, vN.x) * 5., uTime * .12, 1.)); gl_FragColor = vec4(mix(vec3(1., .70, .36), vec3(.40, .85, .95), smoothstep(.2, .7, vY)) * a * ray * .11, 1.); }`,
};
/** The skin of a great drop: mostly clear, with the sky sliding over it. */
const SKIN_OF_WATER = {
  vertex: /* glsl */ `uniform float uTone; varying vec3 vN, vW; void main(){ vec3 k = position, m = normal; float w = uTime * 1.3 + uTone * 9.; vec3 q = k * (1. + sin(k.y * 4. + w) * .030 + sin(k.x * 5. - w * 1.2) * .022); m = normalize(m + vec3(cos(k.x * 5. - w * 1.2) * .11, -cos(k.y * 4. + w) * .12, 0.)); vN = m; vec4 a = modelMatrix * vec4(q, 1.); vW = a.xyz; gl_Position = projectionMatrix * viewMatrix * a; }`,
  fragment: /* glsl */ `uniform float uTone; varying vec3 vN, vW; void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); float d = min(max(dot(n, -rd), 0.), 1.), fr = pow(1. - d, 3.); vec3 r = reflect(rd, n); r.y = abs(r.y); vec3 film = .5 + .5 * cos(6.28 * (vec3(0., .33, .67) + d * 1.4 + n.y * .3 + uTone));
  vec3 c = haze(normalize(r)) * (.10 + 1.3 * fr) + mix(vec3(.05, .32, .36), film * vec3(.5, .8, .9), .35) * (.10 + fr * .75) + vec3(1., .85, .65) * pow(max(dot(reflect(rd, n), uSunDir), 0.), 160.) * 9. + vec3(1., .8, .55) * pow(max(dot(refract(rd, n, .75), uSunDir), 0.), 30.) * .7; float a = clamp(.10 + fr * .85, 0., 1.), far = clamp(1. - exp(-pow(max(dist * uFog, 0.), 1.25)), 0., 1.); gl_FragColor = vec4(mix(c, haze(rd) * a, far), a); }`,
};
/** The heavy worlds: one that everything circles, one that swallows light, and one with land on it. */
const HEAVY_WORLD = {
  vertex: /* glsl */ `uniform float uTone; varying vec3 vN, vW, vP; void main(){ vP = position; float a = uTime * .12, c = cos(a), s = sin(a); vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP.xz = mat2(c, s, -s, c) * vP.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: /* glsl */ `uniform float uTone; varying vec3 vN, vW, vP; void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), p = normalize(vP), c; float sun = max(dot(n, uSunDir), 0.), rim = pow(1. - min(max(dot(n, -rd), 0.), 1.), 3.);
  if (uTone < .5){ float b = fbm(vec3(p.x * 1.4, p.y * 7. + vnoise(p * 3.) * 1.2, p.z * 1.4)); c = mix(vec3(.62, .26, .10), vec3(.98, .74, .42), smoothstep(.3, .65, b)); c = c * (sun * vec3(1., .8, .6) * 2.6 + .28) + vec3(1., .6, .3) * rim * .8; }
  else if (uTone < 1.5){ c = vec3(0.) + vec3(1., .62, .26) * (pow(rim, 1.6) * 5. + smoothstep(.10, .0, abs(n.y * .98 + dot(n, rd) * .18)) * 1.6 * (.6 + .8 * vnoise(vec3(p.xz * 6., uTime * .6)))); }
  else { float l = fbm(p * 2.2 + 5.), land = smoothstep(.50, .53, l); c = mix(vec3(.015, .13, .22), mix(vec3(.10, .26, .08), vec3(.42, .36, .20), smoothstep(.55, .72, l)), land); c = mix(c, vec3(.9), smoothstep(.56, .70, fbm(p * 3.4 + vec3(uTime * .02, 9., 0.))) * .85); c = c * (sun * vec3(1., .85, .7) * 2.8 + .22) + vec3(.35, .7, 1.) * rim * .9; }
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.); }`,
};

const ROBES = ['#b5472f', '#d08a2c', '#7c2f55', '#e6d8bd', '#2f6f78'],
  TRIMS = ['#f0c25a', '#e9e2d0', '#c23f4a'];

/** Planks on floats, with a low rail, lamps and a brazier in the middle. */
function raft(r: number) {
  const out: Piece[] = [
    [new THREE.CylinderGeometry(r, r * 0.97, 0.5, 40, 1).translate(0, DECK - 0.25, 0), BODY],
    [new THREE.RingGeometry(r * 0.3, r * 0.34, 40).rotateX(-Math.PI / 2).translate(0, DECK + 0.02, 0), TRIM],
    [new THREE.RingGeometry(r * 0.92, r * 0.95, 40).rotateX(-Math.PI / 2).translate(0, DECK + 0.02, 0), TRIM],
    [
      lathe([
        [0, DECK + 0.1],
        [0.9, DECK + 0.2],
        [1.2, DECK + 0.75],
        [1.0, DECK + 0.7],
        [0, DECK + 0.5],
      ]),
      DARK,
    ],
  ];
  const n = Math.round(r * 1.1);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283,
      p = V(Math.sin(a) * r * 0.97, DECK, Math.cos(a) * r * 0.97);
    if (i % 5) out.push([rod(p.clone().setY(-3), p.clone().setY(DECK + (i % 2 ? 1 : 2.6)), 0.12, 0.09), DARK]);
    if (i % 2 === 0 && i % 5) out.push([ball(0.24, 0.32, 0.24, p.x, DECK + 2.8, p.z, 7), LIGHT]);
    out.push([ball(1.3, 0.9, 1.3, p.x * 0.96, 0.6, p.z * 0.96, 7), DARK]);
  }
  return build(...out);
}
/** An island small enough to fit in a drop. */
const islet = (): Piece[] => [
  [ball(6.4, 1.1, 6.4, 0, -2.1, 0, 14), TRIM],
  [
    lathe(
      [
        [6.2, -2.3],
        [4.2, -4.4],
        [1.6, -6.4],
        [0, -8],
      ],
      9,
    ),
    BODY,
  ],
];
/** What each drop holds: a house of your own, an editor, something that never stops, and a light with an address. */
function worldsInside(): THREE.BufferGeometry[] {
  const lines = [0.8, 0.55, 0.9, 0.4, 0.7, 0.3, 0.62],
    blade = (i: number): Piece => [
      box(0.5, 4.2, 0.12, 0, 2.3, 0)
        .rotateZ((i / 4) * 6.283 + 0.4)
        .translate(0, 4.4, 1.3),
      SKIN,
    ];
  return [
    build(
      ...islet(),
      [box(4, 3, 3.6, 0, 0.3, 0), SKIN],
      [new THREE.ConeGeometry(3.7, 2.4, 4).rotateY(Math.PI / 4).translate(0, 3, 0), DARK],
      [box(0.9, 1.5, 0.1, 0, -0.4, 1.84), DARK],
      [box(0.8, 0.8, 0.1, 1.3, 0.7, 1.84), LIGHT],
      [box(0.8, 0.8, 0.1, -1.3, 0.7, 1.84), LIGHT],
      [box(0.1, 0.8, 0.8, 2.03, 0.7, 0), LIGHT],
      [rod(V(-4, -1.2, 1), V(-4, 1.4, 1), 0.14), DARK],
      [ball(1.3, 1.5, 1.3, -4, 2, 1, 8), TRIM],
    ),
    build(
      ...islet(),
      [box(7.6, 5.4, 0.5, 0, 2.2, 0), DARK],
      [box(8, 0.5, 0.6, 0, 5, 0), SKIN],
      ...lines.flatMap((w, i): Piece[] => [
        [box(w * 5.4, 0.24, 0.1, -3.3 + w * 2.7 + (i % 3) * 0.5, 4.2 - i * 0.62, 0.3), LIGHT],
        [box(w * 5.4, 0.24, 0.1, -3.3 + w * 2.7 + (i % 3) * 0.5, 4.2 - i * 0.62, -0.3), LIGHT],
      ]),
      [box(3.4, 0.3, 1.2, 0, -1, 2.6), SKIN],
    ),
    build(
      ...islet(),
      [
        lathe([
          [1.7, -1.4],
          [1.1, 4.6],
          [0, 5.8],
        ]),
        SKIN,
      ],
      ...[0, 1, 2, 3].map(blade),
      [ball(0.4, 0.4, 0.4, 0, 4.4, 1.4, 8), LIGHT],
      [box(0.6, 0.8, 0.1, 0, 1.2, 1.45), LIGHT],
    ),
    build(
      ...islet(),
      [
        lathe([
          [1.5, -1.4],
          [0.9, 4.4],
          [1.3, 4.5],
          [1.3, 4.8],
        ]),
        SKIN,
      ],
      [ball(0.85, 1, 0.85, 0, 5.4, 0, 10), LIGHT],
      [new THREE.ConeGeometry(1.4, 1, 10).translate(0, 6.8, 0), TRIM],
      [rod(V(3.4, -1.4, 1), V(3.4, 1.4, 1), 0.12), DARK],
      [box(2.4, 1, 0.16, 3.4, 1.5, 1), SKIN],
      [box(1.8, 0.16, 0.2, 3.4, 1.5, 1), LIGHT],
    ),
  ];
}

export class Sea extends Realm {
  readonly words = {
    found: 'landmarks',
    touch: 'Drag on the left to steer your ship, and on the right to look around. Push further for full sail.',
    keys: 'Steer your ship with W, A, S and D or the arrows, and hold Shift for full sail. Drag to look around, or click where you want to go. E steps ashore when a village is close.',
    on: 'Sail the ship',
    off: 'Step ashore',
    no: 'Sail closer to a village first.',
  };
  private homes: (XZ & { raft: number })[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    ground.uniforms.uBody = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 9999, 0, 0)) };
    const add = (
      g: THREE.BufferGeometry,
      s: { vertex: string; fragment: string },
      extra: THREE.ShaderMaterialParameters = {},
      own: Record<string, THREE.IUniform> = {},
    ) => {
      const m = ground.material({ vertexShader: LAND + s.vertex, fragmentShader: LAND + s.fragment }, extra);
      m.uniforms = { ...ground.uniforms, ...own };
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      return mesh;
    };
    const falls = new THREE.PlaneGeometry(1, 1, ground.high ? 160 : 90, 40).translate(0.5, 0.5, 0).scale(6.28319, 1, 1);
    add(falls, FALLS, { side: THREE.DoubleSide });
    add(new THREE.CylinderGeometry(1, 1, 1, 48, 12, true).translate(0, 0.5, 0), SHAFT, {
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }).renderOrder = 4;
    const globe = new THREE.SphereGeometry(1, 40, 28);
    this.plot.spots.forEach((s, i) => {
      if (i < 4) {
        const m = add(
          globe,
          SKIN_OF_WATER,
          {
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
          },
          { uTone: { value: i * 0.31 } },
        );
        m.position.set(s.x, HANG, s.z);
        m.scale.set(BIG, BIG * 1.06, BIG);
        m.renderOrder = 6;
      } else {
        const m = add(globe, HEAVY_WORLD, {}, { uTone: { value: i - 4 } });
        m.position.set(s.x, 3.5, s.z);
        m.scale.setScalar([8.5, 6.5, 7.5][i - 4]);
        this.solids.put(s.x, s.z, 9, 8);
      }
    });
    // Small drops go up from the abyss without end.
    ground.add(
      new THREE.SphereGeometry(1, 16, 12),
      Array.from({ length: ground.high ? 260 : 110 }, () => {
        const a = R() * 6.283,
          far = Math.sqrt(R()) * (ABYSS.r - 26),
          r = 0.3 + R() ** 3 * 1.6;
        return {
          at: [ABYSS.x + Math.cos(a) * far, 0, ABYSS.z + Math.sin(a) * far],
          size: [r, r * 1.1, r],
          tone: R(),
          tint: new THREE.Color(0.5, 0.9, 1),
        };
      }),
      2,
    );
    RAFTS.forEach((f, raft) => {
      this.solids.put(f.x, f.z, 0.9);
      this.bounds.put(f.x, f.z, f.r, 9);
      const n = Math.round(f.r / 3.6);
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * 6.283 + raft;
        this.homes.push({ x: f.x + Math.sin(a) * f.r * 0.68, z: f.z + Math.cos(a) * f.r * 0.68, raft });
      }
    });
    for (const h of this.homes) this.solids.put(h.x, h.z, 2.1);
  }

  /** The same sum as tide() in the shaders. */
  override height(x: number, z: number): number {
    const t = this.ground.uniforms.uTime.value,
      k = 1 - smooth(Math.hypot(x - ABYSS.x, z - ABYSS.z), ABYSS.r, ABYSS.r + 34),
      d = HEAVY.reduce((s, h) => s + Math.exp(-((x - h.x) ** 2 + (z - h.z) ** 2) / (2 * WIDE * WIDE)), 0),
      w =
        Math.sin(x * 0.035 - t * 0.45 + z * 0.028) * 0.95 +
        Math.sin(x * 0.11 + t * 0.8 + z * 0.05) * 0.5 +
        Math.sin(z * 0.16 - t * 1.05 + x * 0.07) * 0.36 +
        Math.sin(x * 0.31 + z * 0.23 + t * 1.6) * 0.13;
    return w * (1 - k) * (1 - 0.8 * Math.min(d, 1)) - d * DENT - 11 * k * k;
  }
  private raftAt(x: number, z: number) {
    return RAFTS.some((f) => Math.hypot(f.x - x, f.z - z) < f.r - 0.4);
  }
  override stand(x: number, z: number) {
    return this.raftAt(x, z) ? DECK : this.height(x, z) + 0.85;
  }
  override wet = (x: number, z: number) => !this.raftAt(x, z);
  /** The sea never keeps still, so there is nothing to copy. */
  override bake() {
    return [() => this.crowd.place()];
  }

  furnish(life: Life) {
    const R = this.R,
      { spots } = this.plot;
    for (const f of RAFTS) {
      life.add(raft(f.r), [{ at: [f.x, f.z], y: 0, fixed: 1, size: 1, tint: C('#6d4526'), trim: C('#b9803f') }]);
      life.fire(f.x, f.z, DECK + 0.6, 4);
    }
    life.add(
      house(0.8),
      this.homes.map((h) => {
        const f = RAFTS[h.raft];
        return {
          at: [h.x, h.z],
          y: DECK,
          fixed: 1,
          size: 3.3 + R() * 0.7,
          turn: Math.atan2(f.x - h.x, f.z - h.z),
          tint: C(life.pick(['#d9b48a', '#c97f5a', '#7fa6a0', '#e2cda0'])),
          trim: C(life.pick(['#8a3f2a', '#a8642f', '#5a3a2a'])),
        };
      }),
    );
    // A tree in flower on every raft.
    life.add(
      tree(),
      RAFTS.map((f) => ({
        at: [f.x + f.r * 0.42, f.z - f.r * 0.12],
        y: DECK,
        fixed: 1,
        size: 5,
        tint: C('#ffb0c8'),
      })),
    );
    worldsInside().forEach((g, i) =>
      life.add(g, [
        {
          at: [spots[i].x, spots[i].z],
          y: HANG,
          fixed: 1,
          size: 1.12,
          turn: Math.atan2(spots[i].x - ABYSS.x, spots[i].z - ABYSS.z) + 0.35,
          tint: C('#a87a5a'),
          trim: C('#6d9449'),
        },
      ]),
    );
    // Birds circle the third drop, and moons the first heavy world, whether or not anyone is watching.
    life.add(
      bird(),
      Array.from({ length: 9 }, (_, i) => ({
        at: [spots[2].x, spots[2].z],
        to: [6 + (i % 3) * 1.4, HANG + 1 + (i % 4)],
        way: 2,
        speed: 5 + i * 0.3,
        size: 1,
        tint: C('#f5efe6'),
      })),
      1,
    );
    life.add(
      build([ball(1, 1, 1, 0, 0, 0, 14), BODY]),
      [
        [14, 5, 1.5, 9],
        [19, 8, 1, 7],
        [25, 3, 2, 6],
      ].map(([r, y, size, speed]) => ({
        at: [spots[4].x, spots[4].z],
        to: [r, y],
        way: 2,
        speed,
        size,
        tint: C('#d9cbb8'),
      })),
    );
    const boats: Being[] = [],
      lamps: Being[] = [],
      flowers: Being[] = [],
      clear = (x: number, z: number, room: number) =>
        Math.hypot(x - ABYSS.x, z - ABYSS.z) > ABYSS.r + 20 + room &&
        !RAFTS.some((f) => Math.hypot(x - f.x, z - f.z) < f.r + room);
    // Fishing boats, going from village to village.
    for (let i = 0; i < life.n(44); i++) {
      const a = R() * 6.283,
        r = 60 + Math.sqrt(R()) * 310,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        t = R() * 6.283,
        far = 70 + R() * 60,
        to: [number, number] = [x + Math.sin(t) * far, z + Math.cos(t) * far];
      if ([0, 0.2, 0.4, 0.6, 0.8, 1].some((k) => !clear(x + (to[0] - x) * k, z + (to[1] - z) * k, 7))) continue;
      boats.push({
        at: [x, z],
        to,
        speed: 2 + R() * 2,
        size: 4.6 + R() * 1.8,
        y: -0.2,
        tint: C(life.pick(['#5a2f1a', '#3d2a22', '#7a4524'])),
        trim: C(life.pick(ROBES)),
        lamp: { o: [0, 2.9, 3.6], size: 3.4 },
      });
    }
    life.add(boat(true), boats, 2);
    // A lamp is set on the water for everything new.
    const around = [...RAFTS, ...spots.slice(0, 4).map((s) => ({ ...s, r: 6 }))];
    for (let i = 0; i < life.n(420); i++) {
      const s = life.pick(around),
        a = R() * 6.283,
        r = s.r + 3 + R() ** 1.6 * 34,
        x = s.x + Math.cos(a) * r,
        z = s.z + Math.sin(a) * r;
      if (clear(x, z, 2))
        lamps.push({ at: [x, z], y: 0.02, size: 0.85, tint: C('#8a4a26'), lamp: { o: [0, 0.42, 0], size: 2.1 } });
    }
    for (let i = 0; i < life.n(130); i++) {
      const s = life.pick(RAFTS),
        a = R() * 6.283,
        r = s.r + 2 + R() * 9;
      flowers.push({
        at: [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r],
        y: 0.04,
        size: 1.9 + R() * 1.6,
        turn: R() * 6,
        tint: C(life.pick(['#ff9fc0', '#ffd3df', '#f7f1ff'])),
        trim: C('#1f5a3c'),
      });
    }
    life.add(
      build(
        [
          lathe(
            [
              [0, 0],
              [0.3, 0.04],
              [0.42, 0.2],
              [0.34, 0.16],
              [0, 0.1],
            ],
            10,
          ),
          BODY,
        ],
        [ball(0.07, 0.16, 0.07, 0, 0.32, 0, 7), LIGHT],
      ),
      lamps,
    );
    life.add(lotus(), flowers);
    life.add(
      whale(),
      [
        { at: [-120, -20], to: [-60, -60], way: 3, phase: 0.8, size: 15, y: 13, tint: C('#27424f') },
        { at: [60, 40], to: [20, 90], way: 3, phase: 0.28, size: 11, y: 9, tint: C('#2d4a58') },
        { at: [-60, 170], to: [30, 190], way: 3, phase: 0.52, size: 19, y: 16, tint: C('#223a46') },
        { at: [170, -120], to: [220, -60], way: 3, phase: 0.1, size: 16, y: 13, tint: C('#27424f') },
      ],
      3,
    );
    life.birds(26, -60, 20, 40, 18, 1.6, C('#f0ece4'));
    life.birds(20, 110, 0, 40, 18, 1.6, C('#f0ece4'));
    // The boats of those who have something to say.
    life.add(
      boat(false),
      this.speakers.map((s) => ({
        keep: true,
        at: [s.x, s.z],
        y: 0.1,
        size: 4.6,
        turn: s.face + 1.3,
        tint: C('#5a2f1a'),
        trim: C('#8a5230'),
        lamp: { o: [0, 2.7, 3.4], size: 3.2 },
      })),
    );
  }

  /** Where the speakers float, on the side a visitor comes from. */
  private get speakers() {
    const { spots } = this.plot;
    return (this.ground.folk ?? []).map((f) => {
      const k = f.at ?? 0,
        s = spots[k],
        a = k < 4 ? Math.atan2(s.x - ABYSS.x, s.z - ABYSS.z) + 0.75 : Math.atan2(-s.x, -s.z) + 0.6,
        far = k < 4 ? 15 : 30;
      return { x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far, face: a };
    });
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 90 : 40); i++) {
      const h = this.homes[i % this.homes.length],
        f = RAFTS[h.raft],
        a = R() * 6.283,
        b = R() * 6.283,
        door = Math.atan2(f.x - h.x, f.z - h.z) + (R() - 0.5),
        edge = f.r * 0.9;
      people.push({
        home: { x: h.x + Math.sin(door) * 2.9, z: h.z + Math.cos(door) * 2.9 },
        // They fish and mend nets at the edge, looking out.
        work: {
          x: f.x + Math.sin(a) * edge,
          z: f.z + Math.cos(a) * edge,
          see: { x: f.x + Math.sin(a) * 99, z: f.z + Math.cos(a) * 99 },
        },
        rest: { x: f.x + Math.sin(b) * 3.2, z: f.z + Math.cos(b) * 3.2, see: f },
      });
    }
    const { speakers } = this;
    speakers.forEach((s) => this.bounds.put(s.x, s.z, 3, 9));
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      model: person('srishti'),
      robes: ROBES,
      trims: TRIMS,
      speakers,
      people,
    });
    const boat = new Boat(this, ground, this.LAND, {
      model: ship(),
      tint: '#7a4526',
      trim: '#d8a24a',
      size: 9.5,
      seat: V(0, 0.17, -0.66),
      pace: 15,
      rush: 32,
      agile: 0.95,
      back: 23,
      aside: 4.2,
      reach: 44,
      stop: 48,
    });
    boat.blocked = (x, z) => Math.hypot(x - ABYSS.x, z - ABYSS.z) < ABYSS.r + 17;
    // The water draws a ship toward the abyss, and the heavy worlds pull at it too.
    boat.pull = (p, dt) => {
      const to = (c: XZ, v: number) => {
          const d = Math.hypot(c.x - p.x, c.z - p.z) || 1;
          p.x += ((c.x - p.x) / d) * v * dt;
          p.z += ((c.z - p.z) / d) * v * dt;
        },
        r = Math.hypot(p.x - ABYSS.x, p.z - ABYSS.z);
      to(ABYSS, 4 * (1 - smooth(r, ABYSS.r + 14, ABYSS.r + 46)));
      for (const h of HEAVY) {
        const d = Math.hypot(h.x - p.x, h.z - p.z);
        to(h, 11 * (d / WIDE) * Math.exp(-(d * d) / (2 * WIDE * WIDE)));
      }
    };
    this.ride = boat;
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#0f4a5c';
    c.fillRect(0, 0, size, size);
    const disc = (p: XZ, r: number, tone: string) => {
      c.fillStyle = tone;
      c.beginPath();
      c.arc(at(p.x), at(p.z), at(r) - at(0), 0, 7);
      c.fill();
    };
    disc(ABYSS, ABYSS.r + 14, '#5fb0b4');
    disc(ABYSS, ABYSS.r, '#3a1c10');
    disc(ABYSS, ABYSS.r * 0.6, '#f0a850');
    HEAVY.forEach((h) => disc(h, 30, '#0a2c3c'));
    RAFTS.forEach((f) => disc(f, f.r, '#c08a50'));
  }
}
