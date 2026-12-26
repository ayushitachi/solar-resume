// Visitor stars: everyone who leaves their name gets a star in the sky. All of them are one draw call.
// Without a server to keep them, none of this shows.
import * as THREE from 'three';
import type { Uniforms } from '../types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const MOST = 500,
  FAR = 2600,
  KEY = 'ayush-solar-star';

export interface VisitorStar {
  id: string;
  name: string;
  message: string;
  /** Left from this browser, and not approved yet. Only this visitor sees it. */
  waiting?: boolean;
}

/** Two numbers from 0 to 1 that are always the same for the same star. */
function scatter(id: string): [number, number] {
  let a = 2166136261,
    b = 5381;
  for (const c of id) {
    a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    b = Math.imul(b, 33) ^ c.charCodeAt(0);
  }
  const mix = (n: number) => {
    n = Math.imul(n ^ (n >>> 15), 2246822507);
    n = Math.imul(n ^ (n >>> 13), 3266489909);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return [mix(a), mix(b)];
}

interface Actions {
  camera: THREE.PerspectiveCamera;
  /** Where the black hole is, so that no star is drawn on top of it. */
  hole: THREE.Vector3;
  time: THREE.IUniform<number>;
  /** Turn the view so a star can be seen. */
  face: (at: THREE.Vector3) => void;
}

export class Visitors {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  stars: VisitorStar[] = [];
  /** The star whose words are on screen. */
  open: number | null = null;
  private at = new Float32Array(MOST * 3);
  private look = new Float32Array(MOST * 2);
  private card = $('visitor');
  private box = $<HTMLDialogElement>('guest');
  private u: Uniforms;
  private p = new THREE.Vector3();
  private size = { w: 0, h: 0 };

  constructor(private act: Actions) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3));
    g.setAttribute('aLook', new THREE.BufferAttribute(this.look, 2));
    g.setDrawRange(0, 0);
    this.u = { uTime: act.time, uPx: { value: 1 }, uOpen: { value: -1 } };
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: /* glsl */ `
attribute vec2 aLook; uniform float uTime, uPx, uOpen; varying vec3 vC;
void main(){
  float me = step(abs(aLook.y - uOpen), .5), beat = .86 + .14 * sin(uTime * (.7 + aLook.x) + aLook.x * 40.), faint = step(aLook.x, -.5);
  if (faint > .5) beat = .30 + .18 * sin(uTime * 1.6);
  vC = mix(mix(vec3(1., .78, .48), vec3(.62, .80, 1.), step(.6, fract(aLook.x * 7.31 + 1.))), vec3(1., .94, .82), me) * (beat + me * .9);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = (17. + me * 9.) * uPx;
}`,
        fragmentShader: /* glsl */ `
varying vec3 vC;
void main(){
  vec2 p = abs(gl_PointCoord - .5) * 2.; float r = length(p), core = exp(-r * r * 46.) * 2.6, halo = exp(-r * 6.) * .30;
  float ray = (exp(-p.x * 26.) * exp(-p.y * 4.5) + exp(-p.y * 26.) * exp(-p.x * 4.5)) * .55;
  gl_FragColor = vec4(vC * (core + halo + ray) * smoothstep(1., .65, r), 1.);
}`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 1;
    $('openGuest').addEventListener('click', () => this.show());
    $('closeGuest').addEventListener('click', () => this.box.close());
    this.box.addEventListener('keydown', (e) => e.stopPropagation()); // letters typed here must not steer anything
    this.box.addEventListener('click', (e) => {
      if (e.target === this.box) this.box.close();
    });
    $('guestForm').addEventListener('submit', (e) => {
      e.preventDefault();
      void this.send();
    });
  }

  /** Fetch the approved stars. */
  async load() {
    let stars: VisitorStar[];
    try {
      const answer = await fetch('./api/stars');
      if (!answer.ok || !answer.headers.get('content-type')?.includes('json')) return;
      ({ stars } = await answer.json());
    } catch {
      return;
    }
    const mine = this.mine();
    if (mine && !stars.some((s) => s.id === mine.id)) stars.push({ ...mine, waiting: true });
    this.stars = stars.slice(-MOST);
    this.place();
    $('openGuest').hidden = false;
  }
  private mine(): VisitorStar | null {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  }
  private place() {
    const hole = this.act.hole.clone().normalize();
    this.stars.forEach((s, i) => {
      const [a, b] = scatter(s.id);
      let turn = a * Math.PI * 2;
      const lift = (-32 + b * 42) * (Math.PI / 180), // the band of sky behind the whole system
        set = () => this.p.set(Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift));
      if (set().dot(hole) > 0.955) turn += 0.6;
      set()
        .multiplyScalar(FAR)
        .toArray(this.at, i * 3);
      this.look.set([s.waiting ? -1 : a, i], i * 2);
    });
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = g.attributes.aLook.needsUpdate = true;
    g.setDrawRange(0, this.stars.length);
  }

  private onScreen(i: number) {
    this.p.fromArray(this.at, i * 3).project(this.act.camera);
    return { x: (this.p.x * 0.5 + 0.5) * innerWidth, y: (-this.p.y * 0.5 + 0.5) * innerHeight, z: this.p.z };
  }
  /** The star near a point on the screen, if there is one. */
  pick(x: number, y: number, reach: number): number | null {
    let best: number | null = null;
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.onScreen(i),
        d = Math.hypot(s.x - x, s.y - y);
      if (s.z < 1 && d < reach) {
        reach = d;
        best = i;
      }
    }
    return best;
  }
  read(i: number | null) {
    if (i === this.open) return;
    this.open = i;
    this.u.uOpen.value = i ?? -1;
    this.card.hidden = i === null;
    if (i === null) return;
    const s = this.stars[i],
      name = document.createElement('b'),
      words = document.createElement('p');
    name.textContent = s.waiting ? `${s.name} (waiting for approval)` : s.name;
    words.textContent = s.message;
    this.card.replaceChildren(name, words);
    this.size = { w: this.card.offsetWidth, h: this.card.offsetHeight };
  }
  /** Called every frame. */
  update(shown: boolean, ratio: number) {
    this.points.visible = this.stars.length > 0;
    this.u.uPx.value = ratio;
    if (this.open === null) return;
    if (!shown) return this.read(null);
    const s = this.onScreen(this.open),
      { w, h } = this.size,
      seen = s.z < 1 && s.x > 0 && s.x < innerWidth && s.y > 0 && s.y < innerHeight,
      x = Math.max(12, Math.min(innerWidth - w - 12, s.x - w / 2)),
      y = s.y + 16 + h > innerHeight - 90 ? s.y - h - 16 : s.y + 16;
    this.card.style.visibility = seen ? 'visible' : 'hidden';
    this.card.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  private show() {
    this.list();
    $('guestNote').textContent = '';
    this.box.showModal();
  }
  private list() {
    const rows = this.stars
      .map((s, i) => {
        const li = document.createElement('li'),
          b = document.createElement('button'),
          name = document.createElement('b'),
          words = document.createElement('span');
        name.textContent = s.name;
        words.textContent = s.waiting ? `${s.message} (waiting for approval)` : s.message;
        b.append(name, words);
        b.title = 'Find this star';
        b.addEventListener('click', () => this.find(i));
        li.append(b);
        return li;
      })
      .reverse();
    $('guests').replaceChildren(...rows.slice(0, 60));
    $('guestsTitle').textContent = this.stars.length ? 'Already up there' : 'Nobody is up there yet. Be the first.';
  }
  private find(i: number) {
    this.box.close();
    this.act.face(new THREE.Vector3().fromArray(this.at, i * 3));
    this.read(null);
    this.read(i);
  }
  private async send() {
    const form = $<HTMLFormElement>('guestForm'),
      note = $('guestNote'),
      send = $<HTMLButtonElement>('guestSend'),
      data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    send.disabled = true;
    note.textContent = 'Sending it up…';
    try {
      const answer = await fetch('./api/stars', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(data),
        }),
        body = await answer.json();
      if (!answer.ok) throw new Error(body.error);
      const star: VisitorStar = { id: body.id, name: data.name.trim(), message: data.message.trim() };
      try {
        localStorage.setItem(KEY, JSON.stringify(star));
      } catch {
        /* private windows keep no notes; the star is still on its way */
      }
      form.reset();
      this.stars = [...this.stars.filter((s) => !s.waiting), { ...star, waiting: true }].slice(-MOST);
      this.place();
      this.find(this.stars.length - 1);
    } catch (error) {
      note.textContent =
        error instanceof Error && error.message ? error.message : 'That did not get through. Try again.';
    } finally {
      send.disabled = false;
    }
  }
}
