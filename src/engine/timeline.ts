// The living timeline. It keeps the date and the words on screen; main.ts asks it how large everything is.
import { BORN, ERAS, type When } from '../content/timeline';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const FULL_RUN = 24; // seconds to play from the first month to today
const FASTEST = 34; // months a second, however hard someone pulls the slider

/** Months since January of year 0. */
const monthOf = (year: number, month: number) => year * 12 + month - 1;
const today = new Date();
const LAST = monthOf(today.getFullYear(), today.getMonth() + 1);
const at = (when: When) => {
  if (when === 'today') return LAST;
  const [year, month] = when.split('-').map(Number);
  return monthOf(year, month);
};
const FIRST = at(ERAS[0].when);
const eras = ERAS.map((e) => ({ ...e, from: at(e.when) }));
const born = Object.fromEntries(
  Object.entries(BORN).map(([key, steps]) => [key, steps.map(([when, size]) => ({ from: at(when), size }))]),
);
const eraAt = (month: number) => eras.findLast((e) => month >= e.from) ?? eras[0];
const nameOf = (month: number) =>
  new Date(Math.floor(month / 12), Math.floor(month) % 12).toLocaleDateString('en', { month: 'long', year: 'numeric' });

export class Timeline {
  on = false;
  playing = false;
  /** The date everything is drawn at. It follows the slider. */
  month = LAST;
  /** How far the date moved in the last frame, in months. */
  moved = 0;
  private want = LAST;
  private shown = '';
  private slider = $<HTMLInputElement>('when');

  /** `closed` is called when the visitor leaves by the button or by Escape. */
  constructor(
    private reduced: boolean,
    closed: () => void,
  ) {
    this.slider.min = String(FIRST);
    this.slider.max = String(LAST);
    this.slider.addEventListener('input', () => this.seek(+this.slider.value));
    for (const e of eras) {
      const mark = document.createElement(e.stop ? 'button' : 'i');
      mark.style.setProperty('--at', String((e.from - FIRST) / (LAST - FIRST)));
      if (e.stop) {
        mark.textContent = e.stop;
        mark.addEventListener('click', () => this.seek(e.from));
      }
      $('stops').append(mark);
    }
    $('playTime').addEventListener('click', () => this.toggle());
    $('leaveTime').addEventListener('click', closed);
    $('timeline').addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      closed();
    });
  }
  /** 0 at the first month, 1 today. */
  get progress() {
    return (this.month - FIRST) / (LAST - FIRST);
  }
  /** What share of its full size something has now. 0 before it was born. */
  size(key: string) {
    if (!this.on) return 1;
    return (born[key] ?? []).findLast((s) => this.month >= s.from)?.size ?? 0;
  }
  open() {
    this.on = true;
    $('timeline').hidden = false;
    document.body.classList.add('dating');
    this.seek(FIRST);
    this.slider.focus({ preventScroll: true });
  }
  close() {
    this.on = this.playing = false;
    this.month = this.want = LAST;
    this.moved = 0;
    $('timeline').hidden = true;
    document.body.classList.remove('dating');
  }
  seek(month: number) {
    this.want = month;
    this.play(false);
  }
  toggle() {
    if (!this.playing && this.want >= LAST) this.want = FIRST;
    this.play(!this.playing);
  }
  private play(on: boolean) {
    this.playing = on;
    $('playTime').textContent = on ? 'Pause' : 'Play';
  }
  /** Move the date on. Returns the worlds that were born, or grew, on the way. */
  update(dt: number): string[] {
    if (this.playing) {
      this.want = Math.min(LAST, this.want + (dt * (LAST - FIRST)) / FULL_RUN);
      if (this.want === LAST) this.play(false);
    }
    const before = this.month,
      gap = this.want - before,
      most = dt * FASTEST,
      step = this.reduced ? gap : Math.max(-most, Math.min(most, gap * (1 - Math.exp(-dt * 6))));
    this.month = Math.abs(gap - step) < 0.03 ? this.want : before + step;
    this.moved = this.month - before;
    this.write();
    if (this.moved <= 0) return [];
    return Object.keys(born).filter((key) => born[key].some((s) => s.from > before && s.from <= this.month));
  }
  private write() {
    const era = eraAt(this.month),
      date = this.month >= LAST ? 'Today' : nameOf(this.month),
      text = `${date}|${era.title}`;
    if (this.playing) this.slider.value = String(this.want);
    if (text === this.shown) return;
    const [, title] = this.shown.split('|');
    this.shown = text;
    $('eraDate').textContent = date;
    this.slider.value = String(this.want);
    this.slider.setAttribute('aria-valuetext', `${date}. ${era.title}`);
    if (title === era.title) return;
    $('eraTitle').textContent = era.title;
    $('eraText').textContent = era.text;
  }
}
