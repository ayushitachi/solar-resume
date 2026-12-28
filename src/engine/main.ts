import * as THREE from 'three';
import { animate, stagger } from 'animejs';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type {
  Body,
  Folk,
  Land,
  Mover,
  Orbit,
  PathLine,
  Place,
  Shaded,
  Spot,
  Story,
  Triple,
  Uniforms,
  World,
} from '../types';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as GL from './shaders';
import { Gravity, SUN_RADIUS, type MoonPlan } from './physics';
import { KINDS_OF_STAR, Star, tint } from './star';
import { Moons, MOONS } from './moons';
import { Field } from './field';
import { WORLDS } from '../content/worlds';
import { Painter, globeShader, direction, type Paintable, type Site as Country } from './worlds';
import { Ground } from './ground';
import { Trailmap } from './trailmap';
import { Score } from './sound';
// POWERS OFF: import { PowerBar } from './powerbar';
// POWERS OFF: import { SpellSound } from './spellsound';
import { Ship, RATE } from './ship';
import { Relativity } from './relativity';
import { Dilation } from './dilation';
import { Drift } from './drift';
import { LightRun, elapsed } from './lightrun';
import { Inside } from './inside';
import { STORY } from '../content/inside';
import { Jobs, within } from './jobs';
import { Quality } from './quality';
import { Pace } from './pace';
import { Metronome } from './tempo';
import { fetchModels } from './figure';
import { LOOKS } from './looks';
import { voyageLog as log } from './log';
import { Rare } from './rare';
import { Traffic, type Craft } from './traffic';
import { Lost, MOUTH, type Site as Stray } from './lost';
import { Scanner } from './scanner';
import { LOST } from '../content/lost';
import { STAR_RADIUS, filmRing, routes } from './beyond';
import { GATE, Gate, Tunnel } from './gate';
import { FUEL, GATE_WORDS } from '../content/gate';
import { BEYOND, FAR_SKY, type FarWorld, SCALE, STAR } from '../content/beyond';
import { CUE, LENGTH, SHOTS, shotAt, spanOf, type GroundShot } from '../content/voyage';

/** An element that index.html is known to have. */
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const child = (box: HTMLElement, selector: string) => box.querySelector(selector) as HTMLElement;
type Timer = ReturnType<typeof setTimeout> | undefined;
const clamp = THREE.MathUtils.clamp,
  lerp = THREE.MathUtils.lerp,
  smooth = THREE.MathUtils.smoothstep;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer: coarse)').matches;
const still = location.hash === '#still'; // draws only when asked, for taking test pictures

// ---------------------------------------------------------------- the worlds
// orbit and radius in scene units; gm is each world's pull as a share of the Sun's.
// turn: which way the globe faces when you arrive; ang: how far the camera sits from full daylight.
interface Look {
  radius: number;
  /** How far the poles tip to the side, and toward the viewer. */
  tilt: number;
  lean?: number;
  spin: number;
  ang: number;
  dist: number;
  atmo: Triple;
  air: number;
  cloud: number;
  cloudCol: Triple;
  glow: Triple;
  glowAmt: number;
  dayGlow: number;
  ring?: number;
  /** How far above the plane of its ring to look from. */
  above?: number;
}
type Paint = THREE.WebGLMultipleRenderTargets;
type Planet = Body &
  Look & {
    pos: THREE.Vector3;
    paint: Paint;
    tiltQ: THREE.Quaternion;
    ringN: THREE.Vector3;
    /** Where its places are on the globe. w is how strongly each one is lit up. */
    spots: THREE.Vector4[];
    u: Uniforms;
    group: THREE.Group;
    mesh: Shaded;
    line: PathLine;
    spinAngle: number;
    grow: number;
    airSize: { uRadius: THREE.IUniform<number>; uOuter: THREE.IUniform<number> };
  };
type Comet = Mover & { emit: number; size: number; head: Shaded; line: PathLine };
const PLANETS: (Orbit & Look)[] = [
  {
    key: 'yachay',
    radius: 1.35,
    orbit: 17,
    ecc: 0.06,
    inc: 3,
    peri: 77,
    phase: 150,
    gm: 0.0002,
    tilt: 6,
    spin: 0.05,
    ang: 64,
    dist: 3.4,
    atmo: [0.5, 0.74, 1.0],
    air: 0.75,
    cloud: 0.35,
    cloudCol: [0.62, 0.7, 0.8],
    glow: [0.45, 0.95, 1.0],
    glowAmt: 2.2,
    dayGlow: 0.4,
  },
  {
    key: 'srishti',
    radius: 1.85,
    orbit: 26,
    ecc: 0.02,
    inc: 1.4,
    peri: 131,
    phase: 40,
    gm: 0.0024,
    tilt: 12,
    spin: 0.07,
    ang: 58,
    dist: 3.3,
    atmo: [0.24, 0.72, 0.95],
    air: 1.0,
    cloud: 0.8,
    cloudCol: [0.76, 0.76, 0.74],
    glow: [0.35, 1.0, 0.95],
    glowAmt: 1.6,
    dayGlow: 0.4,
  },
  {
    key: 'afrek',
    radius: 1.65,
    orbit: 37,
    ecc: 0.05,
    inc: 1.8,
    peri: 336,
    phase: 214,
    gm: 0.0012,
    tilt: 10,
    spin: 0.06,
    ang: 66,
    dist: 3.35,
    atmo: [1.0, 0.55, 0.28],
    air: 0.75,
    cloud: 0.28,
    cloudCol: [0.62, 0.42, 0.26],
    glow: [0.35, 0.85, 1.0],
    glowAmt: 3.6,
    dayGlow: 0.55,
  },
  {
    key: 'shigoto',
    radius: 5.4,
    orbit: 68,
    ecc: 0.04,
    inc: 1.3,
    peri: 14,
    phase: 158,
    gm: 0.7,
    tilt: 5,
    spin: 0.09,
    ang: 58,
    dist: 3.2,
    atmo: [0.45, 0.6, 0.95],
    air: 0.7,
    cloud: 0.55,
    cloudCol: [0.92, 0.94, 0.98],
    glow: [1.0, 0.72, 0.4],
    glowAmt: 5.0,
    dayGlow: 0.16,
  },
  {
    key: 'taito',
    radius: 4.3,
    orbit: 91,
    ecc: 0.045,
    inc: 2.2,
    peri: 92,
    phase: 24,
    gm: 0.16,
    tilt: 8,
    spin: 0.08,
    ang: 70,
    dist: 3.25,
    atmo: [0.45, 0.85, 0.8],
    air: 0.6,
    cloud: 0.34,
    cloudCol: [0.66, 0.7, 0.7],
    glow: [1.0, 0.86, 0.5],
    glowAmt: 2.4,
    dayGlow: 0.5,
  },
  {
    key: 'korero',
    radius: 3.6,
    orbit: 116,
    ecc: 0.03,
    inc: 1.6,
    peri: 170,
    phase: 84,
    gm: 0.08,
    tilt: 22,
    lean: 12,
    spin: 0.07,
    ang: 60,
    dist: 5.4,
    atmo: [1.0, 0.68, 0.55],
    air: 0.75,
    cloud: 0.5,
    cloudCol: [0.8, 0.66, 0.6],
    glow: [1.0, 0.78, 0.45],
    glowAmt: 6.0,
    dayGlow: 0.6,
    ring: 1,
  },
];
// The second system, on the far side of the wormhole.
const FAR_PLANETS: (Orbit & Look)[] = [
  {
    key: 'wimbo',
    radius: 1.9,
    orbit: 23,
    ecc: 0.04,
    inc: 2.4,
    peri: 40,
    phase: 200,
    gm: 0.0008,
    tilt: 9,
    spin: 0.06,
    ang: 62,
    dist: 3.35,
    atmo: [0.95, 0.42, 0.72],
    air: 0.85,
    cloud: 0,
    cloudCol: [0.7, 0.5, 0.6],
    glow: [1.0, 0.42, 0.7],
    glowAmt: 2.6,
    dayGlow: 0.5,
  },
  {
    key: 'taith',
    radius: 2.4,
    orbit: 39,
    ecc: 0.03,
    inc: 1.2,
    peri: 210,
    phase: 318,
    gm: 0.002,
    tilt: 14,
    spin: 0.07,
    ang: 58,
    dist: 3.35,
    atmo: [0.4, 0.75, 1.0],
    air: 0.95,
    cloud: 0.6,
    cloudCol: [0.74, 0.78, 0.82],
    glow: [1.0, 0.82, 0.48],
    glowAmt: 5.0,
    dayGlow: 0.7,
  },
  {
    key: 'eiga',
    radius: 3.1,
    orbit: 60,
    ecc: 0.05,
    inc: 1.7,
    peri: 120,
    phase: 80,
    gm: 0.004,
    tilt: 18,
    lean: 14,
    spin: 0.05,
    ang: 60,
    dist: 5.2,
    atmo: [0.8, 0.8, 0.85],
    air: 0.35,
    cloud: 0,
    cloudCol: [0.6, 0.6, 0.6],
    glow: [1.0, 0.8, 0.5],
    glowAmt: 3.0,
    dayGlow: 0.35,
    above: 0.46,
  },
];
// hold is how firmly a world grips its moons. Past about half of the distance where the Sun would win, a moon is soon lost.
// Shigoto's two go round in step: the inner one twice for each turn of the outer one, like two of Jupiter's.
const SATELLITES: MoonPlan[] = [
  { host: 'srishti', radius: 0.42, tint: [0.92, 0.92, 0.95], hold: 95, far: 3.45, tip: 24, phase: 80 },
  { host: 'shigoto', radius: 0.62, tint: [1.05, 0.86, 0.6], hold: 420, far: 8.6, tip: 3, phase: 118 },
  { host: 'shigoto', radius: 0.85, tint: [0.72, 0.76, 0.84], hold: 420, far: 13.65, tip: -5, phase: 250 },
  { host: 'korero', radius: 0.6, tint: [0.95, 0.84, 0.8], hold: 110, far: 10.4, tip: 14, phase: 300 },
];
const HOLE = { at: V(-400, -26, -900), rs: 12, axis: V(0.3, 0.945, 0.13).normalize() };

// ---------------------------------------------------------------- renderer
const canvas = $<HTMLCanvasElement>('space');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: still,
});
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass does the conversion
renderer.toneMapping = THREE.NoToneMapping;
/** How much to draw: 2 is everything, 1 suits phones, and 0 is for anything that falls behind. */
const quality = new Quality(small);
/** Phones and small computers get a plainer sky, stars and belt. */
const lite = quality.level < 2;
const pace = new Pace(quality.ratio, 0.55);
const jobs = new Jobs();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.12, 9000);
const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 }),
);
const scenePass = new RenderPass(scene, camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.62, 0.78, 0.92);
bloom.materialHighPassFilter.fragmentShader = GL.brightShader;
const grade = new ShaderPass(
  new THREE.ShaderMaterial({ ...GL.gradeShader, uniforms: THREE.UniformsUtils.clone(GL.gradeShader.uniforms) }),
);
composer.addPass(scenePass);
composer.addPass(bloom);
composer.addPass(grade);

// ---------------------------------------------------------------- textures
const files = ['sky', 'moon'];
const tex: Record<string, THREE.Texture> = {};
let loaded = 0;
/** Move the loading bar on. There are three pictures, one round of compiling and six worlds to paint. */
const progress = () => $('enter').style.setProperty('--load', String(++loaded / 10));
const loader = new THREE.TextureLoader();
function loadPicture(name: string, ext = 'webp') {
  return new Promise<void>((done) => {
    const settle = () => {
      progress();
      done();
    };
    const t = loader.load(`${import.meta.env.BASE_URL}textures/${name}.${ext}`, settle, undefined, () => {
      console.warn('Missing picture', name);
      settle();
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 8;
    tex[name] = t;
  });
}
const pictures = Promise.all([...files.map((f) => loadPicture(f)), loadPicture('saturn-ring', 'png')]);
tex['saturn-ring'].wrapS = THREE.ClampToEdgeWrapping;

// ---------------------------------------------------------------- shared uniforms
const U = {
  uTime: { value: 0 },
  uPower: { value: 1 },
  uPix: { value: 0.001 },
  uFlare: { value: 0 },
  uScale: { value: 800 },
  uFill: { value: 0 },
  /** The colour of sunlight on everything, and how far the star's own colours have moved from normal. */
  uLight: { value: V(1, 0.93, 0.84) },
  uTint: { value: V(1, 1, 1) },
};
const DAYLIGHT = V(1, 0.93, 0.84),
  FAR_LIGHT = V(0.86, 0.93, 1.06); // from the hotter star of the second system
const skyRot = new THREE.Matrix3().setFromMatrix4(
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.42, 0.38, -0.52)),
);
const NEAR_SKY = skyRot.clone(),
  FAR_ROT = new THREE.Matrix3().setFromMatrix4(
    new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...FAR_SKY.turn)),
  );
const skyTint = V(1, 1, 1);
/** What the pilot sees near the speed of light, and how slowly their clock runs near the black hole. */
const relativity = new Relativity(),
  dilation = new Dilation(),
  aged = { value: 0 };
const skyU = {
  uRush: relativity.rush,
  uSkyTint: { value: skyTint },
  uSky: { value: tex.sky },
  uSkyRot: { value: skyRot },
  uPix: U.uPix,
  uTime: U.uTime,
};
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(8000, 32, 20),
  new THREE.ShaderMaterial({
    ...GL.skyShader,
    defines: lite ? { LITE: 1 } : {},
    uniforms: skyU,
    side: THREE.BackSide,
    depthWrite: false,
  }),
);
sky.renderOrder = -10;
scene.add(sky);

// ---------------------------------------------------------------- black hole
const holeTilt = (() => {
  const y = HOLE.axis,
    x = V(1, 0, 0).addScaledVector(y, -y.x).normalize(),
    z = V().crossVectors(x, y);
  return new THREE.Matrix3().set(x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z); // world to disc
})();
const holeU = {
  ...skyU,
  uCentre: { value: HOLE.at },
  uRs: { value: HOLE.rs },
  uTilt: { value: holeTilt },
  uSignal: { value: 0 },
};
const hole = new THREE.Mesh(
  new THREE.SphereGeometry(HOLE.rs * 14.06, 48, 32),
  new THREE.ShaderMaterial({
    ...GL.blackHoleShader,
    uniforms: holeU,
    defines: { STEPS: small ? 110 : 190, ...(lite && { LITE: 1 }) },
    side: THREE.BackSide,
    depthWrite: false,
  }),
);
hole.position.copy(HOLE.at);
hole.renderOrder = -5;
scene.add(hole);

// ---------------------------------------------------------------- wormhole gate
/** The worlds that fill the gate's cells, in the order the log counts them. */
const CELLS = WORLDS.filter((w) => w.places).map((w) => w.color);
const gate = new Gate(skyU, CELLS, {
  near: { turn: NEAR_SKY, tint: V(1, 1, 1), star: [1.25, 0.86, 0.5] },
  far: { turn: FAR_ROT, tint: V(...FAR_SKY.tint), star: [0.62, 0.8, 1.35] },
});
const tunnel = new Tunnel(CELLS);
scene.add(gate.group);
/** `?gate` in the address opens the gate without any stamps, for showing it to someone. */
const waved = new URLSearchParams(location.search).has('gate');
const fuelled = () => log.complete || waved;

// ---------------------------------------------------------------- Sun
const sun = new Star({ ...KINDS_OF_STAR.sun, radius: SUN_RADIUS }, U, !lite);
scene.add(sun.mesh, sun.corona);

// ---------------------------------------------------------------- planets
const gravity = new Gravity<Planet, Comet>(PLANETS, small ? 1100 : 2800, SATELLITES);
const ORBIT_POINTS = 260;
const orbitT = new Float32Array(ORBIT_POINTS).map((_, i) => i / (ORBIT_POINTS - 1));
function pathLine(color: THREE.Color, points = ORBIT_POINTS, t: Float32Array = orbitT): PathLine {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3));
  g.setAttribute('aT', new THREE.BufferAttribute(t, 1));
  const line = new THREE.Line(
    g,
    new THREE.ShaderMaterial({
      ...GL.orbitShader,
      uniforms: { uColor: { value: color }, uAlpha: { value: 0.5 } },
      ...additive,
    }),
  );
  line.frustumCulled = false;
  line.renderOrder = 2;
  scene.add(line);
  return line;
}

const pointsOf = (line: PathLine) => line.geometry.attributes.position.array as Float32Array;

const painter = new Painter(renderer);
/** Look something up by a key that comes from our own content, so it is always there. */
const world = (key: string): World => [...WORLDS, ...BEYOND, ...LOST].find((w) => w.key === key)!;
const landAt = (key: string) => world(key) as Land;
// Each world is painted at a modest size. The one being visited is painted again, larger.
const sharp = small ? null : painter.target(4096);
let sharpFor: string | null = null;
/** Every light on a far globe: the places to land first, and then the rest. */
const lights = (w: FarWorld) => [...(w.places ?? []), ...w.marks];
/** A world as the painter sees it. */
const paintable = (key: string): Paintable => ({
  key,
  places: BEYOND.filter((w) => w.key === key).map(lights)[0] ?? landAt(key).places,
});

function build(p: Planet, countries: Country[], into: THREE.Scene) {
  const w = world(p.key);
  p.pos = V(...p.r);
  p.paint = painter.target(small ? 1024 : 2048); // painted while the page loads
  const atmo = { value: V(...p.atmo) },
    centre = { value: p.pos };
  p.tiltQ = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(((p.lean || 0) * Math.PI) / 180, 0, (-p.tilt * Math.PI) / 180),
  );
  p.ringN = V(0, 1, 0).applyQuaternion(p.tiltQ);
  p.spots = countries.map((q) => {
    const d = direction(q.lat, q.lon);
    return new THREE.Vector4(d.x, d.y, d.z, 0);
  });
  p.u = {
    uMap: { value: p.paint.texture[0] },
    uAux: { value: p.paint.texture[1] },
    uRing: { value: tex['saturn-ring'] },
    uHasRing: { value: p.ring ? 1 : 0 },
    uRingN: { value: p.ringN },
    uTime: U.uTime,
    uPower: U.uPower,
    uFill: U.uFill,
    uLight: { value: V() }, // sunlight, shifted by how fast we fly at this world
    uAged: aged,
    uMoon: { value: Array.from({ length: MOONS }, () => new THREE.Vector4()) },
    uRadius: { value: p.radius },
    uCentre: centre,
    uAtmo: atmo,
    uAtmoAmt: { value: p.air },
    uCloud: { value: p.cloud },
    uCloudCol: { value: V(...p.cloudCol) },
    uGlowCol: { value: V(...p.glow) },
    uGlowAmt: { value: p.glowAmt },
    uDayGlow: { value: p.dayGlow },
    uSpot: { value: Array.from({ length: 6 }, (_, i) => p.spots[i] || new THREE.Vector4(0, 1, 0, 0)) },
    uCount: { value: p.spots.length },
    uHit: { value: 0 },
    uHitDir: { value: V(0, 1, 0) },
    uObjToWorld: { value: new THREE.Matrix3() },
  };
  p.group = new THREE.Group();
  p.mesh = new THREE.Mesh(
    new THREE.SphereGeometry(p.radius, 128, 80),
    new THREE.ShaderMaterial({ ...globeShader, uniforms: p.u }),
  );
  p.group.add(p.mesh);
  const outer = p.radius * (p.radius > 3 ? 1.06 : 1.11);
  const air = new THREE.Mesh(
    new THREE.SphereGeometry(outer, 72, 48),
    new THREE.ShaderMaterial({
      ...GL.airShader,
      uniforms: {
        uCentre: centre,
        uAtmo: atmo,
        uRadius: { value: p.radius },
        uOuter: { value: outer },
        uAtmoAmt: { value: p.air },
        uPower: U.uPower,
      },
      side: THREE.BackSide,
      ...additive,
    }),
  );
  p.airSize = air.material.uniforms as Planet['airSize'];
  air.renderOrder = 3;
  p.group.add(air);
  if (p.ring) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(p.radius * 1.235, p.radius * 2.27, 220, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        ...GL.ringShader,
        uniforms: {
          uCentre: centre,
          uRingN: { value: p.ringN },
          uRadius: { value: p.radius },
          uPower: U.uPower,
          uFaint: { value: 0 },
          uTime: U.uTime,
          uRing: { value: tex['saturn-ring'] },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    ring.quaternion.copy(p.tiltQ);
    ring.renderOrder = 3;
    p.group.add(ring);
  }
  p.line = pathLine(new THREE.Color(w.color).convertSRGBToLinear());
  p.spinAngle = Math.random() * 6;
  p.grow = 1;
  into.add(p.group, p.line);
}
for (const p of gravity.planets) build(p, landAt(p.key).places, scene);
const byKey = Object.fromEntries(gravity.planets.map((p) => [p.key, p]));
/** The system we are in. `far` is the one beyond the wormhole. */
const realm = { far: false, gravity };
function sharpen(key: string) {
  if (!sharp || sharpFor === key || !byKey[key]) return;
  const wear = (k: string, paint: Paint) => {
    byKey[k].u.uMap.value = paint.texture[0];
    byKey[k].u.uAux.value = paint.texture[1];
  };
  if (sharpFor) wear(sharpFor, byKey[sharpFor].paint);
  sharpFor = key;
  const wanted = () => sharpFor === key;
  jobs.add([...painter.paint(paintable(key), sharp, 512, wanted), () => wanted() && wear(key, sharp)]);
  if (still) jobs.flush();
}

