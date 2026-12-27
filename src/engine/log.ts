// The discovery log: one stamp for each world someone has set foot on.
import { CHAPTERS, JOURNAL } from '../content/tale';
import { STRINGS } from '../content/inside';
import { tale } from './tale';
import type { World } from '../types';

const NS = 'http://www.w3.org/2000/svg';
const MARKS: Record<string, string> = {
  // drawn on a 100 by 100 square, middle at 50,50
  shigoto: 'M24 68V48h10v20M38 68V32h12v36M54 68V42h9v26M67 68V52h9v16M20 68h60M41 38h2M41 45h2M46 38h1M46 45h1',
  taito:
    'M46 72 47 50H53L54 72M50 50V40M50 24C60 24 66 30 64 36 70 40 66 48 58 47 54 51 46 51 42 47 34 48 30 40 36 36 34 30 40 24 50 24ZM40 60H60M42 60V56M58 60V56M30 72H70M24 72V60M20 60 24 50 28 60ZM76 72V60M72 60 76 50 80 60Z',
  srishti:
    'M50 24C57 34 61 39 61 45A11 11 0 0 1 39 45C39 39 43 34 50 24ZM22 64q7-6 14 0t14 0 14 0 14 0M28 72q6-5 11 0t11 0 11 0 11 0',
  afrek: 'M30 70q20-9 40 0-20 7-40 0ZM35 59q15-8 30 0-15 7-30 0ZM40 48q10-7 20 0-10 6-20 0ZM45 38q5-6 11 0-5 5-11 0Z',
  yachay:
    'M22 32q28 9 56 0M30 34V66M40 36V72M50 37V62M60 36V72M70 34V66M28 48h4M38 46h4M38 58h4M48 50h4M58 54h4M58 63h4M68 44h4M68 57h4',
  korero:
    'M44 70 47 40H53L56 70ZM45 40H55V32H45ZM44 32 50 26 56 32M46 52H54M45 61H55M60 34 76 29M60 38 76 43M40 34 24 29M40 38 24 43M30 72H70',
};
const KEY = 'ayush-solar-log';

interface Actions {
  /** What can be found. */
  worlds: World[];
  /** Fly to a world. */
  visit: (key: string) => void;
  /** Go into the black hole. */
  enter: () => void;
}

export class Log {
  /** The place each world was first landed at. */
  private found: Record<string, string>;
  worlds: World[];
  private visit: Actions['visit'] = () => {};
  private enter: Actions['enter'] = () => {};
  private box: HTMLElement;
  private button: HTMLElement;
  private back: Element | null = null;

