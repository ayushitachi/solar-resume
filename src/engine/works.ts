// What people built on Yachay: the great stair, the observatory, the lamp on the other peak, the rope bridge and the
// knotted cords. Each is made of simple shapes, and the shader gives them their stone, bronze, wood and wool.
import * as THREE from 'three';
import type { Ground } from './ground';
import { C, lathe, rod, V } from './models';

/** What a piece is made of. The shader reads these. */
export enum Of {
  /** Rough stones fitted together. */
  Wall,
  /** Smooth stone, cut square. */
  Block,
  Bronze,
  Light,
  Wood,
  Dark,
  Rope,
  Wool,
}
type Part = [shape: THREE.BufferGeometry, of: Of, tint?: THREE.Color, sway?: number];

const STONE = C('#a39d95'),
  PALE = C('#bab2a6'),
  BRONZE = C('#a8743a'),
  WOOD = C('#6d5239'),
  STRAW = C('#b79a62'),
  RED = C('#a02c26'),
  WHITE = new THREE.Color(1, 1, 1);
/** The dyes of the high valleys: cochineal, indigo, chilca green, walnut and undyed wool. */
const DYES = ['#a02c26', '#a02c26', '#c25a2c', '#2f4a66', '#5d6a34', '#d9b24a', '#d8cbb2', '#5a4030'].map(C);

const VERTEX = /* glsl */ `
attribute vec2 aR; attribute vec3 aC; varying vec3 vN, vW, vC; varying float vOf;
void main(){
  vW = position; vN = normal; vC = aC; vOf = aR.x; float gust = .6 + .4 * sin(uTime * .9 + position.x * .04); vW.xz += WIND * aR.y * gust * (.16 + .07 * sin(uTime * 2.3 + position.x * .9 + position.z * .7));
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const FRAGMENT = /* glsl */ `
varying vec3 vN, vW, vC; varying float vOf;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; vec3 n0 = n, a = vC; int of = int(vOf + .5); float near = exp(-dist * .014), ao = 1., shine = 0., glow = 0.;
  vec3 t = abs(n.y) > .92 ? vec3(1., 0., 0.) : normalize(vec3(n.z, 0., -n.x)), b = cross(n, t); vec2 u = abs(n.y) > .92 ? vW.xz : vec2(dot(vW, t), vW.y); vec2 k0 = vW.xz - PEAK_TOP, k1 = vW.xz - PEAK_OTHER; if (abs(n.y) <= .92){ if (dot(k0, k0) < 260.) u.x = atan(k0.x, k0.y) * 11.; else if (dot(k1, k1) < 80.) u.x = atan(k1.x, k1.y) * 5.5; } // the way round a tower is measured as an angle
  vec4 d1 = texture2D(uDetail, u * .13), d2 = texture2D(uDetail, u * .61);
  if (of == 0) a = walling(u * 1.15, t, n, dist, ao) * vC * .92;
  else if (of == 1){ a *= (.70 + .34 * d1.r) * (.76 + .48 * mix(.5, d2.g, near)) * .82; n = normalize(n + (t * (d2.b - .5) + b * (d2.a - .5)) * .8 * near + (t * (d1.b - .5) + b * (d1.a - .5)) * .35); a = mix(a, vec3(.24, .225, .14), smoothstep(.62, .84, d1.r) * .30); }
  else if (of == 2){ // bronze, gone green where rain collects
    float old = smoothstep(.42, .74, d1.r * .7 + d2.r * .3); a = mix(a * .55, vec3(.075, .150, .120), old * .75) * (.8 + .4 * d2.g); shine = mix(.75, .18, old); n = normalize(n + (t * (d2.b - .5) + b * (d2.a - .5)) * .35 * near); }
  else if (of == 3) glow = 1.;
  else if (of == 4){ vec4 g = texture2D(uDetail, vec2(u.x * 2.2 + u.y * .3, u.y * .16 + u.x * .1)); a *= .45 + .75 * g.r; n = normalize(n + t * (g.b - .5) * .8 * near); }
  else if (of == 5) a *= .6;
  else if (of == 6){ float s = sin((u.x + u.y * 1.3 + dot(vW, vec3(.7, .4, .5))) * 17.), k = smoothstep(90., 20., dist); a *= mix(.75, .62 + .38 * s, k) * (.7 + .5 * d2.g); }
  else { a *= .72 + .5 * mix(.5, d2.g, near); n = normalize(n + (t * (d2.b - .5) + b * (d2.a - .5)) * 1.1 * near); }
  float lit = max(dot(n, uSunDir), 0.) * sunlit(vW + n0 * .3, n0, dist), foot = vW.y - land(vW.xz), graze = pow(max(1. + dot(n, rd), 0.), 4.); if (of < 2) ao *= mix(.55, 1., smoothstep(0., 2.6, foot));
  vec3 c = a * (SUNC * lit + ambient(n) * ao); if (of > 5) c += a * SUNC * .16 * pow(max(dot(rd, uSunDir), 0.), 2.); // wool lets some light through
  if (shine > 0.){ vec3 r = reflect(rd, n); c += vec3(1., .72, .42) * (haze(normalize(vec3(r.x, abs(r.y) + .03, r.z))) * (.35 + .65 * graze) * .55 + SUNC * pow(max(dot(r, uSunDir), 0.), 34.) * lit * 1.4) * shine; }
  if (glow > 0.) c = vC * vec3(1., .60, .27) * (2.0 + .25 * sin(uTime * 2.1 + vW.x));
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

