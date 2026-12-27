// Still water shows the world upside down. Before each frame, the scene is drawn once more from below the surface, and the
// water looks things up in that picture.
import * as THREE from 'three';

export class Mirror {
  private camera = new THREE.PerspectiveCamera();
  private target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private size = new THREE.Vector2();
  private x = new THREE.Vector3();
  private y = new THREE.Vector3();
  private z = new THREE.Vector3();
  private plane = new THREE.Plane();
  private clip = new THREE.Vector4();
  private q = new THREE.Vector4();
  private toMap = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  constructor(
    private scene: THREE.Scene,
    private uniforms: Record<string, THREE.IUniform>,
    /** The surface itself, which is left out of the picture. */
    private water: THREE.Object3D,
    private level: number,
    /** Width of the picture as a share of the screen's. */
    private share: number,
  ) {
    uniforms.uMirror = { value: this.target.texture };
    uniforms.uFromMirror = { value: new THREE.Matrix4() };
    this.camera.matrixAutoUpdate = false;
    this.camera.matrixWorldAutoUpdate = false;
  }

  draw(renderer: THREE.WebGLRenderer, eye: THREE.PerspectiveCamera) {
    const { camera, target, uniforms, x, y, z, clip, q } = this,
      size = renderer.getDrawingBufferSize(this.size).multiplyScalar(this.share).floor();
    if (target.width !== size.x || target.height !== size.y) target.setSize(Math.max(4, size.x), Math.max(4, size.y));
    // The same camera, reflected. Its sideways axis is turned round, so that shapes don't come out inside out.
    eye.matrixWorld.extractBasis(x, y, z);
    x.set(-x.x, x.y, -x.z);
    y.y *= -1;
    z.y *= -1;
    const w = camera.matrixWorld.makeBasis(x, y, z),
      e = eye.matrixWorld.elements;
    w.setPosition(e[12], 2 * this.level - e[13], e[14]);
    camera.matrixWorldInverse.copy(w).invert();
    const p = camera.projectionMatrix.copy(eye.projectionMatrix);
    p.elements[8] *= -1;
    (uniforms.uFromMirror.value as THREE.Matrix4).copy(this.toMap).multiply(p).multiply(camera.matrixWorldInverse);
    // Tilt the near plane to lie on the water, so nothing below it gets in the way.
    this.plane.set(this.y.set(0, 1, 0), -this.level).applyMatrix4(camera.matrixWorldInverse);
    clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    const m = p.elements;
    q.set((Math.sign(clip.x) + m[8]) / m[0], (Math.sign(clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    m[2] = clip.x;
    m[6] = clip.y;
    m[10] = clip.z + 1;
    m[14] = clip.w;
    camera.projectionMatrixInverse.copy(p).invert();

    const px = uniforms.uPx.value as number;
    uniforms.uPx.value = px * this.share;
    this.water.visible = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(null);
    this.water.visible = true;
    uniforms.uPx.value = px;
  }
  dispose() {
    this.target.dispose();
  }
}
