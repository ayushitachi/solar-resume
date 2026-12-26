// How powers look: blades of light, the scars they leave, sparks, dust and fire, seals on the ground, a small dark star
// and the gate. Everything is moved by the graphics card from the moment it was made, so a busy fight costs little.
import * as THREE from 'three';
import type { Ground } from './ground';
import { block, prism, type Solid } from './solid';

/** Colours are added where alpha is 0, and cover what is behind them where it is 1. */
const LIGHT: THREE.ShaderMaterialParameters = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  side: THREE.DoubleSide,
};
const SAFE = /* glsl */ `vec4 safe(vec4 c){ return c.r >= 0. && c.g >= 0. && c.b >= 0. && c.a >= 0. ? min(c, vec4(40., 40., 40., 1.)) : vec4(0.); }`;

export enum Blade {
  /** Flies forward, bent like a new moon. */
  Moon,
  /** A line that flashes up and is gone. It always faces the visitor. */
  Line,
  /** A burn that stays for a while on whatever was hit. */
  Burn,
  /** An arrow of fire. */
  Arrow,
}
const BLADE = {
  vertex: /* glsl */ `
attribute vec4 iP, iV; attribute vec3 iA, iB; attribute float iK; varying vec2 vQ; varying float vK, vT, vAge;
void main(){ float age = max(uTime - iP.w, 0.), t = age / max(iV.w, .01); vec3 at = iP.xyz + iV.xyz * min(age, iV.w), b = iB; vQ = position.xy; vK = iK; vT = t; vAge = age;
  if (iK > .5){ vec3 see = normalize(cameraPosition - at); b = normalize(cross(iA, see) + 1e-5) * length(iB) * max(1., length(cameraPosition - at) * .022); if (iK > 1.5 && iK < 2.5) at += see * .4; }
  gl_Position = t < 1. ? projectionMatrix * viewMatrix * vec4(at + iA * position.x + b * position.y, 1.) : vec4(0., 0., -9., 1.); }`,
  fragment: /* glsl */ `
varying vec2 vQ; varying float vK, vT, vAge; ${SAFE}
void main(){ vec4 c = vec4(0.); float x = vQ.x, y = vQ.y, ends = max(1. - x * x, 0.), die = smoothstep(1., .55, vT);
  if (vK < .5){ float front = .86 - x * x * 1.25, f = front - y, wide = .04 + .95 * ends * ends; float body = smoothstep(0., .03, f) * smoothstep(wide, 0., f), edge = exp(-abs(f - .025) * 46.) * ends;
    float tear = vnoise(vec3(x * 26., y * 2.2, vAge * 9.)); c = vec4(vec3(1., .06, .05) * body * body * (.4 + 1.3 * tear) + vec3(1., .90, .86) * edge * 7., body * .82 * (.35 + .65 * tear)) * die; }
  else if (vK < 1.5){ float w = ends * ends * mix(1., .4, vT) + .001, d = abs(y) / w, core = smoothstep(.16, .05, d) * step(.01, w), glow = exp(-d * d * 7.); c = vec4(vec3(1., .93, .90) * core * 7. + vec3(1., .08, .06) * glow * 1.5, smoothstep(.9, .3, d) * .7) * smoothstep(1., .5, vT); }
  else if (vK < 2.5){ float w = ends + .001, d = abs(y + (vnoise(vec3(x * 14., 1., 1.)) - .5) * .3) / w, hot = exp(-vAge * .8); c = vec4(mix(vec3(1., .10, .03), vec3(1., .74, .46), hot) * exp(-d * d * 22.) * (5. * hot + .5), smoothstep(.55, .15, d) * .85) * die; }
  else { float d = abs(y) * (1.6 - x * .5), lick = vnoise(vec3(x * 5. + vAge * 26., y * 3., vAge * 8.)), tail = smoothstep(-1., .55, x) * smoothstep(1., .86, x), a = tail * smoothstep(.55 + .4 * lick, .05, d / max(1.05 - x, .1) * .6); c = vec4(mix(vec3(1., .16, .02), vec3(1., .80, .42), a * a) * a * 5., a * .4); }
  gl_FragColor = safe(c); }`,
};

