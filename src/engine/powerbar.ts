// The row of powers in the corner: what there is, which key it is on, and when it can be used again.
import type { Power, Powers } from './powers';

const ICONS: Record<Power, string> = {
  slash: '<path d="M4 25C13 21 22 13 27 4c-2 11-10 20-23 21Z"/><path d="M12 29c7-3 13-8 17-15" class="thin"/>',
  pull: '<circle cx="16" cy="16" r="3.4"/><path d="M16 4a12 12 0 0 1 12 12M28 16l-4-3m4 3 3-4M16 28A12 12 0 0 1 4 16m0 0 4 3m-4-3-3 4" class="thin"/><path d="M16 9.5a6.5 6.5 0 0 1 6.5 6.5M16 22.5A6.5 6.5 0 0 1 9.5 16" class="thin"/>',
  push: '<circle cx="16" cy="16" r="2.6"/><path d="M16 9V2m-3 3 3-3 3 3M16 23v7m-3-3 3 3 3-3M9 16H2m3-3-3 3 3 3M23 16h7m-3-3 3 3-3 3" class="thin"/>',
  fire: '<path d="M17 2c1 6 8 9 8 17a9 9 0 0 1-18 0c0-4 2-6 4-9 0 3 1 4 3 5 1-4 0-8 3-13Z"/>',
  gate: '<path d="M2 6c5 2.5 23 2.5 28 0l-1 5H3Z"/><path d="M8 11v18M24 11v18M5 17h22" class="thin"/>',
};
/** Name, key, and what it does. */
export const LIST: [power: Power, name: string, key: string, does: string][] = [
  [
    'slash',
    'Slash',
    'f',
    'Cuts whatever is ahead. A right click cuts where you point. Four in a row end in a triple cut.',
  ],
  ['pull', 'Pull', 'g', 'Hold to draw things in, and let go to throw them.'],
  ['push', 'Push', 'r', 'Sends everything round you flying.'],
  ['fire', 'Fire', 't', 'An arrow of fire that bursts where it lands.'],
  ['gate', 'Gate', 'x', 'Opens a gate. Everything inside its circle is cut to pieces.'],
];

export class PowerBar {
  private buttons = new Map<Power, HTMLButtonElement>();
  private shown = new Map<Power, number>();

  constructor(
    private box: HTMLElement,
    private powers: () => Powers | undefined,
    /** Told each time something is used. */
    private used: () => void,
  ) {
    for (const [power, name, key, does] of LIST) {
      const b = document.createElement('button');
      b.title = does;
      b.setAttribute('aria-label', `${name}. ${does}`);
      b.setAttribute('aria-keyshortcuts', key.toUpperCase());
      b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[power]}</svg><span>${name}</span><kbd>${key.toUpperCase()}</kbd>`;
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        this.press(power);
      });
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
        b.addEventListener(end, () => this.lift(power));
      b.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press must not open a menu
      b.addEventListener('keydown', (e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) this.press(power);
      });
      b.addEventListener('keyup', () => this.lift(power));
      b.addEventListener('blur', () => this.lift(power));
      this.buttons.set(power, b);
      box.append(b);
    }
  }
  show(on: boolean) {
    this.box.hidden = !on;
  }
  press(power: Power) {
    if (this.powers()?.cast(power)) this.used();
  }
  lift(power: Power) {
    if (power === 'pull') this.powers()?.release();
  }
  /** Returns true if the key belongs to a power. */
  key(key: string, down: boolean, again = false): boolean {
    const k = key.toLowerCase(),
      i = LIST.findIndex(([, , own], n) => own === k || String(n + 1) === k);
    if (i < 0) return false;
    if (!down) this.lift(LIST[i][0]);
    // Holding the key for a slash keeps slashing.
    else if (!again || LIST[i][0] === 'slash') this.press(LIST[i][0]);
    return true;
  }
  update() {
    const p = this.powers();
    if (!p) return;
    for (const [power, b] of this.buttons) {
      const wait = power === 'slash' ? 0 : Math.round(p.wait(power) * 60) / 60;
      if (this.shown.get(power) !== wait) {
        this.shown.set(power, wait);
        b.style.setProperty('--wait', String(wait));
        b.classList.toggle('resting', wait > 0);
      }
      if (power === 'pull') b.classList.toggle('held', p.busy);
    }
  }
}
