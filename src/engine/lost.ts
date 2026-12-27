// The lost places: a wreck in the asteroid belt, a dead relay station and a comet with a way in. They are on real orbits, and
// each is only drawn while it is near enough to be seen. The shapes that stop the ship are the same ones that are drawn.
import * as THREE from 'three';
import type { Body, Orbit, Shaded, Triple, Uniforms } from '../types';
import { LOST, type LostPlace } from '../content/lost';
import type { Gravity } from './physics';
import { Hull, metal, type Paint, type Ring } from './metal';
import { mesh as net, outward, type Distance } from './nets';
import { NOISE } from './shaders';

const { smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const KEY = 'ayush-solar-lost';
const ORBITS: Record<string, Orbit> = {
  kapal: { key: 'kapal', radius: 4.8, orbit: 51, ecc: 0.02, inc: 1.5, peri: 40, phase: 292, gm: 0 },
  virta: { key: 'virta', radius: 3.4, orbit: 104, ecc: 0.03, inc: 7, peri: 200, phase: 236, gm: 0 },
  hima: { key: 'hima', radius: 3.6, orbit: 138, ecc: 0.1, inc: 14, peri: 20, phase: 322, gm: 0 },
};

/** Something adrift, with everything the ship and the camera need to know about it. */
export type Site = Body & {
  place: LostPlace;
  pos: THREE.Vector3;
  group: THREE.Group;
  /** How far a point is from its walls, in its own space. */
  wall: Distance;
  found: boolean;
  /** 0 while it lies dark, 1 once someone has been. */
  wake: number;
  lights: THREE.IUniform<number>[];
  /** Where a visitor should stop, for a place with a way in. */
  door?: THREE.Vector3;
};

// ---------------------------------------------------------------- the wreck
const WHITE: Paint = [0.62, 0.58, 0.51, 0],
  RED: Paint = [0.5, 0.1, 0.06, 0],
  DARK: Paint = [0.13, 0.13, 0.15, 0],
  ROOMS: Paint = [0.55, 0.52, 0.46, 0.5],
  STEEL: Paint = [0.3, 0.31, 0.33, 0];
const lamp = (r: number, g: number, b: number, much: number): Paint => [r, g, b, much];

interface Part {
  at: THREE.Matrix4;
  back: THREE.Matrix4;
  rings: Ring[];
}
const SIDES = 18;
const part = (rings: Ring[], at: Triple, turn: Triple): Part => {
  const m = new THREE.Matrix4().compose(
    V(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
    V(1, 1, 1),
  );
  return { at: m, back: m.clone().invert(), rings };
};
const PARTS = [
  part(
    [
      [-3, 0.05, 0.12, 0.25],
      [-2.4, 0.5, 0.55, 0.12],
      [-1.5, 0.95, 0.9],
      [-0.6, 1.15, 1.02],
      [0.3, 1.2, 1.06],
      [0.8, 1.2, 1.06],
    ],
    [0.35, 0.3, -2.7],
    [0.1, -0.16, 0.12],
  ),
  part(
    [
      [-1.3, 1.2, 1.06],
      [-0.6, 1.2, 1.06],
      [0.2, 1.2, 1.06],
      [0.9, 1.2, 1.06],
      [1.4, 1.2, 1.06],
    ],
    [-0.25, -0.2, 0.4],
    [-0.06, 0.1, -0.1],
  ),
  part(
    [
      [-0.9, 1.2, 1.06],
      [-0.2, 1.18, 1.04],
      [0.7, 1.05, 0.94, 0.03],
      [1.6, 0.8, 0.75, 0.08],
      [2, 0.7, 0.66, 0.1],
    ],
    [0.5, 0.25, 3.7],
    [0.12, 0.22, 0.3],
  ),
];
function wreckShape() {
  const h = new Hull();
  PARTS.forEach(({ at, rings }, n) => {
    h.at = at;
    const first = rings[0],
      last = rings[rings.length - 1],
      torn = 0.15,
      inner = rings.map(([z, w, y, up = 0]): Ring => [z, Math.max(w - 0.09, 0.01), Math.max(y - 0.09, 0.01), up]),
      gone = (j: number, i: number) => (j * 5 + i * 3 + n * 7) % 17 === 0; // plates that came off
    h.tube(
      rings,
      SIDES,
      (j, i) => {
        const a = ((i + 0.5) / SIDES) * Math.PI * 2,
          y = Math.sin(a);
        if (gone(j, i)) return null;
        return y < -0.45 ? DARK : y < -0.1 ? RED : y < 0.55 ? ROOMS : WHITE;
      },
      torn,
    );
    h.tube(inner, SIDES, (j, i) => (gone(j, i) ? null : STEEL), torn);
    // Ribs and decks, which show where it broke.
    for (let z = first[0] + 0.35; z < last[0] - 0.1; z += 0.42) {
      const k = rings.findLastIndex((r) => r[0] <= z),
        [a, b] = [rings[k], rings[k + 1]],
        t = (z - a[0]) / (b[0] - a[0]),
        w = a[1] + (b[1] - a[1]) * t - 0.1,
        y = a[2] + (b[2] - a[2]) * t - 0.1;
      if (w > 0.4)
        h.tube(
          [
            [z, w, y],
            [z + 0.05, w, y],
            [z + 0.05, w - 0.1, y - 0.1],
            [z, w - 0.1, y - 0.1],
            [z, w, y],
          ],
          SIDES,
          DARK,
        );
    }
    const long = last[0] - first[0] - (n ? 0.3 : 1.7),
      mid = n ? (last[0] + first[0]) / 2 : last[0] - long / 2 - 0.1;
    h.box([0, -0.62, mid], [1.35, 0.04, long], STEEL);
    for (const s of [-1, 1]) h.box([s * 0.78, 0.12, mid], [0.4, 0.035, long], STEEL);
    h.box([0, 0.86, mid], [0.12, 0.05, long], lamp(1, 0.72, 0.4, 2.6));
  });
  // What stood on top: the bridge, the cabins and the funnels.
  h.at = PARTS[0].at;
  h.box([0, 1.12, -0.35], [1.25, 0.34, 1.5], ROOMS, 0.8).box([0, 1.4, -0.3], [1, 0.26, 1.05], ROOMS, 0.75);
  h.box([0, 1.62, -0.45], [1.3, 0.16, 0.34], DARK).box([0, 1.64, -0.63], [1.1, 0.07, 0.02], lamp(1, 0.78, 0.5, 3));
  h.at = PARTS[1].at;
  h.box([0, 1.12, 0.05], [1.35, 0.34, 2.1], ROOMS).box([0.05, 1.38, 0.1], [0.95, 0.2, 1.6], ROOMS);
  for (const z of [-0.4, 0.6]) {
    h.tube(
      [
        [z - 0.23, 0.001, 0.001, 1.8],
        [z - 0.2, 0.2, 0.42, 1.8],
        [z + 0.2, 0.2, 0.42, 1.8],
        [z + 0.23, 0.001, 0.001, 1.8],
      ],
      12,
      (_, i) => (i > 1 && i < 4 ? DARK : RED),
    );
  }
  h.at = PARTS[2].at;
  h.box([0, 1.02, -0.15], [1, 0.26, 1.1], ROOMS, 1);
  for (const s of [-1, 1])
    h.tube(
      [
        [1.7, 0.2, 0.2, -0.1],
        [2.2, 0.3, 0.3, -0.1],
        [2.5, 0.26, 0.26, -0.1],
      ].map(([z, a, b, u]): Ring => [z, a, b, u]),
      12,
      DARK,
    ).box([s * 0.55, 0.35, 2.02], [0.34, 0.34, 0.5], STEEL, 0.7);
  // Plates that drift beside it.
  for (let i = 0; i < 46; i++) {
    const r = (k: number) => {
        const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
        return x - Math.floor(x);
      },
      z = r(1) * 11 - 5.2,
      a = r(2) * Math.PI * 2,
      far = 1.7 + r(3) * 2.4;
    h.at = new THREE.Matrix4().compose(
      V(Math.cos(a) * far, Math.sin(a) * far * 0.8, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r(4) * 6, r(5) * 6, r(6) * 6)),
      V(1, 1, 1),
    );
    h.box([0, 0, 0], [0.08 + r(7) * 0.32, 0.02, 0.08 + r(8) * 0.36], [WHITE, RED, STEEL, DARK][Math.floor(r(9) * 4)]);
  }
  return h.build();
}
/** Three small ships of the new fleet, keeping each other in sight. */
const FLEET: Triple[] = [
  [3.1, 1.5, -1.9],
  [3.9, 0.7, 0.1],
  [3.3, 1.9, 1.8],
];
function fleetShape() {
  const h = new Hull(),
    white: Paint = [0.86, 0.84, 0.8, 0],
    tone = [lamp(1, 0.6, 0.34, 4), lamp(0.45, 0.85, 1, 4), lamp(0.7, 1, 0.6, 4)];
  FLEET.forEach((at, n) => {
    h.at = new THREE.Matrix4().compose(
      V(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.5 + n * 0.14, 0)),
      V(1, 1, 1),
    );
    h.tube(
      [
        [-0.62, 0.01, 0.01],
        [-0.35, 0.13, 0.09],
        [0.25, 0.19, 0.12],
        [0.55, 0.13, 0.09],
      ],
      10,
      (j, i) => (j === 1 && (i === 0 || i === 4) ? tone[n] : white),
    );
    h.cap([0.55, 0.13, 0.09], 10, tone[n]).box([0, 0.11, -0.12], [0.13, 0.05, 0.26], [0.04, 0.06, 0.09, 0], 0.5);
    for (const s of [-1, 1])
      h.quad([s * 0.17, 0, 0.05], [s * 0.46, 0.03, 0.42], [s * 0.46, 0.03, 0.54], [s * 0.16, 0, 0.46], white);
    // The line that joins it to the next.
    h.at = new THREE.Matrix4();
    const [a, b] = [V(...at), V(...FLEET[(n + 1) % 3])],
      side = V(0, 0.012, 0);
    h.quad(
      a.clone().add(side).toArray(),
      b.clone().add(side).toArray(),
      b.clone().sub(side).toArray(),
      a.clone().sub(side).toArray(),
      lamp(1, 0.8, 0.55, 1.1),
    );
  });
  return h.build();
}
const wreckWall: Distance = (() => {
  const p = V();
  return (x, y, z) => {
    let near = Infinity;
    for (const { back, rings } of PARTS) {
      p.set(x, y, z).applyMatrix4(back);
      const [a, b] = [rings[0], rings[rings.length - 1]],
        k = Math.max(
          0,
          Math.min(
            rings.length - 2,
            rings.findLastIndex((r) => r[0] <= p.z),
          ),
        ),
        [q, r] = [rings[k], rings[k + 1]],
        t = Math.max(0, Math.min(1, (p.z - q[0]) / (r[0] - q[0]))),
        wide = q[1] + (r[1] - q[1]) * t,
        tube = Math.abs(Math.hypot(p.x, p.y * (q[1] / Math.max(q[2], 0.01))) - wide + 0.05) - 0.09;
      near = Math.min(near, Math.max(tube, a[0] - p.z, p.z - b[0]));
    }
    return near;
  };
})();

