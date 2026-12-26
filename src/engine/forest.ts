// Taito, the world of skills: one forest you can walk right around, with a season in each corner. Every giant tree is a
// skill, and light runs along the roots from one to the next. Four seasons means four kinds of tree, light and weather.
import * as THREE from 'three';
import type { Folk, View } from '../types';
import type { Ground, Landmark } from './ground';
import type { Life } from './life';
import { Crowd } from './crowd';
import { ball, box, build, C, house, lathe, rod, beast, type Piece } from './models';

/** How far the world reaches from its middle. Walk past this and you come back on the other side. */
export const RIM = 292;
/** Height of the levelled ground around each landmark. */
export const LEVEL = 3;
const SPAN = 700; // metres covered by the map of shadows and trails
const LAKE = { x: 14, z: -92, r: 30 };
const GIANT = 88; // height of a skill tree
const DECK = 9.4; // height of the platform around it

export type Trail = THREE.Vector2[];
export interface Layout {
  spots: Landmark[];
  views: View[];
  /** Where each country begins, and the middle of it. */
  gates: THREE.Vector2[];
  hearts: THREE.Vector2[];
  /** One trail through each country, then the paths that join them up. */
  trails: Trail[];
}

// Summer, autumn, winter, spring, going round clockwise from the north-west.
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How much of each season there is at a point. The shaders have the same sum in seasonsAt(). */
export function seasons(x: number, z: number): [number, number, number, number] {
  const e = smooth(x, -30, 30),
    s = smooth(z, -30, 30);
  return [(1 - e) * (1 - s), e * (1 - s), e * s, (1 - e) * s];
}

/** Work out where everything goes, given how many landmarks each country has. */
export function layout(countries: number[]): Layout {
  const out: Layout = { spots: [], views: [], gates: [], hearts: [], trails: [] },
    curve = (points: THREE.Vector2[]) => {
      const c = new THREE.SplineCurve(points);
      return c.getSpacedPoints(Math.ceil(c.getLength() / 3));
    };
  countries.forEach((n, c) => {
    const [cx, cz] = CORNERS[c],
      out1 = new THREE.Vector2(cx, cz).normalize(),
      side = new THREE.Vector2(-out1.y, out1.x),
      heart = out1.clone().multiplyScalar(n > 2 ? 162 : 142),
      gate = out1.clone().multiplyScalar(66);
    out.hearts.push(heart);
    out.gates.push(gate);
    const trail = [out1.clone().multiplyScalar(14), out1.clone().multiplyScalar(40), gate];
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2,
        p = heart
          .clone()
          .addScaledVector(side, k * 29)
          .addScaledVector(out1, (i % 2 ? 19 : -19) - Math.abs(k) * 7);
      out.spots.push({ x: p.x, z: p.y, top: LEVEL + DECK + 5 });
      // The trail passes in front of each tree, on the side nearest the middle of the world.
      trail.push(p.clone().addScaledVector(out1, -11).addScaledVector(side, -3));
    }
    out.trails.push(curve(trail));
  });
  const last = out.trails.map((t) => t[t.length - 1]);
  for (let i = 0; i < 4; i++) {
    const a = last[i],
      b = out.gates[(i + 1) % 4],
      m = a.clone().add(b).multiplyScalar(0.5).multiplyScalar(1.08);
    out.trails.push(curve([a, m, b]));
  }
  const at = out.hearts[0];
  out.views.push({ eye: new THREE.Vector3(at.x + 26, 17, at.y + 62), aim: new THREE.Vector3(at.x + 6, 15, at.y - 20) });
  for (const s of out.spots)
    out.views.push({
      eye: new THREE.Vector3(s.x + 9, LEVEL + 6, s.z + 34),
      aim: new THREE.Vector3(s.x, LEVEL + 12, s.z),
    });
  return out;
}

/** The part of the forest that every shader here can use. */
export const FOREST = /* glsl */ `
#if BIOME == 1
uniform vec4 uSeason; // summer, autumn, winter and spring, where the camera is
vec3 blend(vec4 s, vec3 a, vec3 b, vec3 c, vec3 d){ return a * s.x + b * s.y + c * s.z + d * s.w; }
vec3 yearly(vec3 a, vec3 b, vec3 c, vec3 d){ return blend(uSeason, a, b, c, d); }
vec3 sunlight(){ return yearly(vec3(3.5, 2.75, 1.55), vec3(3.5, 2.15, 1.25), vec3(2.0, 1.75, 2.15), vec3(3.3, 3.05, 2.5)); }
vec4 seasonsAt(vec2 p){
  if (min(abs(p.x), abs(p.y)) > 44.) return vec4(p.x < 0. ? 1. : 0., p.x > 0. ? 1. : 0., p.x > 0. ? 1. : 0., p.x < 0. ? 1. : 0.) * (p.y < 0. ? vec4(1., 1., 0., 0.) : vec4(0., 0., 1., 1.)); // well inside one season
  float w = (vnoise(vec3(p * .024, 3.)) - .5) * 44., v = (vnoise(vec3(p * .024, 8.)) - .5) * 44., e = smoothstep(-22., 22., p.x + w), s = smoothstep(-22., 22., p.y + v);
  return vec4((1. - e) * (1. - s), e * (1. - s), e * s, (1. - e) * s);
}
float woodland(vec2 p){
  float r = length(p), h = vnoise(vec3(p * .0125, 1.)) * 17. + vnoise(vec3(p * .037, 4.)) * 5. - 5.; h += smoothstep(210., 420., r) * vnoise(vec3(p * .009, 9.)) * 46.;
  h = mix(2.4, h, smoothstep(26., 62., r)); // the village green
  return mix(-4.5, max(h, 1.), smoothstep(${(LAKE.r * 0.55).toFixed(1)}, ${(LAKE.r * 1.35).toFixed(1)}, length((p - vec2(${LAKE.x}., ${LAKE.z}.)) * vec2(.72, 1.1)) + (vnoise(vec3(p * .05, 6.)) - .5) * 14.));
}
// Shadows, trails, distance along a trail, and the shade of crowns, seen from above.
uniform sampler2D uInk;
vec4 ink(vec2 p){ vec2 q = p / ${SPAN}. + .5; return any(greaterThan(abs(q - .5), vec2(.498))) ? vec4(0.) : textureLod(uInk, q, 0.); }
float lit(vec2 p){ vec4 k = ink(p); return 1. - .74 * max(k.x, k.w); }
#endif
`;

