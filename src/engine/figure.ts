// Sculpted people, animals and things. The shapes come from tools/sculpt, and each has bones that this file bends.
// Feet are placed first and the legs follow, so a planted foot stays where it is while the body passes over it.
import * as THREE from 'three';
import type { Ground } from './ground';

// ---------------------------------------------------------------- the models
interface Clay {
  span: number;
  count: number;
  attributes: Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute>;
  index: THREE.BufferAttribute;
}
const shapes = new Map<string, Clay>();
const asked = new Map<string, Promise<void>>();

const TRIES = 3,
  PATIENCE = 15000; // ms to wait for one file before asking again

/** Fetch a file, and ask again if the connection drops it. */
async function download(name: string): Promise<ArrayBuffer> {
  for (let i = 1; ; i++)
    try {
      const answer = await fetch(`models/${name}.clay`, { signal: AbortSignal.timeout(PATIENCE) });
      if (!answer.ok) throw new Error(`No model called ${name}`);
      return await answer.arrayBuffer();
    } catch (e) {
      if (i === TRIES) throw e;
      await new Promise((ok) => setTimeout(ok, 400 * i));
    }
}
async function fetchClay(name: string) {
  let raw = await download(name);
  // Packed with gzip, unless the server or the browser has already opened it.
  if (new DataView(raw).getUint16(0) === 0x1f8b)
    raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const view = new DataView(raw),
    n = view.getUint32(4, true),
    corners = view.getUint32(8, true);
  let at = 16;
  const next = (bytes: number) => (at += bytes) - bytes,
    position = new THREE.BufferAttribute(new Int16Array(raw, next(n * 8), n * 4), 4, true),
    normal = new THREE.BufferAttribute(new Int8Array(raw, next(n * 4), n * 4), 4, true),
    joint = new THREE.BufferAttribute(new Uint8Array(raw, next(n * 4), n * 4), 4, true),
    look = new THREE.InterleavedBuffer(new Uint8Array(raw, next(n * 8), n * 8), 8),
    index = n > 65535 ? new Uint32Array(raw, at, corners) : new Uint16Array(raw, at, corners);
  shapes.set(name, {
    span: view.getFloat32(12, true),
    count: n,
    attributes: {
      position,
      aN: normal,
      aJ: joint,
      aLa: new THREE.InterleavedBufferAttribute(look, 4, 0, true),
      aLb: new THREE.InterleavedBufferAttribute(look, 4, 4, true),
    },
    index: new THREE.BufferAttribute(index, 1),
  });
}
/** Fetch models. Resolves when all of them can be used. */
export const fetchModels = (names: string[]) =>
  Promise.all(
    names.map((n) => {
      if (!asked.has(n))
        asked.set(
          n,
          fetchClay(n).catch((e) => {
            asked.delete(n); // so the next landing can try again
            throw e;
          }),
        );
      return asked.get(n)!;
    }),
  );
/** A model that has been fetched, or the plainer one if that is all there is. */
export const shape = (name: string) =>
  shapes.get(name) ?? shapes.get(`${name}-light`) ?? shapes.get(name.replace('-light', ''))!;

// ---------------------------------------------------------------- how bodies move
export enum Rig {
  Person,
  Beast,
  Still,
}
/** What someone is doing. The first three match Pose in crowd.ts. */
export enum Act {
  Idle,
  Work,
  Sit,
  Ride,
  Astride,
  Talk,
  Cast,
  /** Standing in the stern of a boat, with both hands on the oar. */
  Scull,
}
/** How far one full cycle of steps carries a body one unit tall, at a speed in heights a second. */
const cycle = (v: number, rig: Rig) => (rig === Rig.Beast ? 0.85 + 0.42 * v : 0.48 + 0.42 * v);

