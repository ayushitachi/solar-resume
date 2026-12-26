// The small round map in the corner while exploring on foot. It remembers which landmarks have been found.
import type { Land } from '../types';
import { type Forest, RIM } from './forest';

const KEY = 'ayush-solar-trees';
const SIZE = 132; // drawn at this size, twice as sharp
const toMap = (v: number) => SIZE / 2 + (v / RIM) * (SIZE / 2 - 5);

export class Trailmap {
  private canvas = document.createElement('canvas');
  private me = document.createElement('i');
  private seen = new Set<string>();
  private world?: Land;
  private forest?: Forest;
  /** The map is drawn smaller on a phone. */
  private scale = 1;

  constructor(
    box: HTMLElement,
    private open: () => void,
  ) {
    this.canvas.width = this.canvas.height = SIZE * 2;
    box.replaceChildren(this.canvas, this.me);
    box.addEventListener('click', () => this.open());
    try {
      this.seen = new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
    } catch {
      /* private windows keep no notes; what is found then lasts for this visit */
    }
  }
  private get names() {
    return this.world!.places.flatMap((p) => p.spots!.map((s) => s.name));
  }
  get found(): number {
    return this.names.filter((n) => this.seen.has(n)).length;
  }
  /** Returns true when this landmark is new. */
  find(i: number): boolean {
    const name = this.names[i];
    if (this.seen.has(name)) return false;
    this.seen.add(name);
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.seen]));
    } catch {
      /* as above */
    }
    this.draw();
    return true;
  }
  show(world: Land, forest: Forest) {
    this.world = world;
    this.forest = forest;
    this.scale = (this.canvas.offsetWidth || SIZE) / SIZE;
    this.draw();
  }
  /** at is a point on the ground, and turn is where the visitor faces. */
  move(at: { x: number; z: number }, turn: number) {
    const put = (v: number) => (toMap(v) * this.scale).toFixed(1);
    this.me.style.transform = `translate(${put(at.x)}px, ${put(at.z)}px) rotate(${(Math.PI - turn).toFixed(2)}rad)`;
  }
  private draw() {
    const c = this.canvas.getContext('2d')!,
      { plot } = this.forest!,
      half = SIZE / 2;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, SIZE, SIZE);
    c.save();
    c.beginPath();
    c.arc(half, half, half - 1, 0, 7);
    c.clip();
    ['#2c4a22', '#6e3a18', '#8296ae', '#5f7c30'].forEach((tone, i) => {
      c.fillStyle = tone; // summer, autumn, winter and spring
      c.fillRect(i === 1 || i === 2 ? half : 0, i > 1 ? half : 0, half, half);
    });
    c.fillStyle = '#17303a';
    c.beginPath();
    c.ellipse(toMap(14), toMap(-92), 9, 6, 0, 0, 7);
    c.fill();
    c.strokeStyle = 'rgb(243 237 226 / 0.35)';
    c.lineWidth = 1;
    for (const t of plot.trails) {
      c.beginPath();
      t.forEach((p) => c.lineTo(toMap(p.x), toMap(p.y)));
      c.stroke();
    }
    const names = this.names;
    plot.spots.forEach((s, i) => {
      c.beginPath();
      c.arc(toMap(s.x), toMap(s.z), 2.6, 0, 7);
      if (this.seen.has(names[i])) {
        c.fillStyle = '#ffe3a8';
        c.fill();
      } else {
        c.strokeStyle = 'rgb(243 237 226 / 0.8)';
        c.stroke();
      }
    });
    c.restore();
  }
}
