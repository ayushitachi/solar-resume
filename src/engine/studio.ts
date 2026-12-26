// What people have built on Eiga: the frames that hold the screens, the projector towers, loungers, homes, cameras and
// lamps. One shader draws them all, from bare metal to crumpled gold foil, with the films shining back from it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Ground } from './ground';
import { ball, box, build, lathe, type Piece, rod, V } from './models';
import type { XZ } from './realm';

/** What a piece is made of: two paints, bare metal, black rubber, light, gold foil and cloth. */
const PAINT = 0,
  STEEL = 1,
  STRIPE = 2,
  GLOW = 3,
  CLOTH = 4,
  RUBBER = 5,
  FOIL = 6,
  GLASS = 7;
/** Where the two reels of a projector turn, as height and depth. */
const REELS = [
  [19.7, -1.5],
  [20.1, 2.6],
];

const VERTEX = /* glsl */ `
attribute vec4 aP; attribute vec2 aR, aS; attribute vec3 aC, aT; varying vec3 vN, vW, vP, vM, vTint, vTrim; varying float vRole, vFoot; varying vec2 vS;
void main(){ // aP: place and turn. aS: size, and a number of its own.
  vec3 q = position, m = normal; if (aR.y > .5){ vec2 o = aR.y < 1.5 ? vec2(${REELS[0].map((n) => n.toFixed(2)).join(', ')}) : vec2(${REELS[1].map((n) => n.toFixed(2)).join(', ')}); float a = uTime * .9 + aR.y, k = cos(a), l = sin(a); mat2 r = mat2(k, l, -l, k); q.yz = r * (q.yz - o) + o; m.yz = r * m.yz; }
  float c = cos(aP.w), s = sin(aP.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vP = position; vM = normal; vN = R * m; vTint = aC; vTrim = aT; vRole = aR.x; vS = aS; vFoot = q.y * aS.x; vW = aP.xyz + R * q * aS.x; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const FRAGMENT = /* glsl */ `
