// Story charts: how a piece of work fits together, painted on a sail beside its landmark. A light runs along the path from
// the first step to the last, the way a request does. Some charts float or fly, and turn to face the visitor. The rest stand
// on two posts.
import * as THREE from 'three';
import type { Ground } from './ground';
import { lantern } from './harbour';
import { Fleet, Kit, Of } from './joinery';
import { C, V } from './models';
import type { XZ } from './realm';

/** How a chart is held up: afloat, on two posts, under paper balloons or lanterns, or under glass floats in the sea. */
export type Stand = 'raft' | 'posts' | 'balloons' | 'lanterns' | 'floats';
/** What is painted on one sail. */
export interface Painting {
  title: string;
  steps: string[];
}

const W = 1024,
  H = 720;
/** The cloth, in metres: how wide, and where its lower and upper edges are. */
const WIDE = 14.4,
  LOW = 3.2,
  TOP = LOW + (WIDE * H) / W;
const TITLE = '66px Marcellus',
  LABEL = '54px Marcellus';
/** How far each post stands from the middle, and how far it goes down. */
const FOOT = 6.6,
  DEEP = 34;
/** Where each step stands. They are read like words on a page. */
const BOXES = [
  [54, 156],
  [570, 156],
  [54, 452],
  [570, 452],
];
const BOX_W = 400,
  BOX_H = 206;
/** How far along the light is when it reaches a step, and how far it goes before the next one. */
const LEG = 0.3,
  REST = 0.05;

