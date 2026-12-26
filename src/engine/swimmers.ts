// What swims in the sea over Taith: shoals of fish, turtles, jellyfish, and far off a whale with her calf. All of it moves on
// the graphics card, each thing round a path of its own.
import * as THREE from 'three';
import { shape } from './figure';
import type { Ground } from './ground';
import { BODY, build, DARK, LIMB, type Piece, TRIM, V } from './models';

/** One creature. */
export interface Swimmer {
  /** The middle of its round, and how wide that is. */
  x: number;
  z: number;
  round: number;
  /** Metres above zero. It rises by itself where the ground is higher. */
  y: number;
  speed: number;
  phase: number;
  size: number;
  /** Its place in the shoal: to the side, up, and ahead. */
  in?: [number, number, number];
  tint: THREE.Color;
  trim: THREE.Color;
}

type Ring = { z: number; y?: number; wide: number; tall: number; low?: number };
/** A body, as a skin over rings that stand one behind the other. low: how deep it is under its middle line. */
export function loft(rings: Ring[], sides: number) {
  const p: number[] = [],
    index: number[] = [];
  rings.forEach(({ z, y = 0, wide, tall, low = tall }, i) => {
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2,
        c = Math.cos(a),
        o = p.length / 3;
      p.push(Math.sin(a) * wide, y + c * (c > 0 ? tall : low), z);
      if (i < rings.length - 1 && j < sides) index.push(o, o + sides + 1, o + 1, o + 1, o + sides + 1, o + sides + 2);
    }
  });
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // the two edges that meet along the back share one slope
  const n = g.attributes.normal;
  rings.forEach((_, i) => {
    const a = i * (sides + 1),
      m = V()
        .fromBufferAttribute(n, a)
        .add(V().fromBufferAttribute(n, a + sides))
        .normalize();
    n.setXYZ(a, m.x, m.y, m.z);
    n.setXYZ(a + sides, m.x, m.y, m.z);
  });
  return g;
}
/** A flat fin through a few points. */
export function fin(...points: [number, number, number][]) {
  const p: number[] = [];
  for (let i = 1; i + 1 < points.length; i++) p.push(...points[0], ...points[i], ...points[i + 1]);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}

/** A reef fish, one unit long and facing +z. deep: how tall its body is. */
const fish = (deep: number) => {
  const at = (t: number) => Math.sin(Math.min(1, t * 1.04 + 0.03) * Math.PI) ** 0.75,
    rings = [0, 0.05, 0.14, 0.28, 0.45, 0.62, 0.78, 0.9, 1].map((t) => ({
      z: 0.5 - t * 0.8,
      wide: 0.075 * at(t) * (1 - t * 0.35) + 0.004,
      tall: deep * (at(t) * (1 - t * 0.25) + (t > 0.85 ? 0.12 : 0.02)),
    }));
  return build(
    [loft(rings, 8), BODY],
    [
      fin(
        [0, 0, -0.27],
        [0, deep * 0.95, -0.5],
        [0, deep * 0.3, -0.42],
        [0, -deep * 0.3, -0.42],
        [0, -deep * 0.95, -0.5],
      ),
      LIMB,
    ],
    [fin([0, deep * 0.8, 0.24], [0, deep * 1.32, 0.02], [0, deep * 1.12, -0.18], [0, deep * 0.4, -0.2]), LIMB],
    [fin([0, -deep * 0.6, 0.02], [0, -deep * 1.2, -0.12], [0, -deep * 0.4, -0.2]), LIMB],
    ...[1, -1].map((s): Piece => [fin([s * 0.06, -0.02, 0.2], [s * 0.15, -0.07, 0.06], [s * 0.07, -0.08, 0.1]), LIMB]),
  );
};