varying vec3 vN, vW, vP, vM, vTint, vTrim; varying float vRole, vFoot; varying vec2 vS;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > .2) n = -n; int role = int(vRole + .5); float near = exp(-dist * .03);
  vec3 k = abs(vM), p = vP * vS.x + vS.y * 7.; vec2 u = k.y > max(k.x, k.z) ? p.xz : k.x > k.z ? p.zy : p.xy; vec4 broad = texture2D(uDetail, u * .043), mid = texture2D(uDetail, u * .33), fine = texture2D(uDetail, u * vec2(1.7, 2.3)); vec3 t = normalize(cross(n, abs(n.y) > .8 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), b = cross(n, t);
  vec3 a = vTint; float metal = .0, gloss = .10, sharp = 24., rough = .16, open = mix(.35, 1., smoothstep(-.1, 1.3, vFoot)) * (.62 + .38 * smoothstep(-1., .3, n.y));
  if (role == ${STEEL}){ a = vec3(.34, .345, .355) * (.7 + .5 * mid.r); metal = .75; gloss = .5; sharp = 40.; }
  else if (role == ${STRIPE}) a = vTrim;
  else if (role == ${CLOTH}){ a = vTint * (.70 + .55 * texture2D(uDetail, u * 6.).g); gloss = .02; rough = .5; vec2 q = fract(vec2(vP.x * 2.1, vP.z * 2.1 + vP.y)) - .5; a *= 1. - .30 * smoothstep(.44, .5, max(abs(q.x), abs(q.y))); }
  else if (role == ${RUBBER}){ a = vec3(.022, .022, .025); gloss = .16; }
  else if (role == ${FOIL}){ a = vec3(.92, .55, .17); metal = 1.; gloss = .9; sharp = 60.; vec4 c1 = texture2D(uDetail, u * .22), c2 = texture2D(uDetail, u * .61 + .4); vec2 f = floor(vec2(c1.r, c2.r) * 7.) / 7. - .5; n = normalize(n + t * (f.x * 1.1 + (c2.b - .5) * 1.4) + b * (f.y * 1.1 + (c2.a - .5) * 1.4)); }
  else if (role == ${GLASS}){ a = vec3(.012); gloss = 1.; sharp = 240.; metal = .5; }
  if (role < 3){ // paint wears off here and there
    float worn = smoothstep(.70, .80, mid.r * .55 + fine.r * .30 + broad.r * .28) * near; a = mix(a * (.80 + .36 * broad.r), vec3(.30), worn * .5); metal = max(metal, worn * .6); }
  n = normalize(n + (t * (fine.b - .5) + b * (fine.a - .5)) * rough * 2. * near);
  // Dust lies on what faces up, and clings to whatever stands in it.
  float dust = role == ${GLOW} || role == ${GLASS} ? 0. : clamp(smoothstep(1.5, .0, vFoot + (mid.r - .5) * 1.4) * .75 + smoothstep(.35, .95, n.y) * smoothstep(.35, .75, broad.r * .5 + mid.r * .6) * .7, 0., .9); if (role == ${CLOTH}) dust *= .3; a = mix(a, DUST * (.9 + .2 * fine.g), dust); metal *= 1. - dust; gloss *= 1. - dust;
  float lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 4.); vec3 r = reflect(rd, n);
  vec3 c = a * (1. - metal * .8) * (SUNC * lit + ambient(n) * open);
  if (gloss > .03){ vec4 s = seen(vW, r, role == ${GLASS} ? 1. : 4.5); vec3 back = r.y > 0. ? haze(r) * 1.5 + vec3(.05, .08, .13) * pow(max(dot(r, EARTH), 0.), 6.) : DUST * SUNC * .22; back = mix(back, s.rgb * 1.2, s.a); vec3 tone = mix(vec3(1.), a, metal); c += tone * (back * (gloss * (.18 + .7 * metal) + graze * .5) * open + SUNC * lit * gloss * 1.6 * pow(max(dot(r, uSunDir), 0.), sharp)); }
  if (role == ${GLOW}) c = vec3(1., .66, .34) * (dist > 60. ? 2.4 : 3.4) * (.8 + .4 * mid.r);
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export interface Place extends XZ {
  turn: number;
  size?: number;
  tint: THREE.Color;
  trim: THREE.Color;
}
/** Copies of one thing that people made, standing here and there. */
export class Props {
  private at: THREE.InstancedBufferAttribute;
  private size: THREE.InstancedBufferAttribute;
  constructor(
    ground: Ground,
    LAND: string,
    model: THREE.BufferGeometry,
    private places: Place[],
  ) {
    const g = new THREE.InstancedBufferGeometry(),
      many = (size: number, of: (p: Place, i: number) => number[]) =>
        new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap(of)), size);
    for (const k of ['position', 'normal', 'aR']) g.setAttribute(k, model.attributes[k]);
    this.at = many(4, (p) => [p.x, 0, p.z, p.turn]);
    this.size = many(2, (p, i) => [p.size ?? 1, (i * 0.618) % 1]);
    g.setAttribute('aP', this.at).setAttribute('aS', this.size);
    g.setAttribute(
      'aC',
      many(3, (p) => p.tint.toArray()),
    );
    g.setAttribute(
      'aT',
      many(3, (p) => p.trim.toArray()),
    );
    g.instanceCount = places.length;
    const mesh = new THREE.Mesh(
      g,
      ground.material({ vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT }, { side: THREE.DoubleSide }),
    );
    mesh.frustumCulled = false;
    ground.scene.add(mesh);
    ground.shadows?.cast(mesh);
  }
  /** Stand them on the ground. */
  place(height: (x: number, z: number) => number) {
    this.places.forEach((p, i) => this.at.setY(i, height(p.x, p.z)));
    this.at.needsUpdate = true;
  }
  /** Take one of them away, or put it back. */
  hide(i: number, gone: boolean) {
    this.size.setX(i, gone ? 0 : (this.places[i].size ?? 1));
    this.size.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- parts
const crate = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.49, h * 0.49, d * 0.49)).translate(x, y, z);
/** A pipe with open ends, for frames that need hundreds of them. */
const pipe = (a: THREE.Vector3, b: THREE.Vector3, r: number, sides = 5) => {
  const d = b.clone().sub(a);
  return new THREE.CylinderGeometry(r, r, d.length(), sides, 1, true)
    .translate(0, d.length() / 2, 0)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()))
    .translate(a.x, a.y, a.z);
};
/** A long frame of pipes from a to b: four rails, w apart, held together by a zigzag on each side. */
function truss(a: THREE.Vector3, b: THREE.Vector3, w: number, step: number, r: number, role = STEEL): Piece[] {
  const d = b.clone().sub(a),
    n = Math.max(1, Math.round(d.length() / step)),
    way = d.clone().normalize(),
    side = V(0, 0, 1).cross(way).lengthSq() > 0.01 ? V(0, 0, 1).cross(way).normalize() : V(1, 0, 0),
    up = way.clone().cross(side),
    corner = (i: number, t: number) =>
      a
        .clone()
        .addScaledVector(d, t)
        .addScaledVector(side, (i === 0 || i === 3 ? -w : w) / 2)
        .addScaledVector(up, (i < 2 ? -w : w) / 2),
    out: Piece[] = [];
  for (let i = 0; i < 4; i++) {
    out.push([pipe(corner(i, 0), corner(i, 1), r), role]);
    for (let k = 0; k < n; k++)
      out.push([
        pipe(
          corner((k + i) % 2 ? i : (i + 1) % 4, k / n),
          corner((k + i) % 2 ? (i + 1) % 4 : i, (k + 1) / n),
          r * 0.55,
          4,
        ),
        role,
      ]);
  }
  return out;
}
/** A round thing that lies on its side, facing z. */
const drum = (r0: number, r1: number, long: number, x: number, y: number, z: number, k = 20) =>
  new THREE.CylinderGeometry(r0, r1, long, k).rotateX(Math.PI / 2).translate(x, y, z);
