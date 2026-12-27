// Loose things that lie about on every world: stones, crates, logs, crystals. A visitor's powers cut them, pull them and
// throw them. Each is a solid with weight, and what is left after a cut is two smaller ones.
import * as THREE from 'three';
import { Shades } from './crowd';
import type { Ground } from './ground';
import { C } from './models';
import type { Prop, Realm, XZ } from './realm';
import { corners, crystal, measure, prism, type Solid, split, stone, worn } from './solid';

/** What something is made of, which decides how it looks inside and out. */
export enum Stuff {
  Stone,
  Wood,
  Metal,
  Crystal,
  Brass,
}
type Random = () => number;
interface Sort {
  stuff: Stuff;
  shape: (R: Random) => Solid;
  size: [least: number, most: number];
  tints: string[];
}
interface Scene {
  sorts: Sort[];
  /** How hard things fall, in metres a second, every second. */
  pull: number;
  /** How much the air, or the water, slows them. */
  drag?: number;
  floats?: boolean;
}
const stones = (tints: string[], size: [number, number] = [0.45, 1.25]): Sort => ({
    stuff: Stuff.Stone,
    shape: (R) => stone(18, R),
    size,
    tints,
  }),
  crates = (stuff: Stuff, tints: string[]): Sort => ({
    stuff,
    shape: (R) => worn(1.7, 1.3 + R() * 0.4, 1.4 + R() * 0.6, R, 0.05),
    size: [0.7, 1.15],
    tints,
  });
/** What lies about on each world, by its number. */
const SCENES: Scene[] = [
  { sorts: [crates(Stuff.Metal, ['#3d5a63', '#7a3a2a', '#4a4d55'])], pull: 15 },
  {
    sorts: [
      { stuff: Stuff.Wood, shape: () => prism(10, 0.42, 3), size: [0.8, 1.3], tints: ['#5a4230', '#6b4f38'] },
      stones(['#6d7363', '#7b7a6c']),
    ],
    pull: 14,
  },
  { sorts: [crates(Stuff.Wood, ['#7a5a3a', '#8f6d48'])], pull: 14, floats: true },
  { sorts: [stones(['#a38a70', '#b0957a', '#8d7a68'], [0.5, 1.5])], pull: 13 },
  {
    sorts: [
      {
        stuff: Stuff.Stone,
        shape: (R) => worn(1.8, 1.1, 1.3, R, 0.1),
        size: [0.6, 1.15],
        tints: ['#8f8577', '#9b8f80'],
      },
    ],
    pull: 14,
  },
  {
    sorts: [
      { stuff: Stuff.Crystal, shape: crystal, size: [0.6, 1.2], tints: ['#3fa6a0', '#4d86b8'] },
      stones(['#4e5a66', '#5a6470']),
    ],
    pull: 14,
  },
  {
    sorts: [
      { stuff: Stuff.Brass, shape: () => prism(6, 0.55, 2), size: [0.6, 1.2], tints: ['#b98a44', '#a87838'] },
      stones(['#9a6a6c', '#86606c']),
    ],
    pull: 12,
  },
  { sorts: [stones(['#c39a86', '#b77f78', '#a8a08e'])], pull: 5, drag: 1.3 },
  {
    sorts: [
      { stuff: Stuff.Metal, shape: () => prism(16, 1, 0.42), size: [0.6, 1], tints: ['#8d9096', '#6f737b'] },
      stones(['#9b9b9d', '#86878b']),
    ],
    pull: 4.5,
  },
];

const ROOM = 252; // corners set aside for each piece
const SMALL = 0.24; // too small to be cut again
const LAST = 17; // seconds before the bits are cleared away
const REACH = 62; // how far from the visitor things lie

export interface Piece {
  on: boolean;
  slot: number;
  solid: Solid;
  /** Corners, measured from the middle. */
  hull: THREE.Vector3[];
  middle: THREE.Vector3;
  /** From the middle to the furthest corner. */
  r: number;
  stuff: Stuff;
  tint: THREE.Color;
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  v: THREE.Vector3;
  /** How it spins, in radians a second about each axis. */
  spin: THREE.Vector3;
  size: number;
  grown: number;
  /** Not yet cut by anyone. */
  whole: boolean;
  awake: boolean;
  calm: number;
  age: number;
  heat: number;
  /** Its place in the ring round the visitor, while it is being pulled. -1 if it isn't. */
  held: number;
}