/** Many parts joined into one mesh that stands still, apart from what the wind moves. */
export class Works {
  private p: number[] = [];
  private n: number[] = [];
  private r: number[] = [];
  private c: number[] = [];

  /** move: where they go. Leave it out for parts that are where they should be. */
  add(parts: Part[], move?: THREE.Matrix4) {
    for (const [shape, of, tint = WHITE, sway = 0] of parts) {
      const g = shape.index ? shape.toNonIndexed() : shape;
      if (move) g.applyMatrix4(move);
      const { position, normal } = g.attributes;
      for (let i = 0; i < position.count; i++) {
        this.p.push(position.getX(i), position.getY(i), position.getZ(i));
        this.n.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        this.r.push(of, sway);
        this.c.push(tint.r, tint.g, tint.b);
      }
    }
    return this;
  }
  /** Finish the mesh and put it in the scene. */
  raise(ground: Ground, LAND: string) {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['aR', this.r, 2],
      ['aC', this.c, 3],
    ] as const)
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    const mesh = new THREE.Mesh(
      g,
      ground.material({ vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT }, { side: THREE.DoubleSide }),
    );
    mesh.frustumCulled = false;
    ground.scene.add(mesh);
    ground.shadows?.cast(mesh);
  }
}

/** A block with its edges taken off, which catch the light. */
function block(w: number, h: number, d: number, x = 0, y = 0, z = 0, cut = 0.07) {
  const s = new THREE.Shape(),
    a = w / 2 - cut,
    b = d / 2 - cut;
  s.moveTo(-a, -b).lineTo(a, -b).lineTo(a, b).lineTo(-a, b).closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth: h - cut * 2,
    bevelThickness: cut,
    bevelSize: cut,
    bevelSegments: 1,
    steps: 1,
  })
    .rotateX(-Math.PI / 2)
    .translate(x, y - h / 2 + cut, z) as THREE.BufferGeometry;
}
/** Four corners joined top to bottom: a block that may lean and taper. Corners go round, bottom first. */
function prism(low: THREE.Vector3[], high: THREE.Vector3[]) {
  const p: number[] = [],
    face = (...q: THREE.Vector3[]) => {
      for (let i = 1; i + 1 < q.length; i++) p.push(...q[0].toArray(), ...q[i].toArray(), ...q[i + 1].toArray());
    },
    n = low.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(low[i], low[j], high[j], high[i]);
  }
  face(...high);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
const turn = (angle: number, x = 0, y = 0, z = 0) => new THREE.Matrix4().makeRotationY(angle).setPosition(x, y, z);

