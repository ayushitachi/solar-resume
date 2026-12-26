// The parts Shigoto is dressed with: signs, lamps, awnings, pipes, tanks, wires, trees and trains, put together from simple
// shapes. Only those near the camera and in front of it are drawn.
import * as THREE from 'three';
import type { Ground } from './ground';
import { BARK, LANTERN, PANE, PAPER, SIGN, STRIPE, TILE, VEND } from './looks/shigoto';
import { ball, BLOOM, BODY, box, build, DARK, lathe, LIGHT, LIMB, type Piece, rod, SKIN, TRIM, V } from './models';

const { PI, sin, cos } = Math;

// ---------------------------------------------------------------- lettering
// Katakana as strokes on a square of 10, so that they look the same on every device.
const KANA: Record<string, number[][]> = {
  シ: [
    [1.5, 1.5, 3.2, 2.8],
    [1, 4.5, 2.7, 5.8],
    [2, 9.2, 5.8, 7.2, 9, 2.5],
  ],
  ゴ: [
    [1.8, 2.6, 7.4, 2.6, 7.4, 8.6],
    [1.4, 8.6, 8.2, 8.6],
    [8, 0.3, 8.7, 1.5],
    [9.3, 0, 10, 1.2],
  ],
  ト: [
    [4, 0.8, 4, 9.5],
    [4, 4, 7.8, 6.2],
  ],
  ラ: [
    [2.5, 1.6, 7.8, 1.6],
    [1.8, 4.3, 8.3, 4.3, 7.2, 7.4, 4, 9.6],
  ],
  ー: [[5, 1, 5, 9]],
  メ: [
    [7.8, 0.8, 5.6, 5.8, 1.8, 9.3],
    [3, 3.4, 8, 8.2],
  ],
  ン: [
    [1.8, 1.9, 3.8, 3.5],
    [1.8, 9, 5.7, 7.3, 9, 2.8],
  ],
  ク: [
    [4.2, 0.6, 3.2, 3.2, 1.2, 5.4],
    [3.8, 2.4, 8.4, 2.4, 6.9, 6.6, 3, 9.6],
  ],
  ス: [
    [2, 1.8, 7.8, 1.8, 5.6, 5.8, 1.4, 9.4],
    [5.4, 6, 8.8, 9.2],
  ],
  リ: [
    [3, 1.2, 3, 6],
    [7.4, 0.9, 7.4, 5.8, 5, 9.6],
  ],
  カ: [
    [1.5, 3.2, 8.3, 3.2, 7.7, 8.9, 6.2, 8.2],
    [4.8, 0.7, 4.4, 5, 1.5, 9.5],
  ],
  フ: [[1.8, 1.8, 8, 1.8, 7, 5.8, 3.2, 9.4]],
  ェ: [
    [3, 4.4, 7.5, 4.4],
    [5.2, 4.4, 5.2, 8.8],
    [2.2, 8.8, 8.4, 8.8],
  ],
  サ: [
    [1, 3.3, 9, 3.3],
    [3.2, 1, 3.2, 5.8],
    [6.9, 0.9, 6.9, 5.8, 4.4, 9.5],
  ],
  ホ: [
    [1.2, 3.1, 8.8, 3.1],
    [5, 0.7, 5, 9.2, 4, 8.6],
    [3, 5, 1.4, 8],
    [7, 5, 8.6, 8],
  ],
  テ: [
    [2.6, 1.3, 7.4, 1.3],
    [1.2, 4, 8.8, 4],
    [5.3, 4, 5, 7, 3, 9.6],
  ],
  ル: [
    [3.2, 1.5, 3, 6, 1.2, 9.4],
    [6, 1.1, 6, 8.8, 9, 6],
  ],
};
/** Signs that hang down, by number. The later ones name what each landmark stands for. */
const DOWN =
  'シゴト,クスリ,ラーメン,カフェ,サクラ,ホテル,NEXT,TURBO,SIGN UP,DESIGN,GSAP,EDGE,HLS,CHUNKS,DOCKER,HELLO'.split(',');
/** Signs that go across. They start at 16. */
const ACROSS =
  'NEXT.JS,PHARMACY,RAMEN,CAFE 24H,BLOG,DRUG STORE,LANDING,TURBOREPO,B2B,PASS,CI/CD,GRAPHQL,STRAPI,OPEN,クスリ,シゴト'.split(
    ',',
  );
let letters: THREE.CanvasTexture | undefined;
/** Red: the letters. Green: a frame. Blue: a stripe of light behind them. */
function lettering() {
  if (letters) return letters;
  const c = document.createElement('canvas'),
    x = c.getContext('2d')!;
  c.width = 2048;
  c.height = 1024;
  x.fillRect(0, 0, 2048, 1024);
  x.globalCompositeOperation = 'lighter';
  x.lineCap = x.lineJoin = 'round';
  const cell = (words: string, l: number, t: number, w: number, h: number, down: boolean, i: number) => {
    x.strokeStyle = '#0f0';
    x.lineWidth = 5;
    if (i % 3) x.strokeRect(l + 11, t + 11, w - 22, h - 22);
    if (i % 4 === 1) x.strokeRect(l + 20, t + 20, w - 40, h - 40);
    const shine = x.createLinearGradient(l, t, down ? l : l + w, down ? t + h : t);
    shine.addColorStop(0, '#000');
    shine.addColorStop(0.5, '#00f');
    shine.addColorStop(1, '#000');
    x.fillStyle = shine;
    x.fillRect(l + 8, t + 8, w - 16, h - 16);
    const all = [...words],
      long = down ? h - 64 : w - 64,
      each = Math.min((down ? w : h) - 44, long / all.length),
      gap = (long - each * all.length) / Math.max(1, all.length),
      kana = all[0] in KANA;
    x.strokeStyle = x.fillStyle = '#f00';
    if (!kana && !down) {
      x.font = `800 ${h * 0.58}px Figtree, Arial, sans-serif`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(words, l + w / 2, t + h / 2 + 4, w - 60);
      return;
    }
    all.forEach((ch, k) => {
      const a = 32 + gap / 2 + k * (each + gap),
        px = down ? l + (w - each) / 2 : l + a,
        py = down ? t + a : t + (h - each) / 2;
      if (ch in KANA) {
        x.lineWidth = each * 0.115;
        for (const s of KANA[ch]) {
          x.beginPath();
          for (let i = 0; i < s.length; i += 2)
            x.lineTo(px + (s[i] / 10) * each * 0.9 + each * 0.05, py + (s[i + 1] / 10) * each * 0.86 + each * 0.07);
          x.stroke();
        }
      } else {
        x.font = `800 ${each * 0.98}px Figtree, Arial, sans-serif`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(ch, px + each / 2, py + each / 2 + 3);
      }
    });
  };
  DOWN.forEach((w, i) => cell(w, (i % 8) * 128, 512 * (1 - Math.floor(i / 8)), 128, 512, true, i));
  ACROSS.forEach((w, i) => cell(w, 1024 + (i % 2) * 512, 1024 - (Math.floor(i / 2) + 1) * 128, 512, 128, false, i));
  letters = new THREE.CanvasTexture(c);
  letters.anisotropy = 8;
  return letters;
}

