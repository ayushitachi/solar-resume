// What makes a wet night: one picture of where all the light falls, a true reflection for the streets, and thin rain.
import * as THREE from 'three';
import type { Ground } from './ground';
import { GLOW_SPAN } from './looks/shigoto';

/** A light near the ground. long and wide stretch it, for a shop front or a sign. */
export interface Pool {
  x: number;
  z: number;
  r: number;
  color: THREE.Color;
  power: number;
  stretch?: [x: number, z: number];
}
/** A place light cannot reach, such as the inside of a house. */
export interface Solid {
  x: number;
  z: number;
  w: number;
  d: number;
}

/** Every light, drawn once from above. Red, green and blue are light. Alpha is how built over a point is. */
export class Glow {
  private target: THREE.WebGLRenderTarget;
  constructor(ground: Ground) {
    const size = ground.high ? 2048 : 1024;
    this.target = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    Object.assign(ground.uniforms, {
      uGlow: { value: this.target.texture },
      uMirror: { value: null },
      uMirrorAt: { value: new THREE.Matrix4() },
      uMirrored: { value: 0 },
      uPlain: { value: 0 },
    });
  }
  draw(renderer: THREE.WebGLRenderer, pools: Pool[], solids: Solid[]) {
    const scene = new THREE.Scene(),
      square = new THREE.PlaneGeometry(2, 2),
      layer = (n: number, a: number[], c: number[], fragmentShader: string, extra: THREE.ShaderMaterialParameters) => {
        const g = new THREE.InstancedBufferGeometry();
        g.index = square.index;
        g.setAttribute('position', square.attributes.position);
        g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
        g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(c), 3));
        g.instanceCount = n;
        const m = new THREE.Mesh(
          g,
          new THREE.ShaderMaterial({
            side: THREE.DoubleSide,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            vertexShader: `attribute vec4 aA; attribute vec3 aC; varying vec2 vQ, vSize; varying vec3 vC; void main(){ vQ = position.xy; vSize = aA.zw; vC = aC; gl_Position = vec4((aA.xy + position.xy * aA.zw) / ${(GLOW_SPAN / 2).toFixed(1)}, 0., 1.); }`,
            fragmentShader,
            ...extra,
          }),
        );
        m.frustumCulled = false;
        scene.add(m);
      };
    const wide = (p: Pool) => p.stretch ?? [1, 1];
    layer(
      pools.length,
      pools.flatMap((p) => [p.x, p.z, p.r * wide(p)[0], p.r * wide(p)[1]]),
      pools.flatMap((p) => [p.color.r * p.power, p.color.g * p.power, p.color.b * p.power]),
      `varying vec2 vQ; varying vec3 vC; void main(){ float d = dot(vQ, vQ); gl_FragColor = vec4(vC * (1. / (1. + d * 9.) - .1) / .9 * step(d, 1.), 0.); }`,
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor },
    );
    // Close to a wall less of the sky is seen, and inside it nothing is.
    const soft = 0.9;
    layer(
      solids.length,
      solids.flatMap((s) => [s.x, s.z, s.w / 2 + soft, s.d / 2 + soft]),
      solids.flatMap(() => [0, 0, 0]),
      `varying vec2 vQ, vSize; void main(){ vec2 e = (1. - abs(vQ)) * vSize; float k = smoothstep(0., ${(soft * 1.15).toFixed(2)}, min(e.x, e.y)); gl_FragColor = vec4(0., 0., 0., k); }`,
      {
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      },
    );
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, new THREE.Camera());
    renderer.setRenderTarget(null);
    renderer.setClearColor(0, 1);
    scene.traverse((o) => {
      const m = o as Partial<THREE.Mesh>;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
  }
  dispose() {
    this.target.dispose();
  }
}

