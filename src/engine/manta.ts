// The manta rays of Taith. A wave runs out along each wing from the body to the tip, and the skin is dark above and pale
// below. One of them carries the visitor, in a harness with a rail to hold.
import * as THREE from 'three';
import { FIGURE, shape } from './figure';
import { Flyer } from './flyer';
import type { Ground } from './ground';
import { BODY, build, C, DARK, LIMB, type Piece, rod, TRIM, V } from './models';
import type { Realm } from './realm';
import type { Going } from './ride';
import { COMMON, fin, HEAD, swim, type Swimmer } from './swimmers';

const SPAN = 1.36; // from the middle to the tip of a wing
/** The outline and the thickness, at steps from the middle to the tip. */
const PLAN = [
  // along, front edge, back edge, height above the middle line, depth below it
  [0, 0.47, -0.52, 0.125, 0.062],
  [0.1, 0.475, -0.49, 0.112, 0.06],
  [0.2, 0.46, -0.41, 0.076, 0.046],
  [0.35, 0.4, -0.28, 0.048, 0.03],
  [0.5, 0.31, -0.215, 0.034, 0.02],
  [0.65, 0.2, -0.2, 0.023, 0.014],
  [0.8, 0.055, -0.205, 0.014, 0.009],
  [0.92, -0.1, -0.235, 0.007, 0.005],
  [1, -0.262, -0.285, 0.001, 0.001],
];
export function ray(full: boolean) {
  const A = full ? 64 : 26,
    B = full ? 20 : 9,
    lines = [1, 2, 3, 4].map((k) => new THREE.SplineCurve(PLAN.map((l) => new THREE.Vector2(l[0], l[k])))),
    p: number[] = [],
    index: number[] = [];
  for (const up of [1, -1]) {
    for (let i = 0; i <= A; i++) {
      const u = (i / A) * 2 - 1,
        [front, back, high, low] = lines.map((l) => l.getPoint(Math.min(1, Math.abs(u))).y),
        x = lines[0].getPoint(Math.min(1, Math.abs(u))).x * Math.sign(u) * SPAN;
      for (let j = 0; j <= B; j++) {
        const t = (j / B) ** 1.5,
          bow = (Math.sqrt(t) * (1 - t)) / 0.385,
          o = p.length / 3;
        p.push(x, up * (up > 0 ? high : low) * bow, front + (back - front) * t);
        if (i < A && j < B) index.push(o, o + B + 1, o + 1, o + 1, o + B + 1, o + B + 2);
      }
    }
    if (up < 0)
      for (let i = index.length / 2; i < index.length; i += 3)
        [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  }
  const wings = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  wings.setIndex(index);
  wings.computeVertexNormals();
  const out: Piece[] = [[wings, BODY]],
    tail = (t: number) => V(0.012 * Math.sin(t * 5), 0.012 + 0.03 * t * t, -0.46 - t * 1.05);
  for (let i = 0; i < 10; i++)
    out.push([
      rod(tail(i / 10), tail((i + 1) / 10), 0.024 * (1 - i / 10.5), 0.024 * (1 - (i + 1) / 10.5), full ? 8 : 5),
      TRIM,
    ]);
  out.push([fin([0, 0.02, -0.4], [0, 0.105, -0.545], [0, 0.085, -0.565], [0, 0.015, -0.53]), TRIM]);
  for (const s of [1, -1]) {
    // the two paddles by its mouth, rolled inward
    const n = full ? 12 : 6,
      g = new THREE.PlaneGeometry(1, 1, 6, n),
      q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const t = q.getY(i) + 0.5,
        a = (q.getX(i) * 2.4 + 0.5) * s,
        r = 0.052 * (1 - 0.35 * t) * Math.sin(Math.min(1, t * 0.8 + 0.42) * Math.PI) ** 0.5;
      q.setXYZ(
        i,
        s * (0.235 - 0.05 * t * t) + Math.sin(a) * r,
        -0.012 - 0.05 * t * t + Math.cos(a) * r * 0.9,
        0.36 + t * 0.34,
      );
    }
    g.computeVertexNormals();
    out.push(
      [g, LIMB],
      [
        new THREE.SphereGeometry(0.04, full ? 16 : 8, full ? 12 : 6)
          .scale(0.8, 0.85, 1.15)
          .translate(s * 0.262, 0.014, 0.4),
        BODY,
      ],
      [new THREE.SphereGeometry(0.019, full ? 14 : 7, full ? 10 : 6).translate(s * 0.284, 0.018, 0.412), DARK],
    );
  }
  return build(...out);
}