const moons = new Moons(gravity, { map: tex.moon, power: U.uPower, fill: U.uFill, light: U.uLight }, scene);
const field = new Field(gravity);
scene.add(field.mesh);

// ---------------------------------------------------------------- asteroid belt
const rocks = (() => {
  const ball = new THREE.IcosahedronGeometry(1, lite ? 1 : 2);
  ball.deleteAttribute('normal');
  ball.deleteAttribute('uv');
  const base = mergeVertices(ball); // the shader makes each one a different shape
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', base.attributes.position);
  g.setIndex(base.index);
  const seeds = new Float32Array(gravity.beltCount * 4).map((_, i) =>
    i % 4 === 3 ? 0.05 + 0.34 * Math.random() ** 5 + 0.05 * Math.random() : Math.random(),
  );
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(gravity.beltPos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = gravity.beltCount;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      ...GL.rockShader,
      uniforms: { uTime: U.uTime, uPower: U.uPower, uFill: U.uFill, uLight: U.uLight },
    }),
  );
  m.frustumCulled = false;
  scene.add(m);
  return m;
})();

// ---------------------------------------------------------------- dust and sparks
let dust: THREE.LineSegments;
const dustU = {
  uCam: { value: V() },
  uVel: { value: V() },
  uBox: { value: 90 },
  uTint: { value: new THREE.Color(1, 0.8, 0.58) },
};
{
  const n = small ? 500 : 1300,
    p = new Float32Array(n * 6),
    e = new Float32Array(n * 2),
    s = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = [Math.random(), Math.random(), Math.random()],
      k = Math.random();
    p.set(a, i * 6);
    p.set(a, i * 6 + 3);
    e[i * 2 + 1] = 1;
    s[i * 2] = s[i * 2 + 1] = k;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1));
  dust = new THREE.LineSegments(g, new THREE.ShaderMaterial({ ...GL.dustShader, uniforms: dustU, ...additive }));
  dust.frustumCulled = false;
  dust.renderOrder = 5;
  scene.add(dust);
}

// Comet tails, impacts and flares share one pool of particles. Dust grains feel the
// Sun's gravity and its light pushing back; "beta" is the ratio of the two.
const sparks = (() => {
  const n = small ? 3500 : 9000;
  const s = {
    n,
    next: 0,
    alive: 0,
    geometry: new THREE.BufferGeometry(),
    mesh: null as THREE.Points | null,
    pos: new Float32Array(n * 3),
    vel: new Float32Array(n * 3),
    col: new Float32Array(n * 4),
    size: new Float32Array(n),
    life: new Float32Array(n),
    span: new Float32Array(n),
    beta: new Float32Array(n),
    peak: new Float32Array(n),
  };
  const g = s.geometry;
  g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(s.col, 4));
  g.setAttribute('aSize', new THREE.BufferAttribute(s.size, 1));
  const m = (s.mesh = new THREE.Points(
    g,
    new THREE.ShaderMaterial({ ...GL.sparkShader, uniforms: { uScale: U.uScale }, ...additive }),
  ));
  m.frustumCulled = false;
  m.renderOrder = 6;
  scene.add(m);
  return s;
})();
function spark(r: Triple, v: Triple, color: Triple, size: number, span: number, beta: number, bright: number) {
  const i = sparks.next;
  sparks.next = (i + 1) % sparks.n;
  sparks.pos.set(r, i * 3);
  sparks.vel.set(v, i * 3);
  sparks.col.set(color, i * 4);
  sparks.alive++;
  sparks.size[i] = size;
  sparks.life[i] = sparks.span[i] = span;
  sparks.beta[i] = beta;
  sparks.peak[i] = bright;
}
function moveSparks(dt: number) {
  if (!sparks.alive) return;
  const { pos: P, vel: W, col, size, life, span, beta, peak } = sparks,
    gm = 735 * realm.gravity.sun;
  sparks.alive = 0;
  for (let i = 0; i < sparks.n; i++) {
    if (life[i] <= 0) continue;
    sparks.alive++;
    life[i] -= dt;
    const j = i * 3,
      k = Math.max(0, life[i] / span[i]);
    const d2 = P[j] ** 2 + P[j + 1] ** 2 + P[j + 2] ** 2 + 6,
      s = (gm * (beta[i] - 1) * dt) / (d2 * Math.sqrt(d2));
    W[j] += P[j] * s;
    W[j + 1] += P[j + 1] * s;
    W[j + 2] += P[j + 2] * s;
    P[j] += W[j] * dt;
    P[j + 1] += W[j + 1] * dt;
    P[j + 2] += W[j + 2] * dt;
    size[i] += dt * 0.14;
    col[i * 4 + 3] = peak[i] * k * k * Math.min(1, (1 - k) * 14 + 0.15);
  }
  for (const a of ['position', 'aCol', 'aSize']) sparks.geometry.attributes[a].needsUpdate = true;
}

function glow(color: Triple, size: number, amt: number): Shaded {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      ...GL.glowShader,
      uniforms: { uColor: { value: new THREE.Color(...color) }, uSize: { value: size }, uAmt: { value: amt } },
      ...additive,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  scene.add(m);
  return m;
}

// ---------------------------------------------------------------- comets
const rnd = (k: number) => (Math.random() - 0.5) * k;
function addComet(r: Triple, v: Triple, size = 1) {
  if (gravity.comets.length >= 7) dropComet(gravity.comets.shift()!);
  const c: Comet = {
    r: [...r],
    v: [...v],
    a: gravity.pull(r, null),
    emit: 0,
    size,
    head: glow([0.72, 0.9, 1], 3.4, 1.5),
    line: pathLine(new THREE.Color(0.35, 0.62, 0.85)),
  };
  c.line.material.uniforms.uAlpha.value = 0.22;
  gravity.comets.push(c);
  return c;
}
function dropComet(c: Comet) {
  for (const o of [c.head, c.line]) {
    scene.remove(o);
    o.geometry.dispose();
    o.material.dispose();
  }
}
function shed(c: Comet, dt: number) {
  const d = Math.hypot(...c.r),
    heat = clamp((58 / d) ** 1.6, 0.12, 5);
  c.head.position.set(...c.r);
  c.head.material.uniforms.uAmt.value = 0.7 + heat * 0.45;
  c.head.material.uniforms.uSize.value = (1.9 + heat * 0.55) * c.size;
  gravity.orbitPoints(c, pointsOf(c.line), ORBIT_POINTS);
  c.line.geometry.attributes.position.needsUpdate = true;
  c.emit += dt * (110 + 210 * heat) * (small ? 0.4 : 1) * c.size * c.size;
  while (c.emit > 1) {
    c.emit--;
    const back = Math.random() * dt,
      at = c.r.map((q, i) => q - c.v[i] * back + rnd(0.16)) as Triple;
    if (Math.random() < 0.62)
      spark(
        at,
        c.v.map((q) => q + rnd(0.75)) as Triple,
        [1, 0.78, 0.5],
        0.42 + Math.random() * 0.3,
        3.2 + Math.random() * 2.4,
        2.2 + Math.random() * 3.2,
        0.3 + heat * 0.09,
      );
    else
      spark(
        at,
        c.v.map((q) => q + rnd(0.22)) as Triple,
        [0.32, 0.62, 1],
        0.4,
        3 + Math.random() * 1.6,
        20,
        0.3 + heat * 0.12,
      );
  }
}
const PIECES = 4;
/**
 * Too close to something heavy, the near side of a comet is pulled so much harder than the far side that it comes apart.
 * The pieces start in a short row pointing at the body, still turning as the comet did, which parts them slowly. After that
 * only gravity acts on them, and it draws them out into a string.
 */
function tear(c: Comet) {
  if (c.size < 1) return; // it is a piece already
  const body = gravity.tide(c.r);
  if (!body) return;
  const to = body === 'sun' ? V() : V(...body.r),
    out = V(...c.r)
      .sub(to)
      .normalize();
  gravity.comets.splice(gravity.comets.indexOf(c), 1);
  dropComet(c);
  for (let i = 0; i < PIECES; i++) {
    const along = i - (PIECES - 1) / 2;
    addComet(
      V(...c.r)
        .addScaledVector(out, along * 0.5)
        .toArray(),
      V(...c.v)
        .addScaledVector(out, along * 0.45)
        .toArray(),
      0.52 + Math.random() * 0.12,
    );
  }
  say(
    `The comet came too close to ${body === 'sun' ? 'the Sun' : world(body.key).name}, and its gravity pulled it apart.`,
    5000,
  );
}
function impact(c: { r: Triple }, body: Planet | 'sun') {
  const at = V(...c.r),
    p = body === 'sun' ? null : body;
  const out = p ? at.clone().sub(p.pos).normalize() : at.clone().normalize();
  const from = (p ? p.pos.clone() : V()).addScaledVector(out, (p ? p.radius : SUN_RADIUS) * 1.02),
    base: Triple = p ? p.v : [0, 0, 0];
  for (let i = 0; i < (small ? 160 : 420); i++) {
    const dir = V(rnd(2), rnd(2), rnd(2))
      .addScaledVector(out, 1.25)
      .normalize()
      .multiplyScalar(1 + Math.random() ** 2 * 9);
    spark(
      from.toArray(),
      [base[0] + dir.x, base[1] + dir.y, base[2] + dir.z],
      Math.random() < 0.5 ? [1, 0.55, 0.18] : [1, 0.82, 0.5],
      0.22 + Math.random() * 0.4,
      0.8 + Math.random() * 2.2,
      1,
      0.9,
    );
  }
  const flash = glow([1, 0.72, 0.4], p ? p.radius * 7 : 30, 5);
  flash.position.copy(from);
  animate(flash.material.uniforms.uAmt, {
    value: 0,
    duration: 1500,
    ease: 'outExpo',
    onComplete: () => {
      scene.remove(flash);
      flash.geometry.dispose();
      flash.material.dispose();
    },
  });
  if (p) {
    p.u.uHitDir.value.copy(out);
    animate(p.u.uHit, { value: [1, 0], duration: 3400, ease: 'linear' });
    say(`Impact on ${world(p.key).name}, the world of ${world(p.key).topic.toLowerCase()}.`);
  } else {
    animate(U.uFlare, { value: [1, 0], duration: 2600, ease: 'outCubic' });
    say('The comet fell into the Sun.');
  }
  if (!reduced) animate(shake, { amount: [1, 0], duration: 1300, ease: 'outQuad' });
}

// ---------------------------------------------------------------- camera
const score = new Score();
function setMode(mode: string) {
  document.body.dataset.mode = mode;
  score.scene(mode);
  score.surround(mode === 'ground' ? state.mode : mode === 'inside' ? 'inside' : null);
}
const state = {
  mode: 'loading',
  /** The key of the place we are standing at, and the landmark we are looking at there. */
  place: null as string | null,
  spot: 0,
  hover: null as number | null,
  speed: 1,
  focus: 1,
  paused: false,
  aiming: false,
  elapsed: 0,
  visited: 0,
};
const shake = { amount: 0 };
const rig = { yaw: 0, pitch: 0, dist: 1, gy: 0, gp: 0, gd: 1, vy: 0, vp: 0 };
const flight = {
  done: Promise.resolve(),
  on: false,
  k: 1,
  from: V(),
  via: V(),
  quat: new THREE.Quaternion(),
  fov: 40,
  warp: 0,
  token: null as object | null,
};
const shift = { x: 0, y: 0 };
const lens = { fade: 1, color: new THREE.Color(0) };
const surface = { on: false, drop: 0, busy: false, ending: false, ground: null as Ground | null };
/** The ground we are standing on. Only for use while there is one. */
const underfoot = () => surface.ground!;
const film = { on: false, t: 0, shot: -1, over: false }; // the guided voyage
const inner = { on: false, world: null as Inside | null, last: null as { x: number; y: number } | null }; // inside the black hole
/** What is in the hole. Only for use once it has been entered. */
const insides = () => inner.world!;
const plunge = { k: 0, to: HOLE.at, run: null as ReturnType<typeof animate> | null };
/** Fall into the black hole, or into the gate. */
function startPlunge(ms: number, to = HOLE.at) {
  plunge.to = to;
  plunge.run = animate(plunge, { k: [0, 1], duration: ms, ease: 'inCubic' });
}
/** Stop the fall as well as clearing it. A fall that is still running would pull the camera back in after we leave. */
function endPlunge() {
  plunge.run?.cancel();
  plunge.run = null;
  plunge.k = 0;
}
const ship = new Ship({ scene, gravity, hole: HOLE, sunRadius: SUN_RADIUS, glow, spark, pathLine, power: U.uPower });
const grounds = new Map<string, Ground>();
const narrow = () => innerWidth <= 760;
const placeOf = (w: Land, key: string) => w.places.find((p) => p.key === key)!;
/** The world we are on, and the place we are at. */
const here = () => {
  const w = landAt(state.mode);
  return { w, place: placeOf(w, state.place!) };
};
type Site = Spot;
/** Landmarks on the ground at a place. */
const landmarks = (place: Place): Site[] => place.spots;
/** On an open world, one landscape holds every place. This is where a place's own landmarks start in the list of them all. */
const offset = (w: Land, place: Place) =>
  w.places.slice(0, w.places.indexOf(place)).reduce((n, p) => n + p.spots.length, 0);
/** Everyone who stands on the same ground, each at a landmark counted over the whole of it. */
const residents = (w: Land): Folk[] =>
  w.places.flatMap((p) => p.folk.map((f, i) => ({ ...f, at: offset(w, p) + (f.at ?? i % p.spots.length) })));
/** Everyone on a world who has something to say. */
const locals = (w: Land) => w.places.flatMap((p) => p.folk);
function groundFor(w: Land) {
  const id = w.key,
    kept = grounds.get(id);
  if (kept?.settled && kept.level !== quality.level && !(surface.on && kept === surface.ground)) {
    kept.dispose();
    grounds.delete(id);
  } // built for another level of detail
  if (grounds.has(id)) {
    const g = grounds.get(id)!;
    grounds.delete(id);
    grounds.set(id, g);
  } // the latest one used goes last
  else {
    const old = [...grounds].find(([, g]) => g !== surface.ground && g.settled);
    if (grounds.size >= (small ? 2 : 4) && old) {
      old[1].dispose();
      grounds.delete(old[0]);
    }
    grounds.set(
      id,
      new Ground(
        w.key,
        {
          tints: w.places.map((p) => p.tint),
          countries: w.places.map((p) => p.spots.length),
          folk: residents(w),
          charts: w.places.flatMap((p) =>
            p.spots.map((s) => s.story && { title: s.name, steps: s.story.steps.map(([name]) => name) }),
          ),
        },
        tex.moon,
        quality.level,
      ),
    );
  }
  return grounds.get(id)!;
}
const rehearsal = new THREE.WebGLRenderTarget(32, 18, { type: THREE.HalfFloatType, samples: small ? 2 : 4 });
/**
 * Get a place ready to be seen: compile its shaders in the background, work out its terrain, and draw it once
 * out of sight so that everything is on the graphics card. Landing without this would stop the picture dead.
 */
async function prepare(w: Land): Promise<void> {
  const look = LOOKS[w.key];
  if (look) {
    const names = [look.visitor.model, ...look.models];
    await fetchModels(quality.level > 1 ? names.flatMap((m) => [m, `${m}-light`]) : names.map((m) => `${m}-light`));
  }
  const g = groundFor(w);
  return (g.ready ||= (async () => {
    // Browsers without background compiling do it at the first drawing instead, which is why things are drawn one by one.
    if (!still && renderer.extensions.has('KHR_parallel_shader_compile')) await within(8000, g.compile(renderer));
    const all = [...g.scene.children];
    const rehearse = (one: THREE.Object3D) => () => {
      for (const o of all) o.visible = o === one;
      g.update(0, 0, 0, rig, 0, narrow(), true);
      renderer.setRenderTarget(rehearsal);
      renderer.render(g.scene, g.camera);
      renderer.setRenderTarget(null);
      for (const o of all) o.visible = true;
    };
    const done = jobs.add([...g.bake(renderer), ...all.map(rehearse)]);
    if (still) jobs.flush();
    await done;
    g.settled = true;
  })().catch((e) => {
    g.ready = undefined; // so the next landing can try again
    throw e;
  }));
}
/** While someone reads about a world, get its landscape ready. */
async function prepareAhead(key: string) {
  if (!world(key).places) return;
  await wait(400);
  if (state.mode === key && !state.place && !surface.busy) prepareQuietly(landAt(key));
}
/** Start early. If that fails nobody has to know, because landing tries again and says so if it can't. */
function prepareQuietly(w: Land) {
  prepare(w).catch((e) => console.warn(`${w.name} is not ready yet`, e));
}
/**
 * Wait for a place, using a dark screen to work faster. The work also goes on between frames, because some browsers draw
 * only once a second to save power, and the screen would then stay dark for half a minute.
 */
async function readyToLand(w: Land) {
  jobs.rate = 4;
  const pump = still ? undefined : setInterval(() => jobs.tick(), 30),
    slow = still ? undefined : setTimeout(() => say(`Getting ${w.name} ready.`, 90000), 1500);
  try {
    await prepare(w);
  } finally {
    clearInterval(pump);
    clearTimeout(slow);
    if ($('hint').textContent?.startsWith('Getting ')) say('');
    jobs.rate = 1;
  }
}
const HOLE_BASE = Math.atan2(HOLE.at.x, HOLE.at.z); // looks at the hole with our Sun behind it