const hoop = (r: number, thick: number, x: number, y: number, z: number, k = 24) =>
  new THREE.TorusGeometry(r, thick, 6, k).translate(x, y, z);

// ---------------------------------------------------------------- the models. They face +z.
/** The frame that holds a screen up. */
export function stand(wide: number, tall: number, foot: number, fine: boolean) {
  const out: Piece[] = [],
    w = wide / 2 + 1.7,
    top = foot + tall + 1.6,
    step = fine ? 1.9 : 3.8,
    bow = (x: number) => (x / wide) ** 2 * 8.8 - 1.2;
  // Behind the screen the beams follow its curve.
  for (const y of [top, foot - 1.5, foot + tall * 0.5])
    for (let i = 0; i < 4; i++) {
      const a = -w + (i * w) / 2,
        b = a + w / 2;
      out.push(...truss(V(a, y, bow(a) - 0.4), V(b, y, bow(b) - 0.4), 1.1, step, 0.085));
    }
  for (const s of [1, -1]) {
    out.push(...truss(V(s * w, -1.2, bow(w)), V(s * w, top + 1.4, bow(w)), 1.7, step, 0.12));
    out.push(
      ...truss(V(s * w * 0.42, -1.2, bow(w * 0.42) - 1), V(s * w * 0.42, top, bow(w * 0.42) - 1), 1.3, step, 0.1),
    );
    out.push(...truss(V(s * w * 0.9, -1, -15), V(s * w * 0.96, foot + tall * 0.78, bow(w) - 1.4), 1.1, step, 0.1));
    out.push(
      ...truss(V(s * w * 0.36, -1, -17), V(s * w * 0.42, foot + tall * 0.7, bow(w * 0.42) - 1.8), 1.1, step, 0.1),
    );
    // Feet, and weights that keep it from tipping.
    for (const [x, z] of [
      [w, bow(w)],
      [w * 0.42, bow(w * 0.42) - 1],
      [w * 0.9, -15],
      [w * 0.36, -17],
    ])
      out.push([crate(3, 1.1, 3, s * x, 0.1, z, 0.16), PAINT], [crate(2.2, 0.8, 2.2, s * x, 0.95, z, 0.12), FOIL]);
    out.push([crate(1.5, 5.2, 1.7, s * (w + 0.1), foot + 4.5, bow(w) + 1.4, 0.2), RUBBER]); // loudspeakers, for those with a radio
    out.push([ball(0.34, 0.34, 0.34, s * w, top + 1.9, bow(w), 10), GLOW]);
  }
  // A row of lamps along the top, each in its own shade, and a walkway below the screen.
  for (let i = -11; i <= 11; i++) {
    const x = (i * wide) / 24;
    out.push([ball(0.22, 0.22, 0.22, x, top + 0.95, bow(x) + 0.3, 8), GLOW]);
    out.push([drum(0.34, 0.2, 0.34, x, top + 0.95, bow(x) - 0.02, 10), RUBBER]);
  }
  for (let i = 0; i < 12; i++) {
    const a = -w + (i * w) / 6,
      b = a + w / 6,
      m = (a + b) / 2,
      turn = -Math.atan2(bow(b) - bow(a), b - a);
    out.push([
      box(w / 6, 0.09, 1.5)
        .rotateY(turn)
        .translate(m, foot - 1.0, bow(m) + 1.2),
      STEEL,
    ]);
    out.push([pipe(V(a, foot, bow(a) + 1.9), V(b, foot, bow(b) + 1.9), 0.035), STRIPE]);
    out.push([pipe(V(a, foot - 1, bow(a) + 1.9), V(a, foot, bow(a) + 1.9), 0.035), STRIPE]);
  }
  return build(...out);
}

