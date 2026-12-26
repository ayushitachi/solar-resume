// One small picture of fine grain that repeats everywhere. It has smaller copies of itself for things further away, so
// detail fades out by itself and never shimmers, which noise worked out for each pixel does.
import * as THREE from 'three';

const SIZE = 256;
let picture: THREE.DataTexture | undefined;

/** Smooth noise that meets itself at the edges. */
function noise(cells: number, seed: number) {
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) {
    seed = (seed * 16807 + 11) % 2147483647;
    grid[i] = (seed & 0xffff) / 0xffff;
  }
  return (x: number, y: number) => {
    const u = (x / SIZE) * cells,
      v = (y / SIZE) * cells,
      i = Math.floor(u),
      j = Math.floor(v),
      s = (t: number) => t * t * (3 - 2 * t),
      a = s(u - i),
      b = s(v - j),
      g = (p: number, q: number) =>
        grid[((((j + q) % cells) + cells) % cells) * cells + ((((i + p) % cells) + cells) % cells)];
    return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b;
  };
}

/** Red: soft patches. Green: grain. Blue and alpha: the slope of the grain, with a half meaning flat. */
export function detail() {
  if (picture) return picture;
  const soft = [8, 16, 32, 64].map((c, i) => noise(c, 11 + i)),
    fine = [64, 128, 256].map((c, i) => noise(c, 71 + i)),
    data = new Uint8Array(SIZE * SIZE * 4),
    grain = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      grain[y * SIZE + x] = fine[0](x, y) * 0.3 + fine[1](x, y) * 0.35 + fine[2](x, y) * 0.35;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const o = (y * SIZE + x) * 4,
        g = (a: number, b: number) => grain[((y + b + SIZE) % SIZE) * SIZE + ((x + a + SIZE) % SIZE)];
      let s = 0;
      soft.forEach((f, i) => (s += f(x, y) * [0.5, 0.25, 0.15, 0.1][i]));
      const spread = (v: number) => Math.min(255, Math.max(0, ((v - 0.5) * 1.7 + 0.5) * 255));
      data[o] = spread(s);
      data[o + 1] = spread(grain[y * SIZE + x]);
      data[o + 2] = 127.5 + (g(-1, 0) - g(1, 0)) * 150;
      data[o + 3] = 127.5 + (g(0, -1) - g(0, 1)) * 150;
    }
  picture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.magFilter = THREE.LinearFilter;
  picture.anisotropy = 8;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}