/** Where the camera wants to be for a place, given how far the visitor has turned and zoomed. */
function view(mode: string) {
  if (mode === 'ship') return ship.chase(0, narrow());
  if (mode === 'light') return light.view(rig.yaw, rig.pitch, narrow());
  const stray = lost.at(mode);
  if (stray?.key === 'hima') return insideIce(stray);
  const tall = innerWidth / innerHeight < 0.9;
  let centre = V(),
    az = rig.yaw,
    pitch = rig.pitch,
    dist = rig.dist,
    roll = 0,
    sx = 0,
    sy = 0;
  if (mode === 'overview') {
    az += 0.12;
    pitch += 0.3;
    dist *= (tall ? 285 : 150) * (drift.on ? drift.reach : 1);
    sy = drift.on ? 0.09 : tall ? 0.05 : 0.015;
  } else if (mode === 'beyond') {
    az += 0.5;
    pitch += 0.27;
    dist *= tall ? 205 : 104;
    sy = tall ? 0.05 : 0.015;
  } else if (mode === 'intro') {
    centre = HOLE.at;
    az += HOLE_BASE + 0.42;
    pitch += 0.11;
    dist *= HOLE.rs * (tall ? 30 : 18.5);
    roll = -0.16;
    sy = tall ? 0.12 : 0.12;
    sx = tall ? 0 : -0.13;
  } else if (mode === 'hole') {
    centre = HOLE.at;
    az += HOLE_BASE + 2.7;
    pitch += 0.26;
    dist *= HOLE.rs * (tall ? 33 : 21);
    roll = 0.14;
  } else if (mode === 'gate') {
    centre = gate.at;
    az += Math.atan2(-gate.at.x, -gate.at.z) + 0.34;
    pitch += 0.1;
    dist *= GATE * (tall ? 7 : 4.6);
  } else if (mode === 'sun') {
    az += 0.7;
    pitch += 0.1;
    dist *= SUN_RADIUS * 4.1;
  } else if (mode === STAR) {
    az += 0.7;
    pitch += 0.1;
    dist *= STAR_RADIUS * 4.4;
  } else if (mode === 'trail') {
    // Behind the ship being followed, and a little to one side.
    const { followed: c, heading: d } = traffic;
    if (c) trail.copy(c.pos);
    centre = trail.clone();
    az += Math.atan2(-d.x, -d.z) + 0.42;
    pitch += 0.24;
    dist *= (c?.full ?? 1) * 3.1 + 0.7;
  } else if (stray) {
    centre = stray.pos;
    az += Math.atan2(-stray.pos.x, -stray.pos.z) - 0.95;
    pitch += 0.2;
    dist *= stray.radius * 3;
  } else {
    const p = byKey[mode];
    centre = p.pos;
    az += Math.atan2(-p.pos.x, -p.pos.z) - (p.ang * Math.PI) / 180;
    const above = p.above ?? (p.ring ? 0.25 : 0);
    if (above) {
      // Always look from just above the ring plane, wherever the world is on its orbit.
      const n = p.ringN,
        across = n.x * Math.sin(az) + n.z * Math.cos(az);
      pitch += Math.asin(above / Math.hypot(across, n.y)) - Math.atan2(across, n.y);
    } else pitch += 0.08;
    dist *= p.radius * p.dist;
  }
  if (!['overview', 'beyond', 'intro', 'trail'].includes(mode)) {
    if (narrow()) {
      sy = 0.24;
      dist *= 1.75;
    } else {
      sx = -0.19;
      if (tall) dist *= 1.5;
    }
  }
  pitch = clamp(pitch, -1.45, 1.45);
  const pos = V(Math.sin(az) * Math.cos(pitch), Math.sin(pitch), Math.cos(az) * Math.cos(pitch))
    .multiplyScalar(dist)
    .add(centre);
  if (mode === 'trail')
    for (const p of gravity.planets) {
      // A ship that has just left would otherwise have the camera inside its world.
      const d = pos.distanceTo(p.pos),
        clear = p.radius * 1.12;
      if (d < clear)
        pos
          .sub(p.pos)
          .multiplyScalar(clear / d)
          .add(p.pos);
    }
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, centre, V(0, 1, 0)));
  if (roll) quat.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), roll));
  return { pos, quat, fov: 40, sx, sy, centre };
}

const trail = V(); // where the ship being followed was last
/** The way into the comet, out in space. */
const mouthOf = (s: Stray) => MOUTH.clone().applyQuaternion(s.group.quaternion);
/** Standing in the comet's cave with the way in behind, looking at its warm middle. */
function insideIce(s: Stray) {
  const way = mouthOf(s),
    az = Math.atan2(way.x, way.z) + rig.yaw,
    pitch = clamp(Math.asin(way.y) + rig.pitch, -0.75, 0.75),
    pos = V(Math.sin(az) * Math.cos(pitch), Math.sin(pitch), Math.cos(az) * Math.cos(pitch))
      .multiplyScalar(1.6 * clamp(rig.dist, 0.6, 1.05))
      .add(s.pos),
    quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, s.pos, V(0, 1, 0)));
  return { pos, quat, fov: 68, sx: narrow() ? 0 : -0.19, sy: narrow() ? 0.24 : 0, centre: s.pos };
}
function resetRig(k = 1) {
  Object.assign(rig, { yaw: 0, pitch: 0, dist: k, gy: 0, gp: 0, gd: 1, vy: 0, vp: 0 });
}

interface Trip {
  seconds?: number;
  instant?: boolean;
  /** Leave the ship, where going somewhere would otherwise set its course. */
  leave?: boolean;
}
function fly(mode: string, { seconds, instant }: Trip = {}): Promise<void> {
  const start = { pos: camera.position.clone(), quat: camera.quaternion.clone() },
    leavingHole = state.mode === 'intro',
    leavingIce = state.mode === 'hima';
  setPace(mode === 'hole' ? 'hole' : realm.far ? 'beyond' : 'space'); // the black hole asks far more of a device than the planets do
  state.mode = mode;
  resetRig();
  const end = view(mode),
    span = start.pos.distanceTo(end.pos);
  flight.from.copy(start.pos);
  flight.quat.copy(start.quat);
  flight.fov = camera.fov;
  // Lift the path over the middle so no flight goes through the Sun, or through the hole.
  const mid = start.pos.clone().lerp(end.pos, 0.5),
    away = clamp(1 - mid.length() / 60, 0, 1);
  flight.via.copy(mid).add(V(0, span * 0.1 + away * 34, 0));
  if (mid.length() < 60)
    flight.via.add(
      mid
        .clone()
        .setY(0)
        .normalize()
        .multiplyScalar(away * 30),
    );
  if (leavingHole)
    flight.via
      .copy(HOLE.at)
      .add(V(0, HOLE.rs * 7, 0))
      .lerp(end.pos, 0.22);
  if (mode === 'hole')
    flight.via
      .copy(end.pos)
      .lerp(start.pos, 0.35)
      .add(V(0, 90, 0));
  if (leavingIce && !flight.on) flight.via.copy(lost.at('hima')!.pos).addScaledVector(mouthOf(lost.at('hima')!), 30);
  flight.warp = clamp(span / 700, 0.05, 1);
  if (instant || reduced) {
    flight.on = false;
    flight.k = 1;
    document.body.classList.remove('flying');
    if (reduced && !instant) animate(lens, { fade: [1, 0], duration: 500, ease: 'outQuad' });
    return Promise.resolve();
  }
  flight.on = true;
  flight.k = 0;
  document.body.classList.add('flying');
  const token = (flight.token = {});
  return (flight.done = new Promise<void>((done) => {
    animate(flight, {
      k: [0, 1],
      duration: 1000 * (seconds || clamp(2.4 + span / 230, 2.6, 6.2)),
      ease: 'inOutQuart',
      onComplete: () => {
        if (flight.token === token) {
          flight.on = false;
          document.body.classList.remove('flying');
          done();
        }
      },
    });
  }));
}

const camPrev = V(),
  velocity = V();
function moveCamera(dt: number) {
  if (surface.on || inner.on || tunnel.on) return;
  rig.gy += rig.vy * dt;
  rig.gp += rig.vp * dt;
  const drag = Math.exp(-dt * 3.2);
  rig.vy *= drag;
  rig.vp *= drag;
  if (wide() && !reduced && !state.aiming && !drift.on) rig.gy += dt * 0.012;
  if (state.mode === 'intro' && !reduced) rig.gy = Math.sin(state.elapsed * 0.07) * 0.3;
  if (state.mode === 'hole' && !reduced) rig.gy += dt * 0.01;
  const ease = 1 - Math.exp(-dt * 7);
  rig.yaw += (rig.gy - rig.yaw) * ease;
  rig.pitch += (rig.gp - rig.pitch) * ease;
  rig.dist += (rig.gd - rig.dist) * ease;
  const to = state.mode === 'ship' ? ship.chase(dt, narrow()) : view(state.mode),
    spy = state.mode === 'ship' ? ship.glance * smooth(dilation.rate, 1.1, 1.5) : 0;
  if (spy > 0.002) {
    // Looking back from beside the black hole, a telescope brings the planets near enough to watch them race.
    to.pos.y += spy * 0.5;
    to.quat.slerp(new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(to.pos, ORIGIN, UP)), spy);
    to.fov = lerp(to.fov, 12, spy);
  }
  const k = flight.on ? flight.k : 1;
  if (state.mode === 'hima' && k < 1) {
    const s = lost.at('hima')!;
    flight.via.copy(s.pos).addScaledVector(mouthOf(s), 26); // in through the opening, wherever it has drifted to
  }
  if (k < 1) {
    const a = (1 - k) * (1 - k),
      b = 2 * k * (1 - k),
      c = k * k;
    camera.position
      .set(0, 0, 0)
      .addScaledVector(flight.from, a)
      .addScaledVector(flight.via, b)
      .addScaledVector(to.pos, c);
    camera.quaternion.copy(flight.quat).slerp(to.quat, smooth(k, 0.02, 0.86));
  } else {
    camera.position.copy(to.pos);
    camera.quaternion.copy(to.quat);
  }
  if (plunge.k > 0) camera.position.lerp(plunge.to, plunge.k * plunge.k * 0.955);
  if (dive.k > 0 && dive.at && byKey[state.mode]) {
    // falling toward the chosen place
    const p = byKey[state.mode],
      n = V(dive.at.x, dive.at.y, dive.at.z).applyQuaternion(p.mesh.quaternion),
      over = n
        .clone()
        .multiplyScalar(p.radius * 1.12)
        .add(p.pos),
      q = dive.k * dive.k;
    camera.position.lerp(over, q);
    const face = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().lookAt(camera.position, n.multiplyScalar(p.radius).add(p.pos), V(0, 1, 0)),
    );
    camera.quaternion.slerp(face, smooth(dive.k, 0, 0.7));
  }
  const pace = Math.sin(Math.PI * k) ** 2 * flight.warp;
  camera.fov = lerp(flight.fov, to.fov, k) + pace * 26 + plunge.k * 34;
  grade.uniforms.uWarp.value = Math.max(pace * 0.85, plunge.k * 0.9);
  const shaking = shake.amount + (state.mode === 'ship' && !reduced ? ship.strain * ship.strain * 0.55 : 0);
  if (shaking > 0.004) {
    camera.rotateX(rnd(0.012) * shaking);
    camera.rotateY(rnd(0.012) * shaking);
  }
  const q = flight.on || still ? (still ? 1 : 1 - Math.exp(-dt * 2.4)) : 1 - Math.exp(-dt * 5);
  shift.x += (to.sx - shift.x) * q;
  shift.y += (to.sy - shift.y) * q;
  camera.setViewOffset(innerWidth, innerHeight, shift.x * innerWidth, shift.y * innerHeight, innerWidth, innerHeight);
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  // A cut to a new place is not movement, so it must not streak the dust.
  if (camPrev.distanceTo(camera.position) > 120) velocity.set(0, 0, 0);
  else if (dt > 0)
    velocity.lerp(
      camera.position
        .clone()
        .sub(camPrev)
        .multiplyScalar(0.1 / Math.max(dt, 0.008)),
      0.3,
    );
  camPrev.copy(camera.position);
  dustU.uCam.value.copy(camera.position);
  dustU.uVel.value.copy(velocity).clampLength(0.05, 4.5);
  // Expose for the subject: stop down near the Sun and the black hole.
  const nearSun = 1 - smooth(camera.position.length(), 14, 60);
  grade.uniforms.uExposure.value = lerp(1.05, 0.4, nearSun);
}

// ---------------------------------------------------------------- travel
let panelTimer: Timer;
/** Go to the whole system ('overview'), or to a world. */
async function go(key: string, opts: Trip = {}): Promise<void> {
  if (film.on) return endVoyage(key);
  if (light.on) return leaveLight();
  if (drift.on) {
    leaveDrift();
    if (key === 'overview') return;
  }
  if (key === 'beyond' || BEYOND.some((w) => w.key === key)) {
    if (!realm.far) return crossOver(key);
  } else if (realm.far) {
    if (!(await crossBack())) return;
    if (key === 'gate') return arrive('gate', 0);
  }
  if (state.mode === 'ship' && key !== 'overview' && !opts.leave) return setCourse(key);
  if (inner.on) {
    if (surface.busy) return;
    await leaveInside();
    if (key === 'hole') return arrive('hole', 0);
  }
  if (surface.busy || (state.mode === key && !flight.on && !state.place)) return;
  cancelAim();
  closePanel();
  say('');
  if (state.place) {
    const from = state.mode,
      aboard = ship.docked === from && key === from;
    await leaveGround(opts.instant, aboard);
    if (aboard) return say('Back at the controls.', 3000);
    if (key === from) return arrive(key, 0);
  }
  if (state.mode === 'ship') leaveShip();
  if (state.mode === 'trail') endTrail();
  ship.docked = null;
  markNav(key);
  sharpen(key);
  setMode(key);
  const arrived = fly(key, opts);
  const seconds = flight.on ? clamp(2.4 + flight.from.distanceTo(view(key).pos) / 230, 2.6, 6.2) : 0;
  if (key !== 'overview' && key !== 'beyond') arrive(key, seconds * 620);
  await arrived;
  if (key === 'overview' && state.mode === key) {
    $('lab').hidden = false;
    if (state.visited++ === 0)
      say(
        small
          ? 'Drag to look around. Tap a world to visit.'
          : 'Drag to look around, scroll to move closer, click a world to visit.',
      );
  }
}
function arrive(key: string, wait: number) {
  clearTimeout(panelTimer);
  panelTimer = setTimeout(() => {
    if (state.mode !== key || state.place) return;
    openPanel(key);
    const stray = lost.at(key);
    if (stray) discover(stray);
    if (still || stray) return;
    if (key === 'gate') flight.done.then(() => state.mode === 'gate' && fuelled() && void prepareBeyond());
    else flight.done.then(() => prepareAhead(key));
  }, wait);
}

const EXPOSURE: Record<string, number> = { srishti: 0.88, korero: 1.2, yachay: 1.15, taith: 1.1, eiga: 1.1 };
/** Show the ground of a place in place of open space. */
function standOn(w: Land, place: Place, spot = 0) {
  state.place = place.key;
  state.spot = spot;
  state.hover = null;
  const g = (surface.ground = groundFor(w));
  if (!g.baked) g.bake(renderer).forEach((slice) => slice());
  setPace(`ground ${w.key}`);
  surface.on = true;
  scenePass.scene = g.scene;
  scenePass.camera = g.camera;
  g.camera.aspect = innerWidth / innerHeight;
  Object.assign(rig, { yaw: 0, pitch: 0, gy: 0, gp: 0, vy: 0, vp: 0 });
  endDive();
  grade.uniforms.uExposure.value = g.look?.exposure ?? EXPOSURE[w.key] ?? 0.95;
  grade.uniforms.uWarp.value = 0;
  film35(g.look?.film);
}
/** How the picture is finished: dark corners, grain and contrast. */
function film35({ corner, grain, punch } = { corner: 0.62, grain: 1, punch: 0 }) {
  const { uCorner, uGrain, uPunch } = grade.uniforms;
  uCorner.value = corner;
  uGrain.value = grain;
  uPunch.value = punch;
}
function standOff() {
  film35();
  setPace('space');
  leaveFoot();
  surface.on = false;
  surface.busy = surface.ending = false;
  surface.drop = 0;
  state.place = null;
  if (surface.ground) surface.ground.focus = null;
  scenePass.scene = realm.far ? farScene : scene;
  scenePass.camera = camera;
}
/** Put the camera where it belongs, with no flight in between. */
function cutTo(mode: string) {
  flight.on = false;
  flight.k = 1;
  flight.token = null;
  document.body.classList.remove('flying');
  state.mode = mode;
  endDive();
  resetRig();
  const v = view(mode);
  camera.position.copy(v.pos);
  camera.quaternion.copy(v.quat);
  camPrev.copy(v.pos);
}

interface Landing {
  instant?: boolean;
  spot?: number;
}
/** Drop from orbit to a place on the world we are at. If that fails, go back to where we were, with everything working. */
async function land(worldKey: string, placeKey: string, how: Landing = {}) {
  try {
    await descend(worldKey, placeKey, how);
  } catch (e) {
    console.error(e);
    callOff(worldKey);
  }
}
/** Bring the light back after a landing that failed. Otherwise the screen stays dark and no other world opens either. */
function callOff(worldKey: string) {
  const w = landAt(worldKey);
  surface.busy = false;
  document.body.classList.remove('flying');
  if (document.body.dataset.mode === 'ground' && state.place && state.mode !== worldKey) {
    openPanel(state.mode, state.place); // still standing on the world we were leaving
  } else {
    standOff();
    setMode(worldKey);
    cutTo(worldKey);
    openPanel(worldKey);
  }
  if (reduced) lens.fade = 0;
  else dim(0, 900);
  say(`${w.name} could not be loaded. Check your connection, then try again.`, 12000);
}
async function descend(worldKey: string, placeKey: string, { instant, spot }: Landing) {
  if (surface.busy) return;
  const w = landAt(worldKey),
    place = placeOf(w, placeKey),
    at = spot || 0;
  if (state.place && state.mode === worldKey) return travel(place, spot || 0);
  if (state.place) {
    surface.busy = true;
    closePanel();
    prepareQuietly(w);
    await dim(1, 700, w.color);
    await readyToLand(w);
    surface.busy = false;
  } else {
    if (state.mode !== worldKey) await go(worldKey, { instant });
    if (state.mode !== worldKey) return;
    surface.busy = true;
    closePanel();
    if (!instant && !reduced) {
      prepareQuietly(w);
      document.body.classList.add('flying');
      dive.at = byKey[worldKey].spots[w.places.indexOf(place)];
      score.muffle(2.1);
      dive.run = animate(dive, { k: [0, 1], duration: 1900, ease: 'inCubic' });
      await new Promise((ok) => setTimeout(ok, 900));
      await dim(1, 900, w.color);
    }
    await readyToLand(w);
    surface.busy = false;
  }
  markNav(worldKey);
  standOn(w, place, at);
  if (log.earn(worldKey, place.name)) setTimeout(() => showStamp(w), instant || reduced ? 0 : 2600);
  setMode('ground');
  document.body.classList.remove('flying');
  if (underfoot().walker) arriveOnFoot(w, place, at);
  const g = underfoot(),
    first = g.views[0];
  g.focus = null;
  g.eye.copy(first.eye);
  g.aim.copy(first.aim);
  if (instant || reduced) {
    surface.drop = 0;
    lens.fade = 0;
    g.eye.copy(g.views[at].eye);
    g.aim.copy(g.views[at].aim);
    openPanel(worldKey, placeKey);
    return;
  }
  dim(0, 2200);
  animate(surface, { drop: [1, 0], duration: 3400, ease: 'outQuart' });
  setTimeout(() => {
    if (state.place === placeKey) openPanel(worldKey, placeKey);
  }, 1300);
}
const dive = { k: 0, at: null as THREE.Vector4 | null, run: null as ReturnType<typeof animate> | null };
/** Stop the fall as well as clearing it. A fall that is still running would pull the camera back down after we leave. */
function endDive() {
  dive.run?.cancel();
  dive.run = null;
  dive.k = 0;
}
function dim(to: number, ms: number, color?: string): Promise<void> {
  if (color) lens.color.set(color).multiplyScalar(0.62);
  return new Promise((done) => {
    animate(lens, { fade: to, duration: ms, ease: to ? 'inQuad' : 'outCubic', onComplete: () => done() });
  });
}
async function leaveGround(instant?: boolean, toShip?: boolean) {
  surface.busy = true;
  if (!instant && !reduced) {
    animate(surface, { drop: 1, duration: 1000, ease: 'inQuad' });
    await dim(1, 1000, world(state.mode).color);
  }
  const p = byKey[state.mode];
  standOff();
  if (toShip) {
    ship.launch(p);
    takeHelm();
    state.mode = 'ship';
  }
  setMode(state.mode);
  cutTo(state.mode);
  if (instant || reduced) lens.fade = 0;
  else {
    rig.dist = 0.62;
    rig.gd = 1;
    dim(0, 1100);
  }
  return p;
}
/** Glide to a landmark. 0 is the view over the whole place. */
function visitSpot(i: number) {
  const { place } = here(),
    all = landmarks(place);
  return travel(place, (i + all.length + 1) % (all.length + 1));
}

