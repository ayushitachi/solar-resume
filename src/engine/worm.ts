// The sand worms of Afrek. A long body follows the path its head took, sinking into the sand and rising out of it again.
// It wears plates that overlap like roof tiles, and its mouth opens in petals lined with teeth. Two that are far bigger
// than the one people ride live out past the rim, and now and then they break the surface.
import * as THREE from 'three';
import type { Ground } from './ground';
import { C } from './models';
import type { Realm } from './realm';
import { type Going, Ride } from './ride';
import { Figures, Rig } from './figure';

const N = 28; // points along the spine
const GAP = 4.2; // metres between them, for the one that is ridden
const GIRTH = 4.2;
const SEAT = 17; // how far behind the front the visitor stands
const LONG = (N - 1) * GAP;
const THROAT = 11; // metres of the inside of the mouth that can be seen
const PLATE = 2.7;

/** Its shape, shared by the body and the teeth. Lengths are for the one that is ridden, and uBig makes it larger. */
const BODY = /* glsl */ `
uniform vec3 uSpine[${N}]; uniform float uBig, uGape;
vec3 spine(float t){ // a smooth curve through the points
  float k = clamp(t, 0., 1.) * ${N - 1}., i = min(floor(k), ${N - 2}.), f = k - i; int a = int(i); vec3 p0 = uSpine[max(a - 1, 0)], p1 = uSpine[a], p2 = uSpine[a + 1], p3 = uSpine[min(a + 2, ${N - 1})];
  return .5 * (2. * p1 + (p2 - p0) * f + (2. * p0 - 5. * p1 + 4. * p2 - p3) * f * f + (3. * p1 - p0 - 3. * p2 + p3) * f * f * f);
}
void frame(float t, out vec3 at, out vec3 go, out vec3 side, out vec3 up){ float e = .012; at = spine(t); go = normalize(spine(max(t - e, 0.)) - spine(t + e) + vec3(0., 0., 1e-5)); side = normalize(cross(vec3(0., 1., 0.), go) + vec3(1e-5, 0., 0.)); up = cross(go, side); }
/** How wide it is m metres behind the lip. */
float girth(float m){
  float t = m / ${LONG.toFixed(1)}, lip = mix(.50, .93, uGape), head = mix(lip, 1., smoothstep(0., mix(11., 6., uGape), m)), tail = 1. - pow(clamp((t - .42) / .60, 0., 1.), 1.7), f = fract(m / ${PLATE}), breath = 1. + .035 * sin(m * .16 - uTime * 2.6);
  return ${GIRTH.toFixed(1)} * (.05 + .95 * tail) * head * breath * (1. + (.070 * (1. - pow(f, .8)) - .045 * smoothstep(.80, 1., f)) * smoothstep(1.5, 5., m));
}
/** Petals: how far the edge of the mouth reaches forward round its rim. */
float petal(float a){ float k = abs(fract(a / 6.28318 * 5. + .25) - .5) * 2.; return (1. - k * k) ; }
/** Fine relief of a plate: q is metres along, and turns round the body. */
float hide(vec2 q){
  float n = floor(q.x / ${PLATE}), f = fract(q.x / ${PLATE}), cells = 19., x = q.y * cells + mod(n, 2.) * .5 + sin(f * 3. + n) * .10, e = abs(fract(x) - .5) * 2.; float h = smoothstep(1., .72, e) * smoothstep(0., .10, f) * smoothstep(1., .93, f) * .50; h += .22 * pow(1. - e, 1.5) * (1. - f); // tiles, each with a keel
  vec2 u = vec2(q.y * 4., q.x * .152); h += (textureLod(uDetail, u, 0.).r - .5) * .45 + (textureLod(uDetail, u * vec2(3., 2.6), 1.).r - .5) * .22; h += (textureLod(uDetail, vec2(q.y * 2., q.x * .9), 0.).r - .5) * .30; return h + .10 * sin(f * 22. + textureLod(uDetail, u * .5, 0.).r * 7.);
}
`;
const SHADER = {
  vertex: /* glsl */ `
${BODY}
varying vec3 vN, vW, vT, vB; varying vec2 vQ; varying float vIn;
vec3 skin(float m, float a, out vec3 out2){ // m below zero is the inside of the mouth
  float inner = step(m, 0.), d = abs(m); vec3 at, go, side, up; frame((inner > .5 ? d * .8 : d) / ${LONG.toFixed(1)}, at, go, side, up);
  float c = cos(a), s = sin(a), r = inner > .5 ? girth(0.) * mix(.965, .30, smoothstep(0., ${THROAT}., d)) * mix(.04, 1., smoothstep(${THROAT}., ${THROAT - 1}.4, d)) * (1. - .05 * pow(.5 + .5 * sin(d * 4.2), 2.) * smoothstep(.4, 2., d)) : girth(d); out2 = side * c + up * s;
  float lie = s < 0. ? .86 : .96, edge = smoothstep(4.5, 0., d); r *= 1. - .10 * edge * (1. - petal(a)); at += go * uBig * edge * edge * (petal(a) * 2.6 - .8) ; at += out2 * uBig * edge * edge * uGape * petal(a) * .7;
  if (inner < .5) r += .11 * hide(vec2(d, a / 6.28318)) * smoothstep(.5, 3., d) * (1. - .6 * smoothstep(80., 112., d));
  return at + (side * c + up * s * lie) * r * uBig;
}
void main(){
  float m = position.x, a = position.y; vec3 o, x; vec3 p = skin(m, a, o), pa = skin(m + .10, a, x), pb = skin(m, a + .012, x); vec3 t = pa - p, b = pb - p; vec3 k0 = cross(b, t); float l2 = dot(k0, k0); vN = l2 > 1e-12 ? k0 / sqrt(l2) : o; if (dot(vN, o) < 0.) vN = -vN; if (m < 0.) vN = -vN;
  vT = t / max(length(t), 1e-5); vB = b / max(length(b), 1e-5); vW = p; vQ = vec2(m, a); vIn = step(m, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragment: /* glsl */ `
${BODY.replace('uniform vec3 uSpine', 'uniform vec3 uSpine')}
uniform float uStir; varying vec3 vN, vW, vT, vB; varying vec2 vQ; varying float vIn;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN + 1e-5); float m = vQ.x, round2 = vQ.y / 6.28318, deep = (vW.y - land(vW.xz)) / uBig, near = exp(-dist / uBig * .014);
  vec4 broad = texture2D(uDetail, vec2(round2 * 1., m * .038)), mid = texture2D(uDetail, vec2(round2 * 5., m * .19)), grit = texture2D(uDetail, vec2(round2 * 19., m * .72)); vec3 c;
  if (vIn > .5){ // down the throat
    float d = -m, k = smoothstep(0., ${THROAT}., d); vec3 a = mix(vec3(.20, .080, .055), vec3(.09, .022, .020), k) * (.6 + .7 * mid.r); float lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist); c = a * (SUNC * lit + ambient(n) * mix(.75, .05, smoothstep(0., .6, k))); c += vec3(1., .36, .09) * pow(k, 2.) * (.55 + .25 * sin(uTime * 1.3)) * uStir; vec3 r = reflect(rd, n); c += haze(normalize(vec3(r.x, abs(r.y), r.z))) * .10 * (1. - k) * mid.g;
    gl_FragColor = clean(veil(c, rd, dist, vW.y)); return;
  }
  float e1 = .05, e2 = .0016, h = hide(vec2(m, round2)), hx = hide(vec2(m + e1, round2)) - h, hy = hide(vec2(m, round2 + e2)) - h; float bump = near * .17; n = normalize(n - vT * hx / e1 * bump - vB * hy / (e2 * 6.28318 * ${GIRTH.toFixed(1)}) * bump + ((grit.b - .5) * vB + (grit.a - .5) * vT) * 1.1 * near);
  float f = fract(m / ${PLATE}), up = sin(vQ.y), seam = smoothstep(.86, .97, f) * step(2., m), lap = smoothstep(0., .10, f);
  // Old horn: pale and scoured on top, darker below, with rings of growth.
  vec3 a = mix(vec3(.040, .029, .025), vec3(.180, .122, .082), smoothstep(.15, .95, broad.r * .45 + mid.r * .25 + .30 * h)); a = mix(a, a * vec3(.62, .54, .50), smoothstep(.1, -.8, up)); a *= .72 + .55 * grit.g * near + .28 * (1. - near); a *= mix(.62, 1.12, smoothstep(.95, .1, f)); a = mix(a, vec3(.36, .235, .145), smoothstep(5., 0., m) * .5);
  float open = mix(.30, 1., lap) * (1. - .72 * seam) * mix(.45, 1., smoothstep(-.9, .5, up)) * mix(.35, 1., smoothstep(-.2, 2.6, deep)) * (.55 + .45 * smoothstep(-.25, .30, h));
  float lying = smoothstep(.55, 1., up) * smoothstep(.36, .80, broad.r * .35 + mid.r * .25 + (1. - h) * .55) * .78; lying = max(lying, smoothstep(1.3, -.1, deep + (mid.r - .5) * 1.6)); a = mix(a, SAND * (.86 + .3 * grit.g), lying); n = normalize(mix(n, normalize(vN + vec3(0., .4, 0.)), lying * .5)); // sand lies on its back and climbs its sides
  float lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 4.); vec3 r = reflect(rd, n);
  c = a * (SUNC * lit + ambient(n) * open); c += (haze(normalize(vec3(r.x, abs(r.y) + .03, r.z))) * (.035 + .40 * graze) * open + SUNC * lit * .11 * pow(max(dot(r, uSunDir), 0.), 14.)) * (1. - lying) * (.5 + .8 * h);
  float d1 = abs(m - ${(SEAT - 1.35).toFixed(2)}), d2 = abs(m - ${(SEAT + 1.35).toFixed(2)}), strap = uBig < 1.5 ? smoothstep(.20, .15, min(d1, d2)) : 0.; c = mix(c, vec3(.055, .038, .028) * (SUNC * lit * .8 + ambient(n)) * (.7 + .6 * grit.g), strap);
  // The light that runs under the desert runs through it too, deep between the plates.
  float run = fract((m - uTime * 22.) / 60.), pulse = pow(max(1. - run, 0.), 8.), gap = smoothstep(.950, .970, f) * step(4., m) * (1. - smoothstep(-.2, -.7, up)) * smoothstep(.45, .75, mid.r); c += vec3(1., .47, .13) * gap * (.02 + pulse * 1.3 * uStir) * (1. - lying);
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};
const TEETH = {
  vertex: /* glsl */ `
${BODY}
attribute vec4 aS; varying vec3 vN, vW; varying float vAlong;
void main(){ // aS: how deep it sits, where round the mouth, its length, its lean
  vec3 at, go, side, up; float d = aS.x, a = aS.y; frame(d * .8 / ${LONG.toFixed(1)}, at, go, side, up); float c = cos(a), s = sin(a), r = girth(0.) * mix(.965, .30, smoothstep(0., ${THROAT}., d)) * .99, edge = smoothstep(4.5, 0., d); r *= 1. - .10 * edge * (1. - petal(a)); vec3 o = side * c + up * s, root = at + (side * c + up * s * (s < 0. ? .86 : .96)) * r * uBig + go * uBig * edge * edge * (petal(a) * 2.6 - .8) + o * uBig * edge * edge * uGape * petal(a) * .7;
  vec3 way = normalize(-o * (.55 + .55 * aS.w) + go * (1.05 - .5 * aS.w)), across = normalize(cross(go, o)), out2 = normalize(cross(way, across)); float l = position.y; vec3 bow = -o * l * l * .28 * aS.z; vec3 p = root + (across * position.x + out2 * position.z) * (.10 + .05 * aS.z) * uBig + (way * l * aS.z + bow) * uBig;
  vN = normalize(across * normal.x + out2 * normal.z + way * .25); vW = p; vAlong = l; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragment: /* glsl */ `
varying vec3 vN, vW; varying float vAlong;
void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; vec3 a = mix(vec3(.10, .055, .038), vec3(.40, .30, .20), smoothstep(0., .55, vAlong)); float lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 3.);
  vec3 c = a * (SUNC * (lit + .10 * vAlong * max(dot(rd, uSunDir), 0.)) + ambient(n) * (.25 + .75 * vAlong)) + haze(normalize(vec3(rd.x, .1, rd.z))) * graze * .25; gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};