// ---------------------------------------------------------------- shapes
const pipe = (points: THREE.Vector3[], r: number, role = DARK, k = 6): Piece[] =>
  points.slice(1).map((p, i) => [rod(points[i], p, r, r, k), role]);
const hoop = (R: number, r: number, k = 18): THREE.BufferGeometry => new THREE.TorusGeometry(R, r, 5, k);
/** A low wall round a flat roof. */
const parapet = () =>
  build(
    ...[0.48, -0.48].flatMap((s): Piece[] => [
      [box(1, 1, 0.04, 0, 0.5, s), BODY],
      [box(0.04, 1, 0.92, s, 0.5, 0), BODY],
      [box(1.03, 0.12, 0.06, 0, 1, s), TRIM],
      [box(0.06, 0.12, 1.03, s, 1, 0), TRIM],
    ]),
  );
const tank = () =>
  build(
    [new THREE.CylinderGeometry(0.95, 0.95, 1.7, 16).translate(0, 2.0, 0), BODY],
    [new THREE.ConeGeometry(1.02, 0.45, 16).translate(0, 3.07, 0), TRIM],
    [new THREE.CylinderGeometry(0.98, 0.98, 0.07, 16).translate(0, 1.5, 0), DARK],
    [new THREE.CylinderGeometry(0.98, 0.98, 0.07, 16).translate(0, 2.45, 0), DARK],
    ...[0, 1, 2, 3].map((i): Piece => {
      const a = i * 1.571 + 0.78;
      return [rod(V(sin(a) * 0.85, 1.2, cos(a) * 0.85), V(sin(a) * 1, 0, cos(a) * 1), 0.06, 0.06, 5), DARK];
    }),
    [box(1.7, 0.07, 1.7, 0, 1.13, 0), DARK],
    ...pipe([V(0.4, 1.1, 0.4), V(0.4, 0.15, 0.4), V(2.0, 0.15, 0.4)], 0.06),
  );
/** Machines on a roof: coolers with fans, a duct and a vent. */
const plant = () => {
  const out: Piece[] = [];
  for (let i = 0; i < 3; i++)
    out.push(
      [box(0.95, 1.0, 0.9, i * 1.1 - 1.1, 0.62, 0), BODY],
      [box(0.8, 0.72, 0.03, i * 1.1 - 1.1, 0.62, 0.46), DARK],
      [new THREE.CylinderGeometry(0.34, 0.34, 0.08, 14).translate(i * 1.1 - 1.1, 1.15, 0), DARK],
      [
        hoop(0.35, 0.03, 14)
          .rotateX(PI / 2)
          .translate(i * 1.1 - 1.1, 1.19, 0),
        TRIM,
      ],
    );
  out.push(
    [box(3.4, 0.1, 0.12, 0, 0.06, 0.32), DARK],
    [box(3.4, 0.1, 0.12, 0, 0.06, -0.32), DARK],
    [box(3.0, 0.42, 0.42, 0, 0.36, -0.86), TRIM],
    [box(0.44, 1.5, 0.44, 1.5, 0.9, -0.86), TRIM],
    [box(0.62, 0.14, 0.62, 1.5, 1.7, -0.86), DARK],
  );
  return build(...out);
};
const mast = () =>
  build(
    [rod(V(), V(0, 5, 0), 0.07, 0.035, 6), DARK],
    ...[1.9, 2.9, 3.7, 4.4].map((y, i): Piece => [box(1.5 - i * 0.28, 0.045, 0.045, 0, y, 0), DARK]),
    ...[0, 1, 2].map((i): Piece => [
      rod(V(0, 2.6, 0), V(sin(i * 2.1) * 1.1, 0, cos(i * 2.1) * 1.1), 0.014, 0.014, 4),
      DARK,
    ]),
    [new THREE.SphereGeometry(0.38, 12, 6, 0, PI * 2, 0, 1.1).rotateX(1.1).translate(0.3, 1.2, 0.1), BODY],
    [ball(0.1, 0.1, 0.1, 0, 5.05, 0, 8), LIGHT],
  );
/** A cooler on a wall. Its back is at z = 0. */
const cooler = () =>
  build(
    [box(0.92, 0.66, 0.36, 0, 0, 0.26), BODY],
    [box(0.6, 0.54, 0.02, -0.1, 0, 0.45), DARK],
    [hoop(0.24, 0.018, 16).translate(-0.1, 0, 0.465), TRIM],
    [box(0.5, 0.02, 0.02, -0.1, 0, 0.468), TRIM],
    [box(0.02, 0.5, 0.02, -0.1, 0, 0.468), TRIM],
    [box(0.05, 0.05, 0.46, 0.36, -0.36, 0.23), DARK],
    [box(0.05, 0.05, 0.46, -0.36, -0.36, 0.23), DARK],
    ...pipe([V(0.44, -0.1, 0.12), V(0.55, -0.1, 0.06), V(0.55, -2.4, 0.06)], 0.03),
  );
/** Pipes that climb a wall, one unit tall for each floor. */
const drains = () =>
  build(
    ...pipe([V(0, 0, 0.12), V(0, 1, 0.12)], 0.07, BODY, 7),
    ...pipe([V(0.2, 0, 0.09), V(0.2, 1, 0.09)], 0.035, DARK, 5),
    [box(0.36, 0.012, 0.16, 0.08, 0.3, 0.08), DARK],
    [box(0.36, 0.012, 0.16, 0.08, 0.8, 0.08), DARK],
  );
/** A board that stands out from a wall. One unit wide and tall, centred, with brackets on its left. */
const blade = () =>
  build(
    [box(1, 1, 1), SIGN],
    [box(0.42, 0.018, 0.3, -0.68, 0.36, 0), DARK],
    [box(0.42, 0.018, 0.3, -0.68, -0.36, 0), DARK],
  );