// ---------------------------------------------------------------- on foot
/** The visitor walking about, while there is one. */
const walker = () => (surface.on && !film.on ? underfoot().walker : undefined);
const foot = {
  /** Shows the words again, in place of the open view. */
  reading: true,
  /** How far the picture is moved over to make room for the words. */
  side: -0.17,
  /** The landmark beside the visitor, counted over the whole world, or -1. */
  beside: -1,
  heard: -1,
  // POWERS OFF: taught: false,
  /** The last note the ground played, and when. */
  note: undefined as number | undefined,
  rang: 0,
  map: null as Trailmap | null,
};
// POWERS OFF. The visitor's powers are switched off, not gone. The README says how to bring them back.
// const spells = new SpellSound(score),
//   bar = new PowerBar(
//     $('powers'),
//     () => (walker() && !surface.busy ? underfoot().powers : undefined),
//     () => {
//       walker()!.roaming = true; // the words make way, as they do for a step
//     },
//   );
function arriveOnFoot(w: Land, place: Place, spot: number) {
  const g = underfoot();
  $('foot').hidden = false;
  foot.map ??= new Trailmap($('map'), () => (foot.reading ? tuck() : unfold()));
  foot.map.show(w, g.realm);
  g.walker.onRound = () => say(`You have been right round ${w.name}.`, 5000);
  g.walker.riding = !!g.realm.ride;
  // POWERS OFF: g.powers.onCue = (cue, much) => spells.play(cue, much);
  // POWERS OFF: bar.show(true);
  showMount();
  standBeside(w, place, spot);
  if (!still && !reduced) setTimeout(() => surface.on && say(g.realm.words[small ? 'touch' : 'keys'], 9000), 4200);
  // POWERS OFF: if (!still) teach();
}
// POWERS OFF
// /** Say once that there are powers. */
// function teach() {
//   if (foot.taught) return;
//   foot.taught = true;
//   const words = small
//     ? 'You have powers here. Tap Slash, or hold Pull and let go to throw.'
//     : 'You have powers here. F or a right click slashes. Hold G to pull things in, and let go to throw them.';
//   setTimeout(() => walker() && say(words, 9000), 14000);
// }
/** Put the visitor in front of a landmark, or at the entrance of a country when the spot is 0. */
function standBeside(w: Land, place: Place, spot: number) {
  const g = underfoot(),
    { spots, trails, gates } = g.realm.plot,
    c = w.places.indexOf(place);
  if (spot) {
    const i = offset(w, place) + spot - 1,
      at = g.realm.stop(i);
    g.walker.put(at.x, at.z, spots[i]);
  } else {
    const p = gates[c],
      t = trails[c];
    g.walker.put(p.x, p.y, { x: t[Math.min(t.length - 1, 42)].x, z: t[Math.min(t.length - 1, 42)].y });
  }
  state.place = place.key;
  state.spot = spot;
  foot.beside = spot ? offset(w, place) + spot - 1 : -1;
  foot.reading = true;
  document.body.classList.remove('roaming');
  $('words').textContent = 'Explore';
}
/** Go straight to a place without walking there. */
async function travel(place: Place, spot: number) {
  if (surface.busy) return;
  const { w } = here(),
    moved = place.key !== state.place || foot.reading === false;
  hush();
  $('find').hidden = true;
  const quick = still || reduced;
  if (!quick) {
    surface.busy = true;
    await dim(1, 260, place.tint);
    surface.busy = false;
    if (!surface.on) return;
  }
  standBeside(w, place, spot);
  if (moved || $('panel').hidden) openPanel(w.key, place.key, true);
  showSpot();
  if (quick) lens.fade = 0;
  else dim(0, 520);
}
/** Put the words away, so that the whole screen is the world. */
function tuck() {
  if (!foot.reading) return;
  foot.reading = false;
  document.body.classList.add('roaming');
  $('words').textContent = 'About this place';
  $('panel').hidden = true;
}
function unfold() {
  const { w, place } = here();
  const me = walker();
  if (me) {
    me.halt();
    me.roaming = false; // until the next step
  }
  foot.reading = true;
  document.body.classList.remove('roaming');
  $('words').textContent = 'Explore';
  openPanel(w.key, place.key, true);
}
/** Get on or off whatever carries the visitor here. */
function swap() {
  const me = walker();
  if (!me || !underfoot().realm.ride?.leave) return;
  if (!me.mount(!me.riding)) return say(underfoot().realm.words.no ?? 'There is nowhere to land here.', 3000);
  showMount();
  if (foot.reading) tuck();
}
function showMount() {
  const { ride, words } = underfoot().realm,
    b = $('mount');
  b.hidden = !ride?.leave;
  b.textContent = (underfoot().walker.riding ? words.off : words.on) ?? '';
}
function leaveFoot() {
  document.body.classList.remove('roaming');
  $('foot').hidden = true;
  $('find').hidden = true;
  // POWERS OFF: bar.show(false);
  surface.ground?.walker?.halt();
  // POWERS OFF: surface.ground?.powers.halt();
  foot.beside = foot.heard = -1;
}
/** What the visitor has come across. */
function lookAround(w: Land, at: THREE.Vector3) {
  const { plot, crowd, words, ride } = underfoot().realm,
    reach = ride && walker()!.riding ? ride.reach : 18;
  // Ground that plays, on a world of music.
  const { realm: land } = underfoot(),
    note = land.note?.(at.x, at.z);
  if (note !== undefined && note !== foot.note && state.elapsed > foot.rang + 0.11) {
    foot.rang = state.elapsed;
    if (foot.note !== undefined) score.pluck(SCALE[clamp(note, 0, SCALE.length - 1)], 0, 0.4);
    foot.note = note;
  }
  let best = -1,
    d = foot.beside >= 0 ? reach * 1.3 : reach;
  plot.spots.forEach((s, i) => {
    const e = Math.hypot(s.x - at.x, s.z - at.z);
    if (e < d) {
      d = e;
      best = i;
    }
  });
  // Which country this is, from the nearest heart.
  const away = plot.hearts.map((h) => Math.hypot(h.x - at.x, h.y - at.z)),
    c =
      best >= 0
        ? w.places.findIndex((p, i) => best < offset(w, p) + p.spots.length && i >= 0)
        : away.indexOf(Math.min(...away)),
    place = w.places[c];
  if (place.key !== state.place && (best >= 0 || Math.hypot(at.x, at.z) > 50)) {
    state.place = place.key;
    state.spot = 0;
    say(`${place.name}, ${place.kind.toLowerCase()}.`, 4500);
  }
  if (best !== foot.beside) {
    foot.beside = best;
    const card = $('find');
    card.hidden = best < 0;
    if (best >= 0) {
      const spot = place.spots[best - offset(w, place)],
        fresh = foot.map!.find(best);
      state.spot = best - offset(w, place) + 1;
      card.style.setProperty('--tone', place.tint);
      card.replaceChildren(
        el('b', '', spot.name),
        el('p', '', spot.story?.tale ?? spot.text ?? `One of the tools I use for ${place.name.toLowerCase()}.`),
        ...(spot.story ? [button('enter', spot.story.heading ?? BUILT, unfold)] : []),
        el('span', '', `${place.name}. ${foot.map!.found} of ${plot.spots.length} ${words.found} found.`),
      );
      if (fresh && !reduced) score.pluck(62 + ((best * 7) % 17), 0, 0.5);
    }
  }
  if (talk.who < 0) {
    const i = crowd.people.findIndex(
      (p, k) => k !== foot.heard && Math.hypot(p.head.x - at.x, p.head.z - at.z) < (reach > 18 ? 26 : 8),
    );
    if (i >= 0) {
      foot.heard = i;
      speak(i, true);
    }
  }
}
function onFoot(dt: number) {
  const me = walker()!;
  if (me.roaming && foot.reading) tuck();
  const want = foot.reading && !$('panel').hidden ? -0.17 : 0;
  foot.side = still || reduced ? want : foot.side + (want - foot.side) * Math.min(1, dt * 3.5);
  me.update(still ? 0 : dt, { drop: surface.drop, tall: narrow(), side: foot.side, calm: reduced });
  // POWERS OFF: underfoot().powers.update(still ? 0 : dt, reduced);
  // POWERS OFF: bar.update();
  underfoot().scatter(still ? 0 : dt); // the powers did this while they were on
  underfoot().live(state.elapsed + 20, dt);
  foot.map?.move(me.at, me.turn);
  if (me.roaming) lookAround(here().w, me.at);
}
$('foot').addEventListener('click', (e) => {
  const { id } = e.target as Element;
  if (id === 'words') (foot.reading ? tuck : unfold)();
  if (id === 'mount') swap();
});

// ---------------------------------------------------------------- words on screen
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
function list(cls: string, items: HTMLElement[]) {
  const ul = el('ul', cls);
  for (const i of items) ul.append(i);
  return ul;
}

