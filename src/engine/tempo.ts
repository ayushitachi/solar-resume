/**
 * Decides which screen refreshes get a new picture. Drawing on every one keeps the graphics card working flat out on a fast
 * screen, which makes a laptop hot and loud and is hard to see.
 */
export type Tempo = 'full' | 'calm' | 'away';

/**
 * The least time between two pictures, in ms. A picture can only appear on a refresh, so these sit a little under the times
 * aimed for, 16.7 and 33.3. Screens of 60 to 100 Hz then draw on every refresh, and 120 Hz ones on every second.
 */
const GAP = { full: 9.2, calm: 26.2 };
const SETTLE = 4000; // ms the camera may take to come to rest after someone lets go
const LEAVE = 5000; // ms without focus before the picture stops

export class Metronome {
  /** When someone last steered, and when they last showed any sign of being here. */
  private steered = -Infinity;
  private seen = 0;

  constructor() {
    const here = () => {
        this.seen = performance.now();
      },
      steer = () => {
        this.steered = this.seen = performance.now();
      };
    for (const type of ['pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup', 'input'])
      addEventListener(type, steer, { capture: true, passive: true });
    addEventListener('pointermove', (e) => (e.buttons ? steer() : here()), { capture: true, passive: true });
    addEventListener('focus', here);
    addEventListener('blur', here); // the wait starts when they leave
    here();
  }
  /** How often to draw now. reading: words are open. moving: something is under way that has to play out smoothly. */
  now(reading: boolean, moving: boolean): Tempo {
    if (moving) return 'full';
    const t = performance.now();
    if (!document.hasFocus() && t - this.seen > LEAVE) return 'away';
    return reading && t - this.steered > SETTLE ? 'calm' : 'full';
  }
  /** Whether this refresh gets a picture, given how many ms have passed since the last one. */
  due(tempo: Tempo, since: number): boolean {
    return tempo !== 'away' && since >= GAP[tempo];
  }
}
