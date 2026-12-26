// What grows on the sea bed of Taith, and what was built there. Thousands of things are planted, and only those near enough to
// be seen through the water are drawn: the full shape close by, a lighter one behind it.
import * as THREE from 'three';
import { shape } from './figure';
import type { Ground } from './ground';

/** One plant, stone or house. */
export interface Rooted {
  x: number;
  z: number;
  size: number;
  turn: number;
  tint: THREE.Color;
  trim: THREE.Color;
  /** How far it leans out from a slope, from 0 for upright to 1. */
  lean?: number;
  /** Metres above the ground. */
  up?: number;
}
export interface Kind {
  /** Coral and stone, a flat fan, soft blades, or something built. */
  as: 'coral' | 'fan' | 'blade' | 'built';
  /** Sculpted, by name, or made here: the full shape and the light one. */
  model: string | [THREE.BufferGeometry, THREE.BufferGeometry];
  /** The most there can ever be. */
  room: number;
  /** Metres within which the full shape is drawn, and how many of its own sizes away it stops being drawn. */
  near: number;
  reach: number;
  /** How far the top moves in the swell, for its size. */
  sway?: number;
  cast?: boolean;
  /** Metres that it takes up, for the few things that are far bigger than their size says. */
  wide?: number;
  /** Wood in planks, and how much has grown on it, from 0 to 1. */
  defines?: Record<string, string | number>;
}

const VERTEX = /* glsl */ `
attribute vec4 aP, aQ; attribute vec3 aC, aT; varying vec3 vN, vW, vP, vM, vTint, vTrim; varying float vOpen, vSeed;
#ifdef BUILT
attribute vec2 aR; varying float vRole;
#elif defined(CLAY)
attribute vec4 aN, aJ, aLa, aLb; varying vec4 vLa;
#else
varying vec2 vUv;
#endif
void main(){ // aP: place, turn and size. aQ: lean, height, own number.
  vec3 q = position * SPAN, m; float loose = 0.;
#ifdef BUILT
  m = normal; vRole = aR.x; vOpen = 1. - aR.y;
#elif defined(CLAY)
  m = aN.xyz; vOpen = aN.w; vLa = aLa; loose = aJ.w;
#else
  m = normal; vOpen = mix(.35, 1., smoothstep(0., .5, q.y)); vUv = uv; loose = 1.;
#endif
  vP = q; vM = m; vSeed = aQ.z; vec4 here = baked(aP.xy); float c = cos(aP.z), s = sin(aP.z), size = aP.w; q = vec3(c * q.x + s * q.z, q.y, c * q.z - s * q.x) * size; m = vec3(c * m.x + s * m.z, m.y, c * m.z - s * m.x);
  vec3 up = normalize(mix(vec3(0., 1., 0.), normalize(vec3(here.y, 1., here.z)), aQ.x)), side = normalize(cross(up, vec3(0., 0., 1.)) + vec3(1e-4, 0., 0.)), front = cross(side, up); mat3 R = mat3(side, up, front); q = R * q; m = R * m;
  float h = max(vP.y, 0.), t = uTime * .62 + dot(aP.xy, vec2(.050, .036)), lift = h * h * SWAY * size * max(loose, .15); // the whole reef leans one way and then the other, as the swell passes
  q.xz += WIND * lift * (.35 + sin(t - h * 1.7) + .30 * sin(t * 2.3 - h * 4. + vSeed * 6.)) + vec2(-WIND.y, WIND.x) * lift * .45 * sin(t * .8 - h * 2.6 + vSeed * 9.); q.y -= lift * .16;
  vN = m; vTint = aC; vTrim = aT; vW = vec3(aP.x, here.x + aQ.y, aP.y) + q; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const HEAD = /* glsl */ `