/** The street as a mirror: the whole scene again from below the ground, at a third of the size. Only for computers. */
export class Mirror {
  private target = new THREE.WebGLRenderTarget(8, 8, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  private camera = new THREE.PerspectiveCamera();
  private size = new THREE.Vector2();
  private flip = new THREE.Matrix4().makeScale(1, -1, 1);
  private toMap = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  /** hide: what lies on the ground, or can't be seen in it. */
  constructor(
    private ground: Ground,
    private hide: () => THREE.Object3D[],
  ) {
    ground.uniforms.uMirror.value = this.target.texture;
  }
  draw(renderer: THREE.WebGLRenderer) {
    const { uniforms: u, camera: from, scene } = this.ground,
      k = Math.min(1, Math.max(0, (34 - from.position.y) / 12)); // from high up, streaks of light are enough
    u.uMirrored.value = k;
    if (!k) return;
    renderer.getDrawingBufferSize(this.size);
    const w = Math.round(this.size.x * 0.4),
      h = Math.round(this.size.y * 0.4);
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const c = this.camera;
    c.matrixAutoUpdate = false;
    c.projectionMatrix.copy(from.projectionMatrix);
    c.projectionMatrixInverse.copy(from.projectionMatrixInverse);
    // Turned over twice, so that faces keep their winding: once in the world and once on the way to the screen.
    c.matrixWorld.copy(this.flip).multiply(from.matrixWorld).multiply(this.flip);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    const upside = c.projectionMatrix.elements;
    upside[9] = -upside[9];
    c.matrixWorldAutoUpdate = false;
    u.uMirrorAt.value.copy(this.toMap).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const away = this.hide().filter((o) => o.visible);
    for (const o of away) o.visible = false;
    u.uPlain.value = 1;
    u.uMirrored.value = 0;
    u.uMirror.value = null;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0, 1);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(null);
    u.uMirror.value = this.target.texture;
    u.uMirrored.value = k;
    u.uPlain.value = 0;
    for (const o of away) o.visible = true;
  }
  dispose() {
    this.target.dispose();
  }
}

/** The last of the rain. A drop only shows where there is light behind it. */
export function rain(ground: Ground, LAND: string, count: number) {
  const p = new Float32Array(count * 6),
    e = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const a = [ground.random(), ground.random(), ground.random()];
    p.set(a, i * 6);
    p.set(a, i * 6 + 3);
    e[i * 2 + 1] = 1;
  }
  const m = new THREE.LineSegments(
    new THREE.BufferGeometry()
      .setAttribute('position', new THREE.BufferAttribute(p, 3))
      .setAttribute('aEnd', new THREE.BufferAttribute(e, 1)),
    ground.material(
      {
        vertexShader:
          LAND +
          `attribute float aEnd; varying vec3 vC; void main(){ vec3 s = position, w; float fall = fract(s.y - uTime * (.62 + .25 * s.x)); w = vec3(s.x * 44., cameraPosition.y - 11. + fall * 24., s.z * 44.); w.xz += WIND * (1. - fall) * 2.2; w.xz = mod(w.xz - cameraPosition.xz + 22., 44.) - 22. + cameraPosition.xz; w += vec3(WIND.x * -.05, 1., WIND.y * -.05) * aEnd * (.42 + .3 * s.z);
  float far = distance(w, cameraPosition); vC = (glowAt(w.xz, 3.) * exp(-max(w.y, 0.) * .11) * .13 + vec3(.010, .013, .018)) * smoothstep(1.5, 5., far) * smoothstep(23., 12., far) * step(0., w.y) * (.4 + .6 * aEnd); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
        fragmentShader: `varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); }`,
      },
      { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
    ),
  );
  m.frustumCulled = false;
  ground.scene.add(m);
  return m;
}
/** Steam that rises from the drains, lit by whatever is near. at: x, z and size. */
export function steam(ground: Ground, LAND: string, at: [number, number, number][]) {
  const p: number[] = [],
    s: number[] = [];
  for (const [x, z, k] of at)
    for (let i = 0; i < 9; i++) {
      p.push(x, 0, z);
      s.push(i / 9 + ground.random() * 0.06, ground.random(), k);
    }
  const m = new THREE.Points(
    new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      .setAttribute('aS', new THREE.Float32BufferAttribute(s, 3)),
    ground.material(
      {
        vertexShader:
          LAND +
          `uniform float uPx; attribute vec3 aS; varying vec4 vC; varying float vId; void main(){ float t = fract(aS.x + uTime * .11), k = aS.y; vec3 w = position + vec3(WIND.x * t * t * 1.6 + sin(t * 5. + k * 9.) * .22, .1 + t * 4.4 * aS.z, WIND.y * t * t * 1.6 + cos(t * 4. + k * 7.) * .22); vec4 m = viewMatrix * vec4(w, 1.); float size = (.35 + 1.5 * t) * aS.z; gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * projectionMatrix[1][1] * size / -m.z, 1., 320.); vId = k * 9. + aS.x;
  vC = vec4(street(w, vec3(0., 1., 0.)) * .34 + vec3(.018, .016, .018), smoothstep(0., .12, t) * pow(1. - t, 1.6) * .34 * smoothstep(1.5, 5., -m.z)); }`,
        fragmentShader:
          LAND +
          `varying vec4 vC; varying float vId; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2., puff = texture2D(uDetail, q * .30 + vId * .37 + vec2(0., uTime * .02)).r; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1., .15, d) * smoothstep(.22, .75, puff + .25 - d * .25)); }`,
      },
      { transparent: true, depthWrite: false },
    ),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  ground.scene.add(m);
  return m;
}