/** A bell with a frilled edge, four soft arms and a skirt of threads. One unit across. */
const jelly = (full: boolean) => {
  const sides = full ? 32 : 16,
    rows = full ? 10 : 6,
    bell = (r: number, h: number) =>
      new THREE.LatheGeometry(
        Array.from({ length: rows }, (_, i) => {
          const a = (i / (rows - 1)) * 1.75;
          return new THREE.Vector2(Math.sin(a) * r + 0.0001, Math.cos(a) * h);
        }),
        sides,
      ),
    out: Piece[] = [
      [bell(0.5, 0.36), BODY],
      [bell(0.3, 0.2).translate(0, 0.04, 0), TRIM],
    ],
    strip = (a: number, r: number, long: number, wide: number, parts: number, wave: number) => {
      const g = new THREE.PlaneGeometry(1, 1, 1, parts),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = 0.5 - p.getY(i),
          s = p.getX(i) * 2 * wide * (1 - t * 0.8),
          off = r * (1 - t * 0.3) + wave * Math.sin(t * 14 + a * 3);
        p.setXYZ(i, Math.sin(a) * off + Math.cos(a) * s, -0.05 - t * long, Math.cos(a) * off - Math.sin(a) * s);
      }
      g.computeVertexNormals();
      return g;
    };
  for (let i = 0; i < 4; i++) out.push([strip(i * 1.571 + 0.4, 0.1, 1.5, 0.08, full ? 14 : 6, 0.03), TRIM]);
  for (let i = 0; i < (full ? 22 : 10); i++)
    out.push([
      strip((i / (full ? 22 : 10)) * 6.283, 0.47, 1.3 + ((i * 7) % 5) * 0.22, 0.007, full ? 8 : 4, 0.015),
      LIMB,
    ]);
  return build(...out);
};

/** A humpback, one unit long and facing +z. */
const whale = (full: boolean) => {
  const side = full ? 40 : 18,
    // How far back, half its width, how far up from the middle line and down from it, and where that line is.
    lines = [
      [0, 0.006, 0.008, 0.01, 0.0],
      [0.015, 0.027, 0.016, 0.028, 0.0],
      [0.06, 0.049, 0.027, 0.055, -0.002],
      [0.13, 0.067, 0.042, 0.082, 0.0],
      [0.22, 0.082, 0.062, 0.098, 0.002],
      [0.33, 0.088, 0.076, 0.098, 0.002],
      [0.45, 0.08, 0.08, 0.082, 0.004],
      [0.57, 0.062, 0.07, 0.062, 0.006],
      [0.69, 0.042, 0.054, 0.044, 0.008],
      [0.8, 0.026, 0.038, 0.032, 0.008],
      [0.9, 0.014, 0.026, 0.022, 0.006],
      [0.97, 0.008, 0.012, 0.01, 0.004],
      [1.0, 0.002, 0.003, 0.003, 0.003],
    ],
    curves = [1, 2, 3, 4].map((k) => new THREE.SplineCurve(lines.map((l) => new THREE.Vector2(l[0], l[k])))),
    many = full ? 44 : 18,
    rings = Array.from({ length: many }, (_, i) => {
      const [w, up, low, y] = curves.map((c) => c.getPoint(i / (many - 1)));
      return {
        z: 0.5 - w.x,
        wide: Math.max(0.001, w.y),
        tall: Math.max(0.001, up.y),
        low: Math.max(0.001, low.y),
        y: y.y,
      };
    }),
    // A fin with some thickness, from its front edge and its back edge.
    blade = (front: THREE.Vector3[], back: THREE.Vector3[], thick: number) => {
      const a = new THREE.CatmullRomCurve3(front),
        b = new THREE.CatmullRomCurve3(back),
        n = full ? 14 : 6,
        p: number[] = [],
        index: number[] = [];
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= 6; j++) {
          const u = a.getPoint(i / n),
            v = b.getPoint(i / n),
            t = j < 4 ? j / 3 : (6 - j) / 3,
            h = Math.sin(Math.PI * t ** 0.6) * thick * (1 - (i / n) * 0.8) * (j < 4 ? 1 : -1),
            q = u.lerp(v, t),
            o = p.length / 3;
          p.push(q.x, q.y + h, q.z);
          if (i < n && j < 6) index.push(o, o + 7, o + 1, o + 1, o + 7, o + 8);
        }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    };
  return build(
    [loft(rings, side), BODY],
    [fin([0, 0.075, -0.1], [0, 0.112, -0.185], [0, 0.1, -0.2], [0, 0.06, -0.24]), BODY],
    ...[1, -1].flatMap((s): Piece[] => [
      [
        blade(
          [V(s * 0.07, -0.04, 0.24), V(s * 0.15, -0.07, 0.2), V(s * 0.25, -0.1, 0.11), V(s * 0.315, -0.115, 0.02)],
          [V(s * 0.07, -0.045, 0.165), V(s * 0.14, -0.075, 0.13), V(s * 0.23, -0.1, 0.055), V(s * 0.31, -0.115, 0.01)],
          0.009,
        ),
        LIMB,
      ],
      [
        blade(
          [V(0, 0.004, -0.42), V(s * 0.06, 0.004, -0.455), V(s * 0.12, 0.006, -0.5), V(s * 0.17, 0.012, -0.56)],
          [V(0, 0.004, -0.505), V(s * 0.05, 0.004, -0.53), V(s * 0.11, 0.006, -0.545), V(s * 0.168, 0.012, -0.565)],
          0.006,
        ),
        TRIM,
      ],
      [new THREE.SphereGeometry(0.0045, 8, 6).translate(s * 0.0675, -0.028, 0.355), DARK],
    ]),
  );
};