/** The great stair: steps, and a wall of stone on either side. at: height at a distance down from the middle. */
export function stair(work: Works, x: number, z: number, flights: number[][], at: (d: number) => number) {
  const WIDE = 3.4;
  for (const [from, to] of flights) {
    const n = Math.round((to - from) / 0.52),
      run = (to - from) / n;
    for (let i = 0; i < n; i++) {
      const d = from + run * (i + 0.5),
        y = at(d) + 0.04;
      work.add([
        [
          block(WIDE * 2 + 0.1, 0.62, run + 0.16, x + 0.03 * Math.sin(i * 7.3), y - 0.31, z + d, 0.05),
          Of.Block,
          i % 5 ? STONE : PALE,
        ],
      ]);
    }
    for (const s of [1, -1]) {
      // Side walls in lengths, each stepping down from the last, as walls on slopes are built.
      const parts = 7,
        len = (to - from + 1.6) / parts;
      for (let i = 0; i < parts; i++) {
        const a = from - 0.8 + len * i,
          b = a + len,
          top = at(Math.max(from, a)) + 0.95,
          low = at(Math.min(to, b)) - 6,
          x0 = x + s * WIDE,
          x1 = x + s * (WIDE + 1.5),
          x2 = x + s * (WIDE + 2.1),
          p = (px: number, y: number, d: number) => V(px, y, z + d);
        work.add([
          [
            s > 0
              ? prism(
                  [p(x0, low, a), p(x0, low, b), p(x2, low, b), p(x2, low, a)],
                  [p(x0, top, a), p(x0, top, b), p(x1, top, b), p(x1, top, a)],
                )
              : prism(
                  [p(x2, low, a), p(x2, low, b), p(x0, low, b), p(x0, low, a)],
                  [p(x1, top, a), p(x1, top, b), p(x0, top, b), p(x0, top, a)],
                ),
            Of.Wall,
            WHITE,
          ],
          [block(1.8, 0.34, len + 0.06, x + s * (WIDE + 0.75), top + 0.12, z + (a + b) / 2), Of.Block, PALE],
        ]);
      }
    }
  }
}

/** A tapering opening with a heavy frame, as Inca masons made them. It faces +z, with its foot at 0. */
function opening(w: number, h: number, deep: number, inner: Of, tint: THREE.Color): Part[] {
  const lean = h * 0.07,
    p = (x: number, y: number, z: number) => V(x, y, z),
    jamb = (s: number, wide: number, z: number): Part => {
      const a = s * (w / 2),
        b = s * (w / 2 + wide),
        low = [p(a, 0, z), p(b, 0, z), p(b, 0, -deep), p(a, 0, -deep)],
        high = [p(a - s * lean, h, z), p(b - s * lean, h, z), p(b - s * lean, h, -deep), p(a - s * lean, h, -deep)];
      return [s > 0 ? prism(low, high) : prism([...low].reverse(), [...high].reverse()), Of.Block, PALE];
    };
  return [
    jamb(1, w * 0.24, 0.42),
    jamb(-1, w * 0.24, 0.42),
    [block(w * 1.56, h * 0.13, deep + 0.6, 0, h * 1.06, 0.42 - (deep + 0.6) / 2 + 0.12), Of.Block, PALE],
    [
      prism(
        [p(-w / 2, 0, -0.3), p(w / 2, 0, -0.3), p(w / 2, 0, -0.5), p(-w / 2, 0, -0.5)],
        [p(-w / 2 + lean, h, -0.3), p(w / 2 - lean, h, -0.3), p(w / 2 - lean, h, -0.5), p(-w / 2 + lean, h, -0.5)],
      ),
      inner,
      tint,
    ],
  ];
}