export enum Mote {
  Spark,
  Dust,
  /** Drawn in toward the visitor. */
  Drawn,
  Fire,
}
const MOTE = {
  vertex: /* glsl */ `
uniform float uPx; uniform vec2 uGateOn; uniform vec4 uHub; attribute vec4 aV, aC; attribute vec2 aK; varying vec4 vC; varying float vK, vT, vS;
void main(){ float age = max(uTime - aK.x, 0.), t = age / max(aV.w, .01), kind = floor(aK.y); vK = kind; vT = t; vS = fract(aK.y) * 60.; vec3 p = position; float size = aC.w;
  if (kind == 2.){ float k = pow(max(1. - t, 0.), 1.4), a = (1. - k) * 3.4; vec3 q = p - uHub.xyz; q.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xz; p = uHub.xyz + q * k; size *= .35 + k; }
  else { float drag = kind == 0. ? .9 : kind == 1. ? 1.9 : 2.6; p += aV.xyz * (1. - exp(-drag * age)) / drag; p.y += kind == 0. ? -5. * age * age : kind == 1. ? .22 * age : 1.7 * age; size *= kind == 0. ? 1. - t * .6 : 1. + t * (kind == 1. ? 2.6 : 1.4); }
  vec4 m = viewMatrix * vec4(p, 1.); float px = uPx * projectionMatrix[1][1] * size * 2. / max(-m.z, .2); gl_Position = t < 1. && -m.z > .4 ? projectionMatrix * m : vec4(0., 0., -9., 1.); gl_PointSize = clamp(px, 1.5, 190.);
  vec3 rd = normalize(p - cameraPosition); vC = vec4(kind == 1. ? mix(haze(normalize(vec3(rd.x, .12, rd.z))) * .85, aC.rgb * (haze(vec3(0., 1., 0.)) * 2.4 + .02), .55) : aC.rgb, 1.); vC *= min(1., px / 1.5); if (kind == 1.) { vC *= smoothstep(1.2, 5., -m.z); vC.rgb *= mix(vec3(1.), vec3(.42, .07, .06), step(.001, uGateOn.x) * uGateOn.y); } }`,
  fragment: /* glsl */ `
varying vec4 vC; varying float vK, vT, vS; ${SAFE}
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1.) discard; vec4 c;
  int k = int(vK + .5); if (k == 0 || k == 2) c = vec4(vC.rgb * exp(-d * d * 6.) * (k == 0 ? 1. - vT * vT : smoothstep(0., .2, vT) * smoothstep(1., .9, vT)), 0.);
  else { float n = vnoise(vec3(q * 1.7 + vS, vT * 2.)) * .65 + vnoise(vec3(q * 4.1 - vS, vT * 3.)) * .35, a = smoothstep(1., .1, d + (n - .5) * .9); if (k == 1) { a *= .42 * smoothstep(0., .06, vT) * (1. - vT) * (1. - vT) * vC.a; c = vec4(vC.rgb * a, a); }
    else { float heat = clamp(1.25 - vT * 1.7 - d * .5 + (n - .5), 0., 1.); a *= smoothstep(1., .5, vT); vec3 f = mix(vec3(.03, .02, .02), vec3(1., .20, .03) * 2.4, smoothstep(0., .45, heat)); f = mix(f, vec3(1., .72, .34) * 4.2, smoothstep(.45, 1., heat)); c = vec4(f, 1.) * a * .8; } }
  gl_FragColor = safe(c); }`,
};