const VERTEX = /* glsl */ `
uniform highp sampler2D uLoose; attribute vec2 aL; varying vec3 vN, vW, vP, vTint; varying vec3 vK;
vec3 wheel(vec4 q, vec3 p){ return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
void main(){ int s = int(aL.x); vec4 at = texelFetch(uLoose, ivec2(0, s), 0), q = texelFetch(uLoose, ivec2(1, s), 0), t = texelFetch(uLoose, ivec2(2, s), 0), c = texelFetch(uLoose, ivec2(3, s), 0);
  vN = wheel(q, normal); vP = position; vTint = t.rgb; vK = vec3(c.w, aL.y, t.w); vW = at.xyz + wheel(q, position - c.xyz) * at.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const FRAGMENT = /* glsl */ `
varying vec3 vN, vW, vP, vTint; varying vec3 vK;
float grainy(vec3 p){ return vnoise(p * 2.3) * .5 + vnoise(p * 6.1 + 7.) * .3 + vnoise(p * 17. + 3.) * .2; }
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); int kind = int(vK.x + .5); bool fresh = vK.y > .5;
  float near = exp(-dist * .035), g = grainy(vP), e = .035; vec3 a = vTint, slope = (vec3(grainy(vP + vec3(e, 0., 0.)), grainy(vP + vec3(0., e, 0.)), grainy(vP + vec3(0., 0., e))) - g) / e;
  float bump = kind == 0 ? .11 : kind == 1 ? .12 : .03, shine = 0.;
  if (kind == 0){ a *= .74 + .52 * g; float vein = smoothstep(.05, 0., abs(vnoise(vP * 1.7 + 9.) - .5)); a = fresh ? a * 1.25 + .04 * vein : a * (1. - .35 * vein); }
  else if (kind == 1){ float ring = .5 + .5 * sin(length(vP.xz) * 46. + g * 5.); a = fresh ? a * 1.9 * (.72 + .28 * ring) : a * (.6 + .8 * vnoise(vP * vec3(14., 1.6, 14.))); }
  else if (kind == 2){ vec3 q = abs(fract(vP * 1.35 + .5) - .5); float seam = smoothstep(.02, .0, min(min(q.x, q.y), q.z)); a = fresh ? mix(vec3(.30), a, .3) : mix(a * (.7 + .6 * g), vec3(.25, .11, .05), smoothstep(.56, .7, g)) * (1. - .5 * seam); shine = .5; }
  else if (kind == 3){ a *= fresh ? 1.5 : .8 + .5 * g; shine = .9; }
  else { a *= .7 + .6 * g; if (fresh) a *= 1.4; shine = .7; }
  n = normalize(n - slope * bump * near);
  float fres = pow(max(1. + dot(n, rd), 0.), 4.); vec3 r = reflect(rd, n), c, back = haze(normalize(vec3(r.x, abs(r.y) + .03, r.z)));
#ifdef SCULPTED
  float sun = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist); a = mix(a, DUST, clamp(max(n.y, 0.) * .45 * g, 0., .5) * (fresh ? 0. : 1.)); c = a * (SUNC * sun + ambient(n) * mix(.5, 1., smoothstep(0., .8, vW.y - land(vW.xz))));
#if BIOME == 5
  c += a * (ambient(n) + nearby(vW, n)) * (kind == 3 ? .25 : 1.); // fires, lamps and the lighthouses
#endif
#else
  float sun = max(dot(n, uSunDir), 0.); c = a * (SUNLIGHT * sun + haze(vec3(0., 1., 0.)) * 3.2 * (.6 + .4 * n.y) + haze(normalize(vec3(rd.x, .12, rd.z))) * .5 + 1.7 * FILL * (.5 + .5 * max(dot(n, -rd), 0.)));
