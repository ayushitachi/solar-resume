// Gravity made visible: a sheet under the planets that sinks wherever something pulls. It is drawn while a comet is being
// thrown or the Sun's pull is being changed, and follows every body as it moves.
import * as THREE from 'three';
import type { Shaded } from '../types';
import type { Gravity } from './physics';
import { GM_SUN } from './physics';

const MOST = 6,
  SIZE = 300,
  DEPTH = 0.17; // how far the sheet sinks for the pull that makes it

const SHEET = {
  vertexShader: /* glsl */ `
uniform vec4 uWell[${MOST}]; uniform float uSun, uRise; varying vec2 vAt; varying float vDeep;
void main(){
  vec2 p = position.xz; float d = uSun / sqrt(dot(p, p) + 30.);
  for (int i = 0; i < ${MOST}; i++){ vec2 q = p - uWell[i].xy; d += uWell[i].z / sqrt(dot(q, q) + uWell[i].w); }
  d *= uRise; vAt = p; vDeep = d; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, -2.5 - d, p.y, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec2 vAt; varying float vDeep; uniform float uShow;
float lines(vec2 p, float every, float wide){ vec2 q = p / every, w = max(fwidth(q), vec2(1e-4)), d = abs(fract(q - .5) - .5) / w; vec2 l = clamp(wide - d, 0., 1.) * clamp(.5 / w - .6, 0., 1.); return max(l.x, l.y); }
void main(){
  float edge = 1. - smoothstep(.55, 1., length(vAt) / ${(SIZE / 2).toFixed(1)}), deep = clamp(vDeep / 14., 0., 1.);
  vec3 c = mix(vec3(.10, .26, .42), vec3(1., .58, .24), smoothstep(.10, .85, deep));
  gl_FragColor = vec4(c * (lines(vAt, 5., 1.1) * .55 + lines(vAt, 25., 1.4) * .35 + .025 + deep * .05) * edge * uShow * .72, 1.);
}`,
};

export class Field {
  readonly mesh: Shaded;
  private left = 0;
  private wells = Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, 0, 1));
  constructor(private gravity: Gravity) {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE, SIZE, 150, 150).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        ...SHEET,
        uniforms: { uWell: { value: this.wells }, uSun: { value: 0 }, uRise: { value: 0 }, uShow: { value: 0 } },
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  /** Keep it in sight for a few seconds. */
  show(seconds: number) {
    this.left = Math.max(this.left, seconds);
  }
  update(dt: number, wanted: boolean, instant: boolean) {
    this.left = Math.max(0, this.left - dt);
    const { uShow, uRise, uSun } = this.mesh.material.uniforms,
      ease = instant ? 1 : 1 - Math.exp(-dt * 3.2),
      to = wanted || this.left > 0 ? 1 : 0;
    uShow.value += (to - uShow.value) * ease;
    uRise.value += (to - uRise.value) * ease;
    this.mesh.visible = uShow.value > 0.01;
    uSun.value = GM_SUN * this.gravity.sun * DEPTH;
    // Beside the Sun the planets' real wells would be too small to see, so the lighter a world is, the more it is helped.
    this.gravity.planets.forEach((p, i) =>
      this.wells[i].set(p.r[0], p.r[2], 16 * Math.cbrt(p.gm), 1 + p.radius * p.radius * 0.6),
    );
  }
}
