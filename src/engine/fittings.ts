// What people have added to the houses and streets of Shigoto since they were built: signs, awnings, coolers, pipes, tanks
// on the roofs, lamps, machines that sell drinks. Whatever gives light also adds a pool of it to the picture in night.ts.
import type * as THREE from 'three';
import type { Block } from './facade';
import type { Kit } from './kit';
import { C } from './models';
import type { Pool } from './night';

/** One side of a house that faces a street. */
export interface Face {
  /** The middle of it, which way it looks, and how wide it is. */
  x: number;
  z: number;
  nx: number;
  nz: number;
  wide: number;
}
export interface House extends Block {
  faces: Face[];
  /** In the harbour town, where the lights are cooler. */
  harbour: boolean;
}

const WARM = ['#ffab4a', '#ff4a38', '#ff6fa8', '#ffd9a8', '#ff7a3c', '#5fe0d0', '#ffc46a'].map(C),
  COOL = ['#5fd4ff', '#ffb45e', '#59e6b8', '#cfe6ff', '#ff5a48', '#7fa8ff', '#ffd9a8'].map(C),
  CLOTH = ['#8c2a22', '#27475a', '#2f5140', '#7a5a2c', '#4a2f45', '#1f2c44'].map(C),
  PALE = ['#d8cbb2', '#c9b48e', '#b8b4aa'].map(C),
  METAL = ['#8d8f8c', '#a39c8e', '#6f7678', '#94897a'].map(C),
  DULL = ['#5f6466', '#6a5f55', '#4f5a5c', '#7a6a58'].map(C),
  BINS = ['#355c8a', '#8a3b2c', '#3f7050', '#8a7434'].map(C),
  PETAL = ['#ffb8c8', '#ffd0da', '#ffa8bd'].map(C),
  DIM = C('#000000'),
  RED = C('#ff5230'),
  LAMP = C('#ffd2a6');

export class Fitter {
  constructor(
    private kit: Kit,
    private pools: Pool[],
    private R: () => number,
  ) {}
  private pick<T>(list: T[]) {
    return list[Math.floor(this.R() * list.length) % list.length];
  }
  neon(harbour: boolean) {
    return this.pick(harbour ? COOL : WARM);
  }
  private pool(x: number, z: number, r: number, color: THREE.Color, power: number, stretch?: [number, number]) {
    this.pools.push({ x, z, r, color, power, stretch });
  }

