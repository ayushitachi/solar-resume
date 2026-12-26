// The two stars. Their colour comes from their temperature, by the law every glowing body follows, so a dark spot is only
// a cooler place and the edge is only a higher, cooler layer.
import * as THREE from 'three';
import type { Shaded, Triple } from '../types';
import { NOISE } from './shaders';
import { direction } from './worlds';

const SUN_KELVIN = 5772;
/** Planck's law for red, green and blue light: the exponent is this over the temperature. */
const WAVES: Triple = [23587, 26160, 30942];
const REGIONS = 6; // the most groups of spots at once
const LOOPS = 7; // arches of hot gas over each group
const BENDS = 36; // pieces in each arch

/** How much of each colour a body gives off, next to one as hot as the Sun. */
const planck = (kelvin: number) =>
  WAVES.map((w) => Math.expm1(w / SUN_KELVIN) / Math.expm1(w / Math.max(kelvin, 900))) as Triple;

/**
 * The tint of a star's light. A heavier star burns hotter, so more gravity turns it from red through gold to white. Both the
 * temperature and the tint go further than they would in nature, so that the change can be seen.
 */
export function tint(mass: number, out: THREE.Vector3, strength = 1.8): THREE.Vector3 {
  const [r, g, b] = planck(SUN_KELVIN * Math.max(mass, 0.2) ** 0.9),
    bright = r * 0.3 + g * 0.55 + b * 0.15;
  return out.set((r / bright) ** strength, (g / bright) ** strength, (b / bright) ** strength);
}

const SURFACE = {
  vertexShader: /* glsl */ `
varying vec3 vN; varying vec3 vObj; varying vec3 vWorld;
void main(){ vObj = position; vN = normalize(transpose(inverse(mat3(modelMatrix))) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vN; varying vec3 vObj; varying vec3 vWorld;
uniform float uTime, uPower, uFlare, uBoil, uPoles; uniform vec3 uBase, uTint; uniform vec4 uRegion[${REGIONS}]; uniform vec3 uAlong[${REGIONS}];
// Hot gas rises in the middle of each cell, cools, and sinks along the dark lanes between them.
vec2 granules(vec3 p, float t){
  vec3 b = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
    vec3 g = vec3(x, y, z), h = hash33(b + g), r = g + .5 + .38 * sin(t * (.6 + h.zxy) + h * 6.2831853) - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; id = h.x; } else if (d < d2) d2 = d;
  }
  return vec2(smoothstep(.0, .42, sqrt(d2) - sqrt(d1)), id);
}
vec3 planck(float k){ vec3 w = vec3(${WAVES.map((w) => (w / SUN_KELVIN).toFixed(4)).join(', ')}); return (exp(w) - 1.) / (exp(w / max(k, .3)) - 1.); }
void main(){
  vec3 n = normalize(vObj); float px = length(fwidth(n));
  float mu = clamp(dot(normalize(vN), normalize(cameraPosition - vWorld)), 0., 1.);
  vec3 flow = vec3(vnoise(n * 5. + uTime * .05), vnoise(n * 5. + 17. - uTime * .04), vnoise(n * 5. + 41.)) - .5;
  float wide = fbm(n * 3.2 + flow * 1.6 + uTime * .012), web = 1. - abs(vnoise(n * 13. + flow * 3. + uTime * .03) * 2. - 1.), vein = 1. - abs(fbm(n * 6.5 + flow * 2.4 - uTime * .02) * 2. - 1.);
  // Each size of cell fades out before it gets too small to draw.
  float seen = clamp(.030 / px - .4, 0., 1.), k = .985 + ((wide - .49) * .70 + (web - .5) * .05) * uBoil - smoothstep(.86, 1., vein) * .09 * uBoil;
  vec2 big = granules(n * 27. + flow * 5., uTime * .32); k += ((big.x - .6) * .10 + (big.y - .5) * .07) * uBoil * seen;
#ifdef FINE
  float close = clamp(.010 / px - .4, 0., 1.);
  if (close > 0.){ vec2 fine = granules(n * 74. + flow * 9., uTime * .7); k += ((fine.x - .6) * .08 + (fine.y - .5) * .06) * uBoil * close; }
#endif
  // Groups of spots: strong magnetism stops the gas from rising, so it cools. Bright gas gathers round them.
  float dark = 0., bright = 0.;
  for (int i = 0; i < ${REGIONS}; i++){
    float s = uRegion[i].w; if (s < .02) continue;
    vec3 c = uRegion[i].xyz, d = n - c; if (dot(d, d) > .30) continue;
    vec2 q = vec2(dot(d, uAlong[i]), dot(d, cross(c, uAlong[i]))); float rag = (vnoise(n * 21. + float(i) * 9.) - .5) * .034 + (vnoise(n * 60.) - .5) * .014;
    float thread = .5 + .5 * sin(atan(q.y, q.x + .055 + 1e-4) * 34. + rag * 90.);
    float a = length(q + vec2(.078, 0.)) + rag, b = length((q - vec2(.088, .012)) * vec2(1., 1.25)) + rag * 1.3, e = length((q - vec2(.012, -.030)) * vec2(.8, 1.4)) + rag * 1.6;
    float A = .074 * s, B = .050 * s, E = .020 * s;
    float shade = max(max(smoothstep(A, A * .80, a) * (.40 + .16 * thread), smoothstep(B, B * .75, b) * .42), smoothstep(E, E * .4, e) * .45);
    shade = max(shade, max(smoothstep(A * .56, A * .42, a), smoothstep(B * .52, B * .34, b)));
    dark = max(dark, shade); bright += exp(-dot(q, q) * 70.) * s * web;
  }
  k += bright * .20 * (1.25 - mu); k *= 1. - .40 * dark;
  // A star that spins fast bulges at its middle, which sits further from the heat and glows cooler.
  k *= 1. - uPoles * (1. - n.y * n.y);
  vec3 col = uBase * uTint * planck(k);
  // Towards the edge we see only the upper layers, which are cooler, and blue light suffers most.
  col *= 1. - vec3(.52, .66, .80) * (1. - mu);
  col += vec3(1., .16, .07) * uTint * pow(1. - mu, 9.) * .55 * step(.9, uBoil);
  float dim = .10 + .90 * clamp(uPower, 0., 1.6);
  gl_FragColor = vec4(min(col * dim * (1. + uFlare * 1.6), vec3(30.)), 1.);
}`,
};

