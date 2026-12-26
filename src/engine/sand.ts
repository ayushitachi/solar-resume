// The new look, first worn by Afrek: how light, air and sand behave there. See docs/ART.md for the ideas behind it.
import * as THREE from 'three';
import { PRINTS_GLSL } from './prints';
import { SHADOW_GLSL } from './shadows';

/** The Sun stands low and to one side, so every ripple and slope has a lit face and a shaded one. */
export const DESERT_SUN: [number, number, number] = [-0.66, 0.33, -0.72];

/** Colours, and the way the wind blows. These come before everything else. */
export const SAND_COLOURS = /* glsl */ `
#if BIOME == 3
#define SUNC vec3(6.6, 4.75, 2.95)
#define SKIN vec3(.27, .145, .085)
#define SAND vec3(.41, .235, .120)
#define WIND vec2(.885, .465)
uniform sampler2D uDetail;
#endif
`;
/** Added to what every shader on this world can use. */
export const SAND_LIGHT = /* glsl */ `
#if BIOME == 3
${SHADOW_GLSL}
${PRINTS_GLSL}
/** Light from everywhere but the Sun: cool from the sky, warm from the sand below. */
vec3 ambient(vec3 n){
  float side = .5 + .5 * dot(normalize(n + vec3(0., .001, 0.)), normalize(vec3(uSunDir.x, 0., uSunDir.z)));
  return mix(mix(vec3(.46, .265, .150), vec3(.355, .435, .60), smoothstep(-.7, .8, n.y)), vec3(.86, .62, .42), side * side * .36);
}
/** The last step of each shader here: nothing invalid, and nothing too bright, gets out. */
vec4 clean(vec3 c){ return vec4(c.r >= 0. && c.g >= 0. && c.b >= 0. ? min(c, 80.) : vec3(0.), 1.); }
float duneShade(vec2 p){
#ifdef BAKED
  return baked(p).w;
#else
  return 1.;
#endif
}
float sunlit(vec3 w, vec3 n, float dist){ // what is higher up looks over the dunes that shade the ground beneath it
  float up = max(w.y - land(w.xz), 0.); return duneShade(w.xz - uSunDir.xz / uSunDir.y * up) * shaded(w, n, dist);
}
#endif
`;

/** What the air looks like in a direction d, put into c. up is how high it points, and s how near the Sun. */
export const SAND_HAZE = /* glsl */ `
  c = mix(vec3(.72, .50, .325), vec3(.345, .355, .372), smoothstep(0., .20, up)); c = mix(c, vec3(.075, .125, .205), smoothstep(.10, .66, up)); c *= mix(vec3(.66, .79, .93), vec3(1.), smoothstep(-.9, .5, dot(d, uSunDir)));
  c += vec3(1., .70, .40) * (pow(max(s, 0.), 5.) * .34 + pow(max(s, 0.), 36.) * .60); c *= mix(vec3(1.), uTintA * 1.2, .12);
`;
export const SAND_HEAVEN = /* glsl */ `
  // A giant so close that the haze eats its lower half, and a small moon beside it.
  vec3 big = normalize(vec3(.44, .40, -.80)); float dusk = smoothstep(.02, .42, d.y); 
  vec3 x = normalize(vec3(.86, .33, .40)), r = normalize(cross(big, x)), t = cross(r, big); vec2 q = vec2(dot(d, t), dot(d, r)) / .235; float body = dot(q, q); if (dot(d, big) < 0.) body = 99.;
  if (body < 1.){ vec3 n = t * q.x + r * q.y - big * sqrt(max(1. - body, 0.)); float y = q.y * .97 + sqrt(max(1. - body, 0.)) * .22, wave = vnoise(vec3(y * 9., q.x * 1.6 + uTime * .004, 3.)) * .05, band = vnoise(vec3((y + wave) * 13., 1., 4.)) * .6 + vnoise(vec3((y + wave) * 34., 2., 8.)) * .4, rim = smoothstep(1., .955, body), day = smoothstep(-.12, .75, dot(n, normalize(uSunDir + vec3(0., .25, .10)))); c = c * (1. - .09 * rim) + mix(vec3(.52, .32, .20), vec3(1., .84, .66), band) * day * rim * (.22 + .52 * dusk); } c += disc(vec3(0.), d, normalize(vec3(.06, .50, -.86)), .026, vec3(1., .86, .74), 1., uSunDir + vec3(.2, .4, .2)) * .7;
  { // its ring, seen nearly from the side
    float e = length(q * vec2(1., 6.5)); if (body < 9. && e > 1.3 && e < 2.15 && (body > 1. || q.y < 0.)){ float band = .5 + .5 * vnoise(vec3(e * 24., 2., 1.)); c += vec3(1., .82, .62) * band * .20 * dusk * smoothstep(1.3, 1.36, e) * smoothstep(2.15, 2.05, e) * (1. - .8 * smoothstep(.03, .01, abs(e - 1.82))); } }
  float sunned = smoothstep(.99945, .99972, s); c += vec3(1., .86, .62) * sunned * 26. + vec3(1., .66, .34) * pow(max(s, 0.), 620.) * 3.2;
  // Thin dust high up, drawn out by the wind.
  q = d.xz / (up + .13); float thin = vnoise(vec3(dot(q, WIND) * .55 + uTime * .010, dot(q, vec2(-WIND.y, WIND.x)) * 2.1, 3.)) * .58 + vnoise(vec3(dot(q, WIND) * 1.6, dot(q, vec2(-WIND.y, WIND.x)) * 6.2, 8.)) * .30 + vnoise(vec3(q * 9., 5.)) * .12;
  c += (vec3(.20, .155, .125) + vec3(1., .66, .36) * pow(max(s, 0.), 6.) * .7) * smoothstep(.46, .84, thin) * smoothstep(.03, .22, d.y) * smoothstep(1.1, .4, up) * .62;
`;

