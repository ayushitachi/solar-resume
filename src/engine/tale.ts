// The story so far: which chapters the visitor has begun and finished. The words are in content/tale.ts, and each world tells
// its own chapter (see caravans.ts for the first).
import { CHAPTERS } from '../content/tale';
import type { Folk } from '../types';

const KEY = 'ayush-solar-tale';

/** A chapter as it is played on the ground. */
export interface Chapter {
  /** Show the world as it is once the chapter is over, for the guided voyage. */
  filming: boolean;
  /** Called on each frame while the visitor can move about. */
  play(dt: number, at: { x: number; z: number }, tell: Telling): void;
}
/** What a chapter can ask of the page. */
export interface Telling {
  riding: boolean;
  /** The visitor has come to where something can be done. */
  near(): void;
  /** Nothing has happened for a while. */
  nudge(): void;
  note(note: number, force: number): void;
  /** A step is done. */
  step(): void;
  /** The chapter is over, and the world has shown it. */
  done(): void;
}

class Tale {
  private saved: { heard: boolean; steps: Record<string, number> } = { heard: false, steps: {} };

  constructor() {
    try {
      const old = JSON.parse(localStorage.getItem(KEY) ?? 'null');
      if (old && typeof old === 'object')
        this.saved = { heard: !!old.heard, steps: { ...(old.steps as Record<string, number>) } };
    } catch {
      /* private windows keep no notes; the story then lasts for this visit */
    }
  }
  private keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.saved));
    } catch {
      /* as above */
    }
  }
  /** Has the first signal been tuned in? */
  get heard() {
    return this.saved.heard;
  }
  hear() {
    this.saved.heard = true;
    this.keep();
  }
  /** How many steps of a world's chapter are done. */
  step(world: string) {
    return this.saved.steps[world] ?? 0;
  }
  /** Is there a chapter here that isn't over? */
  open(world: string) {
    return world in CHAPTERS && this.step(world) < CHAPTERS[world].nudge.length;
  }
  advance(world: string) {
    if (!this.open(world)) return;
    this.saved.steps[world] = this.step(world) + 1;
    this.keep();
  }
  /** The worlds that have their note back. */
  get found() {
    return Object.keys(CHAPTERS).filter((w) => !this.open(w));
  }
  says(world: string, who: Folk): string {
    const lines = this.open(world) ? CHAPTERS[world].folk[who.name] : undefined;
    return lines ? lines[Math.min(this.step(world), lines.length - 1)] : who.says;
  }
  clear() {
    this.saved = { heard: false, steps: {} };
    this.keep();
  }
}
export const tale = new Tale();