/** How the wings beat. beat: where in the stroke it is. amp: how strong the stroke is. */
const BEAT = /* glsl */ `
{ float w = abs(q.x), s = sign(q.x), k = beat - w * 1.25 + q.z * .55, rise = amp * (w * .16 + w * w * .30); float dy = amp * ((.16 + .60 * w) * sin(k) - (w * .16 + w * w * .30) * 1.25 * cos(k)); if (vRole < .5 || vRole > 4.5){ q.y += rise * sin(k) + .06 * w * w; q.x -= s * abs(rise * sin(k)) * .22 * w; m = normalize(vec3(m.x - s * dy * m.y, m.y, m.z - rise * .55 * cos(k) * m.y)); }
  if (vRole > 1.5 && vRole < 2.5){ float b = max(-.46 - q.z, 0.); q.x += b * b * .16 * sin(uTime * 1.1 + b * 2.4); q.y += b * b * .13 * sin(beat * .5 - b * 2.) ; } q.y -= amp * .035 * sin(beat); }
`;
const HIDE = /* glsl */ `
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; float w = abs(vP.x), z = vP.z, near = exp(-dist * .035), over = smoothstep(-.12, .12, vM.y); vec2 u = vec2(w + sign(vP.x) * .3, z);
  vec4 big = texture2D(uDetail, u * .33 + vSeed), d = texture2D(uDetail, u * 1.7 + vSeed), e = texture2D(uDetail, u * 7.); float wob = (big.r - .5) * .22 + (d.r - .5) * .10;
  // Above: slate, with two pale marks that sweep back from its shoulders. Below: white, with dark spots and a dark rim.
  vec3 top = mix(vec3(.012, .018, .025), vec3(.046, .060, .070), d.r * .7 + big.g * .3); float bar = z - (.30 - w * .30 + wob * .7), mark = smoothstep(-.17, -.02, bar) * smoothstep(.075, .015, bar) * smoothstep(.12, .22, w) * smoothstep(.70, .40, w + wob); top = mix(top, vec3(.52, .55, .53), mark * .88); top = mix(top, vec3(.40, .43, .42), smoothstep(1.08, 1.30, w + wob * .5) * .7);
  vec3 low = vec3(.60, .61, .57) * (.82 + .3 * d.g); vec3 h = hash33(vec3(floor(vP.xz * 9.), 2.)); vec2 o = fract(vP.xz * 9.) - .3 - .4 * h.xy; low = mix(low, vec3(.030, .036, .042), smoothstep(.30, .18, length(o) / (.3 + .7 * h.z)) * step(.62, h.z) * smoothstep(.75, .3, w)); low = mix(low, vec3(.060, .072, .082), smoothstep(.74, 1.0, w + wob) * .9); float back = z + .30 - .1 * sin(w * 4.); low = mix(low, vec3(.075, .088, .098), smoothstep(.12, -.06, back + wob) * smoothstep(.3, .7, w));
  float slit = smoothstep(.012, .005, abs(fract((z - .02) / .062 + .5) - .5) * .062) * smoothstep(.02, .06, z + .07) * smoothstep(.30, .24, z) * smoothstep(.012, .0, abs(w - .155 - z * .06) - .045); low *= 1. - .8 * slit; vec3 a = mix(low, top, over);
  if (vRole > 3.5 && vRole < 4.5) a = mix(low * .9, top, .65); if (vRole > 1.5 && vRole < 2.5) a = vec3(.040, .050, .058); if (vRole > 4.5) a = vec3(.008); if (vRole < .5) a *= 1. - .92 * smoothstep(.435, .462, z) * smoothstep(.19, .16, w); // its mouth
  a *= .82 + .36 * mix(.5, e.g, near); n = normalize(n + (vec3(e.b, .5, e.a) - .5) * .55 * near + (vec3(d.b, .5, d.a) - .5) * .35);
  float face = dot(n, uSunDir), sun = sunlit(vW, normalize(vN), dist), thin = smoothstep(.45, 1.2, w) * .5, graze = pow(max(1. + dot(n, rd), 0.), 4.); vec3 c = a * (SUNC * (max(face, 0.) + thin * max(-face, 0.)) * sun + ambient(n)), r = reflect(rd, n);
  c += haze(normalize(vec3(r.x, abs(r.y) + .1, r.z))) * (.06 + .5 * graze) + SUNC * sun * pow(max(dot(r, uSunDir), 0.), vRole > 4.5 ? 90. : 20.) * .16; gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export const swimMantas = (ground: Ground, LAND: string, all: Swimmer[]) =>
  swim(ground, LAND, ray(ground.high), all, {
    kind: 4,
    rise: 5,
    fragment: HIDE,
    cast: true,
    bend: `float beat = uTime * (1.5 + fract(id * 5.) * .4) + id * 40., amp = .55 + .35 * sin(uTime * .23 + id * 20.); ${BEAT} roll = .16 * sin(uTime * .19 + id * 11.);`,
  });

export class Manta extends Flyer {
  private beat = { value: 0 };
  private amp = { value: 0.5 };

  constructor(realm: Realm, ground: Ground, LAND: string) {
    super(realm, ground, LAND, {
      model: ray(ground.high),
      tint: '#2c4454',
      trim: '#f0f4f2',
      size: 5.4,
      seat: V(0, 0.15, 0.05),
      high: 8,
      least: 9,
      pace: 15,
      rush: 34,
      beat: 0.34,
      glide: 0.35,
      back: 16,
      reach: 40,
      stop: 46,
    });
    const { mesh } = this.craft,
      dress = (vertexShader: string, fragmentShader: string, defines = {}, own = {}) => {
        const m = ground.material(
          { vertexShader: LAND + vertexShader, fragmentShader: LAND + fragmentShader },
          { side: THREE.DoubleSide },
          defines,
        );
        m.uniforms = { ...ground.uniforms, ...own };
        return m;
      };
    (mesh.material as THREE.Material).dispose();
    mesh.material = dress(
      /* glsl */ `attribute vec2 aR; uniform float uBeat, uAmp; ${COMMON}