const DUST = {
  vertex: /* glsl */ `
uniform float uPx, uNow, uBig; attribute vec4 aS; attribute vec4 aT; varying float vA, vSeed, vAge; varying vec3 vW;
void main(){ // aS: where it was thrown up, and when. aT: which way it flies, and how big it is.
  float t = (uNow - aS.w) / ((2.6 + aT.w * .8) * sqrt(uBig)), k = max(t, 0.); vec3 w = aS.xyz + aT.xyz * uBig * (1. - exp(-k * 2.6)) + vec3(WIND.x, 0., WIND.y) * (3.4 * k + 2. * k * k) * uBig + vec3(0., .9 * k - 2.4 * k * k * step(aT.w, 1.5), 0.) * uBig;
  w.y = max(w.y, land(w.xz) + .2); float size = (.9 + 3.2 * sqrt(k)) * aT.w * uBig; vA = t < 0. || t > 1. ? 0. : smoothstep(0., .05, t) * pow(1. - t, 1.6); vSeed = fract(aS.w * 7.13 + aT.x); vAge = k;
  vW = w; vec4 m = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * projectionMatrix[1][1] * size / max(-m.z, .1), 0., 420.) * step(.001, vA); vA *= smoothstep(2., 11., -m.z);
}`,
  fragment: /* glsl */ `
varying float vA, vSeed, vAge; varying vec3 vW;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1. || vA < .004) discard; vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; float turn = vSeed * 6.283 + vAge * .5; vec2 u = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q; float puff = texture2D(uDetail, u * .085 + vSeed * 7.).r * .62 + texture2D(uDetail, u * .21 + vSeed * 3.).r * .38, body = smoothstep(1., .1, d + (puff - .5) * 1.1) * square(1. - d * d), a = vA * body * .55;
  vec2 l = normalize((viewMatrix * vec4(uSunDir, 0.)).xy + 1e-4); float lit = clamp(.55 + .45 * dot(vec2(q.x, -q.y), l) + (puff - .5) * .8, 0., 1.2), sun = duneShade(vW.xz - uSunDir.xz * 2.); vec3 c = SAND * 1.12 * (SUNC * .52 * lit * sun + ambient(vec3(0., .6, 0.)) * .95) + vec3(1., .72, .42) * pow(max(dot(rd, uSunDir), 0.), 6.) * .8 * sun * (1. - a);
  gl_FragColor = vec4(veil(c, rd, dist, vW.y) * a, a); }`,
};