export const COMMON = /* glsl */ `
varying vec3 vN, vW, vP, vM, vTint, vTrim; varying float vRole, vSeed, vOpen;
`;
const VERTEX = /* glsl */ `
attribute vec4 aA, aB; attribute vec3 aO, aC, aT; ${COMMON}
#ifdef CLAY
attribute vec4 aN, aLa; varying vec4 vLa;
#else
attribute vec2 aR;
#endif
/** A point on its round, a turns along. */
vec2 on(float a){ return aA.xy + vec2(cos(a), sin(a) * .72) * aA.z * (.84 + .16 * sin(a * 2. + aB.y * 9.)); }
void main(){ // aA: middle, width of the round, speed. aB: height, where on the round, size, own number. aO: place in the shoal.
  float size = aB.z, id = aB.w, a = uTime * aA.w / aA.z + aB.y * 6.28318, pitch = 0., roll = 0.; vec3 q = position * SPAN, m, at, ahead;
#ifdef CLAY
  m = aN.xyz; vRole = 0.; vOpen = aN.w; vLa = aLa;
#else
  m = normal; vRole = aR.x; vOpen = 1.;
#endif
  vP = q; vM = m; vSeed = id;
#ifdef BALL // a shoal that turns about itself, so tightly that it looks like one thing
  float up = aO.y, turn = uTime * aA.w / aA.z * (1.1 - .5 * up * up) + aO.x * 6.28318, wide = aA.z * sqrt(max(1. - up * up, .02)) * (.55 + .45 * aO.z) * (1. + .13 * sin(turn * 3. + uTime * .4 + up * 4.) + .08 * sin(uTime * .31)); vec2 c2 = aA.xy + vec2(sin(uTime * .05), cos(uTime * .043)) * 5.;
  at = vec3(c2.x + cos(turn) * wide, aB.x + up * aA.z * (.72 + .10 * sin(uTime * .37)) + sin(turn * 2. + uTime * .3) * .8, c2.y + sin(turn) * wide); ahead = vec3(-sin(turn), .10 * cos(turn * 2. + uTime * .3), cos(turn));
#else
  a += aO.z / aA.z; vec2 p = on(a), d = normalize(on(a + .02) - p), s2 = vec2(d.y, -d.x); float t = uTime * .5 + id * 40.; p += s2 * (aO.x + sin(t) * .35 * min(length(aO), 1.));
  at = vec3(p.x, aB.x + aO.y + sin(a * 2.3 + aB.y * 30.) * RISE + sin(t * 1.3) * .2, p.y); at.y = max(at.y, land(p) + 1.6 + size * .5 + max(aO.y, 0.) * .5); at.y = min(at.y, TOP - size * .12 - 2.); ahead = vec3(d.x, cos(a * 2.3 + aB.y * 30.) * RISE * 2.3 / aA.z, d.y);
#endif
#if KIND == 0 // fish: the bend runs down to the tail
  float beat = sin(uTime * (7. + 3. * fract(id * 7.)) + id * 90. + q.z * 5.); q.x += beat * .10 * square(.5 - q.z); m.z += beat * .2 * m.x;
#elif KIND == 1 // jellyfish: the bell closes quickly and opens slowly
  float w = fract(uTime * .33 + id * 7.), shut = smoothstep(0., .25, w) * smoothstep(1., .35, w), hang = max(-q.y, 0.); q.xz *= 1. - shut * .26 * smoothstep(.36, -.1, q.y); q.y += shut * .05 + .06 * sin(w * 6.28 - 1.) ; q.xz += vec2(sin(uTime * 1.1 - hang * 3.2 + id * 9.), cos(uTime * .9 - hang * 2.7 + id * 7.)) * hang * hang * .10; at.y += sin(w * 6.28318 - 1.4) * .12 * size; ahead = normalize(vec3(sin(id * 40.), 0., cos(id * 40.)));
#elif KIND == 2 // turtle: it rows with its front limbs, and rests between strokes
  float w = uTime * 1.35 + id * 30., k = smoothstep(.30, .85, abs(q.x)) * step(0., q.z + .1), g = .5 + .5 * sin(uTime * .21 + id * 20.), f = sin(w) * mix(.35, 1., g); q.y += k * abs(q.x) * (f * .62 + .06); q.z += k * cos(w) * .16 * g; m.x -= sign(q.x) * k * f * .6; q.y += (1. - k) * -.02 * f; if (q.z < -.36) q.y += .05 * sin(w * .5) * sign(q.x); roll = .12 * sin(uTime * .3 + id * 9.);
#elif KIND == 3 // whale: slow beats of the tail
  float w = uTime * .52 + id * 4., back = square(clamp(.22 - q.z, 0., 1.)); float lift = .24 * back * sin(w + q.z * 2.4); q.y += lift + .006 * sin(w + 1.6); m.z += m.y * (.48 * clamp(.22 - q.z, 0., 1.)) * sin(w + q.z * 2.4); if (vRole > 3.5 && vRole < 4.5) q.y += .10 * abs(q.x) * sin(w * .5 + .8); roll = .05 * sin(uTime * .1);
#endif
  /*BEND*/
  ahead = normalize(ahead); vec3 side = normalize(cross(vec3(0., 1., 0.), ahead)), top = cross(ahead, side); float cr = cos(roll), sr = sin(roll); mat3 R = mat3(side * cr + top * sr, top * cr - side * sr, ahead);
  vN = R * m; vW = at + R * q * size; vTint = aC; vTrim = aT; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const HEAD = /* glsl */ `${COMMON}