// ---------------------------------------------------------------- the station
const RING = 2.75,
  MODULES = 16,
  MISSING = 3;
function stationShape() {
  const h = new Hull(),
    pale: Paint = [0.58, 0.6, 0.6, 0],
    rooms: Paint = [0.5, 0.52, 0.52, 0.5],
    stripe: Paint = [0.14, 0.36, 0.42, 0],
    foil: Paint = [0.62, 0.42, 0.16, 0];
  const turned = (a: number, at: Triple = [0, 0, 0]) =>
    new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(...at));
  // The ring: one module for each piece. One is missing, and floats a little way off.
  for (let i = 0; i < MODULES; i++) {
    const a = (i / MODULES) * Math.PI * 2,
      lost = i === MISSING;
    h.at = turned(a, lost ? [0.35, 0.7, RING + 0.9] : [0, 0, RING]);
    if (lost) h.at.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5, 0.3, 0.7)));
    h.box([0, 0, 0], [0.88, 0.5, 0.46], rooms).box([0, 0.27, 0], [0.8, 0.06, 0.4], i % 4 ? pale : stripe);
    h.box([0, -0.27, 0], [0.8, 0.06, 0.4], DARK);
    for (const s of [-1, 1]) h.box([s * 0.46, 0, 0], [0.06, 0.58, 0.54], pale);
    if (i % 3 === 0) h.box([0, 0.33, 0], [0.06, 0.05, 0.06], lamp(1, 0.4, 0.3, 3));
  }
  for (let i = 0; i < 4; i++) {
    h.at = turned((i / 4) * Math.PI * 2 + 0.4);
    h.box([0, 0, RING / 2], [0.13, 0.13, RING - 0.4], STEEL).box([0, 0.1, RING / 2], [0.04, 0.05, RING - 0.6], foil);
  }
  // The middle, standing up.
  const up = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  h.at = up;
  h.tube(
    [
      [-1.25, 0.2, 0.2],
      [-1.1, 0.42, 0.42],
      [-0.4, 0.46, 0.46],
      [0.4, 0.46, 0.46],
      [0.9, 0.34, 0.34],
      [1.5, 0.3, 0.3],
      [1.6, 0.12, 0.12],
    ],
    14,
    (j, i) => (j === 2 ? DARK : j === 0 ? stripe : (i + j) % 5 ? pale : foil),
  );
  h.at = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) {
    h.at = turned((i / 8) * Math.PI * 2);
    h.box([0, 0.02, 0.47], [0.2, 0.2, 0.02], lamp(1, 0.72, 0.42, 2.4));
  }
  // Wings that caught the Sun. One is bent.
  for (const s of [-1, 1]) {
    h.at = new THREE.Matrix4().compose(
      V(0, -1.75, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(s > 0 ? 0.55 : 0.1, 0.3, s > 0 ? -0.28 : 0.04)),
      V(1, 1, 1),
    );
    h.box([s * 0.5, 0, 0], [0.9, 0.05, 0.05], STEEL);
    for (let i = 0; i < 4; i++) {
      if (s > 0 && i === 2) continue;
      h.box([s * (1.15 + i * 0.52), 0, 0], [0.47, 0.02, 1.15], [0.05, 0.07, 0.16, 0]);
      h.box([s * (1.15 + i * 0.52), 0.013, 0], [0.02, 0.012, 1.15], foil);
    }
  }
  h.at = new THREE.Matrix4();
  h.box([0, -1.45, 0], [0.12, 0.7, 0.12], STEEL);
  // The dish, a shallow bowl, still pointing somewhere.
  h.at = DISH;
  const bowl = (k: number): Ring => [0.62 - k * k * 0.62, k * 1.45, k * 1.45];
  h.tube([0.04, 0.3, 0.55, 0.8, 1].map(bowl), 28, (j, i) =>
    (i * 3 + j * 5) % 41 === 0 ? null : j === 3 ? stripe : pale,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3,
      x = Math.cos(a) * 1.05,
      y = Math.sin(a) * 1.05,
      w = 0.02;
    h.quad([x - w, y, 0.3], [x + w, y, 0.3], [w, w, -0.8], [-w, w, -0.8], STEEL);
  }
  h.box([0, 0, -0.84], [0.16, 0.16, 0.16], DARK).box([0, 0, -0.74], [0.09, 0.09, 0.04], lamp(0.5, 0.95, 1, 5));
  return h.build();
}
const DISH = new THREE.Matrix4().compose(
  V(0, 2.15, 0.1),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(0.62, 0.5, 0)),
  V(1, 1, 1),
);
const stationWall: Distance = (() => {
  const back = DISH.clone().invert(),
    p = V();
  return (x, y, z) => {
    const flat = Math.hypot(x, z),
      ring = Math.max(Math.abs(flat - RING) - 0.27, Math.abs(y) - 0.32),
      middle = Math.max(flat - 0.45, Math.abs(y) - 1.6);
    p.set(x, y, z).applyMatrix4(back);
    const out = Math.hypot(p.x, p.y) / 1.45,
      dish = Math.max(Math.abs(p.z - (0.62 - out * out * 0.62)) - 0.08, Math.hypot(p.x, p.y) - 1.45);
    return Math.min(ring, middle, dish);
  };
})();