const BONES = /* glsl */ `
#define OAR (uTime * 2.4 + m.w * 37.) // one stroke of an oar, and of whoever holds it
// Turn about a sideways axis through o. What hangs below o goes forward.
void hinge(inout vec3 p, inout vec3 n, vec3 o, float a){ float c = cos(a), s = sin(a); p -= o; p.yz = vec2(c * p.y + s * p.z, c * p.z - s * p.y); p += o; n.yz = vec2(c * n.y + s * n.z, c * n.z - s * n.y); }
void spinY(inout vec3 p, inout vec3 n, float a){ float c = cos(a), s = sin(a); p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); }
// Where a foot is in its cycle. x: ahead of the hip. y: off the ground. z: how far the toes point up.
vec3 tread(float f, float stride, float share, float high){
  f = fract(f); float s = stride * share * .5;
  if (f < share){ float u = f / share, off = smoothstep(.62, 1., u); return vec3(s * (1. - 2. * u), .055 * off * off, .30 * smoothstep(.16, 0., u) - .75 * off); } // on the ground, going back exactly as fast as the body goes forward
  float u = (f - share) / (1. - share), m = -stride * (1. - share), a = u * u, b = a * u;
  return vec3((2. * b - 3. * a + 1.) * -s + (b - 2. * a + u) * m + (3. * a - 2. * b) * s + (b - a) * m, .055 * square(1. - u) + high * pow(max(sin(3.14159 * pow(u, .8)), 0.), 1.2), mix(-.75, .30, smoothstep(.05, .8, u)));
}
// Bend a two-part leg so its end reaches a point. d: from the hip to that point, as (height, forward). Gives both angles.
vec2 reach(vec2 d, float a, float b, float way){
  float l = clamp(length(d), abs(a - b) + .02, a + b - .002), t = atan(d.y, -d.x); return vec2(t + way * acos(clamp((a * a + l * l - b * b) / (2. * a * l), -1., 1.)), t - way * acos(clamp((b * b + l * l - a * a) / (2. * b * l), -1., 1.)));
}
`;
// aP: place and turn. aQ: cycle, speed in heights a second, act, size. aM: lean, what they stand on (see Figures.set), look, own number.
const PERSON = /* glsl */ `
void pose(float bone, inout vec3 p, inout vec3 n, vec4 q, vec4 m, vec2 rise){
  float scull = step(6.5, q.z), pull = scull * smoothstep(.2, 1.5, q.y), v = q.y * (1. - scull), g = smoothstep(.02, .45, v), run = smoothstep(1.3, 3.2, v), act = q.z, t = uTime + m.w * 37.;
  float work = step(.5, act) * step(act, 1.5), sit = step(1.5, act) * step(act, 2.5), ride = step(2.5, act) * step(act, 3.5), astride = step(3.5, act) * step(act, 4.5), talk = step(4.5, act) * step(act, 5.5), aimed = step(5.5, act) * (1. - scull);
  float stride = .48 + .42 * v, share = min(.62, .66 / stride), beat = cos(12.56637 * (q.x - share * .5)), still = 1. - g;
  float drop = g * (.020 + .030 * run) - g * mix(.011, -.026, run) * beat + sit * .355 + ride * .045 + still * .004 * sin(t * .7);
  vec3 hip = vec3(0., .5, 0.), shift = vec3(still * (1. - sit - astride) * .010 * sin(t * .43), -drop, 0.);
  float side = p.x < 0. ? -1. : 1.; bool left = bone == 3. || bone == 5. || bone == 7. || bone == 9. || bone == 11. || bone == 13., leg = bone > 2.5 && bone < 8.5, arm = bone > 8.5 && bone < 12.5, coat = bone > 12.5 && bone < 14.5; if (leg || arm || coat) side = left ? 1. : -1.;
  float own = left ? 0. : .5;
  if (leg || coat){
    vec3 f = tread(q.x + own, stride, share, .04 + .13 * smoothstep(.5, 3., v)); f *= g; float up = left ? rise.x : rise.y;
    vec2 to = vec2(.05 + f.y + up * (1. - sit), f.x);
    to = mix(to, vec2(.05, .27 + .05 * side), sit); to.y += (ride + scull) * side * .085; vec2 bend = reach(vec2(to.x - .5 + drop, to.y), .23, .22, 1.); if (astride > .5) bend = vec2(.95, .10);
    if (coat){ float front = smoothstep(-.04, .04, p.z), a = mix(min(bend.x - .1, 0.), max(bend.x - .12, 0.), front) + mix(min(-bend.x, 0.), 0., front) * .0; hinge(p, n, hip, a * mix(.75, 1., sit)); if (sit + astride > .5) p.y = max(p.y, .5 - .47 * (1. - astride)); }
    else { vec3 o = vec3(side * .055, .5, 0.), knee = vec3(side * .055, .27, .006), ankle = vec3(side * .057, .05, -.008), k = knee, dummy = vec3(0.); hinge(k, dummy, hip, bend.x);
      if (bone < 4.5) hinge(p, n, hip, bend.x); else { vec3 an = ankle; hinge(an, dummy, knee, bend.y); if (bone < 6.5) hinge(p, n, knee, bend.y); else { hinge(p, n, ankle, f.z * (1. - sit)); p += an - ankle; } p += k - knee; }
      if (astride > .5) p.x += side * (.5 - p.y) * .55; p.x += side * (ride + scull) * .10 * (.5 - p.y); }
    p += shift; return;
  }
  float lean = g * (.045 + .16 * run) + work * .16 + sit * .10 + ride * (.10 + .05 * sin(uTime * 1.1)) + scull * (.05 + pull * .06 * sin(OAR + .6)), twist = .13 * g * sin(6.28318 * (q.x + .25));
  if (arm){
    vec3 a = vec3(side * .108, .79, -.004), e = vec3(side * .16, .632, -.012); float swing = -cos(6.28318 * (q.x + own)) * g * mix(.36, .78, run) - .04 + still * .03 * sin(t * .8 + side), bend = .16 + g * (.18 + 1.15 * run) + .20 * max(swing, 0.);
    float reachUp = work * (.95 + .28 * sin(t * 2.1 + side * .9)); swing += reachUp; bend += work * (.55 + .35 * sin(t * 2.1 + 1.4 + side * .9)); swing += sit * .55 + astride * .45; bend += (sit + astride) * .75;
    swing += ride * mix(.30, .95, step(0., side)); bend += ride * mix(1.25, .35, step(0., side)); // one hand on the rail
    swing += aimed * mix(1.50, .55, step(0., side)); bend *= 1. - .8 * aimed; // the right arm points the way
    float tell = talk * smoothstep(-.2, .9, sin(t * .9)) * step(side, 0.); swing += tell * .55; bend += tell * (1.1 + .25 * sin(t * 3.7));
    if (scull > .5){ vec2 to = vec2(-.135 + .015 * cos(OAR) * pull, .215 - .105 * sin(OAR) * pull), b = reach(to, .165, .175, -1.); swing = b.x; bend = b.y - b.x; p.x += (side * .022 + .095 * sin(OAR) * pull - side * .165) * smoothstep(.80, .47, p.y); }
    vec3 e2 = e, dummy = vec3(0.); hinge(e2, dummy, a, swing); if (bone < 10.5) hinge(p, n, a, swing); else { hinge(p, n, e, swing + bend); p += e2 - e; }
  }
  if (bone == 2.){ vec3 c = vec3(0., .845, 0.); p -= c; spinY(p, n, m.z - twist * .8 + still * .16 * sin(t * .31) * sin(t * .17)); p += c; hinge(p, n, c, lean * .55 + .03 * still * sin(t * .5)); }
  if (bone == 15.) hinge(p, n, vec3(0., .8, -.05), -(g * .10 + run * .42) * (1. + .12 * sin(t * 5.)) + lean);
  if (bone != 0.){ p.xz *= 1. + .007 * still * sin(t * 1.5) * smoothstep(.6, .75, p.y) * smoothstep(.85, .75, p.y); hinge(p, n, vec3(0., .55, 0.), -lean); spinY(p, n, twist); }
  else spinY(p, n, -twist * .5);
  p.x += m.x * (p.y - .1) * .5; p += shift;
}`;
const BEAST = /* glsl */ `
void pose(float bone, inout vec3 p, inout vec3 n, vec4 q, vec4 m, vec2 rise){
  float v = q.y, g = smoothstep(.02, .3, v), t = uTime + m.w * 41., stride = .85 + .42 * v, wave = 6.28318 * q.x; vec3 shift = vec3(.022 * g * sin(wave), .012 * g * cos(wave * 2.), 0.);
  if (bone > 2.5 && bone < 10.5){
    float i = mod(bone - 3., 4.), fore = step(i, 1.5), side = mod(i, 2.) < .5 ? 1. : -1., own = (side > 0. ? 0. : .5) + fore * .13; vec3 f = tread(q.x + own, stride, .64, .085) * g; float z = fore > .5 ? .3 : -.33, up = fore > .5 ? rise.x : rise.y;
    vec3 hip = vec3(0., .78, z), knee = vec3(0., .415, z + (fore > .5 ? .012 : -.012)); vec2 bend = reach(vec2(.07 + f.y + up - .775, f.x + 1e-5), .366, .347, fore > .5 ? 1. : -1.);
    if (bone < 6.5) hinge(p, n, hip, bend.x * smoothstep(.86, .70, p.y)); else { vec3 k = knee, dummy = vec3(0.); hinge(k, dummy, hip, bend.x); hinge(p, n, knee, bend.y); if (p.y < .16) p.yz += vec2(0.); p += k - knee; }
    p.x += shift.x * smoothstep(.1, .8, p.y); return;
  }
  if (bone > .5 && bone < 2.5){ vec3 c = vec3(0., .84, .42); float nod = .05 * g * sin(wave * 2. + .6) + .03 * sin(t * .4); if (bone == 2.){ vec3 h = vec3(0., 1.28, .74); p -= h; spinY(p, n, (1. - g) * .35 * sin(t * .23)); p += h; hinge(p, n, h, -nod * .8 + .02 * sin(t * 1.7)); } hinge(p, n, c, nod); p.x += (1. - g) * .05 * sin(t * .23) * smoothstep(.8, 1.3, p.y); }
  if (bone == 11.){ p.x += (.92 - p.y) * .25 * sin(t * 1.3); }
  p += shift; p.x += m.x * p.y * .3; p.xz *= 1. + .006 * sin(t * 1.1) * step(bone, .5);
}`;
const STILL = /* glsl */ `void pose(float bone, inout vec3 p, inout vec3 n, vec4 q, vec4 m, vec2 rise){
#ifdef TIPPED
  hinge(p, n, vec3(0.), q.z); // tipped to match what it rests on
#endif
#ifdef AFLOAT // a boat: its oar goes from side to side, and all of it rocks
  if (bone == 1.){ vec3 c = vec3(-.2, .16, -.55); float pull = smoothstep(.08, .62, q.y); p -= c; spinY(p, n, .2 * sin(OAR) * pull); p += c; hinge(p, n, c, .05 * cos(OAR) * pull); }
  hinge(p, n, vec3(0.), q.z); float cr = cos(m.z), sr = sin(m.z); p.xy = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y); n.xy = vec2(cr * n.x - sr * n.y, sr * n.x + cr * n.y);
#endif
}`;

