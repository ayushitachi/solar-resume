// Six invented worlds. Each globe is painted once into textures by the graphics card,
// so its countries sit exactly where content.js puts them.
import * as THREE from 'three';
import type { Place } from '../types';
import { NOISE } from './shaders';
import { FAR_PAINT } from './beyond';
import { ECLIPSE, MOONS } from './moons';

export const KINDS: Record<string, number> = {
  shigoto: 0,
  taito: 1,
  srishti: 2,
  afrek: 3,
  yachay: 4,
  korero: 5,
  wimbo: 6,
  taith: 7,
  eiga: 8,
};
const MAX = 6;
/** What a globe needs to know: where its countries are. */
export type Site = Pick<Place, 'lat' | 'lon' | 'size' | 'tint'>;
export interface Paintable {
  key: string;
  places: Site[];
}

export const direction = (lat: number, lon: number) => {
  const a = (lat * Math.PI) / 180,
    b = (lon * Math.PI) / 180;
  return new THREE.Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b));
};

const PAINT =
  NOISE +
  /* glsl */ `
in vec2 vUv; layout(location = 0) out vec4 oMap; layout(location = 1) out vec4 oAux;
uniform vec4 uPlace[${MAX}]; uniform vec3 uTint[${MAX}]; uniform int uCount;
float fbm7(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 8; i++){ s += a * vnoise(p); p = p * 2.05 + 7.3; a *= .52; } return s; }
float ridged(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 7; i++){ float n = 1. - abs(vnoise(p) * 2. - 1.); s += a * n * n; p = p * 2.07 + 5.1; a *= .5; } return s; }
// Nearest and second nearest cell centre, plus a random number for the cell.
vec3 cells(vec3 p){
  vec3 b = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
    vec3 g = vec3(x, y, z), r = g + hash33(b + g) - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; id = hash13(b + g + 3.); } else if (d < d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}
struct Site { float d, gap, near; vec3 tint; }; // d < 0 is inside a country; gap is the distance to a border
Site site(vec3 n, float rough){
  Site s = Site(9., 9., 9., vec3(.6)); float w = (fbm7(n * 2.7 + 3.) - .5) * .62 * rough + (fbm7(n * 9. + 8.) - .5) * .20 * rough, second = 9.;
  for (int i = 0; i < uCount; i++){
    float a = acos(clamp(dot(n, uPlace[i].xyz), -1., 1.)), d = a - uPlace[i].w + w;
    s.near = min(s.near, a);
    if (d < s.d){ second = s.d; s.d = d; s.tint = uTint[i]; } else second = min(second, d);
  }
  s.gap = second - s.d; return s;
}
float shore(float d){ return smoothstep(.012, -.012, d); }

#if KIND == 0
float height(vec3 n){ Site s = site(n, 1.); float wild = fbm7(n * 1.9 + 31.) - .60 - .3 * smoothstep(1.1, .5, s.near); float l = max(shore(s.d), shore(-wild)); return l * (.25 + .55 * ridged(n * 4.5)); }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  Site s = site(n, 1.); float wild = fbm7(n * 1.9 + 31.) - .60 - .3 * smoothstep(1.1, .5, s.near), land = max(shore(s.d), shore(-wild));
  float inC = shore(s.d), f = fbm7(n * 12.);
  c = mix(vec3(.10, .105, .115), vec3(.28, .235, .185), f) * (.65 + .6 * ridged(n * 7.));
  c = mix(c, c * mix(vec3(1.), s.tint * 1.5, .35), inC);
  vec3 sea = mix(vec3(.006, .018, .040), vec3(.022, .075, .105), smoothstep(.16, .0, s.d));
  // Streets seen from orbit: a web of roads, thick near each capital, with towns at the knots.
  vec3 k1 = cells(n * 15. + f * 2.2), k2 = cells(n * 42. + f * 3.), k3 = cells(n * 150.); float busy = smoothstep(.34, .66, fbm7(n * 6. + 13.));
  float dens = inC * (exp(-s.near * 0. - max(s.d + .40, 0.) * 5.) * .9 + .30) + (1. - inC) * land * .10;
  float web = smoothstep(.040, 0., k1.y - k1.x) * .55 + smoothstep(.070, 0., k2.y - k2.x) * .38 * busy;
  float towns = smoothstep(.26, .0, k1.x) * .9 + smoothstep(.36, 0., k2.x) * step(.55, k2.z) * .8 * busy;
  float lamps = smoothstep(.42, .0, k3.x) * step(.35, k3.z);
  float capital = 0.; for (int i = 0; i < uCount; i++){ float a = acos(clamp(dot(n, uPlace[i].xyz), -1., 1.)); capital += exp(-a * a / (uPlace[i].w * uPlace[i].w * .030)); }
  glow = land * clamp((web + towns) * (.22 + lamps * 1.4) * dens * (.35 + busy) + capital * (.35 + lamps * .9), 0., 1.);
  float coast = smoothstep(.02, .0, abs(s.d + .012)) * inC; glow = max(glow, coast * lamps * .7);
  c = mix(sea, c, land); water = 1. - land;
}
#elif KIND == 1
float lakes(vec3 n){ return smoothstep(.635, .665, fbm7(n * 4.2 + 21.)); }
float height(vec3 n){ return (ridged(n * 3.4 + 2.) * .34 + fbm7(n * 34.) * .22 + vnoise(n * 95.) * .10) * (1. - lakes(n)); }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  // Forest from pole to pole, and a season in each country.
  Site s = site(n, .9); float inC = shore(s.d), f = fbm7(n * 16.), crowns = vnoise(n * 95.) * .6 + vnoise(n * 210.) * .4, lake = lakes(n);
  vec3 wild = mix(vec3(.016, .050, .030), vec3(.060, .125, .050), f), leaf = s.tint * s.tint; float snow = smoothstep(.0, .12, s.tint.b - s.tint.g);
  vec3 wood = mix(leaf * .22, leaf * .85, smoothstep(.25, .75, crowns * .6 + f * .4)); wood = mix(wood, mix(vec3(.10, .15, .20), vec3(.80, .86, .95), smoothstep(.30, .60, crowns * .4 + f * .6)), snow);
  c = mix(wild, wood, smoothstep(.05, -.10, s.d)) * (.55 + .75 * crowns); c = mix(c, vec3(.80, .86, .94) * (.6 + .5 * f), smoothstep(.84, .95, abs(n.y) + (f - .5) * .25));
  c = mix(c, vec3(.008, .040, .055), lake);
  // Light runs along the roots between the giants.
  vec3 k = cells(n * 9. + (fbm7(n * 6.) - .5) * .8); float root = smoothstep(.045, 0., k.y - k.x), giant = smoothstep(.13, .02, k.x);
  glow = clamp((root * .42 * smoothstep(.35, .6, vnoise(n * 22.)) + giant * .9) * inC * (1. - lake), 0., 1.); water = lake;
}
#elif KIND == 2
float ring(float a, float r, float w){ return smoothstep(w, 0., abs(a - r)); }
float isles(vec3 n, out float shelf){
  float w = (fbm7(n * 7.) - .5) * .20, l = 0.; shelf = 0.;
  for (int i = 0; i < uCount; i++){ float a = acos(clamp(dot(n, uPlace[i].xyz), -1., 1.)) + w, r = uPlace[i].w * .55;
    float broken = smoothstep(.36, .50, fbm7(n * 5. + float(i) * 9.)); l = max(l, ring(a, r, .055) * broken); shelf = max(shelf, smoothstep(.34, .0, abs(a - r)) + smoothstep(r, r * .4, a) * .55); l = max(l, smoothstep(.055, .035, a + w * .2)); }
  vec3 k = cells(n * 6. + w * 3.); float rr = .10 + .16 * k.z; if (k.z > .42){ l = max(l, ring(k.x, rr, .035) * smoothstep(.40, .55, fbm7(n * 13.))); shelf = max(shelf, smoothstep(rr * 2.1, rr * .5, k.x) * .9); }
  return l;
}
float height(vec3 n){ float s; return isles(n, s) * .6 + fbm7(n * 20.) * .02; }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  float shelf, l = isles(n, shelf), f = fbm7(n * 22.); shelf *= .6 + .6 * fbm7(n * 11. + 4.);
  vec3 sea = mix(vec3(.004, .040, .085), vec3(.010, .125, .175), fbm7(n * 2.4) * 1.1);
  sea = mix(sea, vec3(.10, .55, .52), clamp(shelf, 0., 1.)); sea = mix(sea, vec3(.42, .80, .70), smoothstep(.75, 1.2, shelf));
  vec3 land = mix(vec3(.62, .55, .38), vec3(.10, .20, .085), smoothstep(.35, .75, l * (.6 + f)));
  float m = smoothstep(.18, .30, l); c = mix(sea, land, m); water = 1. - m;
  glow = clamp(shelf - .55, 0., 1.) * .30 * smoothstep(.55, .8, fbm7(n * 60.));
}
#elif KIND == 3
float dunes(vec3 n){ vec3 q = n + (fbm7(n * 2.) - .5) * .7; float t = fract(dot(q, vec3(5., 13., 3.)) * 1.6 + fbm7(n * 5.) * 2.4); return t < .7 ? pow(max(t / .7, 0.), 1.6) : pow(max((1. - t) / .3, 0.), 1.2); }
float height(vec3 n){ float canyon = smoothstep(.09, .0, abs(fbm7(n * 2.3 + 14.) - .5)); return dunes(n) * .055 + ridged(n * 3.2 + 4.) * .42 - canyon * .55 + fbm7(n * 30.) * .06; }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  Site s = site(n, .9); float canyon = smoothstep(.085, .0, abs(fbm7(n * 2.3 + 14.) - .5)), d = dunes(n), f = fbm7(n * 9.), r = ridged(n * 3.2 + 4.);
  c = mix(vec3(.36, .125, .040), vec3(.74, .40, .165), smoothstep(.3, .75, f * .7 + d * .35));
  c = mix(c, vec3(.80, .56, .32), smoothstep(.55, .85, r) * .55);
  c = mix(c, vec3(.15, .042, .020), canyon * .85);
  float inC = shore(s.d); c = mix(c, c * mix(vec3(1.), s.tint * 1.55, .75), inC); c *= 1. - .45 * smoothstep(.022, .004, abs(s.d));
  c = mix(c, vec3(.86, .74, .60), smoothstep(.80, .97, abs(n.y) + (f - .5) * .25) * .8);
  float path = smoothstep(.013, .003, abs(fbm7(n * 4. + 50.) - .5)) * inC; glow = path * (.35 + .65 * step(.55, vnoise(n * 70.))); water = 0.;
}
#elif KIND == 4
float height(vec3 n){ vec3 k = cells(n * 4. + (fbm7(n * 5.) - .5) * .6); return ridged(n * 3.6) * .8 - smoothstep(.06, 0., k.y - k.x) * .35 + fbm7(n * 28.) * .08; }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  Site s = site(n, .9); float inC = shore(s.d), f = fbm7(n * 8.), r = ridged(n * 3.6); vec3 k = cells(n * 4. + (fbm7(n * 5.) - .5) * .6), j = cells(n * 11. + (fbm7(n * 9.) - .5) * .5);
  float crack = smoothstep(.055, .0, k.y - k.x), fine = smoothstep(.05, 0., j.y - j.x);
  c = mix(vec3(.20, .34, .50), vec3(.80, .88, .95), smoothstep(.28, .70, f * .6 + r * .55));
  c = mix(c, vec3(.045, .14, .26), crack * .9); c = mix(c, vec3(.10, .24, .40), fine * .45);
  c = mix(c, c * vec3(1.05, 1.02, .98) + .05, inC); float lake = smoothstep(.60, .66, fbm7(n * 3.3 + 70.)) * (1. - r); c = mix(c, vec3(.03, .12, .20), lake);
  c *= 1. - .35 * smoothstep(.020, .004, abs(s.d));
  glow = clamp(crack * .30 * inC + fine * .10 * inC, 0., 1.); water = clamp(lake + crack * .4, 0., 1.);
  float cap = 0.; for (int i = 0; i < uCount; i++) cap += exp(-square(acos(clamp(dot(n, uPlace[i].xyz), -1., 1.)) / .035)); glow = max(glow, cap);
}
${FAR_PAINT}#else
float height(vec3 n){ Site s = site(n, 1.1); float wild = fbm7(n * 2.6 + 77.) - .655; return max(shore(s.d), shore(-wild)) * (.15 + .6 * ridged(n * 6.)); }
void paint(vec3 n, out vec3 c, out float glow, out float water){
  Site s = site(n, 1.1); float wild = fbm7(n * 2.6 + 77.) - .655, land = max(shore(s.d), shore(-wild)), f = fbm7(n * 10.), r = ridged(n * 6.);
  c = mix(vec3(.42, .22, .18), vec3(.80, .58, .46), f); c = mix(c, vec3(.17, .24, .17), smoothstep(.45, .7, r) * .6);
  c = mix(c, c * mix(vec3(1.), s.tint * 1.4, .4), shore(s.d));
  vec3 sea = mix(vec3(.030, .090, .110), vec3(.13, .33, .32), smoothstep(.28, .0, min(s.d, -wild * 1.6 + .05))); sea *= .8 + .4 * fbm7(n * 3.);
  c = mix(sea, c, land); water = 1. - land; glow = 0.;
  for (int i = 0; i < uCount; i++){ float a = acos(clamp(dot(n, uPlace[i].xyz), -1., 1.)); glow = max(glow, exp(-a * a * 900.) + .22 * smoothstep(.012, 0., abs(a - .16)) + .10 * smoothstep(.012, 0., abs(a - .24))); }
}
#endif
float clouds(vec3 n){
  vec3 q = n; for (int i = 0; i < 3; i++){ vec3 w = vec3(fbm7(q * 2.1 + 1.), fbm7(q * 2.1 + 21.), fbm7(q * 2.1 + 41.)) - .5; q += w * vec3(.55, .22, .55); }
  return smoothstep(.44, .78, fbm7(q * vec3(2.6, 5.2, 2.6) + 90.) * .75 + fbm7(q * 9.) * .30);
}
void main(){
  float a = vUv.x * 6.2831853, b = (1. - vUv.y) * 3.1415927; vec3 n = vec3(-cos(a) * sin(b), cos(b), sin(a) * sin(b));
  vec3 T = normalize(vec3(n.z + 1e-5, 0., -n.x)), B = cross(n, T); const float e = .0035;
  float h = height(n), hx = height(normalize(n + T * e)), hy = height(normalize(n + B * e));
  vec2 slope = clamp(vec2(h - hx, h - hy) / e * RELIEF, -1., 1.);
  vec3 c; float glow, water; paint(n, c, glow, water);
  oMap = vec4(sqrt(clamp(c, 0., 1.)), glow); oAux = vec4(slope * .5 + .5, water, clouds(n));
}`;