/** A projector on a tower, with two reels turning. Its lens is at -z. */
export function booth(fine: boolean) {
  const out: Piece[] = [],
    step = fine ? 1.5 : 3;
  for (const x of [1, -1])
    for (const z of [1, -1]) {
      out.push(...truss(V(x * 3, -0.8, z * 3.3), V(x * 1.9, 12.1, z * 2.4), 0.55, step, 0.06));
      out.push([crate(1.5, 0.7, 1.5, x * 3, 0.1, z * 3.3, 0.12), PAINT]);
    }
  for (const y of [3.6, 7.9]) {
    const k = 3 - (y / 12.9) * 1.1,
      l = 3.3 - (y / 12.9) * 0.9;
    for (const s of [1, -1]) {
      out.push(
        [pipe(V(-k, y, s * l), V(k, y, s * l), 0.07), STEEL],
        [pipe(V(s * k, y, -l), V(s * k, y, l), 0.07), STEEL],
      );
      out.push([pipe(V(-k, y, s * l), V(k, y + 3.6, s * l), 0.045), STEEL]);
    }
  }
  // The deck and its rail.
  out.push([crate(6, 0.24, 9, 0, 12.3, 0, 0.06), STEEL]);
  for (const y of [13, 13.5]) {
    for (const s of [1, -1]) out.push([pipe(V(s * 2.95, y, -4.4), V(s * 2.95, y, 4.4), 0.035), STRIPE]);
    out.push([pipe(V(-2.95, y, 4.4), V(2.95, y, 4.4), 0.035), STRIPE]);
  }
  for (const s of [1, -1])
    for (const z of [-4.4, -2.2, 0, 2.2, 4.4])
      out.push([pipe(V(s * 2.95, 12.4, z), V(s * 2.95, 13.5, z), 0.035), STRIPE]);
  // The machine itself.
  out.push(
    [crate(2.7, 3.7, 5.4, 0, 15.1, 0.1, 0.35), PAINT],
    [crate(2.86, 0.5, 5.56, 0, 14.2, 0.1, 0.12), STRIPE],
    [crate(2.2, 1.1, 1.6, 0, 13.0, 0.6, 0.1), FOIL],
    [crate(1.5, 1.5, 1.7, 0, 15.6, 3.4, 0.2), FOIL],
    [drum(0.95, 0.8, 0.9, 0, 15.5, -2.9), PAINT],
    [drum(1.06, 1.06, 0.26, 0, 15.5, -3.4, 28), STEEL],
    [drum(0.92, 0.92, 0.9, 0, 15.5, -3.9, 28), RUBBER],
    [drum(1.14, 1.0, 0.7, 0, 15.5, -4.6, 28), STEEL],
    [new THREE.CircleGeometry(0.9, 24).rotateY(Math.PI).translate(0, 15.5, -4.96), GLOW],
  );
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) out.push([crate(0.14, 1.7, 0.2, s * 1.4, 15.7, -1.6 + i * 0.36, 0.04), RUBBER]); // it lets its heat out here
    out.push([
      hoop(0.42, 0.07, 0, 0, 0, 18)
        .rotateY(Math.PI / 2)
        .translate(s * 1.38, 15.6, 1.6),
      STEEL,
    ]);
    out.push([new THREE.CircleGeometry(0.4, 18).rotateY((s * Math.PI) / 2).translate(s * 1.41, 15.6, 1.6), GLOW]);
  }
  REELS.forEach(([y, z], i) => {
    const turning = i + 1;
    out.push([crate(0.5, 3.1, 0.5, 0, 17.9, z + (i ? -0.4 : 0.4), 0.1), PAINT]);
    out.push([
      new THREE.CylinderGeometry(1.35 + i * 0.25, 1.35 + i * 0.25, 0.5, 28).rotateZ(Math.PI / 2).translate(0, y, z),
      RUBBER,
    ]);
    out.push([new THREE.CylinderGeometry(0.2, 0.2, 1.5, 12).rotateZ(Math.PI / 2).translate(0, y, z), STEEL]);
    for (const s of [1, -1]) {
      const plate = new THREE.Shape().absarc(0, 0, 2.15, 0, Math.PI * 2, false);
      for (let k = 0; k < 5; k++) {
        const a = k * 1.2566;
        plate.holes.push(new THREE.Path().absarc(Math.cos(a) * 1.27, Math.sin(a) * 1.27, 0.56, 0, Math.PI * 2, true));
      }
      const g = new THREE.ExtrudeGeometry(plate, { depth: 0.05, bevelEnabled: false, curveSegments: fine ? 14 : 7 });
      out.push([g.rotateY(Math.PI / 2).translate(s * 0.34 - 0.025, y, z), STEEL, turning]);
    }
  });
  out.push(
    [pipe(V(0, 18.4, -0.2), V(0, 16.9, -1.4), 0.1), RUBBER],
    [pipe(V(0, 18.6, 1.3), V(0, 16.9, 0.6), 0.1), RUBBER],
  );
  // A ladder up the back, and a dish.
  for (const s of [1, -1]) out.push([pipe(V(s * 0.32, -0.5, 4.9), V(s * 0.32, 13.4, 4.55), 0.045), STRIPE]);
  for (let i = 0; i < 32; i++) out.push([pipe(V(-0.32, i * 0.42, 4.88), V(0.32, i * 0.42, 4.88), 0.026, 4), STEEL]);
  out.push(
    [pipe(V(2.2, 12.4, 3.6), V(2.2, 15.8, 3.6), 0.06), STEEL],
    [
      lathe(
        [
          [0, 0],
          [0.5, 0.08],
          [0.9, 0.3],
          [1.15, 0.62],
        ],
        20,
      )
        .rotateX(0.7)
        .translate(2.2, 15.9, 3.6),
      PAINT,
    ],
  );
  return build(...out);
}

