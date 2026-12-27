// Long grass and flowers round someone who walks through Shigoto's meadows. They are planted again ahead as the visitor
// moves on. Nobody can see them from the air, so nothing is drawn then.
import * as THREE from 'three';
import type { Ground } from './ground';

const GRASS = {
  vertexShader: /* glsl */ `
attribute vec2 aI; varying vec3 vN, vW, vA; varying float vUp; uniform sampler2D uPlan;
void main(){ // position: x across a blade, y along it, z which blade. aI: which place in the square of places
  vec2 mid2 = cameraPosition.xz + vec2(-viewMatrix[0][2], -viewMatrix[2][2]) * FAR * .55, cell = floor(mid2 / GAP) + aI; vec3 h = hash33(vec3(cell, 2.)); vec2 p = (cell + h.xy) * GAP; gl_Position = vec4(0., 0., -9., 1.); vN = vW = vA = vec3(0.); vUp = 0.;
  float away = distance(p, mid2) / FAR; if (away > 1.) return; vec4 here = baked(p); if (here.x < mix(.9, 2.9, smoothstep(60., 100., p.x)) || here.y * here.y + here.z * here.z > .55) return;
  vec4 k4 = textureLod(uPlan, p / PLAN + .5, 0.), wide2 = textureLod(uDetail, p * .0041, 0.), broad = textureLod(uDetail, p * .017, 0.), mid = textureLod(uDetail, p * .083, 0.); if (k4.x > .26 + .25 * h.z || k4.y * .8 > h.z) return;
  float b = position.z, k = position.y, turn = b * 2.4 + h.x * 6.28, drift = smoothstep(.55, .72, textureLod(uDetail, p * .0088 + .37, 0.).r), bloom = step(b, .5) * step(1. - .10 - .55 * drift, h.y);
  float tall = mix(.28, .85, broad.r * .6 + mid.r * .5) * (.7 + .5 * fract(b * .61 + h.x)) * smoothstep(1., .72, away) * (1. + .35 * bloom), lean = .18 + .30 * fract(b * .37 + h.y); vec2 way = vec2(sin(turn), cos(turn)), side = vec2(way.y, -way.x);
  float gust = textureLod(uDetail, p * .011 - WIND * uTime * .035, 0.).r, blow = (gust - .32) * .75 + .05 * sin(uTime * 3.1 + h.x * 6. + p.x), w = .028 * (1. - k * .9); if (bloom > .5){ w = k < .85 ? .009 : k < .95 ? .062 + .03 * h.x : .030; side = mix(side, vec2(viewMatrix[0][0], viewMatrix[2][0]), .8); }
  vec2 off = way * (.34 * fract(b * .77 + h.y) + lean * tall * k * k * (1. - bloom)) + WIND * blow * tall * k * k + side * position.x * w * (1. + away); vW = vec3(p.x, here.x, p.y) + vec3(off.x, tall * k * (1. - .2 * lean * k), off.y);
  vN = normalize(vec3(way.x * -.3, .95, way.y * -.3)); vUp = k; float lush = smoothstep(.30, .72, wide2.r * .5 + broad.r * .5); vA = mix(vec3(.205, .245, .055), vec3(.095, .205, .040), lush) * (.8 + .45 * h.y);
  if (bloom > .5 && k > .85) vA = mix(mix(vec3(.62, .30, .62), vec3(.86, .66, .10), step(.5, broad.r + (h.z - .5) * .1)), vec3(.88, .86, .80), step(.58, wide2.r + (h.x - .5) * .2)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vN, vW, vA; varying float vUp;
void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); float sun = sunlit(vW, vec3(0., 1., 0.), dist), passing = vnoise(vec3(vW.xz * .0052 - uTime * vec2(.012, .008), 4.)); sun *= mix(.34, 1., smoothstep(.70, .52, passing));
  vec3 c = vA * (SUNC * max(dot(n, uSunDir), 0.) * sun * mix(.45, 1., vUp) + ambient(n) * mix(.55, 1., vUp)); c += vA * vec3(1.05, 1.1, .5) * SUNC * .30 * pow(max(dot(rd, uSunDir), 0.), 2.5) * sun * vUp; gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};

/** Plant it. Returns the mesh, so that it can be left out when the camera is high up. */
export function sward(ground: Ground, LAND: string, span: number) {
  const { level } = ground,
    far = [11, 17, 25][level],
    gap = [0.8, 0.72, 0.56][level],
    blades = [4, 5, 7][level],
    p: number[] = [],
    index: number[] = [],
    at: number[] = [];
  for (let b = 0; b < blades; b++) {
    // The first of each tuft may be a flower, and needs more points for its head.
    const rows = b ? [0, 0.62, 1] : [0, 0.5, 0.82, 0.92, 1];
    for (const [j, k] of rows.entries()) {
      const o = p.length / 3;
      p.push(-1, k, b, 1, k, b);
      if (j) index.push(o - 2, o - 1, o, o, o - 1, o + 1);
    }
  }
  const n = Math.ceil(far / gap);
  for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) if (Math.hypot(x, z) <= n) at.push(x, z);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setIndex(index);
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(at), 2));
  g.instanceCount = at.length / 2;
  const m = new THREE.Mesh(
    g,
    ground.material(
      { vertexShader: LAND + GRASS.vertexShader, fragmentShader: LAND + GRASS.fragmentShader },
      { side: THREE.DoubleSide },
      { FAR: far.toFixed(1), GAP: gap.toFixed(2), PLAN: span.toFixed(1) },
    ),
  );
  m.frustumCulled = false;
  ground.scene.add(m);
  return m;
}