/** The observatory: a round tower of fitted stone, and a dome of bronze that stands open for its great eyepiece. */
export function observatory(work: Works, x: number, y: number, z: number, high: boolean) {
  const at = turn(0, x, y, z),
    round = high ? 72 : 40,
    parts: Part[] = [
      [
        lathe(
          [
            [15.4, -1],
            [15.3, 0.42],
            [15.15, 0.55],
            [14.1, 0.55],
          ],
          round,
        ),
        Of.Block,
        STONE,
      ],
      [
        lathe(
          [
            [14.1, 0.5],
            [14, 1.02],
            [13.85, 1.15],
            [11, 1.15],
          ],
          round,
        ),
        Of.Block,
        PALE,
      ],
      [
        lathe(
          [
            [11.75, 1],
            [11.35, 4],
            [10.95, 7],
            [10.65, 9.4],
          ],
          round,
        ),
        Of.Wall,
        WHITE,
      ],
      [
        lathe(
          [
            [10.6, 9.3],
            [11.2, 9.45],
            [11.35, 9.6],
            [11.35, 10.25],
            [11.2, 10.4],
            [10.1, 10.45],
            [10.1, 12.1],
            [10.45, 12.2],
            [10.5, 12.65],
            [9.7, 12.8],
          ],
          round,
        ),
        Of.Block,
        PALE,
      ],
    ];
  // The dome is made of plates. Its opening is as wide as the eyepiece.
  const SLIT = 0.21,
    R = 9.75,
    base = 12.7,
    plates = 18;
  const facing = 0.15,
    ball = (r: number, from: number, wide: number, low = 0, tall = Math.PI / 2) =>
      new THREE.SphereGeometry(
        r,
        Math.max(2, Math.round((wide / 6.283) * round)),
        Math.max(3, Math.round(tall * (high ? 14 : 8))),
        from,
        wide,
        low,
        tall,
      ).translate(0, base, 0),
    open = Math.PI / 2 - facing + SLIT; // where the plates begin, going round
  for (let i = 0; i < plates; i++) {
    const wide = (Math.PI * 2 - SLIT * 2) / plates,
      a = Math.PI + open + i * wide - Math.PI;
    parts.push([ball(R + (i % 2) * 0.09, a, wide * 0.985), Of.Bronze, BRONZE]);
  }
  parts.push([
    new THREE.SphereGeometry(R - 0.35, 32, 14, open, Math.PI * 2 - SLIT * 2, 0, Math.PI / 2).translate(0, base, 0),
    Of.Dark,
    C('#2a2320'),
  ]);
  const dir = (up: number) => V(Math.sin(facing) * Math.cos(up), Math.sin(up), Math.cos(facing) * Math.cos(up)),
    side = V(Math.cos(facing), 0, -Math.sin(facing)),
    from = V(0, base + 0.4, 0),
    lens = (d: number) => from.clone().addScaledVector(dir(0.86), d);
  // Rails on both sides of the opening, over the top.
  for (const s of [1, -1])
    for (let i = 0; i < 14; i++) {
      const e = (k: number) =>
        dir((k / 14) * 1.5)
          .multiplyScalar(R + 0.14)
          .addScaledVector(side, s * Math.sin(SLIT) * R * Math.cos((k / 14) * 1.5) + s * 0.12)
          .add(V(0, base, 0));
      parts.push([rod(e(i), e(i + 1.05), 0.2, 0.2, 6), Of.Bronze, BRONZE]);
    }
  for (const [a, b, r0, r1] of [
    [0, 9.4, 1.28, 1.28],
    [9.2, 9.7, 1.5, 1.5],
    [6.2, 6.6, 1.42, 1.42],
    [3, 3.4, 1.42, 1.42],
    [9.7, 12.6, 1.3, 1.36],
    [12.5, 13, 1.62, 1.62],
  ])
    parts.push([rod(lens(a), lens(b), r0, r1, high ? 28 : 16), Of.Bronze, r0 > 1.4 ? C('#c9924a') : BRONZE]);
  parts.push([
    new THREE.CircleGeometry(1.32, 24)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), dir(0.86)))
      .translate(...lens(13.02).toArray()),
    Of.Dark,
    C('#1d2a3c'),
  ]);
  parts.push(
    [rod(V(0, base + R - 0.2, 0), V(0, base + R + 1.1, 0), 0.75, 0.4, 12), Of.Bronze, BRONZE],
    [new THREE.SphereGeometry(0.62, 16, 12).translate(0, base + R + 1.5, 0), Of.Bronze, C('#d9a657')],
    [rod(V(0, base + R + 2, 0), V(0, base + R + 5, 0), 0.09, 0.03, 6), Of.Bronze, BRONZE],
  );
  // Windows all the way round, and a door hung with red cloth.
  for (let i = 1; i < 9; i++) {
    const a = facing + (i / 9) * Math.PI * 2;
    work.add(
      opening(1.7, 3.1, 1.1, Of.Light, WHITE),
      new THREE.Matrix4().multiplyMatrices(at, turn(a, Math.sin(a) * 11.05, 4.3, Math.cos(a) * 11.05)),
    );
  }
  const door = new THREE.Matrix4().multiplyMatrices(
    at,
    turn(facing, Math.sin(facing) * 11.9, 1.1, Math.cos(facing) * 11.9),
  );
  work.add(opening(2.9, 5.2, 2, Of.Dark, C('#17120f')), door);
  const cloth: Part[] = [];
  for (const s of [1, -1])
    for (let i = 0; i < 4; i++) {
      const x0 = s * (0.35 + i * 0.27),
        wave = (k: number) => 0.12 * Math.sin(k * 2.1 + s);
      cloth.push([
        prism(
          [
            V(x0, 0.35, wave(i)),
            V(x0 + s * 0.29, 0.35, wave(i + 1)),
            V(x0 + s * 0.29, 0.35, wave(i + 1) - 0.05),
            V(x0, 0.35, wave(i) - 0.05),
          ],
          [
            V(x0 * 0.9, 5.1, 0),
            V((x0 + s * 0.29) * 0.9, 5.1, 0.02),
            V((x0 + s * 0.29) * 0.9, 5.1, -0.03),
            V(x0 * 0.9, 5.1, -0.05),
          ],
        ),
        Of.Wool,
        i === 1 ? C('#d8cbb2') : i === 3 ? C('#c25a2c') : RED,
      ]);
    }
  work.add(cloth, door);
  for (let i = 0; i < 4; i++)
    parts.push([
      block(5 + i * 1, 1.75 - i * 0.29, 0.9, 0, 1.15 - i * 0.29, 14.3 + i * 0.75).rotateY(facing),
      Of.Block,
      PALE,
    ]);
  work.add(parts, at);
}

