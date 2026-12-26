// Leaves for Taito, painted once when the forest is first built. One picture holds a sheet of twigs, four to a side, and
// the other a patch of forest floor covered in fallen leaves that repeats without a seam.
import * as THREE from 'three';

const SHEET = 1024,
  CELL = SHEET / 4,
  PATCH = 512;
/** Where each kind of twig is on the sheet. */
export enum Twig {
  Birch,
  BirchToo,
  Pine,
  Spruce,
  Fern,
  Berry,
  Aspen,
  Leaf,
  Blossom,
  Oak,
}

type Pen = CanvasRenderingContext2D;
/** Always the same numbers, so that every visit paints the same leaves. */
function dice(seed: number) {
  return () => {
    seed = (seed * 16807 + 11) % 2147483647;
    return (seed & 0xfffff) / 0xfffff;
  };
}
/** Red says which tone a leaf has, green how bright it is, and blue marks what isn't leaf: wood, berries and petals. */
const ink = (tone: number, light: number, other = 0) =>
  `rgb(${Math.round(tone * 255)} ${Math.round(light * 255)} ${Math.round(other * 255)})`;

/** One leaf with its stalk at x, y. wide: against its length. point: how sharp its tip is. */
function leaf(
  c: Pen,
  x: number,
  y: number,
  turn: number,
  long: number,
  wide: number,
  tone: number,
  light: number,
  point = 0.5,
) {
  const w = long * wide;
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  const shape = () => {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(w * 0.9, -long * 0.08, w * (1.1 - point * 0.5), -long * 0.62, 0, -long);
    c.bezierCurveTo(-w * (1.1 - point * 0.5), -long * 0.62, -w * 0.9, -long * 0.08, 0, 0);
  };
  shape();
  c.fillStyle = ink(tone, light);
  c.fill();
  // One half lies in the shade of the fold along its middle.
  c.save();
  shape();
  c.clip();
  c.fillStyle = ink(tone, light * 0.74);
  c.fillRect(0, -long, w * 1.2, long);
  c.strokeStyle = ink(tone, light * 0.86);
  c.lineWidth = Math.max(0.7, long * 0.03);
  for (let i = 1; i < 5; i++) {
    const v = -long * (0.1 + i * 0.16);
    c.beginPath();
    c.moveTo(-w, v - w * 0.7);
    c.lineTo(0, v);
    c.lineTo(w, v - w * 0.7);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = ink(tone, Math.min(1, light * 1.25));
  c.lineWidth = Math.max(0.8, long * 0.05);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -long * 0.92);
  c.stroke();
  c.restore();
}
function stem(c: Pen, points: number[][], from: number, to: number) {
  for (let i = 0; i + 1 < points.length; i++) {
    const k = i / (points.length - 1);
    c.strokeStyle = ink(0.3, 0.35, 1);
    c.lineWidth = from + (to - from) * k;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(points[i][0], points[i][1]);
    c.lineTo(points[i + 1][0], points[i + 1][1]);
    c.stroke();
  }
}

/** A branching twig that starts at the foot of its square. each: what grows along it. */
function twig(
  c: Pen,
  R: () => number,
  arms: number,
  spread: number,
  each: (x: number, y: number, a: number, k: number) => void,
) {
  const mid = CELL / 2,
    grow = (x: number, y: number, a: number, long: number, thick: number, deep: number) => {
      const steps = 7,
        p = [[x, y]],
        bend = (R() - 0.5) * 0.09;
      for (let i = 0; i < steps; i++) {
        a += bend + (R() - 0.5) * 0.1;
        x += (Math.sin(a) * long) / steps;
        y -= (Math.cos(a) * long) / steps;
        p.push([x, y]);
      }
      stem(c, p, thick, thick * 0.4);
      if (deep)
        for (let i = 0; i < arms; i++) {
          const k = 0.18 + (i / arms) * 0.75,
            q = p[Math.min(steps, Math.round(k * steps))];
          grow(
            q[0],
            q[1],
            a + (i % 2 ? 1 : -1) * (spread + R() * 0.35),
            long * (0.62 - k * 0.34),
            thick * 0.5,
            deep - 1,
          );
        }
      p.slice(1).forEach(([u, v], i) => each(u, v, a, i / steps));
      each(x, y, a, 1);
    };
  grow(mid, CELL - 6, 0, CELL * 0.72, 5, 1);
}

