// Story charts: how a piece of work fits together, painted on a sail that turns to face the visitor. A light runs along the
// path from the first step to the last, the way a request does.
import * as THREE from 'three';
import type { Ground } from './ground';
import { lantern } from './harbour';
import { Fleet, Kit, Of } from './joinery';
import { C, V } from './models';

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
    sheet = () => {
      const s = document.createElement('canvas');
      s.width = canvas.width;
      s.height = canvas.height;
      const c = s.getContext('2d', { willReadFrequently: true })!;
      c.fillStyle = '#000';
      c.fillRect(0, 0, s.width, s.height);
      c.scale(scale, scale);
      c.lineCap = c.lineJoin = 'round';
      c.fillStyle = c.strokeStyle = '#fff';
      return c;
    },
    ink = sheet(),
    along = sheet(),
    light = sheet(),
    // Letters as thick as a brush makes them.
    write = (text: string, x: number, y: number, room: number) => {
      ink.lineWidth = 2.6;
      ink.fillText(text, x, y, room);
      ink.strokeText(text, x, y, room);
    },
    grey = (v: number) => `rgb(${[0, 0, 0].fill(Math.round(v * 255)).join(' ')})`;
  ink.textBaseline = 'middle';
  ink.font = TITLE;
  write(title, 56, 82, W - 112);
  ink.fillRect(58, 126, 120, 5);
  const boxes = steps.map((_, i) => BOXES[i]);
  // The wide marks go first, so that the edges of the light always know how far along they are.
  boxes.forEach(([x, y], i) => {
    along.fillStyle = grey(i * LEG + REST);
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
    fade.addColorStop(0, grey(i * LEG + REST + 0.03));
    fade.addColorStop(1, grey((i + 1) * LEG + REST));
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
    light.fillStyle = grey(0.22);
    light.fill();
    const words = lines(ink, steps[i], BOX_W - 46);
    words.forEach((t, k) => write(t, x + 28, y + BOX_H / 2 + 3 + (k - (words.length - 1) / 2) * 60, BOX_W - 46));
  });
  const c = canvas.getContext('2d')!,
    [r, g, b] = [ink, along, light].map((s) => s.getImageData(0, 0, canvas.width, canvas.height).data),
    out = c.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = r[i];
    out.data[i + 1] = g[i];
    out.data[i + 2] = b[i];
    out.data[i + 3] = 255;
  }
  c.putImageData(out, 0, 0);
}

/** Logs, one mast, and the two spars that hold the cloth. */
function rig(fine: number) {
  const k = new Kit(fine),
    half = WIDE / 2 + 0.35;
  for (let i = -4; i <= 4; i++) {
    const long = 3.9 - Math.abs(i) * 0.16;
    k.tube([V(i * 0.78, 0.12, -long), V(i * 0.78, 0.12, long)], 0.4, Of.Beam, 8);
  }
  for (const z of [-2.4, 2.4]) k.tube([V(-3.5, 0.6, z), V(3.5, 0.6, z)], 0.14, Of.Beam, 6);
  k.tube([V(0, 0, -0.5), V(0, TOP + 1.5, -0.5)], (t) => 0.3 - 0.12 * t, Of.Beam, 9);
  for (const y of [LOW - 0.12, TOP + 0.12]) k.tube([V(-half, y, -0.12), V(half, y, -0.12)], 0.13, Of.Beam, 7);
  for (const s of [1, -1]) {
    k.tube([V(s * half, LOW - 0.1, -0.12), V(s * 3.3, 0.6, -2.3)], 0.035, Of.Rope, 4);
    k.tube([V(s * half, TOP + 0.1, -0.12), V(0, TOP + 1.3, -0.5)], 0.035, Of.Rope, 4);
    k.tube([V(s * half, TOP + 0.1, -0.12), V(s * half, LOW, -0.12)], 0.03, Of.Rope, 4);
    lantern(k, V(s * half, TOP + 0.55, -0.12), 1.5);
  }
  return k.done();
}

const CLOTH = {
  vertex: /* glsl */ `
uniform vec4 uPose; varying vec2 vQ; varying vec3 vW, vN;
void main(){
  vQ = uv; vec3 q = position; float full = sin(uv.x * 3.14159) * sin(uv.y * 3.14159); // the wind fills the middle
  q.z += full * (.55 + .10 * sin(uTime * .9 + uPose.x)) + .03 * sin(uTime * 5. + q.x * 1.7 + q.y * 1.1) * uv.y;
  vec3 m = normalize(vec3(-cos(uv.x * 3.14159) * .16, -cos(uv.y * 3.14159) * .22, 1.)); float c = cos(uPose.w), s = sin(uPose.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
  vW = uPose.xyz + R * q; vN = R * m; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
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

/** Every chart on a world. */
export class Charts {
  private frame: Fleet;
  private poses: THREE.Vector4[];
  private pictures: THREE.CanvasTexture[] = [];
  /** Where they last looked from. */
  private from = new THREE.Vector3(NaN);

  constructor(
    ground: Ground,
    LAND: string,
    private at: { x: number; z: number }[],
    paintings: Painting[],
  ) {
    this.frame = new Fleet(
      ground,
      LAND,
      rig(ground.high ? 1 : 0.6),
      at.map(() => ({ tint: C('#7a604a'), trim: C('#94492a') })),
    );
    this.poses = at.map((p) => new THREE.Vector4(p.x, 0, p.z, 0));
    const cloth = new THREE.PlaneGeometry(WIDE, TOP - LOW, 18, 10).translate(0, (TOP + LOW) / 2, 0.02),
      fonts = [TITLE, LABEL].every((f) => document.fonts.check(f));
    paintings.forEach((p, i) => {
      const canvas = document.createElement('canvas');
      canvas.width = ground.high ? W : 768;
      canvas.height = (canvas.width * H) / W;
      paint(canvas, p);
      const picture = new THREE.CanvasTexture(canvas);
      picture.anisotropy = 8;
      this.pictures.push(picture);
      if (!fonts)
        document.fonts.load(TITLE).then(() => {
          paint(canvas, p);
          picture.needsUpdate = true;
        });
      const m = ground.material(
        { vertexShader: LAND + CLOTH.vertex, fragmentShader: LAND + CLOTH.fragment },
        { side: THREE.DoubleSide },
      );
      m.uniforms = { ...ground.uniforms, uChart: { value: picture }, uPose: { value: this.poses[i] } };
      const mesh = new THREE.Mesh(cloth, m);
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
    });
  }
  /** Ride the water, and come round to face the one who is looking. */
  update(dt: number, eye: THREE.Vector3, height: (x: number, z: number) => number) {
    const moved = !(this.from.distanceTo(eye) < 30); // the visitor has just been brought here, so nobody saw it turn
    this.at.forEach((p, i) => {
      const pose = this.poses[i],
        way = Math.atan2(eye.x - p.x, eye.z - p.z),
        gap = Math.atan2(Math.sin(way - pose.w), Math.cos(way - pose.w));
      pose.w += moved ? gap : gap * Math.min(1, dt * 1.1);
      // Something this long lies on the water around it, not on one wave.
      pose.y = (height(p.x, p.z) * 2 + height(p.x + 5, p.z) + height(p.x - 5, p.z) + height(p.x, p.z + 5)) / 5;
      this.frame.set(i, p.x, pose.y, p.z, pose.w);
    });
    this.from.copy(eye);
  }
  dispose() {
    for (const p of this.pictures) p.dispose();
  }
}