export enum Seal {
  /** A ring that runs outward. */
  Shock,
  /** Arms that wind inward. */
  Whirl,
  /** The ground inside the gate. */
  Realm,
  Scorch,
}
const SEAL = {
  vertex: /* glsl */ `
attribute vec4 iS; attribute vec2 iK; varying vec2 vQ; varying float vK, vT, vAge, vR; varying vec3 vW;
void main(){ float age = max(uTime - iS.w, 0.), t = age / max(iK.y, .01), grow = iK.x < .5 ? 1. - pow(max(1. - t, 0.), 3.) : iK.x > 2.5 ? 1. : smoothstep(0., .7, age); float R = iS.z * grow; vec2 p = iS.xy + position.xz * R; vQ = position.xz; vK = iK.x; vT = t; vAge = age; vR = R;
  float h = max(land(p), SEA); vW = vec3(p.x, h + .10, p.y); float off = distance(cameraPosition, vW); vec3 at = vW + normalize(cameraPosition - vW) * min(2.4, off * .015 + max(off - 12., 0.) * .06); gl_Position = t < 1. ? projectionMatrix * viewMatrix * vec4(at, 1.) : vec4(0., 0., -9., 1.); }`,
  fragment: /* glsl */ `
varying vec2 vQ; varying float vK, vT, vAge, vR; varying vec3 vW; ${SAFE}
float hoop(float r, float at, float w){ return smoothstep(w, w * .3, abs(r - at)); }
void main(){ float r = length(vQ), a = atan(vQ.y, vQ.x), m = r * vR; vec4 c = vec4(0.); if (r > 1.) discard;
  if (vK < .5){ float n = vnoise(vec3(vQ * 7., vAge * 3.)), k = smoothstep(.62, .96, r) * smoothstep(1., .95, r); c = vec4(haze(vec3(0., .1, -1.)) * 1.2 + vec3(.55, .75, 1.) * 1.4 * smoothstep(.9, .97, r), .55) * k * (.4 + n) * pow(max(1. - vT, 0.), 1.5); }
  else if (vK < 1.5){ float arm = sin(a * 5. + log(max(r, .02)) * 7. + vAge * 6.) * .5 + .5, n = vnoise(vec3(vQ * 9., vAge)), e = smoothstep(1., .4, r) * smoothstep(.02, .15, r), live = smoothstep(0., .4, vAge) * smoothstep(1., .9, vT); c = vec4(mix(vec3(.16, .10, .85), vec3(.42, .50, 1.), pow(arm, 14.)) * pow(arm, 9.) * n * 1.1, .5) * e * live; }
  else if (vK < 2.5){ float w = .055 + .0022 * length(vW - cameraPosition), live = smoothstep(1., .93, vT); vec2 spin = vec2(vAge * .22, -vAge * .15);
    float ink = 0.; for (int i = 0; i < 4; i++){ float at = i == 0 ? 6.2 : i == 1 ? 7.9 : i == 2 ? 17. : 19.6; ink = max(ink, hoop(m, at, w)); }
    // Marks written round the circle, a stroke at a time.
    for (int i = 0; i < 2; i++){ float mid = i == 0 ? 7.05 : 18.3, many = i == 0 ? 26. : 44., u = (a / 6.28318 + .5) * many + (i == 0 ? spin.x : spin.y) * 4., id = floor(u); vec2 q = vec2((fract(u) - .5) * 6.28318 * mid / many, m - mid) / (i == 0 ? .52 : .85); vec3 h = hash33(vec3(id, float(i), 4.)), g = hash33(vec3(id, float(i), 9.)); float s = 9.; s = min(s, max(abs(q.x - (h.x - .5) * .7), abs(q.y) - .8)); s = min(s, max(abs(q.y - (h.y - .5) * 1.3), abs(q.x) - .62)); s = min(s, max(abs(q.x + q.y * (h.z * 2. - 1.)), abs(q.y - .2) - .45)); if (g.x > .4) s = min(s, max(abs(q.y - (g.y - .5) * 1.5), abs(q.x) - .45)); ink = max(ink, smoothstep(.12, .05, s)); }
    float crack = abs(vnoise(vec3(vW.xz * .32, 2.)) - .5), vein = smoothstep(.009, .0, crack) * smoothstep(1., .5, r); ink = max(ink, vein * .55); float beat = .75 + .25 * sin(vAge * 7. - m * .5);
    c = vec4(vec3(1., .055, .03) * ink * 2.6 * beat + vec3(.035, .003, .004), mix(.93, .4, ink) * smoothstep(1., .93, r)) * live; c.rgb += vec3(1., .10, .05) * hoop(r, .985, .012) * live * 2.5; }
  else { float n = vnoise(vec3(vQ * 6., 1.)) * .6 + vnoise(vec3(vQ * 15., 4.)) * .4, k = smoothstep(1., .25, r + (n - .5) * .7), hot = exp(-vAge * 1.1); c = vec4(vec3(1., .26, .05) * smoothstep(.55, .75, n) * hot * 3.4 + vec3(.012, .008, .007), .86) * k * smoothstep(1., .6, vT); }
  gl_FragColor = safe(c); }`,
};
const SCAR = {
  vertex: /* glsl */ `attribute vec4 aS; varying vec4 vS; varying vec3 vW; void main(){ vS = aS; vW = position; vec3 p = position + normalize(cameraPosition - position) * min(.3, distance(cameraPosition, position) * .015); gl_Position = uTime - aS.y < 9. ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(0., 0., -9., 1.); }`,
  // vS: across, when it was made, along, how wide
  fragment: /* glsl */ `varying vec4 vS; varying vec3 vW; ${SAFE}
void main(){ float age = max(uTime - vS.y, 0.), hot = exp(-age * 1.0), n = vnoise(vec3(vW.xz * 5., 1.)), d = abs(vS.x) + (n - .5) * .35, k = smoothstep(9., 6., age); float gap = smoothstep(.48, .30, d); vec3 glow = mix(vec3(1., .07, .02), vec3(1., .55, .25), hot * smoothstep(.5, .1, d)) * (exp(-d * d * 7.) * hot * 5.); gl_FragColor = safe(vec4(glow + vec3(.01) * gap, gap * .88) * k * smoothstep(1., .8, abs(vS.x))); }`,
};
/** A small dark star: nothing in the middle, a thin bright ring, and light that circles it. */
const STAR = {
  vertex: /* glsl */ `uniform vec4 uHub; varying vec2 vQ; void main(){ vQ = position.xy * 3.; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); gl_Position = uHub.w > .01 ? projectionMatrix * viewMatrix * vec4(uHub.xyz + (r * position.x + u * position.y) * uHub.w * 3., 1.) : vec4(0., 0., -9., 1.); }`,
  fragment: /* glsl */ `varying vec2 vQ; ${SAFE}
void main(){ float r = length(vQ), hole = smoothstep(1.02, .96, r), ring = exp(-square((r - 1.07) * 13.)); vec2 q = vec2(vQ.x * .96 + vQ.y * .28, vQ.y * .96 - vQ.x * .28); float e = length(q * vec2(1., 4.6)), a = atan(q.y * 4.6, q.x), n = vnoise(vec3(e * 5., a * 2. + 3., 2.)) * .5 + .5 * vnoise(vec3(cos(a - uTime * 4. / max(e, .5)) * 3., sin(a - uTime * 4. / max(e, .5)) * 3., e * 4.)), disc = smoothstep(1.25, 1.5, e) * smoothstep(2.9, 1.6, e) * (q.y < 0. ? 1. : 1. - hole); float side = 1. + .7 * q.x / max(r, .3);
  vec3 c = vec3(.75, .82, 1.) * ring * 2. + mix(vec3(.28, .20, 1.), vec3(.9, .92, 1.), smoothstep(2.4, 1.3, e)) * disc * n * side * 2.6 + vec3(.2, .16, .8) * exp(-r * 1.5) * .5 * smoothstep(3., 1.5, r) * (1. - hole); gl_FragColor = safe(vec4(c, max(hole, disc * .5) * smoothstep(3., 2.6, r))); }`,
};
const DOME = {
  vertex: /* glsl */ `uniform vec4 uGate; uniform vec2 uGateOn; varying vec3 vD; void main(){ vD = position; float R = uGate.w * smoothstep(0., .55, uGateOn.x); gl_Position = uGateOn.x > 0. ? projectionMatrix * viewMatrix * vec4(uGate.xyz + position * R, 1.) : vec4(0., 0., -9., 1.); }`,
  fragment: /* glsl */ `uniform vec4 uGate; uniform vec2 uGateOn; varying vec3 vD; ${SAFE}
void main(){ vec3 d = normalize(vD); float up = max(d.y, 0.), n = vnoise(vec3(d.xz * 3.5 / (up + .35), uTime * .25)) * .6 + vnoise(vec3(d.xz * 9. / (up + .35), uTime * .4 + 5.)) * .4; vec3 c = mix(vec3(.42, .022, .014), vec3(.018, .002, .004), smoothstep(0., .42, up + (n - .5) * .25)); c += vec3(1., .10, .04) * smoothstep(.64, .80, n) * .22 * smoothstep(.75, .1, up); float a = .965 * smoothstep(0., .5, uGateOn.x) * uGateOn.y; gl_FragColor = safe(vec4(c * a, a)); }`,
};
/** While the gate is open the daylight fails, for everything that isn't light itself. */
const DUSK = {
  vertex: /* glsl */ `uniform vec2 uGateOn; void main(){ gl_Position = uGateOn.x > 0. ? vec4(position.xy, 0., 1.) : vec4(0., 0., -9., 1.); }`,
  fragment: /* glsl */ `uniform vec2 uGateOn; void main(){ gl_FragColor = vec4(mix(vec3(1.), vec3(.62, .27, .25), smoothstep(0., .5, uGateOn.x) * uGateOn.y), 1.); }`,
};
/** The gate that stands over the seal: old dark timber under a roof with horns. */
const GATE = {
  vertex: /* glsl */ `uniform vec4 uGate, uGateAt; uniform vec2 uGateOn; varying vec3 vN, vW, vP; void main(){ float c = cos(uGateAt.w), s = sin(uGateAt.w), up = smoothstep(.35, 1.5, uGateOn.x) * smoothstep(0., .8, uGateOn.y); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 q = position; q.y -= (1. - up) * 21.; vP = position; vN = R * normal; vW = uGateAt.xyz + R * q; gl_Position = up > 0. ? projectionMatrix * viewMatrix * vec4(vW, 1.) : vec4(0., 0., -9., 1.); }`,
  fragment: /* glsl */ `uniform vec4 uGateAt; varying vec3 vN, vW, vP;
void main(){ vec3 rd = normalize(vW - cameraPosition), n = normalize(vN); float g = vnoise(vP * vec3(5., .7, 5.)) * .6 + vnoise(vP * 7.) * .4, below = max(-n.y, 0.), side = pow(max(1. + dot(n, rd), 0.), 3.); vec3 a = mix(vec3(.030, .020, .020), vec3(.15, .035, .028), g); float low = exp(-max(vW.y - uGateAt.y, 0.) * .16);
  vec3 c = 3.4 * a * (vec3(1., .13, .08) * (.35 + 2.6 * low + 1.8 * below) + vec3(.22, .24, .30) * max(n.y, 0.)) + vec3(1., .12, .06) * side * .55 + vec3(1., .09, .04) * smoothstep(.030, .0, abs(vnoise(vP * vec3(1.5, .45, 1.5) + 4.) - .5)) * (.5 + .5 * sin(uTime * 3. + vP.y)) * 1.5; gl_FragColor = vec4(c.r >= 0. && c.g >= 0. && c.b >= 0. ? min(c, 20.) : vec3(0.), 1.); }`,
};
function gate() {
  const p: number[] = [],
    nn: number[] = [],
    put = (s: Solid, m: THREE.Matrix4, slope = (v: THREE.Vector3) => v) => {
      for (const f of s) {
        const q = f.p.map((v) => slope(v.clone().applyMatrix4(m))),
          n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize();
        for (let i = 1; i < q.length - 1; i++)
          for (const v of [q[0], q[i], q[i + 1]]) {
            p.push(v.x, v.y, v.z);
            nn.push(n.x, n.y, n.z);
          }
      }
    },
    at = (x: number, y: number, z: number, tip = 0) =>
      new THREE.Matrix4().makeRotationZ(tip).premultiply(new THREE.Matrix4().makeTranslation(x, y, z)),
    taper = (v: THREE.Vector3) => {
      const s = Math.sign(v.x),
        k = 1 - v.y * 0.018;
      return v.set(s * 6 + (v.x - s * 6) * k - s * v.y * 0.05, v.y, v.z * k);
    };
  for (const s of [1, -1]) {
    put(prism(8, 0.95, 13), at(s * 6, 6.5, 0), taper);
    put(prism(8, 1.5, 1.1), at(s * 6, 0.5, 0), taper);
    put(prism(8, 1.25, 0.5), at(s * 5.45, 10.6, 0));
    // Tags hang from the lower beam.
    for (let i = 0; i < 4; i++)
      put(block(0.5, 1.5 + (i % 2) * 0.7, 0.06), at(s * (0.9 + i * 1.15), 8.0 - (i % 2) * 0.35, 0.5));
  }
  put(block(12.6, 0.9, 0.9), at(0, 9.3, 0));
  put(block(0.9, 3, 0.7), at(0, 11, 0));
  // The roof is made in lengths, so that it can sweep up to a horn at each end.
  const sweep = (v: THREE.Vector3) => v.setY(v.y + (Math.abs(v.x) / 9.4) ** 3 * 2.6);
  for (let i = -8; i < 8; i++) {
    const x = (i + 0.5) * 1.18,
      thin = 1 - (Math.abs(x) / 9.44) ** 4 * 0.75;
    put(block(1.18, 1.0 * thin, 1.5 * thin), at(x, 12.7, 0), sweep);
    put(block(1.18, 0.42 * thin, 3.2 * thin), at(x, 13.5, 0), sweep);
    put(block(1.18, 0.4 * thin, 1.7 * thin), at(x, 13.9, 0), sweep);
  }
  for (const s of [1, -1])
    for (let i = 0; i < 5; i++)
      put(prism(6, 0.36 - i * 0.075, 0.95), at(s * (9.7 + i * 0.52), 16.2 + i * 0.75, 0, -s * (0.75 - i * 0.12)));
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
}
/** A flat disc of rings, fine enough to lie along uneven ground. */
function plate(rings: number, sides: number) {
  const p = [0, 0, 0],
    index: number[] = [];
  for (let r = 1; r <= rings; r++)
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      p.push((Math.cos(a) * r) / rings, 0, (Math.sin(a) * r) / rings);
      const i = 1 + (r - 1) * sides + s,
        j = 1 + (r - 1) * sides + ((s + 1) % sides);
      if (r === 1) index.push(0, i, j);
      else index.push(i - sides, i, j, i - sides, j, j - sides);
    }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(index);
  return g;
}