vec3 lightOn(vec3 a, vec3 n, float dist){ float face = dot(n, uSunDir); return a * (SUNC * (max(face, 0.) * .9 + .1 * smoothstep(-.6, .5, face)) * sunlit(vW, n, dist) + ambient(n)); }
`;
const FISH = /* glsl */ `
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; float h = vP.y / DEEP, z = vP.z, near = exp(-dist * .05); vec3 a;
#ifdef BALL
  a = mix(vec3(.42, .50, .52), vec3(.050, .115, .135), smoothstep(.10, .55, h)); a = mix(a, vec3(.60, .66, .62), smoothstep(-.1, -.7, h)); a *= .8 + .4 * step(.5, fract(z * 26. + h * 5.)) * near;
#else
  float look = fract(vSeed * 3.7); a = mix(vTint, vTint * .45, smoothstep(.2, .9, h)); a = mix(a, vTrim, look < .5 ? smoothstep(.030, .018, abs(abs(z - .10) - .13 - h * .02)) : smoothstep(.16, .08, abs(h + .1 - z * .4))); a = mix(a, vec3(.55, .52, .46), smoothstep(-.3, -.9, h) * .5); a *= .82 + .36 * step(.5, fract(z * 22. + .5 * floor(h * 9.))) * near;
#endif
  if (vRole > 3.5) a = mix(vTrim, vTint, .35) * .9; float eye = length(vec2(z - .36, vP.y - DEEP * .14)); if (vRole < .5 && abs(vM.x) > .3){ a = mix(a, vec3(.8, .7, .4), smoothstep(.036, .030, eye)); a = mix(a, vec3(.01), smoothstep(.022, .018, eye)); }
  vec3 c = lightOn(a, n, dist), r = reflect(rd, n); c += (SUNC * pow(max(dot(r, uSunDir), 0.), 12.) * .5 + haze(normalize(vec3(r.x, abs(r.y) + .1, r.z)))) * SHEEN * (1. - .6 * step(3.5, vRole)); // each side is a mirror
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;
const JELLY = /* glsl */ `
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); float edge = 1. - abs(dot(n, rd)), rays = .5 + .5 * cos(atan(vP.x, vP.z) * 16.), a; vec3 c;
  float through = pow(max(dot(rd, uSunDir), 0.), 3.), sun = sunlit(vW, n, dist); vec3 light = SUNC * sun * (.18 + .8 * through) + ambient(vec3(0., 1., 0.)) * .55;
  if (vRole < .5){ a = .10 + .75 * edge * edge + .12 * smoothstep(.6, 1., rays) * smoothstep(.1, .5, length(vP.xz)); c = mix(vTint, vec3(.9, .95, 1.), edge * .4); a += .35 * smoothstep(.03, -.04, vP.y); }
  else if (vRole < 2.5){ a = .30 + .35 * edge; c = vTrim; } else { a = .42; c = mix(vTrim, vec3(.9), .3); }
  if (vRole > .5) a *= smoothstep(-1.7, -.5, vP.y); c = c * light + c * .10 * (1. + edge); a *= exp(-dist * uFog * 1.1) * smoothstep(1.2, 4., dist);
  gl_FragColor = vec4(clean(veil(c, rd, dist, vW.y)).rgb, clamp(a, 0., .9));
}`;
const TURTLE = /* glsl */ `
varying vec4 vLa;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > .25) n = -n; vec4 la = clamp(vLa, 0., 1.), d = texture2D(uDetail, vP.xz * 1.5 + vSeed), e = texture2D(uDetail, vP.xz * 9.); float near = exp(-dist * .04), shell = max(1. - la.x - la.y - la.z - la.w, 0.);
  float rays = texture2D(uDetail, vec2(atan(vP.x, vP.z + .1) * 1.6, length(vP.xz) * .35)).r; vec3 a = mix(vec3(.085, .060, .026), vec3(.31, .215, .080), smoothstep(.35, .70, rays)) * shell;
  vec2 p2 = vP.xz * vec2(4.4, 3.3) + 100.5, q2 = vec2(abs(fract(p2.x) - .5), abs(fract(p2.y - .5 + mod(floor(p2.x), 2.) * .5) - .5)); float seam = smoothstep(.40, .475, max(q2.x, q2.y)); a *= 1. - .75 * seam; float cells = smoothstep(.36, .52, e.r); a += vec3(.46, .42, .28) * la.x + mix(vec3(.30, .27, .17), vec3(.080, .070, .042), cells) * la.w + vec3(.012) * la.y; a *= .75 + .5 * d.g; a = mix(a, vec3(.13, .16, .05), shell * smoothstep(.55, .8, d.r) * .6); n = normalize(n + (vec3(e.b, .5, e.a) - .5) * .7 * near);
  vec3 c = lightOn(a, n, dist) * mix(.45, 1., vOpen), r = reflect(rd, n); c += SUNC * pow(max(dot(r, uSunDir), 0.), 24.) * .12 * shell; gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;
const WHALE = /* glsl */ `
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; vec2 u = vec2(vP.z * 7., atan(vP.x, vP.y) * .9); vec4 d = texture2D(uDetail, u * .5), e = texture2D(uDetail, u * 2.3); vec3 a = mix(vec3(.030, .042, .052), vec3(.075, .095, .108), d.r);
  float low = smoothstep(.25, -.55, normalize(vM + vec3(0., 1e-4, 0.)).y + (d.g - .5) * .7), folds = smoothstep(.34, .20, abs(vP.z - .25)) * smoothstep(-.005, -.03, vP.y); if (vRole < .5) a = mix(a, vec3(.36, .39, .38) * (.7 + .5 * d.r), low * .75);
  if (vRole > 1.5 && vRole < 4.5) a = mix(a, vec3(.42, .45, .43), smoothstep(.30, .65, d.r * .6 + e.r * .3 - vM.y * .25)); if (vRole < .5){ float g = sin(vP.x * 620. / (1. + abs(vP.z - .25))); a *= 1. - .55 * folds * smoothstep(.2, -.8, g); n = normalize(n + vec3(1., 0., 0.) * folds * cos(vP.x * 620.) * .3); }
  a = mix(a, vec3(.50, .50, .46), smoothstep(.72, .80, e.r) * smoothstep(.30, .46, vP.z)); a = mix(a, a * 1.7, smoothstep(.70, .74, texture2D(uDetail, u * vec2(.3, 4.)).g) * .4); if (vRole > 4.5) a = vec3(.01); // barnacles on its chin, and old scratches
  vec3 c = lightOn(a, n, dist); gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

