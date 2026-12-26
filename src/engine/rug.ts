// The floor of a world with the new look: fine close to the camera, coarse far away, and still while the camera moves.
import * as THREE from 'three';

/** Rings of squares round the camera, each twice as coarse as the last. They move in whole steps, so hills keep still. */
export function rug(n: number, rings: number) {
  const p: number[] = [],
    index: number[] = [],
    half = n / 2,
    hole = half / 2 - 2;
  for (let r = 0; r < rings; r++) {
    const start = p.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i - half, j - half, r);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = i - half,
          z = j - half;
        if (r && x >= -hole && x < hole && z >= -hole && z < hole) continue;
        const a = start + j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        // Diagonals alternate, so ridges have no favourite direction.
        if ((i + j) % 2) index.push(a, c, b, b, c, d);
        else index.push(a, c, d, a, d, b);
      }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  return g;
}
/** Metres between points in the finest ring. */
const FINEST = 0.36;
/** Lays the rug on the ground. A floor's own fragment shader gets the point as vW. */
export const RUG_VERTEX = /* glsl */ `
varying vec3 vW;
float level(vec2 p, float s){ // averaged over the space between points, so that crests don't turn into teeth
  if (s < .8) return land(p); float e = s * .42; return land(p) * .28 + (land(p + vec2(e, e)) + land(p + vec2(-e, e)) + land(p + vec2(e, -e)) + land(p + vec2(-e, -e))) * .18;
}
void main(){
  float s = ${FINEST} * exp2(position.z), k = max(abs(position.x), abs(position.y)) / (RUG * .5), t = smoothstep(.72, .95, k); vec2 c = floor(cameraPosition.xz / (s * 2.) + .5) * s * 2., i = position.xy;
  vec2 odd = abs(mod(i, 2.)); vec2 p = c + (i - odd * t) * s; float h = level(p, s * (1. + t)); // the outer edge of each ring settles onto the next one
  if (s < 1.5) h += printed(p); vW = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