export class Worm extends Ride {
  readonly pace = 21;
  readonly rush = 44;
  readonly agile = 0.95;
  readonly room = 5.6;
  readonly back = 21;
  readonly reach = 44;
  readonly stop = 62;
  override readonly leave = true;
  /** How the seat is tipped, as nose down and right side down. */
  tip = 0;
  private spine = Array.from({ length: N }, (_, i) => new THREE.Vector3(0, -400, i * GAP));
  /** Where the head has been, newest first, one step apart. */
  private path: THREE.Vector3[] = [];
  private run = 0;
  /** 0 lying low in the sand, 1 up and moving. */
  private up = 1;
  private stir = { value: 1 };
  private now = { value: 0 };
  private gape = { value: 0 };
  private yawn = 0;
  private dust: { at: THREE.BufferAttribute; to: THREE.BufferAttribute; next: number; owed: number };
  private saddle?: Figures;
  private goal = { turn: 0, x: 0, z: 0 };
  private furrow = 0;
  private girth: number;
  private gap: number;

  constructor(
    realm: Realm,
    private ground: Ground,
    LAND: string,
    /** How many times larger than the one that is ridden. Anything above 1 is wild. */
    private big = 1,
  ) {
    super(realm);
    this.girth = GIRTH * big;
    this.gap = GAP * big;
    const fine = ground.high && big === 1,
      rings = fine ? 460 : ground.high ? 300 : 210,
      sides = fine ? 80 : 44,
      p: number[] = [],
      index: number[] = [],
      deep = 16;
    for (let i = 0; i <= rings + deep; i++)
      for (let k = 0; k <= sides; k++) {
        // From the throat, out over the lip and back along the body, closer together at the head.
        const m = i < deep ? -THROAT * ((deep - i) / deep) ** 1.4 : ((i - deep) / rings) ** 1.12 * LONG;
        p.push(m, (k / sides) * Math.PI * 2, 0);
        if (i < rings + deep && k < sides) {
          const a = i * (sides + 1) + k,
            b = a + sides + 1;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(index);
    const uniforms = {
        ...ground.uniforms,
        uSpine: { value: this.spine },
        uStir: this.stir,
        uNow: this.now,
        uBig: { value: big },
        uGape: this.gape,
      },
      own = (shader: { vertex: string; fragment: string }, extra: THREE.ShaderMaterialParameters) => {
        const m = ground.material(
          { vertexShader: LAND + shader.vertex, fragmentShader: LAND + shader.fragment },
          extra,
        );
        m.uniforms = uniforms;
        return m;
      },
      body = new THREE.Mesh(g, own(SHADER, { side: THREE.DoubleSide })),
      teeth = new THREE.Mesh(this.teeth(ground.high), own(TEETH, { side: THREE.DoubleSide }));
    body.frustumCulled = teeth.frustumCulled = false;
    const n = ground.high ? 460 : 170,
      at = new THREE.BufferAttribute(new Float32Array(n * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage),
      to = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage),
      cloud = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
        .setAttribute('aS', at)
        .setAttribute('aT', to),
      dust = new THREE.Points(
        cloud,
        own(DUST, {
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        }),
      );
    dust.frustumCulled = false;
    dust.renderOrder = 5;
    this.dust = { at, to, next: 0, owed: 0 };
    ground.scene.add(body, teeth, dust);
    ground.shadows?.cast(body);
    if (big === 1)
      this.saddle = new Figures(ground, LAND, 'saddle', [{ tint: C('#6e4a30'), trim: C('#8c3a28') }], {
        rig: Rig.Still,
        near: 60,
        defines: { DUSTY: '.4', TIPPED: 1 },
      });
    this.put(0, 0, 0);
  }

  /** Rows of long thin teeth, one behind another. */
  private teeth(fine: boolean) {
    const one = new THREE.ConeGeometry(1, 1, fine ? 6 : 4, fine ? 4 : 2, true).translate(0, 0.5, 0),
      g = new THREE.InstancedBufferGeometry(),
      s: number[] = [];
    g.index = one.index;
    g.setAttribute('position', one.attributes.position);
    g.setAttribute('normal', one.attributes.normal);
    for (let row = 0; row < 5; row++) {
      const many = (fine ? 62 : 38) - row * 5;
      for (let i = 0; i < many; i++) {
        const odd = Math.sin(i * 12.9 + row * 78.2) * 0.5 + 0.5;
        s.push(
          0.35 + row * 1.25 + odd * 0.3,
          ((i + (row % 2) * 0.5) / many) * Math.PI * 2,
          0.75 + odd * 0.65 - row * 0.04,
          0.3 + row * 0.16,
        );
      }
    }
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(s), 4));
    g.instanceCount = s.length / 4;
    return g;
  }