/** On the other peak: a lamp in a cage of stone, lit while the studying went on. */
export function firstLight(work: Works, x: number, y: number, z: number, angle: number, high: boolean) {
  const at = turn(angle, x, y, z),
    round = high ? 48 : 24,
    parts: Part[] = [
      [
        lathe(
          [
            [8.4, -1.5],
            [8.3, 0.35],
            [8.15, 0.5],
            [7.2, 0.5],
          ],
          round,
        ),
        Of.Block,
        STONE,
      ],
      [
        lathe(
          [
            [7.2, 0.4],
            [7.1, 0.9],
            [6.95, 1.02],
            [5, 1.02],
          ],
          round,
        ),
        Of.Block,
        PALE,
      ],
      [
        lathe(
          [
            [5.9, 0.9],
            [5.5, 3.6],
            [5.15, 6.4],
          ],
          round,
        ),
        Of.Wall,
        WHITE,
      ],
      [
        lathe(
          [
            [5.1, 6.3],
            [5.6, 6.45],
            [5.7, 6.6],
            [5.7, 7.1],
            [5.55, 7.25],
            [3, 7.3],
          ],
          round,
        ),
        Of.Block,
        PALE,
      ],
      [
        lathe(
          [
            [2.2, 7.2],
            [1.6, 7.7],
            [1.5, 8.3],
            [2.5, 9.1],
            [2.75, 9.7],
            [2.6, 9.75],
            [2.2, 9.2],
          ],
          round,
        ),
        Of.Bronze,
        BRONZE,
      ],
      [new THREE.SphereGeometry(1.55, 20, 14).scale(1, 1.3, 1).translate(0, 10.7, 0), Of.Light, WHITE],
      [
        lathe(
          [
            [5.2, 13.5],
            [5.35, 13.6],
            [5.35, 14.1],
            [5.1, 14.25],
          ],
          round,
        ),
        Of.Block,
        PALE,
      ],
      [
        lathe(
          [
            [5.4, 14.2],
            [3.6, 15.4],
            [1.9, 17.1],
            [0.7, 19],
            [0.35, 19.4],
          ],
          round,
        ),
        Of.Bronze,
        BRONZE,
      ],
      [new THREE.SphereGeometry(0.5, 14, 10).translate(0, 19.8, 0), Of.Bronze, C('#d9a657')],
    ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39,
      s = Math.sin(a),
      c = Math.cos(a);
    parts.push([
      rod(V(s * 4.75, 7.2, c * 4.75), V(s * 4.5, 13.6, c * 4.5), 0.52, 0.42, high ? 10 : 7),
      Of.Block,
      STONE,
    ]);
  }
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    work.add(
      opening(0.95, 1.7, 0.7, Of.Light, WHITE),
      new THREE.Matrix4().multiplyMatrices(at, turn(a, Math.sin(a) * 5.45, 3, Math.cos(a) * 5.45)),
    );
  }
  work.add(opening(1.7, 3.2, 1.1, Of.Dark, C('#17120f')), new THREE.Matrix4().multiplyMatrices(at, turn(0, 0, 1, 6)));
  work.add(parts, at);
}

