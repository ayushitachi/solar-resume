// What fills the space between the trees on Taito: grass and reeds, light that falls through gaps in the canopy, and whatever
// the season puts in the air. All of it follows the visitor around, so a little goes a long way.
import * as THREE from 'three';
import type { Ground } from './ground';

const GRASS = {
  vertex: /* glsl */ `
attribute vec4 aS; attribute vec2 aSide; varying vec3 vC, vW, vN; varying float vUp;
void main(){
  vec2 c = cameraPosition.xz, q = (fract(aS.xy - c / REACH) - .5) * REACH + c; float away = distance(q, c), h = land(q), up = position.y; vec4 k = ink(q), s = seasonsAt(q);
  float reed = smoothstep(-.1, -.5, h) * step(-1.9, h), patchy = texture2D(uDetail, q * .021).r * .6 + texture2D(uDetail, q * .09).r * .4, room = smoothstep(REACH * .5, REACH * .30, away) * smoothstep(.40, .12, k.y) * smoothstep(1.2, 4., away) * mix(step(-.1, h), step(.35, aS.z), reed) * mix(smoothstep(.30, .56, patchy + aS.z * .16), 1., reed) * mix(1., step(aS.z, .16), s.z);
  float tall = mix(mix(.22, .78, aS.z * aS.z) * dot(s, vec4(.95, .8, 1.25, .8)) * (.45 + patchy), 1.5 + 1.5 * aS.z, reed) * room, a = aS.w * 6.283, bow = mix(1., .25, reed); mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 root = R * (position.xz * vec2(1.) * (1. + 1.7 * up * up * bow)), side = R * aSide; vec2 lean = WIND * (.10 + .10 * sin(uTime * 1.4 + q.x * .30 + q.y * .22)) + vec2(sin(uTime * 2.7 + aS.w * 50.), cos(uTime * 2.3 + aS.z * 50.)) * .035; vec2 stood = q - uGuest.xy; float near = length(stood) + .01; lean += stood / near * smoothstep(1.5, .3, near) * .9; // it parts round the visitor's legs
  vec3 p = vec3(root + side * .021 * (1. - up * .92) * (1. + reed) + lean * up * up * tall, up * tall * (1. - .16 * up * bow)).xzy; vW = vec3(q.x, max(h, -1.6) - .03, q.y) + p * step(.02, room); vUp = up; vN = normalize(vec3(side.y, .9, -side.x));
  vC = blend(s, mix(vec3(.050, .082, .020), vec3(.165, .205, .050), aS.z), mix(vec3(.165, .100, .036), vec3(.380, .270, .095), aS.z), vec3(.330, .270, .190), mix(vec3(.070, .125, .026), vec3(.215, .310, .070), aS.z)); vC = mix(vC, vec3(.26, .23, .11), reed * .6) * (.40 + .85 * up); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `varying vec3 vC, vW, vN; varying float vUp;
void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / max(dist, .001), n = normalize(vN); float s = sunOn(vW, vec3(0., 1., 0.), dist, 0.); vec3 c = vC * (SUNC * s * (.30 + .30 * max(dot(n, uSunDir), 0.) + .85 * pow(max(dot(rd, uSunDir), 0.), 3.) * vUp) + ambient(vec3(0., 1., 0.)) * (.35 + .65 * vUp) + lamps(vW, 0.)); gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};