function button(cls: string, text: string, act: () => void) {
  const b = el('button', cls, text);
  b.addEventListener('click', act);
  return b;
}
/** A piece of work told in full: the tale, what was really built, and the way through it in steps. */
function tell(story: Story) {
  const box = el('div', 'telling'),
    steps = el('ol');
  for (const [name, what] of story.steps) {
    const li = el('li');
    li.append(el('b', '', name), el('span', '', what));
    steps.append(li);
  }
  box.append(el('p', 'tale', story.tale), el('h3', '', 'How I built it'), el('p', '', story.work), steps);
  return box;
}
/** The words for a world, or for one place on it. */
function openPanel(key: string, placeKey?: string, quiet?: boolean) {
  const w = world(key),
    place = placeKey ? placeOf(w as Land, placeKey) : null,
    s: Partial<World> & { lead: string } = place || w,
    panel = $('panel'),
    box = el('div');
  panel.style.setProperty('--tone', place ? place.tint : w.color);
  if (place) {
    const up = button('where up', `${w.name}: ${w.topic}`, () => go(key));
    up.title = 'Back to orbit';
    box.append(up);
  } else box.append(el('p', 'where', w.topic));
  const h = el('h2'),
    title = place ? place.title || place.name : w.name;
  h.setAttribute('aria-label', title);
  if (!place) h.className = 'world';
  title.split(' ').forEach((t, i) => {
    if (i) h.append(' ');
    const x = el('span', 'w', t);
    x.ariaHidden = 'true';
    h.append(x);
  });
  box.append(h);
  if (!place) box.append(el('p', 'word', w.word));
  else if (place.title) box.append(el('p', 'word', place.name));
  box.append(el('p', 'lead', s.lead));
  if (s.stats)
    box.append(
      list(
        s.hero ? 'stats hero' : 'stats',
        s.stats.map(([n, t]) => {
          const li = el('li');
          li.append(el('span', 'big', n), el('span', '', t));
          return li;
        }),
      ),
    );
  if (!place && w.places)
    box.append(
      list(
        'places',
        w.places.map((p, i) => {
          const li = el('li'),
            b = button('', '', () => land(key, p.key));
          b.style.setProperty('--tone', p.tint);
          b.append(el('b', '', p.name), el('span', '', p.kind));
          b.addEventListener('pointerenter', () => {
            state.hover = i;
          });
          b.addEventListener('focus', () => {
            state.hover = i;
          });
          b.addEventListener('pointerleave', () => {
            state.hover = null;
          });
          b.addEventListener('blur', () => {
            state.hover = null;
          });
          li.append(b);
          return li;
        }),
      ),
    );
  if (!place && w.story) box.append(tell(w.story));
  const facts = s.facts?.filter(([, answer]) => answer);
  if (facts?.length)
    box.append(
      list(
        'facts',
        facts.map(([label, answer]) => {
          const li = el('li');
          li.append(el('span', '', label), el('b', '', answer));
          return li;
        }),
      ),
    );
  if (s.custom) {
    const c = el('div', 'custom'),
      t = el('p');
    t.append(el('b', '', s.custom.word), el('span', '', s.custom.means));
    c.append(t, el('p', '', s.custom.text));
    box.append(c);
  }
  if (place)
    box.append(
      list(
        'spots',
        landmarks(place).map((p, i) => {
          const li = el('li'),
            b = button('', p.name, () => visitSpot(i + 1));
          li.append(b);
          if (p.story) li.append(storyOf(w as Land, place, i));
          else if (p.text) li.append(el('p', '', p.text));
          return li;
        }),
      ),
    );
  if (key === 'hole') {
    const d = el('div', 'secret'),
      left = log.worlds.length - log.size;
    if (log.complete)
      d.append(
        el('p', '', 'Every stamp is in your log, so you can stop inside the black hole.'),
        button('enter', 'Stop inside', () => enterHole()),
      );
    else
      d.append(
        el(
          'p',
          '',
          `Something is hidden inside. It opens when you have landed on ${left === log.worlds.length ? `all ${left} worlds` : left === 1 ? 'one more world' : `${left} more worlds`}.`,
        ),
        button('plain', 'Open the discovery log', () => log.open()),
      );
    box.append(d);
  }
  if (key === 'gate') {
    const d = el('div', 'secret'),
      left = log.worlds.length - log.size,
      next = log.worlds.find((_, i) => !log.cells[i]);
    d.append(log.gauge(), el('p', '', fuelled() ? GATE_WORDS.full : GATE_WORDS.empty(left, log.worlds.length)));
    if (fuelled()) d.append(button('enter', 'Go through the wormhole', () => go('beyond')));
    else
      d.append(
        button('enter', `Fly to ${next!.name}`, () => go(next!.key)),
        button('plain', 'Open the discovery log', () => log.open()),
      );
    box.append(d);
  }
  if (s.points)
    box.append(
      list(
        'points',
        s.points.map((t) => el('li', '', t)),
      ),
    );
  const talkers = place?.folk.filter((f) => f.says);
  if (talkers?.length) {
    const p = el('p', 'folk', 'Talk to ');
    talkers.forEach((f, i, all) => {
      p.append(
        i ? (i === all.length - 1 ? ' or ' : ', ') : '',
        button('plain', f.name, () => meet(locals(w as Land).indexOf(f))),
      );
    });
    box.append(p);
  }
  if (s.links) {
    const d = el('div', 'links');
    for (const [t, href] of s.links) {
      const a = el('a', '', t);
      a.href = href;
      if (!href.startsWith('mailto')) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      d.append(a);
    }
    box.append(d);
  }
  const turn = el('div', 'turn'),
    ring: World[] = realm.far ? BEYOND : WORLDS,
    next = ring[(ring.indexOf(w) + 1) % ring.length];
  turn.append(
    place
      ? button('plain', ship.docked === key ? 'Back to your ship' : 'Back to orbit', () => go(key))
      : button('plain', 'Whole system', () => go(realm.far ? 'beyond' : 'overview')),
  );
  const places = w.places ?? [],
    sibling = place && places.length > 1 ? places[(places.indexOf(place) + 1) % places.length] : null;
  turn.append(
    sibling
      ? button('plain', `Next: ${sibling.name}`, () => land(key, sibling.key))
      : lost.at(key)
        ? button('plain', 'Fly the ship from here', () => startShip())
        : button('plain', `Next: ${next.name}, ${next.topic.toLowerCase()}`, () => go(next.key)),
  );
  box.append(turn);
  panel.replaceChildren(box);
  panel.hidden = false;
  panel.scrollTop = 0;
  panel.style.opacity = '1';
  if (place && !(quiet && chips.length))
    showChips(
      (w as Land).places.flatMap((p) => p.spots),
      underfoot(),
    );
  if (place) showSpot();
  else if (w.places) showPins(w as Land);
  if (key === 'hole') sendSignal();
  if (still || reduced || quiet) return;
  panel.focus({ preventScroll: true });
  animate(h.querySelectorAll('.w'), {
    opacity: [0, 1],
    translateY: [34, 0],
    rotate: [3, 0],
    filter: ['blur(10px)', 'blur(0px)'],
    duration: 1100,
    delay: stagger(65),
    ease: 'outExpo',
  });
  animate(
    [...box.children].filter((n) => n !== h),
    { opacity: [0, 1], translateY: [22, 0], duration: 900, delay: stagger(85, { start: 180 }), ease: 'outQuart' },
  );
  box.querySelectorAll<HTMLElement>('.big').forEach((n) => countUp(n));
}
/** What the real part of a story is called, unless it says otherwise. */
const BUILT = 'How I built it';
/** The story of a landmark, with a way on to the next one. */
function storyOf(w: Land, place: Place, i: number) {
  const { tale, work, heading = BUILT, steps, links = [] } = place.spots[i].story!,
    box = el('div', 'story'),
    inner = el('div'),
    path = el('ol'),
    ends = el('div', 'links'),
    // Every story after this one on the world, in order.
    [next] = w.places
      .slice(w.places.indexOf(place))
      .flatMap((p) => p.spots.map((s, k) => ({ p, s, k })))
      .filter(({ p, s, k }) => s.story && (p !== place || k > i));
  for (const [name, what] of steps) {
    const li = el('li');
    li.append(el('b', '', name), el('span', '', what));
    path.append(li);
  }
  for (const [text, href] of links) {
    const a = el('a', '', text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    ends.append(a);
  }
  inner.append(el('p', 'tale', tale), el('h3', '', heading), el('p', '', work), path, ends);
  if (next) inner.append(button('enter', `Next: ${next.s.name}`, () => travel(next.p, next.k + 1)));
  box.append(inner);
  return box;
}
function showSpot() {
  [...$('panel').querySelectorAll('.spots > li')].forEach((li, i) => {
    const on = state.spot === i + 1;
    li.classList.toggle('on', on);
    li.firstElementChild!.setAttribute('aria-expanded', String(on));
    if (!on || still) return;
    // A story is long, so its first line goes to the top, once this one has opened and the last one has closed.
    if (li.querySelector('.story'))
      Promise.allSettled(li.parentElement!.getAnimations({ subtree: true }).map((a) => a.finished)).then(
        () => state.spot === i + 1 && li.scrollIntoView({ block: 'start', behavior: 'smooth' }),
      );
    else li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  const w = state.place ? here().w : null,
    first = w ? offset(w, here().place) : 0;
  chips.forEach((c, i) => {
    if (c.top && c.local === undefined) c.node.classList.toggle('on', state.spot > 0 && state.spot + first === i + 1);
  });
}
function countUp(n: HTMLElement) {
  const full = n.textContent ?? '',
    m = full.match(/[\d.]+/);
  if (!m) return;
  const dec = (m[0].split('.')[1] || '').length,
    c = { v: 0 };
  animate(c, {
    v: +m[0],
    duration: 1900,
    delay: 350,
    ease: 'outExpo',
    onUpdate: () => {
      n.textContent = full.replace(m[0], c.v.toFixed(dec));
    },
    onComplete: () => {
      n.textContent = full;
    },
  });
}
function closePanel() {
  clearTimeout(panelTimer);
  const p = $('panel');
  clearChips();
  if (p.hidden) return;
  if (still || reduced) {
    p.hidden = true;
    return;
  }
  const box = p.firstChild;
  animate(p, {
    opacity: 0,
    duration: 320,
    ease: 'outQuad',
    onComplete: () => {
      if (p.firstChild === box) {
        p.hidden = true;
      }
    },
  });
}
function sendSignal() {
  if (!reduced)
    animate(holeU.uSignal, {
      value: [0.02, 1],
      duration: 3800,
      ease: 'inQuad',
      onComplete: () => {
        holeU.uSignal.value = 0;
      },
    });
}

let sayTimer: Timer;
function say(text: string, hold = 7000) {
  $('hint').textContent = text;
  clearTimeout(sayTimer);
  if (text)
    sayTimer = setTimeout(() => {
      $('hint').textContent = '';
    }, hold);
}

// Labels follow the planets; nearer ones win when two would overlap.
/** The gate, as a way home from the second system. */
const BACK = { key: 'back', name: 'The way back', topic: 'Through the wormhole', color: '#ffd9a0' };
const tags = [...WORLDS, ...BEYOND, BACK].map((s) => {
  const b = el('button', 'tag');
  b.append(el('b', '', s.name), el('span', '', s.topic));
  b.tabIndex = -1; // the list at the bottom is the keyboard route
  b.addEventListener('click', () => go(s.key === 'back' ? 'overview' : s.key));
  $('labels').append(b);
  return {
    key: s.key,
    far: !WORLDS.some((w) => w === s),
    node: b,
    w: 0,
    h: 0,
    shown: false,
    d: 0,
    sx: NaN,
    sy: 0,
    sz: 0,
    px: 0,
  };
});
const at2d = V(),
  ORIGIN = V();
/** Is it in this system? */
const present = (t: { far: boolean }) => t.far === realm.far;
function project(v: THREE.Vector3, cam = camera) {
  at2d.copy(v).project(cam);
  return { x: (at2d.x * 0.5 + 0.5) * innerWidth, y: (-at2d.y * 0.5 + 0.5) * innerHeight, z: at2d.z };
}
const pixels = (radius: number, distance: number) =>
  (radius / distance) * (innerHeight / 2 / Math.tan((camera.fov * Math.PI) / 360));
/** Where the controls are. Measuring makes the browser lay out the page, so it happens twice a second, not every frame. */
const controls = { box: null as DOMRect | null, until: 0, mode: '' };
function controlsBox() {
  if (!controls.box || state.elapsed > controls.until || controls.mode !== state.mode) {
    controls.box = $(state.mode === 'ship' ? 'helm' : 'lab').getBoundingClientRect();
    controls.until = state.elapsed + 0.5;
    controls.mode = state.mode;
  }
  return controls.box;
}
/** Is what was last projected hidden behind the comet, or seen from inside it? */
function behindIce(d: number) {
  const { pos, group } = lost.at('hima')!,
    away = pos.distanceTo(camera.position);
  if (!group.visible || d < away) return false;
  if (away < 3.6) return true;
  const s = project(pos);
  return Math.hypot(tagAt.x - s.x, tagAt.y - s.y) < pixels(3.6, away);
}
const tagAt = { x: 0, y: 0 };
function placeTags() {
  const show = !film.on && (wide() || roaming()) && (!flight.on || flight.k > 0.93),
    lab = controlsBox();
  const taken = lab.width && !realm.far && !drift.on ? [{ x: lab.x, y: lab.y, w: lab.width, h: lab.height + 40 }] : [];
  const all = tags
    .map((t) => {
      const p = byKey[t.key],
        middle = t.key === 'sun' || t.key === STAR,
        hub = t.key === 'gate' || t.key === 'back',
        pos = p ? p.pos : middle ? ORIGIN : hub ? gate.at : HOLE.at,
        radius = p ? p.radius * (p.ring ? 1.4 : 1) : middle ? SUN_RADIUS : hub ? GATE * 1.15 : HOLE.rs * 4;
      const d = pos.distanceTo(camera.position),
        s = project(pos),
        px = pixels(radius, d);
      return Object.assign(t, { d, sx: s.x, sy: s.y, sz: s.z, px });
    })
    .sort((a, b) => a.d - b.d);
  for (const t of all) {
    if (show && !t.w) {
      t.w = t.node.offsetWidth;
      t.h = t.node.offsetHeight;
    }
    const x = t.sx - t.w / 2,
      y = t.sy + t.px + 5;
    tagAt.x = t.sx;
    tagAt.y = t.sy;
    const on =
      show &&
      present(t) &&
      t.sz < 1 &&
      !behindIce(t.d) &&
      x > 4 &&
      x + t.w < innerWidth - 4 &&
      y > 60 &&
      y < innerHeight - 100 &&
      !taken.some((r) => x < r.x + r.w && x + t.w > r.x && y < r.y + r.h - 6 && y + t.h - 6 > r.y);
    if (on) {
      taken.push({ x, y, w: t.w, h: t.h });
      t.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    if (on !== t.shown) {
      t.shown = on;
      t.node.classList.toggle('show', on);
    }
  }
}

// Names pinned to places on a globe, and to landmarks on the ground.
interface Chip {
  node: HTMLButtonElement;
  born: number;
  w: number;
  h: number;
  /** Pinned above a point on the ground... */
  top?: THREE.Vector3;
  /** ...which may be someone's head... */
  local?: number;
  /** ...or to a place on a globe. */
  on?: Planet;
  i?: number;
}
let chips: Chip[] = [];
function pin(cls: string, name: string, sub: string, act: () => void, extra: Partial<Chip>) {
  const node = el('button', `chip ${cls}`);
  node.tabIndex = -1;
  node.append(el('b', '', name));
  if (sub) node.append(el('span', '', sub));
  node.addEventListener('click', act);
  $('chips').append(node);
  const c: Chip = { node, born: state.elapsed + 0.2 + chips.length * 0.14, w: 0, h: 0, ...extra };
  chips.push(c);
  return c;
}
function showPins(w: Land) {
  clearChips();
  w.places.forEach((p, i) => {
    const c = pin('pin', p.name, narrow() ? '' : p.kind, () => land(w.key, p.key), { on: byKey[w.key], i });
    c.node.addEventListener('pointerenter', () => {
      state.hover = i;
    });
    c.node.addEventListener('pointerleave', () => {
      state.hover = null;
    });
  });
}
function showChips(all: Site[], ground: Ground) {
  clearChips();
  const { w } = here(),
    /** A landmark, counted over the whole ground. */
    visit = (i: number) => {
      const p = w.places.findLast((q) => offset(w, q) <= i);
      if (p) travel(p, i - offset(w, p) + 1);
      else visitSpot(i + 1);
    };
  all.forEach((s, i) => pin('station', s.name, '', () => visit(i), { top: ground.tops[i] }));
  ground.life.people.forEach((p, i) => {
    const { w } = here(),
      who = locals(w)[i],
      c = pin('local', who.name, '', () => meet(i), { top: p.head, local: i });
    c.node.title = `${who.name}, ${who.role}`;
  });
  hush(); // whoever was talking lives on the last world
  talk.next = state.elapsed + 4;
  talk.turn = 0;
}
// The people here talk: when asked, and now and then by themselves.
const talk = { who: -1, until: 0, next: 0, turn: 0, w: 0, h: 0 };
function speak(i: number, asked?: boolean) {
  const { w } = here(),
    who = locals(w)[i],
    b = $('bubble');
  if (!who?.says) {
    talk.next = state.elapsed + 6;
    return;
  }
  b.replaceChildren(el('p', 'name', `${who.name}, ${who.role}`), el('p', '', who.says));
  b.setAttribute('aria-live', asked ? 'polite' : 'off');
  Object.assign(talk, { who: i, until: state.elapsed + (asked ? 5 : 3.5) + who.says.length * 0.055, w: 0 });
  talk.next = talk.until + 6;
}
function hush() {
  talk.who = -1;
  $('bubble').classList.remove('show');
}
/** Go and stand in front of someone, then listen. */
function meet(i: number) {
  const { w } = here(),
    who = locals(w)[i];
  if (!who.says) {
    // They keep the story of the landmark they stand beside.
    const place = w.places.find((q) => q.folk.includes(who))!;
    return void travel(place, (who.at ?? 0) + 1);
  }
  const p = underfoot().life.people[i],
    me = walker();
  if (me) {
    const a = Math.atan2(-p.head.x, -p.head.z);
    me.put(p.head.x + Math.sin(a) * 5.5, p.head.z + Math.cos(a) * 5.5, p.head);
    me.yaw += 0.55; // so that the camera sees past the visitor
    foot.heard = i;
    return speak(i, true);
  }
  if (state.spot !== p.spot) visitSpot(p.spot);
  underfoot().focus = p.view;
  rig.gy = rig.gp = 0;
  speak(i, true);
  talk.until += 4;
}
function placeBubble() {
  const b = $('bubble'),
    people = surface.on ? underfoot().life.people : null;
  if (!people || surface.busy || !people.length) {
    if (talk.who >= 0) hush();
    return;
  }
  if (talk.who < 0 && !underfoot().focus && state.elapsed > talk.next && chips.length && !still && !reduced) {
    // someone in view speaks up
    const left = narrow() ? 0 : innerWidth * 0.42,
      seen = people
        .map((p, i) => ({ i, s: project(p.head, underfoot().camera) }))
        .filter(
          ({ s }) =>
            s.z < 1 && s.x > left && s.x < innerWidth - 60 && s.y > 120 && s.y < innerHeight * (narrow() ? 0.42 : 0.86),
        );
    if (seen.length) speak(seen[talk.turn++ % seen.length].i);
    else talk.next = state.elapsed + 1.5;
  }
  if (talk.who >= 0 && state.elapsed > talk.until) hush();
  if (talk.who < 0) return;
  const s = project(people[talk.who].head, underfoot().camera);
  if (!talk.w) {
    talk.w = b.offsetWidth;
    talk.h = b.offsetHeight;
  }
  const min = narrow() || document.body.classList.contains('roaming') ? 12 : innerWidth * 0.36,
    x = clamp(s.x - talk.w * 0.3, min, innerWidth - talk.w - 12),
    y = clamp(s.y - talk.h - 16, 64, innerHeight - talk.h - 100);
  b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  b.style.setProperty('--tail', `${clamp(s.x - x, 18, talk.w - 18).toFixed(0)}px`);
  b.classList.toggle('show', s.z < 1 && s.x > min - 20 && s.x < innerWidth + 20);
}
function clearChips() {
  chips.forEach((c) => c.node.remove());
  chips = [];
}
const spotAt = (p: Planet, i: number, out = V()) =>
  out.set(p.spots[i].x, p.spots[i].y, p.spots[i].z).applyQuaternion(p.mesh.quaternion);
function placeChips() {
  const left = narrow() || document.body.classList.contains('roaming') ? 0 : innerWidth * 0.4;
  const taken: { x: number; y: number; w: number; h: number }[] = [];
  for (const c of chips) {
    let seen = still || reduced ? 1 : clamp((state.elapsed - c.born) * 2, 0, 1),
      s;
    if (c.top) {
      s = project(c.top, underfoot().camera);
      if (s.z > 1 || c.local === talk.who) seen = 0;
      const away = underfoot().camera.position.distanceTo(c.top);
      if (c.local !== undefined && away > (walker() ? 45 : 150)) seen = 0;
      if (walker()) seen *= 1 - smooth(away, 95, 125);
    } else {
      const p = c.on!,
        n = spotAt(p, c.i!),
        at = n.clone().multiplyScalar(p.radius).add(p.pos),
        facing = n.dot(camera.position.clone().sub(at).normalize());
      s = project(at);
      seen *= smooth(facing, 0.06, 0.25) * (dive.k > 0 ? 1 - Math.min(1, dive.k * 2) : 1);
    }
    if (!c.w) {
      c.w = c.node.offsetWidth;
      c.h = c.node.offsetHeight;
    }
    if (s.x < left || s.x > innerWidth - 20 || s.y < (c.top ? -40 : 40)) seen = 0;
    const flip = !c.top && s.x - 22 + c.w > innerWidth - 8;
    if (!c.top) c.node.classList.toggle('flip', flip);
    const x = c.top ? s.x - c.w / 2 : flip ? s.x + 22 - c.w : s.x - 22,
      y = c.top ? Math.max(s.y - c.h, 60) : s.y - c.h / 2,
      on = c.node.classList.contains('on');
    if (
      seen &&
      c.top &&
      !on &&
      taken.some((q) => x < q.x + q.w && x + c.w > q.x && y < q.y + q.h - 12 && y + c.h - 12 > q.y)
    )
      seen = 0;
    if (seen) taken.push({ x, y, w: c.w, h: c.h });
    c.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    c.node.style.opacity = String(seen);
    c.node.style.visibility = seen > 0.05 ? 'visible' : 'hidden';
  }
}

// ---------------------------------------------------------------- controls
for (const s of [...WORLDS, ...BEYOND, BACK]) {
  const b = el('button', WORLDS.some((w) => w === s) ? 'near' : 'far');
  b.append(el('b', '', s.name), el('span', '', s.topic));
  b.dataset.key = s.key;
  b.style.setProperty('--tone', s.color);
  b.addEventListener('click', () => go(s.key === 'back' ? 'overview' : s.key));
  b.addEventListener('pointerenter', () => tags.find((t) => t.key === s.key)!.node.classList.add('lit'));
  b.addEventListener('pointerleave', () => tags.find((t) => t.key === s.key)!.node.classList.remove('lit'));
  $('nav').append(b);
}
/** Say how much fuel there is, wherever the gate has its name. */
function showFuel() {
  const text = fuelled() ? 'Wormhole, open' : `Wormhole, fuel ${log.size}/${log.worlds.length}`,
    tag = tags.find((t) => t.key === 'gate')!;
  for (const n of [tag.node, $('nav').querySelector('[data-key=gate]')!])
    child(n as HTMLElement, 'span').textContent = text;
  tag.w = 0;
}
function markNav(key: string) {
  for (const b of $('nav').children as HTMLCollectionOf<HTMLElement>) {
    if (b.dataset.key === key) {
      b.setAttribute('aria-current', 'true');
      $('nav').scrollTo({ left: b.offsetLeft - innerWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' });
    } else b.removeAttribute('aria-current');
  }
}
const speedOf = (v: number) => (v <= 0 ? 0 : 0.06 * 10 ** ((v / 100) * 2.25));
const slider = (id: string) => $<HTMLInputElement>(id);
function readSliders() {
  state.speed = speedOf(+slider('speed').value);
  $('speedOut').textContent = state.speed === 0 ? 'stopped' : `${(state.speed / speedOf(38)).toFixed(1)}×`;
  gravity.sun = +slider('mass').value / 100;
  $('massOut').textContent = gravity.sun === 0 ? 'none' : `${gravity.sun.toFixed(2)}×`;
}
$('speed').addEventListener('input', readSliders);
$('mass').addEventListener('input', () => {
  readSliders();
  field.show(4);
  say(
    gravity.sun === 0
      ? 'No gravity. Everything leaves in a straight line.'
      : gravity.sun < 0.5
        ? 'Below half its pull, the Sun can no longer hold the planets. A lighter star is also cooler and redder.'
        : gravity.sun > 1.25
          ? 'Stronger pull. Circular orbits become long ellipses. A heavier star is also hotter and whiter.'
          : '',
    5000,
  );
});
$('pause').addEventListener('click', () => {
  state.paused = !state.paused;
  $('pause').textContent = state.paused ? 'Play' : 'Pause';
});
$('reset').addEventListener('click', () => {
  slider('mass').value = '100';
  readSliders();
  gravity.reset();
  gravity.resetBelt();
  dilation.forget();
  lost.reset();
  if (!reduced) {
    animate(lens, { fade: [0.9, 0], duration: 700, ease: 'outQuad' });
    lens.color.set(0);
  }
  say('Every orbit is back where it started.', 4000);
});
$('home').addEventListener('click', () => go(realm.far ? 'beyond' : 'overview'));
$('throw').addEventListener('click', () => (state.aiming ? cancelAim() : startAim()));
$('startVoyage').addEventListener('click', () => startVoyage());
$('startShip').addEventListener('click', () => startShip());
for (const id of ['scan', 'shipScan']) $(id).addEventListener('click', () => scan());
$('tailStop').addEventListener('click', () => go('overview'));
function setSound(on?: boolean) {
  score.toggle(on);
  $('sound').textContent = score.on ? 'Sound on' : 'Sound off';
  $('sound').setAttribute('aria-pressed', String(score.on));
}
$('sound').addEventListener('click', () => setSound());
const showDetail = () => ($('detail').textContent = `Detail: ${quality.choice}`);
showDetail();
$('detail').addEventListener('click', () => {
  quality.next();
  showDetail();
  pace.reset(quality.ratio);
  setSize();
});

// Throwing a comet: press where it starts, pull toward where it should go.
const AIM_POINTS = 421;
const aim = {
  from: null as THREE.Vector3 | null,
  v: [0, 0, 0] as Triple,
  line: pathLine(
    new THREE.Color(0.55, 1.1, 1.6),
    AIM_POINTS,
    new Float32Array(AIM_POINTS).map((_, i) => i / AIM_POINTS),
  ),
};
aim.line.visible = false;
aim.line.material.uniforms.uAlpha.value = 1.3;
function startAim() {
  state.aiming = true;
  document.body.classList.add('aiming');
  $('throw').textContent = 'Cancel throw';
  $('throw').setAttribute('aria-pressed', 'true');
  say('Press anywhere in space, then drag toward where it should go. The line shows its path.', 60000);
}
function cancelAim() {
  if (!state.aiming) return;
  state.aiming = false;
  aim.from = null;
  aim.line.visible = false;
  document.body.classList.remove('aiming');
  $('throw').textContent = 'Throw a comet';
  $('throw').setAttribute('aria-pressed', 'false');
  say('');
}
const ray = new THREE.Raycaster(),
  plane = new THREE.Plane(V(0, 1, 0), 0),
  ndc = new THREE.Vector2();
function onPlane(e: PointerEvent) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = ray.ray.intersectPlane(plane, V());
  return p && p.length() < 400 ? p : null;
}
function drawAim(from: THREE.Vector3, to: THREE.Vector3) {
  const v = to.clone().sub(from).multiplyScalar(0.16).clampLength(0, 15);
  aim.v = v.toArray();
  const { path, hit } = gravity.predict(from.toArray(), aim.v),
    a = pointsOf(aim.line);
  for (let i = 0; i < a.length; i++) a[i] = i < path.length ? path[i] : path[path.length - 3 + (i % 3)];
  aim.line.geometry.attributes.position.needsUpdate = true;
  aim.line.visible = true;
  say(
    hit
      ? `On course to hit ${hit === 'sun' ? 'the Sun' : world(hit).name}. Let go to throw.`
      : 'It will swing past. Let go to throw.',
    60000,
  );
}

const pointers = new Map<number, { x: number; y: number }>();
let pressed: { x: number; y: number; moved: number; t: number } | null = null,
  pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (film.on) return;
  canvas.setPointerCapture(e.pointerId);
  if (inner.on) {
    inner.last = { x: e.clientX, y: e.clientY };
    return pluckNear(e);
  }
  // POWERS OFF: if (walker() && e.button === 2) return slashAt(e);
  if (walker() && e.button === 2) return;
  if (walker()) return walker()!.press(e);
  if (drift.on && drift.aiming && e.button === 0) return pullShip(e);
  if (state.mode === 'ship') {
    stick.id = e.pointerId;
    stick.touch = e.pointerType !== 'mouse';
    stick.from = [e.clientX, e.clientY];
    if (stick.touch) stick.x = stick.y = 0;
    else stick.push = true;
    return;
  }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  pressed = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
  rig.vy = rig.vp = 0;
  if (state.aiming && pointers.size === 1) {
    aim.from = onPlane(e);
    if (aim.from)
      drawAim(aim.from, aim.from.clone().add(V(-aim.from.z, 0, aim.from.x).normalize().multiplyScalar(-14)));
  }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = Math.hypot(a.x - b.x, a.y - b.y);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (film.on) return;
  if (inner.on) {
    if (inner.last !== null)
      for (const key of insides().crossed(inner.last, { x: e.clientX, y: e.clientY }))
        pluck(key, clamp(Math.abs(e.clientX - inner.last.x) / 40, 0.35, 1), insides().along(key, e.clientY));
    inner.last = { x: e.clientX, y: e.clientY };
    insides().look((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    return;
  }
  if (walker()) return walker()!.drag(e);
  if (drift.on && drift.aiming) return void (e.buttons && pullShip(e));
  if (state.mode === 'ship') {
    if (e.pointerType === 'mouse') {
      const f = (v: number) => Math.sign(v) * smooth(Math.abs(v), 0.1, 0.85);
      stick.touch = false;
      stick.x = f((e.clientX / innerWidth) * 2 - 1);
      stick.y = f((e.clientY / innerHeight) * 2 - 1);
    } else if (stick.id === e.pointerId) {
      stick.x = clamp((e.clientX - stick.from[0]) / 110, -1, 1);
      stick.y = clamp((e.clientY - stick.from[1]) / 110, -1, 1);
    }
    return;
  }
  const p = pointers.get(e.pointerId);
  if (!p) {
    const on = !state.aiming && state.mode !== 'intro' && !!pick(e.clientX, e.clientY),
      craft = on || state.aiming ? null : pickCraft(e.clientX, e.clientY, 16);
    if (e.pointerType === 'mouse') hailed = craft;
    document.body.classList.toggle('over', on || !!craft);
    return;
  }
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (pressed) pressed.moved += Math.abs(dx) + Math.abs(dy);
  if (state.aiming) {
    const to = aim.from && onPlane(e);
    if (aim.from && to && pressed && pressed.moved > 8) drawAim(aim.from, to);
    return;
  }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y);
    zoom(pinch / d);
    pinch = d;
    return;
  }
  if (state.mode === 'intro') return;
  const k = 3.4 / innerHeight;
  rig.gy -= dx * k;
  rig.gp += dy * k;
  rig.gp = clamp(rig.gp, -1.6, 1.25);
  rig.vy = -dx * k * 14;
  rig.vp = dy * k * 8;
  if (surface.on) {
    rig.gy = clamp(rig.gy, -0.7, 0.7);
    rig.gp = clamp(rig.gp, -0.5, 0.9);
    rig.vy = rig.vp = 0;
  }
});
// POWERS OFF
// /** A right click cuts whatever is under the pointer. */
// function slashAt(e: PointerEvent) {
//   if (surface.busy) return;
//   const { powers, camera: eye } = underfoot();
//   ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
//   ray.setFromCamera(ndc, eye);
//   if (powers.cast('slash', powers.point(ray.ray))) walker()!.roaming = true;
// }
canvas.addEventListener('contextmenu', (e) => {
  if (walker()) e.preventDefault(); // a menu would swallow the keys being held
});
function release(e: PointerEvent) {
  const me = walker();
  if (me) {
    if (me.release(e)) {
      ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, underfoot().camera);
      me.walkTo(ray.ray);
    }
    return;
  }
  if (stick.id === e.pointerId) {
    stick.id = null;
    stick.push = false;
    if (stick.touch) stick.x = stick.y = 0;
    return;
  }
  if (inner.on && e.pointerType !== 'mouse') inner.last = null;
  if (!pointers.delete(e.pointerId)) return;
  if (state.aiming && aim.from && e.type === 'pointerup') {
    addComet(aim.from.toArray(), aim.v);
    cancelAim();
    say('Comet away.', 3000);
    return;
  }
  if (pressed && pressed.moved < 7 && e.type === 'pointerup' && !flight.on && !drift.on) {
    const key = pick(e.clientX, e.clientY);
    if (key === 'back') go('overview');
    else if (key && key !== state.mode) go(key);
    else if (key === 'wimbo') playGlobe(e);
    else if (!key) {
      const craft = pickCraft(e.clientX, e.clientY, 24);
      if (craft) followCraft(craft);
    }
  }
  if (pressed && performance.now() - pressed.t > 1200 && pressed.moved < 60) rig.vy = rig.vp = 0;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => {
  stick.x = stick.y = 0;
  stick.push = false;
  inner.last = null;
});
const zoom = (k: number) => {
  if (!['intro', 'ship', 'inside'].includes(state.mode) && !surface.on && !film.on)
    rig.gd = clamp(rig.gd * k, wide() ? 0.12 : 0.42, 2.6);
};
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    zoom(Math.exp(clamp(e.deltaY, -90, 90) * 0.0016));
  },
  { passive: false },
);
/** The place under the pointer, even while it is moving. */
function pick(x: number, y: number) {
  if (surface.on || film.on || inner.on || drift.on || ['intro', 'ship', 'light'].includes(state.mode)) return null;
  let best: string | null = null,
    score = 1;
  for (const t of tags) {
    if (t.sz > 1 || Number.isNaN(t.sx) || !present(t)) continue;
    const reach = Math.max(t.px, 15) + (small ? 16 : 9),
      d = Math.hypot(x - t.sx, y - t.sy) / reach;
    if (d < score) {
      score = d;
      best = t.key;
    }
  }
  return best;
}
addEventListener('keydown', (e) => {
  const on = (selector: string) => e.target instanceof Element && e.target.matches(selector);
  if (on('input') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (state.mode === 'intro') {
    if (e.key === 'Enter' && !$<HTMLButtonElement>('enter').disabled && !on('button')) {
      setSound(true);
      enter();
    }
    return;
  }
  if (film.on) {
    if (e.key === 'Escape') endVoyage();
    return;
  }
  if (inner.on && e.key >= '1' && e.key <= '6') return pluck(insides().keys[+e.key - 1]);
  if (e.key.toLowerCase() === 'f' && !e.repeat && canScan()) return scan();
  if (light.on) {
    if (e.key === 'Escape') void leaveLight();
    else if (e.key.toLowerCase() === 'c') light.lookBack = true;
    return;
  }
  if (state.mode === 'ship') {
    const k = e.key.toLowerCase();
    if (k === 'escape') return go('overview');
    if (k === 'x' && !e.repeat) return startLight();
    if ((k === 'l' || k === 'enter') && !$('shipLand').hidden && !on('button')) return $('shipLand').click();
    if (KEYS[k] || (k === ' ' && !on('button, a'))) {
      e.preventDefault();
      held.add(KEYS[k] || 'thrust');
    }
    return;
  }
  if (drift.on) {
    if (drift.key(e.key, e.shiftKey)) e.preventDefault();
    return;
  }
  if (walker() && !surface.busy) {
    if (walker()!.key(e.key, true)) return e.preventDefault();
    if (e.key.toLowerCase() === 'e' && !e.repeat) return swap();
    // POWERS OFF: if (bar.key(e.key, true, e.repeat)) return e.preventDefault();
    if (e.key === 'Escape' && !foot.reading) return unfold();
  }
  const order = (realm.far ? BEYOND : WORLDS).map((s) => s.key),
    i = order.indexOf(state.mode),
    step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (step && state.place) visitSpot(state.spot + step);
  else if (step) go(order[(i + step + order.length + (i < 0 && step < 0 ? 1 : 0)) % order.length]);
  else if (e.key === 'Escape') {
    if (state.aiming) cancelAim();
    else if (surface.on && underfoot().focus) visitSpot(state.spot);
    else if (state.place) go(state.mode);
    else if (state.mode !== 'beyond') go(realm.far ? 'beyond' : 'overview');
  } else if (e.key === ' ' && !on('button, a')) {
    e.preventDefault();
    $('pause').click();
  }
});

addEventListener('keyup', (e) => {
  walker()?.key(e.key, false);
  // POWERS OFF: if (walker()) bar.key(e.key, false);
});
addEventListener('keyup', (e) => held.delete(KEYS[e.key.toLowerCase()] || (e.key === ' ' ? 'thrust' : '')));
addEventListener('keyup', (e) => {
  if (e.key.toLowerCase() === 'c') light.lookBack = false;
});
addEventListener('blur', () => {
  held.clear();
  light.lookBack = false;
  walker()?.halt();
  // POWERS OFF: if (walker()) underfoot().powers.halt();
});

// ---------------------------------------------------------------- the ship
const KEYS: Record<string, string> = {
  w: 'thrust',
  s: 'brake',
  shift: 'boost',
  c: 'back',
  a: 'left',
  d: 'right',
  arrowleft: 'left',
  arrowright: 'right',
  arrowup: 'up',
  arrowdown: 'down',
};
const held = new Set<string>(),
  stick = { x: 0, y: 0, id: null as number | null, from: [0, 0], push: false, touch: false };
for (const [id, name] of [
  ['shipThrust', 'thrust'],
  ['shipBrake', 'brake'],
  ['shipBoost', 'boost'],
  ['shipBack', 'back'],
]) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    held.add(name);
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(end, () => held.delete(name));
  b.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      held.add(name);
    }
  });
  b.addEventListener('keyup', () => held.delete(name));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