/** Paints a world into textures. */
export class Painter {
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.Material>;
  private materials: Record<string, THREE.ShaderMaterial>;

  constructor(private renderer: THREE.WebGLRenderer) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.materials = {};
  }
  target(width: number) {
    const t = new THREE.WebGLMultipleRenderTargets(width, width / 2, 2, { depthBuffer: false });
    for (const x of t.texture) {
      x.wrapS = THREE.RepeatWrapping;
      x.minFilter = THREE.LinearMipmapLinearFilter;
      x.magFilter = THREE.LinearFilter;
      x.generateMipmaps = true;
      x.anisotropy = 8;
    }
    return t;
  }
  private material(world: Paintable) {
    const { places } = world,
      pad = <T>(f: (p: Site) => T, d: () => T) =>
        Array.from({ length: MAX }, (_, i) => (places[i] ? f(places[i]) : d()));
    return (this.materials[world.key] ||= new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      defines: {
        KIND: KINDS[world.key],
        RELIEF: [0.045, 0.05, 0.05, 0.055, 0.05, 0.05, 0.04, 0.05, 0.05][KINDS[world.key]],
      },
      uniforms: {
        uCount: { value: places.length },
        uPlace: {
          value: pad(
            (p) => {
              const d = direction(p.lat, p.lon);
              return new THREE.Vector4(d.x, d.y, d.z, p.size);
            },
            () => new THREE.Vector4(0, 1, 0, 0),
          ),
        },
        uTint: {
          value: pad(
            (p) => new THREE.Color(p.tint),
            () => new THREE.Color(1, 1, 1),
          ),
        },
      },
      vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: PAINT,
    }));
  }
  /** A scene holding every material, so they can all be compiled at once before they are needed. */
  compile(worlds: Paintable[]) {
    const all = new THREE.Scene();
    for (const w of worlds) all.add(new THREE.Mesh(this.quad.geometry, this.material(w)));
    return this.renderer.compileAsync(all, this.camera);
  }
  /** Painting a world takes a graphics card a while, so it is done in squares. `wanted` can call the rest off. */
  paint(world: Paintable, target: THREE.WebGLMultipleRenderTargets, tile: number, wanted = () => true) {
    const slices: (() => void)[] = [],
      last = target.width / tile - 1;
    for (let y = 0; y * tile < target.height; y++)
      for (let x = 0; x <= last; x++)
        slices.push(() => {
          if (!wanted()) return;
          const end = x === last && (y + 1) * tile >= target.height;
          for (const t of target.texture) t.generateMipmaps = end; // the smaller copies, once it is all there
          target.scissorTest = true;
          target.scissor.set(x * tile, y * tile, tile, tile);
          this.quad.material = this.material(world);
          this.renderer.setRenderTarget(target);
          this.renderer.render(this.scene, this.camera);
          this.renderer.setRenderTarget(null);
        });
    return slices;
  }
}