/** A long low seat to lie back in, with room for a pack. */
export function lounger() {
  const line = [
      [0.98, 0.2],
      [0.55, 0.22],
      [0.36, 0.3],
      [0.14, 0.4],
      [-0.24, 0.4],
      [-0.42, 0.5],
      [-0.62, 1.02],
      [-0.72, 1.34],
    ],
    curve = new THREE.CatmullRomCurve3(line.map(([z, y]) => V(z, y, 0))).getPoints(26),
    slab = (wide: number, thick: number, lift: number, from = 0, to = 1) => {
      const part = curve.slice(Math.floor(from * 26), Math.ceil(to * 26) + 1),
        side = (k: number) =>
          part.map((p, i) => {
            const a = part[Math.max(0, i - 1)],
              b = part[Math.min(part.length - 1, i + 1)],
              l = Math.hypot(b.x - a.x, b.y - a.y);
            return new THREE.Vector2(p.x + ((b.y - a.y) / l) * k, p.y - ((b.x - a.x) / l) * k);
          });
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([...side(lift), ...side(lift + thick).reverse()]), {
        depth: wide - 0.05,
        bevelEnabled: true,
        bevelSize: 0.02,
        bevelThickness: 0.025,
        bevelSegments: 2,
      });
      return g.translate(0, 0, -(wide - 0.05) / 2).rotateY(-Math.PI / 2);
    },
    out: Piece[] = [
      [slab(1.12, 0.045, -0.02), PAINT],
      [slab(0.96, 0.07, 0.03, 0.04, 0.97), CLOTH],
      [crate(0.7, 0.16, 0.12, 0, 1.24, -0.56, 0.05), CLOTH],
    ];
  for (const s of [1, -1])
    out.push(
      [rod(V(s * 0.48, 0.22, 0.6), V(s * 0.52, -0.12, 0.72), 0.035), STEEL],
      [rod(V(s * 0.48, 0.36, -0.2), V(s * 0.52, -0.12, -0.46), 0.035), STEEL],
      [rod(V(s * 0.52, 0.0, 0.7), V(s * 0.52, 0.0, -0.44), 0.025), STEEL],
      [crate(0.1, 0.07, 0.62, s * 0.62, 0.68, -0.14, 0.03), STRIPE],
      [rod(V(s * 0.6, 0.66, 0.02), V(s * 0.55, 0.36, -0.04), 0.025), STEEL],
    );
  return build(...out.map(([g, r]): Piece => [g, r === PAINT ? STRIPE : r]));
}