/** Rings of squares round the camera, each twice as coarse as the last. They move in whole steps, so hills keep still. */
export function rug(n: number, rings: number) {
  const p: number[] = [],
    index: number[] = [],
    half = n / 2,
    hole = half / 2 - 2;
  for (let r = 0; r < rings; r++) {
    const start = p.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i - half, j - half, r);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = i - half,
          z = j - half;
        if (r && x >= -hole && x < hole && z >= -hole && z < hole) continue;
        const a = start + j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        // Diagonals alternate, so ridges have no favourite direction.
        if ((i + j) % 2) index.push(a, c, b, b, c, d);
        else index.push(a, c, d, a, d, b);
      }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  return g;
}
/** Metres between points in the finest ring. */
const FINEST = 0.36;

export const SAND_FLOOR = {
  vertexShader: /* glsl */ `
varying vec3 vW;
float level(vec2 p, float s){ // averaged over the space between points, so that crests don't turn into teeth
  if (s < .8) return land(p); float e = s * .42; return land(p) * .28 + (land(p + vec2(e, e)) + land(p + vec2(-e, e)) + land(p + vec2(e, -e)) + land(p + vec2(-e, -e))) * .18;
}
void main(){
  float s = ${FINEST} * exp2(position.z), k = max(abs(position.x), abs(position.y)) / (RUG * .5), t = smoothstep(.72, .95, k); vec2 c = floor(cameraPosition.xz / (s * 2.) + .5) * s * 2., i = position.xy;
  vec2 odd = abs(mod(i, 2.)); vec2 p = c + (i - odd * t) * s; float h = level(p, s * (1. + t)); // the outer edge of each ring settles onto the next one
  if (s < 1.5) h += printed(p); vW = vec3(p.x, h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragmentShader: (tracks: string) => /* glsl */ `
varying vec3 vW;
${tracks}
// Ripples: a gentle face to the wind and a steep one behind it. Gives the slope along the wind, gone before it could shimmer.
float ripple(float x, float edge){ float f = fract(x), k = smoothstep(.55, .16, edge); return mix(.42 * smoothstep(0., .2, f), -.8 * smoothstep(1., .82, f), smoothstep(.58, .76, f)) * k; }
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz;
  vec4 here = baked(p); vec3 slope = vec3(here.y, 1., here.z), n0 = normalize(slope); float steep = 1. - n0.y, lee = dot(n0.xz, WIND), near = exp(-dist * .012);
  // The far cliffs are rock, and sand lies wherever they are not too steep for it.
  float rock = smoothstep(480., 540., length(p)) * smoothstep(.20, .34, steep);
  vec4 broad = texture2D(uDetail, p * .0041), mid = texture2D(uDetail, p * .031), fine = texture2D(uDetail, p * .43), grain = texture2D(uDetail, p * 1.9 + .3);
  float slip = smoothstep(.10, .20, steep) * smoothstep(.0, .25, lee); // the falling side of a dune, too steep for ripples
  float along = dot(p, WIND), across = dot(p, vec2(-WIND.y, WIND.x)), warp = (mid.r - .5) * 1.5 + (broad.r - .5) * 11., x1 = (along + warp) / 2.9 + sin(across * .16 + mid.r * 3.) * .10, x2 = (along + warp * .8 + (texture2D(uDetail, p * .057).r - .5) * .62) / .37 + sin(across * 1.1 + mid.r * 9.) * .11;
  float r1 = ripple(x1, fwidth(x1)) * (.35 + .65 * broad.r), r2 = ripple(x2, fwidth(x2)) * smoothstep(.22, .62, mid.r * .6 + broad.r * .4), calm = (1. - slip) * (1. - rock); vec3 n = slope;
  n.xz -= WIND * (r1 * .075 + r2 * .17) * calm;
  n.xz += (fine.ba - .5) * .34 + (grain.ba - .5) * .55 * near; // grain
  n.xz += (texture2D(uDetail, vec2(across * .12, along * .012)).ba - .5) * .55 * slip; // little slides down the falling side
  float e = .075, made = 0.;
  if (dist < 70.){ float a = printed(p); vec2 g = vec2(printed(p + vec2(e, 0.)) - a, printed(p + vec2(0., e)) - a) / e; made = clamp(abs(a) * 5. + length(g) * .8, 0., 1.) * exp(-dist * .02); n.xz -= g * 1.0; }
  n = normalize(n);
  vec3 sand = mix(vec3(.345, .185, .088), vec3(.470, .280, .148), broad.r * .55 + mid.r * .45); sand *= .84 + .32 * mix(.5, grain.g, near); sand = mix(sand, sand * vec3(1.10, 1.07, 1.02), slip * .7); sand *= mix(vec3(1.), uTintA * 1.12, .16); sand *= 1. - .16 * made; sand *= 1. - .10 * smoothstep(-.2, -.9, r2);
  if (rock > .01){ float y = vW.y * .16 + (mid.r - .5) * 1.6, lay = texture2D(uDetail, vec2(y * .23, .5)).r; vec3 stone = mix(vec3(.17, .095, .060), vec3(.33, .20, .125), lay) * (.7 + .6 * mid.r); sand = mix(sand, stone, rock); }
  float lit = max(dot(n, uSunDir), 0.); lit = mix(lit, sqrt(max(lit, 0.)) * .72, .22 * (1. - rock)); // sand is rough, so it stays bright where the light only grazes it
  float sun = here.w * shaded(vW, n0, dist), low = clamp(.72 + .5 * (n0.y - .9) * 4., .62, 1.);
  vec3 c = sand * (SUNC * lit * sun + ambient(n) * low);
  // Toward the Sun, light passes through the skin of the dunes.
  float to2 = max(dot(rd, uSunDir), 0.); c += sand * SUNC * .16 * pow(to2, 4.) * (.35 + .65 * sun) * (1. - rock);
  // A few grains flash as the visitor moves.
  if (dist < 60.){ vec2 cell = p * 21.; vec3 h = hash33(vec3(floor(cell), 1.)); float dot2 = smoothstep(.42, .10, length(fract(cell) - .5)); c += step(.985, h.x) * dot2 * pow(max(dot(reflect(rd, normalize(n + (h - .5) * 1.1)), uSunDir), 0.), 22.) * exp(-dist * .055) * sun * vec3(26., 21., 15.) * (1. - rock); }
  c = tracks(c, p, dist);
  // Sand blowing low over the ground, thickest where the wind comes over a crest.
  vec2 blow = vec2(along * .035 - uTime * .55, across * .16 + sin(along * .05 + uTime * .3) * .25); float veilA = texture2D(uDetail, blow * .5).r * .6 + texture2D(uDetail, blow * vec2(1.3, 2.1) + .4).r * .4, sheet = smoothstep(.52, .86, veilA) * (.25 + .75 * smoothstep(-.05, -.22, dot(n0.xz, WIND))) * smoothstep(4., 30., dist);
  c = mix(c, haze(normalize(vec3(rd.x, .10, rd.z))) * .92, sheet * .20 * (1. - rock));
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};