// ---------------------------------------------------------------- the comet
/** The way in, from the middle outward, and a smaller way out. */
export const MOUTH = V(0.34, 0.12, 0.93).normalize();
const EXIT = V(-0.72, 0.42, -0.55).normalize();
const CAVE = 2.05;
const bumps = (x: number, y: number, z: number, k: number) =>
  Math.sin(x * k + 1.3 + Math.sin(y * k * 0.7) * 1.4) * Math.sin(y * k * 1.1 + 4.1 + Math.sin(z * k * 0.8)) +
  Math.sin(z * k * 0.9 + 2.2 + Math.sin(x * k * 0.6) * 1.2) * 0.7;
/** How far from the line that starts in the middle and runs out along `way`. */
const beside = (x: number, y: number, z: number, way: THREE.Vector3) => {
  const t = Math.max(0, x * way.x + y * way.y + z * way.z);
  return { t, d: Math.hypot(x - way.x * t, y - way.y * t, z - way.z * t) };
};
const ice: Distance = (x, y, z) => {
  const outer =
      Math.hypot(x * 1.04, y * 1.16, z * 0.94) - 3.55 + bumps(x, y, z, 1.25) * 0.22 + bumps(x, y, z, 3.4) * 0.05,
    cave = Math.hypot(x, y * 1.12, z) - CAVE + bumps(x, y, z, 2.3) * 0.13 + bumps(x, y, z, 5.2) * 0.045,
    way = beside(x, y, z, MOUTH),
    out = beside(x, y, z, EXIT),
    hollow = Math.min(
      cave,
      way.d - 0.78 - smoothstep(way.t, 2.4, 4) * 0.4 + bumps(x, y, z, 4) * 0.07,
      out.d - 0.62 - smoothstep(out.t, 2.6, 4) * 0.25 + bumps(x, y, z, 4) * 0.06,
    );
  return Math.max(outer, -hollow);
};
const CORE = 0.32;
const cometWall: Distance = (x, y, z) => Math.min(ice(x, y, z), Math.hypot(x, y, z) - CORE);
const ICE_VERTEX = /* glsl */ `varying vec3 vN, vO, vP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vO = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** The warm middle: embers under a thin crust. */
const EMBER = {
  vertexShader: ICE_VERTEX,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vN, vO, vP; uniform float uTime, uWake;
void main(){
  float f = fbm(vO * 9. + vec3(0., uTime * .12, 0.)), hot = smoothstep(.36, .62, f), facing = clamp(dot(normalize(vN), normalize(cameraPosition - vP)), 0., 1.);
  vec3 c = mix(vec3(.55, .13, .03), vec3(1.9, 1.05, .48), hot) * (.45 + .75 * facing) * (.35 + .85 * uWake) * (.94 + .06 * sin(uTime * 1.3));
  gl_FragColor = vec4(c, 1.);
}`,
};
const ICE = {
  vertexShader: ICE_VERTEX,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vN, vO, vP; uniform vec3 uLight; uniform float uPower, uTime, uWake;
void main(){
  float r = length(vO), inside = smoothstep(3.0, 2.45, r); vec3 v = normalize(cameraPosition - vP), l = normalize(-vP);
  vec4 big = dnoise(vO * 2.6 + 3.), fine = dnoise(vO * 9.); vec3 n = normalize(vN - (big.yzw * .16 + fine.yzw * .11) * .8);
  float dust = smoothstep(.40, .66, fbm(vO * 1.35 + 9.)) * (1. - inside * .75), crack = smoothstep(.035, .0, abs(vnoise(vO * 2.2 + fine.x * .25) - .5)) * (.35 + .65 * inside);
  vec3 ice = mix(vec3(.40, .58, .70), vec3(.72, .84, .90), big.x), body = mix(ice, vec3(.13, .115, .105), dust);
  float day = max(dot(n, l), 0.) * (1. - inside), facing = clamp(dot(n, v), 0., 1.), rim = square(1. - facing) * (1. - facing);
  // The warm middle lights the walls, and shows through where the ice is thin.
  vec3 to = -vO / max(r, 1e-3); float warm = (.35 + .65 * max(dot(n, to), 0.)) * inside / (.35 + r * r * .42), beat = .9 + .1 * sin(uTime * 1.3), power = .30 + .70 * uWake;
  float deep = exp(-abs(r - 2.75) * 1.7) * (1. - dust) * .10;
  vec3 c = body * (day * uLight * .62 * uPower + vec3(.035, .055, .085));
  c += mix(body, vec3(.42), .4) * vec3(1., .44, .15) * warm * .74 * beat * power + ice * vec3(.03, .19, .38) * inside * (.08 + .34 * big.x) * power + vec3(.30, .62, .85) * (deep + crack * .13 * (.3 + inside)) * power;
  float shine = pow(max(dot(n, normalize(to + v)), 0.), 60.) * inside * .5 * power + pow(max(dot(n, normalize(l + v)), 0.), 50.) * (1. - inside) * step(.001, day) * (1. - dust);
  c += shine * vec3(1., .86, .7) + rim * vec3(.22, .42, .60) * (.25 + .5 * inside);
  gl_FragColor = vec4(clamp(c, 0., 60.), 1.);
}`,
};
/** Sheets of light in the ice. Most are finished. The few that are warm are still being written. */
const PAGES = {
  vertexShader: /* glsl */ `
attribute vec2 aSeed; varying vec2 vQ; varying vec2 vS; varying float vFar;
void main(){ vQ = uv; vS = aSeed; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vFar = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec2 vQ; varying vec2 vS; varying float vFar; uniform float uTime, uWake;
float bar(vec2 q, vec2 a, vec2 b){ vec2 s = smoothstep(a - .008, a + .008, q) * smoothstep(b + .008, b - .008, q); return s.x * s.y; }
void main(){
  float live = step(.86, vS.y), t = fract(uTime * (.05 + .05 * vS.x) + vS.x), done = mix(1.2, t * 1.7, live), ink = bar(vQ, vec2(.10, .82), vec2(.55, .90)) * step(.10, done);
  ink += bar(vQ, vec2(.10, .56), vec2(.38, .75)) * .6 * step(.25, done);
  for (int i = 0; i < 7; i++) { float y = .47 - float(i) * .062, w = .55 + .35 * hash13(vec3(vS * 40., float(i))); ink += bar(vQ, vec2(.10, y), vec2(.10 + w * .85, y + .022)) * .75 * step(.35 + float(i) * .09, done); }
  float edge = 1. - bar(vQ, vec2(.025), vec2(.975)), glow = .055 + ink * .60 + edge * .35, on = smoothstep(vS.x * .7, vS.x * .7 + .3, uWake * 1.05);
  vec3 c = mix(vec3(.42, .80, 1.), vec3(1., .66, .34), live) * glow * (.16 + on * 1.3) * (live > .5 ? smoothstep(1., .9, t) * 1.5 : 1.);
  gl_FragColor = vec4(c * smoothstep(16., 6., vFar), 1.);
}`,
};

export class Lost {
  /** Everything here, to be added to the scene. */
  group = new THREE.Group();
  sites: Site[];
  private seen: string[] = [];
  private p = V();
  private n = V();
  private q = new THREE.Quaternion();
  private core: Shaded;
  private beacon: Shaded;
  private time: THREE.IUniform<number>;

  constructor(
    private gravity: Gravity,
    shared: Uniforms,
    glow: (color: Triple, size: number, amount: number) => Shaded,
    lite: boolean,
  ) {
    this.time = shared.uTime;
    try {
      const old: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(old)) this.seen = old.filter((k) => LOST.some((w) => w.key === k));
    } catch {
      /* private windows keep no notes; they are then lost again next time */
    }
    const walls: Record<string, Distance> = { kapal: wreckWall, virta: stationWall, hima: cometWall };
    this.sites = LOST.map((place) => {
      const found = this.seen.includes(place.key),
        s: Site = {
          ...ORBITS[place.key],
          r: [0, 0, 0],
          v: [0, 0, 0],
          a: [0, 0, 0],
          place,
          pos: V(),
          group: new THREE.Group(),
          wall: walls[place.key],
          found,
          wake: found ? 1 : 0,
          lights: [],
        };
      this.group.add(s.group);
      return s;
    });
    const add = (key: string, shape: THREE.BufferGeometry, material: THREE.ShaderMaterial) => {
      const m = new THREE.Mesh(shape, material);
      this.at(key)!.group.add(m);
      if (material.uniforms.uWake) this.at(key)!.lights.push(material.uniforms.uWake);
      return m;
    };
    add('kapal', wreckShape(), metal(shared, 3.2));
    add('kapal', fleetShape(), metal(shared)); // the new fleet is always lit
    this.at('kapal')!.group.rotation.set(0.2, 0.9, 0.16);
    add('virta', stationShape(), metal(shared, 4.5));
    this.at('virta')!.group.rotation.set(0.34, 0, -0.2);
    const lit = {
      uLight: shared.uLight,
      uPower: shared.uPower,
      uTime: shared.uTime,
      uWake: { value: 0 },
    };
    add('hima', net(ice, 4.4, lite ? 40 : 56), new THREE.ShaderMaterial({ ...ICE, uniforms: lit }));
    add('hima', new THREE.IcosahedronGeometry(CORE, 4), new THREE.ShaderMaterial({ ...EMBER, uniforms: lit }));
    const pages = this.hangPages(lite ? 150 : 420);
    pages.material.uniforms.uTime = shared.uTime;
    this.at('hima')!.group.add(pages);
    this.at('hima')!.lights.push(pages.material.uniforms.uWake);
    this.at('hima')!.door = V();
    this.core = glow([1, 0.6, 0.28], 1.7, 1);
    this.beacon = glow([1, 0.32, 0.22], 0.9, 0);
    this.reset();
    this.update(0, 0, V());
  }
  /** Hang the pages just off the walls of the cave, facing in. */
  private hangPages(count: number) {
    const g = new THREE.PlaneGeometry(0.2, 0.27),
      m = new THREE.InstancedMesh(
        g,
        new THREE.ShaderMaterial({
          ...PAGES,
          uniforms: { uTime: { value: 0 }, uWake: { value: 0 } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        }),
        count,
      ),
      seed = new Float32Array(count * 2),
      at = V(),
      look = new THREE.Matrix4(),
      size = V();
    let n = 0;
    for (let i = 0; n < count && i < count * 3; i++) {
      // Spread evenly over a ball, on a spiral.
      const y = 1 - ((i + 0.5) / (count * 1.35)) * 2;
      if (y < -1) break;
      const a = i * 2.39996,
        flat = Math.sqrt(1 - y * y);
      this.n.set(Math.cos(a) * flat, y, Math.sin(a) * flat);
      if (this.n.dot(MOUTH) > 0.86 || this.n.dot(EXIT) > 0.9) continue; // not across a way in
      let far = 1.2;
      while (far < 2.6 && ice(this.n.x * far, this.n.y * far, this.n.z * far) > 0.05) far += 0.02;
      at.copy(this.n).multiplyScalar(far);
      look.lookAt(V(), this.n, UP);
      this.q.setFromRotationMatrix(look);
      const big = 0.75 + ((i * 7) % 10) / 14;
      m.setMatrixAt(n, new THREE.Matrix4().compose(at, this.q, size.set(big, big, big)));
      seed.set([(i * 0.618) % 1, (i * 0.7548) % 1], n * 2);
      n++;
    }
    m.count = n;
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 2));
    m.renderOrder = 4;
    return m;
  }

  at(key: string | null): Site | undefined {
    return this.sites.find((s) => s.key === key);
  }
  get found() {
    return this.sites.filter((s) => s.found).length;
  }
  /** Returns true the first time. */
  find(s: Site) {
    if (s.found) return false;
    s.found = true;
    this.seen.push(s.key);
    this.keep();
    return true;
  }
  /** Lose them all again. */
  forget() {
    this.seen = [];
    for (const s of this.sites) {
      s.found = false;
      s.wake = 0;
    }
    this.keep();
  }
  private keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.seen));
    } catch {
      /* as above */
    }
  }
  /** Put each one back where its orbit starts. */
  reset() {
    for (const s of this.sites) this.gravity.placeOnOrbit(s);
  }
  /** Is a point inside the comet's cave? */
  within(s: Site, at: THREE.Vector3) {
    return s.key === 'hima' && at.distanceTo(s.pos) < CAVE + 0.5;
  }

  /** The rocks of the belt drift past the wreck, not through it. */
  private sweep() {
    const [x, y, z] = this.sites[0].r,
      P = this.gravity.beltPos,
      most = 9;
    for (let i = 0; i < P.length; i += 3) {
      const a = P[i] - x,
        c = P[i + 2] - z;
      if (a > most || a < -most || c > most || c < -most) continue;
      const b = P[i + 1] - y,
        d = Math.hypot(a, b, c),
        clear = 5 + (((i / 3) % 41) / 41) * 4; // each at its own distance, so they don't gather in a shell
      if (d > clear || d < 1e-3) continue;
      const k = clear / d;
      P[i] = x + a * k;
      P[i + 1] = y + b * k;
      P[i + 2] = z + c * k;
    }
  }
  /** `step` is the planets' time and `dt` the visitor's. */
  update(step: number, dt: number, eye: THREE.Vector3) {
    const n = Math.ceil(step / 0.05),
      h = step / Math.max(n, 1);
    for (const s of this.sites) {
      for (let i = 0; i < n; i++) {
        this.gravity.kick(s, h / 2);
        this.gravity.drift(s, h);
        s.a = this.gravity.pull(s.r, null);
        this.gravity.kick(s, h / 2);
      }
      const out = Math.hypot(...s.r);
      if (out < 14 || out > 330) this.gravity.placeOnOrbit(s); // thrown off by someone playing with the Sun
      s.pos.set(...s.r);
      s.group.position.copy(s.pos);
      if (s.door) {
        // The way in always faces the Sun, which is where visitors come from.
        s.group.quaternion.setFromUnitVectors(MOUTH, this.n.copy(s.pos).normalize().negate());
        s.door.copy(s.pos).addScaledVector(this.n, 8.5);
      }
      const far = eye.distanceTo(s.pos);
      s.group.visible = far < 260;
      s.wake += ((s.found ? 1 : 0) - s.wake) * (1 - Math.exp(-dt * 0.7));
      for (const u of s.lights) u.value = s.wake;
    }
    if (step > 0) this.sweep();
    const [, virta, hima] = this.sites,
      t = this.time.value;
    this.core.visible = this.group.visible && hima.group.visible;
    this.core.position.copy(hima.pos);
    this.core.material.uniforms.uAmt.value = (0.34 + 0.05 * Math.sin(t * 1.3)) * (0.45 + 0.55 * hima.wake);
    // The one lamp that was left on.
    this.beacon.visible = this.group.visible && virta.group.visible;
    this.beacon.position.set(0, -1.86, 0).applyQuaternion(virta.group.quaternion).add(virta.pos);
    this.beacon.material.uniforms.uAmt.value = 0.15 + 2.6 * Math.exp(-(t % 2.2) * 3.4);
  }
  /**
   * Keep the ship out of the walls. Moves `at` and turns `v` back where they meet, and returns how hard it hit.
   * `drift` is how fast the place itself is moving.
   */
  bump(at: THREE.Vector3, v: THREE.Vector3, drift: number) {
    for (const s of this.sites) {
      if (at.distanceTo(s.pos) > s.radius + 3) continue;
      this.q.copy(s.group.quaternion).invert();
      const p = this.p.copy(at).sub(s.pos).applyQuaternion(this.q),
        gap = s.wall(p.x, p.y, p.z) - 0.2;
      if (gap >= 0) continue;
      const n = outward(s.wall, p.x, p.y, p.z, this.n).applyQuaternion(s.group.quaternion);
      at.addScaledVector(n, -gap);
      const into = v.dot(n) - (s.v[0] * n.x + s.v[1] * n.y + s.v[2] * n.z) * drift;
      if (into < 0) v.addScaledVector(n, -1.35 * into);
      return Math.max(0, -into);
    }
    return 0;
  }
}
const UP = V(0, 1, 0);