const VERTEX = /* glsl */ `
attribute vec4 aN, aJ, aLa, aLb, aP, aQ, aM; attribute vec3 aC, aT; varying vec3 vN, vW, vP, vTint, vTrim; varying vec4 vLa, vLb; varying float vOpen;
void main(){
  vec3 rest = position * SPAN, p1 = rest, n1 = aN.xyz, p2 = rest, n2 = n1; float size = aQ.w, c = cos(aP.w), s = sin(aP.w); vec2 ahead = vec2(s, c), right = vec2(c, -s); vec3 at = aP.xyz; vec2 rise = vec2(0.);
#if RIG != 2
  if (aM.y > .5 && aM.y < 1.5){ // Stand on the ground that is drawn, one foot at a time.
    at.y = land(at.xz) + printed(at.xz);
#if RIG == 0
    rise = vec2(land(at.xz + right * .056 * size), land(at.xz - right * .056 * size));
#else
    rise = vec2(land(at.xz + ahead * .3 * size), land(at.xz - ahead * .33 * size));
#endif
    rise = clamp((rise - at.y) / size, -.12, .12);
  }
#endif
  pose(floor(aJ.x * 255. + .5), p1, n1, aQ, aM, rise);
  if (aJ.z < .996){ pose(floor(aJ.y * 255. + .5), p2, n2, aQ, aM, rise); p1 = mix(p2, p1, aJ.z); n1 = mix(n2, n1, aJ.z); }
  mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 w = R * p1 * size;
#ifdef SLOPED
  float e = .5 * size; vec3 lie = normalize(vec3(land(at.xz - vec2(e, 0.)) - land(at.xz + vec2(e, 0.)), 2. * e, land(at.xz - vec2(0., e)) - land(at.xz + vec2(0., e)))); w.y -= dot(w.xz, lie.xz) / lie.y * SLOPED; // it lies along the ground
#endif
  float gust = .55 + .45 * sin(uTime * 1.3 + at.x * .05 + at.z * .04); w.xz += WIND * aJ.w * size * (.020 * gust + .012 * gust * sin(uTime * 7. + rest.y * 14. + rest.x * 9. + aM.w * 20.)); w.y += aJ.w * size * .006 * sin(uTime * 8. + rest.x * 16. + aM.w * 9.);
  vN = R * n1; vW = at + w; vP = rest; vTint = aC; vTrim = aT; vLa = aLa; vLb = aLb; vOpen = aN.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
export const FIGURE = /* glsl */ `
#ifndef METAL
#define METAL vec3(.30, .29, .28) // a look may name another
#endif
varying vec3 vN, vW, vP, vTint, vTrim; varying vec4 vLa, vLb; varying float vOpen;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); bool under = dot(n, rd) > .25; if (under) n = -n;
  vec4 la = clamp(vLa, 0., 1.); vec2 lb = clamp(vLb.xy, 0., 1.); float rest = max(1. - la.x - la.y - la.z - la.w - lb.x - lb.y, 0.);
  // la: trim, dark, metal, skin. lb: glass, light.
  vec2 u = vP.xy * WEAVE + vP.z * WEAVE * vec2(.7, .3); vec4 d = texture2D(uDetail, u), d2 = texture2D(uDetail, vP.zy * 1.3 + vP.x * .7); float cloth = rest + la.x, near = exp(-dist * .05);
  n = normalize(n + (vec3(d.b - .5, d.a - .5, d.b - d.a) * (cloth * .9 + la.y * .4 + la.w * .25)) * near * ROUGH);
  vec3 a = vTint * rest + vTrim * la.x + vec3(.045, .040, .038) * la.y + METAL * la.z + SKIN * la.w; a *= .74 + .52 * mix(d.g, .5, .35); a *= .80 + .40 * d2.r;