void main(){ vec3 q = position, m = normal; vRole = aR.x; vP = q; vM = m; vSeed = .17; vOpen = 1.; vTint = vTrim = vec3(1.); float beat = uBeat, amp = uAmp; ${BEAT}
  vec4 w = modelMatrix * vec4(q, 1.); vW = w.xyz; vN = mat3(modelMatrix) * m; gl_Position = projectionMatrix * viewMatrix * w; }`,
      HEAD + HIDE,
      {},
      { uBeat: this.beat, uAmp: this.amp },
    );
    ground.shadows?.cast(mesh);

    const { attributes, index, span } = shape(ground.high ? 'taith-harness' : 'taith-harness-light'),
      g = new THREE.BufferGeometry();
    for (const k in attributes) g.setAttribute(k, attributes[k]);
    g.setIndex(index);
    const harness = new THREE.Mesh(
      g,
      dress(
        /* glsl */ `attribute vec4 aN, aLa, aLb; uniform vec3 uTint, uTrim; uniform float uBeat, uAmp; varying vec3 vN, vW, vP, vTint, vTrim; varying vec4 vLa, vLb; varying float vOpen;
void main(){ vP = position * SPAN; vec4 w = modelMatrix * vec4(vP - vec3(0., uAmp * .075 * sin(uBeat), 0.), 1.); vW = w.xyz; vN = mat3(modelMatrix) * aN.xyz; vTint = uTint; vTrim = uTrim; vLa = aLa; vLb = aLb; vOpen = aN.w; gl_Position = projectionMatrix * viewMatrix * w; }`,
        FIGURE,
        { SPAN: span.toFixed(6), WEAVE: '4.', ROUGH: '1.', DUSTY: '.1' },
        { uTint: { value: C('#7d6a58') }, uTrim: { value: C('#e07a5c') }, uBeat: this.beat, uAmp: this.amp },
      ),
    );
    harness.frustumCulled = false;
    harness.position.set(0, 0.137, 0.05);
    harness.scale.setScalar(2.5 / 5.4);
    mesh.add(harness);
    ground.shadows?.cast(harness);
  }
  override update(dt: number, go: Going, ridden: boolean) {
    super.update(dt, go, ridden);
    const want = ridden ? 0.5 + 0.45 * Math.min(1, go.speed / this.pace) : 0.16;
    this.amp.value += (want - this.amp.value) * Math.min(1, dt * 1.5);
    if (!ridden) this.phase += dt * 0.9; // it breathes while it waits
    this.beat.value = this.phase;
    this.seat.y -= this.amp.value * 0.035 * Math.sin(this.phase) * this.craft.size;
  }
}