// Arches of gas held up by magnetism. Each is a ribbon that always faces the camera.
const ARCH = {
  vertexShader: /* glsl */ `
attribute vec3 aAt; attribute vec2 aArch; varying vec2 vAt; varying float vSeed; varying float vLight; varying float vLift;
uniform float uTime, uRadius, uFlare; uniform vec4 uRegion[${REGIONS}]; uniform vec3 uAlong[${REGIONS}]; uniform float uSpark[${REGIONS}];
float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
vec3 arch(float t, vec3 c, vec3 along, float seed, float s){
  vec3 side = cross(c, along); float fan = h(seed) - .5, tall = (.05 + .20 * h(seed + 3.) * h(seed + 5.)) * s * (1. + .10 * sin(uTime * .3 + seed * 9.));
  float w = (.060 + .055 * h(seed + 7.)) * s, x = -cos(t * 3.14159265) * w;
  vec3 foot = c + along * (x + .008) + side * (fan * .11 * s + sin(t * 3.14159265) * fan * tall * 1.5);
  return normalize(foot) * uRadius * (.996 + sin(t * 3.14159265) * tall);
}
void main(){
  int i = int(aArch.x); vec4 g = uRegion[i]; float s = g.w, seed = aArch.x * 17. + aArch.y * 3.1 + 1.;
  vec3 a = arch(aAt.x, g.xyz, uAlong[i], seed, s), b = arch(aAt.x + .012, g.xyz, uAlong[i], seed, s);
  vec4 A = modelViewMatrix * vec4(a, 1.), B = modelViewMatrix * vec4(b, 1.);
  vec2 way = B.xy / -B.z - A.xy / -A.z; way = length(way) > 1e-7 ? normalize(way) : vec2(1., 0.);
  A.xy += vec2(-way.y, way.x) * aAt.y * uRadius * (.007 + .005 * h(seed + 2.));
  vAt = aAt.xy; vSeed = seed; vLift = length(a) / uRadius - 1.; vLight = smoothstep(.15, .7, s) * (.45 + .9 * h(seed + 4.) + uSpark[i] * 3. + uFlare * 2.);
  gl_Position = s < .02 ? vec4(2., 2., 2., 1.) : projectionMatrix * A;
}`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec2 vAt; varying float vSeed; varying float vLight; varying float vLift; uniform float uTime, uPower; uniform vec3 uTint;
void main(){
  float across = 1. - vAt.y * vAt.y, run = vnoise(vec3(vAt.x * 9. - uTime * .55, vSeed, vAt.y * 1.5)) * .6 + vnoise(vec3(vAt.x * 26. - uTime * 1.1, vSeed * 2., vAt.y * 3.)) * .4;
  float a = across * across * smoothstep(.22, .78, run) * vLight * smoothstep(0., .02, vLift + .006);
  gl_FragColor = vec4(mix(vec3(1., .20, .055), vec3(1., .56, .22), run) * uTint * a * 1.5 * uPower, 1.);
}`,
};

// The air of a star, seen as a sheet that faces the camera: long streamers from the middle, fine plumes at the poles.
const CORONA = {
  vertexShader: /* glsl */ `
varying vec2 vP; uniform float uSize;
void main(){ vP = position.xy * uSize; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec2 vP; uniform float uTime, uSun, uPower, uFlare, uSize, uSquash; uniform vec3 uInner, uOuter, uTint;
void main(){
  float r = length(vP * vec2(1., 1. / uSquash)) / uSun; if (r < .94 || r > uSize / uSun * .5) discard;
  float a = max(r - 1., 0.); vec2 d = normalize(vP); float pole = d.y * d.y;
  // Streamers drift and bend as they leave.
  float bend = (vnoise(vec3(d * 1.6, a * 1.3 - uTime * .03)) - .5) * a * .9; d = vec2(d.x - d.y * bend, d.y + d.x * bend);
  float ray = fbm(vec3(d * 2.3, uTime * .018)), fine = fbm(vec3(d * 7., a * 1.4 - uTime * .05)), hair = vnoise(vec3(d * 46., a * .6 - uTime * .08));
  float stream = smoothstep(.36, .74, ray) * (1. - pole * .65);
  // Light scattered close in falls off steeply. The streamers thin out slowly.
  float near = .95 * exp(-a * 13.) + .30 / (1. + a * a * 34.) * (.35 + 1.3 * fine);
  float far = (.012 + .20 * stream * (.45 + .9 * fine + .25 * hair)) / (1. + a * a * 4.5);
  float fade = 1. - smoothstep(.30, 1., r * uSun / (uSize * .5));
  gl_FragColor = vec4((uInner * near + uOuter * far) * uTint * fade * fade * (.1 + .9 * uPower) * (1. + uFlare * 1.5), 1.);
}`,
};

interface Region {
  lat: number;
  lon: number;
  born: number;
  span: number;
  size: number;
}
interface Kind {
  radius: number;
  /** Colours of the surface, and of the air close to it and further out. */
  base: Triple;
  inner: Triple;
  outer: Triple;
  /** How strongly the gas boils, and how much cooler the middle is than the poles. */
  boil: number;
  poles: number;
  /** Its height next to its width. */
  squash: number;
  spots: boolean;
}
export const KINDS_OF_STAR = {
  /** Like our own Sun. */
  sun: {
    base: [2.25, 0.88, 0.19],
    inner: [1, 0.44, 0.13],
    outer: [1, 0.62, 0.34],
    boil: 1,
    poles: 0,
    squash: 1,
    spots: true,
  },
  /** Young, hot and spinning so fast that it is wider than it is tall, like Vega. */
  hot: {
    base: [1.5, 2.25, 4.8],
    inner: [0.4, 0.55, 1],
    outer: [0.5, 0.62, 1],
    boil: 0.24,
    poles: 0.15,
    squash: 0.88,
    spots: false,
  },
} satisfies Record<string, Omit<Kind, 'radius'>>;

const TURN = 0.022; // how fast the middle of the star goes round
/** The middle of a star turns faster than its poles. This is how far behind a latitude falls, as on the Sun. */
const drag = (lat: number) => TURN * 0.32 * Math.sin((lat * Math.PI) / 180) ** 2;

export class Star {
  readonly mesh: Shaded;
  readonly corona: Shaded;
  private regions: Region[] = [];
  private at = {
    uRegion: { value: Array.from({ length: REGIONS }, () => new THREE.Vector4(0, 1, 0, 0)) },
    uAlong: { value: Array.from({ length: REGIONS }, () => new THREE.Vector3(1, 0, 0)) },
    uSpark: { value: new Array<number>(REGIONS).fill(0) },
  };

  constructor(
    private kind: Kind,
    shared: { uTime: THREE.IUniform; uPower: THREE.IUniform; uFlare: THREE.IUniform; uTint: THREE.IUniform },
    fine: boolean,
  ) {
    const { radius } = kind;
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 96, 64),
      new THREE.ShaderMaterial({
        ...SURFACE,
        defines: fine ? { FINE: 1 } : {},
        uniforms: {
          ...shared,
          ...this.at,
          uBase: { value: new THREE.Vector3(...kind.base) },
          uBoil: { value: kind.boil },
          uPoles: { value: kind.poles },
        },
      }),
    );
    this.mesh.scale.y = kind.squash;
    this.corona = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        ...CORONA,
        uniforms: {
          ...shared,
          uInner: { value: new THREE.Vector3(...kind.inner) },
          uOuter: { value: new THREE.Vector3(...kind.outer) },
          uSun: { value: radius },
          uSquash: { value: kind.squash },
          uSize: { value: radius * 11 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.corona.frustumCulled = false;
    this.corona.renderOrder = 4;
    if (!kind.spots) return;
    this.mesh.add(this.arches(shared));
    for (let i = 0; i < REGIONS; i++) this.regions.push(this.birth(i, -i * 23));
  }
  private arches(shared: Record<string, THREE.IUniform>) {
    const at: number[] = [],
      arch: number[] = [],
      index: number[] = [];
    for (let i = 0; i < REGIONS; i++)
      for (let j = 0; j < LOOPS; j++)
        for (let s = 0; s <= BENDS; s++) {
          const n = at.length / 3;
          at.push(s / BENDS, -1, 0, s / BENDS, 1, 0);
          arch.push(i, j, i, j);
          if (s < BENDS) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('aArch', new THREE.Float32BufferAttribute(arch, 2));
    g.setIndex(index);
    const m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...ARCH,
        uniforms: { ...shared, ...this.at, uRadius: { value: this.kind.radius } },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    return m;
  }
  /** Spots come up in two bands, on either side of the middle, and never near the poles. */
  private birth(i: number, now: number): Region {
    return {
      lat: (i % 2 ? 1 : -1) * (9 + Math.random() * 21),
      lon: i * 137.5 + Math.random() * 40,
      born: now,
      span: 100 + Math.random() * 60,
      size: 0.65 + Math.random() * 0.75,
    };
  }
  /** Grow or shrink the star. Used while the timeline looks back at its youth. */
  resize(k: number) {
    this.mesh.scale.set(k, k * this.kind.squash, k);
    this.corona.material.uniforms.uSun.value = this.kind.radius * k;
    this.corona.material.uniforms.uSize.value = this.kind.radius * 11 * k;
  }
  update(now: number) {
    this.mesh.rotation.y = now * TURN;
    this.regions.forEach((r, i) => {
      let age = (now - r.born) / r.span;
      if (age > 1) {
        r = this.regions[i] = this.birth(i, now);
        age = 0;
      }
      const lon = r.lon - ((now - r.born) * drag(r.lat) * 180) / Math.PI,
        c = direction(r.lat, lon),
        // The leading spot of a pair sits a little nearer the middle, as it does on the Sun.
        along = direction(r.lat * 0.82, lon + 8)
          .addScaledVector(c, -direction(r.lat * 0.82, lon + 8).dot(c))
          .normalize(),
        size = r.size * THREE.MathUtils.smoothstep(age, 0, 0.16) * (1 - THREE.MathUtils.smoothstep(age, 0.7, 1));
      this.at.uRegion.value[i].set(c.x, c.y, c.z, size);
      this.at.uAlong.value[i].copy(along);
      // Now and then a group snaps and flares: up at once, then a slow fall.
      const beat = (now * 0.031 + i * 0.37) % 1;
      this.at.uSpark.value[i] = Math.min(1, beat * 40) * Math.exp(-beat * 14);
    });
  }
}
