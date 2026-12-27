// Srishti, the world of projects: a sea that pours into a round abyss. Whatever is made here begins down there as a drop,
// and rises. Four great drops hang over the edge, each with a small world inside. Further out, three heavy worlds float
// over the water and dent it with their weight, because that project is this page and its gravity.
import * as THREE from 'three';
import type { Folk } from '../types';
import { DISK, DROP, FALLS, HEAVY_WORLD, MIST, RISING, SPRAY, WELL } from './abyss';
import { Charts } from './chart';
import { Crowd, type Resident } from './crowd';
import { Act, type Cloth, Figures, Rig } from './figure';
import type { Ground } from './ground';
import { BILGE, dhow, diya, EMBLEM, HELM, hut, inside, raft, sails, vallam } from './harbour';
import { Fleet } from './joinery';
import type { Life } from './life';
import { C, V } from './models';
import { ABYSS, CRAGS, DECK, HEAVY, RAFTS, tide, WIDE } from './ocean';
import { curve, type Layout, Realm, smooth, type XZ } from './realm';
import { Boat } from './sail';

const RIM = 390;
const HANG = 27; // height of the middle of a great drop
const BIG = 12.5;
const SHIP = 1.15, // how much larger the ship is than it was drawn
  HUT = 1.22,
  CANOE = 1.25,
  DRY = 0.1 + BILGE * CANOE; // where someone in a canoe stands, above the water

export function water(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    drops = [0.62, 2.08, 3.7, 5.35].map((a) => ({
      x: ABYSS.x + Math.sin(a) * (ABYSS.r + 34),
      z: ABYSS.z + Math.cos(a) * (ABYSS.r + 34),
      top: HANG + BIG,
    })),
    round = Array.from({ length: 9 }, (_, i) => {
      const a = 0.15 + (i / 8) * 5.9;
      return v2(ABYSS.x + Math.sin(a) * (ABYSS.r + 52), ABYSS.z + Math.cos(a) * (ABYSS.r + 52));
    }),
    spots = [...drops, ...HEAVY.map((h) => ({ ...h, top: 13 }))],
    gates = [v2(8, 12), v2(98, 92)];
  return {
    spots,
    gates,
    hearts: [v2(ABYSS.x, ABYSS.z), v2(210, 106)],
    trails: [
      curve([gates[0], ...round]),
      curve([gates[1], v2(182, 92), v2(206, 124), v2(262, 92), v2(286, 168)]),
      curve([gates[0], v2(40, 60), gates[1]]),
      curve([gates[0], v2(-40, 70), v2(-120, 100), v2(-200, 60), v2(-190, -80), round[7]]),
    ],
    views: [
      { eye: v3(16, 34, 16), aim: v3(4, 6, -120) },
      ...spots.map((s, i) => {
        const a = i < 4 ? Math.atan2(s.x - ABYSS.x, s.z - ABYSS.z) + 0.5 : 0.4;
        return {
          eye: v3(s.x + Math.sin(a) * 42, i < 4 ? 17 : 14, s.z + Math.cos(a) * 42),
          aim: v3(s.x, i < 4 ? HANG - 3 : 2, s.z),
        };
      }),
    ],
  };
}

// Oilskin, tar, undyed wool and the reds and blues of old sailcloth.
const ROBES = ['#a8a288', '#c2a468', '#7d909c', '#66737c', '#b57a58', '#c4baa4', '#86999a'],
  TRIMS = ['#b9b2a2', '#a3532f', '#3f5463', '#d2c8b4', '#7a6a52'];
const WOOD = ['#8a6a4a', '#7a604a', '#97795a', '#6c5847'];

/** Where each whale comes up, where it heads, how long it is, and when. */
const WHALES = [
  [-120, -20, -60, -60, 24, 0.8],
  [40, 60, 20, 110, 19, 0.28],
  [-60, 170, 30, 190, 28, 0.52],
  [170, -120, 220, -60, 25, 0.1],
];
/** A fishing canoe on its round. */
interface Canoe {
  x: number;
  z: number;
  a: number;
  b: number;
  turn: number;
  phase: number;
  speed: number;
  fleet: Fleet;
  i: number;
}

