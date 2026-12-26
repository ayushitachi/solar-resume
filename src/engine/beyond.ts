// The second system: how its worlds look, and what each one carries. main.ts builds them with the same
// globes, light and gravity as the first system.
import * as THREE from 'three';
import type { Shaded, Triple } from '../types';
import type { Mark } from '../content/beyond';
import { NOISE } from './shaders';
import { direction } from './worlds';

export const STAR_RADIUS = 4.2;

/** The ground of each world, for Painter. KIND 6 is Wimbo, 7 is Taith and 8 is Eiga. */
export const FAR_PAINT = /* glsl */ `
#elif KIND == 6
// Sand on a ringing plate gathers along the lines that stay still.
float ringing(vec3 n){ vec3 q = n + (fbm7(n * 2.2) - .5) * .16; return cos(q.x * 9.) * cos(q.y * 13.) - cos(q.y * 9.) * cos(q.z * 13.) + .6 * sin(q.z * 11.) * sin(q.x * 7.); }
float height(vec3 n){ return smoothstep(.34, 0., abs(ringing(n))) * .55 + fbm7(n * 24.) * .10; }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  Site s = site(n, .8); float r = abs(ringing(n)), f = fbm7(n * 16.), sand = smoothstep(.36, .04, r + (f - .5) * .22);
  c = mix(vec3(.050, .018, .060), vec3(.17, .055, .13), f); c = mix(c, vec3(.80, .46, .50) * (.7 + .5 * f), sand);
  c = mix(c, c * s.tint * 1.4, shore(s.d) * .6);
  glow = smoothstep(.055, 0., r) * (.35 + .65 * shore(s.d)); water = 0.;
}
#elif KIND == 7
float height(vec3 n){ float l = fbm7(n * 1.7 + 12.) - .485; return smoothstep(-.01, .02, l) * (.12 + ridged(n * 4.2) * .75 * smoothstep(.0, .12, l)); }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  float l = fbm7(n * 1.7 + 12.) - .485, land = smoothstep(-.004, .004, l), f = fbm7(n * 11.), r = ridged(n * 4.2), up = smoothstep(.0, .12, l);
  vec3 sea = mix(vec3(.008, .050, .085), vec3(.045, .26, .28), smoothstep(-.09, 0., l));
  c = mix(vec3(.13, .23, .075), vec3(.44, .36, .17), smoothstep(.35, .65, fbm7(n * 3.4 + 40.))); c *= .7 + .6 * f;
  c = mix(c, vec3(.30, .25, .21), smoothstep(.52, .72, r * up + f * .15)); c = mix(c, vec3(.86, .89, .93), smoothstep(.70, .80, r * up + f * .12));
  c = mix(c, vec3(.86, .90, .94), smoothstep(.84, .92, abs(n.y) + (f - .5) * .2)); c = mix(sea, c, land); water = 1. - land; glow = 0.;
  for (int i = 0; i < uCount; i++){ float a = acos(clamp(dot(n, uPlace[i].xyz), -1., 1.)); glow = max(glow, exp(-a * a * 1500.) + .30 * smoothstep(.010, 0., abs(a - .075))); }
}
#elif KIND == 8
float pits(vec3 n){ vec3 a = cells(n * 4.), b = cells(n * 11. + 3.); return smoothstep(.02, .30, a.x) * .5 - exp(-(a.x - .34) * (a.x - .34) * 160.) * -.25 + smoothstep(.02, .26, b.x) * .2; }
float height(vec3 n){ return pits(n) * .7 + fbm7(n * 22.) * .10; }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  float f = fbm7(n * 7.), p = pits(n), sea = smoothstep(.47, .58, fbm7(n * 2.1 + 21.));
  c = mix(vec3(.30, .295, .30), vec3(.72, .71, .69), f) * (.55 + .6 * p); c = mix(c, vec3(.055, .058, .068), sea * .85); water = sea * .45; glow = 0.;
  // Round reels, each with five holes.
  for (int i = 0; i < uCount; i++){
    vec3 o = uPlace[i].xyz, t = normalize(cross(vec3(0., 1., 0.), o)), b = cross(o, t); float a = acos(clamp(dot(n, o), -1., 1.)) / uPlace[i].w; vec2 q = vec2(dot(n, t), dot(n, b)) / uPlace[i].w;
    float rim = smoothstep(.05, .0, abs(a - .92)) + smoothstep(.035, .0, abs(a - .16)), hole = 0.;
    for (int k = 0; k < 5; k++){ float g = float(k) * 1.2566; hole = max(hole, smoothstep(.030, .0, abs(length(q - .54 * vec2(cos(g), sin(g))) - .20))); }
    glow = max(glow, clamp(rim + hole, 0., 1.) * step(dot(n, o) * -1., 0.) * .75);
  }
}
`;