const board = () => build([box(1, 1, 1), SIGN]);
/** Cloth over a shop, on a frame. One unit wide, its back at z = 0. */
const awning = () => {
  const top = new THREE.PlaneGeometry(1, 1.5, 8, 5).rotateX(-1.12),
    p = top.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - sin((((p.getX(i) + 0.5) * 5) % 1) * PI) * 0.03);
  top.computeVertexNormals();
  return build(
    [top.translate(0, -0.3, 0.68), STRIPE],
    [new THREE.PlaneGeometry(1, 0.26).translate(0, -0.75, 1.355), STRIPE],
    ...[0.49, -0.49].map((x): Piece => [box(0.006, 0.03, 1.36, x, -0.63, 0.68), DARK]),
  );
};
/** Two lanterns, and a short curtain between them. Its back is at z = 0. */
const curtain = () => {
  const cloth = (x: number) => {
      const g = new THREE.PlaneGeometry(0.42, 0.85, 4, 3),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, sin(p.getX(i) * 14 + x * 5) * 0.03 * (0.6 - p.getY(i)));
      g.computeVertexNormals();
      return g.translate(x, -0.45, 0.12);
    },
    lamp = (x: number): Piece[] => [
      [ball(0.24, 0.32, 0.24, x, -0.28, 0.42, 12), LANTERN],
      [new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10).translate(x, 0.05, 0.42), DARK],
      [new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10).translate(x, -0.61, 0.42), DARK],
      [rod(V(x, 0.05, 0.42), V(x, 0.3, 0), 0.012, 0.012, 4), DARK],
    ];
  return build(
    ...[-0.66, -0.22, 0.22, 0.66].map((x): Piece => [cloth(x), BODY]),
    [rod(V(-1, 0.0, 0.12), V(1, 0, 0.12), 0.025, 0.025, 5), SKIN],
    ...lamp(-1.2),
    ...lamp(1.2),
  );
};
/** One paper lantern on a cord. */
const lantern = () =>
  build(
    [ball(0.3, 0.36, 0.3, 0, -0.52, 0, 10), LANTERN],
    [new THREE.CylinderGeometry(0.14, 0.14, 0.07, 8).translate(0, -0.15, 0), DARK],
    [new THREE.CylinderGeometry(0.14, 0.14, 0.07, 8).translate(0, -0.89, 0), DARK],
    [box(0.02, 0.2, 0.02, 0, -0.05, 0), DARK],
  );
/** A street lamp. Its arm reaches toward +z. */
const lamp = () =>
  build(
    [new THREE.CylinderGeometry(0.15, 0.2, 0.5, 8).translate(0, 0.25, 0), BODY],
    [rod(V(0, 0.4, 0), V(0, 4.9, 0), 0.075, 0.05, 7), BODY],
    ...pipe([V(0, 4.9, 0), V(0, 5.3, 0.2), V(0, 5.42, 0.62), V(0, 5.3, 1.0)], 0.04, BODY),
    [
      lathe(
        [
          [0.06, 0.16],
          [0.14, 0.12],
          [0.34, -0.06],
          [0.34, -0.1],
        ],
        12,
      ).translate(0, 5.16, 1.0),
      DARK,
    ],
    [ball(0.2, 0.11, 0.2, 0, 5.05, 1.0, 10), LIGHT],
    [box(0.5, 0.05, 0.05, 0, 3.6, 0), BODY],
    [ball(0.09, 0.09, 0.09, 0, 4.95, 0, 7), BODY],
  );
/** A pole for wires, with arms, a transformer and rungs. */
const pole = () =>
  build(
    [rod(V(), V(0, 9, 0), 0.17, 0.12, 8), BODY],
    [box(1.9, 0.1, 0.1, 0, 8.4, 0), DARK],
    [box(1.5, 0.1, 0.1, 0, 7.7, 0), DARK],
    ...[-0.85, -0.45, 0.45, 0.85].map((x): Piece => [
      new THREE.CylinderGeometry(0.045, 0.06, 0.2, 6).translate(x, 8.55, 0),
      SKIN,
    ]),
    [new THREE.CylinderGeometry(0.27, 0.27, 0.85, 10).translate(0.02, 6.7, 0.36), TRIM],
    [box(0.36, 0.5, 0.22, 0, 2.2, 0.24), TRIM],
    ...[3, 3.6, 4.2, 4.8, 5.4].map((y, i): Piece => [box(0.4, 0.03, 0.03, i % 2 ? 0.2 : -0.2, y, 0), DARK]),
  );
const vend = () =>
  build(
    [box(1, 1, 0.8, 0, 0.5, 0), VEND],
    [box(1.02, 0.03, 0.84, 0, 0.99, 0), DARK],
    [box(1.02, 0.05, 0.84, 0, 0.025, 0), DARK],
  );