const DRAW: Record<number, (c: Pen, R: () => number) => void> = {
  [Twig.Birch]: (c, R) =>
    twig(c, R, 6, 0.85, (x, y, a) => {
      for (const s of [1, -1]) leaf(c, x, y, a + s * (0.7 + R() * 0.7), 15 + R() * 8, 0.4, R(), 0.6 + R() * 0.4, 0.7);
    }),
  [Twig.BirchToo]: (c, R) =>
    twig(c, R, 7, 1, (x, y, a) => {
      for (const s of [1, -1])
        if (R() < 0.85) leaf(c, x, y, a + s * (0.5 + R() * 1.1), 14 + R() * 8, 0.42, R(), 0.55 + R() * 0.45, 0.7);
    }),
  [Twig.Aspen]: (c, R) =>
    twig(c, R, 5, 0.9, (x, y, a) => {
      for (const s of [1, -1]) leaf(c, x, y, a + s * (0.6 + R()), 17 + R() * 7, 0.55, R(), 0.6 + R() * 0.4, 0.2);
    }),
  [Twig.Oak]: (c, R) =>
    twig(c, R, 6, 0.9, (x, y, a) => {
      for (const s of [1, -1, 0.3])
        leaf(c, x, y, a + s * (0.6 + R() * 0.9), 15 + R() * 9, 0.36, R(), 0.5 + R() * 0.5, 0.45);
    }),
  [Twig.Blossom]: (c, R) =>
    twig(c, R, 6, 0.9, (x, y, a, k) => {
      if (R() < 0.6) leaf(c, x, y, a + (R() - 0.5) * 2.6, 17 + R() * 7, 0.42, R(), 0.7 + R() * 0.3, 0.6);
      for (let i = 0; i < 4; i++) {
        const u = x + (R() - 0.5) * 30,
          v = y + (R() - 0.5) * 30,
          r = 3.4 + R() * 1.6;
        for (let j = 0; j < 5; j++) {
          c.fillStyle = ink(1, 0.82 + R() * 0.18 - k * 0.05, 0.5);
          c.beginPath();
          c.arc(u + Math.sin(j * 1.257) * r, v + Math.cos(j * 1.257) * r, r * 0.8, 0, 7);
          c.fill();
        }
      }
    }),
  [Twig.Pine]: (c, R) =>
    twig(c, R, 6, 0.8, (x, y, a, k) => {
      c.lineCap = 'round';
      for (let i = 0; i < 13; i++) {
        const b = a + (R() - 0.5) * (k > 0.95 ? 3 : 2.3),
          long = 15 + R() * 12;
        c.strokeStyle = ink(R(), 0.45 + R() * 0.55);
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(
          x + Math.sin(b) * long * 0.6,
          y - Math.cos(b) * long * 0.6,
          x + Math.sin(b) * long,
          y - Math.cos(b) * long + 2,
        );
        c.stroke();
      }
    }),
  [Twig.Spruce]: (c, R) => {
    // A flat bough, widest near the trunk, with a comb of short needles on every twig.
    const mid = CELL / 2,
      comb = (x0: number, y0: number, x1: number, y1: number) => {
        const long = Math.hypot(x1 - x0, y1 - y0),
          a = Math.atan2(x1 - x0, -(y1 - y0));
        stem(
          c,
          [
            [x0, y0],
            [x1, y1],
          ],
          3,
          1.4,
        );
        for (let d = 0; d < long; d += 1.7)
          for (const s of [1, -1]) {
            const x = x0 + ((x1 - x0) * d) / long,
              y = y0 + ((y1 - y0) * d) / long,
              b = a + s * (0.75 + R() * 0.4),
              n = (8 + R() * 5) * (1 - (0.4 * d) / long);
            c.strokeStyle = ink(d / long, 0.4 + 0.5 * R() + 0.1 * (d / long));
            c.lineWidth = 1.8;
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + Math.sin(b) * n, y - Math.cos(b) * n);
            c.stroke();
          }
      };
    for (let i = 0; i < 10; i++) {
      const k = i / 10,
        y = CELL - 10 - k * CELL * 0.86,
        w = CELL * 0.44 * (1 - k) ** 0.75 * (0.8 + R() * 0.2) + 8;
      for (const s of [1, -1]) comb(mid, y, mid + s * w, y - w * (0.55 + R() * 0.2));
    }
    comb(mid, CELL - 2, mid, 8);
  },
  [Twig.Fern]: (c, R) => {
    const mid = CELL / 2;
    stem(
      c,
      [
        [mid, CELL],
        [mid, CELL * 0.5],
        [mid, 6],
      ],
      4,
      1.5,
    );
    for (let i = 0; i < 17; i++) {
      const k = i / 17,
        y = CELL - 26 - k * (CELL - 34),
        w = CELL * 0.46 * Math.sin(Math.min(1, (k + 0.16) * 2.2) * 1.57) * (1 - k) ** 0.8 + 4;
      for (const s of [1, -1]) {
        // Each side leaf is cut into small lobes of its own.
        const n = Math.max(3, Math.round(w / 6.5)),
          tone = R();
        stem(
          c,
          [
            [mid, y],
            [mid + s * w, y - w * 0.32],
          ],
          1.6,
          0.8,
        );
        for (let j = 0; j < n; j++) {
          const q = (j + 0.6) / n,
            u = mid + s * w * q,
            v = y - w * 0.32 * q,
            long = (9 - 6 * q) * (0.55 + 0.45 * (1 - k)) + 1.5;
          for (const t of [1, -1]) leaf(c, u, v, s * 1.26 + t * 1.15, long, 0.42, tone, 0.62 + 0.38 * R(), 0.1);
        }
      }
    }
  },
  [Twig.Berry]: (c, R) => {
    twig(c, R, 7, 0.9, (x, y, a) => {
      for (const s of [1, -1]) leaf(c, x, y, a + s * (0.6 + R() * 0.9), 12 + R() * 5, 0.52, R(), 0.6 + R() * 0.4, 0.1);
      if (R() < 0.16) {
        c.fillStyle = ink(0, 0.75, 0.75);
        c.beginPath();
        c.arc(x + (R() - 0.5) * 16, y + 7, 4.2, 0, 7);
        c.fill();
      }
    });
  },
  [Twig.Leaf]: (c) => leaf(c, CELL / 2, CELL * 0.94, 0.06, CELL * 0.86, 0.46, 0.5, 0.85, 0.6),
};