export const FOREST_FLOOR = /* glsl */ `
#if BIOME == 1
vec3 forestFloor(vec2 p, vec3 n, vec3 rd, float h0, float light, float close, float dist){
  vec4 k = ink(p), s = seasonsAt(p); vec3 sky = haze(vec3(0., 1., 0.)), low = haze(normalize(vec3(rd.x, .12, rd.z))), sun = sunlight();
  if (h0 < SEA){ // the lake
    vec3 w = normalize(vec3((vnoise(vec3(p * .7, uTime * .35)) - .5) * .05, 1., (vnoise(vec3(p * 1.1, uTime * .4 + 5.)) - .5) * .05)), r = reflect(rd, w); r.y = abs(r.y) + .01; r = normalize(r);
    float trunks = smoothstep(.50, .74, vnoise(vec3(atan(r.x, -r.z) * 46., 2., 1.))) * smoothstep(.42, .05, r.y), fr = .10 + .90 * pow(1. - min(max(dot(w, -rd), 0.), 1.), 4.);
    return mix(vec3(.012, .030, .028), haze(r) * (1. - .72 * trunks), fr) + sun * pow(max(dot(r, uSunDir), 0.), 220.) * 2. + low * .35 * smoothstep(-1.5, -.8, h0) * step(.55, vnoise(vec3(p * 1.4, uTime * .3)));
  }
  float a = vnoise(vec3(p * .16, 1.)), b = vnoise(vec3(p * 1.3, 2.)), f = close > .05 ? mix(.5, vnoise(vec3(p * 6.5, 3.)), smoothstep(.05, .15, close)) : .5, t = a * .5 + b * .3 + f * .2; vec2 u = p * 4.6 + vec2(b, a) * 3., v = fract(u) - .5; vec3 leaf = hash33(vec3(floor(u), 2.)); float an = leaf.z * 6.28; v = mat2(cos(an), sin(an), -sin(an), cos(an)) * v; float blade = smoothstep(.50, .34, length(v * vec2(1., 1.9)));
  vec3 moss = mix(vec3(.030, .060, .014), vec3(.155, .225, .045), t), fresh = mix(vec3(.050, .095, .022), vec3(.215, .315, .080), t);
  vec3 litter = mix(vec3(.21, .085, .032), vec3(.46, .21, .055), t) * (.75 + .5 * f), fallen = mix(vec3(.66, .11, .03), vec3(.86, .46, .06), leaf.x) * (.7 + .5 * leaf.y); litter = mix(litter, fallen, .30 + .70 * blade * close * step(.42, fract(leaf.y * 7.3)));
  vec3 snow = mix(vec3(.44, .52, .70), vec3(.70, .76, .88), t); fresh = mix(fresh, vec3(.80, .82, .74), smoothstep(.62, .75, a) * step(.72, leaf.x) * smoothstep(.30, .16, length(v)) * close); // wood anemones
  vec3 g = blend(s, moss, litter, snow, fresh), dirt = mix(vec3(.105, .070, .042), vec3(.21, .15, .095), b); dirt = mix(dirt, snow * .72, s.z * .75);
  float trail = smoothstep(.10, .62, k.y + (f - .5) * .22); g = mix(g, dirt, trail * .85);
  g = mix(g, g * .55, smoothstep(.6, -.7, h0)); // a wet shore
  float shade = 1. - .80 * max(k.x, k.w * (.55 + .6 * b)); vec3 c = g * (sun * light * shade * 1.05 + sky * 2.1 * (.6 + .4 * n.y) * (1. - .35 * k.w) + low * .55);
  c += vec3(.5, .62, .9) * step(.992, leaf.z) * s.z * close * light * shade * 1.6; // glints in the snow
  // What the forest knows runs along the roots.
  float d = (1. - k.y) * 3.2, w = .10 + dist * .0018, run = fract((k.z - uTime * 11.) / 46.), pulse = pow(max(run, 0.), 12.) + pow(max(run, 0.), 3.) * .09; vec3 beam = blend(s, vec3(.42, 1., .55), vec3(1., .66, .24), vec3(.45, .80, 1.), vec3(.95, 1., .45));
  if (k.y > .02) c += beam * (exp(-d * d / (w * w * 3.)) * (pulse * 7. + .16) + exp(-d * 1.5) * pulse * .6);
  return c;
}
#endif
`;