/** A bridge of twisted grass, as people still weave each year over the Apurímac. at: a point along it, to one side and up. */
export function bridge(
  work: Works,
  at: (k: number, side?: number, lift?: number) => THREE.Vector3,
  long: number,
  high: boolean,
) {
  const n = high ? 44 : 26,
    tint = (i: number) => STRAW.clone().multiplyScalar(0.75 + 0.35 * Math.abs(Math.sin(i * 12.9))),
    parts: Part[] = [],
    across = at(0.5, 1).sub(at(0.5, 0)),
    way = Math.atan2(-across.z, across.x);
  // Rolls of straw laid side by side make the floor.
  const rolls = Math.round(long / (high ? 0.42 : 0.8));
  for (let i = 0; i < rolls; i++) {
    const k = (i + 0.5) / rolls,
      p = at(k, 0, 0.02 + 0.03 * Math.sin(i * 5.1)),
      g = new THREE.CylinderGeometry(0.17, 0.17, 2.7 + 0.25 * Math.sin(i * 3.7), high ? 6 : 4)
        .rotateZ(Math.PI / 2)
        .scale(1, 0.7, high ? 1.25 : 2.4);
    parts.push([
      g.rotateY(way).translate(p.x, p.y, p.z),
      i % 9 === 4 ? Of.Wood : Of.Rope,
      i % 9 === 4 ? WOOD : tint(i),
    ]);
  }
  for (const s of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n,
        // The hand ropes hang lower in the middle, where the sides draw together.
        rail = (k: number) => 1.75 - 0.25 * Math.sin(Math.PI * k);
      parts.push(
        [rod(at(a, s * 1.62, rail(a)), at(b, s * 1.62, rail(b)), 0.13, 0.13, 7), Of.Rope, tint(1)],
        [rod(at(a, s * 1.3, -0.16), at(b, s * 1.3, -0.16), 0.15, 0.15, 6), Of.Rope, tint(3)],
        [rod(at(a, s * 0.45, -0.18), at(b, s * 0.45, -0.18), 0.14, 0.14, 5), Of.Rope, tint(5)],
      );
      for (let j = 0; j < 2; j++) {
        const c = a + (j * (b - a)) / 2,
          d = c + (b - a) / 2;
        parts.push(
          [rod(at(c, s * 1.34, 0), at(d, s * 1.62, rail(d)), 0.04, 0.04, 4), Of.Rope, tint(i)],
          [rod(at(d, s * 1.34, 0), at(c, s * 1.62, rail(c)), 0.04, 0.04, 4), Of.Rope, tint(i + 2)],
        );
      }
    }
    // Stone towers at both ends, that the ropes are tied round.
    for (const k of [0, 1]) {
      const p = at(k, s * 2.35, 0),
        q = p.clone().add(
          at(k, 0)
            .sub(at(k ? 0.98 : 0.02, 0))
            .setY(0)
            .normalize()
            .multiplyScalar(0.6),
        );
      const r = turn(way, q.x, p.y - 2.6, q.z);
      work.add(
        [
          [
            prism(
              [V(-0.95, 0, 1.3), V(0.95, 0, 1.3), V(0.95, 0, -1.3), V(-0.95, 0, -1.3)],
              [V(-0.7, 5.2, 0.95), V(0.7, 5.2, 0.95), V(0.7, 5.2, -0.95), V(-0.7, 5.2, -0.95)],
            ),
            Of.Wall,
            WHITE,
          ],
          [block(1.75, 0.4, 2.3, 0, 5.35, 0), Of.Block, PALE],
        ],
        r,
      );
      parts.push([rod(at(k, s * 1.62, 1.75), q.clone().setY(p.y + 1.7), 0.14, 0.14, 7), Of.Rope, tint(1)]);
    }
  }
  work.add(parts);
}

