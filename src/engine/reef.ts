// Taith, the world of travel: a warm sea, seen from its bed. Coral grows on every rock, people live in copper bubbles and wear
// old brass diving helmets, and visitors ride a manta ray. A tall ship lies at anchor above one of the two stops.
import * as THREE from 'three';
import type { Folk } from '../types';
import type { Stand } from './chart';
import { Crowd, type Resident } from './crowd';
import type { Ground } from './ground';
import { fan, grass, Growth, kelp, type Kind, type Rooted } from './growth';
import { seabedShape, TOP } from './lagoon';
import type { Life } from './life';
import { Manta, swimMantas } from './manta';
import { C, V } from './models';
import { curve, type Layout, Realm, smooth, type XZ } from './realm';
import { bubbles, swimBall, swimFish, swimJellies, swimTurtles, swimWhales, type Swimmer } from './swimmers';
import { anchor, chain, chainAt, helmet, home, lamp, tallShip } from './wreck';

const RIM = 320;
const SHIP = { x: -96, z: -72 };
const HELMET = { x: 100, z: -58 };
const VILLAGES = [
  { x: 2, z: 74, r: 24 },
  { x: -30, z: -168, r: 24 },
  { x: 164, z: 74, r: 22 },
  { x: -182, z: 58, r: 24 },
  { x: 78, z: -176, r: 22 },
  { x: -60, z: 200, r: 22 },
];
const FLATS = [{ ...SHIP, r: 20 }, { ...HELMET, r: 24 }, ...VILLAGES];

export function seabed(): Layout {
  const v2 = (x: number, z: number) => new THREE.Vector2(x, z),
    v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
    gates = [v2(-66, 10), v2(74, 22)];
  return {
    spots: [
      { ...SHIP, top: 14 },
      { ...HELMET, top: 22 },
    ],
    gates,
    hearts: [v2(SHIP.x, SHIP.z), v2(HELMET.x, HELMET.z)],
    trails: [
      curve([gates[0], v2(-78, -30), v2(-88, -58), v2(-60, -130), v2(-34, -152)]),
      curve([gates[1], v2(84, -10), v2(94, -36), v2(112, -110), v2(82, -160)]),
      curve([gates[0], v2(-20, 60), v2(2, 72), v2(40, 60), gates[1], v2(150, 66)]),
      curve([gates[0], v2(-120, 30), v2(-172, 54)]),
    ],
    views: [
      { eye: v3(-58, 14, 22), aim: v3(-92, 22, -72) },
      { eye: v3(-70, 27, -20), aim: v3(-98, 20, -74) },
      { eye: v3(72, 15, -4), aim: v3(100, 12, -58) },
    ],
  };
}

const dye = (hex: string) => new THREE.Color(hex);
const f1 = (n: number) => n.toFixed(1);
export const REEF = seabedShape(
  FLATS.map(
    (s) => `k = min(k, smoothstep(${f1(s.r)}, ${f1(s.r + 20)}, distance(p, vec2(${f1(s.x)}, ${f1(s.z)}))));`,
  ).join(' '),
);

const ROBES = ['#a0937d', '#b0a187', '#889391', '#b8a085', '#93a0a3', '#c2b398'],
  TRIMS = ['#ddc28e', '#d4b483', '#e3cc9f'];
/** What grows on rock, and the colours it comes in: its body, then its tips. Coral red is kept for the fans. */
const CORALS: [name: string, smallest: number, largest: number, colours: [string, string][]][] = [
  [
    'staghorn',
    0.9,
    2.8,
    [
      ['#8a6a34', '#f0dfb4'],
      ['#6f7a4a', '#e2e6b8'],
      ['#6a5a86', '#cdbdf0'],
    ],
  ],
  [
    'table',
    1.1,
    4.6,
    [
      ['#77603a', '#cdb98a'],
      ['#5e6a48', '#bcc496'],
      ['#7a5560', '#d8b4b8'],
    ],
  ],
  [
    'lettuce',
    0.9,
    2.4,
    [
      ['#7d6a3a', '#dcc98a'],
      ['#4f6e60', '#a8d2bc'],
      ['#7a5a7e', '#cfaed8'],
    ],
  ],
  [
    'brain',
    0.7,
    2.6,
    [
      ['#7a6a3c', '#b8a868'],
      ['#5e6e44', '#a4b47a'],
      ['#8a6048', '#c89a7c'],
    ],
  ],
  [
    'pipes',
    0.9,
    2.5,
    [
      ['#8a7a34', '#d8c86a'],
      ['#5a4e86', '#a294d6'],
      ['#8a5a3c', '#d49a6e'],
    ],
  ],
  [
    'anemone',
    0.5,
    1.2,
    [
      ['#8c7a5a', '#e8dcc0'],
      ['#5a7a5e', '#c2e8b0'],
      ['#8a5a6e', '#f0b8c8'],
    ],
  ],
];

