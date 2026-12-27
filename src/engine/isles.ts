// The islands of Shigoto. Some hang in the air over the lake and some stand in the bay. Each one is shaped after the piece
// of work it stands for: three that move as one, twelve columns, a stack of separate pieces, an arch that ships pass under.
import * as THREE from 'three';
import { dice, type Dice } from './carve';
import type { Ground } from './ground';
import { smooth, type XZ } from './realm';

const TAU = Math.PI * 2;
/** Smooth noise from 0 to 1. */
function noise(x: number, y: number, z: number) {
  const hash = (a: number, b: number, c: number) => {
      const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
      return s - Math.floor(s);
    },
    i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    f = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t)),
    mix = (a: number, b: number, t: number) => a + (b - a) * t,
    row = (b: number, c: number) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), f[0]);
  return mix(mix(row(0, 0), row(1, 0), f[1]), mix(row(0, 1), row(1, 1), f[1]), f[2]);
}

/** One piece of land with sides of rock. */
export interface Isle extends XZ {
  /** Height of its grass, how far it reaches, and how deep the rock goes. */
  y: number;
  r: number;
  deep: number;
  seed: number;
  /** Longer than it is wide, this many times, in the direction turn. */
  long?: number;
  turn?: number;
  /** Stands on the ground, and doesn't come to a point. */
  stands?: boolean;
}
/** How far the edge of an island is from its middle, in direction a. */
export function edge(i: Isle, a: number) {
  const b = a - (i.turn ?? 0),
    long = i.long ?? 1,
    oval = 1 / Math.hypot(Math.sin(b), Math.cos(b) / long),
    c = Math.sin(a) * 1.7 + i.seed * 9.1,
    d = Math.cos(a) * 1.7 + i.seed * 3.7;
  return i.r * oval * (0.72 + 0.46 * noise(c, d, 1) + 0.16 * noise(c * 3, d * 3, 5));
}
/** The height of the grass at a point on an island. */
export function top(i: Isle, x: number, z: number) {
  const dx = x - i.x,
    dz = z - i.z,
    k = Math.min(1, Math.hypot(dx, dz) / edge(i, Math.atan2(dx, dz)));
  return i.y + dome(i, dx, dz, k);
}
const dome = (i: Isle, dx: number, dz: number, k: number) =>
  i.r * 0.11 * (1 - k * k) + (noise(dx * 0.16 + i.seed * 7, dz * 0.16, 2) - 0.5) * i.r * 0.13 * (1 - k ** 4);

