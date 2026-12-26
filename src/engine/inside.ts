// The secret: what is inside the black hole. Six strings of light, one for each world, that can be played.
import * as THREE from 'three';
import type { Shaded, World } from '../types';
import { NOISE } from './shaders';

export const STRINGS: Record<string, { note: number; line: string }> = {
  // a note for each world, and one true line
  yachay: { note: 50, line: 'Yachay: four years of Computer Science, 8.54 CGPA.' },
  taito: { note: 57, line: 'Taito: Next.js, React, TypeScript and everything that holds them up.' },
  shigoto: { note: 62, line: 'Shigoto: 100K+ people use PocketPills every day.' },
  afrek: { note: 65, line: 'Afrek: $1M a month in ad spend, on tracking built from scratch.' },
  srishti: { note: 69, line: 'Srishti: Droplet, a whole machine in a browser tab.' },
  korero: { note: 74, line: 'Kōrero: ayushc010@gmail.com. Say hello.' },
};
const DEEP = -6;

export class Inside {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  keys: string[];
  /** Where each string is on the screen, in pixels from the left. */
  x: number[];
  private time: number;
  private back: THREE.ShaderMaterial;
  private strings: { key: string; m: Shaded; u: Record<string, THREE.IUniform> }[];

  constructor(worlds: World[]) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    this.keys = Object.keys(STRINGS);
    this.time = 0;
    this.x = [];
    this.back = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uAspect: { value: 1 },
        uRing: { value: 0 },
        uTint: { value: new THREE.Color(1, 0.7, 0.4) },
        uUp: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader:
        NOISE +
        `varying vec2 vUv; uniform float uTime, uAspect, uRing, uUp; uniform vec3 uTint;
void main(){
  vec2 p = vUv * vec2(uAspect, 1.) - vec2(0., uUp); float r = length(p) + 1e-4, a = atan(p.y, p.x) + .10 * sin(uTime * .07) + .25 / (r + .35), z = .55 / r + uTime * .16; vec2 c = vec2(cos(a), sin(a));
  float broad = vnoise(vec3(c * 2.2, z * .7)), fine = vnoise(vec3(c * 17., z * .55)), hair = vnoise(vec3(c * 60., z * .35));
  float planes = pow(max(fine, 0.), 3.) * 1.6 + pow(max(hair, 0.), 5.) * 2.4;
  float rings = pow(.5 + .5 * sin(z * 9. + broad * 3.), 22.);
  float wave = exp(-square((r - uRing * 2.4) * 5.)) * step(.001, uRing) * (1. - uRing);
  vec3 warm = vec3(1., .55, .22), cold = vec3(.20, .42, .85), col = mix(cold, warm, smoothstep(.15, .85, broad + .25 * sin(a * 3.)));
  vec3 o = col * (planes * .34 + rings * .16) * smoothstep(.10, .75, r) * (.35 + .65 * broad) + uTint * wave * (.25 + planes);
  o += vec3(1., .82, .58) * (exp(-square((r - .115) * 42.)) * 1.5 + exp(-r * 9.) * .16); // the rim of the way in
  float w = smoothstep(.112, .100, r); vec3 st = vec3(pow(vnoise(vec3(p * 260., 1.)), 26.) * 9.) + vec3(.05, .09, .16) * vnoise(vec3(p * 14., 3.)); o = mix(o, st, w); // our own sky, small, behind you
  gl_FragColor = vec4(o, 1.);
}`,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.back);
    wall.frustumCulled = false;
    wall.renderOrder = -1;
    this.scene.add(wall);
    this.strings = this.keys.map((key) => {
      const u = {
        uTime: { value: 0 },
        uHit: { value: -100 },
        uPull: { value: 0 },
        uAt: { value: 0.5 },
        uC: { value: new THREE.Color(worlds.find((w) => w.key === key)!.color).convertSRGBToLinear() },
      };
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1, 1, 160),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: u,
          vertexShader:
            'varying vec2 vUv; varying float vE; uniform float uTime, uHit, uPull, uAt; void main(){ vUv = uv; float t = max(uTime - uHit, 0.), e = exp(-t * 1.1) * uPull; vE = e; vec3 p = position; float y = uv.y, s = sin(3.1416 * y) * cos(t * 34.) + .45 * sin(6.2832 * y + uAt * 3.) * cos(t * 61.) + .25 * sin(12.566 * y) * cos(t * 118.); p.x += (s * .16 * e + .012 * sin(uTime * .9 + y * 5.)) / .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
          fragmentShader:
            'varying vec2 vUv; varying float vE; uniform vec3 uC; void main(){ float d = abs(vUv.x - .5) * 2., ends = smoothstep(0., .10, vUv.y) * smoothstep(1., .90, vUv.y); float core = exp(-d * d * 420.), halo = exp(-d * 7.) * .20; gl_FragColor = vec4((mix(uC, vec3(1.), .45) * core * (2.6 + vE * 5.) + uC * halo * (1. + vE * 6.)) * ends, 1.); }',
        }),
      );
      m.scale.set(0.5, 5.6, 1);
      m.frustumCulled = false;
      this.scene.add(m);
      return { key, m, u };
    });
  }
  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const half = Math.tan((25 * Math.PI) / 180) * -DEEP,
      wide = Math.min(half * this.camera.aspect * 0.8, 5.6),
      tall = h > w;
    this.back.uniforms.uAspect.value = w / h;
    this.x = this.strings.map((s, i) => {
      const x = ((i / (this.strings.length - 1)) * 2 - 1) * wide;
      s.m.position.set(x, tall ? 0.2 : -0.05, DEEP);
      s.m.scale.set(0.5, tall ? 3.4 : 3.3, 1);
      return (0.5 + x / (half * this.camera.aspect) / 2) * w;
    });
  }
  update(dt: number) {
    this.time += dt;
    this.back.uniforms.uTime.value = this.time;
    const r = this.back.uniforms.uRing;
    if (r.value > 0) r.value = r.value > 1 ? 0 : r.value + dt * 0.55;
    for (const s of this.strings) s.u.uTime.value = this.time;
    this.camera.position.set(Math.sin(this.time * 0.21) * 0.06, Math.sin(this.time * 0.17) * 0.05, 0);
  }
  /** Which strings lie between two pointer positions? */
  crossed(from: number, to: number) {
    return this.keys.filter((_, i) => (this.x[i] - from) * (this.x[i] - to) <= 0 && from !== to);
  }
  pluck(key: string, force = 1, at = 0.5) {
    const s = this.strings.find((q) => q.key === key)!;
    s.u.uHit.value = this.time;
    s.u.uPull.value = force;
    s.u.uAt.value = at;
    this.back.uniforms.uRing.value = 0.01;
    this.back.uniforms.uTint.value.copy(s.u.uC.value);
    return STRINGS[key];
  }
}
