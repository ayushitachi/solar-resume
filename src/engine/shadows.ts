// Shadows that people, animals, tents and worms cast. Two pictures of the scene are taken from the Sun: a sharp one close
// to the visitor and a wide one further out. The dunes themselves shade the ground by a sum that is done once (see BAKE).
import * as THREE from 'three';

export const SHADOW_GLSL = /* glsl */ `
#ifndef gl_FragColor
#define NO_SHADE // the corners of shapes need no shadows, only their surface does
#endif
#if SHADOWS > 0 && !defined(NO_SHADE)
uniform highp sampler2DShadow uShadeA, uShadeB; uniform mat4 uFromA, uFromB; uniform vec2 uGrain;
float shadeAt(highp sampler2DShadow map, vec3 q, float grain, float turn){
  float s = 0., c = cos(turn), d = sin(turn); mat2 r = mat2(c, d, -d, c) * grain;
#if SHADOWS > 1
  for (int i = 0; i < 6; i++){ float a = float(i) * 2.39996, l = sqrt((float(i) + .5) / 6.) * 2.1; s += texture(map, vec3(q.xy + r * vec2(cos(a), sin(a)) * l, q.z)); } return s / 6.;
#else
  return texture(map, q);
#endif
}
float inside(vec3 q){ vec2 e = abs(q.xy - .5); return smoothstep(.5, .44, max(e.x, e.y)) * step(q.z, 1.); }
#endif
/** How much of the Sun reaches a point, with the dunes and everything on them in the way. */
float shaded(vec3 w, vec3 n, float dist){
#if SHADOWS > 0 && !defined(NO_SHADE)
  float turn = hash13(vec3(gl_FragCoord.xy, 1.)) * 6.283; vec3 a = (uFromA * vec4(w + n * uGrain.x * 1.6, 1.)).xyz; float k = inside(a), s = 1.; if (k > 0.) s = mix(1., shadeAt(uShadeA, a, uGrain.x / RANGE_A * .5, turn), k);
  if (k < 1.){ vec3 b = (uFromB * vec4(w + n * uGrain.y * 1.6, 1.)).xyz; float l = inside(b) * (1. - k); if (l > 0.) s *= mix(1., shadeAt(uShadeB, b, uGrain.y / RANGE_B * .5, turn), l); }
  return s;
#else
  return 1.;
#endif
}
`;
const NEAR = 34, // metres from the middle of each picture to its edge
  FAR = 210;
const UP = new THREE.Vector3(0, 1, 0);

export class Shadows {
  private scene = new THREE.Scene();
  private views: {
    camera: THREE.OrthographicCamera;
    target: THREE.WebGLRenderTarget;
    reach: number;
    from: THREE.IUniform;
  }[];
  private beat = 0;
  private blank = false;
  private toMap = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  private at = new THREE.Vector3();
  private side = new THREE.Vector3();
  private top = new THREE.Vector3();
  readonly defines: Record<string, string | number>;

  constructor(
    private uniforms: Record<string, THREE.IUniform>,
    fine: boolean,
  ) {
    const size = fine ? 2048 : 1024;
    this.views = [NEAR, FAR].map((reach, i) => {
      const target = new THREE.WebGLRenderTarget(size, size, { samples: 0 }),
        depth = (target.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType));
      depth.minFilter = depth.magFilter = THREE.LinearFilter;
      depth.compareFunction = THREE.LessEqualCompare;
      target.texture.minFilter = target.texture.magFilter = THREE.NearestFilter;
      const from = (uniforms[i ? 'uFromB' : 'uFromA'] = { value: new THREE.Matrix4() });
      uniforms[i ? 'uShadeB' : 'uShadeA'] = { value: depth };
      return { camera: new THREE.OrthographicCamera(-reach, reach, reach, -reach, 1, 900), target, reach, from };
    });
    uniforms.uGrain = { value: new THREE.Vector2((NEAR * 2) / size, (FAR * 2) / size) };
    this.defines = { SHADOWS: fine ? 2 : 1, RANGE_A: NEAR.toFixed(1), RANGE_B: FAR.toFixed(1) };
  }
  /**
   * Let a mesh cast a shadow. The same vertex shader runs again, seen from the Sun. outline: a fragment shader that leaves
   * out the holes. near: only in the sharp picture.
   */
  cast(mesh: THREE.Mesh, outline = 'void main(){ gl_FragColor = vec4(1.); }', near = false) {
    const m = mesh.material as THREE.ShaderMaterial,
      twin = new THREE.Mesh(
        mesh.geometry,
        new THREE.ShaderMaterial({
          vertexShader: m.vertexShader,
          fragmentShader: outline,
          uniforms: m.uniforms,
          defines: m.defines,
          side: THREE.DoubleSide,
          colorWrite: false,
        }),
      );
    twin.frustumCulled = false;
    twin.matrixAutoUpdate = false;
    twin.matrix = mesh.matrixWorld;
    twin.userData.of = mesh;
    twin.userData.near = near;
    this.scene.add(twin);
  }
  /** Take the pictures, with the visitor in the middle. */
  draw(renderer: THREE.WebGLRenderer, focus: THREE.Vector3, ahead: THREE.Vector3) {
    const sun = this.uniforms.uSunDir.value as THREE.Vector3,
      { at, side, top } = this;
    side.crossVectors(UP, sun).normalize();
    top.crossVectors(sun, side);
    this.views.forEach(({ camera, target, reach, from }, i) => {
      if (i && this.beat++ % 2 && this.blank) return; // the wide one changes little from one frame to the next
      at.copy(focus).addScaledVector(ahead, reach * 0.55);
      // Move in whole steps of its grid, so that edges don't crawl.
      const grain = (reach * 2) / target.width,
        x = Math.round(at.dot(side) / grain) * grain,
        y = Math.round(at.dot(top) / grain) * grain;
      at.copy(side).multiplyScalar(x).addScaledVector(top, y).addScaledVector(sun, focus.dot(sun));
      camera.position.copy(at).addScaledVector(sun, 450);
      camera.up.copy(UP);
      camera.lookAt(at);
      camera.updateMatrixWorld();
      from.value.copy(this.toMap).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
      for (const t of this.scene.children) t.visible = (t.userData.of as THREE.Mesh).visible && !(i && t.userData.near);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(this.scene, camera);
    });
    this.blank = true;
    renderer.setRenderTarget(null);
  }
  dispose() {
    for (const v of this.views) {
      v.target.depthTexture.dispose();
      v.target.dispose();
    }
    for (const t of this.scene.children) ((t as THREE.Mesh).material as THREE.Material).dispose();
  }
}
