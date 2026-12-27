// Time near the black hole. A clock deep in its pull runs slow, so everything far away seems to race: hover close for a
// minute, and years go by on the planets. They really do go round that many times meanwhile.
import { GM_SUN } from './physics';

/** A year is one trip of Afrek round the Sun, 37 units out. */
const YEAR = 2 * Math.PI * Math.sqrt(37 ** 3 / GM_SUN);
/**
 * A clock at rest runs at the square root of 1 - rs / r. Where a ship can hover here, that is only a few percent. So the
 * law is kept, and raised to a power, which makes this hole as fierce as one spinning at nearly the speed of light.
 */
const EXAGGERATE = 26;
const MOST = 90;
/** Beyond these distances the effect fades to nothing, so that flying near the planets stays as it was. */
const FADE = [260, 420];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
/** Years as words: exact when there are few of them. */
export function span(years: number) {
  const months = Math.floor(years * 12);
  if (months < 12) return plural(months, 'month');
  if (years >= 10) return plural(Math.floor(years), 'year');
  return months % 12
    ? `${plural(Math.floor(years), 'year')}, ${plural(months % 12, 'month')}`
    : plural(months / 12, 'year');
}
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export class Dilation {
  /** How many seconds pass far away during one here. */
  rate = 1;
  /** The visit under way: the pilot's seconds, and everyone else's years. */
  private mine = 0;
  private theirs = 0;
  /** Years gone by on the planets over every visit. It shows on their faces. */
  aged = 0;
  private near = false;

  /** `away` is the distance from the middle of the hole, in units of its radius `rs`. */
  static rate(away: number, rs: number) {
    if (away >= FADE[1]) return 1;
    const full = Math.min(MOST, Math.max(1 - rs / away, 0.01) ** (-EXAGGERATE / 2)),
      k = Math.min(1, Math.max(0, (FADE[1] - away) / (FADE[1] - FADE[0])));
    return 1 + (full - 1) * k * k * (3 - 2 * k);
  }
  /**
   * Move both clocks on by dt of the pilot's time, while the planets move on by `step` at the normal rate. `stretch` is how
   * much the pilot's own speed slows their clock. Returns the words for a visit that has just ended.
   */
  update(dt: number, step: number, away: number, rs: number, stretch: number): string | null {
    this.rate = Dilation.rate(away, rs);
    if (this.rate > 1.12) {
      if (!this.near) this.mine = this.theirs = 0;
      this.near = true;
      const years = (step * this.rate) / YEAR;
      this.mine += dt / stretch;
      this.theirs += years;
      this.aged += years;
    } else if (this.near && this.rate < 1.04) return this.leave();
    return null;
  }
  /** Back in ordinary time. */
  leave(): string | null {
    const { mine, theirs, near } = this;
    this.near = false;
    this.rate = 1;
    if (!near || theirs < 1) return null;
    return `Back in ordinary time. You were gone for ${clock(mine)}. On the planets, ${span(theirs)} went by.`;
  }
  /** What the two clocks say, or nothing in ordinary time. */
  read(ratePerSecond: number) {
    if (!this.near) return null;
    return {
      mine: clock(this.mine),
      theirs: span(this.theirs),
      note: `One minute here is ${span((60 * ratePerSecond * this.rate) / YEAR)} there.`,
    };
  }
  /** How changed the worlds look, from 0 to 1. Most of it comes in the first century. */
  get change() {
    return 1 - Math.exp(-this.aged / 55);
  }
  forget() {
    this.aged = 0;
  }
}