/** Break a label into lines that fit. */
function lines(c: CanvasRenderingContext2D, text: string, room: number) {
  const out: string[] = [];
  for (const word of text.split(' ')) {
    const last = out.at(-1);
    if (last !== undefined && c.measureText(`${last} ${word}`).width <= room) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

/** Red holds the ink, green how far along the path a point is, and blue where the light may show. */
function paint(canvas: HTMLCanvasElement, { title, steps }: Painting) {
  const scale = canvas.width / W,
    /** One sheet for each colour. They are laid over one another at the end. */
    sheet = (tone: string) => {
      const s = document.createElement('canvas');
      s.width = canvas.width;
      s.height = canvas.height;
      const c = s.getContext('2d')!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, s.width, s.height);
      c.scale(scale, scale);
      c.lineCap = c.lineJoin = 'round';
      c.fillStyle = c.strokeStyle = tone;
      return c;
    },
    ink = sheet('#f00'),
    along = sheet('#0f0'),
    light = sheet('#00f'),
    // Letters as thick as a brush makes them.
    write = (text: string, x: number, y: number, room: number) => {
      ink.lineWidth = 2.6;
      ink.fillText(text, x, y, room);
      ink.strokeText(text, x, y, room);
    },
    green = (v: number) => `rgb(0 ${Math.round(v * 255)} 0)`;
  ink.textBaseline = 'middle';
  ink.font = TITLE;
  write(title, 56, 82, W - 112);
  ink.fillRect(58, 126, 120, 5);
  const boxes = steps.map((_, i) => BOXES[i]);
  // The wide marks go first, so that the edges of the light always know how far along they are.
  boxes.forEach(([x, y], i) => {
    along.fillStyle = green(i * LEG + REST);
    along.fillRect(x - 14, y - 14, BOX_W + 28, BOX_H + 28);
  });
  boxes.slice(1).forEach(([x, y], i) => {
    const [fx, fy] = boxes[i],
      level = fy === y,
      a = level ? { x: fx + BOX_W + 16, y: fy + BOX_H / 2 } : { x: fx + BOX_W / 2, y: fy + BOX_H + 14 },
      b = level ? { x: x - 20, y: y + BOX_H / 2 } : { x: x + BOX_W / 2, y: y - 20 },
      // Down one side, across, and down again.
      mid = (a.y + b.y) / 2,
      path = level ? [a, b] : [a, { x: a.x, y: mid }, { x: b.x, y: mid }, b],
      draw = (c: CanvasRenderingContext2D, wide: number) => {
        c.lineWidth = wide;
        c.beginPath();
        path.forEach((p) => c.lineTo(p.x, p.y));
        c.stroke();
      },
      fade = along.createLinearGradient(a.x, a.y, b.x, level ? b.y : a.y);
    fade.addColorStop(0, green(i * LEG + REST + 0.03));
    fade.addColorStop(1, green((i + 1) * LEG + REST));
    along.strokeStyle = fade;
    draw(along, level ? 40 : 34);
    draw(light, 14);
    draw(ink, 6);
    const [dx, dy] = level ? [1, 0] : [0, 1];
    ink.beginPath();
    ink.moveTo(b.x + dx * 10, b.y + dy * 10);
    ink.lineTo(b.x - dx * 16 - dy * 15, b.y - dy * 16 - dx * 15);
    ink.lineTo(b.x - dx * 16 + dy * 15, b.y - dy * 16 + dx * 15);
    ink.fill();
  });
  ink.font = LABEL;
  boxes.forEach(([x, y], i) => {
    for (const c of [ink, light]) {
      c.lineWidth = c === ink ? 5 : 12;
      c.beginPath();
      c.roundRect(x, y, BOX_W, BOX_H, 26);
      c.stroke();
    }
    light.fillStyle = `rgb(0 0 56)`;
    light.fill();
    const words = lines(ink, steps[i], BOX_W - 46);
    words.forEach((t, k) => write(t, x + 28, y + BOX_H / 2 + 3 + (k - (words.length - 1) / 2) * 60, BOX_W - 46));
  });
  const c = canvas.getContext('2d')!;
  c.globalCompositeOperation = 'copy';
  for (const s of [ink, along, light]) {
    c.drawImage(s.canvas, 0, 0);
    c.globalCompositeOperation = 'lighter';
  }
}

/** What holds the two spars that the cloth is tied to. */
function rig(fine: number, stand: Stand) {
  const k = new Kit(fine),
    half = WIDE / 2 + 0.35;
  if (stand === 'raft') {
    // Logs, and one mast.
    for (let i = -4; i <= 4; i++) {
      const long = 3.9 - Math.abs(i) * 0.16;
      k.tube([V(i * 0.78, 0.12, -long), V(i * 0.78, 0.12, long)], 0.4, Of.Beam, 8);
    }
    for (const z of [-2.4, 2.4]) k.tube([V(-3.5, 0.6, z), V(3.5, 0.6, z)], 0.14, Of.Beam, 6);
    k.tube([V(0, 0, -0.5), V(0, TOP + 1.5, -0.5)], (t) => 0.3 - 0.12 * t, Of.Beam, 9);
  }
  for (const y of [LOW - 0.12, TOP + 0.12]) k.tube([V(-half, y, -0.12), V(half, y, -0.12)], 0.13, Of.Beam, 7);
  if (stand !== 'raft' && stand !== 'posts') {
    const air = stand !== 'floats',
      ribbed = stand === 'lanterns',
      r = air ? 2.1 : 1.05;
    for (const [x, y] of [
      [-5.2, 4.4],
      [0, 5.6],
      [5.2, 4.4],
    ]) {
      const at = V(x, TOP + (air ? y : y * 0.55), -0.12),
        // A lantern is paper over hoops, open at both ends.
        round = ribbed
          ? Array.from({ length: 21 }, (_, i) => [
              (1.05 + 0.75 * Math.sin((i / 20) * Math.PI)) * (i % 2 ? 1 : 0.93),
              (i / 10 - 1) * 2.1,
            ])
          : Array.from({ length: 9 }, (_, i) => {
              const a = (i / 8) * Math.PI;
              return [Math.sin(a) * r * (air ? 1 - 0.18 * Math.cos(a) : 1), -Math.cos(a) * r * (air ? 1.15 : 1)];
            });
      k.lathe(round, at, air ? Of.Canvas : Of.Copper, 18);
      for (const s of [1, -1])
        k.tube([V(x + s * r * 0.3, at.y - r, -0.12), V(x + s * 1.7, TOP + 0.12, -0.12)], 0.035, Of.Rope, 4);
    }
  }
  for (const s of [1, -1]) {
    // The posts go deep, so that they reach the ground on a slope.
    if (stand === 'posts')
      k.tube([V(s * FOOT, -DEEP, -0.3), V(s * FOOT, TOP + 0.9, -0.3)], (t) => 0.27 - 0.07 * t, Of.Beam, 9);
    if (stand === 'raft') {
      k.tube([V(s * half, LOW - 0.1, -0.12), V(s * 3.3, 0.6, -2.3)], 0.035, Of.Rope, 4);
      k.tube([V(s * half, TOP + 0.1, -0.12), V(0, TOP + 1.3, -0.5)], 0.035, Of.Rope, 4);
    }
    k.tube([V(s * half, TOP + 0.1, -0.12), V(s * half, LOW, -0.12)], 0.03, Of.Rope, 4);
    lantern(k, V(s * half, TOP + 0.55, -0.12), 1.5);
  }
  return k.done();
}

const CLOTH = {
  vertex: /* glsl */ `
uniform vec4 uPose; uniform float uSize; varying vec2 vQ; varying vec3 vW, vN;
void main(){
  vQ = uv; vec3 q = position; float full = sin(uv.x * 3.14159) * sin(uv.y * 3.14159); // the wind fills the middle
  q.z += full * (.55 + .10 * sin(uTime * .9 + uPose.x)) + .03 * sin(uTime * 5. + q.x * 1.7 + q.y * 1.1) * uv.y;
  vec3 m = normalize(vec3(-cos(uv.x * 3.14159) * .16, -cos(uv.y * 3.14159) * .22, 1.)); float c = cos(uPose.w), s = sin(uPose.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
  vW = uPose.xyz + R * q * uSize; vN = R * m; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `
uniform sampler2D uChart; varying vec2 vQ; varying vec3 vW, vN;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); bool front = dot(n, rd) < 0.; if (!front) n = -n;
  vec4 mark = texture2D(uChart, front ? vQ : vec2(1. - vQ.x, vQ.y)), worn = texture2D(uDetail, vQ * vec2(1.3, .9)), weave = texture2D(uDetail, vQ * vec2(9., 7.));
  float strip = fract(vQ.x * 9.), seam = smoothstep(.03, .0, min(strip, 1. - strip)), edge = min(min(vQ.x, 1. - vQ.x) * 1.42, min(vQ.y, 1. - vQ.y));
  vec3 a = vec3(.50, .425, .315) * (.80 + .22 * worn.r + .14 * weave.g) * (1. - .20 * seam) * mix(.62, 1., smoothstep(0., .035, edge));
  a = mix(a, vec3(.016, .026, .034), mark.r * (.96 + .04 * worn.g));
  float sun = max(dot(n, uSunDir), 0.), through = max(dot(-n, uSunDir), 0.);
  vec3 c = a * (ambient(n) * .85 + SUNC * (sun * .38 * sunlit(vW, n, dist) + through * .30 * sunlit(vW, -n, dist)));
  c += a * vec3(1., .74, .48) * (.55 + .75 * vQ.y * abs(vQ.x * 2. - 1.)); // the two lamps above it
  float run = fract(uTime * .11) * 1.25 - .05, gap = mark.g - run; c += vec3(1., .50, .17) * mark.b * exp(-gap * gap * 520.) * 4.2; // the light on its way
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};

