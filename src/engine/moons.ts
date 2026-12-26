// Moons. Nothing carries them round: each one falls toward its world and toward the Sun, and stays only while its world's
// pull wins. They cast shadows on their worlds, and go dark in turn.
import * as THREE from 'three';
import type { Body, Shaded, Uniforms } from '../types';
import type { Gravity, Moon } from './physics';
import { SUN_RADIUS } from './physics';
import { NOISE } from './shaders';

/** The most moons one world can have. Its globe looks for their shadows. */
export const MOONS = 2;

/** How much sunlight reaches a point past a ball in the way: 1 is all of it. The Sun is wide, so shadows have soft edges. */
export const ECLIPSE = /* glsl */ `
float eclipse(vec3 p, vec4 ball){
  if (ball.w <= 0.) return 1.;
  vec3 away = ball.xyz - p; float ds = length(p), db = length(away); if (db >= ds) return 1.;
  float s = asin(min(${SUN_RADIUS.toFixed(1)} / ds, 1.)), b = asin(min(ball.w / db, 1.)), gap = acos(clamp(dot(-p, away) / (ds * db), -1., 1.));
  return 1. - (1. - smoothstep(abs(s - b), s + b + 1e-4, gap)) * min(b * b / (s * s), 1.);
}
`;

const SHADE = {
  vertexShader: /* glsl */ `
varying vec3 vObj; varying vec3 vWorld; varying vec2 vUv; varying mat3 vTurn;
void main(){ vUv = uv; vObj = position; vTurn = mat3(modelMatrix); vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader:
    NOISE +
    ECLIPSE +
    /* glsl */ `
varying vec3 vObj; varying vec3 vWorld; varying vec2 vUv; varying mat3 vTurn;
uniform sampler2D uMap; uniform vec3 uTint, uLight; uniform vec4 uHost; uniform float uPower, uFill, uSeed;
// Bowls with raised rims, thrown down at random. The height in x, and its slope in yzw.
vec4 bowls(vec3 p, float seed){
  vec3 b = floor(p), f = fract(p); vec4 h = vec4(0.);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
    vec3 g = vec3(x, y, z), k = hash33(b + g + seed), to = f - (g + .2 + .6 * k); float r = .16 + .34 * k.z * k.z, l = length(to), d = l / r; if (d > 1.6) continue;
    float t = clamp((1. - d) / .75, 0., 1.), rim = exp(-square((d - 1.) * 5.)) * .45;
    h += vec4((rim - t * t * (3. - 2. * t)) * r, to / max(l, 1e-4) * (8. * t * (1. - t) - 50. * (d - 1.) * rim));
  }
  return h;
}
void main(){
  vec3 n = normalize(vObj), G = normalize(vTurn * n), V = normalize(cameraPosition - vWorld), L = normalize(-vWorld);
  float px = length(fwidth(n)), near = clamp(.03 / px - .3, 0., 1.), close = clamp(.012 / px - .3, 0., 1.);
  vec4 a1 = bowls(n * 4.6, uSeed) * near; float h = a1.x; vec3 g = a1.yzw * .34;
  if (close > 0.){ vec4 a2 = bowls(n * 13., uSeed + 4.) * close, a3 = dnoise(n * 60.); h += a2.x * .5; g += a2.yzw * .26 + a3.yzw * .16 * close; }
  vec3 N = normalize(vTurn * (n - (g - n * dot(g, n))));
  vec3 c = texture2D(uMap, vUv + uSeed * .37).rgb; c = mix(vec3(dot(c, vec3(.333))), c, .4) * uTint * (1. + h * .9);
  // Dust scatters light back the way it came, so a full moon looks flat and not like a ball.
  float a = max(dot(N, L), 0.), b = max(dot(N, V), .05), lit = a / (a + b) * 1.5 * smoothstep(-.05, .15, dot(G, L));
  float left = eclipse(vWorld, uHost);
  vec3 sun = uLight * 1.9 * uPower * mix(vec3(.16, .035, .012), vec3(1.), left); // in shadow, only light bent red by the world's air
  gl_FragColor = vec4(c * (lit * sun + .012 + uFill * .14 * (.3 + .7 * max(dot(N, V), 0.))), 1.);
}`,
};

type World = Body & { group: THREE.Object3D; age: number; u: Uniforms };
interface Kit {
  map: THREE.Texture;
  power: THREE.IUniform;
  fill: THREE.IUniform;
  light: THREE.IUniform;
}
/** Draws the moons of a system, and tells each world where its moons are. */
export class Moons {
  private meshes: Shaded[];
  constructor(
    private gravity: Gravity<World>,
    kit: Kit,
    into: THREE.Scene,
  ) {
    const ball = new THREE.SphereGeometry(1, 64, 40);
    this.meshes = gravity.moons.map((m, i) => {
      const mesh = new THREE.Mesh(
        ball,
        new THREE.ShaderMaterial({
          ...SHADE,
          uniforms: {
            uMap: { value: kit.map },
            uPower: kit.power,
            uFill: kit.fill,
            uLight: kit.light,
            uTint: { value: new THREE.Vector3(...m.tint) },
            uHost: { value: new THREE.Vector4() },
            uSeed: { value: i },
          },
        }),
      );
      into.add(mesh);
      return mesh;
    });
  }
  update() {
    const seen = new Map<Moon<World>['host'], number>();
    this.gravity.moons.forEach((m, i) => {
      const mesh = this.meshes[i],
        { host } = m,
        there = host.age > 0.5,
        slot = seen.get(host) ?? 0;
      seen.set(host, slot + 1);
      mesh.visible = there;
      mesh.position.set(...m.r);
      mesh.scale.setScalar(m.radius);
      // It keeps one face to its world, as our Moon does.
      mesh.rotation.y = Math.atan2(host.r[0] - m.r[0], host.r[2] - m.r[2]) - Math.PI / 2;
      mesh.material.uniforms.uHost.value.set(...host.r, there ? host.radius : 0);
      host.u.uMoon.value[slot].set(...m.r, there ? m.radius : 0);
    });
  }
}
