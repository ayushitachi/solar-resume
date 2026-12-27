// The first chapter of the missing song. The light that caravans steer by has sunk under the sand of Afrek. The visitor
// follows the last tracks to where they stop and rides on along the notes that hum there. The light comes up behind them, and
// runs on from pillar to pillar until everyone can find the way home.
import * as THREE from 'three';
import type { Ground } from './ground';
import { curve, type Trail, type XZ } from './realm';
import { tale, type Chapter, type Telling } from './tale';

const { smoothstep } = THREE.MathUtils;
const WORLD = 'afrek';
/** Where the light lies buried: once for each pillar it has to reach. */
const BURIED: XZ[] = [
  { x: 104, z: -190 },
  { x: -76, z: -214 },
];
const SPEED = 34, // metres a second, for light on its way to a pillar
  HOME = 34, // seconds until the caravans are back on their rounds
  DARK = 0.05, // what is left in a pillar that has gone out
  LEAD = 65, // metres of light on the ground before the first pillar
  /** The melody on each stretch. Both end on the note of this world, as inside the black hole. */
  MELODY = [
    [53, 57, 60, 65],
    [69, 72, 67, 65],
  ];

const RIBBON = {
  vertexShader: /* glsl */ `
attribute vec2 aAt; attribute vec2 aAlong; varying vec2 vQ; varying float vFar;
void main(){ float y = land(aAt); vec3 w = vec3(aAt.x, y, aAt.y); vFar = length(w - cameraPosition); w.y += .06 + vFar * .004; vQ = aAlong; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  fragmentShader: /* glsl */ `
uniform float uGrow, uLong, uAmt; varying vec2 vQ; varying float vFar;
void main(){
  float s = vQ.y, x = vQ.x, air = exp(-pow(max(vFar * uFog, 0.), 1.25));
#ifdef LIGHT
  // Light just under the sand, with a bright head while it is still running.
  float w = .13 + vFar * .0013, core = exp(-x * x / (w * w)), pulse = pow(max(fract((s - uTime * 15.) / 46.), 0.), 12.), head = exp(-max(uGrow - s, 0.) * .22) * step(uGrow, uLong - .1);
  float a = smoothstep(uGrow + .5, uGrow - .5, s) * uAmt; vec3 c = vec3(.35, .85, 1.) * (core * (.22 + pulse * 7. + head * 12.) + exp(-abs(x) * 1.6) * (pulse * .4 + head * 1.6));
  gl_FragColor = vec4(max(c * a * air, 0.), 0.);
#else
  // Feet and hooves, in lines beside each other. From far away only the trodden sand is left.
  float line = floor(x / .62), f = hash13(vec3(line, 3., 1.)), t = s / .95 + f; vec2 q = vec2(fract(x / .62) - .5, fract(t) - .5) * vec2(.62, .95) + (hash33(vec3(line, floor(t), 2.)).xy - .5) * vec2(.16, .3);
  float print = smoothstep(1., .45, length(q / vec2(.135, .21))) * step(.16, hash13(vec3(line, floor(t), 7.))), edge = smoothstep(2.1, 1.3, abs(x)), a = mix(print * .62, .20, smoothstep(14., 42., vFar)) + .07;
  a *= edge * smoothstep(0., 5., s) * smoothstep(0., 16., uLong - s) * air * uAmt; gl_FragColor = vec4(vec3(.05, .024, .012) * a, a);
#endif
}`,
};
/** What can be seen of the light where it is buried. */
const EMBER = {
  vertexShader: /* glsl */ `
varying vec2 vP; varying float vFar; void main(){ vP = position.xz; vec2 p = uAt + vP; vec3 w = vec3(p.x, land(p), p.y); vFar = length(w - cameraPosition); w.y += .08 + vFar * .004; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  fragmentShader: /* glsl */ `
uniform float uAmt, uRise; varying vec2 vP; varying float vFar;
void main(){
  float r = length(vP), a = atan(vP.y, vP.x + 1e-5), vein = 1. - abs(vnoise(vec3(vP * .42, uTime * .12)) * 2. - 1.), beat = .6 + .4 * sin(uTime * 2.6 - r * .7);
  float ring = exp(-pow((r - fract(uTime * .45) * 13.) * 1.3, 2.)) * (1. - fract(uTime * .45)), arms = pow(.5 + .5 * sin(a * 5. + r * .9 + uTime * 5.), 6.) * uRise;
  float k = smoothstep(13., 1., r) * (pow(max(vein, 0.), 9.) * 1.5 * beat + ring * .35 + arms * 1.2) + exp(-r * r * .20) * (.5 + 5. * uRise);
  gl_FragColor = vec4(max(vec3(.35, .85, 1.) * k * uAmt * exp(-pow(max(vFar * uFog, 0.), 1.25)), 0.), 0.);
}`,
};
/** The light on its way up. */
const SHAFT = {
  vertexShader: /* glsl */ `
uniform float uRise; varying vec3 vQ; void main(){ vQ = position; float wide = 1.7 * (1. - .55 * position.y); vec2 p = uAt + position.xz * wide; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, land(uAt) - .4 + position.y * uRise * 17., p.y, 1.); }`,
  fragmentShader: /* glsl */ `
uniform float uAmt, uRise; varying vec3 vQ;
void main(){ float near = smoothstep(5., 26., distance(cameraPosition.xz, uAt)) * .8 + .2, a = atan(vQ.z, vQ.x + 1e-5), up = max(1. - vQ.y, 0.), thread = pow(max(vnoise(vec3(cos(a) * 3.2, sin(a) * 3.2, vQ.y * 2.4 - uTime * 2.6)), 0.), 3.); gl_FragColor = vec4(vec3(.40, .86, 1.) * (thread * 3.2 + .07) * up * near * smoothstep(0., .12, uRise) * uAmt, 0.); }`,
};
const OVER: THREE.ShaderMaterialParameters = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  side: THREE.DoubleSide,
};