const TREE = {
  vertex: /* glsl */ `
attribute vec2 aR; attribute vec4 aA, aB, aK; attribute vec3 aC; varying vec3 vN, vW, vP, vC; varying vec4 vK; varying float vRole, vNear;
void main(){ // aA: place and turn. aB: height, girth, spread and tone. aK: kind of bark, snow, glow and height above the ground.
  float c = cos(aA.w), s = sin(aA.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 q = position, m = normal; float wide = aR.x > .5 ? aB.z : aB.y; vRole = aR.x;
  vNear = abs(aK.x - 2.) < .5 ? smoothstep(5., 8.5, distance(cameraPosition.xz, aA.xz)) : 1.; // a spruce reaches the ground, so one beside the camera fades away whole
  if (aR.x > .5){ float b = vnoise(q * 7. + aB.w * 31.) - .5; q += normalize(m + .001) * b * .16; }
  q *= vec3(wide, aB.x, wide); m = normalize(m / vec3(wide, aB.x * .6, wide)); vec3 at = vec3(aA.x, land(aA.xz) - .35, aA.z);
  q.xz += vec2(sin(uTime * .7 + aB.w * 30.), cos(uTime * .6 + aB.w * 50.)) * q.y * position.y * .006;
  vN = R * m; vP = vec3(q.x, q.y, q.z); vC = aC; vK = vec4(aK.xyz, aB.w); vW = at + R * q; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `
varying vec3 vN, vW, vP, vC; varying vec4 vK; varying float vRole, vNear;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN + vec3(0., 1e-4, 0.)), sun = sunlight(), c; if (dot(n, rd) > 0.) n = -n; float face = max(dot(n, -rd), 0.), rim = 1. - face, back = pow(max(dot(rd, uSunDir), 0.), 4.);
  if (vNear < 1. && vNear <= fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))))) discard;
  if (vRole > .5){ // leaves
    if (abs(vK.x - 2.) > .5 && dist < 5. + 3. * vnoise(vW * 3.)) discard; // never in the visitor's face
    float d = vnoise(vW * .8 + vK.w * 40.) * .42 + vnoise(vW * 2.9) * .58; if (dist < 230. && d < .24 + .50 * rim * rim) discard; d = mix(d, .5, smoothstep(60., 200., dist));
    float wrap = .5 + .5 * dot(n, uSunDir), top = .5 + .5 * n.y; c = vC * (.55 + .9 * d); c = mix(c, vec3(.78, .85, .96), smoothstep(.30, .62, top + (d - .5) * .6) * vK.y);
    c = c * (sun * (.10 + .62 * wrap * wrap) + haze(vec3(0., 1., 0.)) * (.8 + .9 * top)) + vC * sun * back * (.25 + rim) * .75;
  } else { // bark
    float y = vP.y, f = vnoise(vec3(vW.xz * 2.3, vW.y * .42)), g = vnoise(vec3(vW.xz * 6., vW.y * 1.6)); vec3 a = mix(vec3(.050, .036, .028), vec3(.165, .110, .075), f * .6 + g * .4);
    if (vK.x < .5) a = mix(a, vec3(.46, .185, .070) * (.45 + .8 * f), smoothstep(8., 20., y)); // a pine turns copper as it climbs
    else if (vK.x < 1.5) a = mix(vec3(.62, .59, .53) * (.7 + .4 * g), vec3(.045, .04, .038), max(smoothstep(.60, .70, vnoise(vec3(vW.xz * 1.1, vW.y * 2.6))), smoothstep(2.6, .4, y + f * 1.5) * .85)); // a birch
    else if (vK.x > 2.5) a = mix(a * 1.25, vC * .30, smoothstep(.55, .8, vnoise(vW * .5)) * .35 * smoothstep(20., 0., y)); // a giant, mossy at the foot
    a = mix(a, vec3(.72, .79, .92), vK.y * smoothstep(.50, .72, n.y * .6 + f * .55 + .18 * dot(n.xz, vec2(-.8, .6))));
    float open = lit(vW.xz + uSunDir.xz * 2.); c = a * (sun * max(dot(n, uSunDir), 0.) * mix(open, 1., smoothstep(6., 34., y)) + haze(vec3(0., 1., 0.)) * 1.9 * (.6 + .4 * n.y) + haze(normalize(vec3(rd.x, .1, rd.z))) * .55);
    c += haze(normalize(vec3(rd.x, .1, rd.z))) * rim * rim * rim * .35;
    if (vK.x > 2.5){ // sap rises in the giants, and people live inside them
      float v = 1. - abs(vnoise(vec3(vW.xz * .55, vW.y * .10 + vK.w * 9.)) * 2. - 1.), rise = pow(.5 + .5 * sin(y * .15 - uTime * 1.1 + vK.w * 9.), 5.); c += vK.z * mix(vC, vec3(1.), .18) * pow(max(v, 0.), 18.) * (.30 + 3.2 * rise) * smoothstep(74., 30., y);
      float ang = atan(vP.x, vP.z); vec2 cell = vec2(ang * 3.2, (y - 14.) / 4.4), id = floor(cell), w = abs(fract(cell) - .5); float here = step(.62, hash13(vec3(id, floor(vK.w * 99.)))) * step(0., id.y) * step(id.y, 6.);
      c = mix(c, vec3(1., .60, .24) * (2.1 + .3 * sin(uTime * 2. + id.x * 9.)), here * smoothstep(.17, .13, w.x) * smoothstep(.21, .17, w.y + w.x * w.x * 1.6));
    }
  }
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`,
};

// Grass, ferns and snow-bent stalks. One small patch of them follows the visitor around.
const GRASS = {
  vertex: /* glsl */ `
attribute vec4 aS; varying vec3 vC, vW; varying float vUp;
void main(){
  vec2 c = cameraPosition.xz, q = (fract(aS.xy - c / REACH) - .5) * REACH + c; float away = distance(q, c), h = land(q); vec4 k = ink(q), s = seasonsAt(q); float room = smoothstep(REACH * .5, REACH * .32, away) * smoothstep(.42, .10, k.y) * step(-.4, h) * smoothstep(2.5, 6.5, away) * mix(1., step(aS.z, .10), s.z);
  float tall = mix(.30, .95, aS.z * aS.z) * room * dot(s, vec4(1., .62, .55, .85)) * (.5 + .9 * vnoise(vec3(q * .12, 5.))), a = aS.w * 6.283, up = position.y; vec3 p = vec3(position.x * (.6 + .6 * room), up * tall, position.z + up * up * .30 * tall);
  p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; p.xz += up * up * tall * vec2(sin(uTime * 1.3 + q.x * .35), cos(uTime * 1.1 + q.y * .30)) * .11; vW = vec3(q.x, h - .05, q.y) + p * step(.02, room); vUp = up;
  vec3 g = blend(s, mix(vec3(.045, .10, .02), vec3(.20, .30, .06), aS.z), mix(vec3(.26, .12, .03), vec3(.55, .34, .08), aS.z), vec3(.34, .33, .34), mix(vec3(.08, .15, .03), vec3(.30, .42, .11), aS.z));
  vC = g * (sunlight() * .50 * lit(q) + haze(vec3(0., 1., 0.)) * 2.) * (.35 + .75 * up); vC = mix(vC, vC + vec3(.5, .48, .42) * lit(q), step(.90, aS.w) * step(.9, up) * s.w); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `varying vec3 vC, vW; varying float vUp; void main(){ vec3 to = vW - cameraPosition; float d = length(to); vec3 rd = to / max(d, .001); gl_FragColor = vec4(veil(vC + vC * pow(max(dot(rd, uSunDir), 0.), 4.) * vUp * 1.4, rd, d, vW.y), 1.); }`,
};

// Light falling between the crowns.
const SHAFT = {
  vertex: /* glsl */ `
attribute vec4 aS; varying vec2 vQ; varying float vA, vSeed;
void main(){
  vec2 c = cameraPosition.xz, q = (fract(aS.xy - c / 190.) - .5) * 190. + c; vec3 base = vec3(q.x, land(q) - 1., q.y), up = uSunDir, side = normalize(cross(up, base + up * 20. - cameraPosition) + 1e-4); float away = distance(q, c);
  vec3 w = base + up * position.y * 62. + side * position.x * (2.4 + 5. * aS.z); vQ = position.xy; vSeed = aS.w; vA = smoothstep(14., 40., away) * smoothstep(95., 62., away) * (.5 + .5 * sin(uTime * .23 + aS.w * 40.)) * dot(seasonsAt(q), vec4(1., .85, .30, .6)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`,
  fragment: /* glsl */ `varying vec2 vQ; varying float vA, vSeed; void main(){ float x = abs(vQ.x) * 2., a = smoothstep(1., .1, x) * smoothstep(0., .10, vQ.y) * smoothstep(1., .45, vQ.y) * (.45 + .55 * vnoise(vec3(vQ.x * 7., uTime * .12, vSeed * 30.))); gl_FragColor = vec4(sunlight() * a * vA * .105, 1.); }`,
};

