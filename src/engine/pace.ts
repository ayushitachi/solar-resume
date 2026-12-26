/**
 * Keeps motion smooth by lowering the drawing resolution when a device can't keep up. Each kind of scene
 * remembers its own resolution, so one heavy landscape doesn't leave everything after it blurred.
 */
const WINDOW = 24; // frames to look at before deciding
const SETTLE = 12; // frames to ignore after a change
const SLOW = 1 / 53; // seconds a frame may take before it counts as slow

export class Pace {
  private scales = new Map<string, number>();
  private kind = '';
  private times: number[] = [];
  private skip = SETTLE;
  /** The scene is slow even at the lowest resolution, so there must be less of it. */
  strained = false;

  constructor(
    private full: number,
    private least: number,
  ) {}

  /** The pixel ratio to draw at now. */
  get ratio(): number {
    return Math.max(this.least, this.full * (this.scales.get(this.kind) ?? 1));
  }

  /** Move to another kind of scene. Returns true when the resolution changes. */
  enter(kind: string): boolean {
    if (kind === this.kind) return false;
    const before = this.ratio;
    this.kind = kind;
    this.strained = false;
    this.rest();
    return this.ratio !== before;
  }

  /** Forget recent frames. Call when a pause was not the scene's fault. */
  rest(): void {
    this.times.length = 0;
    this.skip = SETTLE;
  }

  /** Report how long a frame took. Returns true when the resolution should drop. */
  frame(seconds: number): boolean {
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.times.push(seconds);
    if (this.times.length < WINDOW) return false;
    // The middle value, so a single long frame is not mistaken for a slow device.
    const middle = this.times.sort((a, b) => a - b)[WINDOW >> 1];
    this.rest();
    this.strained = middle >= SLOW && this.ratio <= this.least;
    if (middle < SLOW || this.strained) return false;
    const step = Math.max(0.7, Math.min(0.88, Math.sqrt(1 / 60 / middle)));
    this.scales.set(this.kind, (this.scales.get(this.kind) ?? 1) * step);
    return true;
  }

  /** Set the full resolution, which also clears what was learned. */
  reset(full: number): void {
    this.full = full;
    this.scales.clear();
    this.strained = false;
    this.rest();
  }
}