/** A set of numbered places in a few buffers, used in turn. */
class Ring {
  private next = 0;
  private from = Infinity;
  private to = 0;
  constructor(
    private geometry: THREE.BufferGeometry,
    readonly many: number,
    private parts: [name: string, size: number][],
    instanced: boolean,
  ) {
    for (const [name, size] of parts) {
      const a = new Float32Array(many * size);
      geometry.setAttribute(
        name,
        (instanced ? new THREE.InstancedBufferAttribute(a, size) : new THREE.BufferAttribute(a, size)).setUsage(
          THREE.DynamicDrawUsage,
        ),
      );
    }
  }
  /** values: one list for each part, in the same order. Returns the place, so that it can be changed later. */
  put(values: number[][], i = this.next) {
    if (i === this.next) this.next = (this.next + 1) % this.many;
    this.parts.forEach(([name, size], k) =>
      (this.geometry.attributes[name].array as Float32Array).set(values[k], i * size),
    );
    this.from = Math.min(this.from, i);
    this.to = Math.max(this.to, i + 1);
    return i;
  }
  /** Take away every one that a test picks out. get reads one of its numbers. */
  end(test: (get: (part: string, k: number) => number) => boolean) {
    const [first, size] = this.parts[0];
    for (let i = 0; i < this.many; i++)
      if (
        test(
          (part, k) =>
            (this.geometry.attributes[part].array as Float32Array)[i * this.geometry.attributes[part].itemSize + k],
        )
      ) {
        (this.geometry.attributes[first].array as Float32Array)[i * size + size - 1] = -999;
        this.from = Math.min(this.from, i);
        this.to = Math.max(this.to, i + 1);
      }
  }
  send() {
    if (this.from > this.to) return;
    for (const [name, size] of this.parts) {
      const a = this.geometry.attributes[name] as THREE.BufferAttribute;
      a.addUpdateRange(this.from * size, (this.to - this.from) * size);
      a.needsUpdate = true;
    }
    this.from = Infinity;
    this.to = 0;
  }
}