export class Reef extends Realm {
  protected override held: Stand = 'floats';
  protected override unfit(p: XZ, from: XZ) {
    return this.height(p.x, p.z) > this.height(from.x, from.z) + 6 ? 12 : 0;
  }
  readonly words = {
    found: 'stops',
    touch: 'Drag on the left to steer the manta ray, and on the right to look around. Push further to swim faster.',
    keys: 'Steer the manta ray with W, A, S and D or the arrows, and hold Shift to swim faster. Drag to look around. E lets go, so you can walk on the sea bed.',
    on: 'Ride the manta ray',
    off: 'Let go and walk',
  };
  private homes: (XZ & { yard: XZ & { r: number }; size: number; turn: number })[] = [];
  private lamps: (XZ & { size: number; turn: number })[] = [];
  /** What stands on the bed, by kind, and what is planted once the shape of the ground is known. */
  private growths: Growth[] = [];
  private plots: (() => void)[] = [];
  /** Numbers for the garden come from here, so that it is the same however much else there is. */
  private seed = 7;
  private G = () => (this.seed = (this.seed * 16807 + 11) % 2147483647) / 2147483647;

  constructor(ground: Ground, LAND: string) {
    super(ground, LAND, RIM, 0);
    const R = this.R;
    this.solids.put(HELMET.x, HELMET.z, 11.8, 7);
    this.bounds.put(HELMET.x, HELMET.z, 10.5, 7);
    this.solids.put(SHIP.x, SHIP.z, 2.4, 6);
    this.bounds.put(SHIP.x, SHIP.z, 3, 6);
    for (const v of VILLAGES) {
      const from = R() * 6.283;
      this.lamps.push({ x: v.x, z: v.z, size: 1.7, turn: from });
      for (let i = 0; i < 6; i++) {
        const a = from + (i / 6) * 6.283,
          b = a + 0.52,
          x = v.x + Math.sin(a) * v.r * 0.68,
          z = v.z + Math.cos(a) * v.r * 0.68;
        this.homes.push({ x, z, yard: v, size: 3.7 + R() * 0.7, turn: Math.atan2(v.x - x, v.z - z) });
        if (i % 2)
          this.lamps.push({
            x: v.x + Math.sin(b) * v.r * 0.8,
            z: v.z + Math.cos(b) * v.r * 0.8,
            size: 1.15,
            turn: b + 1.57,
          });
      }
    }
    for (const h of this.homes) this.solids.put(h.x, h.z, 4.3);
    for (const l of this.lamps) this.solids.put(l.x, l.z, 0.45);
  }

  private grow(kind: Omit<Kind, 'room'>, all: Rooted[] | (() => Rooted[]), room = Array.isArray(all) ? all.length : 0) {
    const g = new Growth(this.ground, this.LAND, { ...kind, room });
    this.growths.push(g);
    if (Array.isArray(all)) g.plant(all);
    else this.plots.push(() => g.plant(all()));
  }

  furnish(life: Life) {
    this.build(life);
    this.garden(life);
    this.shoals(life);
  }

