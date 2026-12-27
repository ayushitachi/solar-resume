// Ships and stations made of flat plates: a small builder for their shapes, and the material they share.
import * as THREE from 'three';
import type { Triple, Uniforms } from '../types';
import { NOISE } from './shaders';

/**
 * Red, green, blue, and what kind of surface it is: 0 is painted metal, 0.5 is a wall of windows, and 1 or more glows that
 * strongly.
 */
export type Paint = [r: number, g: number, b: number, kind: number];
/** One ring of a tube: where along z, half its width, half its height, and how high its middle sits. */
export type Ring = [z: number, wide: number, high: number, up?: number];

const ONE = new THREE.Matrix4();

/** Builds one geometry out of tubes, boxes and plates. The nose of a ship is toward -z. */
export class Hull {
  private pos: number[] = [];
  private paint: number[] = [];
  private p = new THREE.Vector3();
  /** Everything added is moved by this. */
  at = ONE;

  private point(q: Triple, k: Paint) {
    this.p.set(...q).applyMatrix4(this.at);
    this.pos.push(this.p.x, this.p.y, this.p.z);
    this.paint.push(...k);
  }
  tri(a: Triple, b: Triple, c: Triple, k: Paint) {
    for (const q of [a, b, c]) this.point(q, k);
    return this;
  }
  quad(a: Triple, b: Triple, c: Triple, d: Triple, k: Paint) {
    return this.tri(a, b, c, k).tri(a, c, d, k);
  }
  /** A box, by its middle and its full size. `taper` narrows the end toward the nose. */
  box([x, y, z]: Triple, [w, h, d]: Triple, k: Paint, taper = 1) {
    const at = (i: number, j: number, l: number): Triple => {
      const s = l < 0 ? taper : 1;
      return [x + (i * w * s) / 2, y + (j * h * s) / 2, z + (l * d) / 2];
    };
    for (const s of [-1, 1]) {
      this.quad(at(s, -1, -1), at(s, 1, -1), at(s, 1, 1), at(s, -1, 1), k);
      this.quad(at(-1, s, -1), at(1, s, -1), at(1, s, 1), at(-1, s, 1), k);
      this.quad(at(-1, -1, s), at(1, -1, s), at(1, 1, s), at(-1, 1, s), k);
    }
    return this;
  }
  /** A tube through some rings. `paint` may choose for each plate, and leaves a hole where it gives nothing. */
  tube(rings: Ring[], sides: number, paint: Paint | ((ring: number, side: number) => Paint | null), torn = 0) {
    const at = (j: number, i: number): Triple => {
      const [z, w, h, up = 0] = rings[j],
        a = ((i % sides) / sides) * Math.PI * 2,
        end = j === 0 || j === rings.length - 1 ? torn : 0,
        rip = Math.sin((i % sides) * 5.3 + j) + Math.sin((i % sides) * 2.1 + 1.7);
      return [Math.cos(a) * w, Math.sin(a) * h + up, z + rip * end];
    };
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < sides; i++) {
        const k = typeof paint === 'function' ? paint(j, i) : paint;
        if (k) this.quad(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i), k);
      }
    return this;
  }
  /** Close the end of a tube. */
  cap([z, w, h, up = 0]: Ring, sides: number, k: Paint) {
    const at = (i: number): Triple => {
      const a = (i / sides) * Math.PI * 2;
      return [Math.cos(a) * w, Math.sin(a) * h + up, z];
    };
    for (let i = 0; i < sides; i++) this.tri([0, up, z], at(i), at(i + 1), k);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aPaint', new THREE.Float32BufferAttribute(this.paint, 4));
    g.computeBoundingSphere();
    return g;
  }
}