interface Making {
  /** Which way it moves: 0 fish, 1 jellyfish, 2 turtle, 3 whale. */
  kind: number;
  /** Metres that it climbs and sinks on its round. */
  rise: number;
  fragment: string;
  defines?: Record<string, string | number>;
  cast?: boolean;
  clear?: boolean;
  /** GLSL that moves q, a point of the body, and m, its normal. */
  bend?: string;
}
export function swim(
  ground: Ground,
  LAND: string,
  model: THREE.BufferGeometry | string,
  all: Swimmer[],
  { kind, rise, fragment, defines, cast, clear, bend = '' }: Making,
) {
  if (!all.length) return;
  const g = new THREE.InstancedBufferGeometry(),
    clay = typeof model === 'string' ? shape(model) : undefined,
    from = clay ?? { attributes: (model as THREE.BufferGeometry).attributes, index: null, span: 1 },
    put = (name: string, size: number, of: (s: Swimmer, i: number) => number[]) =>
      g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(of)), size));
  for (const k in from.attributes) g.setAttribute(k, from.attributes[k]);
  if (from.index) g.setIndex(from.index);
  put('aA', 4, (s) => [s.x, s.z, s.round, s.speed]);
  put('aB', 4, (s, i) => [s.y, s.phase, s.size, (i * 0.618034 + 0.1) % 1]);
  put('aO', 3, (s) => s.in ?? [0, 0, 0]);
  put('aC', 3, (s) => s.tint.toArray());
  put('aT', 3, (s) => s.trim.toArray());
  g.instanceCount = all.length;
  const mesh = new THREE.Mesh(
    g,
    ground.material(
      { vertexShader: LAND + VERTEX.replace('/*BEND*/', bend), fragmentShader: LAND + HEAD + fragment },
      { side: THREE.DoubleSide, ...(clear ? { transparent: true, depthWrite: false } : {}) },
      { KIND: kind, RISE: rise.toFixed(2), SPAN: from.span.toFixed(6), ...(clay ? { CLAY: 1 } : {}), ...defines },
    ),
  );
  mesh.frustumCulled = false;
  if (clear) mesh.renderOrder = 3;
  ground.scene.add(mesh);
  if (cast) ground.shadows?.cast(mesh);
}