/**
 * Khipu: a thick cord from the top of the mountain to its foot, with thinner ones hanging from it. What they are dyed and
 * where their knots sit is the record.
 */
export function khipu(work: Works, posts: THREE.Vector3[], random: () => number, high: boolean) {
  const pick = () => DYES[Math.floor(random() * DYES.length) % DYES.length];
  for (const p of posts) {
    work.add([
      [rod(V(p.x, p.y - 9.4, p.z), V(p.x, p.y + 0.5, p.z), 0.3, 0.2, high ? 9 : 6), Of.Wood, WOOD],
      [new THREE.TorusGeometry(0.27, 0.12, 6, 12).rotateX(Math.PI / 2).translate(p.x, p.y, p.z), Of.Wool, RED],
      [
        new THREE.TorusGeometry(0.27, 0.1, 6, 12).rotateX(Math.PI / 2).translate(p.x, p.y - 0.25, p.z),
        Of.Wool,
        C('#d8cbb2'),
      ],
      [
        lathe(
          [
            [1.15, -10.2],
            [1.05, -9.1],
            [0.8, -8.5],
            [0.3, -8.3],
          ],
          7,
        ).translate(p.x, p.y, p.z),
        Of.Wall,
        WHITE,
      ],
    ]);
  }
  for (let i = 0; i + 1 < posts.length; i++) {
    const a = posts[i],
      b = posts[i + 1],
      long = a.distanceTo(b),
      at = (t: number) =>
        a
          .clone()
          .lerp(b, t)
          .setY(a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * long * 0.075),
      n = high ? 26 : 14,
      parts: Part[] = [];
    for (let k = 0; k < n; k++)
      parts.push([
        rod(at(k / n), at((k + 1) / n), 0.13, 0.13, high ? 7 : 5),
        Of.Wool,
        k % 4 === 3 ? C('#d8cbb2') : RED,
      ]);
    // They hang in groups, with gaps between, one group for each thing worth keeping.
    let d = 2.2;
    while (d < long - 2) {
      const many = 3 + Math.floor(random() * 5),
        dye = pick(),
        reach = 1.6 + random() * 3;
      for (let k = 0; k < many && d < long - 2; k++, d += high ? 0.42 : 0.8) {
        const top = at(d / long),
          len = reach * (0.7 + random() * 0.5),
          tone = random() < 0.75 ? dye : pick(),
          seg = 3;
        for (let j = 0; j < seg; j++) {
          const g = rod(
            V(top.x, top.y - (len * j) / seg, top.z),
            V(top.x, top.y - (len * (j + 1)) / seg, top.z),
            0.05,
            0.045,
            5,
          );
          parts.push([g, Of.Wool, tone, (j + 0.6) / seg]);
        }
        const knots = 1 + Math.floor(random() * 3);
        for (let j = 0; j < knots; j++) {
          const y = len * (0.3 + 0.65 * ((j + random() * 0.6) / knots));
          parts.push([
            new THREE.SphereGeometry(0.115, 6, 5).scale(1, 1.35, 1).translate(top.x, top.y - y, top.z),
            Of.Wool,
            tone,
            y / len,
          ]);
        }
      }
      d += 1.6 + random() * 2.2;
    }
    work.add(parts);
  }
}