/** Things left by a door: crates, a bin and plants in pots. */
const clutter = () => {
  const leaf = (x: number, z: number, h: number): Piece[] =>
    Array.from({ length: 9 }, (_, i): Piece => {
      const a = i * 2.4,
        g = new THREE.PlaneGeometry(0.11, h * (0.8 + (i % 3) * 0.2), 1, 3),
        p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setZ(k, (p.getY(k) + h / 2) ** 2 * 0.5);
      g.computeVertexNormals();
      return [
        g
          .translate(0, h / 2 + 0.36, 0)
          .rotateX(0.32)
          .rotateY(a)
          .translate(x, 0, z),
        BLOOM,
      ];
    });
  return build(
    [box(0.56, 0.34, 0.42, -0.5, 0.17, 0.02), BODY],
    [box(0.56, 0.34, 0.42, -0.47, 0.52, 0), TRIM],
    [box(0.5, 0.28, 0.02, -0.5, 0.17, 0.235), DARK],
    [box(0.5, 0.28, 0.02, -0.47, 0.52, 0.215), DARK],
    [new THREE.CylinderGeometry(0.19, 0.14, 0.4, 9).translate(0.18, 0.2, 0.05), TRIM],
    ...leaf(0.18, 0.05, 0.62),
    [new THREE.CylinderGeometry(0.15, 0.11, 0.32, 9).translate(0.62, 0.16, 0.0), SKIN],
    ...leaf(0.62, 0, 0.42),
  );
};
const bicycle = () => {
  const wheel = (z: number): Piece[] => [
    [
      hoop(0.44, 0.028, 20)
        .rotateY(PI / 2)
        .translate(0, 0.46, z),
      DARK,
    ],
    ...[0, 1, 2, 3].map((i): Piece => [
      box(0.008, 0.86, 0.008)
        .rotateX((i * PI) / 4)
        .translate(0, 0.46, z),
      TRIM,
    ]),
  ];
  return build(
    ...wheel(0.66),
    ...wheel(-0.66),
    ...pipe([V(0, 0.46, -0.66), V(0, 0.98, -0.26), V(0, 0.5, 0.02), V(0, 0.46, -0.66)], 0.025, BODY),
    ...pipe([V(0, 0.5, 0.02), V(0, 1.02, 0.5), V(0, 0.95, -0.24)], 0.028, BODY),
    ...pipe([V(0, 0.46, 0.66), V(0, 1.2, 0.46)], 0.024, BODY),
    ...pipe([V(0.3, 1.24, 0.34), V(0, 1.22, 0.46), V(-0.3, 1.24, 0.34)], 0.018, DARK),
    [box(0.18, 0.06, 0.32, 0, 1.06, -0.3), DARK],
    [box(0.38, 0.26, 0.3, 0, 1.06, 0.78), TRIM],
  );
};
/** A gate, as before a shrine: two red posts and two beams, the upper one curving up at its ends. 10 wide and 9 tall. */
const gate = () => {
  const beam = new THREE.BoxGeometry(13, 0.62, 0.9, 16, 1, 1),
    cap = new THREE.BoxGeometry(13.7, 0.24, 1.25, 16, 1, 1);
  for (const g of [beam, cap]) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) / 6.6) ** 4 * 0.62);
    g.computeVertexNormals();
  }
  return build(
    ...[4.6, -4.6].flatMap((x): Piece[] => [
      [rod(V(x * 1.05, 0, 0), V(x, 8.4, 0), 0.42, 0.34, 14), BODY],
      [new THREE.CylinderGeometry(0.5, 0.56, 0.7, 14).translate(x * 1.05, 0.35, 0), DARK],
      [box(0.5, 0.5, 0.5, x * 1.14, 7.0, 0), BODY],
    ]),
    [beam.translate(0, 8.7, 0), BODY],
    [cap.translate(0, 9.1, 0), DARK],
    [box(11.2, 0.5, 0.42, 0, 7.0, 0), BODY],
    [box(0.9, 1.3, 0.5, 0, 7.86, 0), DARK],
    [box(0.62, 1.0, 0.54, 0, 7.86, 0), LIGHT],
    // A straw rope, with folded paper hanging from it.
    ...Array.from({ length: 10 }, (_, i): Piece => {
      const at = (t: number) => V((t - 0.5) * 8.4, 6.5 - sin(t * PI) * 0.6, 0.1);
      return [rod(at(i / 10), at((i + 1) / 10), 0.09, 0.09, 6), SKIN];
    }),
    ...[0.2, 0.4, 0.6, 0.8].map((t): Piece => [
      box(0.2, 0.6, 0.015, (t - 0.5) * 8.4, 6.15 - sin(t * PI) * 0.6, 0.12),
      PAPER,
    ]),
  );
};
/** A cherry tree in flower. The petals are small, and gather in clouds at the ends of the branches. */
function cherry(seed: number, many: number, big = 0.03, twigs = 0) {
  let s = seed;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
    out: Piece[] = [],
    tips: THREE.Vector3[] = [],
    grow = (from: THREE.Vector3, way: THREE.Vector3, long: number, r: number, depth: number) => {
      const mid = from
          .clone()
          .addScaledVector(way, long * 0.55)
          .add(V((R() - 0.5) * long * 0.25, 0, (R() - 0.5) * long * 0.25)),
        to = from
          .clone()
          .addScaledVector(way, long)
          .add(V((R() - 0.5) * long * 0.2, R() * long * 0.1, (R() - 0.5) * long * 0.2));
      if (depth >= twigs)
        out.push(
          [rod(from, mid, r, r * 0.8, twigs ? 4 : 6), BARK],
          [rod(mid, to, r * 0.8, r * 0.55, twigs ? 4 : 6), BARK],
        );
      if (depth > 1 && !twigs)
        out.push(
          [ball(r * 0.8, r * 0.8, r * 0.8, mid.x, mid.y, mid.z, 7), BARK],
          [ball(r * 0.62, r * 0.62, r * 0.62, to.x, to.y, to.z, 7), BARK],
        );
      if (depth < 2) tips.push(mid, to);
      if (!depth) return;
      const n = depth > 2 ? 3 : 2 + Math.round(R());
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + R() * 1.6,
          w = way
            .clone()
            .multiplyScalar(0.62)
            .add(V(sin(a) * 0.72, 0.16 + R() * 0.24, cos(a) * 0.72))
            .normalize();
        grow(to, w, long * (0.62 + R() * 0.16), r * 0.56, depth - 1);
      }
    };
  grow(V(), V(0.1, 1, 0.05).normalize(), 0.34, 0.05, 3);
  const p: number[] = [],
    n: number[] = [];
  for (let i = 0; i < many; i++) {
    // A petal cluster: a bent quad that leans outward from its branch.
    const t = tips[Math.floor(R() * tips.length)],
      off = V(R() - 0.5, (R() - 0.5) * 0.7, R() - 0.5).multiplyScalar(0.24),
      c = t.clone().add(off),
      k = big * (1 + R()),
      a = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(),
      b = V(R() - 0.5, R() - 0.5, R() - 0.5)
        .cross(a)
        .normalize(),
      out2 = c
        .clone()
        .sub(V(0, 0.62, 0))
        .normalize()
        .add(off.normalize().multiplyScalar(0.8))
        .normalize(),
      up = a
        .clone()
        .cross(b)
        .multiplyScalar(k * 0.5),
      q = [
        c.clone().addScaledVector(a, -k),
        c
          .clone()
          .addScaledVector(b, -k * 0.8)
          .add(up),
        c.clone().addScaledVector(a, k),
        c
          .clone()
          .addScaledVector(b, k * 0.8)
          .add(up),
      ];
    for (const j of [0, 1, 2, 0, 2, 3]) {
      p.push(q[j].x, q[j].y, q[j].z);
      n.push(out2.x, out2.y, out2.z);
    }
  }
  out.push([
    new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)),
    BLOOM,
  ]);
  return build(...out);
}
/** The eave between two steps of a landmark: a tiled skirt with light under it. One unit wide at the wall. */
const eave = () => {
  const skirt = new THREE.CylinderGeometry(0.72, 0.98, 0.34, 4, 3, true).toNonIndexed().rotateY(PI / 4),
    p = skirt.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const far = Math.max(Math.abs(p.getX(i)), Math.abs(p.getZ(i))) - 0.5,
      corner = Math.min(Math.abs(p.getX(i)), Math.abs(p.getZ(i))) / (far + 0.5);
    p.setY(i, p.getY(i) + far * far * 1.6 + corner ** 6 * far * 0.5); // it sweeps up toward the edge, and more at the corners
  }
  skirt.computeVertexNormals();
  return build(
    [skirt.translate(0, 0.17, 0), TILE],
    ...[0, 1, 2, 3].flatMap((i): Piece[] => [
      [box(1.3, 0.05, 0.03, 0, 0.03, 0.62).rotateY((i * PI) / 2), SKIN],
      [box(1.1, 0.025, 0.05, 0, -0.01, 0.54).rotateY((i * PI) / 2), LIGHT],
      [box(0.035, 0.05, 0.3, 0.3, 0.04, 0.6).rotateY((i * PI) / 2), SKIN],
      [box(0.035, 0.05, 0.3, -0.3, 0.04, 0.6).rotateY((i * PI) / 2), SKIN],
    ]),
  );
};
/** A thin floor that stands out past the wall. */
const ledge = () => build([box(1.09, 1, 1.09), BODY], [box(1.1, 0.25, 1.1, 0, 0.1, 0), TRIM]);
/** A railing round a garden on a ledge. One unit wide. */
const railing = () => {
  const out: Piece[] = [];
  for (let i = 0; i < 4; i++) {
    out.push([box(1, 0.05, 0.012, 0, 1, 0.5).rotateY((i * PI) / 2), TRIM]);
    for (let k = 0; k < 13; k++) out.push([box(0.006, 1, 0.006, k / 12 - 0.5, 0.5, 0.5).rotateY((i * PI) / 2), DARK]);
  }
  return build(...out);
};
/** What crowns a landmark: a great lantern under a small roof, and a spire. */
const crown = () => {
  const out: Piece[] = [
    [box(0.72, 0.8, 0.72, 0, 0.42, 0), LANTERN],
    [box(0.86, 0.06, 0.86, 0, 0.03, 0), DARK],
    [new THREE.ConeGeometry(0.76, 0.5, 4).rotateY(PI / 4).translate(0, 1.1, 0), TILE],
    [rod(V(0, 1.2, 0), V(0, 3.1, 0), 0.035, 0.012, 7), DARK],
    [ball(0.05, 0.07, 0.05, 0, 3.12, 0, 8), LIGHT],
  ];
  for (const y of [1.55, 1.75, 1.95, 2.15])
    out.push([
      hoop(0.09 - (y - 1.5) * 0.05, 0.014, 12)
        .rotateX(PI / 2)
        .translate(0, y, 0),
      SKIN,
    ]);
  for (const x of [0.37, 0, -0.37])
    for (const z of [0.37, 0, -0.37]) if (x || z) out.push([box(0.035, 0.84, 0.035, x, 0.43, z), DARK]);
  return build(...out);
};
/** One span of the railway, 12 long, with the top of its rails at 0. */
const deck = () =>
  build(
    [box(12, 0.34, 3.9, 0, -0.42, 0), BODY],
    ...[1.5, -1.5].flatMap((z): Piece[] => [
      [box(12, 0.95, 0.16, 0, -1.0, z), DARK],
      [box(12, 0.12, 0.5, 0, -1.48, z), DARK],
      [box(12, 0.62, 0.1, 0, 0.02, z * 1.3), BODY],
      [box(12, 0.06, 0.16, 0, 0.35, z * 1.3), TRIM],
      [box(12, 0.05, 0.03, 0, -0.62, z * 1.32), LIGHT],
      [box(12, 0.12, 0.07, 0, -0.13, z * 0.48), TRIM],
    ]),
    ...Array.from({ length: 12 }, (_, i): Piece => [box(0.26, 0.09, 2.5, i - 5.5, -0.21, 0), DARK]),
    ...[-4, 0, 4].map((x): Piece => [box(0.14, 0.8, 2.9, x, -1.0, 0), DARK]),
    // Power for the trains, held over the track.
    [box(0.16, 4.7, 0.16, 5.9, 2.3, 2.0), DARK],
    [box(0.1, 0.1, 2.4, 5.9, 4.5, 0.9), DARK],
    [box(12, 0.022, 0.022, 0, 4.2, 0), DARK],
    [box(12, 0.022, 0.022, 0, 4.75, 0), DARK],
  );