/** A home: a dome with round windows, and a porch that keeps the air in. */
export function habitat(fine: boolean) {
  const R = 4.3,
    k = fine ? 40 : 22,
    dome = new THREE.SphereGeometry(R, k, fine ? 14 : 8, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(1, 0.86, 1)
      .translate(0, 0.7, 0),
    out: Piece[] = [
      [dome, PAINT],
      [new THREE.CylinderGeometry(R + 0.05, R + 0.3, 1.5, k, 1, true).translate(0, 0, 0), FOIL],
      [new THREE.TorusGeometry(R + 0.08, 0.13, 8, k).rotateX(Math.PI / 2).translate(0, 0.74, 0), STEEL],
      [new THREE.CylinderGeometry(0.8, 0.95, 0.5, 18).translate(0, 4.45, 0), STEEL],
      [new THREE.CylinderGeometry(0.62, 0.62, 0.12, 18).translate(0, 4.74, 0), GLASS],
    ];
  const arc = (a: number, r: number, thick: number, role: number) => {
    const pts = Array.from({ length: 11 }, (_, i) => {
      const e = (i / 10) * 1.42;
      return V(Math.sin(a) * Math.cos(e) * r, 0.7 + Math.sin(e) * r * 0.86, Math.cos(a) * Math.cos(e) * r);
    });
    out.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, thick, 5), role]);
  };
  for (let i = 0; i < 8; i++) arc(i * 0.7854 + 0.3927, R + 0.03, 0.075, STRIPE);
  // Windows look out on both sides and behind.
  for (const [a, up, r] of [
    [0.785, 0.42, 0.5],
    [-0.785, 0.42, 0.5],
    [1.571, 0.5, 0.62],
    [-1.571, 0.5, 0.62],
    [2.4, 0.42, 0.5],
    [-2.4, 0.42, 0.5],
    [3.14, 0.5, 0.62],
  ]) {
    const place = (g: THREE.BufferGeometry, off: number) =>
      g
        .translate(0, 0, R * 0.965 + off)
        .rotateX(-up)
        .rotateY(a)
        .scale(1, 0.9, 1)
        .translate(0, 0.7, 0);
    out.push(
      [place(new THREE.CylinderGeometry(r + 0.13, r + 0.17, 0.34, 20, 1, true).rotateX(Math.PI / 2), 0.02), STEEL],
      [place(new THREE.TorusGeometry(r + 0.06, 0.09, 6, 20), 0.18), STEEL],
      [place(new THREE.CircleGeometry(r + 0.04, 20), 0.12), GLOW],
      [place(box(r * 2, 0.05, 0.05), 0.15), RUBBER],
      [place(box(0.05, r * 2, 0.05), 0.15), RUBBER],
    );
  }
  // The porch.
  const arch = (w: number, h: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w, -0.4);
    s.lineTo(-w, h - w);
    s.absarc(0, h - w, w, Math.PI, 0, true);
    s.lineTo(w, -0.4);
    return s;
  };
  const deep = (w: number, h: number, d: number, z: number) =>
    new THREE.ExtrudeGeometry(arch(w, h), {
      depth: d,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
      curveSegments: 9,
    }).translate(0, 0, z);
  out.push(
    [deep(1.35, 2.85, 2.6, 3.4), PAINT],
    [deep(1.45, 2.95, 0.22, 3.9), STRIPE],
    [deep(1.45, 2.95, 0.22, 5.2), STRIPE],
    [deep(1.5, 3.0, 0.2, 6.0), STEEL],
    [deep(1.12, 2.55, 0.05, 6.2), RUBBER],
    [crate(0.06, 2.2, 0.06, 0, 1.2, 6.32), STEEL],
    [crate(0.62, 0.42, 0.06, 0.52, 1.75, 6.3, 0.03), GLOW],
    [crate(0.62, 0.42, 0.06, -0.52, 1.75, 6.3, 0.03), GLOW],
    [crate(0.9, 0.1, 0.1, 0, 3.2, 6.25, 0.04), GLOW],
    [crate(2.6, 0.14, 1.5, 0, 0.02, 7.0, 0.04), STEEL],
  );
  // Tanks, a mast and a panel that faces the Sun.
  for (const s of [0, 1])
    out.push(
      [new THREE.CapsuleGeometry(0.55, 1.5, 6, 14).translate(-3.2 - s * 1.0, 1.25, -3.3 + s * 1.1), s ? PAINT : FOIL],
      [
        new THREE.TorusGeometry(0.57, 0.05, 5, 16).rotateX(Math.PI / 2).translate(-3.2 - s * 1.0, 1.5, -3.3 + s * 1.1),
        STEEL,
      ],
    );
  out.push(
    [rod(V(1.2, 4, -1), V(1.2, 7.6, -1), 0.05, 0.025), STEEL],
    [ball(0.1, 0.1, 0.1, 1.2, 7.65, -1, 8), GLOW],
    [rod(V(4.7, -0.3, -2.8), V(4.7, 2.2, -2.8), 0.07), STEEL],
    [box(2.6, 0.07, 1.6).rotateX(-0.6).rotateY(2).translate(4.7, 2.4, -2.8), GLASS],
    [box(2.72, 0.05, 1.72).rotateX(-0.6).rotateY(2).translate(4.7, 2.35, -2.8), STEEL],
  );
  return build(...out);
}

