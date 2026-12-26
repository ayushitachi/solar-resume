// How light, water and the sea bed behave on Taith. The Sun shines down through a moving surface, so everything here is lit by
// the pattern its waves throw, and red is the first colour that water takes. See docs/ART.md for the ideas behind it.
import { swell, TOP } from '../lagoon';
import type { Look } from '../look';
import { C } from '../models';
import { RUG_VERTEX } from '../rug';

const COLOURS = /* glsl */ `
#define TOP ${TOP.toFixed(1)}
#define SUNC (sunAt(vW.y) * play(vW))
#define SKIN vec3(.40, .26, .19)
#define DUST vec3(.52, .45, .335)
#define WIND vec2(.83, .56)
#define METAL mix(vec3(.30, .175, .085), vec3(.115, .215, .180), smoothstep(.48, .74, d2.r)) // copper, gone green in places
uniform sampler2D uSwell;
/** Sunlight at a height. The way down takes the red out of it first. */
vec3 sunAt(float y){ return vec3(4.1, 3.9, 3.25) * exp(-max(TOP - y, 0.) * vec3(.0165, .0050, .0044)); }
/** The light that waves gather, as a share of what still water would let through. */
float caught(vec2 q){ q *= .083; float t = uTime * .021; float a = texture2D(uSwell, q + vec2(t, t * .6)).b, b = texture2D(uSwell, mat2(.80, .60, -.60, .80) * q * 1.21 + vec2(-t * .7, t * .9) + .37).b; return min(a, b) * 4.; }
/** The moving light at a point, after its slanting way down from the surface. */
float play(vec3 w){ return .42 + .78 * caught(w.xz + uSunDir.xz / uSunDir.y * (TOP - w.y)); }
float threads(vec2 p){ return max(caught(p) - .7, 0.); }
`;
const AMBIENT = /* glsl */ `
/** Light from everywhere but the Sun: blue from above, and thrown back by the sand. The last part is a touch of lamplight. */
vec3 ambient(vec3 n){
  float side = .5 + .5 * dot(normalize(n + vec3(0., .001, 0.)), normalize(vec3(uSunDir.x, 0., uSunDir.z))); return mix(vec3(.36, .50, .48), vec3(.34, .80, .92), smoothstep(-.8, .9, n.y)) * (.72 + .5 * side) + vec3(.30, .19, .11);
}
`;
const HAZE = /* glsl */ `
  c = mix(vec3(.0035, .026, .058), vec3(.010, .098, .165), smoothstep(-.75, .10, d.y)); c = mix(c, vec3(.030, .245, .330), smoothstep(.05, .85, up)); c *= mix(.62, 1.25, smoothstep(-.6, .9, dot(d, uSunDir)));
  c += vec3(.10, .30, .32) * pow(s, 5.) * .55;
`;
const HEAVEN = /* glsl */ `
  float beams = shafts(d); c += vec3(.045, .150, .165) * beams * (.35 + .65 * smoothstep(-.1, .5, d.y));
  if (d.y > .015){ // The surface from below. Straight up it is a window on the sky, and further out a mirror of the deep.
    float far = (TOP - min(cameraPosition.y, TOP - 3.)) / d.y; vec2 q = cameraPosition.xz + d.xz * far; float t = uTime * .02;
    vec2 a = texture2D(uSwell, q * .0125 + t * .35).rg - .5, b = texture2D(uSwell, q.yx * .041 - t).rg - .5, e = texture2D(uSwell, q * .13 + vec2(t, -t) * 1.6).rg - .5; vec3 n = normalize(vec3(a * .95 + b.yx * .62 + e * .34, -1.).xzy);
    vec3 r = refract(d, n, 1.333), m = reflect(d, n), sky; float into = dot(r, r) > .1 ? 1. - pow(1. - clamp(r.y, 0., 1.), 4.) : 0.;
    vec3 air = normalize(vec3(uSunDir.x * 1.28, uSunDir.y, uSunDir.z * 1.28)); sky = vec3(.34, .72, .86) * (.75 + .5 * max(r.y, 0.)) + vec3(1., .93, .78) * (pow(max(dot(r, air), 0.), 60.) * 9. + pow(max(dot(r, air), 0.), 6.) * .7);
    vec3 under = mix(vec3(.006, .050, .088), vec3(.030, .215, .270), smoothstep(-.8, .0, m.y)); c = mix(c, mix(under, sky, into), exp(-far * uFog * .80)); }
  c += vec3(.55, .85, .80) * pow(max(s, 0.), 60.) * .35;
`;
/** Water between the eye and a thing: it takes the thing's colour, red first, and puts its own in place of it. */
const VEIL = /* glsl */ `
  float wet = max(dist, 0.) * uFog; vec3 way = normalize(vec3(rd.x, max(rd.y, -.35), rd.z)); return c * exp(-wet * vec3(1.55, .80, .72)) + (haze(way) + vec3(.045, .150, .165) * shafts(rd) * .7) * (1. - exp(-wet * .92));
`;
/** Columns of light, all running toward the Sun. */
const SHAFTS = /* glsl */ `
float shafts(vec3 d){
  vec3 x = normalize(cross(uSunDir, vec3(0., 0., 1.))), y = cross(uSunDir, x); float turn = atan(dot(d, y), dot(d, x)) / 6.2831853, on = dot(cameraPosition.xz, vec2(.0016, -.0013));
  float a = textureLod(uDetail, vec2(turn * 5., .31 + uTime * .0035 + on), 0.).r * .6 + textureLod(uDetail, vec2(turn * 13., .74 - uTime * .005 + on * 2.), 0.).r * .4; return smoothstep(.46, .86, a) * smoothstep(-.35, .75, dot(d, uSunDir));
}
`;
const FLOOR = /* glsl */ `
varying vec3 vW;
/** Living crust: patches that each grew from one spot. Gives the slope of the nearest, how close its edge is, and its number. */
vec4 colony(vec2 p){
  vec2 b = floor(p), f = fract(p), g = vec2(0.); float d1 = 9., d2 = 9., id = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++){ vec2 o = vec2(x, y); vec3 h = hash33(vec3(b + o, 5.)); vec2 r = o + h.xy * .9 - f; float d = dot(r, r) * (.7 + .8 * h.z); if (d < d1){ d2 = d1; d1 = d; g = r; id = h.z; } else if (d < d2) d2 = d; }
  return vec4(g, sqrt(d2) - sqrt(d1), id);
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; vec4 here = baked(p); vec3 slope = vec3(here.y, 1., here.z), n0 = normalize(slope), n = slope; float steep = 1. - n0.y, near = exp(-dist * .022);
  vec4 broad = texture2D(uDetail, p * .0052), mid = texture2D(uDetail, p * .037), fine = texture2D(uDetail, p * .41), soft = texture2D(uDetail, p * .013, 5.), grain = texture2D(uDetail, p * 1.7 + .3);
  float rock = clamp(smoothstep(.10, .20, steep + (mid.r - .5) * .10) + smoothstep(6.2, 8.6, vW.y + (mid.r - .5) * 5.), 0., 1.); rock *= 1. - .85 * smoothstep(.55, .72, broad.r * .4 + mid.r * .6) * smoothstep(.12, .03, steep); // sand settles in the hollows on top
  vec3 a = vec3(0.); float open = 1.;
  if (rock < .995){
    // Ripples that the swell leaves: even on both sides, with crests that split and join.
    float warp = (soft.r - .5) * 4.6 + (texture2D(uDetail, p * .055 + .4, 5.).r - .5) * .6, x = (dot(p, WIND) + warp) / .62, edge = fwidth(x), wave = abs(fract(x) - .5) * 2.; float r = smoothstep(.6, .15, edge) * smoothstep(.20, .55, mid.g * .4 + broad.r * .6), crest = smoothstep(.45, 1., wave); n.xz += WIND * sign(fract(x) - .5) * r * (.10 + .30 * crest); n.xz += (fine.ba - .5) * .30 + (grain.ba - .5) * .55 * near;
    a = mix(vec3(.265, .215, .150), vec3(.400, .338, .245), broad.r * .5 + mid.r * .5) * (.80 + .40 * mix(.5, grain.g, near)); a *= 1. - .30 * r * (1. - crest) * (.4 + .6 * mid.r); a = mix(a, a * vec3(.62, .68, .52), smoothstep(.50, .80, texture2D(uDetail, p * .013 + .6).r) * .6); // a thin green film where the water is still
    if (dist < 55.){ // broken shell and small stones
      vec2 u = p * 2.3; vec3 h = hash33(vec3(floor(u), 3.)); vec2 o = fract(u) - .25 - .5 * h.xy; o = mat2(cos(h.z * 6.), sin(h.z * 6.), -sin(h.z * 6.), cos(h.z * 6.)) * o; float size = .05 + .13 * fract(h.x * 7.), e = length(o * vec2(1., 1.6)) / size, on = step(.70 - .3 * rock, h.z) * smoothstep(55., 25., dist); a = mix(a, mix(vec3(.30, .24, .19), vec3(.86, .78, .68), fract(h.y * 5.)), smoothstep(1., .75, e) * on); n.xz -= o / size * smoothstep(1.1, .7, e) * on * .9; a *= 1. - .35 * on * smoothstep(1.7, 1., e) * smoothstep(.8, 1.05, e); }
    float e = .075; if (dist < 45.){ float m = printed(p); vec2 g = vec2(printed(p + vec2(e, 0.)) - m, printed(p + vec2(0., e)) - m) / e; n.xz -= g * exp(-dist * .03); }
  }
  if (rock > .005){
    vec3 k = abs(n0); vec2 u = k.y > .62 ? p : k.x > k.z ? vec2(p.y, vW.y) : vec2(p.x, vW.y); vec4 t1 = texture2D(uDetail, u * .17), t2 = texture2D(uDetail, u * .9); vec3 s = mix(vec3(.150, .128, .100), vec3(.31, .270, .210), t1.r * .6 + t2.g * .4), m = slope; m.xz += (t1.ba - .5) * 1.1 + (t2.ba - .5) * 1.3 * near; float shut = smoothstep(.25, .55, t1.r);
    if (dist < 130.){
      float far = smoothstep(130., 70., dist); vec4 c1 = colony(u * .85 + (t1.ba - .5) * 1.1 + (t2.ba - .5) * .35); float i = c1.w, live = step(.5, fract(i * 13.7)) * far, rim = smoothstep(.02, .16, c1.z);
      vec3 tone = i < .2 ? vec3(.36, .150, .175) : i < .4 ? vec3(.33, .255, .105) : i < .6 ? vec3(.215, .225, .100) : i < .8 ? vec3(.255, .165, .285) : vec3(.44, .285, .165); tone = mix(tone, vec3(.21, .185, .125), .5); float fold = sin((t1.r * 5. + length(c1.xy) * 4. + t2.r * 1.4) * 11.) * .5 + .5; tone *= .55 + .75 * mix(.5, fold, near) * mix(1., .5 + t2.g, near); tone = mix(vec3(.62, .54, .46) * (tone * 1.4 + .25), tone, smoothstep(.02, .10, c1.z + .03)); // the edge of each is new, and pale
      s = mix(s, tone, live * rim); m.xz -= c1.xy * live * .75 * rim; shut *= mix(1., mix(.35, 1., rim), live); }
    s = mix(s, vec3(.105, .125, .045) * (.6 + .9 * t2.g), smoothstep(.55, .80, t1.g * .5 + mid.r * .5) * smoothstep(.55, .9, n0.y) * .8); // turf
    a = mix(a, s, rock); n = mix(n, m, rock); open = mix(open, mix(.62, 1., shut), rock); }
  n = normalize(n); float lit = max(dot(n, uSunDir), 0.), sun = here.w * shaded(vW, n0, dist), low = clamp(.62 + .45 * n0.y, 0., 1.) * mix(.78, 1., here.w) * open; vec3 c = a * (SUNC * lit * sun * mix(1., open, .5) + ambient(n) * low);
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export const look: Look = {
  // High, but to one side, so that reefs have a lit face and a shaded one.
  sun: [-0.5, 0.74, -0.45],
  mist: 0.0082,
  colours: COLOURS + SHAFTS,
  ambient: AMBIENT,
  haze: HAZE,
  heaven: HEAVEN,
  veil: VEIL,
  floor: { vertexShader: RUG_VERTEX, fragmentShader: FLOOR, rings: 5 },
  pictures: () => ({ uSwell: swell() }),
  models: [
    'deepdiver',
    'drifter',
    'harness',
    'turtle',
    'staghorn',
    'table',
    'brain',
    'pipes',
    'lettuce',
    'anemone',
    'boulder',
  ].map((m) => `taith-${m}`),
  visitor: {
    model: 'taith-visitor',
    cloth: { tint: C('#39444e'), trim: C('#ff6a4a') },
    defines: { WEAVE: '12.', ROUGH: '.35', DUSTY: '.25' },
  },
  film: { corner: 0.34, grain: 0.5, punch: 0.9 },
  exposure: 1.02,
  bloom: 0.3,
};