  put(x: number, z: number, turn: number) {
    this.path = Array.from(
      { length: Math.ceil(LONG * this.big) + 4 },
      (_, i) => new THREE.Vector3(x - Math.sin(turn) * i, NaN, z - Math.cos(turn) * i),
    );
    for (const p of this.path) p.y = this.realm.height(p.x, p.z);
    this.up = this.big > 1 ? 1 : 0.35;
    this.update(0, { x, z, turn, speed: 0, lean: 0 }, this.big === 1);
  }
  shift(dx: number, dz: number) {
    for (const p of this.path) {
      p.x += dx;
      p.z += dz;
    }
  }

  update(dt: number, go: Going, ridden: boolean) {
    const wild = this.big > 1;
    this.now.value += dt;
    this.up += ((ridden || wild ? 1 : 0) - this.up) * Math.min(1, dt * 1.1);
    const fast = Math.min(1, go.speed / this.pace);
    this.stir.value += (0.25 + 0.75 * fast - this.stir.value) * Math.min(1, dt * 2);
    // It opens its mouth now and then, and wide when it hurries.
    this.yawn += dt;
    const yawn = Math.max(0, Math.sin(this.yawn * 0.23 + 0.6)) ** 6,
      want = wild ? 0.35 + 0.65 * yawn : Math.min(1, 0.1 + yawn * 0.75 + Math.max(0, go.speed / this.pace - 1) * 0.8);
    this.gape.value += (want - this.gape.value) * Math.min(1, dt * 1.6);
    if (ridden || wild) {
      // Remember the way the head went, one point for every metre.
      const { path } = this;
      let first = path[0],
        far = Math.hypot(go.x - first.x, go.z - first.z);
      for (let guard = 0; far >= 1 && guard < 40; guard++) {
        const p = path.pop()!;
        p.set(first.x + (go.x - first.x) / far, 0, first.z + (go.z - first.z) / far);
        // The body cuts through crests instead of tracing every ripple.
        p.y = first.y + (this.realm.height(p.x, p.z) - first.y) * 0.11;
        path.unshift(p);
        first = p;
        far = Math.hypot(go.x - p.x, go.z - p.z);
        this.run++;
        if (!wild && ++this.furrow % 3 === 0 && path.length > 12)
          this.ground.prints?.furrow(
            path[9].x,
            path[9].z,
            Math.atan2(p.x - path[9].x, p.z - path[9].z),
            GIRTH,
            5.5,
            1.15,
          );
      }
      this.shape(go, far);
    } else this.shape(go, 0);
    if (dt) this.kick(dt, wild ? 1 : fast);
  }