/** Gathers rock into one shape. aK: how open a point is to the sky, and how far down the side it is, from 0 at the grass. */
export class Quarry {
  private p: number[] = [];
  private k: number[] = [];
  private i: number[] = [];
  private get count() {
    return this.p.length / 3;
  }
  constructor(private high: boolean) {}
  private put(x: number, y: number, z: number, open: number, down: number) {
    this.p.push(x, y, z);
    this.k.push(open, down);
  }
  /** Rows of points round a middle, joined up into a skin. */
  private skin(rows: number, round: number, at: (j: number, a: number) => [number, number, number, number, number]) {
    const from = this.count;
    for (let j = 0; j < rows; j++) for (let n = 0; n < round; n++) this.put(...at(j, (n / round) * TAU));
    for (let j = 0; j + 1 < rows; j++)
      for (let n = 0; n < round; n++) {
        const a = from + j * round + n,
          b = from + j * round + ((n + 1) % round);
        this.i.push(a, a + round, b, b, a + round, b + round);
      }
  }
  isle(i: Isle) {
    const round = Math.round((this.high ? 1 : 0.6) * Math.min(76, 26 + i.r * 3)),
      caps = this.high ? 7 : 5,
      sides = this.high ? 17 : 10;
    this.skin(caps + sides, round, (j, a) => {
      const sin = Math.sin(a),
        cos = Math.cos(a),
        e = edge(i, a);
      if (j < caps) {
        const k = j / (caps - 1),
          d = e * k;
        return [i.x + sin * d, i.y + dome(i, sin * d, cos * d, k), i.z + cos * d, 1, 0];
      }
      // The turf hangs over a little, then rock goes in under it, in ledges.
      const s = (j - caps + 1) / sides,
        n1 = noise(sin * 2.4 + i.seed * 5, cos * 2.4, s * 3.2 + i.seed),
        n2 = noise(sin * 6 + i.seed * 8, cos * 6, s * 8),
        ledge = noise(3.3, i.seed * 4, s * 9) - 0.5,
        shape = i.stands
          ? 0.86 - 0.16 * Math.sin(Math.min(1, s * 1.5) * Math.PI) + 0.34 * s ** 3
          : Math.max(0.015, (1 - s ** 1.25) ** 0.8 * (1 - 0.1 * smooth(s, 0, 0.1))),
        d = e * shape * (1 + (n1 - 0.5) * (i.stands ? 0.34 : 0.62) + (n2 - 0.5) * 0.24 + ledge * 0.2),
        fringe = i.stands ? 1 : 0.55 + 0.95 * noise(sin * 1.9 + i.seed * 2, cos * 1.9, 7); // it ends in points of different lengths
      return [
        i.x + sin * d,
        i.y - i.r * 0.03 - i.deep * s * (i.stands ? 1 : fringe),
        i.z + cos * d,
        i.stands ? 0.55 + 0.45 * n1 : 0.42 + 0.5 * (1 - s) * (0.5 + n1 * 0.5) + 0.2 * n2,
        s,
      ];
    });
  }
  /** An arch of rock over the water, from one point to another. */
  arch(from: XZ, to: XZ, high: number, thick: number, seed: number) {
    const rows = this.high ? 34 : 20,
      round = this.high ? 22 : 14,
      dx = to.x - from.x,
      dz = to.z - from.z,
      long = Math.hypot(dx, dz),
      ux = dx / long,
      uz = dz / long;
    this.skin(rows, round, (j, a) => {
      const t = j / (rows - 1),
        b = t * Math.PI,
        along = (0.5 - Math.cos(b) * 0.5) * long,
        // The way out from the middle of the bow, and across it.
        out = [-Math.cos(b), Math.sin(b) ** 0.8],
        n1 = noise(Math.sin(a) * 1.5 + seed, Math.cos(a) * 1.5 + t * 7, 3),
        n2 = noise(Math.sin(a) * 4 + seed, Math.cos(a) * 4 + t * 19, 9),
        r = thick * (0.62 + 0.75 * Math.abs(Math.cos(b)) ** 2.2) * (0.72 + 0.4 * n1 + 0.26 * n2),
        c = Math.cos(a) * r,
        s = Math.sin(a) * r * 1.15,
        up = Math.sin(b) ** 0.62 * high - 5;
      return [
        from.x + ux * (along + out[0] * c * 0.8) - uz * s,
        up + out[1] * c,
        from.z + uz * (along + out[0] * c * 0.8) + ux * s,
        0.5 + 0.5 * Math.max(0, Math.cos(a)),
        1 - Math.max(0, Math.cos(a)) * out[1],
      ];
    });
  }
  /** A six-sided column of basalt with grass on it. */
  column(x: number, z: number, r: number, y: number, deep: number, turn: number, seed: number) {
    const from = this.count,
      ends = [0, 0.12, 0.5, 1];
    const at = (n: number, k: number) => [
      x + Math.sin(turn + (n / 6) * TAU) * r * k,
      z + Math.cos(turn + (n / 6) * TAU) * r * k,
    ];
    // Corners are not shared, so that every edge stays sharp.
    this.put(x, y + r * 0.16, z, 1, 0);
    for (let n = 0; n < 6; n++) {
      const [a, b] = at(n, 1);
      this.put(a, y, b, 1, 0);
    }
    for (let n = 0; n < 6; n++) this.i.push(from, from + 1 + n, from + 1 + ((n + 1) % 6));
    for (let n = 0; n < 6; n++) {
      const start = this.count;
      for (const s of ends)
        for (const m of [n, n + 1]) {
          const [a, b] = at(m, s === 1 ? 0.55 + 0.2 * noise(seed, n, 2) : 1);
          this.put(a, y - deep * s, b, 1 - 0.55 * s, 0.08 + s * 0.92);
        }
      for (let j = 0; j + 1 < ends.length; j++) {
        const a = start + j * 2;
        this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  raise(ground: Ground, LAND: string) {
    const g = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
      .setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 2))
      .setIndex(this.i);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(
      g,
      ground.material({ vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT }, { side: THREE.DoubleSide }),
    );
    mesh.frustumCulled = false;
    ground.scene.add(mesh);
    ground.shadows?.cast(mesh);
  }
}
const VERTEX = /* glsl */ `
attribute vec2 aK; varying vec3 vN, vW; varying vec2 vK;
void main(){ vN = normal; vW = position; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const FRAGMENT = /* glsl */ `
varying vec3 vN, vW; varying vec2 vK;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), m = n, k = pow(abs(n), vec3(4.)); k /= k.x + k.y + k.z; float near = exp(-dist * .018), open = clamp(vK.x, 0., 1.);
  vec2 lay = vec2((vW.x + vW.z) * .021, vW.y * .15 + (texture2D(uDetail, vW.xz * .012).r - .5) * .9); vec4 beds = texture2D(uDetail, lay), big = texture2D(uDetail, vW.zy * .06) * k.x + texture2D(uDetail, vW.xy * .06) * k.z + texture2D(uDetail, vW.xz * .06) * k.y, fine = texture2D(uDetail, vW.zy * .42) * k.x + texture2D(uDetail, vW.xy * .42) * k.z + texture2D(uDetail, vW.xz * .42) * k.y;
  // Rock in layers, darker where it stays wet.
  vec3 rock = mix(vec3(.175, .152, .138), vec3(.500, .415, .320), clamp(beds.r * .7 + big.r * .4 - .05, 0., 1.)); rock *= .70 + .60 * mix(.5, fine.g, near); rock *= 1. - .40 * smoothstep(.56, .72, beds.g) ; rock *= mix(1., .45, smoothstep(2.4, .0, vW.y - SEA));
  vec3 slope = vec3(0., big.a - .5, big.b - .5) * k.x + vec3(big.b - .5, big.a - .5, 0.) * k.z + vec3(big.b - .5, 0., big.a - .5) * k.y, grit = vec3(0., fine.a - .5, fine.b - .5) * k.x + vec3(fine.b - .5, fine.a - .5, 0.) * k.z + vec3(fine.b - .5, 0., fine.a - .5) * k.y; n = normalize(n + slope * 1.6 + grit * 1.5 * near + vec3(0., (beds.a - .5) * 1.4, 0.) * (1. - k.y));
  // Grass on top. It spills over the edge, and moss follows every ledge.
  float hang = texture2D(uDetail, vec2((vW.x - vW.z) * .16, vW.y * .02)).r, green = max(smoothstep(.50, .74, m.y + (fine.r - .5) * .3), smoothstep(.16, .02, vK.y + (hang - .5) * .34)); green = max(green, smoothstep(.25, .62, n.y + (big.r - .5) * .7) * .85 * step(.2, open)); green = max(green, smoothstep(.62, .80, hang) * smoothstep(.75, .1, vK.y) * .8) * step(SEA + 1.2, vW.y);
  vec4 mid = texture2D(uDetail, vW.xz * .083); vec3 grass = mix(vec3(.190, .235, .050), vec3(.080, .175, .034), mid.r) * (.66 + .42 * mid.g + .5 * (fine.g - .5) * near); vec3 a = mix(rock, mix(vec3(.065, .110, .026), grass, smoothstep(.35, .8, m.y)), green); n = normalize(mix(n, normalize(m + vec3(fine.b - .5, 0., fine.a - .5) * near), green * .7));
  float sun = sunlit(vW, m, dist), face = dot(n, uSunDir); vec3 c = a * (SUNC * max(face, 0.) * sun * mix(.7, 1., open) + ambient(n) * (.22 + .78 * open)); c += a * SUNC * vec3(1., .9, .6) * .10 * max(-m.y, 0.) * open; // the lake throws light up from below
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

/** Points scattered over an island, none of them near its edge. */
export function strew(i: Isle, many: number, R: Dice, within = 0.8): XZ[] {
  return Array.from({ length: many }, () => {
    const a = R() * TAU,
      d = Math.sqrt(R()) * edge(i, a) * within;
    return { x: i.x + Math.sin(a) * d, z: i.z + Math.cos(a) * d };
  });
}
export { dice };