export class Sea extends Realm {
  readonly words = {
    found: 'landmarks',
    touch: 'Drag on the left to steer your ship, and on the right to look around. Push further for full sail.',
    keys: 'Steer your ship with W, A, S and D or the arrows, and hold Shift for full sail. Drag to look around, or click where you want to go. E steps ashore when a village is close.',
    on: 'Sail the ship',
    off: 'Step ashore',
    no: 'Sail closer to a village first.',
  };
  private homes: (XZ & { raft: number })[] = [];
  private canoes: Canoe[] = [];
  private crew?: Figures;
  private pods?: Figures;
  private still: Figures[] = [];
  private wheel?: Fleet;
  private waiting?: Fleet;
  private charts?: Charts;
  private clock = 0;
  private ship!: { fleet: Fleet; at: THREE.Matrix4; go: { value: number }; where: THREE.Vector4 };

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    Object.assign(ground.uniforms, {
      uBody: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 9999, 0, 0)) },
      uWhale: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 9999, 0, 1)) },
      uShip: { value: new THREE.Vector4() },
      uGo: { value: 0 },
      uPx: { value: 400 },
    });
    const add = (
      g: THREE.BufferGeometry,
      s: { vertex: string; fragment: string },
      extra: THREE.ShaderMaterialParameters = {},
      own: Record<string, THREE.IUniform> = {},
      points = false,
    ) => {
      const m = ground.material({ vertexShader: LAND + s.vertex, fragmentShader: LAND + s.fragment }, extra);
      m.uniforms = { ...ground.uniforms, ...own };
      const mesh = points ? new THREE.Points(g, m) : new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      return mesh;
    };
    // Things you can see through, with their brightness already counted in.
    const clear: THREE.ShaderMaterialParameters = {
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    };
    const copies = (shape: THREE.BufferGeometry, own: Record<string, number[]>, n: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = shape.index;
      for (const k of ['position', 'normal']) g.setAttribute(k, shape.attributes[k]);
      for (const k in own) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(own[k]), 4));
      g.instanceCount = n;
      return g;
    };
    const falls = new THREE.PlaneGeometry(1, 1, ground.high ? 220 : 110, ground.high ? 48 : 26);
    add(falls.translate(0.5, 0.5, 0).scale(6.28319, 1, 1), FALLS, { side: THREE.DoubleSide });
    add(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), WELL, { side: THREE.DoubleSide });
    const globe = new THREE.SphereGeometry(1, 64, 44),
      { spots } = this.plot;
    spots.forEach((s, i) => {
      if (i < 4) {
        const m = add(globe, DROP, clear, { uTone: { value: i * 0.31 } });
        m.position.set(s.x, HANG, s.z);
        m.scale.set(BIG, BIG * 1.04, BIG);
        m.renderOrder = 6;
      } else {
        const m = add(globe, HEAVY_WORLD, {}, { uTone: { value: i - 4 } });
        m.position.set(s.x, 3.5, s.z);
        m.scale.setScalar([8.5, 5.4, 7.5][i - 4]);
        ground.shadows?.cast(m as THREE.Mesh);
        this.solids.put(s.x, s.z, 9, 8);
        if (i === 5) {
          const d = add(new THREE.RingGeometry(1.25, 2.7, 96, 6), DISK, { ...clear, side: THREE.DoubleSide });
          d.position.copy(m.position);
          d.scale.setScalar(5.4);
          d.rotation.set(-Math.PI / 2 + 0.26, 0.16, 0);
          d.renderOrder = 5;
        }
      }
    });
    // Small drops go up from the abyss without end, and some of them gather into the great ones.
    const many = ground.high ? 150 : 70,
      own: number[] = [],
      where: number[] = [];
    for (let i = 0; i < many; i++) {
      const a = R() * 6.283,
        far = Math.sqrt(R()) * (ABYSS.r - 22),
        s = spots[i % 4],
        fed = i < many * 0.45;
      own.push(fed ? 0.12 + R() * 0.3 : 0.22 + R() ** 3 * 1.15, R(), R(), R());
      if (fed) where.push(s.x, HANG, s.z, 1);
      else where.push(ABYSS.x + Math.cos(a) * far, 0, ABYSS.z + Math.sin(a) * far, 0);
    }
    add(copies(new THREE.SphereGeometry(1, 14, 10), { aS: own, aO: where }, many), RISING);
    const cards: number[] = [];
    for (let i = 0; i < (ground.high ? 46 : 20); i++) cards.push(0, R(), R(), R());
    for (let i = 0; i < (ground.high ? 34 : 14); i++) cards.push(1, R(), R(), R());
    for (let i = 0; i < 20; i++) cards.push(2, ((i % 4) + 0.5) / 4, R(), R());
    add(copies(new THREE.PlaneGeometry(2, 2), { aS: cards }, cards.length / 4), MIST, clear).renderOrder = 7;
    const drops = Array.from({ length: (ground.high ? 520 : 200) * 4 }, () => R());
    add(
      new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((drops.length / 4) * 3), 3))
        .setAttribute('aS', new THREE.Float32BufferAttribute(drops, 4)),
      SPRAY,
      clear,
      {},
      true,
    ).renderOrder = 8;
    RAFTS.forEach((f, raft) => {
      this.solids.put(f.x, f.z, 1.3);
      this.bounds.put(f.x, f.z, f.r, 9);
      const n = Math.round(f.r / 3.9);
      for (let i = 0; i < n; i++) {
        // Huts stand in a ring, with a gap where boats come in.
        const a = 0.75 + ((i + 0.5) / n) * 4.8;
        this.homes.push({ x: f.x + Math.sin(a) * f.r * 0.66, z: f.z + Math.cos(a) * f.r * 0.66, raft });
      }
    });
    for (const { x, z } of this.sails) {
      this.solids.put(x, z, 4);
      this.bounds.put(x, z, 6, 9);
    }
    for (const h of this.homes) {
      const f = RAFTS[h.raft],
        a = Math.atan2(h.x - f.x, h.z - f.z);
      for (const k of [-2.1, 0, 2.1]) this.solids.put(h.x + Math.sin(a) * k, h.z + Math.cos(a) * k, 2.5);
    }
  }

  override height(x: number, z: number): number {
    return tide(x, z, this.ground.uniforms.uTime.value);
  }
  private raftAt(x: number, z: number) {
    return RAFTS.some((f) => Math.hypot(f.x - x, f.z - z) < f.r - 0.4);
  }
  override stand(x: number, z: number) {
    return this.raftAt(x, z) ? DECK : this.height(x, z) + DRY;
  }
  override floor(x: number, z: number) {
    return this.stand(x, z);
  }
  override wet = (x: number, z: number) => !this.raftAt(x, z);
  /** The sea never keeps still, so there is nothing to copy. */
  override bake() {
    return [() => this.crowd.place()];
  }

  /** Beyond a drop, looking back at it over the edge. In front of a heavy world. */
  override stop(landmark: number): XZ {
    const s = this.plot.spots[landmark];
    if (landmark > 3) {
      const a = Math.atan2(-s.x, -s.z) + 0.12;
      return { x: s.x + Math.sin(a) * 48, z: s.z + Math.cos(a) * 48 };
    }
    const a = Math.atan2(s.x - ABYSS.x, s.z - ABYSS.z) - (landmark ? 0 : 0.9); // a village lies behind the first
    return { x: s.x + Math.sin(a) * 47, z: s.z + Math.cos(a) * 47 };
  }
  /** Where the charts float: ahead of a visitor who has stopped, and to the right. */
  private get sails(): XZ[] {
    return this.plot.spots.flatMap((s, i) => {
      if (!this.ground.charts[i]) return [];
      const from = this.stop(i),
        d = Math.hypot(s.x - from.x, s.z - from.z),
        x = (s.x - from.x) / d,
        z = (s.z - from.z) / d;
      return [{ x: from.x + x * 20 - z * 11.5, z: from.z + z * 20 + x * 11.5 }];
    });
  }

  furnish(life: Life) {
    const { R, ground, LAND } = this,
      { spots } = this.plot,
      fine = ground.high ? 1 : 0.6,
      look = (tint: string, trim: string): Cloth => ({ tint: C(tint), trim: C(trim) }),
      wood = (trim = '#8f4a2c') => look(life.pick(WOOD), trim);
    for (const f of RAFTS) {
      new Fleet(ground, LAND, raft(f.r, DECK, fine), [look('#8d8271', '#94492a')]).set(0, f.x, 0, f.z, 0);
      life.fire(f.x, f.z, DECK + 0.62, 4);
    }
    const huts = new Fleet(
      ground,
      LAND,
      hut(fine),
      this.homes.map(() =>
        look(life.pick(['#c4b28c', '#ab9c84', '#d0bf98']), life.pick(['#8f4a2c', '#4d6670', '#a08a5c'])),
      ),
    );
    this.homes.forEach((h, i) => {
      const f = RAFTS[h.raft];
      huts.set(i, h.x, DECK, h.z, Math.atan2(f.x - h.x, f.z - h.z), 0, 0, HUT);
    });
    // What each drop holds, on an island of its own.
    const grass = spots.slice(0, 4).map(() => look('#6f6a62', '#5d6a3a')),
      isles = new Figures(ground, LAND, 'srishti-islet', grass, {
        rig: Rig.Still,
        near: 90,
        defines: { DUSTY: '0.', WEAVE: '2.4', ROUGH: '1.6' },
      });
    [0, 1, 2, 3].forEach((i) => {
      const s = spots[i],
        turn = Math.atan2(s.x - ABYSS.x, s.z - ABYSS.z) + 0.35,
        y = HANG - 2.9;
      isles.set(i, s.x, y, s.z, turn + i, 0, 7.4, 0);
      new Fleet(ground, LAND, inside(i, fine), [
        look(i === 1 ? '#7a5c42' : '#a08a70', i === 3 ? '#c9bfae' : '#9a4a2a'),
      ]).set(0, s.x, y + 0.25, s.z, turn);
    });
    this.wheel = new Fleet(ground, LAND, sails(fine), [look('#cfc4ae', '#9a4a2a')]);
    const rocks = new Figures(
      ground,
      LAND,
      'srishti-crag',
      CRAGS.map(() => look('#474a4b', '#5a5c5a')),
      { rig: Rig.Still, near: 120, defines: { DUSTY: '0.', WEAVE: '2.', ROUGH: '2.2' } },
    );
    CRAGS.forEach((c, i) => rocks.set(i, c.x, -9.5, c.z, i * 2.4, 0, c.tall, 0));
    this.still = [isles, rocks];

    this.charts = new Charts(
      ground,
      LAND,
      this.sails,
      ground.charts.filter((c) => c !== undefined),
    );

    // Fishing canoes, each on its own round, with someone at the back.
    const rounds: Omit<Canoe, 'fleet' | 'i'>[] = [];
    for (let i = 0, n = life.n(34); i < n * 3 && rounds.length < n; i++) {
      const c = {
        x: (R() - 0.5) * 620,
        z: (R() - 0.5) * 620,
        a: 24 + R() * 34,
        b: 14 + R() * 20,
        turn: R() * 6.283,
        phase: R() * 6.283,
        speed: (R() < 0.5 ? -1 : 1) * (1.7 + R() * 1.3),
      };
      const free = Array.from({ length: 16 }, (_, k) => this.round(c, (k / 16) * 6.283)).every(
        (p) =>
          Math.hypot(p.x, p.z) < RIM - 8 &&
          Math.hypot(p.x - ABYSS.x, p.z - ABYSS.z) > ABYSS.r + 44 &&
          !RAFTS.some((f) => Math.hypot(p.x - f.x, p.z - f.z) < f.r + 9) &&
          !HEAVY.some((h) => Math.hypot(p.x - h.x, p.z - h.z) < 46) &&
          !this.sails.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < 13),
      );
      if (free) rounds.push(c);
    }
    const paints = ['#4d6670', '#94492a', '#b0a58e', '#39464e'],
      boats = new Fleet(
        ground,
        LAND,
        vallam(true, fine * 0.9),
        rounds.map(() => ({
          tint: C(life.pick(['#a99f8c', '#8f7f6c', '#9b6a4c', '#7f8a8c'])),
          trim: C(life.pick(paints)),
        })),
      );
    this.canoes = rounds.map((c, i) => ({ ...c, fleet: boats, i }));
    this.crew = new Figures(
      ground,
      LAND,
      'srishti-fisher',
      rounds.map(() => life.dress(ROBES, TRIMS) as Cloth),
      { defines: { DUSTY: '.12' } },
    );
    // Those who have something to say wait in a canoe of their own.
    this.waiting = new Fleet(
      ground,
      LAND,
      vallam(false, fine),
      this.speakers.map((_, i) => wood(paints[i % 4])),
    );

    // A lamp is set on the water for everything new.
    const around = [...RAFTS, ...spots.slice(0, 4).map((s) => ({ ...s, r: 5 }))],
      lamps: XZ[] = [];
    for (let i = 0; i < life.n(300); i++) {
      const s = life.pick(around),
        a = R() * 6.283,
        r = s.r + 3 + R() ** 1.7 * 30,
        p = { x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r };
      if (
        Math.hypot(p.x - ABYSS.x, p.z - ABYSS.z) > ABYSS.r + 20 &&
        !RAFTS.some((f) => Math.hypot(p.x - f.x, p.z - f.z) < f.r + 1.6)
      )
        lamps.push(p);
    }
    const lit = new Fleet(
      ground,
      LAND,
      diya(),
      lamps.map(() => look('#8a4a26', '#8a4a26')),
      { defines: { AFLOAT: 1 }, shadow: false },
    );
    lamps.forEach((p, i) => {
      lit.set(i, p.x, 0.02, p.z, R() * 6, 0, 0, 0.8);
      life.light(p.x, 0.45, p.z, 1.5, C('#ffbe86'), 0);
    });
    this.pods = new Figures(
      ground,
      LAND,
      'srishti-whale',
      WHALES.map(() => look('#2c3337', '#a9b0ae')),
      { rig: Rig.Still, near: 120, defines: { TIPPED: 1, DUSTY: '0.', WEAVE: '3.', ROUGH: '.8' } },
    );
    life.birds(12, -60, 20, 40, 18, 1.5, C('#c9ccca'));
    life.birds(10, 110, 0, 40, 18, 1.5, C('#c9ccca'));

    // The visitor's own ship.
    const at = new THREE.Matrix4(),
      go = ground.uniforms.uGo as { value: number },
      where = ground.uniforms.uShip.value as THREE.Vector4;
    this.ship = {
      fleet: new Fleet(ground, LAND, dhow(fine), [look('#a88560', '#dcc49c')], { defines: { EMBLEM } }),
      at,
      go,
      where,
    };
  }
  /** Where a canoe is at one point of its round. */
  private round(c: Pick<Canoe, 'x' | 'z' | 'a' | 'b' | 'turn'>, k: number) {
    const p = Math.cos(k) * c.a,
      q = Math.sin(k) * c.b;
    return {
      x: c.x + p * Math.cos(c.turn) + q * Math.sin(c.turn),
      z: c.z - p * Math.sin(c.turn) + q * Math.cos(c.turn),
    };
  }

  /** Where the speakers float, on the side a visitor comes from. */
  private get speakers() {
    const { spots } = this.plot;
    return (this.ground.folk ?? []).map((f) => {
      const k = f.at ?? 0,
        s = spots[k],
        a = k < 4 ? Math.atan2(s.x - ABYSS.x, s.z - ABYSS.z) + 0.75 : Math.atan2(-s.x, -s.z) + 0.6,
        far = k < 4 ? 15 : 30;
      return { x: s.x + Math.sin(a) * far, z: s.z + Math.cos(a) * far, face: a };
    });
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 66 : 30); i++) {
      const h = this.homes[i % this.homes.length],
        f = RAFTS[h.raft],
        door = Math.atan2(f.x - h.x, f.z - h.z),
        // They fish and mend nets at the edge, between the huts and where boats come in.
        a = i % 3 ? (R() - 0.5) * 1.1 : 0.75 + (Math.floor(R() * 5) / 5) * 4.8,
        b = R() * 6.283,
        edge = f.r * 0.9;
      people.push({
        home: { x: h.x + Math.sin(door) * 5.2, z: h.z + Math.cos(door) * 5.2 },
        work: {
          x: f.x + Math.sin(a) * edge,
          z: f.z + Math.cos(a) * edge,
          see: { x: f.x + Math.sin(a) * 99, z: f.z + Math.cos(a) * 99 },
        },
        rest: { x: f.x + Math.sin(b) * 2.7, z: f.z + Math.cos(b) * 2.7, see: f },
      });
    }
    const { speakers } = this;
    speakers.forEach((s) => this.bounds.put(s.x, s.z, 8, 9));
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['srishti-mariner', 'srishti-fisher'],
      robes: ROBES,
      trims: TRIMS,
      speakers,
      people,
    });
    const { fleet, at, go, where } = this.ship,
      turned = new THREE.Euler(0, 0, 0, 'YXZ'),
      spin = new THREE.Quaternion(),
      size = new THREE.Vector3().setScalar(SHIP);
    const boat = new Boat(this, ground, this.LAND, {
      craft: {
        go,
        set: (x, y, z, turn, pitch, roll) => {
          fleet.set(0, x, y, z, turn, pitch, roll, SHIP, go.value);
          where.set(x, y, z, turn);
          at.compose(V(x, y, z), spin.setFromEuler(turned.set(pitch, turn, roll)), size);
        },
        at: (p, out) => out.copy(p).applyMatrix4(at),
      },
      size: 11,
      seat: HELM,
      pace: 15,
      rush: 32,
      agile: 0.85,
      back: 24,
      aside: 5,
      berth: 0.9,
      stern: 0.95,
      reach: 44,
      stop: 48,
    });
    boat.blocked = (x, z) => Math.hypot(x - ABYSS.x, z - ABYSS.z) < ABYSS.r + 21;
    // The water draws a ship toward the abyss, and the heavy worlds pull at it too.
    boat.pull = (p, dt) => {
      const to = (c: XZ, v: number) => {
          const d = Math.hypot(c.x - p.x, c.z - p.z) || 1;
          p.x += ((c.x - p.x) / d) * v * dt;
          p.z += ((c.z - p.z) / d) * v * dt;
        },
        r = Math.hypot(p.x - ABYSS.x, p.z - ABYSS.z);
      to(ABYSS, 4 * (1 - smooth(r, ABYSS.r + 14, ABYSS.r + 46)));
      for (const h of HEAVY) {
        const d = Math.hypot(h.x - p.x, h.z - p.z);
        to(h, 11 * (d / WIDE) * Math.exp(-(d * d) / (2 * WIDE * WIDE)));
      }
    };
    this.ride = boat;
  }

  override update(dt: number, eye: THREE.Vector3) {
    this.clock += dt;
    super.update(dt, eye);
    this.fish(eye);
    this.breach();
    this.charts?.update(dt, eye, (x, z) => this.height(x, z));
    const s = this.plot.spots[2],
      turn = Math.atan2(s.x - ABYSS.x, s.z - ABYSS.z) + 0.35;
    this.wheel?.set(
      0,
      s.x + Math.sin(turn) * 2.2,
      HANG + 2.95,
      s.z + Math.cos(turn) * 2.2,
      turn,
      0,
      -this.clock * 0.55,
    );
    for (const f of this.still) f.send();
  }
  /** How the water tilts something at a point that faces a way: nose down, and right side down. */
  private tilt(x: number, z: number, turn: number, half: number): [number, number, number] {
    const s = Math.sin(turn),
      c = Math.cos(turn),
      front = this.height(x + s * half, z + c * half),
      rear = this.height(x - s * half, z - c * half),
      left = this.height(x + c * 1.6, z - s * 1.6),
      right = this.height(x - c * 1.6, z + s * 1.6);
    return [(front + rear) / 2, Math.atan2(rear - front, half * 2) * 0.85, Math.atan2(left - right, 3.2) * 0.7];
  }
  private fish(eye: THREE.Vector3) {
    const { guest, room } = this.crowd;
    for (const c of this.canoes) {
      const k = c.phase + (this.clock * c.speed) / ((c.a + c.b) / 2),
        p = this.round(c, k),
        q = this.round(c, k + Math.sign(c.speed) * 0.02),
        turn = Math.atan2(q.x - p.x, q.z - p.z),
        dx = p.x - guest.x,
        dz = p.z - guest.z,
        d = Math.hypot(dx, dz) || 1,
        push = room ? Math.max(0, room + 9 - d) ** 2 / (room + 9) : 0;
      p.x += (dx / d) * push;
      p.z += (dz / d) * push;
      // Nor between the visitor and the one who watches them.
      const ex = p.x - eye.x,
        ez = p.z - eye.z,
        e = Math.hypot(ex, ez) || 1,
        aside = Math.max(0, 15 - e);
      p.x += (ex / e) * aside;
      p.z += (ez / e) * aside;
      const [y, pitch, roll] = this.tilt(p.x, p.z, turn, 4.5);
      c.fleet.set(c.i, p.x, y + 0.1, p.z, turn, pitch, roll - 0.05, CANOE, 0.25);
      const back = -2.75 * CANOE;
      this.crew!.set(
        c.i,
        p.x + Math.sin(turn) * back,
        y + DRY - Math.sin(pitch) * back,
        p.z + Math.cos(turn) * back,
        turn,
        c.i % 3 ? Act.Sit : Act.Work,
        2.3,
        0,
      );
    }
    this.crew?.send();
    this.speakers.forEach((s, i) => {
      const [y, pitch, roll] = this.tilt(s.x, s.z, s.face + 1.3, 4);
      this.waiting?.set(i, s.x, y + 0.1, s.z, s.face + 1.3, pitch * 0.5, roll * 0.5, CANOE);
    });
  }
  /** Whales come up, hang for a moment and fall back. */
  private breach() {
    const marks = this.ground.uniforms.uWhale.value as THREE.Vector4[];
    WHALES.forEach(([x0, z0, x1, z1, size, phase], i) => {
      const t = (this.clock / 24 + phase) % 1,
        a = Math.min(1, t / 0.2),
        turn = Math.atan2(x1 - x0, z1 - z0),
        far = size * 0.8 * a,
        x = x0 + Math.sin(turn) * far,
        z = z0 + Math.cos(turn) * far,
        up = 4 * a * (1 - a);
      this.pods!.set(
        i,
        x,
        this.height(x, z) - size * 0.62 + up * size * 0.86,
        z,
        turn,
        1.15 - a * 1.75,
        a < 1 ? size : 0,
        0,
      );
      const after = (t - 0.16) / 0.3;
      marks[i].set(
        x0 + Math.sin(turn) * size * 0.8,
        z0 + Math.cos(turn) * size * 0.8,
        after > 0 && after < 1 ? after : 0,
        size,
      );
    });
    this.pods!.send();
  }

  override dispose() {
    this.charts?.dispose();
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#22363f';
    c.fillRect(0, 0, size, size);
    const disc = (p: XZ, r: number, tone: string) => {
      c.fillStyle = tone;
      c.beginPath();
      c.arc(at(p.x), at(p.z), at(r) - at(0), 0, 7);
      c.fill();
    };
    disc(ABYSS, ABYSS.r + 14, '#8fa3a6');
    disc(ABYSS, ABYSS.r, '#3a1c10');
    disc(ABYSS, ABYSS.r * 0.6, '#f0a850');
    HEAVY.forEach((h) => disc(h, 30, '#15242c'));
    RAFTS.forEach((f) => disc(f, f.r, '#c08a50'));
  }
}