  /** Lay the spine along the path. rest: how far the head has gone since the last point of it. */
  private shape(go: Going, rest: number) {
    const { path, spine, girth, gap, big } = this,
      wild = big > 1,
      travelled = this.run + rest,
      time = this.now.value;
    for (let i = 0; i < N; i++) {
      const s = i * gap - rest,
        k = Math.max(0, Math.min(path.length - 1.001, s)),
        a = path[Math.floor(k)],
        b = path[Math.floor(k) + 1],
        f = k - Math.floor(k),
        m = i * GAP,
        p = spine[i];
      if (s < 0) p.set(go.x, path[0].y, go.z);
      else p.lerpVectors(a, b, f);
      const land = Math.max(p.y, this.realm.height(p.x, p.z) - 1.5 * big);
      // The front rides high. Behind the visitor the body goes under and comes up again.
      const wave = Math.sin((m - 32) * 0.13) * 0.5 + 0.5,
        calm = girth * (0.5 + 0.22 * Math.max(0, 1 - m / 9)),
        dive = wild
          ? Math.sin((travelled / big - m) * 0.05) * girth * 3.1 - girth * 1.5
          : girth * (0.52 - 1.75 * wave) + Math.sin((travelled - m) * 0.1) * 0.6,
        k2 = wild ? 1 : Math.min(1, Math.max(0, (m - 25) / 14));
      p.y = land + (calm * (1 - k2) + dive * k2) - (1 - this.up) * girth * 1.1;
      if (!wild) {
        // It swims: a slow swing from side to side that grows toward the tail and never moves the seat.
        const swing = Math.max(0, m - SEAT - 6) * 0.045 * Math.sin(m * 0.09 - time * 1.4) * this.stir.value,
          c = Math.max(0.001, Math.hypot(b.x - a.x, b.z - a.z));
        p.x += (-(b.z - a.z) / c) * swing;
        p.z += ((b.x - a.x) / c) * swing;
      }
    }
    const j = SEAT / GAP,
      q = Math.floor(j);
    this.seat.lerpVectors(spine[q], spine[q + 1], j - q);
    this.seat.y += girth * 0.95;
    const front = spine[q - 1],
      behind = spine[q + 2];
    this.tip = Math.atan2(behind.y - front.y, Math.hypot(front.x - behind.x, front.z - behind.z));
    if (this.saddle) {
      this.saddle.set(0, this.seat.x, this.seat.y, this.seat.z, go.turn, this.tip, 2.5, 0);
      this.saddle.send();
      const body = this.ground.uniforms.uBody.value as THREE.Vector4[];
      body.forEach((b, i) => {
        const p = spine[Math.min(N - 1, Math.round(i * 3.6))];
        b.set(p.x, p.z, p.y - this.realm.height(p.x, p.z), girth);
      });
    }
  }

