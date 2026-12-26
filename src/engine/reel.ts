// Eiga, the world of films: a silver plain where colour only comes from the screens. Four of them stand here, each with
// its own film and its own audience, and visitors fly past on the back of a dragon.
import * as THREE from 'three';
import type { Folk } from '../types';
import { Crowd, type Resident } from './crowd';
import { dragon, Flyer } from './flyer';
import type { Ground } from './ground';
import type { Being, Life } from './life';
import { ball, BODY, box, build, C, DARK, house, LIGHT, person, type Piece, rod, SKIN, TRIM, V } from './models';
import { curve, type Layout, Realm, type XZ } from './realm';

const RIM = 330;
const WIDE = 58,
  TALL = 29,
  FOOT = 7; // a screen, and how far above the ground it starts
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
export const REEL = /* glsl */ `
#if BIOME == 8
const vec3 SHINE[4] = vec3[4](vec3(1., .62, .30), vec3(1., .46, .14), vec3(.34, .62, 1.), vec3(.62, .92, .40));
float craters(vec2 p, float cell, float seed){ vec2 b = floor(p / cell), f = p / cell - b; vec3 h = hash33(vec3(b, seed)); vec2 c = .5 + (h.xy - .5) * .3; float r = length(f - c) / (.16 + .18 * h.z); return h.z < .35 ? 0. : (exp(-square((r - 1.) * 5.)) * .55 - smoothstep(1., .3, r)) * cell * .09; }
float silver(vec2 p){
  float far = length(p), flatness = 1.; ${SCREENS.map((s, i) => `flatness = min(flatness, smoothstep(46., 78., distance(p, vec2(${f1(front(i, 34).x)}, ${f1(front(i, 34).z)}))));`).join(' ')} flatness = min(flatness, smoothstep(30., 60., distance(p, vec2(0., 70.))));
  float h = (vnoise(vec3(p * .012, 2.)) - .5) * 24. + (vnoise(vec3(p * .05, 5.)) - .5) * 5. + craters(p, 74., 3.) + craters(p + 31., 27., 8.);
  h = h * flatness + smoothstep(300., 620., far) * square(vnoise(vec3(p * .009, 4.))) * 170.; return h + (vnoise(vec3(p * .4, 1.)) - .5) * .5;
}
/** Colour that the screens throw on whatever is in front of them. */
vec3 thrown(vec3 q, vec3 n){
  vec3 c = vec3(0.); vec3 at; vec2 face; float d, k;
  ${SCREENS.map((s, i) => `at = vec3(${f1(s.x)}, ${f1(FOOT + TALL / 2)}, ${f1(s.z)}) - q; face = vec2(${f1(Math.sin(s.turn))}, ${f1(Math.cos(s.turn))}); d = length(at); k = max(dot(-at.xz, face) / d, 0.); c += SHINE[${i}] * k * (.35 + .65 * max(dot(n, at) / d, 0.)) * 1.5 / (1. + d * d / 900.) * (.86 + .14 * vnoise(vec3(uTime * 3., ${i}., 1.)));`).join('\n  ')}
  return c;
}
#endif
`;
export const REEL_FLOOR = /* glsl */ `
#if BIOME == 8
vec3 plain(vec2 p, vec3 n, vec3 rd, float h, float light, float close, float dist){
  float a = vnoise(vec3(p * .10, 1.)), b = vnoise(vec3(p * 1.4, 2.)), g = close > .04 ? vnoise(vec3(p * 9., 3.)) : .5; vec3 c = mix(vec3(.17), vec3(.44), a * .55 + b * .3 + g * .15);
  vec3 grit = hash33(floor(vec3(p * 22., 1.))); vec3 lit = c * (vec3(.92, .96, 1.) * light * 2.6 + haze(vec3(0., 1., 0.)) * 2.4 + .035) + c * thrown(vec3(p.x, h, p.y), n) * 3.4;
  return lit + step(.996, grit.x) * close * .9 * (light + .1);
}
#endif
`;