  constructor() {
    this.found = {};
    try {
      this.found = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    } catch {
      /* private windows keep no notes; the log then lasts for this visit */
    }
    this.worlds = [];
    this.box = document.getElementById('log')!;
    this.button = document.getElementById('openLog')!;
    this.button.addEventListener('click', () => this.open());
    this.box.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') this.close();
      else if (e.key === 'Tab') this.keepFocus(e);
    });
    this.box.addEventListener('click', (e) => {
      if (e.target === this.box) this.close();
    });
  }
  attach({ worlds, visit, enter }: Actions) {
    Object.assign(this, { worlds, visit, enter });
    for (const k of Object.keys(this.found)) if (!worlds.some((w) => w.key === k)) delete this.found[k];
    this.count();
  }
  get size() {
    return Object.keys(this.found).length;
  }
  /** The worlds in the order they were found. */
  get order() {
    return Object.keys(this.found);
  }
  get complete() {
    return this.worlds.length > 0 && this.size >= this.worlds.length;
  }
  count() {
    this.button.textContent = `Log ${this.size}/${this.worlds.length}`;
    this.button.setAttribute('aria-label', `Discovery log, ${this.size} of ${this.worlds.length} stamps`);
  }
  /** Returns true when this world is new. */
  earn(key: string, place: string): boolean {
    if (this.found[key] || !this.worlds.some((w) => w.key === key)) return false;
    this.found[key] = place;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.found));
    } catch {
      /* as above */
    }
    this.count();
    return true;
  }
  clear() {
    this.found = {};
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* as above */
    }
    this.count();
  }

  /** A round postmark in the colour of its world. */
  stamp(world: World): SVGSVGElement {
    const has = !!this.found[world.key],
      svg = document.createElementNS(NS, 'svg'),
      id = `ring-${world.key}-${Math.random().toString(36).slice(2, 7)}`;
    const add = (tag: string, attrs: Record<string, string | number>, parent: SVGElement = svg) => {
      const n = document.createElementNS(NS, tag);
      for (const k in attrs) n.setAttribute(k, String(attrs[k]));
      parent.append(n);
      return n;
    };
    svg.setAttribute('viewBox', '-14 -14 128 128');
    svg.setAttribute('class', has ? 'stamp has' : 'stamp');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.color = has ? world.color : '';
    add('circle', { cx: 50, cy: 50, r: 60, class: 'edge' });
    if (!has) return svg;
    add('circle', { cx: 50, cy: 50, r: 37, class: 'inner' });
    add('path', { id, d: 'M50 95.5A45.5 45.5 0 1 1 50.1 95.5', fill: 'none', stroke: 'none' }); // starts at the foot, so the name sits over the top
    const t = add('text', { class: 'ringed' }),
      p = add('textPath', { href: `#${id}`, startOffset: '50%', 'text-anchor': 'middle' }, t);
    p.textContent = `${world.name} · ${world.topic}`;
    add('path', { d: MARKS[world.key], class: 'mark', transform: 'translate(50 50) scale(.86) translate(-50 -48)' });
    return svg;
  }
  open() {
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text) n.textContent = text;
      return n;
    };
    this.back = document.activeElement;
    const sheet = el('div', 'sheet'),
      head = el('div', 'head'),
      close = el('button', 'plain', 'Close'),
      grid = el('ul', 'stamps'),
      left = this.worlds.length - this.size;
    close.addEventListener('click', () => this.close());
    const h = el('h2', '', 'Discovery log');
    h.id = 'logTitle';
    head.append(h, close);
    for (const w of this.worlds) {
      const li = el('li'),
        b = el('button'),
        has = this.found[w.key];
      b.append(this.stamp(w), el('b', '', w.name), el('span', '', has ? `Landed at ${has}` : 'Not landed yet'));
      b.setAttribute(
        'aria-label',
        has ? `${w.name}, landed at ${has}. Go back` : `${w.name}, not landed yet. Go there`,
      );
      b.addEventListener('click', () => {
        this.close();
        this.visit(w.key);
      });
      li.append(b);
      grid.append(li);
    }
    // The story: a note for each world, and what has been found out so far.
    const story = el('section', 'story'),
      row = el('ol', 'notes'),
      { found } = tale,
      keys = Object.keys(STRINGS);
    for (const key of keys) {
      const li = el('li', found.includes(key) ? 'has' : ''),
        { name, color } = this.worlds.find((w) => w.key === key)!;
      li.style.setProperty('--tone', color);
      li.append(el('i'), el('span', '', name));
      row.append(li);
    }
    story.append(el('h3', '', JOURNAL.title), el('p', 'count', JOURNAL.notes(found.length, keys.length)), row);
    for (const key of found) {
      const { title, clue, truth } = CHAPTERS[key],
        d = el('div', 'entry');
      d.append(el('b', '', title));
      for (const [label, text] of [
        [JOURNAL.clue, clue],
        [JOURNAL.truth, truth],
      ]) {
        const p = el('p');
        p.append(el('span', '', `${label}: `), text);
        d.append(p);
      }
      story.append(d);
    }
    story.append(el('p', '', found.length ? JOURNAL.rest : tale.heard ? JOURNAL.begin : JOURNAL.silent));
    if (tale.heard || found.length) story.append(el('p', '', JOURNAL.question));
    const foot = el('div', 'foot');
    if (left)
      foot.append(
        el(
          'p',
          '',
          `Land on ${left === this.worlds.length ? 'every world' : left === 1 ? 'one more world' : `${left} more worlds`} and you can stop inside the black hole.`,
        ),
      );
    else {
      const b = el('button', 'enter', 'Enter the black hole');
      b.addEventListener('click', () => {
        this.close();
        this.enter();
      });
      foot.append(el('p', '', 'Every stamp is here. You can stop inside the black hole.'), b);
    }
    if (this.size || tale.heard) {
      const b = el('button', 'plain', 'Start the log again');
      b.addEventListener('click', () => {
        this.clear();
        tale.clear();
        this.close();
        this.open();
      });
      foot.append(b);
    }
    sheet.append(head, story, grid, foot);
    this.box.replaceChildren(sheet);
    this.box.hidden = false;
    document.body.classList.add('logging');
    close.focus();
  }
  close() {
    this.box.hidden = true;
    document.body.classList.remove('logging');
    if (this.back instanceof HTMLElement && this.back.isConnected) this.back.focus({ preventScroll: true });
  }
  private keepFocus(e: KeyboardEvent) {
    const all = [...this.box.querySelectorAll('button')],
      i = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.shiftKey ? i <= 0 : i === all.length - 1) {
      e.preventDefault();
      all.at(e.shiftKey ? -1 : 0)?.focus();
    }
  }
}

export const voyageLog = new Log();