interface Board {
  pose: THREE.Vector4;
  size: { value: number };
  painting: Painting;
  canvas: HTMLCanvasElement;
  picture: THREE.CanvasTexture;
  painted: boolean;
}

/** Every chart on a world. */
export class Charts {
  private frame: Fleet;
  private boards: Board[];
  /** Where they were last looked at from. */
  private from = new THREE.Vector3(NaN);
  private clock = 0;

  constructor(
    ground: Ground,
    LAND: string,
    private stand: Stand,
    paintings: Painting[],
  ) {
    this.frame = new Fleet(
      ground,
      LAND,
      rig(ground.high ? 1 : 0.6, stand),
      paintings.map(() => ({
        tint: C(stand === 'balloons' ? '#c9a878' : stand === 'lanterns' ? '#c8402c' : '#7a604a'),
        trim: C('#94492a'),
      })),
    );
    const cloth = new THREE.PlaneGeometry(WIDE, TOP - LOW, 18, 10).translate(0, (TOP + LOW) / 2, 0.02);
    this.boards = paintings.map((painting) => {
      const canvas = document.createElement('canvas');
      canvas.width = ground.high && paintings.length < 9 ? W : 768;
      canvas.height = (canvas.width * H) / W;
      const picture = new THREE.CanvasTexture(canvas),
        board = {
          pose: new THREE.Vector4(0, -999, 0, 0),
          size: { value: 1 },
          painting,
          canvas,
          picture,
          painted: false,
        },
        m = ground.material(
          { vertexShader: LAND + CLOTH.vertex, fragmentShader: LAND + CLOTH.fragment },
          { side: THREE.DoubleSide },
        );
      picture.anisotropy = 8;
      m.uniforms = { ...ground.uniforms, uChart: { value: picture }, uPose: { value: board.pose }, uSize: board.size };
      const mesh = new THREE.Mesh(cloth, m);
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      return board;
    });
    if (![TITLE, LABEL].every((f) => document.fonts.check(f)))
      document.fonts.load(TITLE).then(() => this.boards.forEach((b) => (b.painted = false)));
  }
  /** Put one in its place, facing a visitor who has stopped at a point. raised: metres above the ground. */
  put(i: number, at: XZ, from: XZ, size: number, height: (x: number, z: number) => number, raised = 0) {
    const { pose, size: s } = this.boards[i];
    s.value = size;
    pose.set(at.x, 0, at.z, Math.atan2(from.x - at.x, from.z - at.z));
    // People can walk under one that stands on posts.
    pose.y =
      Math.max(height(at.x, at.z), ...this.feet(i).map((f) => height(f.x, f.z))) + Math.max(raised, 2.9 - LOW * size);
    this.set(i);
  }
  /** Where the two posts of one meet the ground. */
  feet(i: number): XZ[] {
    const { pose, size } = this.boards[i];
    return [1, -1].map((s) => ({
      x: pose.x + Math.cos(pose.w) * s * FOOT * size.value,
      z: pose.z - Math.sin(pose.w) * s * FOOT * size.value,
    }));
  }
  private set(i: number) {
    const { pose: p, size } = this.boards[i];
    this.frame.set(i, p.x, p.y, p.z, p.w, 0, 0, size.value);
  }
  /** Float or fly, and come round to face the one who is looking. */
  update(dt: number, eye: THREE.Vector3, height: (x: number, z: number) => number) {
    const moved = !(this.from.distanceTo(eye) < 30); // the visitor has just been brought here, so nobody saw it turn
    this.clock += dt;
    let next: Board | undefined,
      near = Infinity;
    this.boards.forEach((b, i) => {
      const { pose, size } = b,
        far = Math.hypot(eye.x - pose.x, eye.z - pose.z);
      if (!b.painted && far < near) {
        near = far;
        next = b;
      }
      if (this.stand === 'posts') return;
      const way = Math.atan2(eye.x - pose.x, eye.z - pose.z),
        gap = Math.atan2(Math.sin(way - pose.w), Math.cos(way - pose.w));
      pose.w += moved ? gap : gap * Math.min(1, dt * 1.1);
      if (this.stand === 'raft') {
        // Something this long lies on the water around it, not on one wave.
        const { x, z } = pose,
          r = 5 * size.value;
        pose.y = (height(x, z) * 2 + height(x + r, z) + height(x - r, z) + height(x, z + r)) / 5;
      } else if (far < 170) {
        // One that hangs in the air or in the water comes to the height of whoever passes.
        const least = height(pose.x, pose.z) + 0.6,
          want =
            Math.max(least, eye.y - far * (this.stand === 'lanterns' ? 0.02 : 0.1) - ((TOP + LOW) / 2) * size.value) +
            Math.sin(this.clock * 0.7 + i) * 0.25;
        pose.y += (want - pose.y) * (moved ? 1 : Math.min(1, dt * 0.9));
      }
      this.set(i);
    });
    // One picture a frame, the nearest first.
    if (next) {
      paint(next.canvas, next.painting);
      next.picture.needsUpdate = next.painted = true;
    }
    this.from.copy(eye);
  }
  dispose() {
    for (const b of this.boards) b.picture.dispose();
  }
}
