// The sea over Taith: its surface, kept as one picture, and the shape of the bed below it.
import * as THREE from 'three';

/** Height of the surface over the middle of the sea bed. */
export const TOP = 62;

const SIZE = 256;
let picture: THREE.DataTexture | undefined;
/**
 * The surface, as one picture that repeats. Red and green: its slope, with a half meaning flat. Blue: the light it
 * gathers on the ground below, found by bending rays through it and counting where they land. Alpha: the same, softer.
 */
export function swell() {
  if (picture) return picture;
  let seed = 41;
  const R = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647,
    waves = Array.from({ length: 26 }, () => {
      const a = R() * 6.283,
        k = 1.4 + R() ** 1.5 * 6;
      return { x: Math.round(Math.cos(a) * k), z: Math.round(Math.sin(a) * k), at: R() * 6.283 };
    }).filter((w) => w.x || w.z),
    slope = new Float32Array(SIZE * SIZE * 2),
    turn = (Math.PI * 2) / SIZE;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      let u = 0,
        v = 0;
      for (const w of waves) {
        const c = Math.cos((x * w.x + y * w.z) * turn + w.at) / Math.hypot(w.x, w.z) ** 1.25;
        u += w.x * c;
        v += w.z * c;
      }
      slope[(y * SIZE + x) * 2] = u;
      slope[(y * SIZE + x) * 2 + 1] = v;
    }
  let light: Float32Array = new Float32Array(SIZE * SIZE);
  const FINE = 3,
    at = (i: number, j: number, k: number) => slope[((j & (SIZE - 1)) * SIZE + (i & (SIZE - 1))) * 2 + k];
  for (let y = 0; y < SIZE * FINE; y++)
    for (let x = 0; x < SIZE * FINE; x++) {
      const u = x / FINE,
        v = y / FINE,
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j,
        s = (k: number) =>
          (at(i, j, k) * (1 - a) + at(i + 1, j, k) * a) * (1 - b) +
          (at(i, j + 1, k) * (1 - a) + at(i + 1, j + 1, k) * a) * b,
        px = u + s(0) * 3.4,
        py = v + s(1) * 3.4,
        ix = Math.floor(px),
        iy = Math.floor(py),
        fx = px - ix,
        fy = py - iy;
      for (const [dx, dy, w] of [
        [0, 0, (1 - fx) * (1 - fy)],
        [1, 0, fx * (1 - fy)],
        [0, 1, (1 - fx) * fy],
        [1, 1, fx * fy],
      ])
        light[((iy + dy) & (SIZE - 1)) * SIZE + ((ix + dx) & (SIZE - 1))] += w / (FINE * FINE);
    }
  const blur = (from: Float32Array, r: number) => {
    let now: Float32Array = from;
    for (const step of [1, SIZE]) {
      const out = new Float32Array(SIZE * SIZE);
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          let t = 0;
          for (let k = -r; k <= r; k++)
            t += step === 1 ? now[y * SIZE + ((x + k) & (SIZE - 1))] : now[((y + k) & (SIZE - 1)) * SIZE + x];
          out[y * SIZE + x] = t / (2 * r + 1);
        }
      now = out;
    }
    return now;
  };
  light = blur(light, 1);
  const soft = blur(blur(light, 5), 5),
    data = new Uint8Array(SIZE * SIZE * 4),
    byte = (v: number) => Math.min(255, Math.max(0, v * 255));
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i * 4] = byte(0.5 + slope[i * 2] * 0.075);
    data[i * 4 + 1] = byte(0.5 + slope[i * 2 + 1] * 0.075);
    data[i * 4 + 2] = byte(light[i] * 0.25); // a quarter is the light a flat surface would let through
    data[i * 4 + 3] = byte(soft[i] * 0.4);
  }
  picture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  picture.wrapS = picture.wrapT = THREE.RepeatWrapping;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.magFilter = THREE.LinearFilter;
  picture.anisotropy = 4;
  picture.generateMipmaps = true;
  picture.needsUpdate = true;
  return picture;
}

/** The shape of the sea bed: sand between heads of reef, which stand steep and flat-topped, and cliffs at the far side. */
export const seabedShape = (flats: string) => /* glsl */ `
#if BIOME == 7
float seafloor(vec2 p){
  vec2 q = p + (vec2(vnoise(vec3(p * .021, 11.)), vnoise(vec3(p * .021, 17.))) - .5) * 26.; float h = (vnoise(vec3(p * .011, 4.)) - .5) * 14. + (vnoise(vec3(p * .040, 2.)) - .5) * 3.5;
  float m = vnoise(vec3(q * .030, 9.)) + (vnoise(vec3(p * .16, 3.)) - .5) * .10, body = smoothstep(.55, .635, m) * .62 + smoothstep(.635, .72, m) * .38, tall = 6.5 + 13. * vnoise(vec3(p * .022, 5.));
  float crust = (vnoise(vec3(p * .22, 6.)) - .5) * 3.4 + (1. - abs(vnoise(vec3(p * .52, 8.)) * 2. - 1.)) * 1.3 + (vnoise(vec3(p * 1.1, 2.)) - .5) * .8; h += body * (tall + crust);
  float k = 1.; ${flats}
  h *= k; float far = length(p); if (far > 290.){ float w = vnoise(vec3(q * .0085, 21.)) * .7 + vnoise(vec3(p * .031, 23.)) * .3, rise = smoothstep(300., 420., far); h += rise * (smoothstep(.40, .56, w) * 44. + smoothstep(.52, .68, w) * 26. + crust * 1.4); }
  return h + (vnoise(vec3(p * .35, 1.)) - .5) * .35;
}
#endif
`;