const CUTS = 16, // scars at once
  LONG = 40; // points along each
export class Magic {
  /** Where pulled things gather, and how big the dark star over it is. */
  readonly hub = new THREE.Vector4(0, -999, 0, 0);
  /** The gate's circle: its middle and how far it reaches. Then how long it has been open, and how open it still is. */
  readonly circle = new THREE.Vector4(0, -999, 0, 40);
  readonly open = new THREE.Vector2(0, 0);
  /** Where the gate itself stands, and which way it faces. */
  readonly stand = new THREE.Vector4();
  private blades: Ring;
  private motes: Ring;
  private seals: Ring;
  private scars: THREE.BufferGeometry;
  private cuts: { n: number; last: THREE.Vector3; long: number }[] = [];
  private cutting = 0;
  private many: number;

  constructor(
    private ground: Ground,
    LAND: string,
  ) {
    const { uniforms, scene, level } = ground,
      add = (
        g: THREE.BufferGeometry,
        s: { vertex: string; fragment: string },
        order: number,
        extra = LIGHT,
        points = false,
      ) => {
        const m = ground.material(
            { vertexShader: LAND + s.vertex, fragmentShader: LAND + s.fragment },
            extra,
            ground.life.defs,
          ),
          o = points ? new THREE.Points(g, m) : new THREE.Mesh(g, m);
        o.frustumCulled = false;
        o.renderOrder = order;
        scene.add(o);
        return o;
      };
    uniforms.uHub = { value: this.hub };
    uniforms.uGate = { value: this.circle };
    uniforms.uGateOn = { value: this.open };
    uniforms.uGateAt = { value: this.stand };
    this.many = [0.35, 0.55, 1][level];
    const square = new THREE.PlaneGeometry(2, 2),
      quads = () => {
        const g = new THREE.InstancedBufferGeometry();
        g.index = square.index;
        g.setAttribute('position', square.attributes.position);
        return g;
      };

    const b = quads();
    this.blades = new Ring(b, 72, [['iP', 4], ['iV', 4], ['iA', 3], ['iB', 3], ['iK', 1]], true); // prettier-ignore
    b.instanceCount = 72;
    const m = new THREE.BufferGeometry();
    this.motes = new Ring(m, [400, 800, 2200][level], [['position', 3], ['aV', 4], ['aC', 4], ['aK', 2]], false); // prettier-ignore
    const s = new THREE.InstancedBufferGeometry(),
      disc = plate(level > 1 ? 36 : 22, level > 1 ? 72 : 48);
    s.index = disc.index;
    s.setAttribute('position', disc.attributes.position);
    this.seals = new Ring(s, 8, [['iS', 4], ['iK', 2]], true); // prettier-ignore
    s.instanceCount = 8;
    // Nothing is alive yet: every one of them was made long ago.
    for (const [ring, part] of [
      [b, 'iP'],
      [s, 'iS'],
    ] as const) {
      const a = ring.attributes[part];
      for (let i = 0; i < a.count; i++) a.setW(i, -999);
    }
    for (let i = 0; i < this.motes.many; i++) m.attributes.aK.setX(i, -999);

    this.scars = new THREE.BufferGeometry();
    const index: number[] = [];
    for (let c = 0; c < CUTS; c++) {
      this.cuts.push({ n: 0, last: new THREE.Vector3(), long: 0 });
      for (let i = 0; i < LONG - 1; i++) {
        const k = (c * LONG + i) * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    this.scars
      .setAttribute('position', new THREE.BufferAttribute(new Float32Array(CUTS * LONG * 6), 3))
      .setAttribute('aS', new THREE.BufferAttribute(new Float32Array(CUTS * LONG * 8).fill(-999), 4))
      .setIndex(index);

    add(gate(), GATE, 0, { side: THREE.DoubleSide });
    add(square, DUSK, 3.5, {
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.SrcColorFactor,
    });
    add(new THREE.SphereGeometry(1, 40, 24), DOME, 4, { ...LIGHT, side: THREE.BackSide });
    add(s, SEAL, 5);
    add(this.scars, SCAR, 6);
    add(square, STAR, 7);
    add(b, BLADE, 8);
    add(m, MOTE, 9, LIGHT, true);
  }
  private get now() {
    return this.ground.uniforms.uTime.value as number;
  }

  /** along: half its length, as a vector. across: half its width, toward the front. */
  blade(
    kind: Blade,
    at: THREE.Vector3,
    along: THREE.Vector3,
    across: THREE.Vector3,
    v: THREE.Vector3,
    life: number,
    late = 0,
  ) {
    this.blades.put([
      [at.x, at.y, at.z, this.now + late],
      [v.x, v.y, v.z, life],
      along.toArray(),
      across.toArray(),
      [kind],
    ]);
  }
  /** End every blade of a kind, as when an arrow strikes. */
  quench(kind: Blade) {
    this.blades.end((get) => get('iK', 0) === kind);
  }
  /** spread: how fast they fly apart. */
  burst(
    kind: Mote,
    count: number,
    at: THREE.Vector3,
    { spread = 6, up = 2, life = 0.7, size = 0.1, tint = [3, 0.9, 0.4], wide = 0.2, v = ZERO }: Burst = {},
  ) {
    for (let i = 0, n = Math.ceil(count * this.many); i < n; i++) {
      const a = Math.random() * 6.283,
        y = Math.random() * 2 - 1,
        r = Math.sqrt(1 - y * y),
        s = spread * (0.25 + Math.random() * 0.75),
        d = [Math.cos(a) * r, y, Math.sin(a) * r],
        w = wide * Math.random();
      this.motes.put([
        [at.x + d[0] * w, at.y + d[1] * w, at.z + d[2] * w],
        [
          d[0] * s + v.x,
          d[1] * s + up * (0.4 + Math.random()) + v.y,
          d[2] * s + v.z,
          life * (0.6 + Math.random() * 0.6),
        ],
        [...tint, size * (0.6 + Math.random() * 0.8)],
        [this.now, kind + Math.random() * 0.99],
      ]);
    }
  }
  /** Returns its number, so that it can be ended early. */
  seal(kind: Seal, x: number, z: number, reach: number, life: number) {
    return this.seals.put([
      [x, z, reach, this.now],
      [kind, life],
    ]);
  }
  /** Move a seal, or end it by giving it a shorter life. */
  shift(i: number, kind: Seal, x: number, z: number, reach: number, born: number, life: number) {
    this.seals.put([[x, z, reach, born], [kind, life]], i); // prettier-ignore
  }

  /** Begin a scar in the ground, and give its number. */
  scar() {
    const i = (this.cutting = (this.cutting + 1) % CUTS),
      a = this.scars.attributes.aS as THREE.BufferAttribute;
    this.cuts[i] = { n: 0, last: new THREE.Vector3(), long: 0 };
    for (let k = i * LONG * 2; k < (i + 1) * LONG * 2; k++) a.setY(k, -999);
    a.needsUpdate = true;
    return i;
  }
  /** Carry the scar on to here. */
  score(i: number, x: number, y: number, z: number, wide: number) {
    const c = this.cuts[i],
      p = this.scars.attributes.position as THREE.BufferAttribute,
      s = this.scars.attributes.aS as THREE.BufferAttribute;
    if (c.n >= LONG) return;
    const dx = x - c.last.x,
      dz = z - c.last.z,
      d = Math.hypot(dx, dz) || 1,
      put = (n: number, px: number, py: number, pz: number, w: number) => {
        for (const side of [0, 1]) {
          const k = (i * LONG + n) * 2 + side,
            o = (side * 2 - 1) * w;
          p.setXYZ(k, px - (dz / d) * o, py + 0.05, pz + (dx / d) * o);
          s.setXYZW(k, side * 2 - 1, this.now, c.long, w);
        }
      };
    if (c.n) c.long += d;
    if (c.n === 1) put(0, c.last.x, c.last.y, c.last.z, 0.02); // it starts at a point
    // The rest of the strip waits, folded up, at the end.
    for (let n = c.n; n < LONG; n++) put(n, x, y, z, n === c.n ? wide * (0.7 + Math.random() * 0.6) : 0);
    c.n++;
    c.last.set(x, y, z);
    p.needsUpdate = s.needsUpdate = true;
  }
  send() {
    this.blades.send();
    this.motes.send();
    this.seals.send();
  }
}
const ZERO = new THREE.Vector3();
export interface Burst {
  spread?: number;
  up?: number;
  life?: number;
  size?: number;
  tint?: number[];
  wide?: number;
  /** Speed that all of them share. */
  v?: THREE.Vector3;
}