/** What holds the railway up, one unit tall. */
const pier = () =>
  build(
    [box(1.0, 1, 1.25, 0, 0.5, 0), BODY],
    [box(1.5, 0.045, 3.6, 0, 0.98, 0), BODY],
    [box(1.3, 0.05, 1.6, 0, 0.025, 0), TRIM],
    [box(1.04, 0.006, 1.29, 0, 0.16, 0), TRIM],
  );
/** An arched bridge: planks, red rails with round caps, and posts. It crosses x from -span to span. */
export function arch(span: number, high: number) {
  const y = (k: number) => high * (1 - k * k),
    n = 22,
    out: Piece[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 - 1,
      b = ((i + 1) / n) * 2 - 1,
      p = V(a * span, y(a), 0),
      q = V(b * span, y(b), 0),
      tilt = Math.atan2(q.y - p.y, q.x - p.x),
      lay = (g: THREE.BufferGeometry, drop: number, z = 0): THREE.BufferGeometry =>
        g.rotateZ(tilt).translate((p.x + q.x) / 2, (p.y + q.y) / 2 - drop, z),
      L = p.distanceTo(q);
    for (let k = 0; k < 3; k++) out.push([lay(box(L / 3 - 0.07, 0.12, 5.2, (k - 1) * (L / 3)), 0.06), SKIN]);
    for (const s of [2.2, 0, -2.2]) out.push([lay(box(L + 0.05, 0.42, 0.28), 0.34, s), BODY]);
    for (const s of [2.5, -2.5]) {
      out.push([rod(V(p.x, p.y + 1.12, s), V(q.x, q.y + 1.12, s), 0.075, 0.075, 7), BODY]);
      out.push([rod(V(p.x, p.y + 0.6, s), V(q.x, q.y + 0.6, s), 0.045, 0.045, 5), BODY]);
      if (i % 2 === 0)
        out.push(
          [rod(V(p.x, p.y - 0.4, s), V(p.x, p.y + 1.3, s), 0.1, 0.1, 8), BODY],
          [ball(0.13, 0.17, 0.13, p.x, p.y + 1.42, s, 8), TRIM],
        );
    }
    if (i % 6 === 3)
      for (const s of [1.9, -1.9]) out.push([rod(V(p.x, p.y - 0.3, s), V(p.x, -2, s), 0.2, 0.22, 8), BODY]);
  }
  return build(...out);
}
/** Five cars that run along +z, with a rounded nose at each end and people behind the windows. */
export function express() {
  const out: Piece[] = [],
    side = [
      [1.18, 0.35],
      [1.34, 0.75],
      [1.36, 1.5],
      [1.31, 2.35],
      [1.1, 2.72],
      [0.5, 2.88],
    ],
    ring = [...side, ...side.map(([x, y]) => [-x, y]).reverse()],
    tube = (z0: number, z1: number, k0: number, k1: number, drop0 = 0, drop1 = 0) => {
      const p: number[] = [];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length],
          at = ([x, y]: number[], k: number, drop: number, z: number) => [x * k, 0.35 + (y - 0.35) * k * (1 - drop), z],
          q = [at(a, k0, drop0, z0), at(b, k0, drop0, z0), at(b, k1, drop1, z1), at(a, k1, drop1, z1)];
        p.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]);
      }
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.computeVertexNormals();
      return g;
    };
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 11.4;
    out.push(
      [tube(z - 5.4, z + 5.4, 1, 1), BODY],
      [tube(z + 5.4, z + 6, 0.86, 0.86), DARK],
      [box(2.74, 0.13, 10.8, 0, 1.22, z), TRIM],
      [box(1.5, 0.22, 4.4, 0, 2.98, z), DARK],
      [box(2.2, 0.34, 3.0, 0, 0.18, z - 3.3), DARK],
      [box(2.2, 0.34, 3.0, 0, 0.18, z + 3.3), DARK],
    );
    for (const s of [1, -1]) {
      out.push([box(0.02, 0.86, 9.9, s * 1.352, 1.98, z), PANE]);
      for (const d of [-2.9, 2.9])
        out.push(
          [box(0.025, 1.95, 1.3, s * 1.352, 1.5, z + d), TRIM],
          [box(0.03, 0.8, 0.44, s * 1.355, 2.0, z + d - 0.3), PANE],
          [box(0.03, 0.8, 0.44, s * 1.355, 2.0, z + d + 0.3), PANE],
        );
    }
  }
  for (const s of [1, -1]) {
    const e = 28.2 * s,
      nose = [
        [0, 1, 0],
        [1.4, 0.96, 0.1],
        [2.6, 0.84, 0.3],
        [3.5, 0.6, 0.5],
        [3.9, 0.3, 0.6],
      ];
    for (let i = 0; i < 4; i++) {
      const [a, k, d] = nose[i],
        [b, l, f] = nose[i + 1];
      out.push([s > 0 ? tube(e + a, e + b, k, l, d, f) : tube(e - b, e - a, l, k, f, d), BODY]);
    }
    out.push([
      box(1.7, 0.5, 0.06)
        .rotateX(s * -0.95)
        .translate(0, 2.15, e + s * 1.75),
      DARK,
    ]);
    for (const x of [0.62, -0.62]) out.push([ball(0.15, 0.09, 0.12, x, 1.05, e + s * 3.3, 8), LIGHT]);
  }
  return build(...out);
}
/** A car that keeps to the lanes between the roofs. It flies along +z: white lights in front, red ones behind. */
export const hover = (tail: boolean) =>
  tail
    ? build([box(1.5, 0.09, 0.05, 0, 0.62, -2.02), LIGHT], [box(0.5, 0.05, 1.6, 0, 0.08, 0), LIGHT])
    : build(
        [ball(0.95, 0.42, 2.1, 0, 0.5, 0, 14), BODY],
        [ball(0.74, 0.44, 1.05, 0, 0.82, -0.15, 12), DARK],
        [box(1.9, 0.16, 3.0, 0, 0.36, 0), TRIM],
        ...[1, -1].flatMap((s): Piece[] => [
          [new THREE.CylinderGeometry(0.3, 0.34, 0.22, 12).translate(s * 0.98, 0.3, 1.15), DARK],
          [new THREE.CylinderGeometry(0.3, 0.34, 0.22, 12).translate(s * 0.98, 0.3, -1.15), DARK],
          [ball(0.16, 0.08, 0.08, s * 0.56, 0.52, 1.98, 7), LIGHT],
        ]),
      );
