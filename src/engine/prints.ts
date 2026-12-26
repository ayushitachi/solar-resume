// Marks in the sand: footprints, and the furrow a worm leaves. They are kept in one square picture that repeats every so
// many metres, and that fades as time passes and as the visitor moves on, before its repeats could be seen.
import * as THREE from 'three';

const TILE = 128; // metres covered before it repeats
const MOST = 48; // marks in one frame

export const PRINTS_GLSL = /* glsl */ `
#ifdef PRINTED
uniform sampler2D uPrints; uniform vec3 uPrintsAt;
float printed(vec2 p){ float k = smoothstep(62., 50., distance(p, uPrintsAt.xy)); return k > 0. ? textureLod(uPrints, p / ${TILE}., 0.).x * k : 0.; }
#else
float printed(vec2 p){ return 0.; }
#endif
`;

export class Prints {
  private target: THREE.WebGLRenderTarget;
  private marks: THREE.InstancedBufferAttribute;
  private kinds: THREE.InstancedBufferAttribute;
  private geometry = new THREE.InstancedBufferGeometry();
  private scene = new THREE.Scene();
  private fade: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private camera = new THREE.Camera();
  private count = 0;
  private owed = 0;
  private fresh = true;

  constructor(
    private uniforms: Record<string, THREE.IUniform>,
    fine: boolean,
  ) {
    const size = fine ? 2048 : 1024;
    this.target = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType,
      format: THREE.RedFormat,
      depthBuffer: false,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
    });
    uniforms.uPrints = { value: this.target.texture };
    uniforms.uPrintsAt = { value: new THREE.Vector3() };
    const square = new THREE.PlaneGeometry(2, 2);
    this.geometry.index = square.index;
    this.geometry.setAttribute('position', square.attributes.position);
    // Each mark is drawn four times, so that one across the edge also shows on the other side.
    this.marks = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4 * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.kinds = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4 * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('aA', this.marks).setAttribute('aB', this.kinds);
    const stamps = new THREE.Mesh(
      this.geometry,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: `attribute vec4 aA, aB; varying vec2 vQ; varying float vKind, vDeep;
void main(){ vQ = position.xy; vKind = aB.x; vDeep = aB.y; vec2 q = position.xy * vec2(aA.w, aB.z), f = vec2(sin(aA.z), cos(aA.z)), c = fract(aA.xy / ${TILE}.); vec2 w = c + (vec2(f.y, -f.x) * q.x + f * q.y) / ${TILE}.; w += vec2(mod(aB.w, 2.), floor(aB.w * .5)) * (1. - 2. * step(.5, c)); gl_Position = vec4(w * 2. - 1., 0., 1.); }`,
        fragmentShader: `varying vec2 vQ; varying float vKind, vDeep;
void main(){
  if (vKind < .5){ // a boot: a heel and a sole, with sand pushed up around them
    vec2 q = vQ; q.x *= 1. + .25 * smoothstep(.3, -.3, q.y); float d = min(length((q - vec2(0., .24)) * vec2(1.7, 1.55)), length((q + vec2(0., .38)) * vec2(2.1, 1.9))); float tread = .5 + .5 * sin(q.y * 34.);
    float h = -vDeep * (1. - smoothstep(.72, 1., d)) * (.90 + .10 * tread) + vDeep * .20 * smoothstep(.85, 1.12, d) * smoothstep(1.55, 1.12, d); gl_FragColor = vec4(h, 0., 0., smoothstep(1.55, 1.15, d));
  } else { // a furrow, with a bank on either side
    float x = abs(vQ.x), ends = smoothstep(1., .55, abs(vQ.y)), h = -vDeep * smoothstep(.70, .30, x) + vDeep * .75 * smoothstep(.50, .70, x) * smoothstep(1., .72, x); gl_FragColor = vec4(h, 0., 0., smoothstep(1., .82, x) * ends * .55); }
}`,
      }),
    );
    stamps.frustumCulled = false;
    stamps.renderOrder = 1;
    this.fade = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uFade: { value: 0 } },
        vertexShader: `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader: `uniform float uFade; void main(){ gl_FragColor = vec4(0., 0., 0., uFade); }`,
      }),
    );
    this.fade.frustumCulled = false;
    this.scene.add(this.fade, stamps);
  }
  private mark(kind: number, x: number, z: number, turn: number, wide: number, long: number, deep: number) {
    if (this.count >= MOST) return;
    for (let k = 0; k < 4; k++) {
      const i = this.count * 4 + k;
      this.marks.setXYZW(i, x, z, turn, wide);
      this.kinds.setXYZW(i, kind, deep, long, k);
    }
    this.count++;
  }
  foot(x: number, z: number, turn: number, size: number, deep = 1) {
    this.mark(0, x, z, turn, size * 0.085, size * 0.135, size * 0.022 * deep);
  }
  furrow(x: number, z: number, turn: number, girth: number, long: number, deep: number) {
    this.mark(1, x, z, turn, girth * 1.9, long, deep);
  }
  /** Press this frame's marks into the picture. */
  draw(renderer: THREE.WebGLRenderer, x: number, z: number, dt: number) {
    const at = this.uniforms.uPrintsAt.value as THREE.Vector3,
      moved = Math.hypot(x - at.x, z - at.y);
    at.set(x, z, 0);
    this.owed += dt / 55 + moved / 46;
    if (this.fresh || moved > TILE / 2) this.owed = 99;
    this.fresh = false;
    if (!this.count && this.owed < 0.004) return;
    this.fade.material.uniforms.uFade.value = 1 - Math.exp(-this.owed);
    this.owed = 0;
    this.geometry.instanceCount = this.count * 4;
    this.count = 0;
    this.marks.needsUpdate = this.kinds.needsUpdate = true;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
    renderer.autoClear = auto;
  }
  dispose() {
    this.target.dispose();
    this.geometry.dispose();
    this.fade.geometry.dispose();
    this.fade.material.dispose();
  }
}
