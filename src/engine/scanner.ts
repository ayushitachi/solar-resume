// The scanner: a ring of light that spreads out, and a mark on everything lost that answers it. What answers keeps calling for
// a while, and its call gets clearer as you get closer.
import * as THREE from 'three';
import type { Site } from './lost';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const SPEED = 75, // how fast the ring spreads
  REACH = 340,
  HOLD = 50, // seconds an answer stays on the screen
  REST = 2.5; // seconds before it can be used again

const RING = {
  vertexShader: /* glsl */ `varying vec2 vQ; uniform float uFar; void main(){ vQ = uv; vec3 d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(d * max(uFar - (1. - uv.x) * min(uFar, 16.), .01), 1.); }`,
  fragmentShader: /* glsl */ `varying vec2 vQ; uniform float uAmt; void main(){ float x = clamp(vQ.x, 0., 1.), k = x * x * x; gl_FragColor = vec4(vec3(.40, .86, 1.) * (k * k * .55 + smoothstep(.97, 1., x) * .9) * uAmt, 1.); }`,
};

interface Mark {
  site: Site;
  node: HTMLButtonElement;
  name: HTMLElement;
  far: HTMLElement;
  until: number;
  /** When it calls next. */
  next: number;
  text: string;
}
interface Wiring {
  camera: THREE.PerspectiveCamera;
  sites: Site[];
  /** Play three notes. `clear` runs from 0, mostly noise, to 1. */
  call: (notes: number[], clear: number, side: number) => void;
  ping: () => void;
  go: (key: string) => void;
}

export class Scanner {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private marks: Mark[];
  private far = Infinity;
  private from = new THREE.Vector3();
  private heard = new Set<string>();
  private now = 0;
  private last = -Infinity;
  private p = new THREE.Vector3();
  /** Called when the ring has gone all the way: how many answered. */
  onDone: (answers: number) => void = () => {};

