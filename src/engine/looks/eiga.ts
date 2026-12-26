// How light behaves on Eiga: a moon with no air, a hard Sun low on one side, and a black sky with the Earth in it. The
// only colours come from the screens. See docs/ART.md for the ideas behind it.
import type { Look } from '../look';
import { C } from '../models';
import { RUG_VERTEX } from '../rug';
import { Act } from '../figure';

const COLOURS = /* glsl */ `
#define SUNC vec3(6.2, 6.0, 5.7)
#define SKIN vec3(.20, .17, .15)
#define DUST vec3(.215, .210, .205)
#define WIND vec2(0.)
#define EARTH normalize(vec3(.06, .31, -.92))
vec3 glints(vec3 d, float many, float cells){ vec3 i = floor(d * cells), h = hash33(i); if (h.x > many) return vec3(0.); float a = length(cross(d, normalize(i + .25 + .5 * hash33(i + 7.)))); return exp(-a * a * 2.6e6) * (.18 + 3.4 * pow(max(h.y, 0.), 9.)) * mix(vec3(1., .82, .64), vec3(.70, .84, 1.), h.z); }
`;
const AMBIENT = /* glsl */ `
/** Light from everywhere but the Sun and the screens: blue from the Earth, and grey from the bright ground. */
vec3 shade(vec3 n){
  return vec3(.055, .064, .086) + vec3(.095, .140, .225) * square(.5 + .5 * dot(n, EARTH)) + vec3(.20, .195, .185) * smoothstep(.8, -.7, n.y);
}
// The screens light whatever stands before them, and shine back from anything polished. Both depend on where a point is,
// so these two take vW, the point that is being drawn.
#define ambient(n) (shade(n) + thrown(vW, n))
#define heavenIn(d, steps) screened(vW, d, heavenIn(d, steps))
`;
// No air, so hardly any of this is seen. It is what shaded things reflect, and what far things fade into.
const HAZE = /* glsl */ `
  c = mix(vec3(.030, .034, .046), vec3(.0016, .0019, .0032), smoothstep(0., .22, up)); c += vec3(1., .97, .92) * pow(max(s, 0.), 40.) * .010;
`;
const HEAVEN = /* glsl */ `
  c = c * .35 + (glints(d, .13, 120.) + glints(d.zxy, .10, 61.) * 1.5) * smoothstep(-.02, .10, d.y);
  { // The Milky Way, a band of faint dust.
    vec3 pole = normalize(vec3(.62, .38, .68)); float b = dot(d, pole); if (abs(b) < .5){ float dusty = fbm(d * 5. + 3.), k = exp(-b * b * 26.); c += mix(vec3(.034, .038, .056), vec3(.066, .055, .048), dusty) * k * smoothstep(.22, .75, dusty) * (1. - .75 * exp(-b * b * 700.) * smoothstep(.3, .6, fbm(d * 9.))); } }
  { // The Earth: seas, land, weather, and cities on the side where it is night.
    const float SIZE = .285; vec3 r = normalize(cross(EARTH, vec3(.38, .92, 0.))), t = cross(r, EARTH); vec2 q = vec2(dot(d, r), dot(d, t)) / SIZE; float body = dot(q, q), front = step(0., dot(d, EARTH)); vec3 day = normalize(uSunDir + vec3(.10, .16, 1.05));
    if (front > .5 && body < 1.7){
      float z = sqrt(max(1. - body, 0.)); vec3 n = r * q.x + t * q.y - EARTH * z, m = vec3(q, z); float turn = 1.9 + uTime * .0022, k = cos(turn), l = sin(turn); m.xz = mat2(k, l, -l, k) * m.xz;
      float rim = smoothstep(1., .985, body); vec3 edge = normalize(r * q.x + t * q.y); float lit = smoothstep(-.16, .30, dot(edge, day));
      c = mix(c, vec3(0.), rim); c += vec3(.20, .48, 1.) * lit * smoothstep(.975, 1., body) * exp(-(sqrt(body) - 1.) * 34.) * .75;
      if (rim > 0.){
        vec3 w = m * 1.75 + 5.3; float land = fbm(w + (fbm(w * 1.8) - .5) * .7), dry = fbm(m * 3.1 + 19.), ice = smoothstep(.80, .90, abs(m.y) + (land - .5) * .35), solid = smoothstep(.505, .525, land); float sun = dot(n, day), dayside = smoothstep(-.10, .22, sun);
        vec3 sea = mix(vec3(.006, .030, .085), vec3(.012, .085, .135), smoothstep(.42, .52, land)), soil = mix(vec3(.055, .085, .030), vec3(.27, .19, .10), smoothstep(.40, .62, dry)) * (.65 + .7 * vnoise(m * 26.)); vec3 g = mix(mix(sea, soil, solid), vec3(.66, .70, .75), ice);
        vec3 s2 = m * vec3(2.6, 4.4, 2.6); s2 += (vec3(fbm(s2 + uTime * .002), fbm(s2 + 7.), fbm(s2 + 13.)) - .5) * 1.7; float cloud = smoothstep(.47, .72, fbm(s2 * 1.25)) , thick = vnoise(m * 40. + 3.); g = mix(g, vec3(.80, .83, .87) * (.78 + .3 * thick), cloud * .93);
        float mu = max(dot(n, -d), 0.); vec3 e = g * vec3(3.1, 3.0, 2.85) * max(sun, 0.) * dayside + vec3(.9, .85, .7) * pow(max(dot(reflect(d, n), day), 0.), 38.) * (1. - solid) * (1. - cloud) * dayside * .8;
        e = mix(e, vec3(.17, .40, .92) * smoothstep(-.12, .5, sun) * 1.15, .10 + .78 * pow(1. - mu, 2.6)); e += vec3(.9, .34, .12) * exp(-square((sun - .02) * 11.)) * .05;
        e += vec3(1., .62, .26) * solid * (1. - cloud * .8) * smoothstep(.02, -.14, sun) * smoothstep(.60, .84, vnoise(m * 130.)) * smoothstep(.45, .62, vnoise(m * 9. + 4.)) * .16; c += e * rim; } } }
  { // The world's own ring is a strip of film. From down here it arches over from one side to the other, with the Sun behind it.
    vec3 q = normalize(vec3(.30, .80, .52)); float e = (dot(d, q) - .10) / .062; if (abs(e) < 1.02 && d.y > 0.){
      vec3 t = normalize(cross(q, vec3(0., 0., 1.))), b = cross(q, t); float along = atan(dot(d, b), dot(d, t)) * 17. - uTime * .045, f = fract(along), id = floor(along), aa = .018;
      float frame = smoothstep(.05, .05 + aa * 2., f) * smoothstep(.95, .95 - aa * 2., f) * smoothstep(.70, .70 - aa, abs(e)), h = fract(f * 4.), hole = smoothstep(.79, .79 + aa, abs(e)) * smoothstep(.93, .93 - aa, abs(e)) * smoothstep(.28, .34, h) * smoothstep(.72, .66, h);
      vec3 shot = reel(int(mod(id, 4.)), vec2((f - .5) * 2.1, e * -.68), 4.); vec3 strip = vec3(.010, .009, .010) + shot * frame * .34 + vec3(.30, .28, .25) * pow(max(s, 0.), 3.) * .10; c = mix(c, strip, (1. - hole) * smoothstep(1.02, .99, abs(e)) * .96 * smoothstep(.02, .20, up)); } }
  c += vec3(1., .98, .94) * (smoothstep(.99986, .99992, s) * 26. + pow(max(s, 0.), 5000.) * 3. + pow(max(s, 0.), 700.) * .12);
`;
const FLOOR = /* glsl */ `
varying vec3 vW;
/** Craters too small for the shape of the ground: how they tip it, and how bright their dust is. One to a square at most. */
vec3 pocks(vec2 p, float cell, float seed, float many){
  vec2 b = floor(p / cell); vec3 h = hash33(vec3(b, seed)); if (h.z > many) return vec3(0.); float size = .10 + .21 * square(fract(h.z * 57.3)), old = fract(h.z * 91.7); vec2 q = p / cell - b - .34 - h.xy * .32; float r = length(q) / size; if (r > 1.9) return vec3(0.);
  float s = r < 1. ? mix(2.3 * pow(r, 1.6), 1.1 * r, old) * smoothstep(1.06, .86, r) : -1.0 * exp(-(r - 1.) * 4.5) * smoothstep(.96, 1.1, r); s *= mix(.62, .28, old); return vec3(q / max(length(q), 1e-4) * -s, (1. - old) * exp(-square((r - 1.) * 2.4)));
}
/** Small stones lying about. xy: how they tip the ground. z: how much of one is here, and below zero, its shade. */
vec3 stones(vec2 p, float cell, float seed, vec2 sun){
  vec2 b = floor(p / cell); vec3 h = hash33(vec3(b, seed)); if (h.z > .34) return vec3(0.); float size = .07 + .17 * square(h.z / .34); vec2 q = p / cell - b - .32 - h.xy * .36; q.x *= 1. + .5 * (h.x - .5); float r = length(q) / size;
  vec2 u = q / size + sun * 1.25; float dark = smoothstep(1.1, .55, length(u * vec2(1., 1.)) ) * step(1., r); return r < 1. ? vec3(q / size * 1.9, 1.) : vec3(0., 0., -dark);
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz, east = normalize(uSunDir.xz);
  vec4 here = baked(p); vec3 slope = vec3(here.y, 1., here.z), n0 = normalize(slope); float near = exp(-dist * .016), steep = 1. - n0.y;
  vec4 broad = texture2D(uDetail, p * .0037), mid = texture2D(uDetail, p * .027), fine = texture2D(uDetail, p * .31), grain = texture2D(uDetail, p * 1.6 + .3);
  vec3 n = slope, k; float fresh = 0., px = dist * .0011 / max(.12, -rd.y);
  k = pocks(p + 3.7, 13., 5., .75) * smoothstep(3., 1., px); n.xz += k.xy; fresh += k.z;
  k = pocks(p, 5.3, 1., .8) * smoothstep(1.3, .4, px); n.xz += k.xy; fresh += k.z;
  k = pocks(p + 1.3, 2.1, 2., .8) * smoothstep(.5, .15, px); n.xz += k.xy * .85; fresh += k.z * .7;
  k = pocks(p + .7, .74, 3., .7) * smoothstep(.18, .05, px); n.xz += k.xy * .7;
  vec3 rock = stones(p, 1.15, 4., east) * smoothstep(.30, .08, px); if (rock.z == 0.) rock = stones(p + .4, .43, 6., east) * smoothstep(.11, .03, px);
  n.xz += (mid.ba - .5) * .22 + (fine.ba - .5) * .36 + (grain.ba - .5) * .55 * near; n.xz += rock.xy;
  float e = .075, made = 0.; if (dist < 70.){ float a = printed(p); vec2 g = vec2(printed(p + vec2(e, 0.)) - a, printed(p + vec2(0., e)) - a) / e; made = clamp(abs(a) * 5. + length(g) * .8, 0., 1.) * exp(-dist * .02); n.xz -= g * 1.15; }
  n = normalize(n);
  // Old lava in the low places is darker, and dust thrown out by young craters is paler.
  float mare = smoothstep(.40, .66, broad.r + (mid.r - .5) * .25) * smoothstep(620., 380., length(p)); vec3 a = mix(vec3(.225, .220, .214), vec3(.112, .112, .117), mare); a *= .72 + .34 * mid.r + .22 * fine.r; a *= .82 + .36 * mix(.5, grain.g, near); a *= 1. + .42 * min(fresh, 1.); a = mix(a, a * 1.35, smoothstep(.12, .35, steep)); a *= 1. - .22 * made; if (rock.z > 0.) a = mix(vec3(.13), vec3(.30), fine.r);
  // Moon dust sends light back where it came from, so it does not darken toward the edge as paint would.
  float mu0 = max(dot(n, uSunDir), 0.), mu = max(dot(n, -rd), .04), lit = mix(mu0, 1.15 * mu0 / (mu0 + mu + .12), .52), back2 = max(dot(rd, -uSunDir), 0.); lit *= 1. + .55 * pow(back2, 9.) + .8 * pow(back2, 260.);
  float sun = here.w * shaded(vW, n0, dist) * (1. - .85 * max(-rock.z, 0.));
  vec3 c = a * (SUNC * lit * sun + ambient(n) * 1.2);
  if (dist < 60.){ vec2 cell = p * 17.; vec3 h = hash33(vec3(floor(cell), 1.)); c += step(.988, h.x) * smoothstep(.40, .10, length(fract(cell) - .5)) * pow(max(dot(reflect(rd, normalize(n + (h - .5) * 1.2)), uSunDir), 0.), 20.) * exp(-dist * .06) * sun * 16.; } // beads of glass
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export const look: Look = {
  // Low, to the left and a little ahead: craters show their depth, and the screens stand in their own shade.
  sun: [-0.88, 0.3, -0.3],
  mist: 0.00022,
  colours: COLOURS,
  ambient: AMBIENT,
  haze: HAZE,
  heaven: HEAVEN,
  floor: { vertexShader: RUG_VERTEX, fragmentShader: FLOOR },
  models: ['eiga-filmgoer', 'eiga-crew', 'eiga-dragon', 'eiga-boulder'],
  visitor: {
    model: 'eiga-visitor',
    cloth: { tint: C('#d6d4ce'), trim: C('#d2662a') },
    defines: { WEAVE: '9.', ROUGH: '.55', DUSTY: '.8' },
    act: Act.Astride,
  },
  film: { corner: 0.32, grain: 0.7, punch: 1 },
  exposure: 1,
  bloom: 0.26,
};