varying vec3 vN, vW, vP, vM, vTint, vTrim; varying float vOpen, vSeed;
vec4 grainOf(vec3 q, vec3 n){ vec3 k = abs(n); k *= k; k *= k; k /= k.x + k.y + k.z; return texture2D(uDetail, q.zy) * k.x + texture2D(uDetail, q.xz) * k.y + texture2D(uDetail, q.xy) * k.z; }
/** The fine slopes in a picture of grain, laid across a surface that faces n. */
vec3 rub(vec4 d, vec3 n){ vec3 a = normalize(cross(n, vec3(.31, .84, .44))); return (d.b - .5) * a + (d.a - .5) * cross(n, a); }
`;
const CORAL = /* glsl */ `
varying vec4 vLa;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > .25) n = -n; float near = exp(-dist * .05), open = clamp(vOpen, 0., 1.);
  vec4 big = grainOf(vP * .33 + vSeed, vM), d = grainOf(vP * POLYP, vM); n = normalize(n + rub(d, n) * 1.5 * near + rub(big, n) * .5); float tip = clamp(vLa.x, 0., 1.), root = clamp(vLa.y, 0., 1.);
  vec3 a = mix(vTint * (.75 + .6 * big.r), vTrim, max(tip, smoothstep(.75, 1., open) * smoothstep(.55, .85, big.g) * .35)); a = mix(a, vec3(.13, .115, .085) * (.6 + .8 * big.r), root * .85);
  float dots = smoothstep(.60, .78, d.g) * near; a = mix(a, mix(a, vTrim, .6) * 1.1 + .02, dots * .45); a *= mix(.42, 1., open); // every bud is a small animal
  float up = max(vN.y, 0.); a = mix(a, DUST * .55, smoothstep(.62, .85, big.r) * smoothstep(.5, 1., up) * SILT);
  float face = dot(n, uSunDir), sun = sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 3.); vec3 c = a * (SUNC * (max(face, 0.) * .85 + .15 * smoothstep(-.7, .5, face)) * sun * mix(.55, 1., open) + ambient(n) * (.22 + .78 * open));
  c += a * vTint * (.05 + .16 * tip) + (a * .5 + .015) * haze(normalize(vec3(rd.x, .3, rd.z))) * graze * 1.6 * open; gl_FragColor = clean(veil(c, rd, dist, vW.y)); // a little of its own light
}`;
const SOFT = /* glsl */ `
varying vec2 vUv;
#ifdef FAN
uniform sampler2D uLace;
#endif
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; vec4 d = texture2D(uDetail, vUv * vec2(.7, 1.9) + vSeed); vec3 a; float thin;
#ifdef FAN
  vec4 lace = texture2D(uLace, vUv); float wide = fwidth(vUv.x) * 256.; if (lace.a * (1. + wide * .05) < .5) discard; a = mix(vTint, vTrim, lace.r * .8) * (.55 + .7 * d.r); n = normalize(n + vec3(lace.g - .5, lace.b - .5, 0.) * .9); thin = .25;
#else
  float mid = abs(vUv.x - .5) * 2.; a = mix(vTint, vTrim, smoothstep(.1, 1., vUv.y) * .8 + .2 * d.r) * (.70 + .5 * d.g); a *= 1. - .35 * smoothstep(.16, .05, mid); a = mix(a, vTrim * 1.3, smoothstep(.82, 1., mid) * .5); a = mix(a, vec3(.34, .29, .19), smoothstep(.70, .86, d.r) * .5); n = normalize(n + rub(d, n) * .8); thin = .62;