  constructor(private to: Wiring) {
    const g = new THREE.BufferGeometry(),
      pos: number[] = [],
      uv: number[] = [],
      index: number[] = [],
      N = 160;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      for (const x of [0, 1]) {
        pos.push(Math.cos(a), 0, Math.sin(a));
        uv.push(x, i / N);
      }
      if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...RING,
        uniforms: { uFar: { value: 1 }, uAmt: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    this.marks = to.sites.map((site) => {
      const node = document.createElement('button'),
        name = document.createElement('b'),
        far = document.createElement('span');
      node.className = 'mark';
      node.style.setProperty('--tone', site.place.color);
      node.append(document.createElement('i'), name, far);
      node.addEventListener('click', () => to.go(site.key));
      $('labels').append(node);
      return { site, node, name, far, until: 0, next: 0, text: '' };
    });
  }

  /** Send out a pulse. Returns false while it is still getting its breath back. */
  scan(from: THREE.Vector3) {
    if (this.now - this.last < REST || this.far < REACH) return false;
    this.last = this.now;
    this.from.copy(from);
    this.far = 0;
    this.heard.clear();
    this.to.ping();
    return true;
  }
  /** Is there anything of it on the screen? */
  get busy() {
    return this.far < REACH || this.marks.some((m) => m.until > this.now);
  }
  stop() {
    this.far = Infinity;
    this.mesh.visible = false;
    for (const m of this.marks) m.until = 0;
    this.place(false, null, null);
  }
  private call(m: Mark, away: number) {
    const s = this.p.copy(m.site.pos).project(this.to.camera),
      side = clamp(s.z > 1 ? -s.x : s.x, -1, 1) * 0.7;
    this.to.call(m.site.place.call, 1 - smoothstep(away, 8, 120), side);
  }
  /** `controls` is the part of the screen to stay out of. `pilot` is where the visitor's ship is, if they are flying it. */
  update(dt: number, shown: boolean, pilot: THREE.Vector3 | null, controls: DOMRect | null) {
    this.now += dt;
    if (this.far < REACH) {
      this.far += dt * SPEED * (1 + this.far / 160);
      this.mesh.position.copy(this.from);
      this.mesh.material.uniforms.uFar.value = this.far;
      this.mesh.material.uniforms.uAmt.value = 1 - smoothstep(this.far, REACH * 0.45, REACH);
      this.mesh.visible = shown && this.far < REACH;
      for (const m of this.marks) {
        const away = m.site.pos.distanceTo(this.from);
        if (away > this.far || this.heard.has(m.site.key)) continue;
        this.heard.add(m.site.key);
        m.until = this.now + HOLD;
        m.next = this.now + 5;
        this.call(m, away);
      }
      if (this.far >= REACH) this.onDone(this.heard.size);
    }
    // The nearest one that hasn't been found goes on calling, faster as you close in.
    if (shown && pilot) {
      let near: Mark | null = null,
        d = Infinity;
      for (const m of this.marks) {
        const e = m.site.pos.distanceTo(pilot);
        if (m.until > this.now && !m.site.found && e < d) {
          near = m;
          d = e;
        }
      }
      if (near && this.now > near.next) {
        near.next = this.now + lerp(1.7, 5, smoothstep(d, 6, 130));
        near.until = Math.max(near.until, this.now + (d < 60 ? 20 : 0)); // it doesn't fade while you are closing in
        this.call(near, d);
      }
    }
    this.place(shown, pilot, controls);
  }
  /** Pin the marks over what answered, or at the edge of the screen on the side it lies. */
  private place(shown: boolean, pilot: THREE.Vector3 | null, controls: DOMRect | null) {
    const { camera } = this.to,
      w = innerWidth,
      h = innerHeight,
      arrows: { x: number; y: number }[] = [];
    for (const m of this.marks) {
      const left = m.until - this.now,
        away = pilot ? pilot.distanceTo(m.site.pos) : 0,
        on = shown && left > 0 && !(pilot && away < m.site.radius * 1.6);
      m.node.classList.toggle('show', on);
      if (!on) continue;
      const s = this.p.copy(m.site.pos).project(camera),
        behind = s.z > 1;
      let x = s.x * (behind ? -1 : 1),
        y = s.y * (behind ? -1 : 1);
      const edgeX = 1 - 130 / w,
        edgeY = 1 - 190 / h,
        out = behind || Math.abs(x) > edgeX || Math.abs(y) > edgeY;
      if (out) {
        const k = 1 / Math.max(Math.abs(x) / edgeX, Math.abs(y) / edgeY, 1e-3);
        x *= k;
        y *= k;
      }
      // Words over the controls couldn't be read, and would be in the way. Point at it from above them instead.
      const top = controls?.width ? 1 - ((controls.y - 40) / h) * 2 : -1,
        under = !!controls?.width && (x * 0.5 + 0.5) * w > controls.x - 170 && y < top;
      if (under) y = top;
      if (out || under) {
        // Arrows can end up in the same corner, so they stack upward.
        while (arrows.some((a) => Math.abs(a.x - x) * w < 640 && Math.abs(a.y - y) * h < 90)) y += 94 / h;
        arrows.push({ x, y });
      }
      m.node.classList.toggle('left', x > 0.6);
      m.node.classList.toggle('out', out || under);
      m.node.style.setProperty('--turn', `${(under && !out ? Math.PI : Math.atan2(x * w, y * h)).toFixed(2)}rad`);
      m.node.style.transform = `translate(${((x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - y * 0.5) * h).toFixed(1)}px)`;
      m.node.style.opacity = String(clamp(left / 4, 0, 1));
      const text = `${m.site.found ? m.site.place.name : 'Something lost'}|${pilot ? `${away.toFixed(0)} away` : m.site.found ? 'You have been here' : 'Not found yet'}`;
      if (text !== m.text) {
        m.text = text;
        [m.name.textContent, m.far.textContent] = text.split('|');
        m.node.style.setProperty('--wide', `${m.node.offsetWidth}px`);
      }
    }
  }
}
