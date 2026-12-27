// Water that falls: off the floating islands of Shigoto, and down the cliff at the head of its valley. Each fall is a strip
// that spreads and breaks up on its way down, and a cloud of spray where it lands.
import * as THREE from 'three';
import type { Ground } from './ground';

export interface Fall {
  x: number;
  z: number;
  /** Where it starts, in metres above zero. */
  y: number;
  /** The way it leaves the edge, and how wide it is. */
  way: number;
  wide: number;
}

const START = /* glsl */ `
attribute vec4 aF; attribute vec3 aG; varying vec3 vW; varying vec2 vQ; varying float vLong, vSeed, vWide;
`;
const STRIP = {
  vertexShader:
    START +
    /* glsl */ `
void main(){ // aF: place, way and width. aG: height, a number of its own.
  vec2 way = vec2(sin(aF.z), cos(aF.z)), side = vec2(way.y, -way.x); float t = position.y, foot = max(land(aF.xy + way * 3.), SEA), high = aG.x - foot, run = 1.2 + sqrt(max(high, 0.)) * .42;
  float y = aG.x + .25 - high * t * t, w = aF.w * (1. + .55 * t) * (.92 + .08 * sin(t * 9. + aG.y * 20.)); vec2 p = aF.xy + way * (run * t - 1.6) + side * position.x * w * .5 + way * (1. - position.x * position.x) * w * .10;
  vQ = vec2(position.x, t); vLong = high; vSeed = aG.y; vWide = aF.w; vW = vec3(p.x, y, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vW; varying vec2 vQ; varying float vLong, vSeed, vWide;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; float fell = vLong * vQ.y * vQ.y, x = vQ.x * vWide * .5, run = sqrt(max(vLong, .1)) * vQ.y * 1.25 - uTime * 1.35; // everything in it speeds up as it drops
  vec4 a = texture2D(uDetail, vec2(x * .11 + vSeed, run * .10)), b = texture2D(uDetail, vec2(x * .37 + vSeed * 3., run * .21)); float body = a.r * .55 + b.r * .45, thin = smoothstep(4., 46., fell), edge = 1. - smoothstep(.55, 1., abs(vQ.x) + (b.r - .5) * .7);
  float cover = edge * mix(.90, smoothstep(.36, .66, body) * .62, thin) * smoothstep(0., .03, vQ.y) * mix(1., .25, smoothstep(.86, 1., vQ.y)); if (cover < .02) discard;
  float through = pow(max(dot(rd, uSunDir), 0.), 3.); vec3 c = mix(vec3(.38, .52, .58), vec3(.92, .96, .98), smoothstep(.25, .68, body)) * (SUNC * (.17 + .25 * through) + ambient(vec3(0., .6, 0.)) * .42); gl_FragColor = vec4(clean(veil(c, rd, dist, vW.y)).rgb * cover, cover);
}`,
};
const SPRAY = {
  vertexShader:
    START +
    /* glsl */ `
void main(){
  vec2 way = vec2(sin(aF.z), cos(aF.z)); float foot = max(land(aF.xy + way * 3.), SEA), high = aG.x - foot, size = aF.w * 1.1 + 2.5 + sqrt(max(high, 0.)) * .35; vec3 at = vec3(aF.x + way.x * sqrt(max(high, 0.)) * .42, foot + size * .28, aF.y + way.y * sqrt(max(high, 0.)) * .42);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vQ = position.xy; vLong = high; vSeed = aG.y; vWide = size; vW = at + right * position.x * size * 1.5 + vec3(0., position.y * size * .75, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vW; varying vec2 vQ; varying float vLong, vSeed, vWide;
void main(){ float d = length(vQ); if (d > 1.) discard; vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 u = vQ * vWide * .045 + vSeed * 7. - vec2(uTime * .012, uTime * .035); float k = texture2D(uDetail, u).r * .6 + texture2D(uDetail, u * 2.3).r * .4;
  float a = square(1. - d * d) * smoothstep(.22, .70, k + .16) * .62 * smoothstep(vWide * .5, vWide * 2., dist) * smoothstep(0., 1.4, vW.y - max(land(vW.xz), SEA)); if (a < .006) discard;
  vec3 c = vec3(.90, .95, 1.) * (SUNC * (.15 + .22 * pow(max(dot(rd, uSunDir), 0.), 3.)) + ambient(vec3(0., 1., 0.)) * .38); gl_FragColor = vec4(clean(veil(c, rd, dist, vW.y)).rgb * a, a); }`,
};

/** Let the water run. */
export function pour(ground: Ground, LAND: string, falls: Fall[]) {
  const mesh = (base: THREE.BufferGeometry, part: typeof STRIP, order: number) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.attributes.position);
    g.setAttribute(
      'aF',
      new THREE.InstancedBufferAttribute(new Float32Array(falls.flatMap((f) => [f.x, f.z, f.way, f.wide])), 4),
    );
    g.setAttribute(
      'aG',
      new THREE.InstancedBufferAttribute(new Float32Array(falls.flatMap((f, i) => [f.y, (i * 0.618) % 1, 0])), 3),
    );
    g.instanceCount = falls.length;
    const m = new THREE.Mesh(
      g,
      ground.material(
        { vertexShader: LAND + part.vertexShader, fragmentShader: LAND + part.fragmentShader },
        {
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        },
      ),
    );
    m.frustumCulled = false;
    m.renderOrder = order;
    ground.scene.add(m);
  };
  mesh(new THREE.PlaneGeometry(2, 1, 4, 14).translate(0, 0.5, 0), STRIP, 4);
  mesh(new THREE.PlaneGeometry(2, 2), SPRAY, 5);
}
