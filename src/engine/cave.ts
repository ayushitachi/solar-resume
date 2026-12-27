// Kōrero, the world for getting in touch: a still sea inside a cave so big that it has weather. Glow-worms cover the roof
// and the water repeats them. Three lighthouses stand where the Moon shines in. When one of them speaks, a ring of light
// runs out over the water, and the next one answers when it arrives.
import * as THREE from 'three';
import type { Folk } from '../types';
import type { Stand } from './chart';
import { Crowd, type Resident } from './crowd';
import { fern } from './fern';
import { Act, type Cloth, Figures, Rig } from './figure';
import type { Ground } from './ground';
import {
  COLUMN,
  FERN,
  FIRES,
  GROTTO_ROOF,
  GROTTO_THINGS,
  GROTTO_WATER,
  HALO,
  HOLES,
  ISLES,
  LEVEL,
  LIGHTS,
  SHORE,
  THREADS,
  TOOTH,
} from './grotto';
import type { Life } from './life';
import { Mirror } from './mirror';
import { C, V } from './models';
import { curve, type Layout, Realm, type XZ } from './realm';
import { type Aboard, Skiff, Skiffs } from './skiff';

const RIM = 330;
/** Where the lamp sits in a lighthouse one unit tall. */
const LAMP = 0.878;
const TAU = Math.PI * 2;

export function cavern(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    gates = [v2(-72, 74), v2(16, -44), v2(82, 86)];
  return {
    spots: LIGHTS.map((s) => ({ ...s })),
    gates,
    hearts: LIGHTS.map((s) => v2(s.x, s.z)),
    trails: [
      curve([v2(10, 128), v2(-4, 40), gates[0], v2(-66, 20)]),
      curve([v2(-4, 40), gates[1], v2(12, -98)]),
      curve([v2(-4, 40), v2(44, 60), gates[2], v2(104, 46)]),
      curve([v2(-66, 20), v2(-60, -80), v2(-26, -110)]),
      curve([v2(42, -110), v2(96, -70), v2(122, -20)]),
    ],
    views: [
      { eye: v3(12, 11, 136), aim: v3(6, 20, -60) },
      ...LIGHTS.map((s, i) => {
        const a = [0.5, -0.35, -0.5][i];
        return { eye: v3(s.x + Math.sin(a) * 52, 9, s.z + Math.cos(a) * 52), aim: v3(s.x, 19, s.z) };
      }),
    ],
  };
}

// Oilskin, flax and wool, dyed with what grows by the water. The trims are the only warm colours.
const ROBES = ['#9a8b5c', '#74866f', '#55788a', '#a8834a'],
  TRIMS = ['#a85c38', '#3f6c7a', '#c09a58', '#86504a'];
/** The paint on each lighthouse, and the colour of its lamp. */
const PAINT = ['#b0522c', '#3c6f86', '#a03a3c'],
  FLAME = [
    [1, 0.6, 0.24],
    [0.42, 0.74, 1],
    [1, 0.42, 0.4],
  ].map(([r, g, b]) => new THREE.Color(r, g, b));

/** What stands still: which kind, and for each one its place, size, turn, look and how deep it is set into the ground. */
type Stood = { x: number; z: number; size: number; turn: number; cloth: Cloth; sink?: number; gone?: boolean };
/** A boat that somebody else is rowing. */
interface Ferry {
  way: THREE.Vector2[];
  long: number;
  from: number;
  pace: number;
  size: number;
  aboard: Aboard;
}