type Own = Record<'uGrow' | 'uLong' | 'uAmt', { value: number }>;

export class Caravans implements Chapter {
  filming = false;
  /** How much of the way home the caravans have behind them: 0 while lost, 1 once they are back. */
  home: number;
  /** Has each pillar been reached? From 0 to 1, the first pillar left out. */
  private lit: number[];
  private runs: { u: Own; from: number }[] = [];
  /** The notes along each stretch, and how far along it they lie. */
  private notes: { x: number; z: number; s: number; note: number; rise: number }[][] = [];
  /** How many notes of this stretch have been played. */
  private played = 0;
  private told = -1;
  private tracks: Own[] = [];
  private rounds: Own[] = [];
  private embers: { mesh: THREE.Mesh; shaft: THREE.Mesh; u: Record<string, THREE.IUniform> }[] = [];
  private idle = 0;
  private hum = 0;
  private ending = false;

  /** spots: every pillar in the desert, the first three in the order the light takes. */
  constructor(
    private ground: Ground,
    private LAND: string,
    private spots: XZ[],
  ) {
    const step = tale.step(WORLD);
    this.lit = [0, 1].map((i) => (step > i ? 1 : 0));
    this.home = step > 1 ? 1 : 0;
    ground.uniforms.uLit = { value: spots.map(() => 1) };
    ground.uniforms.uRun = { value: 0 };
    this.send(0);
  }
  /** Lay everything out on the ground. ways: the rounds that the caravans make. */
  build(ways: Trail[]) {
    const v = ({ x, z }: XZ, dx = 0, dz = 0) => new THREE.Vector2(x + dx, z + dz),
      [one, two, three] = this.spots,
      [a, b] = BURIED;
    // The last tracks: each sets out from a pillar, bends away from the next one and stops.
    this.tracks = [
      this.ribbon(curve([v(one, -10, 30), v(one, 9, 3), v(one, 44, -8), v(a, -26, 5), v(a, -4, 1)], 1.6), 2.2),
      this.ribbon(curve([v(two, 7, 6), v(two, -8, 7), v(two, -50, 5), v(b, 28, -5), v(b, 4, 0)], 1.6), 2.2),
    ];
    // A wide loop from where the tracks stop, because a worm can't turn on the spot.
    const stretches = [
      curve([v(a), v(a, 24, -32), v(a, 2, -66), v(a, -42, -50), v(two)], 1.6),
      curve([v(b), v(b, -32, -28), v(b, -14, -66), v(b, 34, -72), v(three)], 1.6),
    ];
    this.runs = stretches.map((w, i) => ({ u: this.ribbon(w, 1.7, true), from: this.lit[i] ? 1e4 : 0 }));
    this.notes = stretches.map((w, i) =>
      MELODY[i].map((note, k) => {
        const at = Math.round((w.length - 1) * k * 0.26);
        return { x: w[at].x, z: w[at].y, s: (at / (w.length - 1)) * this.runs[i].u.uLong.value, note, rise: 0 };
      }),
    );
    this.rounds = ways.map((w) => this.ribbon(w, 1.7, true));
    const flat = new THREE.PlaneGeometry(27, 27, 18, 18).rotateX(-Math.PI / 2),
      tube = new THREE.CylinderGeometry(1, 1, 1, 28, 6, true).translate(0, 0.5, 0);
    this.embers = this.notes.flat().map(({ x, z }) => {
      const u = { uAt: { value: new THREE.Vector2(x, z) }, uAmt: { value: 0 }, uRise: { value: 0 } },
        add = (g: THREE.BufferGeometry, shader: typeof EMBER) => this.mesh(g, shader, u, 'uniform vec2 uAt;');
      return { u, mesh: add(flat, EMBER), shaft: add(tube, SHAFT) };
    });
    this.send(0);
  }
  private mesh(
    g: THREE.BufferGeometry,
    shader: typeof EMBER,
    own: Record<string, THREE.IUniform>,
    more = '',
    defines = {},
  ) {
    const m = new THREE.Mesh(
      g,
      this.ground.material(
        {
          vertexShader: this.LAND + more + shader.vertexShader,
          fragmentShader: this.LAND + more + shader.fragmentShader,
        },
        { ...OVER, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 },
        defines,
      ),
    );
    m.material.uniforms = { ...this.ground.uniforms, ...own };
    m.frustumCulled = false;
    m.renderOrder = 3;
    this.ground.scene.add(m);
    return m;
  }
  /** A strip that lies on the sand. */
  private ribbon(way: Trail, half: number, light?: boolean): Own {
    const at: number[] = [],
      along: number[] = [],
      index: number[] = [];
    let s = 0;
    way.forEach((p, i) => {
      const a = way[Math.max(0, i - 1)],
        b = way[Math.min(way.length - 1, i + 1)],
        d = b.clone().sub(a).normalize();
      if (i) s += p.distanceTo(way[i - 1]);
      for (const k of [-1, 0, 1]) {
        at.push(p.x - d.y * half * k, p.y + d.x * half * k);
        along.push(half * k, s);
      }
      if (!i) return;
      const n = i * 3;
      for (const k of [0, 1]) index.push(n + k - 3, n + k, n + k - 2, n + k - 2, n + k, n + k + 1);
    });
    const g = new THREE.BufferGeometry(),
      own: Own = { uGrow: { value: 0 }, uLong: { value: s }, uAmt: { value: 1 } };
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((at.length / 2) * 3), 3));
    g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2));
    g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 2));
    g.setIndex(index);
    this.mesh(g, RIBBON, own, '', light ? { LIGHT: 1 } : {});
    return own;
  }

  /** What the desert itself shows. */
  update(dt: number) {
    const step = tale.step(WORLD);
    for (const [i, run] of this.runs.entries()) {
      if (step < i) this.told = Math.min(this.told, i - 1);
      if (step <= i) {
        // Behind the visitor, as far as the last note they played. The log may also have been started again.
        const to = step === i && this.played ? this.notes[i][this.played - 1].s : 0;
        run.from = to ? Math.min(to, run.from + dt * SPEED) : 0;
        this.lit[i] = 0;
        continue;
      }
      run.from += dt * SPEED;
      if (run.from >= run.u.uLong.value) this.lit[i] = Math.min(1, this.lit[i] + dt / 1.6);
    }
    if (step < 2) this.home = 0;
    else if (this.lit[1] >= 1) this.home = Math.min(1, this.home + dt / HOME);
    this.send(dt);
  }
  private send(dt: number) {
    const { uLit, uRun } = this.ground.uniforms,
      all = this.filming,
      [two, three] = all ? [1, 1] : this.lit,
      { spots } = this,
      gap = (i: number) => Math.hypot(spots[i].x - spots[i - 1].x, spots[i].z - spots[i - 1].z),
      woke = all ? 1 : smoothstep(this.home, 0, 0.12);
    // A pillar flares as the light reaches it, then settles.
    const glow = (k: number) => DARK + (1 - DARK) * k + Math.sin(Math.min(1, k) * Math.PI) * 1.6;
    uLit.value = spots.map((_, i) =>
      i === 0 ? 1 : i === 1 ? glow(two) : i === 2 ? glow(three) : DARK + (1 - DARK) * woke,
    );
    const [a, b] = [gap(1), gap(2)];
    (uRun.value as number) = LEAD + two * a + three * b + woke * 400;
    this.runs.forEach(({ u, from }) => {
      u.uGrow.value = Math.min(from, u.uLong.value);
      u.uAmt.value = all || from <= 0 ? 0 : 1;
    });
    for (const t of this.tracks) t.uAmt.value = all ? 0 : 1 - smoothstep(this.home, 0.2, 0.9);
    // Every round lights up at once, then fades as the caravans walk it again.
    for (const r of this.rounds) {
      r.uGrow.value = smoothstep(this.home, 0, 0.25) * r.uLong.value;
      r.uAmt.value = all ? 0 : 1 - smoothstep(this.home, 0.6, 1);
    }
    const step = tale.step(WORLD);
    this.notes.flat().forEach((n, k) => {
      const { u, mesh, shaft } = this.embers[k],
        i = Math.floor(k / MELODY[0].length),
        order = k % MELODY[0].length,
        waits = step === i && order >= this.played && !all && (i === 0 || this.lit[i - 1] >= 1),
        want = waits ? (order === this.played ? 0.9 : 0.28) : 0;
      n.rise = Math.max(0, n.rise - dt / 1.8);
      u.uAmt.value += (Math.max(want, n.rise) - u.uAmt.value) * Math.min(1, dt * 3);
      // The next one stands up out of the sand a little, so that it can be seen over a dune.
      u.uRise.value +=
        (Math.max(n.rise, waits && order === this.played ? 0.45 : 0) - u.uRise.value) * Math.min(1, dt * 7);
      mesh.visible = u.uAmt.value > 0.01;
      shaft.visible = u.uRise.value > 0.01;
    });
  }

  play(dt: number, at: XZ, tell: Telling) {
    const step = tale.step(WORLD);
    if (step > 1) {
      if (this.ending && this.lit[1] >= 1) {
        this.ending = false;
        tell.done();
      }
      return;
    }
    if (step === 1 && this.lit[0] < 1) return; // still on its way
    const notes = this.notes[step],
      next = notes[this.played],
      d = Math.hypot(at.x - next.x, at.z - next.z);
    // The next note hums, and quicker the closer the visitor is.
    if (d < 95 && (this.hum -= dt) < 0) {
      this.hum = 0.7 + (d / 95) * 2.6;
      tell.note(next.note - 12, 0.12 + 0.5 * (1 - d / 95) ** 2);
    }
    if (d < 34 && !this.played && this.told !== step) {
      this.told = step;
      tell.near();
    }
    this.idle = d < 34 ? 0 : this.idle + dt;
    if (this.idle > 48) {
      this.idle = 0;
      tell.nudge();
    }
    if (d > (tell.riding ? 14 : 5)) return;
    next.rise = 1;
    this.idle = 0;
    this.hum = 1.2;
    tell.note(next.note, 0.9);
    if (++this.played < notes.length) return;
    tale.advance(WORLD);
    this.played = 0;
    this.ending = step === 1;
    notes.forEach(({ note }, i) => setTimeout(() => tell.note(note, 0.5), 500 + i * 190));
    tell.step();
  }
}