  private build(life: Life) {
    const bronze = dye('#6b4526'),
      brass = dye('#8f6a34'),
      { ground, LAND } = this;
    this.grow(
      { as: 'built', model: [home(true), home(false)], near: 40, reach: 60, cast: true, defines: { FOUL: '.8' } },
      this.homes.map((h) => ({ ...h, up: -0.1, tint: dye(life.pick(['#6b4526', '#5f4430', '#70502f'])), trim: brass })),
    );
    this.grow(
      { as: 'built', model: [lamp(true), lamp(false)], near: 26, reach: 90, cast: true, defines: { FOUL: '.5' } },
      this.lamps.map((l) => ({ ...l, tint: bronze, trim: brass })),
    );
    for (const { x, z, size, turn } of this.lamps)
      life.light(
        x + Math.cos(turn) * 0.72 * size,
        2.52 * size,
        z - Math.sin(turn) * 0.72 * size,
        4.2 * size,
        C('#ffb45e'),
        0,
      );
    const one = (s: XZ, turn: number, more: Partial<Rooted> = {}): Rooted[] => [
        { x: s.x, z: s.z, size: 1, turn, tint: bronze, trim: brass, ...more },
      ],
      big = { as: 'built' as const, reach: 400, cast: true };
    this.grow(
      { ...big, model: [helmet(true), helmet(false)], near: 110, wide: 60, defines: { FOUL: '.8' } },
      one(HELMET, 0.1),
    );
    this.grow(
      { ...big, model: [anchor(true), anchor(false)], near: 90, wide: 50, defines: { FOUL: '1.05' } },
      one(SHIP, 0.4, { tint: dye('#4a3830'), trim: dye('#5a4638') }),
    );
    this.grow(
      { ...big, model: [chain(true), chain(false)], near: 90, wide: 110, defines: { FOUL: '.6' } },
      one(SHIP, 0, { tint: dye('#4a3a32') }),
    );
    // The chain ends at the bow, and the ship lies back from there.
    const end = chainAt(1),
      turn = 0.7;
    this.grow(
      {
        ...big,
        model: [tallShip(true), tallShip(false)],
        near: 90,
        wide: 130,
        defines: { FOUL: '.35', PLANKED: '2.1' },
      },
      one({ x: SHIP.x + end.x - Math.sin(turn) * 21, z: SHIP.z + end.z - Math.cos(turn) * 21 }, turn, {
        up: TOP - 1,
        tint: dye('#6a4428'),
        trim: dye('#a87c48'),
      }),
    );
    const air = this.homes.filter((_, i) => i % 2).map((h) => V(h.x, h.size * 1.4, h.z));
    bubbles(
      ground,
      LAND,
      [...air, V(HELMET.x + 7.8, 9, HELMET.z + 6.4), V(HELMET.x + 8.4, 9, HELMET.z + 5.9)],
      life.n(20),
    );
  }

  /** How rocky it is here, from 0 on open sand to 1, with the height and the lie of the ground. */
  private lie(x: number, z: number) {
    const e = 1.2,
      h = this.height(x, z),
      u = (this.height(x + e, z) - this.height(x - e, z)) / (2 * e),
      v = (this.height(x, z + e) - this.height(x, z - e)) / (2 * e),
      steep = 1 - 1 / Math.sqrt(1 + u * u + v * v);
    return { h, steep, rock: Math.max(smooth(steep, 0.07, 0.17), smooth(h, 5.5, 8.5)) };
  }