/** The middle of a town: a mast with strings of lamps, and a stove to stand round. */
export function mast(fine: boolean) {
  const out: Piece[] = [
    ...truss(V(0, 1.6, 0), V(0, 8.6, 0), 0.5, fine ? 0.8 : 1.6, 0.04),
    [new THREE.CylinderGeometry(0.95, 1.1, 0.5, 20).translate(0, 0.1, 0), PAINT],
    [new THREE.CylinderGeometry(0.62, 0.62, 1.1, 18).translate(0, 0.85, 0), GLOW],
    [new THREE.CylinderGeometry(0.8, 0.95, 0.35, 20).translate(0, 1.5, 0), PAINT],
    [ball(0.3, 0.3, 0.3, 0, 8.9, 0, 12), GLOW],
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    out.push([
      rod(V(Math.sin(a) * 0.76, 0.3, Math.cos(a) * 0.76), V(Math.sin(a) * 0.76, 1.4, Math.cos(a) * 0.76), 0.03),
      RUBBER,
    ]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283,
      x = Math.sin(a) * 12.5,
      z = Math.cos(a) * 12.5,
      at = (t: number) => V(x * t, 8.4 - 4.4 * t - Math.sin(t * Math.PI) * 1.5, z * t);
    out.push([rod(V(x, -0.6, z), V(x, 4.1, z), 0.08, 0.05), STEEL], [crate(0.5, 0.3, 0.5, x, 0, z), PAINT]);
    for (let k = 0; k < 9; k++) {
      out.push([pipe(at(k / 9), at((k + 1) / 9), 0.014, 3), RUBBER]);
      if (k) out.push([ball(0.085, 0.11, 0.085, at(k / 9).x, at(k / 9).y - 0.12, at(k / 9).z, 7), GLOW]);
    }
  }
  return build(...out);
}

/** A film camera on three legs. Its lens is at +z. */
export function filmCamera() {
  const out: Piece[] = [
    [crate(0.4, 0.5, 0.86, 0, 1.62, 0, 0.06), PAINT],
    [crate(0.42, 0.08, 0.88, 0, 1.5, 0, 0.02), STRIPE],
    [crate(0.3, 0.26, 0.3, 0, 1.6, -0.52, 0.05), FOIL],
    [drum(0.15, 0.13, 0.28, 0, 1.64, 0.52), STEEL],
    [drum(0.17, 0.17, 0.08, 0, 1.64, 0.68), RUBBER],
    [new THREE.CircleGeometry(0.145, 20).translate(0, 1.64, 0.725), GLASS],
    [box(0.5, 0.02, 0.24).rotateX(-0.25).translate(0, 1.93, 0.82), RUBBER],
    [drum(0.05, 0.05, 0.36, 0.25, 1.75, -0.28, 10), RUBBER],
    [new THREE.CylinderGeometry(0.16, 0.2, 0.16, 14).translate(0, 1.3, 0), STEEL],
    [rod(V(0.1, 1.32, -0.1), V(0.32, 1.12, -0.72), 0.022), STEEL],
    [ball(0.03, 0.03, 0.03, 0.18, 1.8, 0.4, 7), GLOW],
  ];
  for (const z of [0.2, -0.26]) {
    out.push([new THREE.CylinderGeometry(0.27, 0.27, 0.2, 24).rotateZ(Math.PI / 2).translate(0, 2.08, z), PAINT]);
    out.push([new THREE.CylinderGeometry(0.29, 0.29, 0.05, 24).rotateZ(Math.PI / 2).translate(0, 2.08, z), STEEL]);
    out.push([new THREE.CylinderGeometry(0.06, 0.06, 0.26, 10).rotateZ(Math.PI / 2).translate(0, 2.08, z), RUBBER]);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5,
      x = Math.sin(a),
      z = Math.cos(a);
    out.push(
      [rod(V(x * 0.12, 1.28, z * 0.12), V(x * 0.42, 0.62, z * 0.42), 0.04), PAINT],
      [rod(V(x * 0.4, 0.68, z * 0.4), V(x * 0.7, 0, z * 0.7), 0.026), STEEL],
      [new THREE.CylinderGeometry(0.11, 0.13, 0.05, 12).translate(x * 0.7, 0.02, z * 0.7), RUBBER],
      [rod(V(x * 0.4, 0.66, z * 0.4), V(0, 0.52, 0), 0.016), STEEL],
    );
  }
  return build(...out);
}

/** A small lamp that shows the way between the rows. */
export const aisleLamp = () =>
  build(
    [rod(V(0, -0.2, 0), V(0, 0.42, 0), 0.03), STEEL],
    [new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10).translate(0, 0.45, 0), GLOW],
    [new THREE.CylinderGeometry(0.17, 0.1, 0.05, 12).translate(0, 0.53, 0), PAINT],
  );
