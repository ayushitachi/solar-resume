// What grows on Yachay, and the mist that drifts past it. Grass, barley and potatoes stand round whoever is looking, in
// the same fields that the floor draws, and are planted again ahead as the visitor moves on.
import * as THREE from 'three';
import type { Ground } from './ground';

const GRASS = {
  vertexShader: /* glsl */ `
attribute vec2 aI; varying vec3 vN, vW, vA; varying float vUp, vKind;
void main(){ // position: x across a blade, y along it, z which blade. aI: which place in the square of places
  vec2 mid2 = cameraPosition.xz + vec2(-viewMatrix[0][2], -viewMatrix[2][2]) * FAR * .55, cell = floor(mid2 / GAP) + aI; vec3 h = hash33(vec3(cell, 2.)); vec2 p = (cell + h.xy) * GAP; gl_Position = vec4(0., 0., -9., 1.); vN = vW = vA = vec3(0.); vUp = vKind = 0.;
  float away = distance(p, mid2) / FAR; if (away > 1.) return;
  vec2 q = p - PEAK_TOP; float t = atan(q.x, q.y), s = star(t), a = length(q) / s, hill = distance(p, PEAK_FIELD), other = distance(p, PEAK_OTHER), y; vec2 f = vec2(0., h.z); bool mine = a < 155.; float kind = 0.;
  if (!mine && hill > 56. && other > 24.) return;
  if (hill < 56. && (hill < 7.5 || abs(hill - 27.) < 1.7)) return;
  if (mine && other > 90.){
    if (a < 34.8 || min(abs(a - 65.), min(abs(a - 105.), abs(a - 146.))) < 1.5 || (abs(p.x) < 5.9 && q.y > 30.) || spur(t, a, p) > steps(a) - .3) return;
    f = field(p); if (f.x > .5){ float w = f.x > 1.5 ? 1.15 : .62; a = (floor(a / w) + .25 + (h.z - .5) * .16) * w; p = PEAK_TOP + q / length(q) * a * s; }
    if (wall(a + .3) + wall(a - .3) + wall(a) > 0. || abs(steps(a) - steps(a + .5)) > .01) return; y = steps(a);
  } else { if (hill < 50.) f = field(p); y = land(p); }
  kind = f.x; if (kind > 2.5) return; vec4 broad = texture2D(uDetail, p * .0052), mid = texture2D(uDetail, p * .037); if (kind < .5 && h.z > .80 + .6 * mid.r) return;
  float b = position.z, k = position.y, turn = b * 2.4 + h.x * 6.28, tall = kind < .5 ? mix(.16, .52, mid.r * h.y + .3 * step(.70, h.y) * h.x) : kind < 1.5 ? .78 + .22 * h.y : .34 + .14 * h.y, wide = kind < .5 ? .022 : kind < 1.5 ? .012 : .070, lean = (kind < .5 ? .30 : kind < 1.5 ? .12 : .85) + .25 * fract(b * .37 + h.y); tall *= smoothstep(1., .72, away) * (.75 + .5 * fract(b * .61 + h.x));
  vec2 way = vec2(sin(turn), cos(turn)), side = vec2(way.y, -way.x); float gust = texture2D(uDetail, p * .011 - WIND * uTime * .035).r, blow = (gust - .32) * .75 + .05 * sin(uTime * 3.1 + h.x * 6. + p.x);
  float w = kind < .5 ? wide * (1. - k * .9) : kind < 1.5 ? mix(wide, wide * 2.4, smoothstep(.62, .76, k)) * (1. - .85 * smoothstep(.88, 1., k)) : wide * sin(clamp(k * 1.05, .06, 1.) * 3.0);
  vec2 off = way * ((kind < .5 ? .30 : kind < 1.5 ? .20 : .06) * fract(b * .77 + h.y) + lean * tall * k * k) + WIND * blow * tall * k * k * (kind < 1.5 ? 1. : .3) + side * position.x * w * (1. + .5 * away * 2.); vW = vec3(p.x, y, p.y) + vec3(off.x, tall * k * (1. - .22 * lean * k), off.y);
  vN = normalize(vec3(way.x * -.35, .9, way.y * -.35) + vec3(side.x, 0., side.y) * position.x * .5); vUp = k; vKind = kind;
  vec3 g = mix(vec3(.125, .115, .052), vec3(.300, .235, .115), clamp(broad.r * .5 + mid.r * .55 - .02, 0., 1.)); g = mix(g, vec3(.115, .135, .045), smoothstep(.55, .8, broad.r) * .6);
  vA = kind < .5 ? g * (.75 + .5 * h.y) : kind < 1.5 ? mix(vec3(.21, .165, .060), vec3(.36, .255, .090), k) * (.86 + .28 * f.y) : mix(vec3(.048, .070, .028), vec3(.098, .132, .052), h.y) * (.86 + .28 * f.y); if (kind > 1.5 && b < .5 && h.y > .72 && k > .9) vA = vec3(.30, .17, .40);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vN, vW, vA; varying float vUp, vKind;
void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); float sun = sunlit(vW, vec3(0., 1., 0.), dist), lit = max(dot(n, uSunDir), 0.), ao = mix(vKind < .5 ? .75 : .35, 1., vUp); vec3 a = vA;
  vec3 c = a * (SUNC * lit * sun * mix(vKind < .5 ? .85 : .5, 1., vUp) + ambient(n) * ao); c += a * vec3(1.05, 1.1, .6) * SUNC * .30 * pow(max(dot(rd, uSunDir), 0.), 2.5) * sun * vUp; gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};
const MIST = {
  vertexShader: /* glsl */ `
attribute vec4 aS; varying vec2 vQ; varying vec3 vW; varying float vA, vSeed;
void main(){ // aS: where it starts out on the way round, how far out, how high, how big
  float t = aS.x + uTime * .006 * (1.2 - aS.w * .012), out2 = aS.y * star(t); vec3 at = vec3(PEAK_TOP.x + sin(t) * out2, aS.z + 3. * sin(uTime * .05 + aS.x * 7.), PEAK_TOP.y + cos(t) * out2); vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vQ = position.xy; vSeed = fract(aS.x * 3.7); vW = at + (right * position.x + up * position.y * .42) * aS.w; float d = distance(at, cameraPosition); vA = smoothstep(aS.w * .7, aS.w * 2.2, d) * (.55 + .45 * sin(uTime * .045 + aS.x * 11.)); gl_Position = vA < .01 ? vec4(0., 0., -9., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec2 vQ; varying vec3 vW; varying float vA, vSeed;
void main(){ float d = length(vQ); if (d > 1.) discard; vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 u = vQ * vec2(.10, .055) + vSeed * 9. - vec2(uTime * .0016, 0.); float k = texture2D(uDetail, u).r * .6 + texture2D(uDetail, u * 2.7 + uTime * .001).r * .4, foot = smoothstep(0., 7., vW.y - land(vW.xz)), a = smoothstep(.34, .78, k + (1. - d) * .42 - .16) * square(1. - d * d) * vA * .62 * foot; if (a < .004) discard;
  vec2 l = normalize((viewMatrix * vec4(uSunDir, 0.)).xy + 1e-4); vec3 c = mix(vec3(.50, .58, .70), vec3(1.0, .96, .89), clamp(.55 + .4 * dot(vQ, l) + (k - .5) * .9, 0., 1.)) + vec3(1., .8, .5) * pow(max(dot(rd, uSunDir), 0.), 6.) * .5; gl_FragColor = vec4(veil(c, rd, dist, vW.y) * a, a); }`,
};

/** Plant it all, and let the mist in. */
export function meadow(ground: Ground, LAND: string, random: () => number) {
  const { high } = ground,
    mesh = (g: THREE.BufferGeometry, part: typeof GRASS, more: THREE.MaterialParameters, defines = {}) => {
      const m = new THREE.Mesh(
        g,
        ground.material(
          { vertexShader: LAND + part.vertexShader, fragmentShader: LAND + part.fragmentShader },
          { side: THREE.DoubleSide, ...more },
          defines,
        ),
      );
      m.frustumCulled = false;
      ground.scene.add(m);
      return m;
    };
  const far = high ? 29 : 18,
    gap = high ? 0.52 : 0.8,
    blades = high ? 8 : 5,
    p: number[] = [],
    index: number[] = [],
    at: number[] = [];
  for (let b = 0; b < blades; b++) {
    const o = b * 7;
    for (const k of [0, 0.4, 0.75]) p.push(-1, k, b, 1, k, b);
    p.push(0, 1, b);
    index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5, o + 4, o + 5, o + 6);
  }
  const n = Math.ceil(far / gap);
  for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) if (Math.hypot(x, z) <= n) at.push(x, z);
  const tufts = new THREE.InstancedBufferGeometry();
  tufts.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(index);
  tufts.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(at), 2));
  tufts.instanceCount = at.length / 2;
  mesh(tufts, GRASS, {}, { FAR: far.toFixed(1), GAP: gap.toFixed(2) });

  const wisps: number[] = [];
  for (let i = 0, many = high ? 34 : 14; i < many; i++) {
    const low = random();
    wisps.push((i / many) * 6.283 + random() * 0.3, 172 + low * 90, 34 - low * 14 + random() * 14, 24 + random() * 30);
  }
  const quads = new THREE.InstancedBufferGeometry();
  quads
    .setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    .setIndex([0, 1, 2, 0, 2, 3]);
  quads.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(wisps), 4));
  quads.instanceCount = wisps.length / 4;
  mesh(quads, MIST, {
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  } as THREE.MaterialParameters).renderOrder = 5;
}
