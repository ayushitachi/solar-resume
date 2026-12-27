// What every world you can explore has in common: how far it reaches, the shape of its ground, what is in the way, who
// lives there and what carries the visitor.
import * as THREE from 'three';
import type { Folk, View } from '../types';
import type { Crowd } from './crowd';
import type { Ground, Landmark } from './ground';
import type { Life } from './life';
import type { Stuff } from './loose';
import type { Ride } from './ride';
import type { Chapter } from './tale';
import type { Solid } from './solid';

export type XZ = { x: number; z: number };
export type Trail = THREE.Vector2[];
export interface Layout {
  spots: Landmark[];
  views: View[];
  /** Where each country begins, and the middle of it. */
  gates: THREE.Vector2[];
  hearts: THREE.Vector2[];
  /** One trail through each country, then the paths that join them up. */
  trails: Trail[];
}
/** A smooth path through a few points, with a step about every three metres. */
export function curve(points: THREE.Vector2[], step = 3): Trail {
  const c = new THREE.SplineCurve(points);
  return c.getSpacedPoints(Math.ceil(c.getLength() / step));
}
export const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Something that stands on a world and that a visitor's powers can cut or pull apart. */
export interface Prop extends XZ {
  /** How wide it is from its middle, and how tall. */
  r: number;
  h: number;
  tint: THREE.Color;
  stuff?: Stuff;
  /** The four parts it falls into, from the bottom up. Stones, if it doesn't say. */
  shape?: (part: number) => Solid;
  /** Take it away while its parts lie about, and put it back later. */
  hide: (gone: boolean) => void;
}

type Post = [x: number, z: number, r: number];
/** Where things stand, sorted into squares so that finding what is nearby is quick. */
export class Solids {
  private cells = new Map<number, Post[]>();
  private key = (x: number, z: number) => Math.floor(x / 14) * 4096 + Math.floor(z / 14);
  /** reach: how wide the widest thing is that has to keep clear of this. */
  put(x: number, z: number, r: number, reach = 1.5) {
    const far = r + reach,
      seen = new Set<number>();
    for (let a = x - far; a < x + far + 14; a += 14)
      for (let b = z - far; b < z + far + 14; b += 14) seen.add(this.key(Math.min(a, x + far), Math.min(b, z + far)));
    for (const k of seen) {
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k)!.push([x, z, r]);
    }
  }
  /** Push a circle out of whatever it overlaps. */
  clear(p: XZ, room: number): boolean {
    let hit = false;
    for (const [x, z, r] of this.cells.get(this.key(p.x, p.z)) ?? []) {
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz) || 0.001,
        gap = r + room;
      if (d < gap) {
        p.x = x + (dx / d) * gap;
        p.z = z + (dz / d) * gap;
        hit = true;
      }
    }
    return hit;
  }
  inside(x: number, z: number, room: number): boolean {
    return (this.cells.get(this.key(x, z)) ?? []).some(([a, b, r]) => Math.hypot(x - a, z - b) < r + room);
  }
}

/** The words a world uses for getting about on it. */
export interface Words {
  /** What the landmarks are, as in "3 of 19 trees found". */
  found: string;
  /** Said on arrival, with a mouse and keys, and on a touch screen. */
  keys: string;
  touch: string;
  /** The button that gets on and off, where the visitor can do both. */
  on?: string;
  off?: string;
  /** Why getting off isn't possible right here. */
  no?: string;
}

const MAP = 512; // points each way in the copy of the ground that people walk on
export abstract class Realm {
  readonly solids = new Solids();
  /** What only something big has to keep clear of, such as a camp. */
  readonly bounds = new Solids();
  readonly plot: Layout;
  abstract readonly words: Words;
  crowd!: Crowd;
  ride?: Ride;
  /** The part of the story that is told here. */
  readonly tale?: Chapter;
  /** What a visitor's powers can take apart here, besides the loose things that lie about on every world. */
  readonly props: Prop[] = [];
  protected R: () => number;
  private shade = new THREE.Color();
  private heights?: Float32Array;