// Pollen and fireflies, falling leaves, snow and blossom, whichever the season brings.
const AIR = {
  vertex: /* glsl */ `
uniform float uPx; attribute vec4 aS; varying vec4 vC; varying float vA;
void main(){
  vec3 c = cameraPosition, box = vec3(64., 30., 64.), s = aS.xyz; float k = aS.w; vec4 y = uSeason; float fall = uTime * dot(y, vec4(.010, .058, .075, .034)) * (.7 + .6 * k), swing = dot(y, vec4(1.6, 2.6, .8, 1.8));
  vec3 q = s * box + vec3(sin(uTime * .7 + k * 40.) * swing + uTime * .8, -fall * box.y, cos(uTime * .6 + k * 70.) * swing); vec3 w = (fract((q - c) / box) - .5) * box + c; float ground = land(w.xz); w.y = max(w.y, ground + .1);
  float glow = pow(.5 + .5 * sin(uTime * (.8 + k) + k * 90.), 6.); vec3 leaf = mix(vec3(.95, .20, .04), vec3(1., .62, .10), fract(k * 7.));
  vC = vec4(yearly(mix(vec3(.75, 1., .35), vec3(1., .85, .45), k) * (.10 + 1.2 * glow), leaf * .75, vec3(.80, .88, 1.) * .60, vec3(1., .88, .90) * .55), dot(y, vec4(0., 1., .15, .6))); float size = dot(y, vec4(.10, .17, .09, .11)) * (.7 + .6 * k);
  vec4 m = viewMatrix * vec4(w, 1.); float px = uPx * projectionMatrix[1][1] * size * 2. / max(-m.z, .1); gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.5, 34.); vA = min(1., px / 1.5) * smoothstep(1., 4., -m.z) * smoothstep(34., 24., length(w - c)); vC.rgb *= .75 + .25 * sin(uTime * 3. + k * 60.);
}`,
  fragment: /* glsl */ `varying vec4 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb, vC.w) * vA * mix(exp(-d * d * 4.), 1., vC.w * .7) * smoothstep(1., .75, d); }`,
};

// Shadows and trails are drawn once, from above, into a texture.
const STAMP = {
  vertexShader: /* glsl */ `attribute vec4 aV; varying vec4 vV; void main(){ vV = aV; gl_Position = vec4(position.x / ${SPAN / 2}., position.z / ${SPAN / 2}., 0., 1.); }`,
  fragmentShader: /* glsl */ `
varying vec4 vV; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 4375.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1.)), f.x), f.y); }
void main(){
  if (vV.w < .5) gl_FragColor = vec4(smoothstep(1., .55, abs(vV.x)) * smoothstep(1., .25, vV.y) * vV.z, 0., 0., 0.); // a trunk's shadow
  else if (vV.w < 1.5) gl_FragColor = vec4(0., max(1. - abs(vV.x), 0.) * mix(1., .6, vV.z), vV.y * (1. - vV.z), 0.); // a trail, or a path between trails
  else { float d = length(vV.xy); gl_FragColor = vec4(0., 0., 0., smoothstep(1., .55, d + (vn(vV.xy * 5. + vV.z * 40.) - .5) * .7) * .72); } // a crown
}`,
};

const chunkSize = 100;
type Kind = 'pine' | 'birch' | 'spruce' | 'giant' | 'bush';
interface Tree {
  x: number;
  z: number;
  kind: Kind;
  height: number;
  girth: number;
  spread: number;
  turn: number;
  tone: number;
  snow: number;
  leaf: THREE.Color;
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BARK = 0,
  LEAF = 1;
const puff = (x: number, y: number, z: number, r: number, flat: number, fine: boolean): Piece => {
  const g = new THREE.IcosahedronGeometry(1, fine ? 1 : 0);
  g.setAttribute('normal', g.attributes.position.clone());
  return [g.scale(r, r * flat, r).translate(x, y, z), LEAF];
};
/** One unit tall. Bark is one unit in radius at the foot and leaves about one across, and each is scaled by itself. */
function treeModel(kind: Kind, fine: boolean): THREE.BufferGeometry {
  const out: Piece[] = [],
    sides = kind === 'giant' ? (fine ? 22 : 11) : fine ? 9 : 5,
    trunk = (points: number[][]) => {
      const g = lathe(points, sides);
      if (kind === 'giant') {
        // roots stand out from the foot like buttresses
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const y = p.getY(i),
            a = Math.atan2(p.getX(i), p.getZ(i)),
            k = 1 + Math.exp(-y * 26) * (0.42 * Math.cos(a * 5 + 1) + 0.2 * Math.cos(a * 3));
          p.setX(i, p.getX(i) * k);
          p.setZ(i, p.getZ(i) * k);
        }
        g.computeVertexNormals();
      }
      out.push([g, BARK]);
    };
  const ring = (n: number, r: number, y: number, size: number, flat: number, off = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + off;
      out.push(puff(Math.cos(a) * r, y + Math.sin(i * 2.4 + off) * 0.03, Math.sin(a) * r, size, flat, fine));
    }
  };
  if (kind === 'bush') {
    ring(3, 0.4, 0.34, 0.5, 0.8);
    out.push(puff(0.1, 0.62, 0, 0.46, 0.8, fine));
  } else if (kind === 'pine') {
    trunk([
      [1.5, 0],
      [1.05, 0.03],
      [0.8, 0.4],
      [0.5, 0.8],
      [0.15, 0.95],
    ]);
    ring(3, 0.42, 0.72, 0.4, 0.16);
    ring(4, 0.36, 0.83, 0.42, 0.17, 1);
    out.push(puff(0, 0.94, 0, 0.44, 0.17, fine));
  } else if (kind === 'birch') {
    trunk([
      [1.35, 0],
      [1, 0.03],
      [0.75, 0.45],
      [0.3, 0.9],
    ]);
    ring(4, 0.42, 0.5, 0.42, 0.27);
    ring(4, 0.36, 0.68, 0.46, 0.27, 0.8);
    ring(2, 0.18, 0.84, 0.4, 0.27, 2);
  } else if (kind === 'spruce') {
    trunk([
      [1.3, 0],
      [1, 0.05],
      [0.3, 0.9],
    ]);
    const tiers = fine ? 8 : 5;
    for (let i = 0; i < tiers; i++) {
      const k = i / tiers,
        r = 1.02 * (1 - k) ** 0.85 + 0.1,
        g = new THREE.ConeGeometry(r, (0.27 - k * 0.09) * (fine ? 1 : 1.3), fine ? 11 : 8, 1, true);
      out.push([g.translate(0, 0.17 + k * 0.76, 0), LEAF]);
    }
  } else {
    trunk([
      [1.75, 0],
      [1.35, 0.015],
      [1.08, 0.05],
      [0.95, 0.12],
      [0.84, 0.35],
      [0.66, 0.62],
      [0.3, 0.9],
    ]);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        y = 0.47 + i * 0.04;
      out.push([rod(V(0, y, 0), V(Math.cos(a) * 4.6, y + 0.13, Math.sin(a) * 4.6), 0.028, 0.012, 5), BARK]);
    }
    ring(6, 0.62, 0.62, 0.42, 0.18);
    ring(6, 0.46, 0.74, 0.44, 0.2, 0.5);
    ring(4, 0.24, 0.87, 0.42, 0.2, 1);
  }
  // Limbs are thin in height as well as width once the tree is stretched, so they need no other care.
  return build(...out);
}