export const globeShader = {
  vertexShader: /* glsl */ `
varying vec3 vN; varying vec3 vObj; varying vec3 vWorld; varying vec2 vUv;
void main(){ vUv = uv; vObj = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader:
    NOISE +
    ECLIPSE +
    /* glsl */ `
varying vec3 vN; varying vec3 vObj; varying vec3 vWorld; varying vec2 vUv;
uniform sampler2D uMap, uAux, uRing; uniform float uTime, uRadius, uPower, uHasRing, uAtmoAmt, uHit, uFill, uCloud, uGlowAmt, uDayGlow, uAged;
uniform vec3 uCentre, uAtmo, uRingN, uHitDir, uGlowCol, uCloudCol, uLight; uniform mat3 uObjToWorld; uniform vec4 uSpot[${MAX}], uMoon[${MOONS}]; uniform int uCount;
void main(){
  vec3 n = normalize(vObj), V = normalize(cameraPosition - vWorld), L = normalize(-uCentre), G = normalize(vN);
  vec4 map = texture2D(uMap, vUv), aux = texture2D(uAux, vUv); vec3 col = map.rgb * map.rgb; float land = 1. - aux.z;
  if (uAged > 0.){ // the years that went by while the visitor was near the black hole: lights spread, and ice comes down from the poles
    map.a = max(map.a, min(sqrt(textureLod(uMap, vUv, 5.).a) * 1.5, .8) * uAged * (.45 + .55 * vnoise(n * 90.)) * (.35 + .65 * land));
    float ice = smoothstep(.02, .07, abs(n.y) + (fbm(n * 5.) - .5) * .34 - mix(1.12, .60, uAged)); col = mix(col, vec3(.74, .82, .90), ice * .92); aux.z *= 1. - ice; map.a *= 1. - ice * .8;
  }
  vec3 T = normalize(vec3(n.z + 1e-5, 0., -n.x)), B = cross(n, T); vec2 s = aux.xy * 2. - 1.;
  // The painted map runs out of detail up close, so rock and ripples too fine for it are worked out here.
  float px = length(fwidth(n)), near = clamp(.0042 / px - .35, 0., 1.), close = clamp(.0016 / px - .2, 0., 1.); vec3 bump = vec3(0.);
  if (near > 0.){
    vec4 a = dnoise(n * 170.), b = dnoise(n * 390.); float rough = (a.x - .5) * .6 + (b.x - .5) * .4; bump = (a.yzw * .30 + b.yzw * .20) * near;
    if (close > 0.){ vec4 c = dnoise(n * 860.); rough += (c.x - .5) * .4 * close; bump += c.yzw * .18 * close; }
    col *= 1. + rough * near * mix(.10, .75, land); bump *= mix(.16, 1., land);
  }
  vec3 N = normalize(uObjToWorld * normalize(n + T * s.x + B * s.y - bump));
  float left = 1.; for (int i = 0; i < ${MOONS}; i++) left *= eclipse(vWorld, uMoon[i]);
  float geo = dot(G, L), lit = smoothstep(-.02, 1., dot(N, L)) * smoothstep(-.10, .12, geo) * left;
  vec3 sunCol = uLight * 2.6 * uPower;
  vec2 drift = vec2(uTime * .0010, 0.); vec3 lo = transpose(uObjToWorld) * L;
  float thick = texture2D(uAux, vUv + drift).a, over = texture2D(uAux, vUv + drift + vec2(dot(lo, T), dot(lo, B)) * .0045).a;
  // Ragged edges, and tops that catch the light on one side.
  thick = clamp(thick + (vnoise(n * 58. + vec3(uTime * .02)) - .5) * .30 * thick * near, 0., 1.);
  float cloud = thick * uCloud, shade = over * uCloud;
  col *= 1. - .6 * shade;
  // The Sun on water: a hard glint inside a wide, soft one, stronger at a slant.
  float facing = min(max(dot(G, V), 0.), 1.), slant = pow(1. - facing, 5.); vec3 H = normalize(L + V);
  float wave = max(dot(normalize(G + (N - G) * .4), H), 0.);
  col += aux.z * (pow(wave, 260.) * 1.1 + pow(wave, 28.) * .075) * (.35 + 2. * slant) * vec3(1., .88, .70);
  float c = smoothstep(.05, .95, cloud); col = mix(col, uCloudCol * clamp(1.02 + (thick - over) * 1.5, .5, 1.45), c);
  if (uHasRing > 0.){ vec3 rel = vWorld - uCentre; float t = -dot(rel, uRingN) / dot(L, uRingN);
    if (t > 0.){ float rr = length(rel + L * t) / uRadius, k = (rr - 1.235) / 1.035; if (k > 0. && k < 1.) lit *= 1. - .80 * texture2D(uRing, vec2(k, .5)).a; } }
  float dark = smoothstep(.16, -.14, geo);
  float beat = .85 + .15 * sin(uTime * 1.3 + vnoise(n * 40.) * 20.);
  vec3 glow = uGlowCol * map.a * map.a * uGlowAmt * mix(uDayGlow, 1., dark) * (1. - c * .75) * beat;
  vec3 dusk = mix(vec3(1.), vec3(1.30, .52, .24), smoothstep(.30, .0, geo) * uAtmoAmt * .85);
  vec3 o = col * lit * sunCol * dusk + col * (vec3(.014, .018, .030) + uFill * vec3(.16, .20, .30) * (.35 + .65 * facing)) + glow;
  // Air between us and the ground: the longer the way through it, the more of its colour it adds and the more it hides.
  float way = 1. / (facing + .10); vec3 veil = 1. - exp(-uAtmo * uAtmoAmt * way * .075), day = mix(vec3(1.), vec3(1.25, .55, .28), smoothstep(.22, -.18, geo) * .8);
  o = o * (1. - veil * .40) + veil * veil * (uAtmo * .4 + .6) * day * smoothstep(-.26, .50, geo) * uLight * uPower * (.35 + .65 * left) * 1.15;
  // The place under the pointer lights up, with a ring spreading out from it.
  for (int i = 0; i < uCount; i++){ float h = uSpot[i].w; if (h > .01){ float a = acos(clamp(dot(n, uSpot[i].xyz), -1., 1.)), w = fract(uTime * .45) * .42;
    o += uGlowCol * h * (exp(-a * a * 26.) * .22 + exp(-square((a - w) * 60.)) * (1. - w / .42) * .9 + exp(-square((a - .055) * 160.)) * 1.2); } }
  if (uHit > 0.){ float d = acos(clamp(dot(G, uHitDir), -1., 1.)), age = 1. - uHit; o += vec3(1., .46, .14) * exp(-square((d - age * 1.5) * 11.)) * uHit * 3.5 + vec3(1., .38, .08) * exp(-d * d * 60.) * uHit * uHit * 14.; }
  gl_FragColor = vec4(o, 1.);
}`,
};