function pen(size: number) {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  return el.getContext('2d', { willReadFrequently: true })!;
}

let sheet: THREE.DataTexture | undefined;
/** The sheet of twigs. */
export function twigs() {
  if (sheet) return sheet;
  const c = pen(SHEET);
  for (const key in DRAW) {
    const i = Number(key);
    c.save();
    c.translate((i % 4) * CELL, Math.floor(i / 4) * CELL);
    c.beginPath();
    c.rect(3, 3, CELL - 6, CELL - 3);
    c.clip();
    DRAW[i](c, dice(101 + i * 37));
    c.restore();
  }
  // The clear parts take on the average colour of their square, so that edges have no dark rim from far away.
  const d = new Uint8Array(c.getImageData(0, 0, SHEET, SHEET).data.buffer);
  for (let cy = 0; cy < 4; cy++)
    for (let cx = 0; cx < 4; cx++) {
      const sum = [0, 0, 0];
      let n = 0;
      const each = (f: (o: number) => void) => {
        for (let y = cy * CELL; y < (cy + 1) * CELL; y++)
          for (let x = cx * CELL; x < (cx + 1) * CELL; x++) f((y * SHEET + x) * 4);
      };
      each((o) => {
        if (d[o + 3] < 200) return;
        for (let i = 0; i < 3; i++) sum[i] += d[o + i];
        n++;
      });
      if (n)
        each((o) => {
          if (d[o + 3] < 40) for (let i = 0; i < 3; i++) d[o + i] = sum[i] / n;
        });
    }
  sheet = finish(new THREE.DataTexture(d, SHEET, SHEET, THREE.RGBAFormat));
  sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping;
  return sheet;
}

let patch: THREE.DataTexture | undefined;
/** Fallen leaves. Red: which tone. Green: height. Blue and alpha: the slope, with a half meaning flat. */
export function litter() {
  if (patch) return patch;
  const c = pen(PATCH),
    R = dice(77);
  c.fillStyle = ink(0.4, 0.05);
  c.fillRect(0, 0, PATCH, PATCH);
  for (let i = 0; i < 620; i++) {
    const x = R() * PATCH,
      y = R() * PATCH,
      a = R() * 6.283,
      long = 30 + R() * 34,
      wide = 0.3 + R() * 0.25,
      tone = R(),
      light = 0.12 + (i / 620) * 0.62 + R() * 0.22; // the ones on top catch the light
    for (const u of [-PATCH, 0, PATCH])
      for (const v of [-PATCH, 0, PATCH])
        if (x + u > -70 && x + u < PATCH + 70 && y + v > -70 && y + v < PATCH + 70)
          leaf(c, x + u, y + v, a, long, wide, tone, light, 0.55);
  }
  const raw = c.getImageData(0, 0, PATCH, PATCH).data,
    d = new Uint8Array(PATCH * PATCH * 4),
    h = (x: number, y: number) => raw[(((y + PATCH) % PATCH) * PATCH + ((x + PATCH) % PATCH)) * 4 + 1];
  for (let y = 0; y < PATCH; y++)
    for (let x = 0; x < PATCH; x++) {
      const o = (y * PATCH + x) * 4;
      d[o] = raw[o];
      d[o + 1] = raw[o + 1];
      d[o + 2] = 127.5 + (h(x - 1, y) - h(x + 1, y)) * 0.5;
      d[o + 3] = 127.5 + (h(x, y - 1) - h(x, y + 1)) * 0.5;
    }
  patch = finish(new THREE.DataTexture(d, PATCH, PATCH, THREE.RGBAFormat));
  patch.wrapS = patch.wrapT = THREE.RepeatWrapping;
  return patch;
}
function finish(t: THREE.DataTexture) {
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