function takeHelm() {
  ship.show(true);
  $('helm').hidden = false;
  held.clear();
  Object.assign(stick, { x: 0, y: 0, id: null, push: false });
}
function leaveShip() {
  ship.show(false);
  $('helm').hidden = true;
  held.clear();
  ship.course = null;
  dilation.leave();
}
async function startShip(instant?: boolean) {
  if (surface.busy || state.mode === 'ship') return;
  cancelAim();
  closePanel();
  say('');
  if (inner.on) await leaveInside();
  if (state.place) await leaveGround(!!instant);
  ship.launch(byKey[state.mode] || lost.at(state.mode) || byKey.shigoto);
  if (state.mode === 'trail') endTrail();
  takeHelm();
  markNav('');
  setMode('ship');
  await fly('ship', { seconds: 3, instant: !!instant });
  if (state.mode === 'ship')
    say(
      small
        ? 'Drag to steer and hold Thrust to go. Or tap a world below, and the autopilot takes you there.'
        : 'Point to steer and hold the mouse to thrust. Or click a world, and the autopilot takes you there.',
      9000,
    );
}
function setCourse(key: string) {
  ship.course = key;
  ship.docked = null;
  held.clear();
  Object.assign(stick, { x: 0, y: 0, push: false });
  markNav(key);
  say(`Autopilot on, heading for ${nameOf(key)}. Thrust to take over.`, 6000);
}
/** The world close enough to land on, or the Sun or hole close enough to read about. */
function shipReach() {
  const n = ship.near,
    stray = n && lost.at(n.key);
  if (stray)
    return stray.key === 'hima' ? (lost.within(stray, ship.pos) ? n : null) : n.gap < stray.radius * 1.3 ? n : null;
  return n && n.gap < (n.p ? n.radius * 2.4 + 1.2 : n.key === 'sun' ? 17 : n.key === 'gate' ? GATE * 5 : HOLE.rs * 14)
    ? n
    : null;
}
$('shipLand').addEventListener('click', async () => {
  const n = shipReach();
  if (!n || surface.busy || flight.on) return;
  if (!n.p) return go(n.key, { leave: true });
  const away = ship.pos.clone().sub(n.p.pos).normalize(),
    p = byKey[n.key],
    w = landAt(n.key),
    i = p.spots.map((_, j) => spotAt(p, j).dot(away)).reduce((best, d, j, all) => (d > all[best] ? j : best), 0);
  leaveShip();
  say('');
  ship.docked = n.key;
  markNav(n.key);
  setMode(n.key);
  await fly(n.key, { seconds: 1.8 });
  if (state.mode === n.key) land(n.key, w.places[i].key);
});
$('shipLeave').addEventListener('click', () => go('overview'));
let helmText = '';
const fast = { told: false };
function flyShip(dt: number) {
  const i = ship.input,
    h = (k: string) => held.has(k),
    hover = ship.course && !stick.touch ? 0 : 1;
  Object.assign(i, {
    x: clamp((h('right') ? 1 : 0) - (h('left') ? 1 : 0) + stick.x * hover, -1, 1),
    y: clamp((h('down') ? 1 : 0) - (h('up') ? 1 : 0) + stick.y * hover, -1, 1),
    thrust: h('thrust') || stick.push,
    brake: h('brake'),
    boost: h('boost'),
  });
  if (flight.on) Object.assign(i, { x: 0, y: 0, thrust: false, brake: true, boost: false });
  ship.lookBack = h('back');
  const o = ship.update(state.paused ? 0 : dt),
    name = nameOf;
  meetStrays();
  if (o.arrived && lost.at(o.arrived))
    say(
      o.arrived === 'hima'
        ? 'There is an opening in the ice, with a warm light behind it. You can fly in.'
        : `Beside ${name(o.arrived)}. Go in as close as you like.`,
      8000,
    );
  else if (o.arrived)
    say(
      byKey[o.arrived]
        ? `Beside ${name(o.arrived)}. Land when you like.`
        : o.arrived === 'sun'
          ? 'This is as close to the Sun as is safe.'
          : o.arrived === 'gate'
            ? fuelled()
              ? 'The gate is open. Thrust, and fly straight through it.'
              : GATE_WORDS.shut
            : 'In orbit around the black hole. Your clock runs slow here. Look back at the Sun, and watch the planets race.',
      9000,
    );
  if (!state.paused) {
    const back = dilation.update(dt, dt * RATE, ship.pos.distanceTo(HOLE.at), HOLE.rs, relativity.stretch);
    if (back) say(back, 9000);
  }
  if (relativity.share > 0.8 && !fast.told) {
    fast.told = true;
    say(
      'Close to the speed of light. The stars crowd together ahead and turn blue. Look back, and they are red.',
      8000,
    );
  }
  if (o.caught) say('Past the point of no return. No engine can get you out now.', 5000);
  if (o.manual) say('You have the controls.', 2500);
  if (o.sling)
    say(
      `Slingshot around ${name(o.sling.key)}: ${Math.abs(o.sling.gain).toFixed(1)} ${o.sling.gain > 0 ? 'faster' : 'slower'}, with no fuel.`,
      6000,
    );
  if (o.crashed) {
    say(`Too fast. The air over ${name(o.crashed)} threw you back.`, 4000);
    if (!reduced) animate(shake, { amount: [1, 0], duration: 700, ease: 'outQuad' });
  }
  const taken = o.fell && !log.complete;
  if (o.burned || o.lost || taken) {
    lens.color.set(o.burned ? '#ffb35c' : '#000');
    if (!reduced) animate(lens, { fade: [1, 0], duration: 1400, ease: 'outQuad' });
    ship.launch(byKey.afrek);
    cutTo('ship');
    say(
      `${o.burned ? 'Too close to the Sun.' : taken ? 'The black hole kept your ship.' : 'You left the system.'} Here is a new ship.`,
      5000,
    );
  }
  if (o.fell && log.complete) enterHole(true);
  else if (fuelled() && !flight.on && gate.holds(ship.pos)) crossOver('beyond', true);
  const n = ship.near,
    near = shipReach(),
    text = `${ship.speed.toFixed(1)}|${n.key}|${Math.max(0, n.gap).toFixed(0)}|${near?.key}|${flight.on}|${ship.weight.toFixed(1)}`;
  showClocks();
  if (text !== helmText) {
    helmText = text;
    $('shipSpeed').textContent = `Speed ${ship.speed.toFixed(1)}`;
    $('shipNear').textContent =
      `${name(n.key).replace(/^./, (c) => c.toUpperCase())}, ${Math.max(0, n.gap).toFixed(0)} away`;
    const pull = $('shipPull'),
      { plain, boost } = ship.thrust;
    pull.hidden = ship.weight < 0.6;
    $('shipLightspeed').hidden = !pull.hidden; // no room for it beside the clocks
    pull.classList.toggle('danger', ship.weight > plain);
    pull.textContent = `The black hole pulls with ${ship.weight.toFixed(1)}. ${
      ship.weight > boost
        ? 'Nothing you have can beat that.'
        : ship.weight > plain
          ? `Only boost, at ${boost.toFixed(0)}, can beat that.`
          : `Your engine gives ${plain}, or ${boost.toFixed(0)} with boost.`
    }`;
    const b = $('shipLand');
    b.hidden = !near || flight.on;
    if (near)
      b.textContent = lost.at(near.key)
        ? lost.at(near.key)!.place.board
        : near.p
          ? `Land on ${name(near.key)}`
          : near.key === 'sun'
            ? 'Meet Ayush'
            : near.key === 'gate'
              ? 'Look at the gate'
              : 'Read how it works';
  }
}

/** The two clocks near the black hole, and how close to the speed of light the ship is. */
function showClocks() {
  const t = dilation.read(RATE),
    write = (id: string, text: string) => {
      const n = $(id);
      if (n.textContent !== text) n.textContent = text;
    };
  $('clocks').hidden = !t;
  if (t) {
    write('clockMine', t.mine);
    write('clockTheirs', t.theirs);
    write('clockNote', t.note);
  }
  const quick = relativity.share > 0.35;
  $('shipLight').hidden = !quick;
  if (quick) write('shipLight', `${Math.floor(relativity.share * 100)}% of the speed of light`);
}

// ---------------------------------------------------------------- the guided voyage
const wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));
async function startVoyage() {
  if (film.on || surface.busy) return;
  surface.busy = true;
  cancelAim();
  closePanel();
  say('');
  hush();
  if (state.mode === 'intro') {
    $('nav').hidden = false;
    animate('#intro', {
      opacity: 0,
      duration: 500,
      ease: 'outQuad',
      onComplete: () => {
        $('intro').hidden = true;
      },
    });
    addComet([96, 10, 58], [-3.1, -0.35, -0.55]);
  }
  lens.color.set(0);
  if (!reduced) await dim(1, 700);
  if (state.mode === 'ship') leaveShip();
  if (inner.on) shutInside();
  standOff();
  ship.docked = null;
  Object.assign(film, { on: true, t: 0, shot: -1, over: false });
  $('voyage').hidden = false;
  $('skip').textContent = 'Skip';
  child($('voyage'), '.ends').hidden = true;
  setMode('voyage');
  score.cue(CUE);
  $('skip').focus({ preventScroll: true });
  if (still) return;
  await wait(900);
  sharpen('shigoto');
  for (const s of SHOTS)
    if (s.space === undefined && film.on) {
      try {
        await prepare(landAt(s.world));
      } catch (e) {
        console.error(e);
        if (film.on) {
          endVoyage();
          say('The voyage could not be loaded. Check your connection, then try again.', 12000);
        }
        return;
      }
      await wait(250);
    } // ready before their cut comes
}
function cutShot(i: number) {
  const s = SHOTS[i],
    box = $('voyage'),
    h = child(box, 'h2'),
    p = child(box, '.caption p');
  film.shot = i;
  if (s.space !== undefined) {
    if (surface.on) standOff();
    cutTo(s.space);
    if (s.space === 'hole') sendSignal();
  } else {
    flight.on = false;
    flight.k = 1;
    state.mode = s.world;
    if (state.place !== s.place || !surface.on) standOn(landAt(s.world), placeOf(landAt(s.world), s.place));
  }
  box.classList.toggle('hero', !!s.hero);
  h.replaceChildren(...s.big.split(' ').flatMap((t, j) => [...(j ? [' '] : []), el('span', 'w', t)]));
  p.textContent = s.small;
  if (still || reduced) return;
  animate(h.querySelectorAll('.w'), {
    opacity: [0, 1],
    translateY: [40, 0],
    filter: ['blur(14px)', 'blur(0px)'],
    duration: 900,
    delay: stagger(90, { start: s.hit ? 0 : 250 }),
    ease: 'outExpo',
  });
  animate(p, { opacity: [0, 1], translateY: [16, 0], duration: 900, delay: s.hit ? 500 : 750, ease: 'outQuart' });
  if (/\d\d/.test(s.big)) countUp(child(h, '.w'));
}
function runVoyage(dt: number) {
  film.t += dt;
  const i = shotAt(film.t);
  if (i !== film.shot) cutShot(i);
  const s = SHOTS[i],
    span = spanOf(i),
    into = film.t - s.at,
    k = clamp(into / span, 0, 1),
    e = reduced ? 0.6 : lerp(k, smooth(k, 0, 1), 0.45),
    mix = (a: [number, number]) => lerp(a[0], a[1], e);
  if (s.space !== undefined) {
    rig.yaw = rig.gy = mix(s.turn) + (film.over ? (film.t - LENGTH) * 0.008 : 0);
    rig.pitch = rig.gp = mix(s.lift);
    rig.dist = rig.gd = mix(s.dist);
    rig.vy = rig.vp = 0;
  } else {
    const g = underfoot(),
      spot = ([v, x, y, z]: GroundShot['from']) => ({
        eye: g.views[v].eye.clone().add(V(x, y, z)),
        aim: g.views[v].aim,
      }),
      a = spot(s.from),
      b = spot(s.to);
    g.focus = { eye: a.eye.lerp(b.eye, e), aim: a.aim.clone().lerp(b.aim, e) };
    g.eye.copy(g.focus.eye);
    g.aim.copy(g.focus.aim);
    g.low = 1;
  }
  const first = i === 0 ? 1.6 : s.hit ? 0.75 : 0.45,
    last = s.end ? 0 : 0.22;
  lens.color.set(s.hit && into < 1 ? '#d9a25c' : '#000'); // the big ones open on a flash
  lens.fade = still ? 0 : Math.max(1 - into / first, last ? 1 - (span - into) / last : 0, 0);
  child($('voyage'), '.reel i').style.transform = `scaleX(${Math.min(1, film.t / LENGTH).toFixed(4)})`;
  if (film.t >= LENGTH - 4 && !film.over) {
    film.over = true;
    const n = child($('voyage'), '.ends');
    n.hidden = false;
    $('skip').textContent = 'Close';
    if (!still && !reduced)
      animate(n.children, {
        opacity: [0, 1],
        translateY: [18, 0],
        duration: 800,
        delay: stagger(90),
        ease: 'outQuart',
      });
  }
}
async function endVoyage(next = 'overview'): Promise<void> {
  if (!film.on || surface.ending) return;
  surface.busy = surface.ending = true;
  lens.color.set(0);
  film.on = false;
  if (surface.ground) surface.ground.focus = null;
  if (!reduced && !still) await dim(1, 450);
  $('voyage').hidden = true;
  standOff();
  cutTo('overview');
  setMode('overview');
  markNav('');
  $('lab').hidden = false;
  state.visited++;
  lens.fade = reduced || still ? 0 : 1;
  if (lens.fade) dim(0, 900);
  if (next !== 'overview') return next === 'ship' ? startShip() : go(next);
}
$('watch').addEventListener('click', () => {
  setSound(true);
  startVoyage();
});
$('skip').addEventListener('click', () => endVoyage());
$('voyageExplore').addEventListener('click', () => endVoyage());
$('voyageFly').addEventListener('click', () => endVoyage('ship'));