const STAR = {
  vertexShader: /* glsl */ `
varying vec3 vN; varying vec3 vObj; varying vec3 vWorld;
void main(){ vObj = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader:
    NOISE +
    /* glsl */ `
varying vec3 vN; varying vec3 vObj; varying vec3 vWorld; uniform float uTime;
void main(){
  vec3 n = normalize(vObj); float flow = fbm(n * 2.6 + uTime * .04), cells = fbm(n * 13. + flow * 3. - vec3(0., uTime * .09, 0.));
  float heat = clamp(cells * 1.15 + flow * .35 - .18, 0., 1.3), mu = clamp(dot(normalize(vN), normalize(cameraPosition - vWorld)), 0., 1.);
  vec3 c = mix(vec3(.10, .13, .62), vec3(.42, .55, 1.), smoothstep(.25, .8, heat)); c = mix(c, vec3(.85, .92, 1.), smoothstep(.72, 1.15, heat));
  float edge = 1. - mu; c = c * (.5 + .8 * sqrt(mu)) + vec3(.35, .30, 1.) * edge * edge * edge * 1.2;
  gl_FragColor = vec4(c * (.85 + heat), 1.);
}`,
};
export function star(time: THREE.IUniform<number>): Shaded {
  return new THREE.Mesh(
    new THREE.SphereGeometry(STAR_RADIUS, 80, 56),
    new THREE.ShaderMaterial({ ...STAR, uniforms: { uTime: time } }),
  );
}

/** A ring made of film: frames in the middle, sprocket holes along both edges. */
export function filmRing(radius: number, time: THREE.IUniform<number>, tilt: THREE.Quaternion): Shaded {
  const inner = radius * 1.5,
    outer = radius * 2.05;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 200, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uIn: { value: inner }, uOut: { value: outer } },
      vertexShader:
        'varying vec3 vP; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader:
        NOISE +
        /* glsl */ `
varying vec3 vP; varying vec3 vW; uniform float uTime, uIn, uOut;
float box(vec2 p, vec2 s, float r){ vec2 d = abs(p) - s; return smoothstep(r, -r, max(d.x, d.y)); }
void main(){
  float k = (length(vP.xz) - uIn) / (uOut - uIn), a = atan(vP.z, vP.x + 1e-5) / 6.2831853 + .5 + uTime * .0035;
  // Fades to an even tone where the frames would be too small to see.
  float px = max(fwidth(k), 1e-4) * 3., far = smoothstep(.10, .35, px);
  float f = a * 44., id = mod(floor(f), 44.), h = a * 264.;
  float frame = box(vec2(fract(f) - .5, k - .5), vec2(.43, .28), .02 + px), holes = box(vec2(fract(h) - .5, abs(k - .5) - .415), vec2(.24, .035), .012 + px);
  vec2 q = vec2(fract(f), (k - .22) / .56); float land = vnoise(vec3(q.x * 3. + id * 7., id, 1.)) * .5 + .18;
  vec3 tone = mix(vec3(1., .62, .30), vec3(.42, .66, 1.), hash13(vec3(id, 4., 2.)));
  vec3 shot = tone * (.20 + .75 * smoothstep(land - .02, land + .5, q.y)) * smoothstep(land - .03, land + .03, q.y) + tone * .04;
  float sun = length((q - vec2(.3 + .4 * hash13(vec3(id, 1., 1.)), land + .25)) * vec2(1.5, 1.)); shot += vec3(1., .85, .6) * smoothstep(.10, .07, sun);
  vec3 c = mix(vec3(.030, .024, .022), shot, frame * (1. - far)) + tone * .10 * far;
  float back = dot(normalize(vW), vec3(0., 1., 0.)); c *= .95 + .1 * back;
  float edge = smoothstep(0., .02 + px, k) * smoothstep(1., .98 - px, k);
  gl_FragColor = vec4(c, edge * (1. - holes * (1. - far)) * .94);
}`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  ring.quaternion.copy(tilt);
  ring.renderOrder = 3;
  return ring;
}

/** Arcs of light between the stops on a globe, each with a traveller on it. */
export function routes(radius: number, marks: Mark[], time: THREE.IUniform<number>): THREE.LineSegments {
  const STEPS = 48,
    pos: number[] = [],
    along: number[] = [];
  const point = (a: THREE.Vector3, b: THREE.Vector3, t: number): Triple => {
    const rise = 1.012 + Math.sin(Math.PI * t) * 0.16 * a.distanceTo(b);
    return a
      .clone()
      .lerp(b, t)
      .normalize()
      .multiplyScalar(radius * rise)
      .toArray();
  };
  marks.forEach((m, i) => {
    const next = marks[(i + 1) % marks.length],
      a = direction(m.lat, m.lon),
      b = direction(next.lat, next.lon);
    for (let s = 0; s < STEPS; s++) {
      pos.push(...point(a, b, s / STEPS), ...point(a, b, (s + 1) / STEPS));
      along.push(i + s / STEPS, i + (s + 1) / STEPS - 1e-4);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
  const lines = new THREE.LineSegments(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: time },
      vertexShader:
        'attribute float aAlong; varying float vA; void main(){ vA = aAlong; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'varying float vA; uniform float uTime; void main(){ float i = floor(vA), t = vA - i, d = fract(uTime * .16 + i * .37) - t; float trail = d > 0. ? exp(-d * 16.) : exp(d * 90.); gl_FragColor = vec4(vec3(1., .84, .52) * (.22 + trail * 2.6), 1.); }',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lines.renderOrder = 4;
  return lines;
}