const SHAFT = {
  vertex: /* glsl */ `
attribute vec4 aS; varying vec2 vQ; varying float vA, vSeed; varying vec3 vW;
void main(){ // Each one stands where the Sun really does reach the ground, and fades when the visitor leaves it behind.
  vec2 c = cameraPosition.xz, q = (fract(aS.xy - c / 210.) - .5) * 210. + c; vec3 base = vec3(q.x, land(q) - 1.5, q.y), side = normalize(cross(uSunDir, base + uSunDir * 20. - cameraPosition) + 1e-4); float away = distance(q, c), open = 0.; for (int i = 0; i < 5; i++) open += 1. - ink(q + vec2(float(i) - 2., mod(float(i) * 2., 5.) - 2.) * 1.1).x; open = smoothstep(.30, .85, open / 5.);
  vW = base + uSunDir * position.y * 58. + side * position.x * (2.2 + 4.5 * aS.z); vQ = position.xy; vSeed = aS.w; vA = open * smoothstep(10., 32., away) * smoothstep(104., 66., away) * (.72 + .28 * sin(uTime * .21 + aS.w * 40.)) * dot(seasonsAt(q), vec4(1., .95, .55, .8)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `varying vec2 vQ; varying float vA, vSeed; varying vec3 vW;
void main(){ float x = abs(vQ.x) * 2., ray = texture2D(uDetail, vec2(vQ.x * .22 + vSeed, uTime * .004 + vSeed * 3.)).r, dust = texture2D(uDetail, vec2(vQ.x * .5 + vSeed, vQ.y * 1.6 - uTime * .010)).r, a = smoothstep(1., .15, x) * smoothstep(0., .10, vQ.y) * smoothstep(1., .30, vQ.y) * smoothstep(.22, .75, ray) * (.55 + .7 * dust); vec3 rd = normalize(vW - cameraPosition); gl_FragColor = clean(SUNC * a * vA * (.026 + .060 * pow(max(dot(rd, uSunDir), 0.), 3.))); }`,
};

const AIR = {
  vertex: /* glsl */ `
uniform float uPx; attribute vec4 aS; varying vec4 vC; varying float vA, vLeaf, vTurn, vTip;
void main(){
  vec3 c = cameraPosition, box = vec3(64., 30., 64.), s = aS.xyz; float k = aS.w; vec4 y = uSeason; float fall = uTime * dot(y, vec4(.008, .050, .060, .034)) * (.7 + .6 * k), swing = dot(y, vec4(1.6, 2.6, .8, 1.8));
  vec3 q = s * box + vec3(sin(uTime * .7 + k * 40.) * swing + uTime * .8, -fall * box.y, cos(uTime * .6 + k * 70.) * swing), w = (fract((q - c) / box) - .5) * box + c; w.y = max(w.y, land(w.xz) + .1); vec4 m = viewMatrix * vec4(w, 1.); float dist = length(w - c), sun = mix(.35, 1., 1. - ink(w.xz).x), glow = pow(.5 + .5 * sin(uTime * (.6 + k) + k * 90.), 8.), leafy = step(.45, dot(y, vec4(0., 1., 0., .8))) * step(k, .55);
  vec3 air = SUNC * sun * (.05 + .26 * pow(max(dot(normalize(w - c), uSunDir), 0.), 4.)), leaf = mix(vec3(.50, .11, .03), vec3(.70, .42, .08), fract(k * 7.)) * (SUNC * sun * .35 + .3), petal = vec3(.8, .74, .72) * (SUNC * sun * .22 + .3); vC = vec4(yearly(mix(air, BEAM * 2.2 * glow, step(.8, k)), leaf, vec3(.72, .80, .95) * (.35 + SUNC * sun * .12), petal), leafy); vC = mix(vec4(yearly(vC.rgb, air, vC.rgb, air), 0.), vC, max(leafy, max(y.x, y.z)));
  float size = mix(dot(y, vec4(.045, .035, .075, .035)) * (.6 + .8 * k), dot(y, vec4(0., .19, 0., .085)), leafy) * (step(.8, k) * y.x * 1.2 + 1.), px = uPx * projectionMatrix[1][1] * size * 2. / max(-m.z, .1); gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.5, 40.); vA = min(1., px / 1.5) * smoothstep(1., 4., -m.z) * smoothstep(34., 24., dist); vLeaf = y.y * leafy; vTurn = uTime * (1. + 2. * k) + k * 60.; vTip = abs(sin(uTime * (1.7 + k * 2.) + k * 30.));
}`,
  fragment: /* glsl */ `varying vec4 vC; varying float vA, vLeaf, vTurn, vTip; uniform sampler2D uTwigs;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q), a = mix(exp(-d * d * 3.5), smoothstep(1., .7, d), vC.w) * smoothstep(1., .8, d); vec3 c = vC.rgb;
  if (vLeaf > .5){ q = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * q; q.x /= .30 + .70 * vTip; vec4 t = texture2D(uTwigs, (vec2(3., 1.) + clamp(q * .5 + .5, .02, .98)) * .25); a = step(max(abs(q.x), abs(q.y)), 1.) * smoothstep(.3, .6, t.a); c *= .5 + .7 * t.g; } // a leaf that turns as it falls
  gl_FragColor = vec4(clamp(c, 0., 40.), vC.w) * a * vA; }`,
};

/** A tuft of seven blades that arch outward, each in three pieces. */
function tuft(parts: number) {
  const p: number[] = [],
    side: number[] = [],
    index: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.898 + (i % 2) * 0.3,
      r = 0.07 + (i % 3) * 0.075,
      high = 0.72 + ((i * 5) % 7) * 0.047,
      n = p.length / 3;
    for (let k = 0; k <= parts; k++)
      for (const s of [-1, 1]) {
        p.push(Math.sin(a) * r, (k / parts) * high, Math.cos(a) * r);
        side.push(Math.cos(a + 0.7) * s, -Math.sin(a + 0.7) * s);
        if (k && s > 0) {
          const b = n + k * 2;
          index.push(b - 2, b - 1, b + 1, b - 2, b + 1, b);
        }
      }
  }
  const g = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2));
  g.setIndex(index);
  return g;
}

export function undergrowth(ground: Ground, LAND: string, R: () => number) {
  const { high, level } = ground,
    seeds = (n: number) => new Float32Array(n * 4).map(() => R()),
    add = (
      base: THREE.BufferGeometry,
      n: number,
      shader: { vertex: string; fragment: string },
      extra: THREE.ShaderMaterialParameters,
      defines = {},
    ) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
      g.setAttribute('aS', new THREE.InstancedBufferAttribute(seeds(n), 4));
      g.instanceCount = n;
      const m = new THREE.Mesh(
        g,
        ground.material(
          { vertexShader: LAND + shader.vertex, fragmentShader: LAND + shader.fragment },
          { side: THREE.DoubleSide, ...extra },
          defines,
        ),
      );
      m.frustumCulled = false;
      ground.scene.add(m);
      return m;
    };
  add(
    tuft(high ? 3 : 2),
    [2600, 5200, 15000][level],
    { ...GRASS, vertex: GRASS.vertex.replace('attribute', 'uniform vec3 uGuest; attribute') },
    {},
    { REACH: high ? '78.' : '46.' },
  );
  add(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), [14, 30, 80][level], SHAFT, {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }).renderOrder = 4;
  const n = [200, 380, 1000][level],
    dots = new THREE.Points(
      new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
        .setAttribute('aS', new THREE.BufferAttribute(seeds(n), 4)),
      ground.material(
        { vertexShader: LAND + AIR.vertex, fragmentShader: LAND + AIR.fragment },
        {
          transparent: true,
          depthWrite: false,
          // Dust and snow add light, while leaves cover what is behind them.
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        },
      ),
    );
  dots.frustumCulled = false;
  dots.renderOrder = 5;
  ground.scene.add(dots);
}