  /** near: this house stands where visitors walk, so it gets the small things too. */
  house(h: House, near: boolean) {
    const { kit, R } = this,
      { harbour } = h;
    // The roof.
    kit.put(
      'parapet',
      { x: h.x, y: h.h - 0.02, z: h.z, size: [h.w, 0.85, h.d], tint: this.pick(DULL), trim: this.pick(METAL) },
      R(),
    );
    const spot = (room: number) => ({
      x: h.x + (R() - 0.5) * Math.max(0, h.w - room),
      z: h.z + (R() - 0.5) * Math.max(0, h.d - room),
      y: h.h,
      turn: (Math.floor(R() * 4) * Math.PI) / 2,
    });
    if (R() < 0.42)
      kit.put('plant', { ...spot(3.8), size: 0.72 + R() * 0.3, tint: this.pick(METAL), trim: this.pick(DULL) }, R());
    if (R() < 0.3)
      kit.put('tank', { ...spot(3), size: 0.75 + R() * 0.3, tint: this.pick(METAL), trim: this.pick(DULL) }, R());
    if (h.h > 14 && R() < 0.3) kit.put('mast', { ...spot(2.6), size: 0.8 + R() * 0.7, tint: PALE[2], trim: RED }, R());
    for (const f of h.faces) this.face(h, f, near, harbour);
  }
  private face(h: House, f: Face, near: boolean, harbour: boolean) {
    const { kit, R } = this,
      { nx, nz, wide } = f,
      turn = Math.atan2(nx, nz),
      // A point on the wall: along it, up it and out from it.
      at = (along: number, y: number, out = 0) => ({
        x: f.x + nz * along + nx * out,
        y,
        z: f.z - nx * along + nz * out,
      }),
      edge = wide / 2;
    // The shops light the street in front of them.
    this.pool(
      f.x + nx * 1.4,
      f.z + nz * 1.4,
      5.4,
      h.glow,
      1.15,
      nx ? [0.75, Math.max(0.8, wide / 5)] : [Math.max(0.8, wide / 5), 0.75],
    );
    // A tall sign that stands out over the street.
    if (h.h > 7.5 && wide > 2.6 && R() < 0.34) {
      const tall = Math.min(h.h - 5, 2.8 + R() * 3.6),
        w = tall / 4,
        c = this.neon(harbour),
        side = (R() < 0.5 ? 1 : -1) * (edge - 0.35),
        y = 4.7 + tall / 2 + R() * Math.max(0, Math.min(8, h.h - 5.4 - tall)),
        p = at(side, y, w * 0.87);
      kit.put(
        'blade',
        { ...p, turn: Math.atan2(-nz, nx), size: [w, tall, 0.2], tint: c, trim: c, words: Math.floor(R() * 6) },
        R(),
      );
      this.pool(p.x, p.z, 7.5, c, 1.5 * Math.min(1, 9 / y));
    }
    // Names across the front.
    if (h.h > 6.4 && wide > 2.7 && R() < 0.28) {
      const w = Math.min(wide - 0.3, 2.7 + R() * 2),
        c = this.neon(harbour),
        up = R() < 0.6 ? 4.95 : h.h + 0.75;
      if (up < h.h - 1 || up > h.h)
        kit.put(
          'board',
          {
            ...at(0, up, up > h.h ? -0.3 : 0.12),
            turn,
            size: [w, w / 4, 0.18],
            tint: c,
            trim: c,
            words: 16 + Math.floor(R() * 16),
          },
          R(),
        );
    }
    if (!near) return;
    const k = R();
    if (k < 0.34)
      kit.put(
        'awning',
        {
          ...at(0, 3.55, 0.02),
          turn,
          size: [wide * (0.6 + R() * 0.34), 1, 0.8],
          tint: this.pick(CLOTH),
          trim: this.pick(PALE),
        },
        R(),
      );
    else if (k < 0.58) {
      kit.put(
        'curtain',
        { ...at((R() - 0.5) * Math.max(0, wide - 3.2), 3.0, 0.03), turn, tint: this.pick(CLOTH), trim: RED },
        R(),
      );
      this.pool(f.x + nx, f.z + nz, 3.0, RED, 0.6);
    }
    // Coolers and pipes, one to a floor.
    if (wide > 2.4 && R() < 0.62) {
      const x = (R() < 0.5 ? -1 : 1) * (edge - 0.75),
        tint = this.pick(PALE);
      for (let y = 6.1, i = 0; y < h.h - 1 && i < 5; y += 3.3, i++)
        if (R() < 0.7) kit.put('cooler', { ...at(x, y, 0.0), turn, size: 0.9, tint, trim: METAL[0] }, R());
    }
    if (R() < 0.5)
      kit.put(
        'drains',
        {
          ...at((R() < 0.5 ? -1 : 1) * (edge - 0.2), 0, 0),
          turn,
          size: [1, Math.min(h.h - 0.3, 26), 1],
          tint: this.pick(DULL),
        },
        R(),
      );
    const door = (k2: number) => at((k2 - 0.5) * (wide - 1.5), 0, 0.5);
    if (R() < 0.13) {
      const p = door(R()),
        c = R() < 0.5 ? C('#c8402e') : C('#dfe4e6');
      kit.put('vend', { ...p, turn, size: [0.95, 2.15, 0.8], tint: c, trim: c }, R());
      this.pool(p.x + nx * 0.9, p.z + nz * 0.9, 3.2, C('#cfe4ff'), 1.5);
    } else if (R() < 0.42)
      kit.put(
        'clutter',
        {
          ...door(R()),
          turn: turn + (R() - 0.5) * 0.4,
          size: 0.9 + R() * 0.3,
          tint: this.pick(BINS),
          trim: this.pick(BINS),
        },
        R(),
      );
    else if (R() < 0.16)
      kit.put(
        'bicycle',
        { ...door(R()), turn: turn + Math.PI / 2 + (R() - 0.5) * 0.3, tint: this.pick(BINS), trim: METAL[1] },
        R(),
      );
  }
  /** turn: which way its arm reaches. */
  lamp(x: number, z: number, turn: number, size = 1, power = 2.0) {
    this.kit.put('lamp', { x, y: 0, z, turn, size, tint: C('#2c3331'), trim: LAMP }, this.R());
    this.pool(x + Math.sin(turn) * size, z + Math.cos(turn) * size, 8.5 * size, LAMP, power);
  }
  lantern(x: number, y: number, z: number, size: number, c: THREE.Color = RED) {
    this.kit.put('lantern', { x, y, z, size, turn: this.R() * 6, trim: c }, this.R());
  }
  /** A cherry tree: the full one close by, and a lighter one from further away. */
  cherry(x: number, y: number, z: number, size: number, lit = DIM) {
    const turn = this.R() * 6.28,
      tint = this.pick(PETAL),
      p = { x, y, z, turn, size, tint, trim: lit };
    this.kit.put(this.R() < 0.5 ? 'cherry' : 'cherry2', p, this.R());
    this.kit.put('blossom', { ...p, from: 46 }, this.R());
  }
}