export const swimFish = (ground: Ground, LAND: string, deep: number, all: Swimmer[]) =>
  swim(ground, LAND, fish(deep), all, {
    kind: 0,
    rise: 1.6,
    fragment: FISH,
    defines: { DEEP: deep.toFixed(3), SHEEN: '.10' },
  });
/** in: how far round it starts, how high from -1 to 1, and how far out. */
export const swimBall = (ground: Ground, LAND: string, all: Swimmer[]) =>
  swim(ground, LAND, fish(0.12), all, {
    kind: 0,
    rise: 0,
    fragment: FISH,
    defines: { DEEP: '.12', SHEEN: '.62', BALL: 1 },
    cast: ground.high,
  });
export const swimJellies = (ground: Ground, LAND: string, all: Swimmer[]) =>
  swim(ground, LAND, jelly(ground.high), all, { kind: 1, rise: 3, fragment: JELLY, clear: true });
export const swimTurtles = (ground: Ground, LAND: string, all: Swimmer[]) =>
  swim(ground, LAND, ground.high ? 'taith-turtle' : 'taith-turtle-light', all, {
    kind: 2,
    rise: 3,
    fragment: TURTLE,
    cast: true,
  });
export const swimWhales = (ground: Ground, LAND: string, all: Swimmer[]) =>
  swim(ground, LAND, whale(ground.high), all, { kind: 3, rise: 4, fragment: WHALE, cast: true });