/** The platform that neighbours have built around a giant, with a stair winding up to it. */
function deck() {
  const out: Piece[] = [],
    r = 9.2,
    ring = new THREE.RingGeometry(3.6, r, 28, 1).rotateX(-Math.PI / 2);
  const WOOD = 0,
    LIGHT = 3,
    DARK = 5;
  out.push(
    [ring.clone().translate(0, DECK, 0), 2],
    [ring.translate(0, DECK - 0.35, 0), DARK],
    [new THREE.CylinderGeometry(r, r, 0.35, 28, 1, true).translate(0, DECK - 0.17, 0), WOOD],
  );
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283,
      p = V(Math.sin(a) * (r - 0.2), DECK, Math.cos(a) * (r - 0.2)),
      b = (i / 14) * 6.283 + 6.283 / 14,
      q = V(Math.sin(b) * (r - 0.2), DECK, Math.cos(b) * (r - 0.2));
    out.push([rod(p, p.clone().setY(DECK + 1.5), 0.09), WOOD]);
    out.push([rod(p.clone().setY(DECK + 1.4), q.clone().setY(DECK + 1.4), 0.06), WOOD]);
    out.push([rod(p.clone().setY(DECK - 0.3), V(p.x * 0.42, DECK - 5, p.z * 0.42), 0.16, 0.12), WOOD]);
    if (i % 2) out.push([ball(0.26, 0.34, 0.26, p.x, DECK + 1.95, p.z, 7), LIGHT]);
  }
  for (let i = 0; i < 26; i++) {
    const k = i / 26,
      a = k * 5.2 + 0.4;
    out.push([
      box(2.5, 0.16, 0.95)
        .rotateY(a - Math.PI / 2)
        .translate(Math.sin(a) * (7.4 - k * 0.5), 0.4 + k * (DECK - 0.4), Math.cos(a) * (7.4 - k * 0.5)),
      WOOD,
    ]);
    if (i % 6 === 2)
      out.push([ball(0.17, 0.22, 0.17, Math.sin(a) * 8.6, 1.6 + k * (DECK - 0.4), Math.cos(a) * 8.6, 6), LIGHT]);
  }
  return build(...out);
}

type Solid = [x: number, z: number, r: number];
/** Where things stand, sorted into squares so that finding what is nearby is quick. */
export class Solids {
  private cells = new Map<number, Solid[]>();
  private key = (x: number, z: number) => Math.floor(x / 14) * 4096 + Math.floor(z / 14);
  put(x: number, z: number, r: number) {
    const reach = r + 1.5,
      seen = new Set<number>();
    for (let a = x - reach; a < x + reach + 14; a += 14)
      for (let b = z - reach; b < z + reach + 14; b += 14)
        seen.add(this.key(Math.min(a, x + reach), Math.min(b, z + reach)));
    for (const k of seen) {
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k)!.push([x, z, r]);
    }
  }
  /** Push a circle out of whatever it overlaps. */
  clear(p: { x: number; z: number }, room: number): boolean {
    let hit = false;
    for (const [x, z, r] of this.cells.get(this.key(p.x, p.z)) ?? []) {
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz) || 0.001,
        gap = r + room;
      if (d < gap) {
        p.x = x + (dx / d) * gap;
        p.z = z + (dz / d) * gap;
        hit = true;
      }
    }
    return hit;
  }
  inside(x: number, z: number, room: number): boolean {
    return (this.cells.get(this.key(x, z)) ?? []).some(([a, b, r]) => Math.hypot(x - a, z - b) < r + room);
  }
}

const MAP = 512; // points each way in the copy of the ground that people walk on
export class Forest {
  readonly solids = new Solids();
  readonly plot: Layout;
  crowd!: Crowd;
  private R: () => number;
  private trees: Tree[] = [];
  private ink: THREE.WebGLRenderTarget;
  private inkScene = new THREE.Scene();
  private heights?: Float32Array;
  private stands: {
    mesh: THREE.Mesh;
    near: THREE.InstancedBufferGeometry;
    far: THREE.InstancedBufferGeometry;
    x: number;
    z: number;
    bush: boolean;
  }[] = [];
  private homes: { x: number; z: number; country: number }[] = [];

  constructor(
    private ground: Ground,
    private LAND: string,
  ) {
    this.plot = ground.plot!;
    this.R = ground.random;
    const size = ground.high ? 2048 : 1024;
    this.ink = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
    Object.assign(ground.uniforms, {
      uSeason: { value: new THREE.Vector4(1, 0, 0, 0) },
      uInk: { value: this.ink.texture },
      uPx: { value: 400 },
    });
    this.settleHomes();
    this.sow();
    this.grow();
    this.undergrowth();
    this.stamp();
  }