/** An ant with a piece of light on its back. */
export const carrier = () =>
  build(
    [ball(0.17, 0.16, 0.26, 0, 0.36, -0.36, 8), BODY],
    [ball(0.045, 0.05, 0.05, 0, 0.33, -0.1, 7), BODY],
    [ball(0.1, 0.1, 0.15, 0, 0.33, 0.06, 7), BODY],
    [ball(0.13, 0.115, 0.13, 0, 0.4, 0.3, 8), BODY],
    ...[1, -1].flatMap((s): Piece[] => [
      [ball(0.03, 0.035, 0.03, s * 0.1, 0.44, 0.36, 6), DARK],
      [rod(V(s * 0.05, 0.36, 0.4), V(s * 0.02, 0.32, 0.5), 0.02, 0.008, 5), DARK],
      [rod(V(s * 0.05, 0.48, 0.36), V(s * 0.13, 0.64, 0.42), 0.012, 0.01, 4), BODY],
      [rod(V(s * 0.13, 0.64, 0.42), V(s * 0.15, 0.56, 0.62), 0.01, 0.006, 4), BODY],
      ...[-0.06, 0.05, 0.15].flatMap((z, i): Piece[] => [
        [rod(V(s * 0.07, 0.32, z), V(s * 0.24, 0.46, z * 2.2), 0.02, 0.016, 4), BODY],
        [rod(V(s * 0.24, 0.46, z * 2.2), V(s * 0.34, 0, z * 3.4), 0.016, 0.008, 5), LIMB, i % 2 ? s : -s],
      ]),
    ]),
    [new THREE.IcosahedronGeometry(0.17, 0).translate(0, 0.68, -0.02), LIGHT],
    [box(0.02, 0.2, 0.02, 0.09, 0.5, -0.02), DARK],
    [box(0.02, 0.2, 0.02, -0.09, 0.5, -0.02), DARK],
  );