#ifdef FINISH
  FINISH(a, n, vP, la, rest, dist); // what a world adds to its own cloth and stone
#endif
  // Dust settles on whatever faces up, and climbs from the hem.
  float dust = clamp(smoothstep(.42, .0, vP.y + (d2.r - .5) * .22) * .62 + max(n.y, 0.) * .22 * d2.r, 0., .8) * DUSTY; a = mix(a, DUST, dust * (1. - lb.x));
  float open = clamp(vOpen, 0., 1.), lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 4.);
  vec3 c = a * (SUNC * lit + ambient(n) * 1.25 * (.25 + .75 * open));
#if BIOME == 5
  c += a * (nearby(vW, n) + ambient(n) * .8) * (.3 + .7 * open); // fires, lamps and the lighthouses
#endif
  c += a * SUNC * .15 * pow(max(dot(rd, uSunDir), 0.), 3.) * cloth * open; // thin cloth lets the sun through
  c += (a * .5 + .03) * haze(normalize(vec3(rd.x, .15, rd.z))) * graze * 1.5 * open; c += a * SUNC * .10 * smoothstep(-.6, .4, dot(n, uSunDir)) * open * duneShade(vW.xz);
  vec3 r = reflect(rd, n); float spec = la.z * .55 + la.y * .10; if (spec > .01) c += haze(normalize(vec3(r.x, abs(r.y) + .02, r.z))) * spec * (.25 + .75 * graze) * open * .8 + SUNC * spec * pow(max(dot(r, uSunDir), 0.), 26.) * lit * 1.6;
  if (lb.x > .02){ vec3 g = r.y > 0. ? heavenIn(r, 4.) : DUST * (.25 + .9 * max(uSunDir.y, 0.)); vec3 f = vec3(.012, .011, .012) + min(g, vec3(6.)) * mix(vec3(.30, .24, .15), vec3(.9), graze); c = mix(c, f, smoothstep(.3, .7, lb.x)); }
  c = mix(c, vec3(1., .66, .34) * 3.2, lb.y);