#endif
  c += back * shine * (.18 + .8 * fres); if (kind == 3) c += vTint * (.10 + .5 * fres + .35 * pow(max(dot(n, -rd), 0.), 6.));
  // A new cut glows where the blade went through, and cools.
  if (fresh){ float t = max(uTime - vK.z, 0.), hot = exp(-t * 1.5); c += mix(vec3(1., .10, .035), vec3(1., .42, .16), hot * hot) * hot * (.3 + 1.3 * g) * 1.15; }
  c = c.r >= 0. && c.g >= 0. && c.b >= 0. ? min(c, 60.) : vec3(0.); gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`;

const UP = new THREE.Vector3(0, 1, 0),
  a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  n = new THREE.Vector3(),
  q = new THREE.Quaternion();

export class Loose {
  readonly pieces: Piece[] = [];
  private world: Scene;
  private sheet: Float32Array<ArrayBuffer>;
  private texture: THREE.DataTexture;
  private geometry = new THREE.BufferGeometry();
  private shades?: Shades;
  private wanted: number;
  private owed = 0;
  private last = new THREE.Vector3(1e6, 0, 0);
  private gone: { prop: Prop; at: number }[] = [];
  /** Told when something is cut or hits the ground hard. */
  onDust?: (at: THREE.Vector3, much: number, tint: THREE.Color) => void;

  constructor(
    private ground: Ground,
    private realm: Realm,
    LAND: string,
  ) {
    const most = [56, 80, 150][ground.level];
    this.world = SCENES[ground.biome];
    this.wanted = [12, 18, 30][ground.level];
    this.sheet = new Float32Array(most * 16);
    this.texture = new THREE.DataTexture(this.sheet, 4, most, THREE.RGBAFormat, THREE.FloatType);
    ground.uniforms.uLoose = { value: this.texture };
    const slots = new Float32Array(most * ROOM * 2);
    for (let i = 0; i < most * ROOM; i++) slots[i * 2] = Math.floor(i / ROOM);
    for (const [k, v, s] of [
      ['position', new Float32Array(most * ROOM * 3), 3],
      ['normal', new Float32Array(most * ROOM * 3), 3],
      ['aL', slots, 2],
    ] as const)
      this.geometry.setAttribute(k, new THREE.BufferAttribute(v, s).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.Mesh(
      this.geometry,
      ground.material(
        { vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT },
        {},
        {
          ...ground.life.defs,
          ...(ground.look ? { SCULPTED: 1 } : {}),
        },
      ),
    );
    mesh.frustumCulled = false;
    ground.scene.add(mesh);
    if (ground.shadows) ground.shadows.cast(mesh);
    else this.shades = new Shades(ground, most);
    for (let slot = 0; slot < most; slot++)
      this.pieces.push({
        on: false,
        slot,
        solid: [],
        hull: [],
        middle: new THREE.Vector3(),
        r: 1,
        stuff: 0,
        tint: new THREE.Color(),
        at: new THREE.Vector3(),
        turn: new THREE.Quaternion(),
        v: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        size: 1,
        grown: 1,
        whole: false,
        awake: false,
        calm: 0,
        age: 0,
        heat: -99,
        held: -1,
      });
  }

  private free() {
    return this.pieces.find((p) => !p.on);
  }
  /** Give a piece its shape, and hand the shape to the graphics card. */
  private shape(p: Piece, solid: Solid) {
    const { middle } = measure(solid),
      at = this.geometry.attributes as Record<string, THREE.BufferAttribute>,
      { position, normal, aL } = at;
    p.solid = solid;
    p.middle.copy(middle);
    p.hull = corners(solid).map((c) => c.clone().sub(middle));
    p.r = Math.max(...p.hull.map((c) => c.length()));
    let i = p.slot * ROOM;
    const end = i + ROOM;
    for (const f of solid) {
      n.crossVectors(a.copy(f.p[1]).sub(f.p[0]), b.copy(f.p[2]).sub(f.p[0])).normalize();
      for (let k = 1; k < f.p.length - 1 && i < end; k++)
        for (const c of [f.p[0], f.p[k], f.p[k + 1]]) {
          position.setXYZ(i, c.x, c.y, c.z);
          normal.setXYZ(i, n.x, n.y, n.z);
          aL.setY(i++, f.cut ? 1 : 0);
        }
    }
    for (; i < end; i++) position.setXYZ(i, 0, 0, 0);
    for (const x of [position, normal, aL]) {
      x.addUpdateRange(p.slot * ROOM * x.itemSize, ROOM * x.itemSize);
      x.needsUpdate = true;
    }
  }

  private random = Math.random;
  /** Is there room here for something this wide, on ground that is close to level? */
  private fits(x: number, z: number, r: number) {
    const f = this.realm,
      h = f.height(x, z);
    if (Math.hypot(x, z) > f.rim - 6 || f.solids.inside(x, z, r + 0.8) || f.walled?.(x, h + 1, z)) return false;
    if (this.world.floats) return !f.solids.inside(x, z, r + 4) && f.wet(x, z);
    if (f.wet(x, z) || f.bounds.inside(x, z, r - 2)) return false;
    return Math.max(Math.abs(f.height(x + 1.5, z) - h), Math.abs(f.height(x, z + 1.5) - h)) < 0.9;
  }
  /** Put something new on the ground, somewhere round here. */
  private lay(round: XZ, least: number, most: number, grown: number): boolean {
    const p = this.free(),
      R = this.random;
    if (!p) return false;
    const sort = this.world.sorts[Math.floor(R() * this.world.sorts.length)],
      size = sort.size[0] + (sort.size[1] - sort.size[0]) * R() ** 1.6;
    for (let tries = 0; tries < 8; tries++) {
      const t = R() * 6.283,
        far = Math.sqrt(least * least + (most * most - least * least) * R()),
        x = round.x + Math.sin(t) * far,
        z = round.z + Math.cos(t) * far;
      if (!this.fits(x, z, size)) continue;
      this.shape(p, sort.shape(R));
      p.turn.setFromAxisAngle(UP, R() * 6.283);
      if (sort.stuff !== Stuff.Stone) {
        // Long things lie down, and the rest are a little crooked.
        const long = sort.stuff === Stuff.Wood && p.r > 1.35 && !this.world.floats;
        p.turn.multiply(q.setFromAxisAngle(a.set(0, 0, 1), long ? Math.PI / 2 : (R() - 0.5) * 0.24));
      }
      this.wake(p, sort.stuff, C(sort.tints[Math.floor(R() * sort.tints.length)]), size);
      p.at.set(x, 0, z);
      const low = Math.min(...p.hull.map((c) => a.copy(c).applyQuaternion(p.turn).y)) * size;
      p.at.y = this.realm.height(x, z) - low * (sort.stuff === Stuff.Stone ? 0.72 : 0.97);
      p.whole = true;
      p.awake = !!this.world.floats;
      p.grown = grown;
      this.write(p);
      return true;
    }
    return false;
  }
  private wake(p: Piece, stuff: Stuff, tint: THREE.Color, size: number) {
    Object.assign(p, {
      on: true,
      stuff,
      size,
      grown: 1,
      whole: false,
      awake: true,
      calm: 0,
      age: 0,
      heat: -99,
      held: -1,
    });
    p.tint.copy(tint);
    p.v.set(0, 0, 0);
    p.spin.set(0, 0, 0);
  }
  /** Something that belongs to the world comes loose, as a pile of stones that can fall. */
  loosen(prop: Prop) {
    if (this.gone.some((g) => g.prop === prop)) return;
    this.gone.push({ prop, at: this.ground.uniforms.uTime.value as number });
    prop.hide(true);
    const y = this.realm.height(prop.x, prop.z),
      parts = 4;
    let up = 0;
    for (let i = 0; i < parts; i++) {
      const p = this.free();
      if (!p) break;
      const k = 1 - i * 0.17,
        h = prop.h / parts;
      this.shape(p, prop.shape?.(i) ?? stone(16, this.random));
      this.wake(p, prop.stuff ?? Stuff.Stone, prop.tint, h * 0.86 * (0.75 + k * 0.45));
      up += h * 0.5;
      p.at.set(prop.x + (this.random() - 0.5) * 0.12, y + up, prop.z + (this.random() - 0.5) * 0.12);
      up += h * 0.5;
      p.turn.setFromAxisAngle(UP, this.random() * 6);
      this.write(p);
    }
  }

  /** Cut a piece along a plane through a point. Returns false if it is too small, and then it is only pushed. */
  cut(p: Piece, normal: THREE.Vector3, through: THREE.Vector3, push: THREE.Vector3): boolean {
    p.awake = true;
    p.calm = 0;
    const size = p.size * p.grown,
      other = p.r * size > SMALL ? this.free() : undefined;
    this.onDust?.(p.at, p.r * size, p.tint);
    if (!other) {
      p.v.add(push);
      return false;
    }
    const inv = q.copy(p.turn).invert(),
      m = normal.clone().applyQuaternion(inv),
      off = a.copy(through).sub(p.at).dot(normal) / size,
      // Not so close to an edge that there would be only a sliver.
      d = Math.max(-0.4 * p.r, Math.min(0.4 * p.r, off)),
      [low, high] = split(p.solid, m, d + m.dot(p.middle));
    if (!low || !high) {
      p.v.add(push);
      return false;
    }
    const { at, middle } = p,
      from = at.clone(),
      was = middle.clone(),
      now = this.ground.uniforms.uTime.value as number,
      kick = 1.5 + this.random();
    p.size = size;
    p.grown = 1;
    Object.assign(other, { whole: false, held: -1 });
    this.wake(other, p.stuff, p.tint, size);
    other.turn.copy(p.turn);
    other.v.copy(p.v);
    other.spin.copy(p.spin);
    for (const [part, solid, side] of [
      [other, high, 1],
      [p, low, -1],
    ] as const) {
      this.shape(part, solid);
      part.at.copy(part.middle).sub(was).multiplyScalar(size).applyQuaternion(part.turn).add(from);
      part.v.addScaledVector(normal, kick * side).add(push);
      part.spin.add(a.set(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).multiplyScalar(5));
      part.heat = now;
      part.whole = false;
      part.age = 0;
      this.write(part);
    }
    return true;
  }
  /** Push something, from a point it should move away from. */
  shove(p: Piece, by: THREE.Vector3) {
    p.awake = true;
    p.calm = 0;
    p.v.add(by);
    p.spin.add(a.set(this.random() - 0.5, this.random() - 0.5, this.random() - 0.5).multiplyScalar(by.length() * 0.4));
  }

  /** hub: where pulled things gather, or null. way: which way the visitor looks. */
  update(dt: number, guest: THREE.Vector3, hub: THREE.Vector3 | null, way: number) {
    // Arriving, or coming round the far side of the world: everything is laid out afresh.
    if (Math.hypot(guest.x - this.last.x, guest.z - this.last.z) > 40) {
      for (const p of this.pieces) if (p.held < 0) p.on = false;
      for (let i = 0; i < this.wanted; i++) this.lay(guest, 9, REACH, 1);
    }
    this.last.copy(guest);
    let whole = 0;
    for (const p of this.pieces) {
      if (!p.on) continue;
      if (p.whole) whole++;
      p.age += dt;
      p.grown = Math.min(1, p.grown + dt * 1.3);
      const far = Math.hypot(p.at.x - guest.x, p.at.z - guest.z);
      if (p.held < 0 && (far > REACH + 26 || (!p.whole && p.age > LAST))) {
        // Small bits shrink away, and what has been left behind is used again further on.
        if (!p.whole && far < REACH) {
          p.size *= Math.exp(-dt * 5);
          p.awake = true;
          if (p.size * p.r > 0.03) {
            this.move(p, dt, hub);
            continue;
          }
        }
        p.on = false;
        this.write(p);
        continue;
      }
      if (p.awake) this.move(p, dt, hub);
      else if (p.grown < 1) this.write(p);
    }
    this.owed += dt;
    if (whole < this.wanted && this.owed > 0.35) {
      this.owed = 0;
      // Mostly ahead, where the visitor will come across it.
      const ahead = { x: guest.x + Math.sin(way) * 24, z: guest.z + Math.cos(way) * 24 };
      this.lay(ahead, 0, 34, 0.02);
    }
    this.gone = this.gone.filter(({ prop, at }) => {
      const back =
        (this.ground.uniforms.uTime.value as number) - at > 25 && Math.hypot(prop.x - guest.x, prop.z - guest.z) > 60;
      if (back) prop.hide(false);
      return !back;
    });
    this.texture.needsUpdate = true;
    this.shades?.send();
  }

  private move(p: Piece, dt: number, hub: THREE.Vector3 | null) {
    const { at, v, spin, turn } = p,
      { realm, world } = this,
      size = p.size * p.grown,
      wide = p.r * size,
      steps = dt > 0.02 ? 2 : 1,
      t = dt / steps;
    for (let s = 0; s < steps; s++) {
      if (p.held >= 0 && hub) {
        // Drawn in, then carried round in a ring.
        const go = (this.ground.uniforms.uTime.value as number) * 1.15 + p.held * 2.39996,
          ring = 2.5 + (p.held % 5) * 0.55 + wide * 0.7;
        a.set(
          hub.x + Math.cos(go) * ring,
          hub.y + Math.sin(p.held * 1.7 + go * 0.6) * 1.1 + (p.held % 3) * 0.5,
          hub.z + Math.sin(go) * ring,
        ).sub(at);
        const far = a.length();
        a.multiplyScalar(Math.min(far * 3.6, 27) / (far || 1));
        v.lerp(a, Math.min(1, t * (far < 9 ? 6 : 2.6)));
        spin.multiplyScalar(1 - Math.min(1, t * 0.7));
      } else v.y -= world.pull * t;
      const slow = Math.exp(-(world.drag ?? 0.06) * t);
      v.multiplyScalar(slow);
      at.addScaledVector(v, t);
      const rate = spin.length();
      if (rate > 14) spin.multiplyScalar(14 / rate);
      if (rate > 0.01)
        turn.premultiply(q.setFromAxisAngle(a.copy(spin).normalize(), Math.min(rate, 14) * t)).normalize();
      const h = realm.height(at.x, at.z);
      if (world.floats) {
        const deep = h + wide * 0.12 - at.y;
        if (deep > 0 && p.held < 0) {
          v.y += deep * 26 * t;
          v.multiplyScalar(Math.exp(-2.4 * t));
          spin.multiplyScalar(Math.exp(-1.6 * t));
        }
        continue;
      }
      if (at.y - wide > h + 1.5) {
        p.calm = 0;
        continue;
      }
      // The ground here, taken as a flat slope, and every corner that is below it.
      const gx = (realm.height(at.x + 0.6, at.z) - h) / 0.6,
        gz = (realm.height(at.x, at.z + 0.6) - h) / 0.6,
        steep = Math.hypot(gx, gz),
        k = steep > 1.5 ? 1.5 / steep : 1;
      n.set(-gx * k, 1, -gz * k).normalize();
      const weight = 0.4 * wide * wide * 0.7;
      let deepest = 0,
        hit = 0;
      for (const c of p.hull) {
        a.copy(c).multiplyScalar(size).applyQuaternion(turn);
        const under = (h - at.y - a.y + (a.x * gx + a.z * gz) * k) * n.y;
        if (under <= 0) continue;
        deepest = Math.max(deepest, under);
        b.crossVectors(spin, a).add(v);
        const into = b.dot(n);
        if (into < 0) {
          const arm = AN.crossVectors(a, n).lengthSq(),
            j = (-into * (into < -2 ? 1.22 : 1)) / (1 + arm / weight);
          hit = Math.max(hit, -into);
          v.addScaledVector(n, j);
          spin.addScaledVector(AN, j / weight);
          // Friction holds back whatever slides.
          b.addScaledVector(n, -into);
          const slide = b.length();
          if (slide > 1e-3) {
            b.divideScalar(slide);
            const arm2 = AN.crossVectors(a, b).lengthSq(),
              f = Math.min(j * 0.7, slide / (1 + arm2 / weight));
            v.addScaledVector(b, -f);
            spin.addScaledVector(AN, -f / weight);
          }
        }
      }
      if (deepest) {
        at.y += deepest * 0.55;
        spin.multiplyScalar(Math.exp(-1.6 * t));
        if (hit > 5 && p.held < 0) this.onDust?.(at, wide * Math.min(1, hit / 14), p.tint);
        const still = v.lengthSq() + spin.lengthSq() * wide * wide < 0.14;
        p.calm = still ? p.calm + t : 0;
      }
      // Towers and tents stand firm.
      const r = Math.min(wide * 0.6, 1);
      CLEAR.x = at.x;
      CLEAR.z = at.z;
      if (realm.solids.clear(CLEAR, r)) {
        a.set(CLEAR.x - at.x, 0, CLEAR.z - at.z).normalize();
        const into = v.dot(a);
        if (into < 0) v.addScaledVector(a, -1.4 * into);
        at.x = CLEAR.x;
        at.z = CLEAR.z;
      }
    }
    if (p.calm > 0.45 && p.held < 0) {
      p.awake = false;
      v.set(0, 0, 0);
      spin.set(0, 0, 0);
    }
    if (!(Number.isFinite(at.x + at.y + at.z) && at.y > -200)) p.on = false;
    this.write(p);
  }
  private write(p: Piece) {
    const o = p.slot * 16,
      { sheet: s, shades } = this,
      size = p.on ? p.size * p.grown : 0;
    s.set([p.at.x, p.at.y, p.at.z, size, p.turn.x, p.turn.y, p.turn.z, p.turn.w], o);
    s.set([p.tint.r, p.tint.g, p.tint.b, p.heat, p.middle.x, p.middle.y, p.middle.z, p.stuff], o + 8);
    if (!shades) return;
    const h = size ? this.realm.height(p.at.x, p.at.z) : -999,
      up = Math.max(0, p.at.y - h);
    shades.set(p.slot, p.at.x, h, p.at.z, this.world.floats ? 0 : p.r * size * 0.95 * Math.exp(-up * 0.12));
  }
  dispose() {
    this.texture.dispose();
  }
}
const AN = new THREE.Vector3(),
  CLEAR = { x: 0, z: 0 };