/** A flat piece of folded paper, with sharp edges. */
function fold(...points: number[][]): THREE.BufferGeometry {
  const p: number[] = [];
  for (let i = 1; i + 1 < points.length; i++) p.push(...points[0], ...points[i], ...points[i + 1]);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
/** The paper crane, as it comes out of a real sheet: layered wings with a crease down each, a split tail and a bent beak. */
export function origami() {
  const out: Piece[] = [];
  for (const s of [1, -1]) {
    out.push(
      // The body: two folds on each side, one lying over the other.
      [fold([0, 0.13, 0.4], [s * 0.19, 0.03, 0.06], [0, -0.17, 0.07]), BODY],
      [fold([0, 0.13, -0.4], [0, -0.17, -0.07], [s * 0.19, 0.03, -0.06]), BODY],
      [fold([s * 0.19, 0.03, 0.06], [s * 0.19, 0.03, -0.06], [0, -0.17, -0.07], [0, -0.17, 0.07]), BODY],
      [fold([s * 0.012, 0.1, 0.36], [s * 0.225, 0.05, 0.02], [s * 0.04, -0.12, 0.1]), BODY],
      [fold([s * 0.012, 0.1, -0.36], [s * 0.04, -0.12, -0.1], [s * 0.225, 0.05, -0.02]), BODY],
      // The back, where the visitor stands, printed red.
      [fold([0, 0.115, 0.36], [s * 0.2, 0.055, 0.0], [0, 0.115, -0.36]), TRIM],
      // Neck and tail: narrow strips folded in half, with a crease along the middle.
      [fold([s * 0.055, 0.02, 0.24], [s * 0.028, 0.4, 0.6], [0, 0.37, 0.65], [0, -0.05, 0.4]), BODY],
      [fold([s * 0.028, 0.4, 0.6], [0, 0.75, 0.9], [0, 0.37, 0.65]), BODY],
      [fold([0, 0.06, 0.22], [s * 0.055, 0.02, 0.24], [s * 0.028, 0.4, 0.6], [0, 0.44, 0.58]), BODY],
      [fold([0, 0.44, 0.58], [s * 0.028, 0.4, 0.6], [0, 0.75, 0.9]), BODY],
      [fold([0, 0.77, 0.9], [s * 0.034, 0.66, 0.86], [0, 0.6, 1.2]), TRIM],
      [fold([0, 0.64, 0.84], [0, 0.6, 1.2], [s * 0.034, 0.66, 0.86]), TRIM],
      [fold([s * 0.055, 0.02, -0.24], [0, -0.05, -0.4], [0, 0.31, -0.7], [s * 0.03, 0.34, -0.66]), BODY],
      [fold([s * 0.03, 0.34, -0.66], [0, 0.31, -0.7], [0, 0.66, -1.1]), BODY],
      [fold([0, 0.06, -0.22], [0, 0.37, -0.64], [s * 0.03, 0.34, -0.66], [s * 0.055, 0.02, -0.24]), BODY],
      [fold([0, 0.37, -0.64], [0, 0.66, -1.1], [s * 0.03, 0.34, -0.66]), TRIM],
    );
    // Wings: a front half that lifts, a back half that drops, and a second sheet showing under the first.
    const front = [0.05, 0.42, 0.85, 1.25, 1.62].map((x, i) => [
        s * x,
        0.085 + [0, 0.05, 0.075, 0.07, 0.035][i],
        [0.34, 0.33, 0.24, 0.09, -0.13][i],
      ]),
      crease = front.map(([x, y], i) => [
        x,
        y + [0.02, 0.028, 0.028, 0.02, 0.0][i],
        [0.02, 0.03, 0.01, -0.04, -0.13][i],
      ]),
      rear = front.map(([x, y], i) => [
        x,
        y - [0.01, 0.016, 0.02, 0.014, 0][i],
        [-0.34, -0.29, -0.22, -0.17, -0.13][i],
      ]);
    for (let i = 0; i < 4; i++)
      out.push(
        [fold(front[i], front[i + 1], crease[i + 1], crease[i]), LIMB, 1],
        [fold(crease[i], crease[i + 1], rear[i + 1], rear[i]), i > 1 ? 8 : LIMB, 1],
      );
    const under = (p: number[], d: number, k: number) => [p[0] * k, p[1] - d, p[2] * 0.93 + 0.015];
    for (let i = 0; i < 3; i++)
      out.push([
        fold(
          under(front[i], 0.03, 0.96),
          under(front[i + 1], 0.022, 0.96),
          under(rear[i + 1], 0.022, 0.96),
          under(rear[i], 0.03, 0.96),
        ),
        8,
        1,
      ]);
    // A band of red near the tip.
    const lift = (p: number[]) => [p[0], p[1] + 0.006, p[2]],
      part = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
    out.push([
      fold(
        lift(part(front[2], front[3], 0.55)),
        lift(front[3]),
        lift(crease[3]),
        lift(part(crease[2], crease[3], 0.55)),
      ),
      8,
      1,
    ]);
  }
  return build(...out);
}

// ---------------------------------------------------------------- putting them in place
/** The models, with how far away each can still be seen, in metres. */
const PARTS = {
  parapet: [parapet, 240],
  tank: [tank, 220],
  plant: [plant, 150],
  mast: [mast, 190],
  cooler: [cooler, 54],
  drains: [drains, 60],
  blade: [blade, 380],
  board: [board, 200],
  awning: [awning, 80],
  curtain: [curtain, 80],
  lantern: [lantern, 150],
  lamp: [lamp, 140],
  pole: [pole, 130],
  vend: [vend, 80],
  clutter: [clutter, 46],
  bicycle: [bicycle, 40],
  gate: [gate, 400],
  cherry: [() => cherry(5, 460), 46],
  cherry2: [() => cherry(77, 460), 46],
  blossom: [() => cherry(5, 150, 0.05, 2), 240],
  eave: [eave, 600],
  ledge: [ledge, 400],
  railing: [railing, 110],
  crown: [crown, 700],
  deck: [deck, 420],
  pier: [pier, 420],
} as const;
export type Part = keyof typeof PARTS;
export interface Put {
  x: number;
  y: number;
  z: number;
  turn?: number;
  /** Width, height and depth. One number for all three. */
  size?: number | [number, number, number];
  tint?: THREE.Color;
  /** The second colour, which is also the colour of its light. */
  trim?: THREE.Color;
  /** Which words a sign has. */
  words?: number;
  /** Not drawn when closer than this, because something finer takes its place. */
  from?: number;
}

const VERTEX = /* glsl */ `
attribute vec2 aR; attribute vec4 aA, aB, aC, aT; varying vec3 vN, vW, vP; flat varying vec3 vTint, vTrim, vS; flat varying float vRole, vId, vCell;
void main(){ float c = cos(aA.w), s = sin(aA.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vRole = aR.x; vP = position; vS = aB.xyz; vId = aB.w; vTint = aC.rgb; vTrim = aT.rgb; vCell = aT.w; vec3 q = position * aB.xyz;
  if (abs(aR.x - 6.) < .5) q.xz += WIND * sin(uTime * 1.4 + aB.w * 30. + position.x * 5. + position.y * 7.) * .012 * aB.y * position.y;
  vN = normalize(R * (normal / aB.xyz)); vW = aA.xyz + R * q; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;

const CELL = 24;
const WIDTH = 16; // numbers kept for each piece
/** Every loose part in the city. Those in view are gathered again each time the camera has moved or turned enough. */
export class Kit {
  private lists = new Map<Part, number[]>();
  private sets: {
    far: number;
    /** What every distance is multiplied by on this device. */
    reach: number;
    data: Float32Array;
    /** Where each square of the city starts in data, and how many it has. */
    cells: { x: number; z: number; from: number; many: number }[];
    geometry: THREE.InstancedBufferGeometry;
    buffer: THREE.InstancedInterleavedBuffer;
  }[] = [];
  /** What is too small to be missed in a reflection. */
  readonly small: THREE.Mesh[] = [];
  private seen = new THREE.Vector4(1e9, 0, 0, 0);
  private white = new THREE.Color(1, 1, 1);

  put(part: Part, p: Put, seed: number) {
    if (!this.lists.has(part)) this.lists.set(part, []);
    const { x, y, z, turn = 0, size = 1, tint = this.white, trim = tint, words = 0, from = 0 } = p,
      [w, h, d] = typeof size === 'number' ? [size, size, size] : size;
    this.lists
      .get(part)!
      .push(x, y, z, turn, w, h, d, seed, tint.r, tint.g, tint.b, from, trim.r, trim.g, trim.b, words);
  }
  finish(ground: Ground, LAND: string) {
    const signs = { value: lettering() };
    for (const [part, list] of this.lists) {
      const [make, far] = PARTS[part],
        model = make(),
        n = list.length / WIDTH,
        order = Array.from({ length: n }, (_, i) => i),
        key = (i: number) =>
          Math.floor(list[i * WIDTH] / CELL + 100) * 1000 + Math.floor(list[i * WIDTH + 2] / CELL + 100),
        data = new Float32Array(list.length),
        cells: (typeof this.sets)[number]['cells'] = [];
      order.sort((a, b) => key(a) - key(b));
      let last = -1;
      order.forEach((i, j) => {
        data.set(list.slice(i * WIDTH, (i + 1) * WIDTH), j * WIDTH);
        const k = key(i);
        if (k !== last)
          cells.push({
            x: (Math.floor(k / 1000) - 100 + 0.5) * CELL,
            z: ((k % 1000) - 100 + 0.5) * CELL,
            from: j,
            many: 0,
          });
        cells[cells.length - 1].many++;
        last = k;
      });
      const geometry = new THREE.InstancedBufferGeometry(),
        buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(list.length), WIDTH).setUsage(
          THREE.DynamicDrawUsage,
        ) as THREE.InstancedInterleavedBuffer;
      for (const k of ['position', 'normal', 'aR']) geometry.setAttribute(k, model.attributes[k]);
      ['aA', 'aB', 'aC', 'aT'].forEach((k, i) =>
        geometry.setAttribute(k, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)),
      );
      geometry.instanceCount = 0;
      const material = ground.material(
        { vertexShader: LAND + VERTEX, fragmentShader: LAND + ground.look!.being! },
        { side: THREE.DoubleSide },
        { KIT: 1 },
      );
      material.uniforms = { ...ground.uniforms, uSigns: signs };
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = part;
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      if (!['parapet', 'drains', 'cooler', 'board', 'blossom', 'lantern', 'railing'].includes(part))
        ground.shadows?.cast(mesh);
      if (
        [
          'parapet',
          'tank',
          'plant',
          'mast',
          'cooler',
          'drains',
          'curtain',
          'clutter',
          'bicycle',
          'railing',
          'ledge',
          'pole',
        ].includes(part)
      )
        this.small.push(mesh);
      this.sets.push({ far, reach: ground.high ? 1 : 0.62, data, cells, geometry, buffer });
    }
    this.lists.clear();
  }
  /** Gather what can be seen from here. */
  update(camera: THREE.PerspectiveCamera, detail: number) {
    const { position: p, matrixWorld } = camera,
      e = matrixWorld.elements,
      { seen } = this,
      flat = Math.hypot(e[8], e[10]) || 1,
      fx = -e[8] / flat,
      fz = -e[10] / flat,
      steep = Math.abs(e[9]) > 0.75;
    if (Math.hypot(seen.x - p.x, seen.y - p.z) < 3 && seen.z * fx + seen.w * fz > 0.985) return;
    seen.set(p.x, p.z, fx, fz);
    const wide = Math.min(1.45, (Math.max(camera.aspect, 0.8) * camera.fov * Math.PI) / 360 + 0.42),
      least = Math.cos(wide);
    for (const s of this.sets) {
      const out = s.buffer.array as Float32Array,
        reach = s.reach * (0.5 + 0.5 * detail),
        far = s.far * reach;
      let n = 0;
      for (const c of s.cells) {
        const dx = c.x - p.x,
          dz = c.z - p.z,
          d = Math.hypot(dx, dz);
        if (d > far + CELL * 0.7 || (!steep && d > 44 && (dx * fx + dz * fz) / d < least)) continue;
        for (let i = c.from; i < c.from + c.many; i++) {
          const o = i * WIDTH,
            near = Math.hypot(s.data[o] - p.x, s.data[o + 2] - p.z);
          if (near > far || near < s.data[o + 11] * reach) continue;
          for (let k = 0; k < WIDTH; k++) out[n * WIDTH + k] = s.data[o + k];
          n++;
        }
      }
      s.geometry.instanceCount = n;
      s.buffer.clearUpdateRanges();
      s.buffer.addUpdateRange(0, n * WIDTH);
      s.buffer.needsUpdate = true;
    }
  }
}