#ifdef HEARTH
  c += (a + .04) * vec3(1., .40, .12) * (1. - open) * (under ? 3.4 : 1.6) * smoothstep(.95, .2, abs(vP.x)) * (.88 + .12 * sin(uTime * 7. + vW.x)); // lamplight inside
#endif
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export interface Cloth {
  tint: THREE.Color;
  trim: THREE.Color;
}
interface Making {
  rig?: Rig;
  /** Metres from the camera within which the full model is drawn. */
  near?: number;
  /** And beyond which an even simpler one is, for models that have a version called -far. */
  far?: number;
  defines?: Record<string, string | number>;
  /** GLSL for its surface, where cloth and skin won't do. */
  fragment?: string;
}

/** Any number of copies of one model, each of them somewhere else and doing its own thing. */
export class Figures {
  private kinds: {
    mesh: THREE.Mesh;
    geometry: THREE.InstancedBufferGeometry;
    buffers: THREE.InstancedBufferAttribute[];
  }[] = [];
  private data: Float32Array;
  private last: Float32Array;
  private rig: Rig;
  private near: number;
  private far: number;
  /** How many models there are apart from the simplest. */
  private tiers: number;
  private dt = 0;
  private then = -1;

  constructor(
    private ground: Ground,
    LAND: string,
    model: string,
    private looks: Cloth[],
    { rig = Rig.Person, near = 26, far = 60, defines = {}, fragment = FIGURE }: Making = {},
  ) {
    const n = looks.length;
    this.rig = rig;
    this.near = near;
    this.far = far;
    this.data = new Float32Array(n * 12);
    this.last = new Float32Array(n * 5).fill(NaN);
    for (let i = 0; i < n; i++) this.data[i * 12 + 11] = (i * 0.618) % 1;
    const names = ground.high && near > 0 ? [model, `${model}-light`] : [`${model}-light`];
    this.tiers = names.length;
    if (shape(`${model}-far`)) names.push(`${model}-far`);
    for (const name of names) {
      const { attributes, index, span } = shape(name),
        geometry = new THREE.InstancedBufferGeometry(),
        buffers = [4, 4, 4, 3, 3].map((k) =>
          new THREE.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage),
        );
      for (const k in attributes) geometry.setAttribute(k, attributes[k]);
      ['aP', 'aQ', 'aM', 'aC', 'aT'].forEach((k, i) => geometry.setAttribute(k, buffers[i]));
      geometry.index = index;
      geometry.instanceCount = 0;
      const mesh = new THREE.Mesh(
        geometry,
        ground.material(
          {
            vertexShader: LAND + BONES + [PERSON, BEAST, STILL][rig] + VERTEX,
            fragmentShader: LAND + fragment,
          },
          { side: rig === Rig.Still ? THREE.DoubleSide : THREE.FrontSide },
          { RIG: rig, SPAN: span.toFixed(6), WEAVE: '5.', ROUGH: '1.', DUSTY: '1.', ...defines },
        ),
      );
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      ground.shadows?.cast(mesh);
      this.kinds.push({ mesh, geometry, buffers });
    }
  }
  /**
   * Put one of them somewhere. Steps follow from how far it moved, so the arguments for them that a Troupe takes are
   * not needed here. ground: 1 to stand on the ground, 2 to walk on something above it at height y, and 0 to be carried.
   */
  set(i: number, x: number, y: number, z: number, turn: number, act: number, size: number, ground = 1, look = 0) {
    const { data: d, last: l, rig } = this,
      o = i * 12,
      p = i * 5,
      now = this.ground.uniforms.uTime.value as number;
    if (now !== this.then) {
      this.dt = this.then < 0 ? 0 : Math.min(0.1, Math.max(0, now - this.then));
      this.then = now;
    }
    const far = Math.hypot(x - l[p], z - l[p + 1]);
    if (this.dt > 0 && far < 4) {
      const want = far / this.dt / size,
        v = (l[p + 3] += (want - l[p + 3]) * Math.min(1, this.dt * 7)),
        bend = Math.atan2(Math.sin(turn - l[p + 2]), Math.cos(turn - l[p + 2])) / this.dt;
      if (ground) d[o + 4] = (d[o + 4] + far / size / cycle(v, rig)) % 1;
      l[p + 4] += (Math.max(-1, Math.min(1, bend * v * 0.09)) - l[p + 4]) * Math.min(1, this.dt * 5);
    } else if (!(far < 4)) l[p + 3] = l[p + 4] = 0;
    l[p] = x;
    l[p + 1] = z;
    l[p + 2] = turn;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = turn;
    d[o + 5] = ground || act === Act.Scull ? l[p + 3] : 0;
    d[o + 6] = act;
    d[o + 7] = size;
    d[o + 8] = l[p + 4];
    d[o + 9] = ground;
    d[o + 10] += (look - d[o + 10]) * Math.min(1, this.dt * 4);
  }
  /** Which part of its step someone is in, from 0 to 1, and how fast they go in heights a second. */
  step(i: number): [phase: number, speed: number] {
    return [this.data[i * 12 + 4], this.last[i * 5 + 3] || 0];
  }
  /** Hand them to the graphics card: the full model for those close by, and nothing for those behind the camera. */
  send() {
    const { position, matrixWorld } = this.ground.camera,
      e = matrixWorld.elements,
      { data: d, kinds, looks } = this,
      many = kinds.map(() => 0),
      close = this.near * this.ground.detail,
      remote = this.far * this.ground.detail;
    for (let i = 0; i < looks.length; i++) {
      const o = i * 12,
        size = d[o + 7];
      if (!size) continue;
      const dx = d[o] - position.x,
        dy = d[o + 1] - position.y,
        dz = d[o + 2] - position.z,
        far = Math.hypot(dx, dy, dz);
      if (far > 26 + size * 3 && -(dx * e[8] + dy * e[9] + dz * e[10]) < 0) continue; // well behind, shadow and all
      const k = kinds.length > this.tiers && far > remote ? this.tiers : this.tiers > 1 && far > close ? 1 : 0,
        j = many[k]++,
        [p, q, m, c, t] = kinds[k].buffers;
      p.setXYZW(j, d[o], d[o + 1], d[o + 2], d[o + 3]);
      q.setXYZW(j, d[o + 4], d[o + 5], d[o + 6], size);
      m.setXYZW(j, d[o + 8], d[o + 9], d[o + 10], d[o + 11]);
      c.setXYZ(j, looks[i].tint.r, looks[i].tint.g, looks[i].tint.b);
      t.setXYZ(j, looks[i].trim.r, looks[i].trim.g, looks[i].trim.b);
    }
    kinds.forEach(({ geometry, buffers }, k) => {
      geometry.instanceCount = many[k];
      for (const b of buffers) b.needsUpdate = true;
    });
  }
}