/** Air on its way up from helmets and chimneys: small and quick at first, then wide and wobbling. */
export function bubbles(ground: Ground, LAND: string, from: THREE.Vector3[], each: number) {
  const p: number[] = [],
    s: number[] = [];
  for (const f of from)
    for (let i = 0; i < each; i++) {
      p.push(f.x, f.y, f.z);
      s.push((i + ground.random() * 0.6) / each, ground.random());
    }
  const g = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      .setAttribute('aS', new THREE.Float32BufferAttribute(s, 2)),
    mesh = new THREE.Points(
      g,
      ground.material(
        {
          vertexShader:
            LAND +
            /* glsl */ `
attribute vec2 aS; uniform float uPx; varying float vA; varying vec3 vW;
void main(){ // heights count from the ground. They leave in bursts, as breath does.
  float t = fract(aS.x + uTime * .045), h = t * 58., k = aS.y; vec3 w = position; w.y += land(w.xz) + h; w.xz += vec2(sin(h * .9 + k * 40.), cos(h * .8 + k * 30.)) * (.10 + h * .018) * (.4 + k) + WIND * h * .035; vA = smoothstep(0., .015, t) * step(w.y, TOP - 1.) * step(.30, sin(floor(aS.x * 6.) * 2.1 + position.x) + 1.); vW = w;
  vec4 m = viewMatrix * vec4(w, 1.); float px = uPx * projectionMatrix[1][1] * (.07 + .15 * k * k) * (1. + h * .022) / -m.z; gl_Position = projectionMatrix * m; gl_PointSize = clamp(px * 2., 1.5, 70.); vA *= min(1., px / .8) * smoothstep(.6, 3., -m.z);
}`,
          fragmentShader:
            LAND +
            /* glsl */ `
varying float vA; varying vec3 vW;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1.) discard; vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; float rim = smoothstep(.55, .95, d) * smoothstep(1., .93, d), glint = smoothstep(.30, .05, length(q - vec2(-.35, -.42)));
  vec3 c = haze(vec3(0., 1., 0.)) * 2.2 * (rim + .10) + SUNC * glint * .35; float a = clamp(rim * .75 + glint + .07, 0., 1.) * vA * exp(-dist * uFog * 1.1); gl_FragColor = vec4(clean(c).rgb * a, a); }`,
        },
        {
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        },
      ),
    );
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  ground.scene.add(mesh);
}