  /** Throw up sand where the body meets the ground. */
  private kick(dt: number, fast: number) {
    const { dust, spine, girth } = this,
      n = dust.at.count;
    dust.owed = Math.min(14, dust.owed + (dt * fast * (n / 3.3)) / Math.sqrt(this.big));
    let changed = false;
    while (dust.owed >= 1) {
      dust.owed--;
      const i = Math.random() < 0.42 ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * (N - 4)),
        a = spine[i],
        b = spine[i + 1],
        y = this.realm.height(a.x, a.z);
      if (Math.abs(a.y - y) > girth * 1.15) continue;
      const side = Math.random() < 0.5 ? 1 : -1,
        on = Math.random(),
        dx = b.x - a.x,
        dz = b.z - a.z,
        L = Math.hypot(dx, dz) || 1,
        k = dust.next++ % n,
        far = girth * (0.85 + Math.random() * 0.4),
        v = 2.5 + Math.random() * 4.5;
      dust.at.setXYZW(
        k,
        a.x + dx * on - (dz / L) * side * far,
        y + 0.2,
        a.z + dz * on + (dx / L) * side * far,
        this.now.value,
      );
      dust.to.setXYZW(
        k,
        (-dz / L) * side * v,
        0.8 + Math.random() * 3.2,
        (dx / L) * side * v,
        0.8 + Math.random() ** 2 * 2,
      );
      changed = true;
    }
    if (changed) dust.at.needsUpdate = dust.to.needsUpdate = true;
  }

  /** A wild one, going round the edge of the desert by itself. */
  wander(dt: number, time: number, which: number) {
    const a = time * 0.036 * (which ? -1 : 1) + which * 2.4 - 1.2,
      r = 505 + Math.sin(a * 3 + which) * 34,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      g = this.goal,
      turn = Math.atan2(x - g.x, z - g.z);
    if (!g.x && !g.z) this.put(x, z, which ? -a : Math.PI - a);
    this.goal = { x, z, turn };
    this.update(dt, { x, z, turn, speed: 18, lean: 0 }, false);
  }
}