#endif
  float face = dot(n, uSunDir), sun = sunlit(vW, n, dist), behind = pow(max(dot(rd, uSunDir), 0.), 2.); vec3 r = reflect(rd, n);
  vec3 c = a * (SUNC * (max(face, 0.) + thin * max(-face, 0.) * (1. + 1.4 * behind)) * sun + ambient(n) * (.3 + .7 * vOpen)) + SUNC * sun * pow(max(dot(r, uSunDir), 0.), 18.) * .10; c += a * .05;
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;
/** Copper, iron, wood and glass that have stood in the sea for a long time. */
const BUILT = /* glsl */ `
varying float vRole;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; int role = int(vRole + .5); if (vW.y > TOP && rd.y < .64) discard; // the surface hides what is above it, except straight up
  vec3 q = vW * .23, m = n; float near = exp(-dist * .022), high2 = max(vW.y - land(vW.xz), 0.), open = clamp(vOpen, 0., 1.) * mix(.45, 1., smoothstep(0., 2.2, high2)); vec4 big = grainOf(q * .37 + vSeed, n), d2 = grainOf(q, n), fine = grainOf(q * 5.3, n);
  vec3 a = vTint, bare = vec3(0.); float shine = .10, rough = 22.;
  if (role == 2){ a = vTrim; shine = .55; rough = 40.; } else if (role == 5){ a = vec3(.060, .046, .038); shine = .12; } else if (role == 1){ a = vec3(.20, .125, .070) * (.6 + .7 * texture2D(uDetail, vec2(vP.x + vP.z, vP.y) * vec2(.35, 3.1)).r); shine = .03; }
#ifdef PLANKED
  if (role == 0){ float row = vP.y * PLANKED, f = fract(row), seam = smoothstep(.10, .02, min(f, 1. - f)); a *= .62 + .6 * texture2D(uDetail, vec2(vP.z * .9, floor(row) * .137)).r + .25 * texture2D(uDetail, vec2(vP.z * 2.2, row * .9)).g; a *= 1. - .6 * seam * exp(-dist * .008); }
#else
  if (role == 0) shine = .30;
#endif
  // Copper turns green, and coral and weed settle on it from the ground up.
  float metal = role == 0 || role == 2 ? 1. : 0., old = smoothstep(.40, .72, big.r * .55 + d2.r * .45 + (1. - open) * .25 - (role == 2 ? .10 : 0.)) * FOUL;
#ifndef PLANKED
  a = mix(a, vec3(.095, .235, .195) * (.6 + .8 * d2.g), old * metal * .85); shine *= 1. - old * .8;
#endif
  float crust = smoothstep(.0, .24, big.r * .5 + d2.r * .5 - .62 + FOUL * (.40 * exp(-high2 * .32) + .16 * max(m.y, 0.) + .10 * (1. - open))); vec3 grown = mix(vec3(.20, .130, .115), vec3(.17, .18, .085), smoothstep(.42, .58, big.g)); grown = mix(grown, vec3(.42, .37, .29), smoothstep(.62, .75, fine.g)); if (role == 3 || role == 8) crust *= .25; a = mix(a, grown * (.5 + d2.g), crust); shine *= 1. - crust;
  a *= .72 + .56 * mix(.5, fine.g, near); n = normalize(n + rub(fine, n) * near * (.35 + 1.1 * crust + .4 * old) + rub(d2, n) * (.12 + .8 * crust)); a *= mix(1., .6, (1. - open) * .8);
  float sun = sunlit(vW, m, dist), lit = max(dot(n, uSunDir), 0.) * sun, graze = pow(max(1. + dot(n, rd), 0.), 4.); vec3 r = reflect(rd, n), c = a * (SUNC * lit + ambient(n) * (.2 + .8 * open));
  c += mix(vec3(1.), a * 3., metal * .8) * shine * (haze(normalize(vec3(r.x, r.y + .15, r.z))) * (.7 + graze) * 1.6 * open + SUNC * pow(max(dot(r, uSunDir), 0.), rough) * lit * 1.5);
  if (role == 8 || role == 3){ // a lit room behind glass
    float deep = max(dot(m, -rd), 0.), glow = role == 3 ? 1. : mix(.20, .80, smoothstep(.25, .75, texture2D(uDetail, vP.xy * .16 + rd.xy * .11 + vSeed).r)) * (.45 + .55 * deep); vec3 lamp = vec3(1., .60, .27) * (role == 3 ? 3.6 : 1.7) * glow * (.93 + .07 * sin(uTime * 2.1 + vSeed * 40.)); c = mix(lamp + haze(r) * (.35 + 2. * graze), c, crust * .7 + (role == 8 ? .06 : 0.)); }
#ifndef PLANKED
  c += a * vec3(1., .58, .26) * .30 * exp(-high2 * .5) * step(high2, 6.) * (role == 0 ? 1. : .5) * max(dot(n, -rd), 0.); // light from the windows, thrown back by the sand
#endif
  if (vW.y > TOP) c = mix(c, haze(rd) * 2., .55); gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

let lace: THREE.CanvasTexture | undefined;
/** A sea fan, drawn once: branches that fork flat, joined by a fine net. Alpha says where there is something. */
function laced() {
  if (lace) return lace;
  const S = 512,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const c = canvas.getContext('2d')!;
  let seed = 91;
  const R = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
  c.lineCap = 'round';
  const inside = (x: number, y: number) => {
      const u = (x / S - 0.5) / 0.47,
        v = (S - y) / S;
      return u * u + ((v - 0.5) / 0.47) ** 2 < 1 + 0.22 * Math.sin(Math.atan2(v - 0.3, u) * 7 + 1);
    },
    grow = (x: number, y: number, a: number, w: number, left: number) => {
      const seg = 7;
      while (left > 0 && w > 0.9) {
        const nx = x + Math.sin(a) * seg,
          ny = y - Math.cos(a) * seg;
        if (!inside(nx, ny) && y < S * 0.93) return;
        const k = Math.min(1, w / 9);
        c.strokeStyle = `rgb(${200 - k * 190} ${110 + R() * 40} ${110 + R() * 40})`;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(nx, ny);
        c.stroke();
        x = nx;
        y = ny;
        left -= seg;
        w *= 0.982;
        a += (R() - 0.5) * 0.2 - a * 0.012;
        if (R() < 0.115) grow(x, y, a + (R() < 0.5 ? -1 : 1) * (0.42 + R() * 0.3), w * 0.72, left * 0.85);
      }
    };
  for (const a of [-0.95, -0.55, -0.2, 0.12, 0.5, 0.9]) grow(S / 2, S * 0.985, a, 11, S * 0.95);
  // the net between the branches
  c.lineWidth = 1.5;
  for (let i = 0; i < 1100; i++) {
    const x = R() * S,
      y = R() * S * 0.92,
      a = Math.atan2(x - S / 2, S - y) + (R() - 0.5) * 1.5,
      l = 7 + R() * 9;
    if (!inside(S / 2 + (x - S / 2) * 1.25, S * 0.5 + (y - S * 0.5) * 1.3)) continue;
    c.strokeStyle = `rgb(235 ${100 + R() * 60} ${100 + R() * 60})`;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l);
    c.stroke();
  }
  lace = new THREE.CanvasTexture(canvas);
  lace.anisotropy = 4;
  return lace;
}

export class Growth {
  private kinds: { geometry: THREE.InstancedBufferGeometry; buffers: THREE.InstancedBufferAttribute[] }[] = [];
  private all: Rooted[] = [];
  private seen = new THREE.Vector3(NaN);
  private faced = new THREE.Vector3();
  private detail = 0;

  constructor(
    private ground: Ground,
    LAND: string,
    private kind: Kind,
  ) {
    const { model, as, room, sway = 0, cast, defines } = kind,
      clay = typeof model === 'string',
      parts = clay
        ? (ground.high ? [model, `${model}-light`] : [`${model}-light`]).map(shape)
        : (ground.high ? model : model.slice(1)).map((g) => ({ attributes: g.attributes, index: g.index, span: 1 }));
    if (as === 'fan') ground.uniforms.uLace ??= { value: laced() };
    parts.forEach(({ attributes, index, span }, i) => {
      const geometry = new THREE.InstancedBufferGeometry(),
        buffers = [4, 4, 3, 3].map((k) =>
          new THREE.InstancedBufferAttribute(new Float32Array(room * k), k).setUsage(THREE.DynamicDrawUsage),
        );
      for (const k in attributes) geometry.setAttribute(k, attributes[k]);
      ['aP', 'aQ', 'aC', 'aT'].forEach((k, j) => geometry.setAttribute(k, buffers[j]));
      geometry.index = index;
      geometry.instanceCount = 0;
      const mesh = new THREE.Mesh(
        geometry,
        ground.material(
          {
            vertexShader: LAND + VERTEX,
            fragmentShader: LAND + HEAD + (as === 'built' ? BUILT : clay ? CORAL : SOFT),
          },
          { side: THREE.DoubleSide },
          {
            SPAN: span.toFixed(6),
            SWAY: sway.toFixed(3),
            POLYP: '2.6',
            SILT: '.5',
            FOUL: '1.',
            ...(as === 'built' ? { BUILT: 1 } : clay ? { CLAY: 1 } : as === 'fan' ? { FAN: 1 } : {}),
            ...defines,
          },
        ),
      );
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      if (cast) ground.shadows?.cast(mesh, undefined, i === 0 && ground.high ? true : as !== 'built');
      this.kinds.push({ geometry, buffers });
    });
  }
  plant(all: Rooted[]) {
    this.all = all.slice(0, this.kind.room);
    this.seen.setScalar(NaN);
  }
  /** Choose what to draw from here. Nothing is done until the camera has moved or turned a little. */
  send() {
    const { position, matrixWorld } = this.ground.camera,
      e = matrixWorld.elements,
      { all, kinds, seen, faced, kind } = this;
    if (
      seen.distanceToSquared(position) < 1.4 &&
      faced.x * e[8] + faced.y * e[9] + faced.z * e[10] > 0.996 &&
      this.detail === this.ground.detail
    )
      return;
    seen.copy(position);
    faced.set(e[8], e[9], e[10]);
    this.detail = this.ground.detail;
    const flat = Math.hypot(e[8], e[10]) || 1,
      many = kinds.map(() => 0),
      close = kind.near * this.detail;
    all.forEach((p, n) => {
      const dx = p.x - position.x,
        dz = p.z - position.z,
        far = Math.hypot(dx, dz),
        most = Math.min(230, p.size * kind.reach) * (0.4 + 0.6 * this.detail);
      if (far > most) return;
      // Behind the camera, and too far off for its shadow to matter.
      if (far > (kind.wide ?? 24 + p.size * 2) && -(dx * e[8] + dz * e[10]) / flat < far * 0.25) return;
      const k = kinds.length > 1 && far > close ? 1 : 0,
        j = many[k]++,
        [a, b, c, t] = kinds[k].buffers,
        size = p.size * Math.min(1, (most - far) / (most * 0.12)); // shrinks away, and never pops
      a.setXYZW(j, p.x, p.z, p.turn, size);
      b.setXYZW(j, p.lean ?? 0, p.up ?? 0, (n * 0.618) % 1, 0);
      c.setXYZ(j, p.tint.r, p.tint.g, p.tint.b);
      t.setXYZ(j, p.trim.r, p.trim.g, p.trim.b);
    });
    kinds.forEach(({ geometry, buffers }, k) => {
      geometry.instanceCount = many[k];
      for (const b of buffers) b.needsUpdate = true;
    });
  }
}

// ---------------------------------------------------------------- soft shapes, one unit tall
function soft(p: number[], n: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
/** A sheet that bows a little, to carry the picture of a sea fan. */
export function fan(parts: number) {
  const g = new THREE.PlaneGeometry(1, 1, parts, parts).translate(0, 0.48, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.42 * p.getX(i) ** 2 + 0.05 * Math.sin(p.getY(i) * 5));
  g.computeVertexNormals();
  return g;
}
/** Ribbons that follow a line and twist as they go. */
function ribbons(
  many: number,
  parts: number,
  at: (k: number, t: number) => { x: number; y: number; z: number; wide: number; turn: number },
) {
  const p: number[] = [],
    n: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let k = 0; k < many; k++)
    for (let i = 0; i <= parts; i++) {
      const t = i / parts,
        { x, y, z, wide, turn } = at(k, t),
        c = Math.cos(turn),
        s = Math.sin(turn),
        o = p.length / 3;
      p.push(x - c * wide, y, z + s * wide, x + c * wide, y, z - s * wide);
      n.push(s, 0.25, c, s, 0.25, c);
      uv.push(0, t, 1, t);
      if (i < parts) index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  return soft(p, n, uv, index);
}
const odd = (k: number, seed: number) => {
  const s = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Giant weed: a few cords that climb toward the light, with long leaves all the way up. */
export function kelp(full: boolean) {
  const cords = full ? 4 : 3,
    leaves = full ? 26 : 11,
    cord = (k: number, t: number) => {
      const a = k * 2.1 + 0.4,
        r = 0.012 + 0.035 * t + 0.012 * Math.sin(t * 7 + k * 2);
      return { x: Math.cos(a + t * 1.2) * r, y: t * (0.78 + 0.22 * odd(k, 3)), z: Math.sin(a + t * 1.2) * r };
    };
  return ribbons(cords * (leaves + 1), full ? 6 : 3, (n, t) => {
    const k = n % cords,
      leaf = Math.floor(n / cords) - 1;
    if (leaf < 0) return { ...cord(k, t), wide: 0.0022 * (1.2 - t), turn: k };
    const root = cord(k, 0.08 + (0.92 * (leaf + odd(n, 1) * 0.7)) / leaves),
      a = leaf * 2.4 + k,
      long = 0.075 + 0.05 * odd(n, 2);
    return {
      x: root.x + Math.cos(a) * long * t * (1 - 0.25 * t),
      y: root.y + long * (0.55 * t - 0.75 * t * t) * (0.6 + odd(n, 4)),
      z: root.z + Math.sin(a) * long * t * (1 - 0.25 * t),
      wide: 0.0105 * Math.sin(Math.min(1, t * 1.02 + 0.06) * Math.PI) ** 0.7 + 0.0006,
      turn: -a + Math.PI / 2 + t * 1.3 * (odd(n, 5) - 0.3),
    };
  });
}
/** A tuft of sea grass. */
export const grass = (full: boolean) =>
  ribbons(full ? 22 : 9, full ? 5 : 3, (k, t) => {
    const a = k * 2.4,
      r = 0.05 + 0.32 * Math.sqrt(odd(k, 1)),
      tall = 0.45 + 0.55 * odd(k, 2),
      bow = 0.3 * t * t * (0.4 + odd(k, 6));
    return {
      x: Math.cos(a) * (r + bow),
      y: t * tall * (1 - 0.18 * t),
      z: Math.sin(a) * (r + bow),
      wide: (full ? 0.017 : 0.03) * (1 - t ** 3 * 0.85),
      turn: a * 1.7 + t * 1.4,
    };
  });