/** Points of light with a glow round them. Unlike those in life.ts, these can move and look straight at you. */
class Halos {
  private at: THREE.BufferAttribute;
  private tone: THREE.BufferAttribute;
  constructor(ground: Ground, LAND: string, n: number) {
    this.at = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.tone = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
        .setAttribute('aA', this.at)
        .setAttribute('aC', this.tone),
      m = new THREE.Points(
        g,
        ground.material(
          { vertexShader: LAND + HALO.vertexShader, fragmentShader: LAND + HALO.fragmentShader },
          { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
        ),
      );
    m.frustumCulled = false;
    m.renderOrder = 5;
    ground.scene.add(m);
  }
  /** wide: metres from one side of the glow to the other. */
  set(i: number, p: THREE.Vector3, wide: number, c: THREE.Color, bright = 1) {
    this.at.setXYZW(i, p.x, p.y, p.z, wide);
    this.tone.setXYZ(i, c.r * bright, c.g * bright, c.b * bright);
    this.at.needsUpdate = this.tone.needsUpdate = true;
  }
}

export class Cave extends Realm {
  protected override held: Stand = 'raft';
  /** They float, so they need water that is deep enough. */
  protected override unfit(p: XZ) {
    return this.height(p.x, p.z) > LEVEL ? 60 : 0;
  }
  readonly words = {
    found: 'lighthouses',
    touch: 'Drag on the left to steer your boat, and on the right to look around. Push further to go faster.',
    keys: 'Steer your boat with W, A, S and D or the arrows, and hold Shift to go faster. Drag to look around. E steps ashore when an island is close.',
    on: 'Take the boat',
    off: 'Step ashore',
    no: 'Steer closer to an island first.',
  };
  private homes: (XZ & { fire: XZ; turn: number; size: number })[] = [];
  private columns: number[][] = [];
  private still: { figures: Figures; list: Stood[]; floats?: boolean }[] = [];
  private ferns: {
    list: number[][];
    places: THREE.InstancedBufferAttribute;
    geometry: THREE.InstancedBufferGeometry;
  }[] = [];
  private ferries: Ferry[] = [];
  private fleet?: Skiffs;
  private rowers?: Figures;
  private halos?: Halos;
  private lamps: THREE.Vector3[] = LIGHTS.map((s) => V(s.x, s.top * LAMP, s.z));
  private doors: THREE.Vector3[] = [];
  private reach = LIGHTS.map(() => 200);
  private mirror?: Mirror;
  private own?: Skiff;
  private to = new THREE.Vector3();

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const { uniforms, level } = ground;
    uniforms.uBody = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 9999, 0, 0)) };
    uniforms.uLamps = { value: this.lamps.map((p) => new THREE.Vector4(p.x, p.y, p.z, 200)) };
    uniforms.uBeams = { value: LIGHTS.map(() => new THREE.Vector3(1, 0, 0)) };
    uniforms.uLantern = { value: new THREE.Vector4(0, -999, 0, 0) };
    uniforms.uPx ??= { value: 400 };

    const taps = [0, 3, 6][level],
      water = this.put(new THREE.PlaneGeometry(2600, 2600, 12, 12), GROTTO_WATER, taps ? { MIRROR: taps } : {});
    water.renderOrder = 0.5; // before the floor, which is mostly under it
    if (taps) this.mirror = new Mirror(ground.scene, uniforms, water, LEVEL, level > 1 ? 0.5 : 0.4);
    this.stone();
    LIGHTS.forEach((s) => this.solids.put(s.x, s.z, s.top * 0.112, 6));
    this.settleIn();
  }

  private put(
    geometry: THREE.BufferGeometry,
    s: { vertexShader: string; fragmentShader: string },
    defines: Record<string, string | number> = {},
    extra: THREE.ShaderMaterialParameters = {},
    line = false,
  ) {
    const { ground, LAND } = this,
      m = ground.material(
        { vertexShader: LAND + s.vertexShader, fragmentShader: LAND + s.fragmentShader },
        { side: THREE.DoubleSide, ...extra },
        defines,
      ),
      mesh = line ? new THREE.LineSegments(geometry, m) : new THREE.Mesh(geometry, m);
    mesh.frustumCulled = false;
    ground.scene.add(mesh);
    return mesh;
  }
  /** Many copies of one shape, with four numbers for each. */
  private many(g: THREE.BufferGeometry, at: number[][]) {
    const out = new THREE.InstancedBufferGeometry(),
      places = new THREE.InstancedBufferAttribute(new Float32Array(at.flat()), 4);
    out.index = g.index;
    for (const k in g.attributes) out.setAttribute(k, g.attributes[k]);
    out.setAttribute('aA', places);
    out.instanceCount = at.length;
    return { geometry: out, places };
  }

  /** The roof, and the stone between it and the water. */
  private stone() {
    const R = this.R,
      { high, level } = this.ground,
      { gates, trails } = this.plot,
      seg = [90, 150, 250][level];
    this.put(new THREE.PlaneGeometry(2, 2, seg, seg), GROTTO_ROOF).renderOrder = 1;

    /** How far a place is from the moonlight, all the way up to the hole that it comes through. */
    const shaft = (x: number, z: number) =>
      Math.min(
        ...[...LIGHTS.map((s) => ({ ...s, r: SHORE })), ...ISLES].map((s, i) => {
          const dx = HOLES[i].x - s.x,
            dz = HOLES[i].z - s.z,
            t = Math.min(1, Math.max(0, ((x - s.x) * dx + (z - s.z) * dz) / (dx * dx + dz * dz)));
          return Math.hypot(x - s.x - dx * t, z - s.z - dz * t) - s.r;
        }),
      );
    const clear = (x: number, z: number, r: number) =>
      shaft(x, z) > 9 + r &&
      gates.every((g) => Math.hypot(g.x - x, g.y - z) > 16 + r) &&
      trails.every((t) => t.every((q) => Math.hypot(q.x - x, q.y - z) > 9 + r)) &&
      this.columns.every((q) => Math.hypot(q[0] - x, q[1] - z) > 18 + (r + q[2]) * 1.4);
    const grow = (n: number, from: number, reach: number, wide: () => number) => {
      for (let i = 0, k = 0; i < 900 && k < n; i++) {
        const a = R() * TAU,
          far = from + Math.sqrt(R()) * reach,
          r = wide(),
          x = Math.cos(a) * far,
          z = Math.sin(a) * far;
        if (clear(x, z, r)) k = this.columns.push([x, z, r, R() * 50]) && k + 1;
      }
    };
    // A few giants first, and then the rest in what is left.
    grow(5, 60, 230, () => 15 + R() * 6);
    grow(32, 30, 330, () => 5 + R() * R() * 8);
    for (const [x, z, r] of this.columns) this.solids.put(x, z, r * 1.05, 6);
    const tubes = (round: number, long: number) => new THREE.PlaneGeometry(1, 1, round, long).translate(0.5, 0.5, 0);
    this.put(this.many(high ? tubes(48, 64) : tubes(30, 40), this.columns).geometry, COLUMN);

    const teeth: number[][] = [];
    for (let i = 0; i < 500 && teeth.length < (high ? 80 : 40); i++) {
      const x = (R() - 0.5) * 620,
        z = (R() - 0.5) * 620,
        r = 3 + R() * R() * 7;
      if (shaft(x, z) > r && this.columns.every((q) => Math.hypot(q[0] - x, q[1] - z) > r + q[2]))
        teeth.push([x, z, r * (3 + R() * 3.5), r]);
    }
    this.put(this.many(high ? tubes(22, 26) : tubes(12, 12), teeth).geometry, TOOTH);
    this.put(
      this.many(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3)),
        Array.from({ length: [600, 1400, 3400][level] }, () => [(R() - 0.5) * 640, (R() - 0.5) * 640, R() ** 2, R()]),
      ).geometry,
      THREADS,
      {},
      { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      true,
    ).renderOrder = 4;
  }

  /** Decide where people live. */
  private settleIn() {
    const R = this.R;
    ISLES.forEach((s, k) => {
      const n = s.r > 17.5 ? 5 : 4,
        from = R() * TAU,
        fire = FIRES[LIGHTS.length + k];
      for (let i = 0; i < n; i++) {
        const a = from + (i / n) * 5.4,
          far = s.r * (0.56 + R() * 0.06),
          x = s.x + Math.sin(a) * far,
          z = s.z + Math.cos(a) * far;
        this.homes.push({ x, z, fire, turn: Math.atan2(s.x - x, s.z - z) + (R() - 0.5) * 0.3, size: 4.9 + R() * 0.7 });
      }
    });
    for (const f of FIRES) this.solids.put(f.x, f.z, 1.1);
    for (const h of this.homes) this.solids.put(h.x, h.z, 3.1);
  }

  private place(figures: Figures, s: Stood, i: number) {
    const y = super.height(s.x, s.z) - (s.sink ?? 0) * s.size;
    figures.set(i, s.x, y, s.z, s.turn, 0, s.gone ? 0 : s.size, 0);
  }

  /** The top of the water, where there is water. */
  override height(x: number, z: number) {
    return Math.max(LEVEL, super.height(x, z));
  }
  override wet = (x: number, z: number) => super.height(x, z) < LEVEL + 0.15;

  private set(model: string, near: number, list: Stood[], defines: Record<string, string | number>, floats = false) {
    const figures = new Figures(
      this.ground,
      this.LAND,
      model,
      list.map((s) => s.cloth),
      { rig: Rig.Still, near, far: near * 1.7, defines, fragment: 'MATTER' in defines ? GROTTO_THINGS : undefined },
    );
    this.still.push({ figures, list, floats });
    return figures;
  }

  furnish(life: Life) {
    const { R, ground, LAND } = this,
      { high } = ground,
      cloth = (tint: string, trim = tint): Cloth => ({ tint: C(tint), trim: C(trim) }),
      lamp = C('#ffb870');

    this.set(
      'korero-lighthouse',
      150,
      LIGHTS.map((s, i) => ({
        x: s.x,
        z: s.z,
        size: s.top,
        turn: Math.atan2(-s.x, 60 - s.z),
        cloth: { tint: FLAME[i], trim: C(PAINT[i]) },
        sink: 0.006,
      })),
      { MATTER: 1, MOSSY: '1.' },
    );
    this.set(
      'korero-hut',
      40,
      this.homes.map((h) => ({
        ...h,
        cloth: cloth(
          life.pick(['#7a624c', '#8a7058', '#6c6a62', '#92704e']),
          life.pick(['#8a7a52', '#7a6c4a', '#96845a']),
        ),
        sink: 0.03,
      })),
      { MATTER: 2, MOSSY: '1.', LAMPLIT: 'vec3(.41, .44, .80)' },
    );
    this.doors = this.homes.map((h) => {
      const sin = Math.sin(h.turn),
        cos = Math.cos(h.turn);
      return V(h.x + (cos * 0.41 + sin * 0.78) * h.size, 0.44 * h.size, h.z + (cos * 0.78 - sin * 0.41) * h.size);
    });
    this.set(
      'hearth',
      30,
      FIRES.map((f, i) => ({ ...f, size: 1.7, turn: i, cloth: cloth('#3a3f40', '#4a4438'), sink: 0.03 })),
      { DUSTY: '.3' },
    );

    // Fallen blocks along the shores, and stone that is still growing.
    const blocks: Stood[] = [],
      spires: Stood[] = [],
      banks = [...LIGHTS.map((s) => ({ x: s.x, z: s.z, r: SHORE })), ...ISLES];
    for (const s of banks) {
      for (let i = 0, n = high ? 15 : 9; i < n; i++) {
        const a = (i / n) * TAU + R() * 0.3,
          far = s.r + R() * R() * 9 - 1,
          size = 1.2 + R() * R() * 3.4,
          at = { x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far };
        if (this.solids.inside(at.x, at.z, size * 0.6)) continue;
        (i % 5 === 3 ? spires : blocks).push({
          ...at,
          size: i % 5 === 3 ? size * 1.2 : size,
          turn: R() * TAU,
          cloth: cloth('#888888'),
          sink: 0.1,
        });
        this.solids.put(at.x, at.z, size * 0.5, 3.5);
      }
    }
    const loose = [blocks.length, spires.length]; // the ones that a visitor's powers can break
    // More of them stand in the shallows round the columns.
    this.columns.forEach(([x, z, r], i) => {
      for (let k = 0; k < (i < 5 ? 4 : 1); k++) {
        const a = R() * TAU,
          size = 2.5 + R() * 2.5;
        blocks.push({
          x: x + Math.sin(a) * r * 1.02,
          z: z + Math.cos(a) * r * 1.02,
          size,
          turn: R() * TAU,
          cloth: cloth('#888888'),
          sink: 0.2,
        });
      }
    });
    [
      this.set('korero-boulder', 26, blocks, { MATTER: 0, MOSSY: '1.' }),
      this.set('korero-spire', 26, spires, { MATTER: 0, MOSSY: '.5' }),
    ].forEach((figures, k) =>
      [blocks, spires][k].slice(0, loose[k]).forEach((s, i) => {
        const { x, z, size } = s;
        this.props.push({
          x,
          z,
          r: size * 0.45,
          h: size * [0.6, 0.9][k],
          tint: C('#6f7a78'),
          hide: (gone) => {
            s.gone = gone;
            this.place(figures, s, i);
          },
        });
      }),
    );

    this.plant(banks);

    // A string of lamps from each light down to its own shore, on both sides of the door.
    LIGHTS.forEach((s, i) => {
      for (const k of [-1, 1]) {
        const a = Math.atan2(-s.x, 60 - s.z) + k * 0.8,
          sin = Math.sin(a),
          cos = Math.cos(a);
        life.cord(
          V(s.x + sin * s.top * 0.08, s.top * 0.81, s.z + cos * s.top * 0.08),
          V(s.x + sin * 24, 3.2, s.z + cos * 24),
          5,
          11,
          (p) => {
            life.hang(p, 0.5);
            life.light(p.x, p.y - 0.6, p.z, 1.5, C(['#ffd6a0', '#a8dcff', '#ffb8a4'][i]));
          },
        );
      }
    });
    for (const f of FIRES) {
      life.light(f.x, 0.7, f.z, -4.6, C('#ffa860'), 0);
      life.light(f.x, 0.8, f.z, 6, C('#ffc48a'), 0);
    }

    // One small flame for every message that is on its way.
    const bowls: Stood[] = [];
    for (let i = 0; i < 400 && bowls.length < life.n(64); i++) {
      const a = R() * TAU,
        far = 24 + Math.sqrt(R()) * 230,
        x = Math.cos(a) * far,
        z = Math.sin(a) * far;
      if (this.away(x, z, 7) && !this.solids.inside(x, z, 3))
        bowls.push({
          x,
          z,
          size: 1 + R() * 0.5,
          turn: R() * TAU,
          cloth: cloth(life.pick(['#7a5236', '#8a6a48']), '#c88a4a'),
        });
    }
    this.set('korero-floater', 24, bowls, { MATTER: 2, MOSSY: '0.' }, true);
    for (const b of bowls) life.light(b.x, LEVEL + 0.35 * b.size, b.z, 1.7, lamp);

    this.launch(life);
    this.halos = new Halos(ground, LAND, LIGHTS.length + 1 + this.ferries.length + this.homes.length);
    life.birds(12, -96, -8, 16, 50, 1.3, C('#8a8f90'));
    life.birds(12, 112, 14, 16, 48, 1.3, C('#8a8f90'));
  }

  /** Is this far enough from every shore? */
  private away(x: number, z: number, room: number) {
    return (
      LIGHTS.every((s) => Math.hypot(s.x - x, s.z - z) > SHORE + room) &&
      ISLES.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + room)
    );
  }

  /** Ferns wherever the Moon reaches and nobody walks. */
  private plant(banks: (XZ & { r: number })[]) {
    const R = this.R,
      { level } = this.ground,
      small: number[][] = [],
      tall: number[][] = [];
    for (const s of banks) {
      for (let i = 0, n = [10, 28, 64][level]; i < n; i++) {
        const a = R() * TAU,
          far = s.r * Math.sqrt(0.18 + 0.72 * R()),
          x = s.x + Math.sin(a) * far,
          z = s.z + Math.cos(a) * far;
        if (this.solids.inside(x, z, 0.7) || FIRES.some((f) => Math.hypot(f.x - x, f.z - z) < 5)) continue;
        small.push([x, z, R() * TAU, 1 + R() * R() * 1.5]);
      }
      for (let i = 0, k = 0; i < 40 && k < 3; i++) {
        const a = R() * TAU,
          far = s.r * (0.72 + R() * 0.16),
          x = s.x + Math.sin(a) * far,
          z = s.z + Math.cos(a) * far;
        if (this.solids.inside(x, z, 2)) continue;
        k = tall.push([x, z, R() * TAU, 0.85 + R() * 0.5]) && k + 1;
        this.solids.put(x, z, 0.5);
      }
    }
    for (const [shape, list] of [
      [fern(level > 1 ? 11 : 8, level > 1 ? 13 : 8, 1, 0), small],
      [fern(level > 1 ? 24 : 13, level > 1 ? 24 : 12, 2.9, 3.8), tall],
    ] as const) {
      const { geometry, places } = this.many(shape, list),
        mesh = this.put(geometry, FERN);
      places.setUsage(THREE.DynamicDrawUsage);
      this.ground.shadows?.cast(mesh as THREE.Mesh);
      this.ferns.push({ list, geometry, places });
    }
  }

  /** Boats that go round between the islands, each with somebody at the oar. */
  private launch(life: Life) {
    const { R, ground, LAND } = this,
      hulls: Cloth[] = [],
      crew: Cloth[] = [];
    for (let i = 0; i < 600 && this.ferries.length < life.n(18); i++) {
      const x = (R() - 0.5) * 420,
        z = (R() - 0.5) * 420,
        a = 20 + R() * 45,
        b = 20 + R() * 45,
        turn = R() * TAU,
        way = Array.from({ length: 61 }, (_, k) => {
          const t = (k / 60) * TAU * (i % 2 ? 1 : -1),
            u = Math.cos(t) * a,
            v = Math.sin(t) * b + Math.sin(t * 2) * a * 0.18;
          return new THREE.Vector2(
            x + u * Math.cos(turn) - v * Math.sin(turn),
            z + u * Math.sin(turn) + v * Math.cos(turn),
          );
        });
      if (!way.every((p) => this.away(p.x, p.y, 13) && !this.solids.inside(p.x, p.y, 5))) continue;
      this.ferries.push({
        way,
        long: way.reduce((s, p, k) => s + (k ? p.distanceTo(way[k - 1]) : 0), 0),
        from: R(),
        pace: 2.6 + R() * 1.6,
        size: 4.6 + R() * 0.9,
        aboard: { lamp: V(), helm: V() },
      });
      hulls.push({ tint: C(life.pick(['#54402f', '#4a4a42', '#5f4632'])), trim: C(life.pick(TRIMS)) });
      crew.push({ tint: C(life.pick(ROBES)), trim: C(life.pick(TRIMS)) });
    }
    this.fleet = new Skiffs(ground, LAND, hulls, 40);
    this.rowers = new Figures(ground, LAND, 'korero-pilot', crew);
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 84 : 38); i++) {
      const h = this.homes[i % this.homes.length],
        { fire } = h,
        isle = ISLES.find((s) => s.x === fire.x && s.z === fire.z)!,
        a = R() * TAU,
        b = R() * TAU,
        edge = isle.r * (0.78 + R() * 0.1),
        rest = 2.8 + R() * 0.8;
      people.push({
        home: { x: h.x + Math.sin(h.turn) * 4.6, z: h.z + Math.cos(h.turn) * 4.6 },
        work: {
          x: fire.x + Math.sin(a) * edge,
          z: fire.z + Math.cos(a) * edge,
          see: { x: fire.x + Math.sin(a) * 99, z: fire.z + Math.cos(a) * 99 },
        },
        rest: { x: fire.x + Math.sin(b) * rest, z: fire.z + Math.cos(b) * rest, see: fire },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['korero-keeper', 'korero-pilot'],
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) => {
        const s = LIGHTS[f.at ?? i % 3],
          a = Math.atan2(-s.x, 60 - s.z);
        return { x: s.x + Math.sin(a + 0.2) * 14.4, z: s.z + Math.cos(a + 0.2) * 14.4, face: a };
      }),
      people,
    });
    this.own = new Skiff(this, ground, this.LAND);
    this.own.blocked = (x, z) => super.height(x, z) > LEVEL - 1.1;
    this.ride = this.own;
  }

  override update(dt: number, eye: THREE.Vector3) {
    super.update(dt, eye);
    this.sweep(dt);
    this.row();
    this.shine();
    const time = this.ground.uniforms.uTime.value as number;
    for (const { figures, list, floats } of this.still) {
      if (floats)
        list.forEach((s, i) =>
          figures.set(i, s.x, LEVEL + Math.sin(time * 0.9 + i) * 0.03, s.z, s.turn + time * 0.03, 0, s.size, 0),
        );
      figures.send();
    }
    // Only the ferns that are close, and not behind the camera.
    const e = this.ground.camera.matrixWorld.elements,
      far = 130 * this.ground.detail;
    this.ferns.forEach(({ list, places, geometry }, k) => {
      let n = 0;
      for (const f of list) {
        const dx = f[0] - eye.x,
          dz = f[1] - eye.z,
          d = Math.hypot(dx, dz);
        if (d > far * (k ? 3 : 1) || (d > 18 && dx * e[8] + dz * e[10] > 0)) continue;
        places.setXYZW(n++, f[0], f[1], f[2], f[3]);
      }
      geometry.instanceCount = n;
      places.needsUpdate = true;
    });
  }

  /** Turn the three beams. Each one stops at the first column it meets. */
  private sweep(dt: number) {
    const { uniforms } = this.ground,
      time = uniforms.uTime.value as number;
    this.lamps.forEach((p, i) => {
      const a = -time * (0.2 + i * 0.03) - i * 2.1 - 0.6,
        d = (uniforms.uBeams.value as THREE.Vector3[])[i].set(Math.cos(a), -0.05, -Math.sin(a)).normalize();
      let free = 260;
      for (const [x, z, r] of this.columns) {
        const dx = x - p.x,
          dz = z - p.z,
          s = dx * d.x + dz * d.z,
          off = Math.abs(dx * d.z - dz * d.x),
          wide = r * 0.62;
        if (s > 0 && off < wide) free = Math.min(free, s - Math.sqrt(wide * wide - off * off));
      }
      this.reach[i] = dt ? Math.min(free + 6, this.reach[i] + dt * 160) : free;
      (uniforms.uLamps.value as THREE.Vector4[])[i].set(p.x, p.y, p.z, this.reach[i]);
    });
  }

  /** Move the other boats along, and out of the way of the visitor's. */
  private row() {
    const { guest, room } = this.crowd,
      time = this.ground.uniforms.uTime.value as number;
    this.ferries.forEach((f, i) => {
      const n = f.way.length - 1,
        k = (((time * f.pace) / f.long + f.from) % 1) * n,
        j = Math.min(n - 1, Math.floor(k)),
        t = k - j,
        a = f.way[j],
        b = f.way[j + 1],
        c = f.way[((j + 1) % n) + 1],
        turn = Math.atan2((b.x - a.x) * (1 - t) + (c.x - b.x) * t, (b.y - a.y) * (1 - t) + (c.y - b.y) * t);
      let x = a.x + (b.x - a.x) * t,
        z = a.y + (b.y - a.y) * t;
      const dx = x - guest.x,
        dz = z - guest.z,
        d = Math.hypot(dx, dz) || 1,
        push = room ? Math.max(0, room + 6 - d) ** 2 / (room + 6) : 0;
      x += (dx / d) * push;
      z += (dz / d) * push;
      this.fleet!.set(i, x, z, turn, f.size, 0, 0, f.aboard);
      const { helm } = f.aboard;
      this.rowers!.set(i, helm.x, helm.y, helm.z, turn, Act.Scull, f.size * 0.414, 0);
    });
    this.fleet!.send();
    this.rowers!.send();
  }

  /** The visitor's lantern, and the glow round every lamp. */
  private shine() {
    const { ground, halos, to } = this,
      { walker, camera, uniforms } = ground,
      own = this.own!,
      flame = C('#ffb870');
    if (walker) {
      const { at, turn } = walker,
        lantern = uniforms.uLantern.value as THREE.Vector4;
      if (walker.riding)
        lantern.set(own.seat.x - Math.sin(turn) * 1.6, own.seat.y + 3.4, own.seat.z - Math.cos(turn) * 1.6, 2.2);
      else lantern.set(at.x - Math.sin(turn) * 0.9, at.y + 2.9, at.z - Math.cos(turn) * 0.9, 1.3);
    }
    let n = 0;
    this.lamps.forEach((p, i) => {
      const d = (uniforms.uBeams.value as THREE.Vector3[])[i],
        look = Math.max(0, to.copy(camera.position).sub(p).normalize().dot(d)); // brightest when it turns this way
      halos!.set(n++, p, 10 + 34 * look ** 8, FLAME[i], 0.8 + 2.4 * look ** 12);
    });
    halos!.set(n++, own.lamp, 3.4, flame);
    for (const f of this.ferries) halos!.set(n++, f.aboard.lamp, 3, flame);
    for (const p of this.doors) halos!.set(n++, p, 2.6, flame, 0.8);
  }

  override prepare(renderer: THREE.WebGLRenderer) {
    this.mirror?.draw(renderer, this.ground.camera);
  }
  override dispose() {
    super.dispose();
    this.mirror?.dispose();
  }

  override bake(renderer: THREE.WebGLRenderer) {
    return [
      ...super.bake(renderer),
      () => {
        for (const { figures, list, floats } of this.still)
          if (!floats) list.forEach((s, i) => this.place(figures, s, i));
        LIGHTS.forEach((s, i) => (this.lamps[i].y = super.height(s.x, s.z) + s.top * (LAMP - 0.006)));
        this.homes.forEach((h, i) => (this.doors[i].y = super.height(h.x, h.z) + 0.41 * h.size));
      },
    ];
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#07202a';
    c.fillRect(0, 0, size, size);
    const disc = (p: XZ, r: number, tone: string) => {
      c.fillStyle = tone;
      c.beginPath();
      c.arc(at(p.x), at(p.z), at(r) - at(0), 0, 7);
      c.fill();
    };
    for (const [x, z, r] of this.columns) disc({ x, z }, r, '#1b3a42');
    LIGHTS.forEach((s, i) => {
      disc(s, 46, ['#3a3326', '#1d3c52', '#40303a'][i]);
      disc(s, SHORE, '#5d7a52');
    });
    ISLES.forEach((s) => disc(s, s.r, '#4f6a4a'));
  }
}