// ---------------------------------------------------------------- the log, and what it opens
let toastTimer: Timer;
function showStamp(w: World) {
  const t = $('toast'),
    left = log.worlds.length - log.size,
    words = el('div');
  words.append(
    el('b', '', `Stamped: ${w.name}`),
    el(
      'span',
      '',
      left
        ? `You earned ${FUEL}. ${left} more ${left === 1 ? 'world opens' : 'worlds open'} the wormhole gate.`
        : `Your ${FUEL} is full. The wormhole gate will open for you.`,
    ),
    log.gauge(),
  );
  if (!left)
    words.append(
      button('plain', 'Go to the gate', () => {
        t.classList.remove('show');
        go('gate');
      }),
    );
  t.replaceChildren(log.stamp(w), words);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), left ? 5200 : 15000);
  if (!reduced && !still)
    animate(t.firstElementChild!, {
      scale: [2.4, 1],
      rotate: [-26, -9],
      opacity: [0, 1],
      duration: 520,
      ease: 'inQuart',
    });
}
/** Words and sounds for what happens inside. */
const insideHooks = {
  say(title: string | null, line: string | null) {
    if (title !== null) $('insideTitle').textContent = title;
    if (line !== null) $('insideLine').textContent = line;
  },
  sing: (note: number, side: number) => score.voice(note, side),
  surface: (note: number) => score.surface(note),
  open: () => score.open(),
  cue(key: string | null) {
    $('strings')
      .querySelectorAll('button')
      .forEach((b, i) => b.classList.toggle('next', insides().keys[i] === key));
  },
};
/** Fit the inside to the screen, and put each name under its string. */
function fitInside() {
  const { world } = inner;
  if (!world) return;
  const names = [...$('strings').querySelectorAll('button')],
    tops = names.map((b) => b.getBoundingClientRect().top).filter((y) => y > 0);
  world.resize(innerWidth, innerHeight, tops.length ? innerHeight - Math.min(...tops) : 212);
  names.forEach((b, i) => {
    b.style.left = `${world.x[i]}px`;
  });
}
/** `?secret` in the address opens the inside without any stamps, for showing it to someone. */
const shown = new URLSearchParams(location.search).has('secret');
async function enterHole(fell?: boolean) {
  if (!(log.complete || shown) || surface.busy || inner.on) return;
  if (state.mode === 'ship') {
    leaveShip();
    if (!fell) cutTo('overview');
  }
  if (!fell && state.mode !== 'hole') {
    await go('hole');
    if (state.mode !== 'hole') return;
  }
  surface.busy = true;
  clearTimeout(panelTimer);
  closePanel();
  say('');
  score.muffle(2.6);
  const inside = (inner.world ||= new Inside(WORLDS, insideHooks, reduced, small));
  const compiled = still ? null : within(8000, renderer.compileAsync(inside.scene, inside.camera));
  if (!reduced && !still) {
    document.body.classList.add('flying');
    if (!fell) {
      sendSignal();
      startPlunge(2900);
      await wait(1900);
    }
    await dim(1, fell ? 500 : 1000, '#ffe2b8');
  }
  await compiled;
  setPace('inside');
  inner.on = true;
  inner.last = null;
  endPlunge();
  scenePass.scene = inside.scene;
  scenePass.camera = inside.camera;
  state.mode = 'inside';
  flight.on = false;
  flight.k = 1;
  grade.uniforms.uExposure.value = 1;
  grade.uniforms.uWarp.value = 0;
  setMode('inside');
  document.body.classList.remove('flying');
  markNav('');
  $('strings').replaceChildren(
    ...insides().keys.map((key) => {
      const b = button('', world(key).name, () => pluck(key));
      b.style.setProperty('--tone', world(key).color);
      return b;
    }),
  );
  insideHooks.say(STORY.arrive, small ? STORY.playTouch : STORY.play);
  $('inside').hidden = false;
  fitInside();
  inside.enter(log.complete ? log.order : inside.keys);
  surface.busy = false;
  if (reduced || still) {
    lens.fade = 0;
    return;
  }
  dim(0, 2400);
  for (const [i, key] of insides().keys.entries())
    setTimeout(
      () => {
        if (inner.on) pluck(key, 0.5, 0.5, true);
      },
      2300 + i * 240,
    );
}
function pluck(key: string, force = 0.9, at = 0.5, quiet?: boolean) {
  const i = insides().keys.indexOf(key),
    s = insides().pluck(key, reduced ? 0.15 : force, at, quiet);
  score.pluck(s.note, (i / 5) * 1.4 - 0.7, force);
  if (!quiet && insides().act !== 'answer') $('insideLine').textContent = s.line;
}
function pluckNear(e: PointerEvent) {
  const key = insides().near(e.clientX, e.clientY, small ? 34 : 40);
  if (key) pluck(key, 0.9, insides().along(key, e.clientY));
  else if (insides().touch(e.clientX, e.clientY)) score.drop((e.clientX / innerWidth) * 1.4 - 0.7);
}
function shutInside() {
  inner.on = false;
  $('inside').hidden = true;
  scenePass.scene = scene;
  scenePass.camera = camera;
}
async function leaveInside() {
  surface.busy = true;
  if (!reduced && !still) await dim(1, 700, '#000');
  shutInside();
  setMode('hole');
  cutTo('hole');
  surface.busy = false;
  markNav('hole');
  if (reduced || still) lens.fade = 0;
  else dim(0, 1200);
}
$('climb').addEventListener('click', () => go('hole'));
log.attach({
  worlds: WORLDS.filter((w) => byKey[w.key]),
  visit: go,
  enter: () => enterHole(),
  gate: () => void go('gate'),
  counted: showFuel,
  lost: () => lost.sites.map(({ key, found, place: { name, topic } }) => ({ key, name, topic, found })),
  forget: () => lost.forget(),
});

gate.settle(waved ? CELLS.map(() => true) : log.cells);
gate.onCell = (i) => score.pluck([50, 57, 62, 65, 69, 74][i], (i / 5) * 1.2 - 0.6, 0.8);

// ---------------------------------------------------------------- the whole system in view
/** Looking at a whole system, with nothing in the way. */
const wide = () => state.mode === 'overview' || state.mode === 'beyond';
/** Can rare events be in view? They belong to the first system. */
const canRead = () => state.mode === 'overview' && !film.on && !drift.on;
/** Keep a world at its size. One that has just been put back on its orbit grows from nothing. */
function sizeUp(p: Planet) {
  const size = Math.max(p.grow, 0.001);
  p.group.visible = p.line.visible = size > 0.004;
  p.group.scale.setScalar(size);
  const { uRadius, uOuter } = p.airSize;
  uRadius.value = p.radius * size;
  uOuter.value = p.radius * (p.radius > 3 ? 1.06 : 1.11) * size;
}

// ---------------------------------------------------------------- the orbit challenge
const drift = new Drift({
  gravity,
  scene,
  camera,
  hull: ship.mesh,
  pathLine,
  name: (key) => world(key).name,
  cheer(at, stars) {
    for (let i = 0; i < (small ? 80 : 200); i++) {
      const way = V(rnd(2), rnd(2), rnd(2))
        .normalize()
        .multiplyScalar(2 + Math.random() * 7);
      spark(at.toArray(), way.toArray(), [0.7, 1, 0.75], 0.5 + Math.random() * 0.5, 1 + Math.random(), 1, 0.9);
    }
    [62, 69, 74].slice(0, stars).forEach((n, i) => setTimeout(() => score.pluck(n, (i - 1) * 0.4, 0.7), i * 170));
  },
  blink() {
    lens.color.set(0);
    if (!reduced && !still) animate(lens, { fade: [1, 0], duration: 600, ease: 'outQuad' });
  },
  opened: () => Object.assign(rig, { gy: drift.turn, yaw: drift.turn, gp: 0.62, gd: 1, vy: 0, vp: 0 }), // like a map
  closed: () => leaveDrift(),
});
function startDrift() {
  if (drift.on || surface.busy || state.mode !== 'overview') return;
  cancelAim();
  say('');
  if (state.paused) $('pause').click();
  slider('mass').value = '100'; // the challenges are worked out for the Sun as it is
  readSliders();
  while (gravity.comets.length) dropComet(gravity.comets.pop()!);
  drift.open(0);
  $('driftGo').focus({ preventScroll: true });
}
function leaveDrift() {
  drift.close();
  Object.assign(rig, { gy: 0, gp: 0, gd: 1, vy: 0, vp: 0 });
  setTimeout(() => $('startDrift').focus({ preventScroll: true }), 50); // once it is back in sight
}
$('startDrift').addEventListener('click', startDrift);
function pullShip(e: PointerEvent) {
  const to = onPlane(e);
  if (to) drift.drag(to);
}

// ---------------------------------------------------------------- the trip at the speed of light
const light = new LightRun({ system: scene, sky, hull: ship.mesh, glow, relativity, score, reduced, small });
async function startLight() {
  if (light.on || surface.busy || flight.on || realm.far || !['overview', 'ship'].includes(state.mode)) return;
  surface.busy = true;
  cancelAim();
  say('');
  if (drift.on) leaveDrift();
  if (state.paused) $('pause').click();
  // Its shaders are built while the window is dark, so that nothing halts on the way.
  const built = still ? null : within(8000, renderer.compileAsync(light.scene, camera));
  if (!reduced && !still) await dim(1, 700, '#000');
  await built;
  if (state.mode === 'ship') leaveShip();
  ship.docked = null;
  light.open(
    ['shigoto', 'taito', 'korero'].map((k) => ({ pos: byKey[k].pos, radius: byKey[k].radius, ringed: k === 'korero' })),
    [HOLE.at, gate.at],
  );
  markNav('');
  setMode('light');
  cutTo('light');
  $('lightLeave').focus({ preventScroll: true });
  surface.busy = false;
  if (reduced || still) lens.fade = 0;
  else void dim(0, 1200);
}
/** Home again, beside a world that has aged by as long as the trip took there. */
async function leaveLight() {
  if (!light.on || surface.busy) return;
  surface.busy = true;
  const { home, mine } = light,
    { shigoto } = byKey,
    whole = light.veil >= 1;
  if (!whole && !reduced && !still) await dim(1, 600, '#000');
  light.close();
  scenePass.scene = scene;
  setPace('space');
  dilation.aged += home / (365.25 * 86400);
  // On its day side, where the ice shows.
  const out = shigoto.pos.clone().normalize();
  ship.launch(shigoto);
  ship.pos.copy(shigoto.pos).addScaledVector(out, -shigoto.radius * 3.1);
  ship.pos.addScaledVector(V(out.z, 0.3, -out.x), shigoto.radius * 1.9);
  ship.face(shigoto.pos.clone().sub(ship.pos));
  takeHelm();
  setMode('ship');
  cutTo('ship');
  surface.busy = false;
  if (still) lens.fade = 0;
  else void dim(0, whole ? 2200 : 900);
  say(
    home > 1.5 * 365.25 * 86400
      ? `Home again. You were gone for ${Math.round(mine)} seconds, and ${elapsed(home)} went by here. Look how the worlds have changed.`
      : `Home again. You were gone for ${Math.round(mine)} seconds, and ${home < 3600 ? `${Math.round(home)} seconds` : elapsed(home)} went by here.`,
    12000,
  );
}
/** One frame of the trip. */
function runLight(dt: number) {
  const over = light.update(dt);
  if (!pointers.size) {
    // The view drifts back to the way ahead once it is let go.
    rig.gy *= Math.exp(-dt * 0.9);
    rig.gp *= Math.exp(-dt * 0.9);
  }
  if (!light.near && scenePass.scene !== light.scene) {
    scenePass.scene = light.scene;
    setPace('light');
  }
  if (light.veil > 0 && !surface.busy) {
    lens.color.setRGB(0.93, 0.87, 0.78);
    lens.fade = light.veil;
  }
  if (over) void leaveLight();
}
for (const id of ['startLight', 'shipLightspeed']) $(id).addEventListener('click', () => startLight());
$('lightLeave').addEventListener('click', () => leaveLight());
{
  const b = $('lightBack'),
    look = (on: boolean) => () => {
      light.lookBack = on;
    };
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    light.lookBack = true;
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(end, look(false));
  b.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      light.lookBack = true;
    }
  });
  b.addEventListener('keyup', look(false));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ---------------------------------------------------------------- rare events
const rare = new Rare(camera, score, glow([0.45, 0.9, 1], 9, 1), reduced);
scene.add(rare.group);

// ---------------------------------------------------------------- traffic, lost places and the scanner
const lost = new Lost(gravity as Gravity, U, glow, lite);
scene.add(lost.group);
ship.sites = [...lost.sites, gate.site];
const traffic = new Traffic(
  gravity.planets.map((p) => ({
    key: p.key,
    radius: p.radius,
    pos: p.pos,
    nearest: (out) => {
      const i = p.spots.map((_, j) => spotAt(p, j).dot(out)).reduce((best, d, j, all) => (d > all[best] ? j : best), 0);
      return landAt(p.key).places[i].name;
    },
  })),
  { shared: U, glow, lite, leap: () => dilation.rate < 1.5 && score.leap() },
);
scene.add(traffic.group);
const scanner = new Scanner({
  camera,
  sites: lost.sites,
  call: (notes, clear, side) => score.call(notes, clear, side),
  ping: () => score.ping(),
  go: (key) => go(key),
});
scene.add(scanner.mesh);
/** Out in space with the freedom to go anywhere: flying, or behind someone who is. */
const roaming = () => state.mode === 'ship' || state.mode === 'trail';
/** What to call a body. A lost place has no name until it is found. */
function nameOf(key: string) {
  const s = lost.at(key);
  return s && !s.found ? 'something lost' : key === 'sun' ? 'the Sun' : world(key).name;
}
const canScan = () =>
  !realm.far &&
  !film.on &&
  !drift.on &&
  !flight.on &&
  !surface.busy &&
  (state.mode === 'overview' || state.mode === 'ship');
function scan() {
  if (!canScan() || !scanner.scan(state.mode === 'ship' ? ship.pos : ORIGIN)) return;
  say('Scanning.', 3000);
}
scanner.onDone = (answers) => {
  if (!canScan()) return;
  const left = lost.sites.length - lost.found;
  say(
    !answers
      ? 'Nothing answered. Try again closer to the planets.'
      : !left
        ? 'You have found everything that answers.'
        : state.mode === 'ship'
          ? 'Something answered. Its call gets clearer as you get closer. Click it to set the autopilot.'
          : `${left === 1 ? 'One lost place is' : `${left} lost places are`} still out there. Click an answer to go, or take the ship and follow the sound.`,
    9000,
  );
};
/** Someone has reached a lost place: its lights come on, and the log remembers it. */
function discover(s: Stray) {
  if (!lost.find(s)) return;
  say('');
  s.place.call.forEach((n, i) => setTimeout(() => score.pluck(n + 12, (i - 1) * 0.4, 0.8), i * 190));
  const t = $('toast'),
    words = el('div'),
    left = lost.sites.length - lost.found;
  words.append(
    el('b', '', `Found: ${s.place.name}`),
    el('span', '', `${s.place.moment} ${left ? `${left} more out there.` : 'That was the last of them.'}`),
  );
  t.replaceChildren(words);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 6500);
}
/** The pilot's side of it: walls to bump into, and finding a place by flying right up to it or into it. */
function meetStrays() {
  const hit = lost.bump(ship.pos, ship.vel, RATE);
  if (hit > 1.2 && !reduced) animate(shake, { amount: [Math.min(1, hit / 7), 0], duration: 450, ease: 'outQuad' });
  const n = lost.at(ship.near.key);
  if (n && !n.found && !flight.on && (n.key === 'hima' ? lost.within(n, ship.pos) : ship.near.gap < n.radius * 0.8))
    discover(n);
}

/** The ship under the pointer, whose card is showing. */
let hailed: Craft | null = null;
const canHail = () => (wide() || state.mode === 'trail') && !realm.far && !film.on && !drift.on && !flight.on;
function pickCraft(x: number, y: number, reach: number) {
  if (!canHail()) return null;
  let best: Craft | null = null;
  for (const c of traffic.crafts) {
    if (!traffic.aloft(c) || c === traffic.followed) continue;
    const s = project(c.pos),
      d = Math.hypot(s.x - x, s.y - y);
    if (s.z < 1 && d < reach) {
      reach = d;
      best = c;
    }
  }
  return best;
}
const KIND = { cargo: 'Cargo ship', scout: 'Explorer', convoy: 'A convoy' };
const wayOf = (c: Craft) => {
  const ends = traffic.ends(c);
  return ends ? `${world(ends[0].key).name} to ${world(ends[1].key).name}` : 'Not saying where it is going';
};
/** Say who the ship under the pointer is, or the nearest one to the pilot. */
function placeHail() {
  const card = $('hail');
  let c = canHail() && hailed && traffic.aloft(hailed) ? hailed : null;
  if (state.mode === 'ship' && !flight.on) {
    let near = 15;
    for (const o of traffic.crafts) {
      const d = o.pos.distanceTo(ship.pos);
      if (d < near && traffic.aloft(o)) {
        near = d;
        c = o;
      }
    }
  }
  const s = c && project(c.pos);
  card.hidden = !c || !s || s.z > 1;
  if (!c || !s) return;
  const text = `${KIND[c.kind]}|${wayOf(c)}`;
  if (card.dataset.text !== text) {
    card.dataset.text = text;
    card.replaceChildren(el('b', '', KIND[c.kind]), el('span', '', wayOf(c)));
  }
  card.style.transform = `translate(${clamp(s.x + 16, 12, innerWidth - 220).toFixed(1)}px, ${clamp(s.y - 20, 70, innerHeight - 150).toFixed(1)}px)`;
}
function followCraft(c: Craft) {
  if (surface.busy || !traffic.aloft(c)) return;
  closePanel();
  say('');
  hailed = null;
  traffic.follow(c);
  trail.copy(c.pos);
  $('tail').hidden = false;
  $('tailName').textContent = KIND[c.kind];
  $('tailWay').textContent = wayOf(c);
  markNav('');
  setMode('trail');
  void fly('trail', { seconds: 2.6 });
}
function endTrail() {
  traffic.followed = null;
  $('tail').hidden = true;
}
traffic.onEnd = (port, place) => {
  if (state.mode !== 'trail') return;
  if (!port) {
    say('They saw you, and jumped.', 5000);
    setTimeout(() => state.mode === 'trail' && !traffic.followed && go('overview'), 1500);
    return;
  }
  void go(port.key).then(() => state.mode === port.key && !state.place && say(`It landed at ${place}.`, 6000));
};
/** Run all of it. `step` is the planets' time, which may be fast, slow or stopped. */
function runTraffic(step: number, dt: number) {
  const open = !realm.far && !surface.on && !inner.on,
    shown = open && !drift.on; // the challenge is only about the planets
  if (traffic.shown !== shown) traffic.shown = lost.group.visible = shown;
  if (!open) {
    if (scanner.busy) scanner.stop();
    return;
  }
  lost.update(step, dt, camera.position);
  const own =
    state.paused || state.mode === 'intro'
      ? 0
      : wide()
        ? dt * Math.min(state.speed / speedOf(38), 4)
        : dt * dilation.rate; // near the black hole they race too
  if (shown)
    traffic.update(
      own,
      dt,
      state.mode === 'ship' ? ship.pos : state.mode === 'trail' && !flight.on ? camera.position : null,
    );
}