const SCREEN = {
  vertex: `attribute vec4 aA; varying vec2 vQ; varying vec3 vW; varying float vI; void main(){ vQ = position.xy; vI = aA.w; float c = cos(aA.z), s = sin(aA.z), x = position.x * ${f1(WIDE)}, z = position.x * position.x * 8.8; vW = vec3(aA.x + x * c + z * s, ${f1(FOOT)} + (position.y + .5) * ${f1(TALL)}, aA.y - x * s + z * c); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; varying float vI;
float hills(float x, float k, float s){ return vnoise(vec3(x * k, s, 1.)) * .6 + vnoise(vec3(x * k * 2.7, s, 4.)) * .3; }
vec3 film(int i, vec2 q){ // q: x from -1 to 1, y from -.5 to .5
  float t = uTime; vec3 c;
  if (i == 0){ // a small ship passes a black hole
    vec2 z = q - vec2(.18, .02); float r = length(z); vec3 h = hash33(vec3(floor((q + z * .012 / (r * r + .01)) * 60.), 3.)); c = vec3(.010, .012, .022) + step(.972, h.x) * h.y * vec3(.8, .9, 1.) * smoothstep(.45, .15, length(fract((q + z * .012 / (r * r + .01)) * 60.) - .5));
    float band = exp(-abs(z.y + z.x * .10) * 34.) * smoothstep(.62, .16, r) * step(.13, r), swirl = .55 + .6 * vnoise(vec3(r * 34. - t * .3, atan(z.y, z.x) * 2. + t * .7, 1.)); float arc = exp(-square((r - .185) * 30.)) * (.5 + .7 * smoothstep(-.1, .2, z.y)); c *= smoothstep(.14, .17, r); c += vec3(1., .62, .26) * (band * 1.7 * swirl + arc * 1.3 * swirl) + vec3(1., .5, .2) * exp(-r * 5.) * .16 * step(.15, r);
    vec2 s = q - vec2(-.95 + fract(t * .018) * 1.9, -.26 + sin(t * .11) * .05); float wheel = smoothstep(.012, .004, abs(length(s) - .042)) + smoothstep(.006, .002, abs(s.y)) * step(abs(s.x), .042) + smoothstep(.006, .002, abs(s.x)) * step(abs(s.y), .042); c += vec3(.9, .95, 1.) * wheel * .8; }
  else if (i == 1){ // dunes under two moons, and something moving below the sand
    float y = q.y; c = mix(vec3(.95, .52, .20), vec3(.36, .13, .09), smoothstep(-.15, .5, y)); c = mix(c, vec3(1., .86, .60), smoothstep(.135, .128, length(q - vec2(-.42, .22)))); c = mix(c, vec3(.86, .56, .36), smoothstep(.055, .050, length(q - vec2(-.10, .32))));
    for (int k = 0; k < 4; k++){ float f = float(k), x = q.x + t * .006 * (f + 1.) + f * 3.; float top = .02 - f * .125 + (hills(x, 1.6 + f * .3, f) - .45) * .24, s = smoothstep(0., .008, top - y); float side = vnoise(vec3(x * 7. + y * 9., f, 2.)); if (k == 2){ vec2 w = q - vec2(-.6 + fract(t * .02) * 1.4, top + .02); float hump = .085 * sqrt(max(1. - square(w.x / .22), 0.)); c = mix(c, mix(vec3(.34, .14, .06), vec3(.70, .36, .15), smoothstep(0., .5, fract(w.x * 22. + w.y * 5.))) * (.55 + .6 * smoothstep(-.02, .08, w.y)), smoothstep(0., .008, hump - w.y) * step(abs(w.x), .22)); c += vec3(.9, .5, .24) * exp(-dot(w - vec2(.20, 0.), w - vec2(.20, 0.)) * 160.) * .7; } c = mix(c, mix(vec3(.62, .26, .09), vec3(.98, .58, .24), side) * (1. - f * .20), s); } }
  else if (i == 2){ // a wall of ice, a castle, and a dragon over both
    c = mix(vec3(.10, .20, .38), vec3(.015, .03, .09), smoothstep(-.2, .5, q.y)); float ice = .20 + (vnoise(vec3(q.x * 9., 1., 1.)) - .5) * .05; vec3 w = mix(vec3(.20, .36, .55), vec3(.62, .82, .98), vnoise(vec3(q.x * 26., q.y * 3., 2.))) * (.45 + .8 * smoothstep(-.4, .25, q.y)); c = mix(c, w, smoothstep(.0, .008, ice - q.y));
    float castle = -.17; vec2 k = vec2(abs(q.x + .45), q.y); castle += .10 * step(k.x, .20) + .13 * step(abs(k.x - .16), .035) + .22 * step(k.x, .045) + .015 * step(.5, fract(q.x * 40.)) * step(k.x, .22); c = mix(c, vec3(.015, .02, .04), smoothstep(0., .005, castle - q.y)); c += vec3(1., .6, .2) * step(.80, hash13(vec3(floor(q * vec2(70., 50.)), 4.))) * step(q.y, castle - .02) * step(-.17, q.y) * step(k.x, .19);
    vec2 d = q - vec2(.75 - fract(t * .03) * 1.6, .30 + sin(t * .6) * .03); float flap = sin(t * 3.) * .5, wing = abs(d.x), body = smoothstep(.012, .006, abs(d.y - wing * flap * .55 + wing * wing * 1.4) - .030 * smoothstep(.17, .0, wing)) * step(wing, .17); c = mix(c, vec3(.01, .012, .02), body); vec2 f = d - vec2(-.05, -.04); f = vec2(-f.x - f.y * .2, f.y + f.x * -.7); if (f.x > 0.) c += vec3(1., .45, .12) * exp(-abs(f.y) * 60. / (1. + f.x * 14.)) * exp(-f.x * 9.) * (.5 + vnoise(vec3(f * 40. - t * 9., 1.))) * step(.35, fract(t * .13)) * 1.6;
    c = mix(c, vec3(.55, .66, .80), smoothstep(-.33, -.42, q.y + hills(q.x, 3., 7.) * .1)); vec2 sn = q * 22. + vec2(t * .9 + sin(q.y * 9. + t) * .4, t * 2.4); vec3 fl = hash33(vec3(floor(sn), 1.)); c += step(.80, fl.z) * smoothstep(.16, .05, length(fract(sn) - .25 - fl.xy * .5)) * .6; }
  else { // green hills, a burning mountain, and nine travellers on the ridge
    c = mix(vec3(1., .80, .48), vec3(.30, .55, .80), smoothstep(-.12, .42, q.y)); float m = .30 - abs(q.x - .52) * 1.15 + (vnoise(vec3(q.x * 30., 1., 1.)) - .5) * .04; c = mix(c, vec3(.26, .20, .28), smoothstep(0., .008, m - q.y) * .9); c += vec3(1., .36, .10) * exp(-length((q - vec2(.52, .31)) * vec2(1.4, 1.)) * 16.) * (.7 + .4 * vnoise(vec3(t * 2., 1., 1.)));
    for (int k = 0; k < 4; k++){ float f = float(k), x = q.x + f * 2.7; float top = .06 - f * .125 + (hills(x, 1.7, f + 9.) - .45) * .22; if (k == 1) for (int j = 0; j < 9; j++){ float px = -.9 + fract(t * .008) * 1.7 - float(j) * .034, py = .06 - .125 + (hills(px + 2.7, 1.7, 10.) - .45) * .22; vec2 w = (q - vec2(px, py + .020 + .002 * sin(t * 6. + float(j)))) * vec2(1., .5 + .14 * hash13(vec3(float(j), 1., 1.))); c = mix(c, vec3(.06, .05, .07), smoothstep(.0135, .0105, length(w))); } vec3 g = mix(vec3(.18, .36, .09), vec3(.46, .62, .18), vnoise(vec3(x * 6. + q.y * 5., q.y * 9., f))) * (1.15 - f * .27) * (.72 + .28 * smoothstep(0., .05, top - q.y)); c = mix(c, g, smoothstep(0., .007, top - q.y)); } }
  return c;
}
void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, c; int i = int(vI + .5); if (!gl_FrontFacing) c = vec3(.03) + haze(vec3(0., 1., 0.)) * .5 + smoothstep(.02, .0, abs(fract(vQ.x * 12.) - .5) - .03) * .02; else { c = film(i, vec2(vQ.x * 2., vQ.y)); float line = hash13(vec3(floor(uTime * 12.), floor((vQ.x + .5) * 300.), 2.)); c += step(.9985, line) * .12; c += (vnoise(vec3(vQ * 420., uTime * 24.)) - .5) * .05; vec2 e = smoothstep(vec2(.5), vec2(.485), abs(vQ)); c = max(c, 0.) * e.x * e.y * (1.1 + .06 * vnoise(vec3(uTime * 9., vI, 1.))) * 1.35; } gl_FragColor = vec4(mix(c, veil(c, rd, dist, vW.y), .6), 1.); }`,
};
/** Light on its way from a projector to a screen. */
const BEAM = {
  vertex: `attribute vec4 aA; varying vec3 vP, vW; varying float vI; void main(){ vP = position; vI = aA.w; float k = position.z, c = cos(aA.z), s = sin(aA.z); vec2 w = position.xy * mix(vec2(.4, .3), vec2(${f1(WIDE / 2)}, ${f1(TALL / 2)}), 1. - k); vec3 q = vec3(w.x, mix(${f1(FOOT + TALL / 2)}, 15.5, k) + w.y, k * ${f1(BOOTH - 3)}); vW = vec3(aA.x + q.x * c + q.z * s, q.y, aA.y - q.x * s + q.z * c); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: `varying vec3 vP, vW; varying float vI; void main(){ float dust = vnoise(vW * .30 + vec3(uTime * .3, 0., uTime * .2)) * .6 + vnoise(vW * 1.4 - uTime * .3) * .4, ray = .5 + .5 * vnoise(vec3(vP.xy / max(max(abs(vP.x), abs(vP.y)), .01) * 5., uTime * 1.5)); gl_FragColor = vec4(mix(SHINE[int(vI + .5)], vec3(1.), .35) * (.022 + .13 * vP.z * vP.z) * (.4 + dust) * ray * smoothstep(0., 14., distance(vW, cameraPosition)), 1.); }`,
};

const ROBES = ['#26262c', '#5a5a62', '#8a8a92', '#3a3a42', '#b8b8be', '#a83a30'],
  TRIMS = ['#d8d8dc', '#1c1c20', '#c23a30', '#8a8a90'];

/** The frame that holds a screen up. */
function stand() {
  const out: Piece[] = [],
    w = WIDE / 2 + 0.8;
  for (const s of [1, -1]) {
    out.push([rod(V(s * w, -1, -1), V(s * w, FOOT + TALL + 1.5, -1), 0.8, 0.6, 8), BODY]);
    out.push([rod(V(s * w * 0.8, -1, -15), V(s * w * 0.8, FOOT + TALL * 0.8, -1.5), 0.6, 0.5, 6), BODY]);
    out.push([rod(V(s * w * 0.3, -1, -13), V(s * w * 0.3, FOOT + TALL * 0.7, -2.6), 0.5, 0.4, 6), BODY]);
  }
  out.push([box(w * 2, 1, 1, 0, FOOT + TALL + 0.9, -1), BODY], [box(w * 2, 0.8, 1, 0, FOOT - 0.8, -1), BODY]);
  for (let i = -9; i <= 9; i++) out.push([ball(0.32, 0.32, 0.32, i * 3.1, FOOT + TALL + 1.8, -0.5, 7), LIGHT]);
  return build(...out);
}
/** A projector on a tower, with two reels turning. */
const booth = () =>
  build(
    ...[1, -1].flatMap((s): Piece[] => [
      [rod(V(s * 2.6, -1, 2.4), V(s * 1.6, 13, 1.4), 0.34, 0.26), DARK],
      [rod(V(s * 2.6, -1, -2.4), V(s * 1.6, 13, -1.4), 0.34, 0.26), DARK],
    ]),
    [box(4.2, 4.6, 6, 0, 15.2, 0), BODY],
    [new THREE.CylinderGeometry(0.9, 1.2, 2.4, 16).rotateX(Math.PI / 2).translate(0, 15.5, -4), TRIM],
    [new THREE.CircleGeometry(0.85, 16).rotateY(Math.PI).translate(0, 15.5, -5.25), LIGHT],
    ...[
      [19.8, -1.6],
      [20.2, 2.4],
    ].flatMap(([y, z]): Piece[] => [
      [new THREE.TorusGeometry(2.1, 0.22, 6, 24).rotateY(Math.PI / 2).translate(0, y, z), TRIM],
      [new THREE.TorusGeometry(0.6, 0.2, 6, 14).rotateY(Math.PI / 2).translate(0, y, z), TRIM],
      ...[0, 1, 2, 3, 4].map((i): Piece => {
        const a = i * 1.2566;
        return [rod(V(0, y, z), V(0, y + Math.sin(a) * 2.1, z + Math.cos(a) * 2.1), 0.15), TRIM];
      }),
    ]),
    [box(0.3, 1, 1.6, 2.15, 15.4, 0.6), LIGHT],
    [box(0.3, 1, 1.6, -2.15, 15.4, 0.6), LIGHT],
  );
const seat = () =>
  build(
    [box(1, 0.1, 0.7, 0, 0.42, 0), BODY],
    [box(1, 0.7, 0.1, 0, 0.8, -0.34), BODY],
    [box(0.1, 0.44, 0.6, 0.45, 0.2, 0), DARK],
    [box(0.1, 0.44, 0.6, -0.45, 0.2, 0), DARK],
  );
/** A camera on three legs, left standing where something was filmed. */
const tripod = () =>
  build(
    ...[0, 1, 2].map((i): Piece => [
      rod(V(Math.sin(i * 2.09) * 0.5, -0.05, Math.cos(i * 2.09) * 0.5), V(0, 1, 0), 0.03),
      DARK,
    ]),
    [box(0.24, 0.32, 0.5, 0, 1.16, 0), BODY],
    [new THREE.CylinderGeometry(0.09, 0.07, 0.24, 10).rotateX(Math.PI / 2).translate(0, 1.16, 0.36), TRIM],
    [new THREE.TorusGeometry(0.16, 0.04, 5, 14).rotateY(Math.PI / 2).translate(0, 1.5, 0.1), SKIN],
    [new THREE.TorusGeometry(0.16, 0.04, 5, 14).rotateY(Math.PI / 2).translate(0, 1.48, -0.22), SKIN],
  );

export class Reel extends Realm {
  readonly words = {
    found: 'screens',
    touch: 'Drag on the left to steer the dragon, and on the right to look around. Push further to fly faster.',
    keys: 'Steer the dragon with W, A, S and D or the arrows, and hold Shift to fly faster. Drag to look around. E lands, so you can walk among the audience.',
    on: 'Fly the dragon',
    off: 'Land and walk',
  };
  private homes: (XZ & { yard: XZ })[] = [];
  private rows: (XZ & { i: number })[] = [];

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R,
      add = (
        g: THREE.BufferGeometry,
        s: { vertex: string; fragment: string },
        extra: THREE.ShaderMaterialParameters = {},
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
          ground.material({ vertexShader: LAND + s.vertex, fragmentShader: LAND + s.fragment }, extra),
        );
        m.frustumCulled = false;
        ground.scene.add(m);
        return m;
      };
    add(new THREE.PlaneGeometry(1, 1, 24, 1), SCREEN, { side: THREE.DoubleSide });
    // Sheets of light inside the beam, so that it has some depth from every side.
    const sheets: THREE.BufferGeometry[] = [];
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      sheets.push(new THREE.PlaneGeometry(2, 1, 1, 8).rotateX(Math.PI / 2).translate(0, k, 0.5));
      sheets.push(new THREE.PlaneGeometry(1, 2, 8, 1).rotateY(Math.PI / 2).translate(k, 0, 0.5));
    }
    const p = sheets.flatMap((g) => [...g.toNonIndexed().attributes.position.array]);
    add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), BEAM, {
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }).renderOrder = 4;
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
        for (let k = -6; k <= 6; k++) if (k) this.rows.push({ ...front(i, 24 + row * 5, k * 2.7), i });
    });
    const town = (x: number, z: number, n: number, r: number) => {
      const from = R() * 6.283;
      this.solids.put(x, z, 1.2);
      for (let k = 0; k < n; k++) {
        const a = from + (k / n) * 6.283;
        this.homes.push({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, yard: { x, z } });
      }
    };
    town(0, 70, 8, 21);
    town(-4, 88 + 100, 6, 18);
    town(-214, 96, 6, 17);
    town(214, 96, 6, 17);
    town(0, -226, 7, 19);
    for (const h of this.homes) this.solids.put(h.x, h.z, 3.4);
  }

  furnish(life: Life) {
    const R = this.R;
    life.add(
      stand(),
      SCREENS.map((s) => ({ at: [s.x, s.z], y: 0, fixed: 1, size: 1, turn: s.turn, tint: C('#50525a') })),
    );
    life.add(
      booth(),
      SCREENS.map((s, i) => {
        const b = front(i, BOOTH);
        return { at: [b.x, b.z], y: 0, fixed: 1, size: 1, turn: s.turn, tint: C('#3a3c42'), trim: C('#c8ccd4') };
      }),
    );
    life.add(
      seat(),
      this.rows.map((q) => ({
        at: [q.x, q.z],
        size: 1.9,
        turn: SCREENS[q.i].turn + Math.PI,
        tint: C('#a8322c'),
      })),
    );
    // Most of the seats are taken.
    const seated = this.rows.filter(() => R() < 0.62);
    life.add(
      person('eiga'),
      seated.slice(0, life.n(seated.length)).map((q) => ({
        at: [q.x, q.z],
        y: 0,
        size: 2.9,
        turn: SCREENS[q.i].turn + Math.PI + (R() - 0.5) * 0.5,
        ...life.dress(ROBES, TRIMS),
      })),
    );
    life.add(
      house(0.9),
      this.homes.map((h) => ({
        at: [h.x, h.z],
        y: -0.2,
        size: 4.4 + R(),
        turn: Math.atan2(h.yard.x - h.x, h.yard.z - h.z),
        tint: C(life.pick(['#8a8c92', '#b0b2b8', '#6a6c74'])),
        trim: C(life.pick(['#33343a', '#4a4c54'])),
      })),
    );
    for (const y of new Set(this.homes.map((h) => h.yard))) {
      life.fire(y.x, y.z, this.height(y.x, y.z) + 0.2, 4.6);
      life.light(y.x, 1, y.z, 6, C('#ffb870'), 0);
    }
    const kit: Being[] = [];
    for (let i = 0; i < life.n(90); i++) {
      const a = R() * 6.283,
        r = 40 + Math.sqrt(R()) * 260,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (!this.solids.inside(x, z, 3) && !this.rows.some((q) => Math.hypot(q.x - x, q.z - z) < 4))
        kit.push({ at: [x, z], size: 2.6 + R() ** 4 * 9, turn: R() * 6, tint: C('#2c2d32'), trim: C('#a8acb6') });
    }
    life.add(tripod(), kit);
    // Lamps show the way between the rows.
    SCREENS.forEach((_, i) => {
      for (let row = 0; row < 9; row++)
        for (const s of [1, -1]) {
          const q = front(i, 20 + row * 5, s * 1.1);
          life.light(q.x, 0.4, q.z, 1.5, C('#ffcf8a'), 0);
        }
    });
    life.birds(14, -70, -130, 40, 46, 1.6, C('#d8dae0'));
    life.motes(1, 200);
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    // Two of every three are at the pictures.
    for (let i = 0; i < (ground.high ? 108 : 46); i++) {
      if (i % 3) {
        const q = this.rows[Math.floor(R() * this.rows.length)],
          s = SCREENS[q.i],
          see = { x: s.x, z: s.z },
          off = front(q.i, 0.9),
          sit = { x: q.x + off.x - s.x, z: q.z + off.z - s.z, see };
        people.push({ home: sit, work: { ...sit, x: sit.x + 0.4 }, rest: sit });
        continue;
      }
      const h = this.homes[Math.floor(R() * this.homes.length)],
        { yard } = h,
        door = Math.atan2(yard.x - h.x, yard.z - h.z),
        a = R() * 6.283,
        b = R() * 6.283;
      people.push({
        home: { x: h.x + Math.sin(door) * 5, z: h.z + Math.cos(door) * 5 },
        work: { x: yard.x + Math.sin(a) * 9, z: yard.z + Math.cos(a) * 9, see: yard },
        rest: { x: yard.x + Math.sin(b) * 3.4, z: yard.z + Math.cos(b) * 3.4, see: yard },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      model: person('eiga'),
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => ({ ...front(f.at ?? i, 15, 3), face: SCREENS[f.at ?? i].turn })),
      people,
    });
    this.ride = new Flyer(this, ground, this.LAND, {
      model: dragon(),
      tint: '#8e96a4',
      trim: '#c8ccd6',
      size: 7.4,
      seat: V(0, 0.16, 0.06),
      high: 13,
      least: 20,
      pace: 22,
      rush: 50,
      beat: 0.62,
      glide: 0.45,
      back: 21,
      reach: 52,
      stop: 62,
    });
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