  private garden(life: Life) {
    const { G } = this,
      paths = this.plot.trails.flat(),
      free = (x: number, z: number, room: number, flat = 2) =>
        !FLATS.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + flat) &&
        !paths.some((q) => Math.hypot(q.x - x, q.y - z) < room),
      // Half of everything grows where people pass, since that is where it is seen.
      spot = (i: number): [number, number] => {
        if (i % 2) {
          const by = paths[Math.floor(G() * paths.length)],
            a = G() * 6.283,
            d = 5 + G() ** 1.4 * 42;
          return [by.x + Math.cos(a) * d, by.y + Math.sin(a) * d];
        }
        const a = G() * 6.283,
          r = Math.sqrt(G()) * 305;
        return [Math.cos(a) * r, Math.sin(a) * r];
      },
      // One kind, in one colour, rules each patch.
      ruler = (x: number, z: number, many: number, salt: number) => {
        const s =
          Math.sin(Math.floor(x / 13 + z / 41) * 127.1 + Math.floor(z / 13 - x / 37) * 311.7 + salt * 74.7) *
          43758.5453;
        return Math.floor((s - Math.floor(s)) * many);
      },
      dyed = (hex: string, wide = 0.12) => dye(hex).multiplyScalar(1 + (G() - 0.5) * 2 * wide),
      beds: Record<string, Rooted[]> = { fan: [], boulder: [], grass: [], kelp: [] };
    for (const [name] of CORALS) beds[name] = [];
    // Sorted once, and then shared out to the kinds below.
    this.plots.push(() => {
      for (let i = 0, n = life.n(21000); i < n; i++) {
        const [x, z] = spot(i),
          { h, steep, rock } = this.lie(x, z);
        if (G() > rock * 0.8 + 0.035 || !free(x, z, 3.4)) continue;
        const own = G() < 0.72,
          k = own ? ruler(x, z, CORALS.length, 1) : Math.floor(G() * CORALS.length),
          [name, small, large, colours] = CORALS[k],
          [tint, trim] = colours[own ? ruler(x, z, colours.length, 2) : Math.floor(G() * colours.length)];
        if (G() < 0.13 && rock > 0.4) {
          // Fans stand across the current, so that the food comes to them.
          const red = G() < 0.3;
          beds.fan.push({
            x,
            z,
            size: 1.2 + G() ** 2.2 * 3.6,
            turn: 0.98 + (G() - 0.5) * 0.7,
            tint: dyed(red ? '#c8452e' : G() < 0.5 ? '#7a4a78' : '#a8823c'),
            trim: dyed(red ? '#ff8a68' : '#d8b890'),
            lean: 0.5,
            up: -0.1,
          });
          continue;
        }
        // Tables need a place to spread, and the biggest of them are old and few.
        const size = small + (large - small) * G() ** 3.4 * (0.35 + 0.65 * rock);
        beds[name].push({
          x,
          z,
          size: name === 'table' && steep > 0.3 ? size * 0.6 : size,
          turn: G() * 6.283,
          tint: dyed(tint),
          trim: dyed(trim, 0.06),
          lean: name === 'table' ? 0.15 : 0.7,
          up: -0.05 * size - steep * size * 0.25 - (h > 0 ? 0 : 0.05),
        });
      }
      // Loose rocks on the sand, most of them where a reef has shed them.
      for (let i = 0, n = life.n(1500); i < n; i++) {
        const [x, z] = spot(i),
          { rock } = this.lie(x, z);
        if (G() > 0.06 + 1.6 * rock * (1 - rock) * 1.5 || rock > 0.8 || !free(x, z, 4.2)) continue;
        beds.boulder.push({
          x,
          z,
          size: 0.35 + G() ** 3 * 2,
          turn: G() * 6.283,
          tint: dyed('#6a5c48', 0.2),
          trim: dyed('#8a7a5e'),
          lean: 1,
          up: -0.2,
        });
      }
      // Meadows, on level sand.
      for (let m = 0; m < life.n(64); m++) {
        const [x0, z0] = spot(m),
          wide = 5 + G() * 12;
        for (let i = 0; i < wide * 6; i++) {
          const a = G() * 6.283,
            r = Math.sqrt(G()) * wide,
            x = x0 + Math.cos(a) * r,
            z = z0 + Math.sin(a) * r;
          if (this.lie(x, z).rock > 0.35 || !free(x, z, 2.4, -2)) continue;
          beds.grass.push({
            x,
            z,
            size: (0.9 + G() * 1.1) * (1.15 - 0.6 * (r / wide) ** 2),
            turn: G() * 6.283,
            tint: dyed('#4a5e22', 0.2),
            trim: dyed('#a8b45a', 0.2),
            lean: 0.6,
            up: -0.06,
          });
        }
      }
      // Forests of giant weed. They stand well back from the paths, and reach most of the way to the surface.
      for (let m = 0, tries = 0; m < 13 && tries < 400; tries++) {
        const [x0, z0] = spot(tries);
        if (!free(x0, z0, 20, 16)) continue;
        m++;
        for (let i = 0; i < life.n(17); i++) {
          const a = G() * 6.283,
            r = Math.sqrt(G()) * 17,
            x = x0 + Math.cos(a) * r,
            z = z0 + Math.sin(a) * r;
          if (!free(x, z, 11, 8)) continue;
          beds.kelp.push({
            x,
            z,
            size: Math.min(TOP - 7 - this.height(x, z), 17 + G() * 22),
            turn: G() * 6.283,
            tint: dyed('#4e4a16', 0.2),
            trim: dyed('#a89238', 0.15),
            up: -0.2,
          });
        }
      }
    });
    const bed = (name: string, room: number, kind: Omit<Kind, 'room' | 'model'> & { model?: Kind['model'] }) =>
      this.grow({ model: `taith-${name}`, ...kind }, () => beds[name], life.n(room));
    for (const [name] of CORALS)
      bed(name, 1600, {
        as: 'coral',
        near: name === 'table' ? 11 : 8,
        reach: name === 'anemone' ? 30 : 34,
        cast: true,
        sway: name === 'anemone' ? 0.05 : 0,
        defines: { POLYP: { staghorn: '3.1', table: '2.4', brain: '1.6', anemone: '1.2' }[name] ?? '2.0' },
      });
    bed('boulder', 500, { as: 'coral', near: 14, reach: 44, cast: true, defines: { POLYP: '1.1', SILT: '1.' } });
    bed('fan', 1200, { as: 'fan', model: [fan(8), fan(3)], near: 26, reach: 42, sway: 0.03, cast: true });
    bed('grass', 6000, { as: 'blade', model: [grass(true), grass(false)], near: 20, reach: 46, sway: 0.13 });
    bed('kelp', 260, { as: 'blade', model: [kelp(true), kelp(false)], near: 46, reach: 9, sway: 0.0035, cast: true });
  }

  private shoals(life: Life) {
    const { ground, LAND, R } = this,
      where = (far: number) => {
        const a = R() * 6.283,
          r = Math.sqrt(R()) * far;
        return { x: Math.cos(a) * r, z: Math.sin(a) * r };
      },
      paths = this.plot.trails.flat(),
      tall: Swimmer[] = [],
      slim: Swimmer[] = [];
    for (let s = 0; s < life.n(34); s++) {
      const by = paths[Math.floor(R() * paths.length)],
        at = s % 3 ? { x: by.x + (R() - 0.5) * 40, z: by.y + (R() - 0.5) * 40 } : where(270),
        round = 9 + R() * 20,
        deep = s % 2 === 0,
        many = deep ? 9 + Math.floor(R() * 10) : 22 + Math.floor(R() * 24),
        wide = Math.sqrt(many) * (deep ? 0.55 : 0.42),
        whole = { ...at, round, y: 5 + R() ** 1.6 * 24, speed: (deep ? 1.6 : 2.6) + R(), phase: R() },
        [tint, trim] = life
          .pick(
            deep
              ? [
                  ['#c98a2c', '#e8e0d0'],
                  ['#c9b04a', '#26304e'],
                  ['#3a5a8a', '#d8c460'],
                  ['#d8dcd8', '#1c2228'],
                ]
              : [
                  ['#8fa6ac', '#c8d0b0'],
                  ['#4a7a9a', '#b8d0d8'],
                  ['#b0945a', '#e0d8b8'],
                ],
          )
          .map((c) => dye(c));
      for (let i = 0; i < many; i++)
        (deep ? tall : slim).push({
          ...whole,
          in: [(R() + R() - 1) * wide, (R() + R() - 1) * wide * 0.7, (R() + R() - 1) * wide * 2.4],
          size: (deep ? 0.75 : 0.55) * (0.8 + R() * 0.5),
          tint,
          trim,
        });
    }
    swimFish(ground, LAND, 0.24, tall);
    swimFish(ground, LAND, 0.13, slim);
    // Over the great helmet hangs a ball of silver fish, thousands to look at and a few hundred to draw.
    swimBall(
      ground,
      LAND,
      Array.from({ length: life.n(700) }, () => ({
        x: HELMET.x + 4,
        z: HELMET.z - 6,
        round: 9.5,
        y: 39,
        speed: 4.2,
        phase: 0,
        size: 0.85 + R() * 0.4,
        in: [R(), R() * 2 - 1, Math.sqrt(R())],
        tint: dye('#c0ccd0'),
        trim: dye('#8ab0c8'),
      })),
    );
    const roam = (count: number, size: number, y: number, up: number, speed: number, tints: [string, string][]) =>
      Array.from({ length: life.n(count) }, (): Swimmer => {
        const [tint, trim] = life.pick(tints);
        return {
          ...where(230),
          round: 16 + R() * 38,
          y: y + R() * up,
          speed: speed * (0.85 + R() * 0.3),
          phase: R(),
          size: size * (0.8 + R() * 0.45),
          tint: dye(tint),
          trim: dye(trim),
        };
      });
    swimTurtles(ground, LAND, roam(12, 1.9, 7, 20, 1.3, [['#ffffff', '#ffffff']]));
    swimMantas(ground, LAND, roam(7, 4, 24, 18, 4, [['#ffffff', '#ffffff']]));
    swimJellies(
      ground,
      LAND,
      roam(38, 1.5, 11, 30, 0.35, [
        ['#9fc4d8', '#d8b8c8'],
        ['#c8a8c8', '#e8d0c0'],
        ['#a8d0c8', '#d8e0c8'],
      ]),
    );
    // Far out, where the water closes, a whale goes round with her calf.
    const far = { x: 0, z: 0, round: 172, speed: 4.6, tint: dye('#ffffff'), trim: dye('#ffffff') };
    swimWhales(ground, LAND, [
      { ...far, y: 42, phase: 0.36, size: 62 },
      { ...far, y: 36, phase: 0.36, size: 21, in: [17, 0, -12] },
    ]);
    life.motes(3, 900);
  }

  settle(folk: Folk[]) {
    const { ground, R } = this,
      people: Resident[] = [];
    for (let i = 0; i < (ground.high ? 84 : 38); i++) {
      const h = this.homes[i % this.homes.length],
        { yard } = h,
        door = h.turn - 0.78, // the hatch is to one side of the big window
        a = R() * 6.283,
        b = R() * 6.283;
      people.push({
        home: { x: h.x + Math.sin(door) * h.size * 1.7, z: h.z + Math.cos(door) * h.size * 1.7 },
        work: {
          x: yard.x + Math.sin(a) * yard.r * 1.15,
          z: yard.z + Math.cos(a) * yard.r * 1.15,
          see: { x: yard.x + Math.sin(a) * 99, z: yard.z + Math.cos(a) * 99 },
        },
        rest: { x: yard.x + Math.sin(b) * 3.4, z: yard.z + Math.cos(b) * 3.4, see: yard },
      });
    }
    this.crowd = new Crowd(ground, this, this.LAND, folk, {
      models: ['taith-deepdiver', 'taith-drifter'],
      robes: ROBES,
      trims: TRIMS,
      speakers: folk.map((f, i) =>
        (f.at ?? i) ? { x: HELMET.x - 5, z: HELMET.z + 15.5, face: 0 } : { x: SHIP.x + 6, z: SHIP.z + 9, face: 0.4 },
      ),
      people,
    });
    this.ride = new Manta(this, ground, this.LAND);
  }

  override bake(renderer: THREE.WebGLRenderer) {
    return [...super.bake(renderer), ...this.plots];
  }
  override update(dt: number, eye: THREE.Vector3) {
    super.update(dt, eye);
    for (const g of this.growths) g.send();
  }

  paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number) {
    c.fillStyle = '#12586c';
    c.fillRect(0, 0, size, size);
    for (let x = -RIM; x < RIM; x += 12)
      for (let z = -RIM; z < RIM; z += 12) {
        const h = this.height(x, z);
        c.fillStyle = h > 6 ? '#b05a78' : h > 1 ? '#4f8a86' : '#c8b88a';
        c.globalAlpha = h > 6 ? 0.75 : 0.4;
        c.fillRect(at(x), at(z), at(13) - at(0), at(13) - at(0));
      }
    c.globalAlpha = 1;
  }
}