  constructor(
    protected ground: Ground,
    protected LAND: string,
    /** How far the world reaches from its middle. Go past this and you come back on the other side. */
    readonly rim: number,
    /** Height of the ground before its shape is known. */
    private level: number,
  ) {
    this.plot = ground.plot;
    this.R = ground.random;
  }
  /** Metres covered by the copy of the ground. */
  get span() {
    return this.rim * 2 + 116;
  }

  /** Height of the ground, or of the water's bed where there is water. */
  height(x: number, z: number): number {
    if (!this.heights) return this.level;
    const f = (v: number) => Math.min(MAP - 1.001, Math.max(0, (v / this.span + 0.5) * MAP - 0.5)),
      u = f(x),
      v = f(z),
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      h = this.heights,
      k = j * MAP + i;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + MAP] * (1 - a) + h[k + MAP + 1] * a) * b;
  }
  /** The highest thing that something flying has to pass over here. */
  under(x: number, z: number): number {
    return this.height(x, z);
  }
  /** Is this point inside a building? */
  walled?(x: number, y: number, z: number): boolean;
  /** The height of the ground for a visitor who is at height y. A bridge only holds someone who is up on it. */
  floor?(x: number, z: number, y: number): number;
  /** Where people's feet are, which is not the ground on a deck or in a boat. */
  stand(x: number, z: number): number {
    return this.height(x, z);
  }
  /** The note a piece of ground plays as the visitor crosses it, counted up from 0. */
  note?(x: number, z: number): number;
  /** Too deep to walk. */
  wet: (x: number, z: number) => boolean = () => false;

  /** Copy the shape of the ground to where walking can use it. */
  bake(renderer: THREE.WebGLRenderer): (() => void)[] {
    const map = new THREE.WebGLRenderTarget(MAP, MAP, { type: THREE.HalfFloatType, depthBuffer: false }),
      defines = this.ground.material({ vertexShader: '', fragmentShader: '' }).defines!;
    delete defines.BAKED;
    const survey = new THREE.ShaderMaterial({
        uniforms: this.ground.uniforms,
        defines,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader:
          this.LAND +
          `varying vec2 vUv; void main(){ gl_FragColor = vec4(landExact((vUv - .5) * ${this.span.toFixed(1)}), 0., 0., 1.); }`,
      }),
      scene = new THREE.Scene(),
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), survey);
    quad.frustumCulled = false;
    scene.add(quad);
    return [
      () => {
        renderer.setRenderTarget(map);
        renderer.render(scene, this.ground.camera);
        renderer.setRenderTarget(null);
      },
      () => {
        const raw = new Uint16Array(MAP * MAP * 4);
        renderer.readRenderTargetPixels(map, 0, 0, MAP, MAP, raw);
        this.heights = new Float32Array(MAP * MAP).map((_, i) => THREE.DataUtils.fromHalfFloat(raw[i * 4]));
        map.dispose();
        survey.dispose();
        quad.geometry.dispose();
        this.crowd?.place();
      },
    ];
  }

  /** Homes, fires and everything else that stays where it is. */
  abstract furnish(life: Life): void;
  /** Bring in the people. folk: the ones who have something to say. */
  abstract settle(folk: Folk[]): void;
  /** Colour in the small map. at turns metres into the map's own size. */
  abstract paint(c: CanvasRenderingContext2D, at: (metres: number) => number, size: number): void;
  update(dt: number, eye: THREE.Vector3): void {
    // The light takes on the colour of the nearest country.
    const { colours, uniforms } = this.ground,
      away = this.plot.hearts.map((h) => 1 / (1 + Math.hypot(h.x - eye.x, h.y - eye.z)) ** 3),
      sum = away.reduce((a, b) => a + b, 0),
      tint = uniforms.uTintA.value as THREE.Color;
    tint.setScalar(0);
    away.forEach((k, i) => tint.add(this.shade.copy(colours[i % colours.length]).multiplyScalar(k / sum)));
    tint.lerp(this.shade.setScalar(1), 0.12);
    this.crowd.update(dt);
  }
  /** Pictures of its own that a world has to draw before each frame. */
  prepare?(renderer: THREE.WebGLRenderer): void;
  dispose(): void {}
}
