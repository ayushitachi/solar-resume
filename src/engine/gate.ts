// The wormhole gate: a ring of six cells that fill with fuel, the opening it holds, and the way through. The opening is one
// sphere that shows the other system's sky, and a thin shell round it that bends our own, so it costs little to draw.
import * as THREE from 'three';
import type { Shaded, Triple, Uniforms } from '../types';
import { NOISE, SKY } from './shaders';

const { clamp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** How wide the ring is, and the opening inside it. */
export const GATE = 9;
const MOUTH = 5.6,
  SHELL = 1.7; // how far round the opening the stars are bent, in widths of the opening
/** Where it stands in each system. Both are in view, up and to the side, when someone looks at the whole system. */
const NEAR = V(112, 8, -258),
  FAR = V(-157, 2, -99);

/** Six curved beams with a cell in the middle of each. aCell: which one. aAlong: 0 to 1 from end to end. aFace: 1 where a cell shows, on all but the back. */
function ring() {
  const STEPS = 30,
    SPAN = Math.PI / 3 - 0.1,
    pos: number[] = [],
    nor: number[] = [],
    info: number[] = [];
  // A cross-section with cut corners, as [out from the middle, along the axis].
  const edge = [
    [-0.5, -0.45],
    [-0.5, 0.45],
    [-0.25, 0.8],
    [0.35, 0.8],
    [0.6, 0.45],
    [0.6, -0.45],
    [0.35, -0.8],
    [-0.25, -0.8],
  ];
  /** Thicker in the middle, where the cell is. */
  const bulk = (u: number) => 0.62 + 0.5 * smoothstep(0.5 - Math.abs(u - 0.5), 0.13, 0.2);
  for (let cell = 0; cell < 6; cell++) {
    const at = (i: number, k: number) => {
      const u = i / STEPS,
        a = (cell / 6) * Math.PI * 2 + (u - 0.5) * SPAN + Math.PI / 6,
        [out, deep] = edge[k % 8],
        r = GATE + out * bulk(u);
      return { u, a, p: [Math.cos(a) * r, Math.sin(a) * r, deep * bulk(u)] };
    };
    const push = (q: { u: number; p: number[] }, n: number[], face: number) => {
      pos.push(...q.p);
      nor.push(...n);
      info.push(cell, q.u, face);
    };
    for (let i = 0; i < STEPS; i++)
      for (let k = 0; k < 8; k++) {
        const [a, b] = [edge[k], edge[(k + 1) % 8]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          // Out of the beam: the edge turned a quarter round.
          way = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l],
          four = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
        for (const j of [0, 1, 2, 0, 2, 3]) {
          const q = four[j];
          push(q, [Math.cos(q.a) * way[0], Math.sin(q.a) * way[0], way[1]], [0, 1, 2, 6, 7].includes(k) ? 1 : 0);
        }
      }
    for (const i of [0, STEPS]) {
      const { a } = at(i, 0),
        s = i ? 1 : -1;
      for (let k = 1; k < 7; k++)
        for (const j of [0, k, k + 1]) push(at(i, j), [-Math.sin(a) * s, Math.cos(a) * s, 0], 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3));
  return g;
}

const RING = {
  vertexShader: /* glsl */ `
attribute vec3 aInfo; varying vec3 vN, vW, vInfo, vP;
void main(){ vInfo = aInfo; vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vN, vW, vInfo, vP; uniform vec3 uCell[6]; uniform float uLit[6]; uniform float uTime, uOpen; uniform vec3 uGlow;
void main(){
  int i = int(vInfo.x + .5); vec3 n = normalize(vN), v = normalize(cameraPosition - vW), l = normalize(-vW), tone = uCell[i]; float lit = uLit[i], u = vInfo.y, px = fwidth(u);
  float day = max(dot(n, l), 0.), spec = pow(max(dot(n, normalize(l + v)), 0.), 36.), rim = pow(1. - clamp(dot(n, v), 0., 1.), 3.);
  // Plates, with seams that fade out where they would be too thin to see.
  float seams = 1. - smoothstep(.02, .05, abs(fract(u * 14.) - .5) * .5), near = clamp(.010 / px, 0., 1.), wear = vnoise(vP * 3.1) * .6 + vnoise(vP * 11.) * .4;
  vec3 c = vec3(.30, .29, .285) * (.62 + .6 * wear) * (1. - .55 * seams * near);
  c = c * (day * vec3(1.55, 1.36, 1.14) + vec3(.050, .062, .088)) + spec * vec3(1., .9, .76) * .55 + rim * vec3(.10, .14, .22) * .5;
  c += uGlow * uOpen * max(-dot(normalize(vP.xy), n.xy), 0.) * .10;
  // The cell: glass that is dark while it is empty, then burns in the colour of the world that filled it.
  float cell = smoothstep(.17 + px, .17 - px, abs(u - .5)), core = smoothstep(.17, .0, abs(u - .5)), glass = cell * vInfo.z;
  float burn = lit * (.86 + .14 * sin(uTime * 1.7 + float(i) * 2.1)) * (.75 + .5 * vnoise(vec3(u * 26. - uTime * .5, vP.z * 3., uTime * .4)));
  c = mix(c, vec3(.012, .014, .020) + rim * vec3(.16, .20, .28) + tone * (.35 + 2.6 * core) * burn, glass);
  c += tone * lit * .10 * (1. - glass) * smoothstep(.42, .17, abs(u - .5));
  gl_FragColor = vec4(c, 1.);
}`,
};

const WAY =
  'varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
/** How near the middle of the opening a ray passes, from 0 to 1 at its edge, and which way it is off to. */
const AIM = /* glsl */ `
varying vec3 vWorld; uniform vec3 uCentre; uniform float uSize;
vec3 aimed(out float b, out vec3 off){ vec3 rd = normalize(vWorld - cameraPosition), to = uCentre - cameraPosition; off = rd * dot(to, rd) - to; b = length(off) / uSize; off /= max(length(off), 1e-4); return rd; }
`;
const THROUGH = {
  vertexShader: WAY,
  fragmentShader:
    NOISE +
    SKY +
    AIM +
    /* glsl */ `
uniform vec3 uStar, uGlow, uStarCol;
void main(){
  float b; vec3 off, rd = aimed(b, off); b = min(b, .9995);
  // Rays near the edge are turned further, so the whole of the other sky is squeezed in toward it.
  float turn = .55 * b + .62 * b * b / sqrt(1.0004 - b * b); turn = min(turn, 5.); vec3 d = normalize(rd * cos(turn) - off * sin(turn));
  vec3 c = sky(d) * 1.7; float a = max(dot(d, uStar), 0.);
  c += uStarCol * (pow(a, 5200.) * 7. + pow(a, 260.) * .42 + pow(a, 14.) * .05);
  float swirl = vnoise(off * 2.6 + vec3(0., uTime * .10, b * 5. - uTime * .22));
  c += uGlow * (smoothstep(.72, 1., b) * (.10 + .34 * swirl) + pow(b, 22.) * .75);
  gl_FragColor = vec4(c, 1.);
}`,
};
const AROUND = {
  vertexShader: WAY,
  fragmentShader:
    NOISE +
    SKY +
    AIM +
    /* glsl */ `
uniform vec3 uGlow;
void main(){
  float b; vec3 off, rd = aimed(b, off); if (b < .97 || b > ${SHELL.toFixed(2)}) discard;
  float fade = 1. - smoothstep(1.1, ${SHELL.toFixed(2)}, b), turn = 1.25 * fade / (b * b * b);
  gl_FragColor = vec4(sky(normalize(rd * cos(turn) - off * sin(turn))) + uGlow * exp(-(b - 1.) * 11.) * .20 * fade, 1.);
}`,
};

interface Skies {
  near: { turn: THREE.Matrix3; tint: THREE.Vector3; star: Triple };
  far: { turn: THREE.Matrix3; tint: THREE.Vector3; star: Triple };
}

export class Gate {
  readonly at = NEAR.clone();
  readonly group = new THREE.Group();
  /** For the ship: something with no pull of its own that can be steered for and stopped at. */
  readonly site;
  /** 0 while it is shut, 1 once it is open. */
  open = 0;
  /** Told when a cell fills while someone is there to see it. */
  onCell: (cell: number) => void = () => {};
  private lit = [0, 0, 0, 0, 0, 0];
  private mouth: Shaded;
  private shell: Shaded;
  private frame: Shaded;
  private pix = { value: 0.001 };
  private turn = 0;

  constructor(
    shared: Uniforms,
    colors: string[],
    private skies: Skies,
  ) {
    const size = { value: MOUTH },
      glow = { value: V(0.5, 0.72, 1.25) },
      centre = { value: this.at };
    this.frame = new THREE.Mesh(
      ring(),
      new THREE.ShaderMaterial({
        ...RING,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: shared.uTime,
          uCell: { value: colors.map((c) => new THREE.Color(c).convertSRGBToLinear()) },
          uLit: { value: this.lit },
          uOpen: { value: 0 },
          uGlow: glow,
        },
      }),
    );
    this.mouth = new THREE.Mesh(
      new THREE.SphereGeometry(MOUTH, 64, 40),
      new THREE.ShaderMaterial({
        ...THROUGH,
        defines: { LITE: 1 },
        uniforms: {
          uSky: shared.uSky,
          uTime: shared.uTime,
          uRush: { value: V() },
          uSkyRot: { value: skies.far.turn },
          uSkyTint: { value: skies.far.tint },
          uPix: this.pix,
          uStar: { value: V() },
          uStarCol: { value: V() },
          uGlow: glow,
          uCentre: centre,
          uSize: size,
        },
      }),
    );
    this.mouth.renderOrder = -4;
    this.shell = new THREE.Mesh(
      new THREE.SphereGeometry(MOUTH * SHELL * 1.01, 48, 32),
      new THREE.ShaderMaterial({
        ...AROUND,
        defines: { LITE: 1 },
        uniforms: { ...shared, uGlow: glow, uCentre: centre, uSize: size },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.shell.renderOrder = -5;
    this.group.add(this.frame, this.mouth, this.shell);
    this.site = {
      key: 'gate',
      radius: GATE,
      orbit: 0,
      ecc: 0,
      inc: 0,
      peri: 0,
      phase: 0,
      gm: 0,
      r: NEAR.toArray() as Triple,
      v: [0, 0, 0] as Triple,
      a: [0, 0, 0] as Triple,
      pos: this.at,
    };
    this.place(false);
  }
  /** Stand it in one system, showing the other. */
  place(far: boolean) {
    this.at.copy(far ? FAR : NEAR);
    this.group.position.copy(this.at);
    this.group.lookAt(0, this.at.y * 0.4, 0);
    this.group.rotateY(far ? 0.3 : -0.3);
    const u = this.mouth.material.uniforms,
      there = far ? this.skies.near : this.skies.far,
      out = this.at.clone().normalize(),
      side = V(out.z, 0, -out.x);
    u.uSkyRot.value = there.turn;
    u.uSkyTint.value = there.tint;
    u.uStarCol.value.set(...there.star);
    // The other sun, a little off the middle for someone coming from this one.
    u.uStar.value
      .copy(out)
      .addScaledVector(side, 0.42)
      .add(V(0, 0.16, 0))
      .normalize();
  }
  /** Skip the filling and the opening, for a visitor who has done it before. */
  settle(full: boolean[]) {
    full.forEach((f, i) => (this.lit[i] = f ? 1 : 0));
    this.open = full.every(Boolean) ? 1 : 0;
  }
  /** `full` is which cells hold fuel. They fill one after another, and only while someone is `watching`. */
  update(dt: number, full: boolean[], watching: boolean, eye: THREE.Vector3, pix: number, calm: boolean) {
    const { lit } = this;
    for (let i = 0; i < 6; i++) {
      if (!full[i]) lit[i] = Math.max(0, lit[i] - dt * 2);
      else if (lit[i] < 1 && watching && lit.every((l, j) => j >= i || !full[j] || l > 0.55)) {
        if (!lit[i]) this.onCell(i);
        lit[i] = Math.min(1, lit[i] + dt * 1.5);
      }
    }
    const to = lit.every((l) => l === 1) ? 1 : 0;
    this.open += clamp(to - this.open, -dt * 1.4, dt * 0.55);
    const wide = calm ? this.open : this.open * this.open * (3 - 2 * this.open);
    this.mouth.visible = this.shell.visible = wide > 0.01;
    this.mouth.scale.setScalar(Math.max(wide, 0.01));
    this.shell.scale.setScalar(Math.max(wide, 0.01));
    this.mouth.material.uniforms.uSize.value = MOUTH * Math.max(wide, 0.01);
    this.frame.material.uniforms.uOpen.value = wide;
    if (!calm) this.turn += dt * (0.02 + 0.05 * wide);
    this.frame.rotation.z = this.turn;
    // So much sky in so small a circle: its stars must stay as large as a pixel.
    this.pix.value = pix * clamp((1.6 * eye.distanceTo(this.at)) / MOUTH, 1, 40);
  }
  /** Is a ship here inside the opening? */
  holds(p: THREE.Vector3) {
    return this.open > 0.9 && p.distanceTo(this.at) < MOUTH * 0.8;
  }
}

/** The way through: walls of light that bend, six rings for the six cells, and the other side growing ahead. */
export class Tunnel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  /** Seconds from one end to the other. */
  static readonly LONG = 4.6;
  on = false;
  private u;

  constructor(colors: string[]) {
    this.u = {
      uGone: { value: 0 },
      uAspect: { value: 1.6 },
      uFrom: { value: V() },
      uTo: { value: V() },
      uCell: { value: colors.map((c) => new THREE.Color(c).convertSRGBToLinear()) },
    };
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader:
          NOISE +
          /* glsl */ `
varying vec2 vQ; uniform float uGone, uAspect; uniform vec3 uFrom, uTo, uCell[6];
void main(){
  float k = uGone / ${Tunnel.LONG.toFixed(1)}, t = uGone * 4.2; vec2 p = vQ * vec2(uAspect, 1.);
  // It bends: what is further down the way is further off to the side.
  float z = 1. / max(length(p), .02), sway = smoothstep(0., 9., z) * (1. - .8 * smoothstep(.55, 1., k));
  p -= vec2(sin(t * .19 + z * .10), cos(t * .15 + z * .08)) * .17 * sway;
  float r = max(length(p), .004); z = 1. / r; vec2 a = p / r; float at = z + t;
  // Long threads of light on the walls. The angle goes round a circle, so there is no seam.
  float twist = at * .10; a = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * a;
  float wide = vnoise(vec3(a * 2.4, at * .42)), thin = vnoise(vec3(a * 15., at * .16)), fine = vnoise(vec3(a * 44., at * .10 + 7.));
  float fog = smoothstep(26., 2., z); vec3 tone = mix(uFrom, uTo, smoothstep(-.12, .3, k - .5 + (wide - .5) * .5));
  vec3 c = tone * (.012 + .20 * wide * wide + .80 * smoothstep(.62, .98, thin) + .70 * smoothstep(.70, .98, fine) * smoothstep(14., 3., z)) * fog;
  for (int i = 0; i < 6; i++){ float d = z - (3.6 + float(i) * 2.7 - t); c += uCell[i] * exp(-d * d * 9.) * .85 * fog * smoothstep(.5, 1.8, z); }
  float end = mix(.015, 1.7, pow(k, 7.)); c += uTo * 1.3 * exp(-r * r / (end * end)) + uTo * .16 * exp(-r * 3.6);
  gl_FragColor = vec4(c, 1.);
}`,
      }),
    );
    m.frustumCulled = false;
    this.scene.add(m);
  }
  begin(far: boolean) {
    const warm: Triple = [1.0, 0.56, 0.26],
      cold: Triple = [0.36, 0.6, 1.2];
    this.u.uFrom.value.set(...(far ? warm : cold));
    this.u.uTo.value.set(...(far ? cold : warm));
    this.u.uGone.value = 0;
    this.on = true;
  }
  update(dt: number) {
    this.u.uAspect.value = innerWidth / innerHeight;
    this.u.uGone.value = Math.min(this.u.uGone.value + dt, Tunnel.LONG);
  }
}