  /** Height of the ground, or of the water where it is deeper. */
  height(x: number, z: number): number {
    if (!this.heights) return LEVEL;
    const f = (v: number) => Math.min(MAP - 1.001, Math.max(0, (v / SPAN + 0.5) * MAP - 0.5)),
      u = f(x),
      v = f(z),
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      h = this.heights,
      k = j * MAP + i;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + MAP] * (1 - a) + h[k + MAP + 1] * a) * b;
  }
  /** Too deep to walk. */
  wet = (x: number, z: number) => this.height(x, z) < -0.75;

  private nearTrail(x: number, z: number, room: number) {
    return this.plot.trails.some((t) => t.some((p) => Math.abs(p.x - x) < room && Math.hypot(p.x - x, p.y - z) < room));
  }
  private clearing(x: number, z: number, room: number) {
    return (
      Math.hypot(x, z) > 30 + room &&
      Math.hypot((x - LAKE.x) * 0.72, (z - LAKE.z) * 1.1) > LAKE.r * 1.3 + room &&
      !this.homes.some((h) => Math.hypot(h.x - x, h.z - z) < 6 + room) &&
      !this.plot.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 13 + room) &&
      !this.nearTrail(x, z, 3.4 + room)
    );
  }

  private settleHomes() {
    const R = this.R;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + 0.35,
        r = 24 + R() * 6;
      if (!this.nearTrail(Math.cos(a) * r, Math.sin(a) * r, 6))
        this.homes.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, country: -1 });
    }
    this.plot.hearts.forEach((h, c) => {
      for (let i = 0, n = 0; i < 60 && n < 5; i++) {
        const x = h.x + (R() - 0.5) * 110,
          z = h.y + (R() - 0.5) * 110;
        if (!this.clearing(x, z, 4)) continue;
        this.homes.push({ x, z, country: c });
        n++;
      }
    });
    for (const h of this.homes) this.solids.put(h.x, h.z, 4.7);
    for (const s of this.plot.spots) this.solids.put(s.x, s.z, 6);
  }

  private sow() {
    const R = this.R,
      many = this.ground.high ? 1500 : 520,
      pick = (list: string[]) => C(list[Math.floor(R() * list.length)]),
      leaves = [
        ['#5d8a3a', '#3f7434', '#7a9c3f'],
        ['#e0742a', '#d9a02c', '#b8381f', '#e5b83c'],
        ['#33564f', '#2c4a4d', '#3b5c4c'],
        ['#a9cf5a', '#c4dc7a', '#8fc255'],
      ];
    this.plot.spots.forEach((s) => {
      const y = seasons(s.x, s.z),
        k = y.indexOf(Math.max(...y));
      this.trees.push({
        x: s.x,
        z: s.z,
        kind: 'giant',
        height: GIANT * (0.92 + R() * 0.16),
        girth: 4.1,
        spread: 33,
        turn: R() * 6,
        tone: R(),
        snow: k === 2 ? 1 : 0,
        leaf: C(['#6f9f3e', '#e8932e', '#7fa9c4', '#c2dc74'][k]),
      });
    });
    for (let i = 0, tries = 0; i < many && tries < many * 8; tries++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 345,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (!this.clearing(x, z, 0) || this.solids.inside(x, z, 1.6)) continue;
      const y = seasons(x + (R() - 0.5) * 34, z + (R() - 0.5) * 34),
        k = y.indexOf(Math.max(...y)),
        kind: Kind =
          k === 2
            ? R() < 0.9
              ? 'spruce'
              : 'birch'
            : k === 0
              ? R() < 0.72
                ? 'pine'
                : 'birch'
              : R() < (k === 1 ? 0.16 : 0.1)
                ? 'pine'
                : 'birch',
        h =
          (kind === 'spruce' ? 13 + R() ** 2 * 26 : kind === 'pine' ? 26 + R() * 22 : 16 + R() * 17) *
          (r > 250 ? 1.1 : 1);
      this.trees.push({
        x,
        z,
        kind,
        height: h,
        girth: kind === 'pine' ? h * 0.021 : h * 0.0165,
        spread: kind === 'spruce' ? h * 0.2 + 1 : kind === 'pine' ? h * 0.24 : h * 0.3,
        turn: R() * 6,
        tone: R(),
        snow: k === 2 ? 1 : 0,
        leaf: kind === 'pine' && k ? C('#4e7436') : pick(leaves[k]),
      });
      this.solids.put(x, z, h * 0.024);
      i++;
    }
    // Bushes and young trees fill the space between.
    for (let i = 0; i < many * 0.75; i++) {
      const a = R() * 6.283,
        r = Math.sqrt(R()) * 300,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (!this.clearing(x, z, 0.5) || this.solids.inside(x, z, 1)) continue;
      const y = seasons(x + (R() - 0.5) * 34, z + (R() - 0.5) * 34),
        k = y.indexOf(Math.max(...y)),
        h = k === 2 ? 3 + R() * 5 : 1 + R() * 1.7;
      this.trees.push({
        x,
        z,
        kind: k === 2 ? 'spruce' : 'bush',
        height: h,
        girth: k === 2 ? 0.12 : 0,
        spread: k === 2 ? h * 0.24 : h * 0.95,
        turn: R() * 6,
        tone: R(),
        snow: k === 2 ? 1 : 0,
        leaf: pick(
          [['#4f7f35', '#6a9240'], ['#b8381f', '#d9862c', '#8f2f2a'], leaves[2], ['#8fc255', '#b9d66a', '#e6e2c8']][k],
        ),
      });
    }
  }

  /** Trees, sorted into squares so that the ones out of view cost nothing. */
  private grow() {
    const material = this.ground.material(
        { vertexShader: this.LAND + TREE.vertex, fragmentShader: this.LAND + TREE.fragment },
        { side: THREE.DoubleSide },
      ),
      kinds: Kind[] = ['pine', 'birch', 'spruce', 'giant', 'bush'],
      squares = new Map<string, Tree[]>();
    for (const t of this.trees) {
      const k = `${t.kind}|${Math.floor(t.x / chunkSize)}|${Math.floor(t.z / chunkSize)}`;
      if (!squares.has(k)) squares.set(k, []);
      squares.get(k)!.push(t);
    }
    const models = Object.fromEntries(kinds.map((k) => [k, [treeModel(k, true), treeModel(k, false)]]));
    for (const trees of squares.values()) {
      const kind = trees[0].kind,
        code = kinds.indexOf(kind),
        // The same trees twice: in full, and with far fewer triangles for when they are a long way off.
        [near, far] = models[kind].map((model) => {
          const g = new THREE.InstancedBufferGeometry();
          for (const k of ['position', 'normal', 'aR']) g.setAttribute(k, model.attributes[k]);
          g.instanceCount = trees.length;
          return g;
        }),
        put = (name: string, size: number, f: (t: Tree) => number[]) => {
          const a = new THREE.InstancedBufferAttribute(new Float32Array(trees.flatMap(f)), size);
          near.setAttribute(name, a);
          far.setAttribute(name, a);
        };
      put('aA', 4, (t) => [t.x, 0, t.z, t.turn]);
      put('aB', 4, (t) => [t.height, t.girth, t.spread, t.tone]);
      put('aK', 4, (t) => [code, t.snow, 1, 0]);
      put('aC', 3, (t) => t.leaf.toArray());
      const box = new THREE.Box3();
      for (const t of trees) {
        const w = t.spread * 1.3;
        box.expandByPoint(V(t.x - w, -6, t.z - w)).expandByPoint(V(t.x + w, t.height + 50, t.z + w));
      }
      const mesh = new THREE.Mesh<THREE.BufferGeometry>(near, material),
        middle = box.getCenter(V());
      near.boundingSphere = far.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      this.stands.push({ mesh, near, far, x: middle.x, z: middle.z, bush: kind === 'bush' });
      this.ground.scene.add(mesh);
    }
  }

  private undergrowth() {
    const R = this.R,
      high = this.ground.high,
      seeds = (n: number) =>
        new THREE.InstancedBufferAttribute(
          new Float32Array(n * 4).map(() => R()),
          4,
        ),
      add = (
        base: THREE.BufferGeometry,
        n: number,
        shader: { vertex: string; fragment: string },
        extra: THREE.ShaderMaterialParameters,
        defines = {},
      ) => {
        const g = new THREE.InstancedBufferGeometry();
        g.index = base.index;
        g.setAttribute('position', base.attributes.position);
        g.setAttribute('aS', seeds(n));
        g.instanceCount = n;
        const m = new THREE.Mesh(
          g,
          this.ground.material(
            { vertexShader: this.LAND + shader.vertex, fragmentShader: this.LAND + shader.fragment },
            extra,
            defines,
          ),
        );
        m.frustumCulled = false;
        this.ground.scene.add(m);
        return m;
      };
    // A tuft of seven blades, each a tall triangle.
    const p: number[] = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.898 + (i % 2) * 0.3,
        q = 0.1 + (i % 3) * 0.09,
        x = Math.sin(a) * q,
        z = Math.cos(a) * q,
        w = 0.032;
      p.push(
        x - w * Math.cos(a),
        0,
        z + w * Math.sin(a),
        x + w * Math.cos(a),
        0,
        z - w * Math.sin(a),
        x * 2.3,
        1,
        z * 2.3,
      );
    }
    const tuft = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    add(tuft, high ? 12000 : 4600, GRASS, { side: THREE.DoubleSide }, { REACH: high ? '74.' : '46.' });
    const add1 = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
    add(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), high ? 26 : 12, SHAFT, add1);
    const n = high ? 900 : 320,
      air = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
        .setAttribute(
          'aS',
          new THREE.BufferAttribute(
            new Float32Array(n * 4).map(() => R()),
            4,
          ),
        ),
      dots = new THREE.Points(
        air,
        this.ground.material(
          { vertexShader: this.LAND + AIR.vertex, fragmentShader: this.LAND + AIR.fragment },
          {
            transparent: true,
            depthWrite: false,
            // Snow and pollen add light, while leaves cover what is behind them.
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
          },
        ),
      );
    dots.frustumCulled = false;
    dots.renderOrder = 4;
    this.ground.scene.add(dots);
  }

  /** Lay out the shadows and trails, ready to be drawn from above. */
  private stamp() {
    const p: number[] = [],
      v: number[] = [],
      quad = (a: number[][], b: number[][]) => {
        for (const i of [0, 1, 2, 0, 2, 3]) {
          p.push(a[i][0], 0, a[i][1]);
          v.push(...b[i]);
        }
      },
      sun = this.ground.uniforms.uSunDir.value as THREE.Vector3,
      away = new THREE.Vector2(-sun.x, -sun.z).normalize(),
      side = new THREE.Vector2(-away.y, away.x),
      long = Math.hypot(sun.x, sun.z) / sun.y;
    for (const t of this.trees) {
      const giant = t.kind === 'giant',
        len = Math.min(t.height * long * 0.8, giant ? 110 : 46),
        w = t.girth * 1.35 + 0.12;
      const at = (s: number, d: number, k: number) => [
        t.x + side.x * s * k + away.x * d,
        t.z + side.y * s * k + away.y * d,
      ];
      const dark = giant ? 1 : 0.85;
      quad(
        [at(-w, 0, 1.3), at(w, 0, 1.3), at(w, len, 0.8), at(-w, len, 0.8)],
        [
          [-1, 0, dark, 0],
          [1, 0, dark, 0],
          [1, 1, dark, 0],
          [-1, 1, dark, 0],
        ],
      );
      const r = giant ? 15 : t.spread * 0.95,
        c = giant ? 3 : 1.5;
      quad(
        [
          [t.x + away.x * c - r, t.z + away.y * c - r],
          [t.x + away.x * c + r, t.z + away.y * c - r],
          [t.x + away.x * c + r, t.z + away.y * c + r],
          [t.x + away.x * c - r, t.z + away.y * c + r],
        ],
        [
          [-1, -1, t.tone, 2],
          [1, -1, t.tone, 2],
          [1, 1, t.tone, 2],
          [-1, 1, t.tone, 2],
        ],
      );
    }
    this.plot.trails.forEach((t, n) => {
      const dim = n < this.plot.gates.length ? 0 : 1;
      let run = 0;
      for (let i = 0; i + 1 < t.length; i++) {
        // Each piece meets the next along the same edge, so the trail has no gaps at the bends.
        const edge = (k: number) => {
            const a = t[Math.max(0, k - 1)],
              b = t[Math.min(t.length - 1, k + 1)],
              d = b.clone().sub(a).normalize();
            return new THREE.Vector2(-d.y, d.x).multiplyScalar(3.2);
          },
          e = edge(i),
          f = edge(i + 1),
          a = t[i],
          b = t[i + 1],
          next = run + a.distanceTo(b);
        quad(
          [
            [a.x - e.x, a.y - e.y],
            [a.x + e.x, a.y + e.y],
            [b.x + f.x, b.y + f.y],
            [b.x - f.x, b.y - f.y],
          ],
          [
            [-1, run, dim, 1],
            [1, run, dim, 1],
            [1, next, dim, 1],
            [-1, next, dim, 1],
          ],
        );
        run = next;
      }
    });
    const g = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
        .setAttribute('aV', new THREE.Float32BufferAttribute(v, 4)),
      m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          ...STAMP,
          side: THREE.DoubleSide,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          blending: THREE.CustomBlending,
          blendEquation: THREE.MaxEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
        }),
      );
    m.frustumCulled = false;
    this.inkScene.add(m);
  }

  /** Draw the shadows and trails, and copy the shape of the ground to where walking can use it. */
  bake(renderer: THREE.WebGLRenderer): (() => void)[] {
    const map = new THREE.WebGLRenderTarget(MAP, MAP, { type: THREE.HalfFloatType, depthBuffer: false }),
      defines = this.ground.material({ vertexShader: '', fragmentShader: '' }).defines!;
    delete defines.BAKED;
    const survey = new THREE.ShaderMaterial({
        uniforms: this.ground.uniforms,
        defines,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader:
          this.LAND +
          `varying vec2 vUv; void main(){ gl_FragColor = vec4(landExact((vUv - .5) * ${SPAN}.), 0., 0., 1.); }`,
      }),
      scene = new THREE.Scene(),
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), survey);
    quad.frustumCulled = false;
    scene.add(quad);
    return [
      () => {
        const clear = renderer.getClearAlpha(),
          was = renderer.getClearColor(new THREE.Color());
        renderer.setClearColor(0, 0);
        renderer.setRenderTarget(this.ink);
        renderer.clear();
        renderer.render(this.inkScene, this.ground.camera);
        renderer.setRenderTarget(null);
        renderer.setClearColor(was, clear);
      },
      () => {
        renderer.setRenderTarget(map);
        renderer.render(scene, this.ground.camera);
        renderer.setRenderTarget(null);
      },
      () => {
        const raw = new Uint16Array(MAP * MAP * 4);
        renderer.readRenderTargetPixels(map, 0, 0, MAP, MAP, raw);
        this.heights = new Float32Array(MAP * MAP).map((_, i) => THREE.DataUtils.fromHalfFloat(raw[i * 4]));
        map.dispose();
        survey.dispose();
        quad.geometry.dispose();
        this.crowd?.place();
      },
    ];
  }

  /** Homes, platforms and fires: everything that stays where it is. */
  furnish(life: Life) {
    const R = this.R,
      reds = ['#c4452c', '#b23a28', '#cf8a3c', '#7f9c8a'];
    life.add(
      house(0.95),
      this.homes.map((h) => ({
        at: [h.x, h.z],
        y: -0.4,
        size: 5.4 + R() * 1.2,
        turn: h.country < 0 ? Math.atan2(-h.x, -h.z) : R() * 6,
        tint: C(reds[Math.floor(R() * reds.length)]),
        trim: seasons(h.x, h.z)[2] > 0.5 ? C('#dfe8f4') : C('#4a4036'),
      })),
    );
    life.add(
      deck(),
      this.plot.spots.map((s) => ({
        at: [s.x, s.z],
        y: LEVEL,
        fixed: 1,
        size: 1,
        turn: Math.atan2(-s.x, -s.z) - 0.5,
        tint: C('#7a5232'),
        trim: seasons(s.x, s.z)[2] > 0.5 ? C('#d5deea') : C('#a87848'),
      })),
    );
    const stones = Array.from({ length: life.n(150) }, () => {
      const a = R() * 6.283,
        r = 34 + Math.sqrt(R()) * 250,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      return { x, z, size: 0.8 + R() ** 3 * 3.4 };
    }).filter((s) => this.clearing(s.x, s.z, s.size) && !this.solids.inside(s.x, s.z, s.size));
    for (const s of stones) if (s.size > 1.2) this.solids.put(s.x, s.z, s.size * 0.8);
    life.add(
      build([new THREE.IcosahedronGeometry(1, 1).scale(1, 0.72, 0.86), 0]),
      stones.map((s) => ({
        at: [s.x, s.z],
        y: s.size * 0.2,
        size: s.size,
        turn: R() * 6,
        tint: C(seasons(s.x, s.z)[2] > 0.5 ? '#aebccc' : seasons(s.x, s.z)[1] > 0.5 ? '#6b5a4c' : '#59664a'),
      })),
    );
    life.fire(0, 0, 2.5, 6);
    this.solids.put(0, 0, 2.2);
    life.add(
      build(
        ...Array.from({ length: 7 }, (_, i): Piece => {
          const a = (i / 7) * 6.283;
          return [rod(V(Math.sin(a) * 1.5, 0.1, Math.cos(a) * 1.5), V(0, 1.6, 0), 0.17, 0.12), 5];
        }),
        ...Array.from({ length: 6 }, (_, i): Piece => {
          const a = (i / 6) * 6.283 + 0.3;
          return [
            rod(
              V(Math.sin(a) * 6.5 - Math.cos(a) * 1.7, 0.35, Math.cos(a) * 6.5 + Math.sin(a) * 1.7),
              V(Math.sin(a) * 6.5 + Math.cos(a) * 1.7, 0.35, Math.cos(a) * 6.5 - Math.sin(a) * 1.7),
              0.36,
              0.34,
              8,
            ),
            0,
          ];
        }),
      ),
      [{ at: [0, 0], y: 2.4, fixed: 1, size: 1, tint: C('#6b4a30'), trim: C('#6b4a30') }],
    );
    this.plot.gates.forEach((g) => {
      const x = g.x * 1.22 + g.y * 0.12,
        z = g.y * 1.22 - g.x * 0.12;
      life.fire(x, z, 2.2, 3.4);
      this.solids.put(x, z, 1.2);
    });
  }

  /** People and reindeer. folk: the ones who have something to say. */
  settle(folk: Folk[]) {
    const { ground } = this;
    this.crowd = new Crowd(
      ground,
      this,
      this.LAND,
      folk,
      this.homes,
      beast({ leg: 0.52, neck: 0.32, lean: 0.95, antlers: true }),
    );
  }

  update(dt: number, eye: THREE.Vector3) {
    const u = this.ground.uniforms.uSeason.value as THREE.Vector4;
    u.set(...seasons(eye.x, eye.z));
    for (const s of this.stands) {
      const d = Math.hypot(s.x - eye.x, s.z - eye.z);
      s.mesh.geometry = d < 105 ? s.near : s.far;
      if (s.bush) s.far.instanceCount = d < 170 ? s.near.instanceCount : 0;
    }
    this.crowd.update(dt);
  }

  dispose() {
    this.ink.dispose();
    for (const s of this.stands) {
      s.near.dispose();
      s.far.dispose();
    }
    for (const o of this.inkScene.children) {
      (o as THREE.Mesh).geometry.dispose();
      ((o as THREE.Mesh).material as THREE.Material).dispose();
    }
  }
}
