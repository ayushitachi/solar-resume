// The buildings of Shigoto. Each is a plain box, and everything else about it is worked out for each pixel: how far the
// windows are set back, the room behind every one of them, the shops at street level and the stains under the sills. So
// thousands of buildings cost no more than thousands of boxes.
import * as THREE from 'three';
import type { Ground } from './ground';
import { SMOG } from './looks/shigoto';

/** What a building is made of. */
export enum Wall {
  Glass,
  Concrete,
  Flats,
  Timber,
  /** One of the landmarks. */
  Tower,
}
export interface Block {
  x: number;
  z: number;
  /** Its full width and depth, and the heights it starts and ends at. */
  w: number;
  d: number;
  from: number;
  h: number;
  wall: Wall;
  seed: number;
  /** The colour of its shop light, or of its edges on a landmark. */
  glow: THREE.Color;
}
/** Height of the shops, and of each floor above them. */
export const SHOP = 4.3;
export const FLOOR = 3.3;

const VERTEX = /* glsl */ `
attribute vec4 aA, aB; attribute vec4 aC; varying vec3 vW, vP; flat varying vec3 vN, vGlow; flat varying vec4 vS; flat varying float vWall;
void main(){ vN = normal; vP = position * aB.xyz; vS = aB; vGlow = aC.rgb; vWall = aC.a; vW = aA.xyz + vP; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const FRAGMENT = /* glsl */ `
varying vec3 vW, vP; flat varying vec3 vN, vGlow; flat varying vec4 vS; flat varying float vWall;
${SMOG}
float within(vec2 a, vec2 lo, vec2 hi, vec2 aa){ vec2 s = smoothstep(lo - aa, lo + aa, a) * smoothstep(hi + aa, hi - aa, a); return s.x * s.y; }
vec3 lampOf(float h){ return h < .70 ? mix(vec3(1., .50, .20), vec3(1., .70, .40), h / .7) : h < .88 ? vec3(1., .84, .64) : vec3(.62, .84, 1.); }
/** Someone or something standing in a room, as a dark shape. s: metres from its foot. */
float shape(vec2 s, float h){
  if (h > .62){ float head = length((s - vec2(0., 1.62)) * vec2(1.15, 1.)) - .15, body = max(abs(s.x) - .25 + .10 * smoothstep(1.1, 1.5, s.y), s.y - 1.42); return smoothstep(.03, -.03, min(head, body)); }
  if (h > .34) return smoothstep(.03, -.03, max(abs(s.x) - .75, abs(s.y - .72) - .05)) + smoothstep(.03, -.03, max(abs(abs(s.x) - .66) - .04, s.y - .72)) + smoothstep(.03, -.03, max(abs(s.x - .2) - .28, abs(s.y - .98) - .19)); // a desk and a screen
  float leaf = length((s - vec2(0., 1.05)) * vec2(1., .72)) - .42 - .10 * sin(atan(s.x, s.y - .8) * 9.); return smoothstep(.03, -.03, min(leaf, max(abs(s.x) - .16, s.y - .5))); // a plant
}
/** Shelves full of things, on a wall. */
vec3 stock(vec2 w, vec3 wall, float high, float h, float light, float fine){
  vec2 cell = vec2(w.x * 4.2, w.y * 2.1), i = floor(cell), f = fract(cell); vec3 k = hash33(vec3(i, h * 50.)), kind = hash33(vec3(floor(i.x / 3.), i.y, h * 9.)); float item = fine * step(.10, f.x) * step(f.x, .88) * step(.08, f.y) * step(f.y, .35 + .5 * k.x) * step(w.y, high * .74) * step(.08, k.z);
  vec3 c = mix(wall * (w.y < high * .74 ? .40 : 1.), (.08 + .75 * mix(k, kind, .7) * vec3(1., .72, .56)) * light, item); return mix(c, wall * 1.15, step(f.y, .07) * step(w.y, high * .76) * fine);
}
/** Look into a room through a point q on its window. Everything is in metres: size of the room, R the way we look, z inward. */
vec3 room(vec2 q, vec3 R, vec3 size, float h, vec3 lamp, bool shop, float fine){
  vec3 o = vec3(q, 0.), far = (vec3(R.x > 0. ? size.x : 0., R.y > 0. ? size.y : 0., size.z) - o) / (R + vec3(1e-5)); float t = min(min(far.x, far.y), far.z); vec3 p = o + R * t, c;
  vec3 paint = mix(vec3(.52, .38, .26), vec3(.38, .40, .39), fract(h * 17.)), mid = p - vec3(size.x * .5, size.y * .86, size.z * .5); float light = 1. / (.55 + .20 * dot(mid, mid)), trade = fract(h * 37.); bool full = shop ? trade < .62 : fract(h * 29.) > .55;
  if (t == far.y && R.y > 0.){ float tube = smoothstep(.16, .10, abs(p.x - size.x * .5)) * step(.6, fract(p.z * .62 + .2)); c = paint * .45 * light + (shop && trade > .62 ? 0. : tube * 3.2); }
  else if (t == far.y) c = mix(vec3(.17, .10, .06), vec3(.15, .14, .14), step(.5, fract(h * 5.))) * light * (.8 + .4 * step(.5, fract(p.x * 2.)));
  else if (t == far.z){ c = paint * light; vec2 w = p.xy; if (full || (shop && w.y > 1.1)) c = stock(w * (full ? 1. : 1.7), c, size.y, h, light, fine);
    else { vec2 f = abs(w - vec2(size.x * (.3 + .4 * fract(h * 7.)), 1.75)); c = mix(c, vec3(.10, .13, .16) * light * 1.4, step(f.x, .42) * step(f.y, .30)); c *= 1. - .5 * step(max(f.x - .46, f.y - .34), 0.) * step(0., max(f.x - .42, f.y - .30)); } }
  else { c = paint * .8 * light; if (shop && full) c = stock(p.zy, c, size.y, h + 3. + step(0., R.x), light, fine); else c *= 1. - .35 * step(p.y, 1.); }
  vec3 e = min(p, size - p); if (t == far.x) e.x = 9.; if (t == far.y) e.y = 9.; if (t == far.z) e.z = 9.; c *= .5 + .5 * smoothstep(0., .55, min(e.x, min(e.y, e.z))); // corners are darker
  if (shop){
    float t3 = size.z * .56 / max(R.z, .02); if (t3 < t){ // whoever serves, behind a counter, under small lamps
      vec2 s = q + R.xy * t3; float who = clamp(shape(s - vec2(size.x * (.3 + .4 * fract(h * 23.)), .12), .9), 0., 1.); c = mix(c, (.05 + .16 * hash33(vec3(h * 91., 1., 2.))) * vec3(1.1, .9, .8), who * .95);
      if (trade > .3){ float slat = .75 + .25 * step(.12, fract(s.x * 5.)); c = mix(c, vec3(.20, .105, .055) * slat * (.5 + .4 * s.y), step(s.y, 1.02)); c = mix(c, vec3(.75, .52, .32), smoothstep(.05, .03, abs(s.y - 1.04))); }
      if (trade > .62){ vec2 l = vec2(abs(fract(s.x / .85) - .5) * .85, s.y - 2.34); float bulb = length(l * vec2(1., 1.2)); c += vec3(1., .62, .30) * (smoothstep(.17, .13, bulb) * 2.6 + .10 / (.10 + bulb * bulb * 3.)); } }
    float t2 = size.z * .26 / max(R.z, .02); if (t2 < t && fract(h * 61.) > .45){ vec2 s = q + R.xy * t2; float who = clamp(shape(s - vec2(size.x * (.22 + .56 * fract(h * 41.)), 0.), .9), 0., 1.); c = mix(c, (.03 + .14 * hash33(vec3(h * 71., 4., 2.))) * (.5 + .5 * smoothstep(.2, 1.6, s.y)), who * .96); }
  } else { float t2 = size.z * .42 / max(R.z, .02); if (t2 < t){ vec2 s = q + R.xy * t2; c *= 1. - .84 * clamp(shape(s - vec2(size.x * (.25 + .5 * fract(h * 41.)), 0.), fract(h * 61.)), 0., 1.); } }
  return c * lamp;
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = vN, c; float seed = vS.w; int wall = int(vWall + .5); bool mark = wall == 4;
  if (n.y > .5){ // a flat roof: felt, gravel and standing water
    vec4 d1 = texture2D(uDetail, vW.xz * .11 + seed), d2 = texture2D(uDetail, vW.xz * .9); float pool = smoothstep(.56, .64, d1.r); vec3 a = mix(vec3(.050, .046, .044), vec3(.085, .078, .072), d1.g) * (.7 + .6 * d2.r); a *= 1. - .3 * smoothstep(.03, .0, abs(fract(vW.x / 1.1) - .5) * 1.1); a *= mix(1., .5, pool);
    vec3 r = reflect(rd, normalize(vec3((d2.b - .5) * .1 * (1. - pool), 1., (d2.a - .5) * .1 * (1. - pool)))); float fres = .03 + .97 * pow(1. - max(-rd.y, 0.), 5.); c = a * (SUNC * uSunDir.y * shaded(vW, n, dist) + everywhere(vW, n)) + haze(r) * fres * mix(.35, 1., pool); c += vGlow * .02 * a;
    gl_FragColor = clean(smog(c, rd, dist, vW.y)); return; }
  if (n.y < -.5){ gl_FragColor = clean(smog(vec3(.01), rd, dist, vW.y)); return; }
  vec3 T = vec3(n.z, 0., -n.x); float W = abs(T.x) * vS.x + abs(T.z) * vS.z, u = dot(vP, T) + W * .5, y = vW.y, side = dot(n, vec3(1., 0., 2.)); vec3 R = vec3(dot(rd, T), rd.y, max(-dot(rd, n), .015));
  float px = dist * .00105; vec2 aa = vec2(px / max(R.z, .22), px); float base = vP.y + vS.y * .5, bottom = y - base; bool street2 = y < ${SHOP.toFixed(1)} && bottom < 1.; vec3 h3 = hash33(vec3(seed * 91., side, 3.));
  // How this kind of building is divided up: width of a bay, how far windows start in from its edges, and how deep they sit.
  float bay = wall == 0 ? 1.55 : wall == 1 ? 2.15 : wall == 2 ? 2.7 : wall == 3 ? 1.75 : 1.25, H = ${FLOOR.toFixed(1)}; bay = W / max(1., floor(W / bay + .5));
  vec2 lo = wall == 0 ? vec2(.05, .62) : wall == 1 ? vec2(.40, .95) : wall == 2 ? vec2(.16, .12) : wall == 3 ? vec2(.14, .70) : vec2(.10, .34), hi = vec2(bay - lo.x, wall == 1 ? 2.75 : wall == 2 ? 2.75 : wall == 3 ? 2.6 : 3.12); float deep = wall == 0 ? .08 : wall == 1 ? .24 : wall == 2 ? .85 : wall == 3 ? .12 : .20;
  float lift = max(bottom, ${SHOP.toFixed(1)}), depth = 4.2; vec2 id; vec2 a2;
  if (street2){ H = ${SHOP.toFixed(1)}; bay = W / max(1., floor(W / 3.1 + .5)); lo = vec2(.20, .06); hi = vec2(bay - .20, mark ? 4.1 : 3.05); deep = .42; lift = 0.; depth = 5.2; }
  a2 = vec2(mod(u, bay), mod(y - lift, H)); id = vec2(floor(u / bay), floor((y - lift) / H) + (street2 ? -7. : 0.)); if (!street2 && vW.y > vP.y + vS.y * .5 + 1e4) id.y = 0.;
  float topGap = vS.y * .5 - vP.y; bool blank = !street2 && lift + (id.y + 1.) * H > bottom + vS.y - .25; // no half windows under the roof
  vec3 k = hash33(vec3(id, seed * 991. + side * 13.)); float h = k.x, big = min(bay / aa.x, H / aa.y), sharp = smoothstep(3., 7., big);
  // Whole floors work late in offices. In homes, each window goes its own way.
  float busy = wall == 0 || mark ? .30 + .55 * hash13(vec3(id.y, seed * 77., 5.)) : .46; float rhythm = floor(uTime * .035 + h * 9.); bool on = fract(h * 57.3 + rhythm * .618) < busy * (mark ? 1.15 : .66) || street2; vec3 lamp = street2 ? mix(vGlow, lampOf(k.y), .35) * 1.25 : mark ? mix(lampOf(k.y * .8), vGlow, .25) : lampOf(k.y); float power = street2 ? 1.5 : .75 + .85 * k.z;
  bool shutter = street2 && !mark && k.z > .80; if (shutter) on = false;
  // ---- the wall itself
  vec4 d1 = texture2D(uDetail, vec2(u, y) * .085 + seed * 3.), d2 = texture2D(uDetail, vec2(u, y) * .8), run = texture2D(uDetail, vec2(u * .42 + seed, y * .028)); float fine = smoothstep(30., 90., big), pick = fract(seed * 13.7); vec3 paint = pick < .25 ? vec3(.150, .128, .108) : pick < .5 ? vec3(.090, .096, .102) : pick < .75 ? vec3(.165, .105, .078) : vec3(.120, .112, .106);
  if (wall == 0) paint = vec3(.030, .032, .036); if (mark) paint = vec3(.052, .043, .037); if (wall == 3) paint = mix(vec3(.058, .036, .024), vec3(.21, .175, .135), step(.5, fract(seed * 5.)) * step(.75, y / H));
  vec3 bump = vec3(d2.b - .5, d2.a - .5, 0.) * .5; float seam = 0.;
  if (wall == 1 && pick > .5){ vec2 t = vec2(u / .24 + mod(floor(y / .085), 2.) * .5, y / .085), f = abs(fract(t) - .5); seam = max(smoothstep(.40, .47, f.y), smoothstep(.455, .485, f.x)) * smoothstep(180., 420., big); paint *= .86 + .28 * hash13(vec3(floor(t), 2.)) * fine + .14 * (1. - fine); } // bricks
  else if (wall == 1 || wall == 2){ vec2 f = abs(fract(vec2(u / bay, (y - lift) / H)) - .5); seam = max(smoothstep(.494, .498, f.x), smoothstep(.492, .497, f.y)) * fine * .8; }
  else if (wall == 3){ float f = abs(fract(u / .19) - .5); seam = smoothstep(.40, .48, f) * fine; }
  paint *= (.62 + .76 * d1.r) * (.84 + .32 * d2.g) * (1. - .55 * seam); paint *= 1. - .55 * smoothstep(.50, .80, run.r) * smoothstep(0., 3., topGap) ; paint *= 1. - .35 * smoothstep(1.6, .0, y);
  if (!street2) paint *= 1. - .40 * smoothstep(lo.y, lo.y - .75, a2.y) * smoothstep(.45, .7, texture2D(uDetail, vec2(u * 1.1, y * .05)).r) * step(lo.x, a2.x) * step(a2.x, hi.x); // rain runs off the sill
  vec3 bn = normalize(n + T * bump.x + vec3(0., bump.y, 0.)); vec3 lit = SUNC * max(dot(bn, uSunDir), 0.) * shaded(vW, n, dist) + everywhere(vW, bn); vec3 r = reflect(rd, n), sky = haze(normalize(vec3(r.x, abs(r.y) * .8 + .02, r.z))); float fres = .03 + .97 * pow(1. - R.z, 5.);
  c = paint * lit + sky * fres * .28;
  // ---- the windows
  float win = blank ? 0. : within(a2, lo, hi, aa); if (street2 && k.z > .55 && k.z < .80) lamp = mix(lamp, vec3(1., .44, .16), .6);
  vec3 spare = lamp * power * (on ? .40 : .012) * (street2 ? 1.2 : .82) + sky * (.06 + fres * .8); // what a window comes to from far away
  if (win > .001){
    vec3 g = spare;
    if (big > 9. && uPlain < .5){
      vec2 q = a2 + R.xy / R.z * deep, o = clamp(q, lo, hi); bool edge = q.x != o.x || q.y != o.y;
      if (edge){ float t = q.y > hi.y || q.y < lo.y ? .9 : .7; g = paint * (everywhere(vW, n) * .55 + lamp * (on ? power * (street2 ? .75 : .45) : .0) * t); if (q.y < lo.y) g += sky * .05; }
      else {
        bool rail = wall == 2 && !street2; float inFrame = 0.; vec2 m = q - lo, s = hi - lo; float bar = wall == 0 ? .0 : .055; vec2 f2 = min(m, s - m); inFrame = max(step(min(f2.x, f2.y), bar), wall == 0 || street2 ? 0. : step(abs(m.x - s.x * .5), bar * .7)); if (mark && !street2) inFrame = max(inFrame, step(abs(m.y - 1.9), .035)); if (street2) inFrame = max(inFrame, step(abs(m.y - 2.35), .045)); if (wall == 3) inFrame = max(inFrame, max(step(.88, fract(m.x / s.x * 5.)), step(.90, fract(m.y / s.y * 4.))));
        if (shutter){ float rib = fract(q.y * 7.5); g = vec3(.105, .100, .095) * (.55 + .6 * rib) * (.7 + .6 * d1.r) * everywhere(vW, n) + sky * .04; inFrame = 0.; }
        else {
          vec3 inside = on ? (big > 26. ? room(vec2(q.x, q.y), R, vec3(bay, H - .15, depth), h, lamp, street2, smoothstep(60., 150., big)) * power * 1.5 : spare) : lamp * .004;
          // Curtains, blinds and paper screens: they hide the room and glow.
          float veil2 = wall == 3 && !street2 ? 1. : 0., kind = fract(h * 83.); if (!street2 && wall != 3){ if (kind < .34) veil2 = step(m.x, s.x * (.18 + .3 * k.y)) + step(s.x * (1. - .16 - .3 * k.z), m.x); else if (kind < .56) veil2 = step(s.y * (.35 + .6 * k.z), m.y) * (.55 + .45 * step(.35, fract(m.y * 11.))); else if (kind < .66) veil2 = 1.; }
          float fold = kind < .34 ? .75 + .25 * sin(m.x * 46.) : 1.; inside = mix(inside, lamp * vec3(.62, .50, .40) * power * (on ? .62 : .006) * fold * (.75 + .35 * m.y / s.y), clamp(veil2, 0., 1.) * .93);
          vec3 mirrorCity = sky + street(vW + n * 4., normalize(vec3(r.x, -.15, r.z))) * .22; g = inside * (1. - fres) + mirrorCity * (.05 + fres * .95); if (street2){ g += vec3(.10, .07, .05) * smoothstep(.62, .85, d1.r) * .15; }
          g = mix(g, vec3(.026, .023, .022) * (lit * 1.4 + (on ? lamp * .25 : vec3(0.))), inFrame); }
        if (rail){ float at = a2.y; } }
      g = mix(spare, g, smoothstep(9., 20., big)); }
    c = mix(c, g, win); }
  // A railing in front of each balcony, flush with the wall, and the slab it stands on.
  if (wall == 2 && !street2 && !blank){ float bars = fract(seed * 3.3) > .5 ? 1. : mix(.42, step(.62, fract(u * 8.5)), smoothstep(40., 100., big)), on2 = within(a2, vec2(lo.x, .12), vec2(hi.x, 1.12), aa), cap = within(a2, vec2(lo.x, 1.06), vec2(hi.x, 1.14), aa); vec3 rail = mix(vec3(.10, .098, .095), vec3(.055, .060, .062), fract(seed * 9.)) * (.75 + .5 * d1.r); c = mix(c, rail * lit * 1.1 + lamp * (on ? .035 : 0.), max(on2 * bars * .96, cap)); }
  if (street2 && !blank){ // the beam over the shop, with its name lit along it
    float board = smoothstep(3.22 - aa.y, 3.22 + aa.y, y) * smoothstep(4.16 + aa.y, 4.16 - aa.y, y); vec3 wood = mix(vec3(.060, .034, .022), vec3(.030, .028, .030), step(.5, h3.y)) * (.7 + .6 * d1.r); if (!mark){ c = mix(c, wood * lit * 1.3 + vGlow * .10 * smoothstep(3.2, 3.5, y), board); c += vGlow * 1.9 * smoothstep(.035 + aa.y, .035, abs(y - 3.20)) * step(.30, h3.x); } }
  // ---- the edges of a landmark: thin fins between the windows, and light that climbs the corners
  if (mark){
    float corner = min(u, W - u), line = smoothstep(.13 + aa.x, .13 - aa.x * .5, corner) * clamp(.13 / aa.x, .35, 1.), climb = pow(max(fract((y - uTime * 9.) / 44. + seed), 0.), 9.); c = mix(c, vGlow * (.95 + 2.6 * climb), line); c += vGlow * .22 * exp(-corner * 1.1) * (.6 + climb);
    float band = smoothstep(.10 + aa.y, .10 - aa.y * .5, topGap) + smoothstep(.07 + aa.y, .07, abs(mod(y - lift + H * 4. , H * 5.) - H * 5. + .16)) * .4; c += vGlow * band * 1.7; }
  else { float cap2 = smoothstep(.28 + aa.y, .28, topGap); c = mix(c, paint * 1.3 * lit, cap2); }
  gl_FragColor = clean(smog(c, rd, dist, vW.y));
}`;

/** Put up every building at once. */
export function raise(ground: Ground, LAND: string, blocks: Block[]) {
  const box = new THREE.BoxGeometry(1, 1, 1),
    g = new THREE.InstancedBufferGeometry(),
    n = blocks.length;
  g.index = box.index;
  g.setAttribute('position', box.attributes.position);
  g.setAttribute('normal', box.attributes.normal);
  const put = (name: string, f: (b: Block) => number[]) =>
    g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(blocks.flatMap(f)), 4));
  put('aA', (b) => [b.x, (b.from + b.h) / 2, b.z, 0]);
  put('aB', (b) => [b.w, b.h - b.from, b.d, b.seed]);
  put('aC', (b) => [b.glow.r, b.glow.g, b.glow.b, b.wall]);
  g.instanceCount = n;
  const mesh = new THREE.Mesh(g, ground.material({ vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT }, {}));
  mesh.frustumCulled = false;
  ground.scene.add(mesh);
  ground.shadows?.cast(mesh);
  return mesh;
}
