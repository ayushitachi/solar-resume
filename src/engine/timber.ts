// Everything in Taito's forest that grows or was built: one shader for bark, leaves, boards and stone, and the class that
// decides each frame which copies are worth drawing, and in how much detail.
import * as THREE from 'three';
import type { Ground } from './ground';

const VERTEX = /* glsl */ `
attribute vec4 aR, aA, aB, aK; attribute vec3 aC; attribute vec2 aU; varying vec3 vN, vW, vC; varying vec4 vR, vK; varying vec2 vU; varying float vUp, vThin;
void main(){ // aA: place and turn, with its y sunk into the ground. aB: height, width, tone and snow. aK: which twig, kind of bark, glow and lean.
  float c = cos(aA.w), s = sin(aA.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 q = position * vec3(aB.y, aB.x, aB.y), m = normalize(normal / vec3(aB.y, aB.x, aB.y)); vec3 at = vec3(aA.x, FIXED > .5 ? aA.y : land(aA.xz) + aA.y, aA.z);
  if (aR.x > 6.5 && aR.x < 7.5) q.y += aB.w * .16 * step(.2, m.y); // snow lies thick on a roof
  q.x += aK.w * q.y; vN = R * m; vUp = q.y; q = R * q; float leaf = step(.5, aR.x) * step(aR.x, 1.5), t = uTime + aB.z * 50.;
#ifdef GROWS
  float bend = q.y * position.y * .0055; q.xz += WIND * bend * (.7 + .8 * sin(t * .55)) + vec2(WIND.y, -WIND.x) * bend * sin(t * .43);
  q += leaf * aR.z * aB.x * position.y * vec3(sin(t * 1.7 + aR.w * 40.), .6 * sin(t * 2.3 + aR.w * 70.), cos(t * 1.9 + aR.w * 55.)) * .0035;
#endif
  vW = at + q; vR = aR; vK = vec4(aB.w, aK.y, aK.z, aB.z); vC = aC; vThin = distance(aA.xz, cameraPosition.xz);
  if (leaf > .5) vU = (vec2(mod(aK.x, 4.), floor(aK.x * .25 + .01)) + vec2(mix(aU.x, 1. - aU.x, step(.5, fract(aR.w * 7.))), 1. - aU.y)) * .25; else vU = vec2(aU.x, aU.y * mix(1., aB.x, float(GROWN)));
#ifdef INKED
  // Seen from above: each point is moved to where its shadow falls.
  float up = max(vW.y - land(vW.xz), 0.); vec2 to = vW.xz - uSunDir.xz / uSunDir.y * up; up = max(vW.y - land(to), 0.); to = vW.xz - uSunDir.xz / uSunDir.y * up; gl_Position = vec4(to / INKED, 0., 1.);
#else
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
#endif
}`;
/** Only the outline, for shadows. */
const OUTLINE = /* glsl */ `
varying vec4 vR; varying vec2 vU; uniform sampler2D uTwigs;
void main(){ if (vR.x > .5 && vR.x < 1.5 && texture2D(uTwigs, vU).a < .42) discard; gl_FragColor = vec4(1., 0., 0., 0.); }`;
const FRAGMENT = /* glsl */ `
varying vec3 vN, vW, vC; varying vec4 vR, vK; varying vec2 vU; varying float vUp, vThin; uniform sampler2D uTwigs;
/** Bark splits into long plates as a trunk grows. How far a point stands out. */
float plates(vec2 u, float a, float b){ vec4 d = texture2D(uDetail, u * vec2(1., .16) * a), e = texture2D(uDetail, u * vec2(1., .30) * a * 3.); float r = abs(d.r * 2. - 1.) * .75 + abs(e.r * 2. - 1.) * .35; return smoothstep(.02, b, r); }
/** Moss or snow, wherever it can hold on. */
float settled(vec3 n, float d, float low, float high){ return smoothstep(low, high, n.y + (d - .5) * .7); }
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN + vec3(0., 1e-4, 0.)), c; float role = floor(vR.x + .5), open = vR.y, near = exp(-dist * .035), snow = vK.x;
  vec2 grain = fract(52.98 * fract(gl_FragCoord.xy * mat2(.0671, .00584, .00584, .0671)));
  if (role == 1.){
    vec2 g = fwidth(vU) * 1024.; float far = max(log2(max(max(g.x, g.y), 1.)), 0.); vec4 t = texture2D(uTwigs, vU); if (t.a * (1. + far * FULL) < .45) discard; // small copies lose their edges, so they are given some back
    if (dist < 5.5 && grain.x > smoothstep(1.8, 5.5, dist)) discard; // never in the visitor's face
    vec2 cell = floor(vU * 4.); float which = cell.x + cell.y * 4., wood = smoothstep(.8, .95, t.b), petal = smoothstep(.3, .45, t.b) * smoothstep(.65, .55, t.b) * step(abs(which - 8.), .5), berry = smoothstep(.65, .7, t.b) * smoothstep(.85, .8, t.b) * step(abs(which - 5.), .5); vec3 leaf = vC * mix(vec3(.72, .86, .62), vec3(1.30, 1.10, .95), t.r * .6 + fract(vR.w * 13.) * .4) * (.42 + .78 * t.g);
    leaf = mix(leaf, PETAL * (.6 + .5 * t.g), petal); leaf = mix(leaf, vec3(.42, .03, .03), berry); leaf = mix(leaf, vec3(.10, .07, .05), wood); float white = snow * smoothstep(.10, .55, n.y + (t.g - .5) * .9 + (fract(vR.w * 5.) - .5) * .5); leaf = mix(leaf, vec3(.52, .58, .68), white);
    float s = sunOn(vW, n, dist, vUp), face = dot(n, uSunDir), through = max(dot(rd, uSunDir), 0.); 
    c = leaf * (SUNC * s * (.62 * clamp(face * .75 + .35, 0., 1.)) + ambient(n) * (.30 + .95 * open * open)); // the middle of a crown is dark
    c += leaf * vec3(1.05, 1.1, .55) * SUNC * s * (.16 + .85 * pow(through, 3.)) * (1. - white) * (1. - wood) * open; // light comes through leaves
  } else {
    float y = vU.y, wet = 0., shine = 0.; vec3 a, side = normalize(cross(n, vec3(0., 1., .001))), over = cross(side, n); vec2 bump = vec2(0.); float big = texture2D(uDetail, vW.xz * .045 + vW.y * .03).r, mid = texture2D(uDetail, (abs(n.y) > .6 ? vW.xz : vec2(vW.x + vW.z, vW.y)) * .23).r;
    if (role == 0.){ // bark. The kinds: 0 pine, 1 birch, 2 spruce, 3 a giant, 4 a peeled log
      vec2 u = vec2(vU.x, y * .16); float kind = vK.y, e = .012, k, k1, k2;
      if (kind > .5 && kind < 1.5){ // birch: white paper with dark lines round it, and black where it has split
        vec4 d = texture2D(uDetail, u * vec2(.5, 6.)), f = texture2D(uDetail, u * vec2(.35, 1.6) + .3); float line = smoothstep(.66, .78, d.r) * .8, scar = smoothstep(.70, .80, f.r) + smoothstep(3.2, .2, vUp + (f.r - .5) * 3.); a = mix(vec3(.60, .565, .50) * (.8 + .35 * f.g), vec3(.20, .15, .12), line * .7); a = mix(a, vec3(.035, .03, .028), clamp(scar, 0., 1.) * .92); bump = (d.ba - .5) * .7 * near;
      } else if (kind > 3.5){ vec4 d = texture2D(uDetail, vec2(vU.x * 2., y * .10) + vR.w), f = texture2D(uDetail, vec2(vU.x * 5., y * .22) + vR.w); a = mix(vec3(.085, .055, .036), vec3(.30, .205, .130), d.r * .55 + f.g * .45) * (.8 + .4 * vR.w); a *= mix(vec3(1.), vec3(.8, .84, .9), big); a *= 1. - .6 * smoothstep(.70, .76, texture2D(uDetail, vec2(vU.x * 3., y * .05) + vR.w * 3.).r); bump = vec2(f.b - .5, (f.a - .5) * .2) * 1.2 * near; }
      else {
        float thick = kind > 2.5 ? .42 : .55; u *= kind > 2.5 ? vec2(1., .6) : vec2(1., 1.2); k = plates(u, 1., thick); if (dist < 70.){ k1 = plates(u + vec2(e, 0.), 1., thick); k2 = plates(u + vec2(0., e), 1., thick); bump = vec2(k - k1, k - k2) * 1.5 * smoothstep(70., 20., dist); } vec4 f = texture2D(uDetail, u * vec2(4., 2.6));
        a = mix(vec3(.030, .022, .018), mix(vec3(.150, .105, .078), vec3(.215, .175, .145), big), k * (.55 + .6 * f.g)); bump += (f.ba - .5) * .5 * near;
        if (kind < .5) a = mix(a, vec3(.40, .165, .066) * (.40 + .75 * k), smoothstep(.22, .52, vUp / 34. + (big - .5) * .2)); // a pine turns copper as it climbs
        a = mix(a, vec3(.27, .30, .225) * (.55 + .6 * f.g), smoothstep(.60, .78, mid) * .55 * k); // lichen
      }
    } else if (role == 2. || role == 3.){ // boards, plain or painted
      vec4 d = texture2D(uDetail, vec2(vU.x * 1.1, y * .07) + vR.w * 7.), f = texture2D(uDetail, vec2(vU.x * 3.7, y * .16) + vR.w * 3.); a = mix(vec3(.105, .075, .052), vec3(.31, .235, .165), d.r * .5 + f.g * .5) * (.72 + .5 * vR.w); if (role == 3.){ vec3 paint = vR.w > .8 ? vec3(.62, .58, .50) : vC; a = mix(paint * (.75 + .35 * f.g), a * .8, smoothstep(.66, .80, f.r * .6 + mid * .4)); } bump = vec2(f.b - .5, 0.) * .9 * near;
    } else if (role == 4.){ // a warm pane
      float beat = .90 + .06 * sin(uTime * 2.1 + vK.w * 90.) + .04 * sin(uTime * 7.3 + vK.w * 40.); c = vec3(1., .56, .20) * (1.5 + 1.6 * pow(max(dot(n, -rd), 0.), 2.)) * beat * (.75 + .4 * mid) * (vR.w > .4 ? 1.5 : 1.); gl_FragColor = clean(veil(c, rd, dist, vW.y)); return;
    } else if (role == 5.){ a = vec3(.022, .021, .021); shine = .35; }
    else if (role == 6.){ vec3 w = abs(n); vec2 u = (w.y > .6 ? vW.xz : w.x > w.z ? vW.zy : vW.xy); vec4 d = texture2D(uDetail, u * .42 + vR.w), f = texture2D(uDetail, u * 1.4); a = mix(vec3(.090, .088, .082), vec3(.27, .262, .240), d.r * .6 + f.g * .4); a = mix(a, vec3(.34, .36, .29), smoothstep(.68, .80, d.r) * .6); bump = (d.ba - .5) * 1.1 + (f.ba - .5) * .8 * near; }
    else if (role == 7.){ vec4 d = texture2D(uDetail, vec2(vW.x + vW.z, vW.y) * .9 + vR.w * 5.); a = mix(vec3(.070, .056, .048), vec3(.185, .152, .126), d.g * .6 + d.r * .4) * (.55 + .75 * vR.w); bump = (d.ba - .5) * near; }
    else { float r = length(vU), ringed = .5 + .5 * sin(r * 34. + texture2D(uDetail, vU * .3).r * 9.); a = mix(vec3(.20, .135, .080), vec3(.42, .300, .185), ringed * .6 + .2) * (.7 + .4 * vR.w); a = mix(a, vec3(.06, .042, .032), smoothstep(.86, .95, r)); }
    n = normalize(n + side * bump.x + over * bump.y);
    float hold = role == 0. ? (vK.y > 3.5 ? .25 : 1.) : role == 6. ? 1.25 : role == 7. ? .85 : role == 2. ? .28 : .12; hold *= MOSS; float foot = role == 0. && vK.y < 3.5 ? smoothstep(vK.y > 2.5 ? 11. : 2.6, 0., vUp + (mid - .5) * 6.) * (.35 + .65 * smoothstep(.5, -.7, dot(n, normalize(vec3(uSunDir.x, 0., uSunDir.z))))) : 0.; // moss likes the foot of a tree, on the side away from the Sun
    float moss = clamp(settled(n, mid, .35, .85) + foot * smoothstep(.25, .6, mid), 0., 1.) * hold; if (moss > .01){ vec4 f = texture2D(uDetail, (abs(n.y) > .5 ? vW.xz : vec2(vW.x - vW.z, vW.y)) * 1.7); a = mix(a, blend(seasonsAt(vW.xz), vec3(.085, .125, .026), vec3(.120, .115, .030), vec3(.060, .078, .040), vec3(.115, .165, .035)) * (.55 + .9 * f.g), clamp(moss, 0., .94)); n = normalize(n + vec3(f.b - .5, 0., f.a - .5) * moss * .9 * near); }
    float white = snow * smoothstep(.22, .50, n.y + (mid - .5) * .55 + .34 * dot(n.xz, WIND) * step(role, .5)); a = mix(a, vec3(.46, .52, .62), white);
    float s = sunOn(vW, n, dist, vUp), lit = max(dot(n, uSunDir), 0.) * s, foots = role == 0. ? mix(.45, 1., smoothstep(-.3, 2.2, vUp)) : 1.;
    c = a * (SUNC * lit + ambient(n) * (.3 + .7 * open) * foots) + (vUp < 14. ? a * lamps(vW, vUp) : vec3(0.)); vec3 r = reflect(rd, n); float graze = pow(max(1. + dot(n, rd), 0.), 4.); float glint = graze * .22 + shine * .25; if (glint > .004) c += haze(normalize(vec3(r.x, abs(r.y) + .05, r.z))) * glint * open * foots;
#ifdef GIANTS
    if (role == 0. && vK.y > 2.5 && vK.y < 3.5){ float k = plates(vec2(vU.x, y * .16) * vec2(1., .6), 1., .42), rise = pow(.5 + .5 * sin(y * .16 - uTime * .8 + vK.w * 9.), 4.); c += vec3(1., .40, .07) * pow(max(1. - k, 0.), 8.) * rise * .42 * smoothstep(60., 6., vUp) * (1. - moss); } // sap rises in the splits
#endif
  }
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

/** One copy of a shape: a tree, a stone or a house. */
export interface Growth {
  x: number;
  z: number;
  /** Metres it is sunk into the ground, or its height above zero where the whole group is fixed. */
  y?: number;
  turn: number;
  /** Tall and wide, as multiples of the shape. */
  tall: number;
  wide?: number;
  tone?: number;
  snow?: number;
  twig?: number;
  bark?: number;
  lean?: number;
  tint?: THREE.Color;
}
interface Making {
  /** How large one is, in multiples of tall, for telling whether it is in view. */
  span?: number;
  /** Metres within which the full shape is drawn, and beyond which nothing is. */
  near?: number;
  far?: number;
  /** Moves in the wind, and its shape is one unit tall. */
  grows?: boolean;
  fixed?: boolean;
  shadow?: boolean;
  /** defines.FULL: how much small copies thicken, so that a far crown isn't thinner than a near one. */
  defines?: Record<string, string | number>;
}
const FIELDS: [name: string, size: number][] = [
  ['aA', 4],
  ['aB', 4],
  ['aK', 4],
  ['aC', 3],
];
const WHITE = new THREE.Color(1, 1, 1);

/** All copies of one shape. */
export class Stand {
  private kinds: { geometry: THREE.InstancedBufferGeometry; buffers: THREE.InstancedBufferAttribute[] }[] = [];
  private data: Float32Array;
  private balls: THREE.Sphere[];
  private away: Float32Array;
  private order: Uint16Array;
  private near: number;
  private far: number;
  private then = new THREE.Vector3(1e9);
  private readonly shades: boolean;

  constructor(
    private ground: Ground,
    private LAND: string,
    full: THREE.BufferGeometry,
    light: THREE.BufferGeometry,
    list: Growth[],
    { span = 0.6, near = 90, far = 1e9, grows = false, fixed = false, shadow = true, defines = {} }: Making = {},
  ) {
    const n = list.length;
    this.away = new Float32Array(n);
    this.order = Uint16Array.from({ length: n }, (_, i) => i);
    this.near = near;
    this.far = far;
    this.shades = shadow && !!ground.shadows;
    this.data = new Float32Array(
      list.flatMap((g) => [
        ...[g.x, g.y ?? 0, g.z, g.turn],
        ...[g.tall, g.wide ?? g.tall, g.tone ?? 0.5, g.snow ?? 0],
        ...[g.twig ?? 0, g.bark ?? 0, 1, g.lean ?? 0],
        ...(g.tint ?? WHITE).toArray(),
      ]),
    );
    this.balls = list.map(
      (g) =>
        new THREE.Sphere(
          new THREE.Vector3(g.x, g.tall * 0.5 * span + (fixed ? (g.y ?? 0) : 0), g.z),
          g.tall * span + 8,
        ),
    ); // eight metres to spare for the hills
    this.set = {
      FIXED: fixed ? '1.' : '0.',
      GROWN: grows ? 1 : 0,
      FULL: '.13',
      MOSS: '1.',
      PETAL: 'vec3(.80, .74, .72)',
      ...(grows ? { GROWS: 1 } : {}),
      ...defines,
    };
    const material = ground.material(
      { vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT },
      { side: THREE.DoubleSide },
      this.set,
    );
    // The full shape, the light one, and the light one again for shadows, which trees behind the camera cast as well.
    for (const [i, model] of [full, light, ...(this.shades ? [light] : [])].entries()) {
      const geometry = new THREE.InstancedBufferGeometry(),
        buffers = FIELDS.map(([, size]) =>
          new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage),
        );
      geometry.index = model.index;
      for (const k in model.attributes) geometry.setAttribute(k, model.attributes[k]);
      FIELDS.forEach(([name], k) => geometry.setAttribute(name, buffers[k]));
      geometry.instanceCount = 0;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      if (i < 2) ground.scene.add(mesh);
      else ground.shadows!.cast(mesh, LAND + OUTLINE);
      this.kinds.push({ geometry, buffers });
    }
  }
  private set: Record<string, string | number>;

  /** The height of the ground is known now, so hills no longer hide what stands on them. */
  settle(height: (x: number, z: number) => number) {
    if (this.set.FIXED === '1.') return;
    for (const { center } of this.balls) center.y += height(center.x, center.z);
    this.then.set(1e9, 0, 0);
  }

  /** The shadows of all of them on the ground, as seen from above. For a picture that is drawn once. */
  inked(half: number): THREE.Mesh {
    const from = this.kinds[1].geometry,
      g = new THREE.InstancedBufferGeometry(),
      n = this.balls.length;
    g.index = from.index;
    for (const k of ['position', 'normal', 'aR', 'aU']) g.setAttribute(k, from.attributes[k]);
    let o = 0;
    for (const [name, size] of FIELDS) {
      const a = new Float32Array(n * size);
      for (let i = 0; i < n; i++) a.set(this.data.subarray(i * 15 + o, i * 15 + o + size), i * size);
      g.setAttribute(name, new THREE.InstancedBufferAttribute(a, size));
      o += size;
    }
    g.instanceCount = n;
    const material = this.ground.material(
      { vertexShader: this.LAND + VERTEX, fragmentShader: this.LAND + OUTLINE },
      {
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      },
      { ...this.set, INKED: half.toFixed(1) },
    );
    delete material.defines.BAKED; // the ground is worked out after this
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Choose what to draw. view: what the camera sees. */
  send(eye: THREE.Vector3, view: THREE.Frustum, turned: boolean) {
    const { kinds, data, balls, then } = this;
    if (!turned && then.distanceToSquared(eye) < 0.04) return;
    then.copy(eye);
    const many = kinds.map(() => 0),
      close = this.near * (0.45 + 0.55 * this.ground.detail) * (this.ground.high ? 1 : 0.6),
      put = (k: number, i: number) => {
        let o = i * 15;
        const j = many[k]++;
        kinds[k].buffers.forEach((b, f) => {
          const size = FIELDS[f][1];
          (b.array as Float32Array).set(data.subarray(o, o + size), j * size);
          o += size;
        });
      };
    // The nearest are drawn first, and hide most of what is behind them before any time is spent on it.
    balls.forEach(({ center }, i) => (this.away[i] = Math.hypot(center.x - eye.x, center.z - eye.z)));
    this.order.sort((a, b) => this.away[a] - this.away[b]);
    for (const i of this.order) {
      const away = this.away[i];
      if (away > this.far) break;
      if (this.shades && away < 330) put(2, i);
      if (away < balls[i].radius || view.intersectsSphere(balls[i])) put(away < close ? 0 : 1, i);
    }
    kinds.forEach(({ geometry, buffers }, k) => {
      geometry.instanceCount = many[k];
      if (many[k])
        buffers.forEach((b) => {
          b.clearUpdateRanges();
          b.addUpdateRange(0, many[k] * b.itemSize);
          b.needsUpdate = true;
        });
    });
  }
}
