// How much to draw. The device decides unless the visitor does, and what the visitor picks is kept for next time.
import type { Level } from './ground';

const KEY = 'ayush-solar-detail';
export const CHOICES = ['auto', 'low', 'medium', 'high'] as const;
type Choice = (typeof CHOICES)[number];

export class Quality {
  choice: Choice = 'auto';
  level: Level;

  constructor(private small: boolean) {
    try {
      const kept = localStorage.getItem(KEY) as Choice;
      if (CHOICES.includes(kept)) this.choice = kept;
    } catch {
      /* private windows keep no notes; the choice then lasts for this visit */
    }
    this.level = this.wanted();
  }
  /** Phones get the middle setting. So do computers with few cores, and phones short of memory get the lowest. */
  private wanted(): Level {
    if (this.choice !== 'auto') return (CHOICES.indexOf(this.choice) - 1) as Level;
    const { deviceMemory = 8 } = navigator as { deviceMemory?: number };
    if (this.small) return deviceMemory <= 3 ? 0 : 1;
    return navigator.hardwareConcurrency <= 4 || deviceMemory <= 4 ? 1 : 2;
  }
  /** The most pixels to draw for each one on the page. */
  get ratio(): number {
    const most = { auto: this.small ? 1.5 : 1.75, low: 1, medium: 1.5, high: 1.75 }[this.choice];
    return Math.min(devicePixelRatio, most);
  }
  /** Move on to the next choice. */
  next() {
    this.choice = CHOICES[(CHOICES.indexOf(this.choice) + 1) % CHOICES.length];
    this.level = this.wanted();
    try {
      localStorage.setItem(KEY, this.choice);
    } catch {
      /* as above */
    }
  }
  /** This device fell behind. The next place to be built will have less in it. */
  ease() {
    if (this.choice === 'auto' && this.level) this.level = (this.level - 1) as Level;
  }
}
