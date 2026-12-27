// What a pilot sees close to the speed of light. Light from ahead arrives bunched up, brighter and bluer, and light from
// behind arrives spread out, dimmer and redder. The sums are the exact ones from special relativity. Only the speed of
// light is made up: it is low enough here for a small ship to get near it.
import * as THREE from 'three';

/** The speed of light in this system, in units a second. Full boost is 150. */
export const LIGHT = 162;
const MOST = 0.965; // falling into the hole can go past LIGHT, which nothing may
const NONE = new THREE.Vector3();

/**
 * For the sky shader. Turns the direction a star is seen in into the direction it is really in, and gives back how much its
 * light is shifted: above 1 is bluer, below 1 is redder.
 */
export const ABERRATION = /* glsl */ `
uniform vec3 uBeta;
float unbend(inout vec3 d){
  float b2 = dot(uBeta, uBeta); if (b2 < 1e-5) return 1.;
  float b = sqrt(b2), slow = sqrt(1. - b2), c = dot(d, uBeta) / b, shift = slow / (1. - b * c); vec3 n = uBeta / b;
  d = normalize((d - n * c) * slow + n * (c - b)); return shift;
}
vec3 shifted(vec3 c, float shift){
  if (shift == 1.) return c;
  float l = clamp(log2(shift), -2.6, 2.6);
  return c * exp2(l * (l > 0. ? vec3(.30, .72, 1.25) : vec3(.22, 1.05, 1.95)));
}
`;

export class Relativity {
  /** Which way the visitor is moving, and at what share of the speed of light. Shared with the sky. */
  readonly beta = { value: new THREE.Vector3() };
  /** From 0, standing still, to nearly 1. */
  share = 0;

  /** Pass the ship's velocity, or nothing when nobody is flying. */
  update(velocity: THREE.Vector3 | null, dt: number) {
    const { value } = this.beta;
    if (!velocity && !this.share) return;
    const to = velocity ? velocity.clone().divideScalar(LIGHT).clampLength(0, MOST) : NONE;
    value.lerp(to, dt ? 1 - Math.exp(-dt * 6) : 1);
    this.share = value.length();
    if (!velocity && this.share < 0.004) {
      value.set(0, 0, 0);
      this.share = 0;
    }
  }
  /** How many seconds pass for everyone else during one of the pilot's. */
  get stretch() {
    return 1 / Math.sqrt(1 - this.share ** 2);
  }
  /** Colour the light of something, seen from `eye`, by how fast we approach it. It matches shifted() in the sky. */
  colour(light: THREE.Vector3, at: THREE.Vector3, eye: THREE.Vector3) {
    if (this.share < 0.004) return;
    const c = at.clone().sub(eye).normalize().dot(this.beta.value),
      // Worlds are drawn where they really are, so that they can be steered by. This is the shift for that direction.
      l = THREE.MathUtils.clamp(Math.log2(this.stretch * (1 + c)), -2.6, 2.6),
      [r, g, b] = l > 0 ? [0.3, 0.72, 1.25] : [0.22, 1.05, 1.95];
    // Less than on the stars: a world that is already bright would turn into a lamp.
    const k = l > 0 ? 0.45 : 0.8;
    light.x *= 2 ** (l * r * k);
    light.y *= 2 ** (l * g * k);
    light.z *= 2 ** (l * b * k);
  }
}