const SHADE = {
  vertexShader: /* glsl */ `
attribute vec4 aPaint; varying vec4 vPaint; varying vec3 vP; varying vec3 vO;
void main(){
  vPaint = aPaint; vO = position; vec4 w = vec4(position, 1.);
#ifdef USE_INSTANCING
  w = instanceMatrix * w;
#endif
  w = modelMatrix * w; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec4 vPaint; varying vec3 vP; varying vec3 vO; uniform vec3 uLight; uniform float uPower, uTime, uWake, uPlate;
void main(){
  vec3 v = normalize(cameraPosition - vP), l = normalize(-vP), n = normalize(cross(dFdx(vP), dFdy(vP)) + 1e-9); if (dot(n, v) < 0.) n = -n;
  float kind = vPaint.a, rough = .5; vec3 paint = vPaint.rgb, glow = vec3(0.);
#ifdef WORN
  // Plates laid like bricks, on whichever side of the shape this is. They fade before they could shimmer.
  vec3 o = abs(normalize(cross(dFdx(vO), dFdy(vO)) + 1e-9)); vec2 q = o.x > max(o.y, o.z) ? vO.zy : o.y > o.z ? vO.zx : vO.xy;
  vec2 g = q * uPlate; float row = floor(g.y); g.x = g.x * .5 + hash13(vec3(row, 3., 1.)); vec2 cell = vec2(floor(g.x), row), f = fract(g), w = max(fwidth(q) * uPlate, 1e-4);
  float seen = smoothstep(.45, .12, max(w.x, w.y)), edge = min(min(f.x, 1. - f.x) * 2., min(f.y, 1. - f.y));
  float tone = hash13(vec3(cell, 7.)), seam = smoothstep(.014 + w.y, .004, edge) * seen, soot = fbm(vO * 1.7 + 4.), grime = fbm(vO * vec3(9., 3., 9.));
  paint *= mix(1., .86 + .26 * tone, seen) * (.45 + .95 * smoothstep(.28, .68, soot)) * (1. - .5 * seam);
  paint = mix(paint, vec3(.20, .085, .045) * (.5 + grime), smoothstep(.54, .72, grime * .6 + soot * .5) * .8); rough = tone;
  if (kind > .4 && kind < .9) {
    vec2 r = vec2(vO.z + vO.x * .3, vO.y) * vec2(15., 9.); vec2 c = floor(r), h = fract(r) - .5, fw = max(fwidth(r), 1e-4); float far = smoothstep(.7, .25, max(fw.x, fw.y));
    float pane = smoothstep(.27 + fw.x, .27 - fw.x, abs(h.x)) * smoothstep(.20 + fw.y, .20 - fw.y, abs(h.y)), pick = hash13(vec3(c, 5.));
    float lit = step(pick, .015 + uWake * .36) * (.55 + .45 * hash13(vec3(c, 9.))), sick = step(pick, .015) * step(.5, vnoise(vec3(uTime * 7., pick * 90., 0.)));
    paint = mix(paint, vec3(.03, .036, .045), pane * far * .85); glow += vec3(1., .66, .34) * mix(.26, pane, far) * lit * mix(1.9, 1.5 * sick, 1. - uWake);
  }
#endif
  float day = max(dot(n, l), 0.), facing = clamp(dot(n, v), 0., 1.), rim = square(1. - facing) * (1. - facing), spec = pow(max(dot(n, normalize(l + v)), 0.), 34.) * (.35 + .6 * rough);
  vec3 c = paint * (day * uLight * 1.6 * uPower + vec3(.055, .070, .105) + .035 * max(n.y, 0.)) + rim * vec3(.16, .23, .34) * .5 * (.3 + day) + spec * uLight * .55 * step(.001, day) * uPower;
  if (kind >= 1.) c = vPaint.rgb * kind
#ifdef WORN
    * (.06 + .94 * uWake)
#endif
  ;
  c += glow; gl_FragColor = vec4(clamp(c, 0., 60.), 1.);
}`,
};

/** The material. `worn` adds plates, rust and windows, for things that are looked at from close by. */
export function metal(shared: Uniforms, worn = 0) {
  return new THREE.ShaderMaterial({
    ...SHADE,
    side: THREE.DoubleSide,
    defines: worn ? { WORN: 1 } : {},
    uniforms: {
      uLight: shared.uLight,
      uPower: shared.uPower,
      uTime: shared.uTime,
      uWake: { value: 0 },
      uPlate: { value: worn },
    },
  });
}