// ---------------------------------------------------------------- through the wormhole
const farScene = new THREE.Scene();
let farReady: Promise<void> | null = null;
let farGravity: Gravity<Planet, Comet> | null = null;
/** Build the second system, the first time someone comes near it. Spread out, so nothing stops meanwhile. */
function prepareBeyond(): Promise<void> {
  return (farReady ||= (async () => {
    const g = (farGravity = new Gravity<Planet, Comet>(FAR_PLANETS, 0));
    for (const p of g.planets) {
      const marks = lights(BEYOND.find((w) => w.key === p.key)!);
      build(p, marks, farScene);
      byKey[p.key] = p;
      if (p.key === 'eiga') p.group.add(filmRing(p.radius, U.uTime, p.tiltQ));
      if (p.key === 'taith') p.mesh.add(routes(p.radius, marks, U.uTime));
    }
    const steady = { uTime: U.uTime, uPower: { value: 1 }, uFlare: { value: 0 }, uTint: { value: V(1, 1, 1) } },
      ghar = new Star({ ...KINDS_OF_STAR.hot, radius: STAR_RADIUS }, steady, !lite);
    farScene.add(ghar.mesh, ghar.corona);
    const all = g.planets.map((p) => paintable(p.key));
    if (!still)
      await within(
        8000,
        Promise.all([
          painter.compile(all),
          renderer.compileAsync(farScene, camera),
          renderer.compileAsync(tunnel.scene, tunnel.camera),
        ]),
      );
    const rehearse = () => {
      renderer.setRenderTarget(rehearsal);
      renderer.render(farScene, camera);
      renderer.setRenderTarget(null);
    };
    const done = jobs.add([...g.planets.flatMap((p) => painter.paint(paintable(p.key), p.paint, 512)), rehearse]);
    if (still) jobs.flush();
    await done;
  })());
}
/** Change which system is drawn. The sky, the gate and the dust are the same objects in both. */
function enterRealm(far: boolean) {
  const to = far ? farScene : scene;
  realm.far = far;
  realm.gravity = far ? farGravity! : gravity;
  to.add(sky, gate.group, dust, sparks.mesh!);
  gate.place(far);
  skyRot.copy(far ? FAR_ROT : NEAR_SKY);
  if (far) skyTint.set(...FAR_SKY.tint);
  else skyTint.set(1, 1, 1);
  sparks.life.fill(0);
  for (let i = 3; i < sparks.col.length; i += 4) sparks.col[i] = 0;
  sparks.geometry.attributes.aCol.needsUpdate = true;
  scenePass.scene = to;
  scenePass.camera = camera;
  document.body.classList.toggle('far', far);
  $('nav').scrollTo({ left: 0 });
}
/** Ride from one side to the other, while `ready` finishes. The screen is dark before it and bright after it. */
async function ride(far: boolean, ready: Promise<void>) {
  tunnel.begin(far);
  scenePass.scene = tunnel.scene;
  scenePass.camera = tunnel.camera;
  grade.uniforms.uExposure.value = 1;
  grade.uniforms.uWarp.value = 0;
  setMode('tunnel');
  void dim(0, 700);
  await wait((Tunnel.LONG - 0.7) * 1000);
  await Promise.all([dim(1, 700, far ? '#dfe4ff' : '#ffe2b8'), ready]);
  tunnel.on = false;
}
/** Go through the gate to the second system. `flown` is true when a ship went in by itself. */
async function crossOver(key: string, flown = false): Promise<void> {
  if (surface.busy || realm.far) return;
  if (state.mode === 'ship') {
    leaveShip();
    if (!flown) cutTo('overview');
  }
  if (!flown && state.mode !== 'gate') {
    await go('gate');
    if (state.mode !== 'gate') return;
  }
  if (!fuelled()) return say(GATE_WORDS.shut);
  surface.busy = true;
  clearTimeout(panelTimer);
  closePanel();
  say('');
  const ready = prepareBeyond();
  if (!reduced && !still) {
    document.body.classList.add('flying');
    for (let i = 0; i < 80 && gate.open < 1; i++) await wait(100); // the last cells may still be filling
    score.muffle(2.6);
    if (!flown) {
      startPlunge(2900, gate.at);
      await wait(1900);
    }
    await dim(1, flown ? 350 : 1000, '#0a1222');
    endPlunge();
    jobs.rate = 2;
    await ride(true, ready);
  }
  jobs.rate = 4;
  await ready;
  jobs.rate = 1;
  enterRealm(true);
  endPlunge();
  surface.busy = false;
  document.body.classList.remove('flying');
  markNav('');
  setMode('beyond');
  if (reduced || still) {
    cutTo('beyond');
    lens.fade = 0;
  } else {
    // Come out of the gate facing the new star.
    cutTo('gate');
    camera.position.copy(gate.at).multiplyScalar(1 - (GATE * 2) / gate.at.length());
    camera.lookAt(0, 0, 0);
    dim(0, 1800);
    await fly('beyond', { seconds: 6 });
  }
  if (state.mode !== 'beyond') return;
  if (key !== 'beyond') return go(key);
  say(GATE_WORDS.arrived, 9000);
}
/** Return to the first system, beside its gate. Resolves to false if something else is going on. */
async function crossBack(): Promise<boolean> {
  if (surface.busy) return false;
  surface.busy = true;
  clearTimeout(panelTimer);
  closePanel();
  say('');
  if (state.place) standOff();
  if (!reduced && !still) {
    setMode('gate');
    await fly('gate', { seconds: 3 });
    document.body.classList.add('flying');
    score.muffle(1.8);
    startPlunge(1700, gate.at);
    await wait(900);
    await dim(1, 750, '#0a1222');
    endPlunge();
    await ride(false, Promise.resolve());
    document.body.classList.remove('flying');
  }
  enterRealm(false);
  endPlunge();
  setMode('gate');
  cutTo('gate');
  markNav('gate');
  surface.busy = false;
  if (reduced || still) lens.fade = 0;
  else dim(0, 1200);
  return true;
}
/** Wimbo is an instrument: how far north you press decides the note. */
function playGlobe(e: PointerEvent) {
  const p = byKey.wimbo;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const at = ray.ray.intersectSphere(new THREE.Sphere(p.pos, p.radius), V());
  if (!at) return;
  const out = at.sub(p.pos).normalize(),
    north = clamp(out.dot(p.ringN) * 0.5 + 0.5, 0, 0.999);
  score.pluck(SCALE[Math.floor(north * SCALE.length)], clamp(out.x, -0.7, 0.7), 0.9);
  p.u.uHitDir.value.copy(out);
  if (!reduced) animate(p.u.uHit, { value: [0.8, 0], duration: 2200, ease: 'linear' });
}

// ---------------------------------------------------------------- opening
function enter(instant?: boolean) {
  if (state.mode !== 'intro') return;
  $('nav').hidden = false;
  const gone = () => {
    $('intro').hidden = true;
  };
  if (!!instant || reduced) gone();
  else {
    animate('#intro .line, #intro .role, #intro .choose', {
      opacity: 0,
      translateY: -26,
      filter: 'blur(12px)',
      duration: 900,
      delay: stagger(70),
      ease: 'inQuad',
      onComplete: gone,
    });
    animate('#nav button', {
      opacity: [0, 1],
      translateY: [24, 0],
      duration: 900,
      delay: stagger(60, { start: 4200 }),
      ease: 'outQuart',
    });
  }
  // One comet is already on its way in, on a long ellipse.
  addComet([96, 10, 58], [-3.1, -0.35, -0.55]);
  if (shown) return enterHole(true);
  return go('overview', { seconds: 7.2, instant: !!instant });
}
$('enter').addEventListener('click', () => {
  setSound(true);
  enter();
});
$('quiet').addEventListener('click', () => enter());

function openIntro() {
  state.mode = 'intro';
  setMode('intro');
  resetRig();
  const b = $<HTMLButtonElement>('enter');
  b.disabled = false;
  b.firstElementChild!.textContent = 'Enter with sound';
  b.style.setProperty('--load', '0');
  $('quiet').hidden = $('watch').hidden = false;
  if (still || reduced) {
    lens.fade = 0;
    return;
  }
  rig.dist = 1.5;
  animate(lens, { fade: 0, duration: 3200, ease: 'inOutQuad' });
  animate('#intro .line', {
    opacity: [0, 1],
    translateY: [70, 0],
    filter: ['blur(18px)', 'blur(0px)'],
    duration: 2200,
    delay: stagger(240, { start: 900 }),
    ease: 'outExpo',
  });
  animate('#intro .role, #intro .choose', {
    opacity: [0, 1],
    translateY: [20, 0],
    duration: 1400,
    delay: stagger(200, { start: 1900 }),
    ease: 'outQuart',
  });
}

// ---------------------------------------------------------------- every frame
function setSize() {
  const w = innerWidth,
    h = innerHeight,
    ratio = pace.ratio;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(ratio);
  composer.setSize(w, h);
  bloom.setSize((w * ratio) / 2, (h * ratio) / 2);
}
/** Scenes differ in how much they ask of a device, so each finds its own resolution. */
function setPace(kind: string) {
  if (pace.enter(kind)) setSize();
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  setSize();
  controls.box = null;
  camera.aspect = w / h;
  if (surface.ground) surface.ground.camera.aspect = w / h;
  if (inner.on) fitInside();
  chips.forEach((c) => {
    c.w = 0;
  });
  grade.uniforms.uAspect.value = w / h;
  tags.forEach((t) => {
    t.w = 0;
  });
}
addEventListener('resize', () => {
  if (!still) pace.reset(quality.ratio);
  resize();
  blank = true;
});

const m4 = new THREE.Matrix4(),
  spinQ = new THREE.Quaternion(),
  UP = V(0, 1, 0);
function simulate(dt: number) {
  // While reading about a planet, time slows down so it stays in good light.
  const target = wide() || state.mode === 'trail' ? 1 : 0.07,
    { gravity } = realm;
  state.focus += (target - state.focus) * (1 - Math.exp(-dt * 1.6));
  let step =
    state.paused || state.mode === 'intro'
      ? 0
      : light.on
        ? 0 // the ship is so fast that the planets seem to stand still
        : state.mode === 'ship'
          ? dt * RATE * dilation.rate
          : dt * state.speed * state.focus;
  if (drift.on) {
    step = drift.step(dt);
    if (step > 0) gravity.advance(step);
    drift.update(dt, step);
  } else if (step > 0) {
    for (const hit of gravity.advance(step)) {
      if (hit.comet) {
        if (hit.body) impact(hit.comet, hit.body);
        dropComet(hit.comet);
      } else {
        const p = hit.planet;
        if (p.grow < 1) continue;
        impact({ r: p.r }, 'sun');
        gravity.placeOnOrbit(p);
        p.grow = 0;
        animate(p, { grow: 1, duration: 1600, ease: 'outBack' });
        say(`${world(p.key).name} fell into the Sun, so it starts again from its first orbit.`);
      }
    }
    for (const c of [...gravity.comets]) {
      shed(c, Math.min(step, dt)); // its dust keeps to our time, however fast its own runs
      if (!realm.far) tear(c);
    }
  }
  runTraffic(step, dt);
  moveSparks(Math.max(step / dilation.rate, sparks.alive && !state.paused ? dt * 0.25 : 0));
  if (!realm.far) rocks.geometry.attributes.iPos.needsUpdate = true;
  for (const p of gravity.planets) {
    p.pos.set(...p.r);
    p.group.position.copy(p.pos);
    sizeUp(p);
    if (state.mode === p.key) {
      // Turn the world so its places face the visitor, wherever it is on its orbit.
      const want =
        Math.atan2(-p.pos.x, -p.pos.z) -
        (p.ang * Math.PI) / 180 +
        (reduced ? 0 : Math.sin(state.elapsed * 0.09) * 0.1) -
        0.06;
      const off = ((((want - p.spinAngle + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      p.spinAngle += off * (still || film.on ? 1 : 1 - Math.exp(-dt * 1.7));
    } else if (!state.paused) p.spinAngle += dt * p.spin * 3 * Math.min(dilation.rate, 12);
    p.spots.forEach((q, i) => {
      q.w += ((state.mode === p.key && state.hover === i ? 1 : 0) - q.w) * (1 - Math.exp(-dt * 7));
    });
    p.mesh.quaternion.copy(p.tiltQ).multiply(spinQ.setFromAxisAngle(UP, p.spinAngle));
    p.u.uObjToWorld.value.setFromMatrix4(m4.makeRotationFromQuaternion(p.mesh.quaternion));
    gravity.orbitPoints(p, pointsOf(p.line), ORBIT_POINTS);
    p.line.geometry.attributes.position.needsUpdate = true;
    const want = wide()
      ? 0.52
      : roaming()
        ? 0.3 * (1 + ship.glance * (dilation.rate > 1.12 ? 1 : 0))
        : state.mode === p.key
          ? 0
          : 0.12;
    p.line.material.uniforms.uAlpha.value +=
      (want - p.line.material.uniforms.uAlpha.value) * (still ? 1 : 1 - Math.exp(-dt * 2));
  }
  if (!realm.far) {
    sun.update(U.uTime.value);
    moons.update();
    field.update(dt, state.aiming, still || reduced);
  }
  // From far away the camera adds a little fill light, so planets on the near side still read.
  U.uFill.value =
    roaming() || light.on
      ? 0.35
      : wide()
        ? smooth(camera.position.distanceTo(V()), 30, 140)
        : U.uFill.value * Math.exp(-dt * 2);
  U.uPower.value = Math.min(1.5, 0.12 + 0.88 * gravity.sun);
  tint(gravity.sun, U.uTint.value);
  if (realm.far) U.uLight.value.copy(FAR_LIGHT);
  else tint(gravity.sun, U.uLight.value, 0.7).multiply(DAYLIGHT);
  if (!light.on) relativity.update(state.mode === 'ship' && !reduced ? ship.vel : null, dt);
  for (const p of gravity.planets) {
    p.u.uLight.value.copy(U.uLight.value);
    relativity.colour(p.u.uLight.value, p.pos, camera.position);
  }
  relativity.colour(U.uTint.value, ORIGIN, camera.position);
  aged.value = realm.far ? 0 : dilation.change;
}

function frame(dt: number) {
  state.elapsed += dt;
  U.uTime.value = state.elapsed + 40;
  if (light.on) runLight(dt);
  if (!light.on || light.near) simulate(dt);
  if (state.mode === 'ship' && !tunnel.on) flyShip(dt);
  moveCamera(dt);
  rare.update(dt, canRead() && !flight.on && !state.aiming && !document.querySelector('#log:not([hidden])'));
  if (!realm.far && !surface.on)
    scanner.update(
      dt,
      (state.mode === 'overview' || state.mode === 'ship') && !film.on && !drift.on && !flight.on,
      state.mode === 'ship' ? ship.pos : null,
      controlsBox(),
    );
  placeHail();
  if (tunnel.on) tunnel.update(dt);
  else if (!surface.on && !inner.on) {
    gate.group.visible = !drift.on; // the challenge is only about the planets
    const watching = state.mode === 'gate' || (state.mode === 'ship' && ship.near.key === 'gate');
    gate.update(
      still ? 10 : dt,
      waved || realm.far ? CELLS.map(() => true) : log.cells,
      watching,
      camera.position,
      U.uPix.value,
      reduced,
    );
  }
  if (inner.on) {
    insides().pixels = innerHeight * pace.ratio;
    insides().update(dt);
  }
  if (surface.on) {
    const g = underfoot(),
      ease = 1 - Math.exp(-dt * 5);
    rig.yaw += (rig.gy - rig.yaw) * ease;
    rig.pitch += (rig.gp - rig.pitch) * ease;
    g.camera.fov = narrow() ? 54 : 42;
    g.pixels = (innerHeight * pace.ratio) / 2;
    if (walker()) onFoot(dt);
    else g.update(state.elapsed + 20, dt, state.spot, rig, surface.drop, narrow(), still);
    if (film.on) g.camera.clearViewOffset();
    else if (!walker())
      g.camera.setViewOffset(
        innerWidth,
        innerHeight,
        narrow() ? 0 : -0.17 * innerWidth,
        narrow() ? innerHeight * 0.21 : 0,
        innerWidth,
        innerHeight,
      );
    g.camera.updateMatrixWorld();
    g.camera.matrixWorldInverse.copy(g.camera.matrixWorld).invert();
    g.before(renderer, dt);
  }
  U.uPix.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / (innerHeight * pace.ratio);
  U.uScale.value = (innerHeight * pace.ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  bloom.strength = inner.on
    ? 0.5
    : surface.on
      ? (surface.ground?.look?.bloom ?? 0.36)
      : lerp(0.24, 0.55, smooth(camera.position.distanceTo(HOLE.at), 250, 800));
  Object.assign(grade.uniforms.uTime, { value: state.elapsed % 60 });
  grade.uniforms.uFade.value = lens.fade;
  grade.uniforms.uFadeCol.value.copy(lens.color);
  placeTags();
  placeChips();
  placeBubble();
}

/** The lowest resolution was not enough. Drop detail in the distance first, and build the next place with less in it. */
function lighten() {
  pace.strained = false;
  if (!surface.on || quality.choice !== 'auto') return;
  const g = underfoot();
  if (g.detail > 0.4) g.detail *= 0.7;
  else if (g.level === quality.level) quality.ease();
}

let last = 0,
  resized = false,
  blank = false; // a new size clears the canvas, so it needs a picture even when nobody is here
const metronome = new Metronome();
/** Words are open, and nobody is walking or flying behind them. */
const reading = () =>
  (!$('panel').hidden || !!document.querySelector('#log:not([hidden])')) &&
  state.mode !== 'ship' &&
  !(walker() && !foot.reading);
/** Something is under way that would show if it stopped or slowed down. */
const moving = () =>
  film.on ||
  inner.on ||
  drift.on ||
  light.on ||
  flight.on ||
  surface.busy ||
  surface.drop > 0.001 ||
  dive.k > 0 ||
  plunge.k > 0;
function loop(now: number) {
  requestAnimationFrame(loop);
  if (document.hidden || document.body.classList.contains('reading')) {
    last = now;
    return pace.rest();
  }
  const tempo = metronome.now(reading(), moving());
  if (!blank && !metronome.due(tempo, now - last)) {
    if (tempo === 'away') last = now;
    if (tempo !== 'full') pace.rest();
    if (jobs.busy) {
      jobs.tick(); // what is being got ready doesn't have to wait for the next picture
      pace.rest();
    }
    return;
  }
  const raw = (now - last) / 1000;
  last = now;
  blank = false;
  if (film.on) runVoyage(Math.min(raw, 1)); // by the clock, so it stays with the music
  if (resized) {
    resized = false;
    setSize(); // just before drawing, because it clears the picture
  }
  frame(Math.min(raw, 0.05));
  composer.render();
  if (jobs.busy) {
    jobs.tick();
    pace.rest(); // the extra work is ours, not the scene's
  } else if (tempo === 'calm') {
    pace.rest(); // these frames are slow on purpose
  } else if (pace.frame(raw)) resized = true;
  else if (pace.strained) lighten();
}

/** Everything that would otherwise cause a pause later: pictures, shaders, and the six painted worlds. */
async function load() {
  await pictures;
  if (!still)
    await within(
      20000,
      Promise.all([
        painter.compile(gravity.planets.map((p) => paintable(p.key))),
        renderer.compileAsync(scene, camera),
      ]),
    );
  progress();
  const worlds = gravity.planets.map((p) =>
    jobs.add([...painter.paint(paintable(p.key), p.paint, small ? 512 : 1024), progress]),
  );
  if (still) jobs.flush();
  jobs.rate = 2;
  await jobs.pumpUntil(Promise.all(worlds));
  jobs.rate = 1;
  composer.render();
}

readSliders();
setPace('hole');
resize();
const ready = load();
ready.then(() => {
  openIntro();
  if (still) return;
  last = performance.now();
  requestAnimationFrame(loop);
});

addEventListener('reading', (e) => {
  if (!score.on) return;
  if ((e as CustomEvent<boolean>).detail) score.ctx?.suspend();
  else score.ctx?.resume();
});

if (still)
  (window as unknown as { solar: unknown }).solar = {
    startShip,
    flyShip,
    ship,
    dilation,
    relativity,
    drift,
    light,
    startLight,
    leaveLight,
    startDrift,
    startVoyage,
    runVoyage,
    endVoyage,
    film,
    enterHole,
    pluck,
    log,
    inner,
    held,
    go,
    land,
    visitSpot,
    enter,
    frame,
    meet,
    state,
    gravity,
    rig,
    addComet,
    startAim,
    field,
    lens,
    surface,
    ready,
    realm,
    crossOver,
    gate,
    tunnel,
    scenePass,
    rare,
    traffic,
    lost,
    scanner,
    scan,
    followCraft,
    camera,
    byKey,
    draw: () => composer.render(),
    /** How many invalid pixels the scene holds now, before anything hides them. */
    broken: () => {
      const t = composer.readBuffer.width ? new THREE.WebGLRenderTarget(480, 270, { type: THREE.FloatType }) : null,
        px = new Float32Array(480 * 270 * 4);
      if (!t) return -1;
      renderer.setRenderTarget(t);
      renderer.render(scenePass.scene, scenePass.camera);
      renderer.readRenderTargetPixels(t, 0, 0, 480, 270, px);
      renderer.setRenderTarget(null);
      t.dispose();
      return px.reduce((n, v) => n + (Number.isFinite(v) && v < 4096 ? 0 : 1), 0);
    },
    renderer,
    ratio: (r: number) => {
      pace.reset(r);
      resize();
    },
  };
