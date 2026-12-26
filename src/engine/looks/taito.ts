// How light, air and the forest floor behave on Taito. The Sun comes through gaps in the canopy, so most of the ground is
// in green shade and the rest is bright. Four seasons share one light, and lantern yellow marks where to walk.
import type { Look } from '../look';
import { C } from '../models';
import { RUG_VERTEX } from '../rug';

const COLOURS = /* glsl */ `
#define SUNC sunlight()
// Faces are bare and nothing else is, so lower down the same mark means leather and birch bark, and higher up it means horn.
#define SKIN (vP.y > .86 && vP.y < 1.1 ? vec3(.40, .235, .160) : vec3(.205, .135, .085))
#define DUST settling()
#define WIND vec2(.83, .56)
#define BEAM vec3(1., .60, .20)
`;
const AMBIENT = /* glsl */ `
/** What settles on people and stones: soil, crumbled leaves or snow. */
vec3 settling(){ return yearly(vec3(.120, .105, .050), vec3(.210, .110, .045), vec3(.66, .72, .84), vec3(.150, .135, .070)); }
/** Light from everywhere but the Sun. It falls through leaves from above and comes back dim from the ground. */
vec3 ambient(vec3 n){
  float side = .5 + .5 * dot(normalize(n + vec3(0., .001, 0.)), normalize(vec3(uSunDir.x, 0., uSunDir.z)));
  vec3 above = yearly(vec3(.850, 1.03, .800), vec3(1.05, .900, .860), vec3(.330, .420, .610), vec3(.440, .545, .490)), below = yearly(vec3(.280, .330, .155), vec3(.540, .290, .135), vec3(.230, .275, .370), vec3(.130, .160, .075));
  return mix(mix(below, above, smoothstep(-.8, .8, n.y)), yearly(vec3(.95, .92, .52), vec3(1.15, .80, .48), vec3(.46, .45, .54), vec3(.62, .60, .42)), side * side * .42);
}
/** How much of the Sun reaches a point that is up metres above the ground. */
float sunOn(vec3 w, vec3 n, float dist, float up){
  float s = shaded(w, n, dist);
#if SHADOWS > 0
  float far = smoothstep(150., 200., dist); if (far > 0.) s *= mix(1., mix(1. - ink(w.xz + uSunDir.xz * 2.).x, 1., smoothstep(4., 26., up)), far); // past the last picture of the shadows
#else
  s = mix(1. - .92 * ink(w.xz + uSunDir.xz * smoothstep(0., 1.5, up) * 2.).x, 1., smoothstep(4., 26., up));
#endif
  return s;
}
/** The glow of fires, windows and lanterns nearby. */
vec3 lamps(vec3 w, float up){ return vec3(1., .47, .15) * ink(w.xz).w * exp(-abs(up) * .22) * 3.4; }
/** For things that have no pictures of the shadows to look at. */
float understory(vec3 w){
#if SHADOWS > 0
  return 1.;
#else
  return 1. - .92 * ink(w.xz).x;
#endif
}
`;
const HAZE = /* glsl */ `
  c = mix(yearly(vec3(.250, .345, .225), vec3(.500, .325, .210), vec3(.430, .480, .600), vec3(.420, .510, .390)), yearly(vec3(.120, .265, .245), vec3(.310, .250, .275), vec3(.215, .300, .480), vec3(.255, .430, .480)), smoothstep(0., .30, up));
  c = mix(c, yearly(vec3(.060, .190, .280), vec3(.130, .165, .290), vec3(.055, .110, .270), vec3(.095, .270, .480)), smoothstep(.18, .85, up)); c *= mix(vec3(.50, .64, .74), vec3(1.), smoothstep(-.9, .7, dot(d, uSunDir)));
  c += SUNC * (pow(max(s, 0.), 4.) * .055 + pow(max(s, 0.), 26.) * .13);
`;
const HEAVEN = /* glsl */ `
  c += stars(d) * smoothstep(.10, .5, up) * uSeason.z; c = disc(c, d, normalize(vec3(.62, .44, .55)), .16, vec3(.9, .95, 1.), .34, vec3(-.8, .4, .1));
  vec2 q = d.xz / (up + .16) * .8 + uTime * .004; float b = vnoise(vec3(q, 3.)) * .55 + vnoise(vec3(q * 2.7, 6.)) * .30 + vnoise(vec3(q * 7., 9.)) * .15; c = mix(c, haze(vec3(0., .02, -1.)) * 1.25 + SUNC * .07, smoothstep(.48, .78, b) * smoothstep(.05, .30, up) * .6);
  c += SUNC * (smoothstep(.9988, .9994, s) * 4. + pow(max(s, 0.), 400.) * .5);
`;
const FLOOR = /* glsl */ `
varying vec3 vW; uniform sampler2D uLitter;
float soft(vec4 s){ return dot(s, vec4(.28, .40, 1.25, .30)); } // how far a boot sinks in
void lake(vec2 p, vec3 rd, float h0, float dist){
  vec4 a = texture2D(uDetail, p * .045 + uTime * vec2(.006, .004)), b = texture2D(uDetail, p * .16 - uTime * vec2(.009, .013)); vec3 n = normalize(vec3(((a.ba - .5) * .5 + (b.ba - .5) * .35) * exp(-dist * .008), 1.).xzy), r = reflect(rd, n); r.y = abs(r.y) + .01; r = normalize(r);
  float around = atan(r.x, -r.z), wood = texture2D(uDetail, vec2(around * 2.4, .3)).r * .7 + texture2D(uDetail, vec2(around * 9., r.y * .6)).g * .3, top = .16 + .34 * texture2D(uDetail, vec2(around * .9, .7)).r; float trees = smoothstep(top, top - .10, r.y) * smoothstep(.20, .50, wood + .16), f = .03 + .97 * pow(1. - clamp(dot(n, -rd), 0., 1.), 5.);
  vec3 bed = mix(vec3(.060, .050, .026), vec3(.006, .014, .013), smoothstep(-.8, -3., h0)) * (.4 + 1.2 * a.r), up = mix(haze(r), haze(normalize(vec3(r.x, .08, r.z))) * vec3(.26, .30, .24), trees * .85), c = mix(bed * ambient(n) * 1.6, up, f * .92 + .03);
  vec4 l = texture2D(uLitter, p * .30 + uTime * .002), k = seasonsAt(p); float raft = smoothstep(.60, .74, texture2D(uDetail, p * .017 + .2).r + smoothstep(-2.6, -.8, h0) * .22) * step(.70, l.g) * dot(k, vec4(.35, 1., .2, .3)), s = sunOn(vW, vec3(0., 1., 0.), dist, 0.);
  c = mix(c, mix(vec3(.42, .10, .03), vec3(.62, .36, .07), l.r) * l.g * (SUNC * s * .6 + ambient(vec3(0., 1., 0.))), raft); // leaves that have blown in
  c += SUNC * pow(max(dot(r, uSunDir), 0.), 320.) * 5. * s * (1. - raft); c += haze(normalize(vec3(rd.x, .1, rd.z))) * .30 * smoothstep(-1.15, -.82, h0) * smoothstep(.45, .7, b.r + .1); gl_FragColor = clean(veil(c, rd, dist, vW.y));
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; vec4 here = baked(p); if (here.x < SEA){ lake(p, rd, here.x, dist); return; }
  vec3 n = vec3(here.y, 1., here.z), n0 = normalize(n); vec4 k = ink(p), s = seasonsAt(p); float near = exp(-dist * .02);
  vec4 broad = texture2D(uDetail, p * .0063), mid = texture2D(uDetail, p * .043), fine = texture2D(uDetail, p * .47), grain = texture2D(uDetail, p * 2.1 + .3), l = texture2D(uLitter, p * .37), l2 = texture2D(uLitter, mat2(.8, .6, -.6, .8) * p * .23 + .4); float t = broad.r * .4 + mid.r * .6;
  // Fallen leaves, the newest on top.
  vec4 leaf = l.g > l2.g * .92 ? l : l2; float lie = .22 + .95 * leaf.g; vec3 old = mix(vec3(.085, .050, .030), vec3(.255, .160, .085), leaf.r) * lie, fall = mix(mix(vec3(.300, .050, .022), vec3(.560, .190, .036), smoothstep(.10, .45, leaf.r)), vec3(.640, .380, .062), smoothstep(.55, .85, leaf.r)) * lie; fall = mix(fall, old, smoothstep(.45, .75, mid.r) * .6);
  // Moss grows in cushions, with leaves caught between them.
  float cushion = smoothstep(.34, .62, fine.r * .55 + mid.r * .45), tuft = .55 + .8 * grain.g; vec3 moss = mix(vec3(.034, .056, .014), vec3(.130, .172, .036), cushion * .6 + t * .4) * tuft, fresh = mix(vec3(.052, .088, .020), vec3(.190, .270, .058), cushion * .5 + t * .5) * tuft;
  float bare = smoothstep(.52, .40, t + (cushion - .5) * .22 - (leaf.g - .5) * .30); vec3 summer = mix(moss, old, bare), autumn = mix(moss * vec3(1.25, .95, .8), fall, smoothstep(.20, .42, 1. - t + (leaf.g - .5) * .5)), spring = mix(fresh, old * 1.35, smoothstep(.50, .36, t + (cushion - .5) * .3 - (leaf.g - .5) * .3));
  // Snow, deepest in the open, with the odd leaf on top of it.
  float deep = smoothstep(.22, .40, t + .12 - (leaf.g - .6) * .22); vec3 snow = mix(old * .8, mix(vec3(.36, .42, .53), vec3(.50, .555, .635), t) * mix(.70, 1., uSeason.z), deep);
  if (s.w > .3 && dist < 60.){ vec2 u = p * 2.6, id = floor(u); vec3 h = hash33(vec3(id, 2.)); vec2 v = fract(u) - .5 - (h.xy - .5) * .5; float a = atan(v.y, v.x) + h.z * 6., d = length(v) / ((.12 + .07 * h.x) * (1. + .18 * cos(a * 6.))); spring = mix(spring, mix(vec3(.74, .58, .10), vec3(.80, .80, .76), smoothstep(.22, .30, d)), step(d, 1.) * step(.56, broad.r + mid.r * .25 - h.z * .34) * near); } // wood anemones
  float edge = (leaf.g - .5) * .5; vec4 w = max(s + vec4(edge, edge, -edge, edge) * step(.02, s) * step(s, vec4(.98)), 0.); w /= dot(w, vec4(1.)); vec3 a = blend(w, summer, autumn, snow, spring); float white = w.z * deep;
  n.xz += (leaf.ba - .5) * (1.5 * dot(w, vec4(bare, 1., 1. - deep, .5))) * near; n.xz += (fine.ba - .5) * mix(.9, .22, white) + (grain.ba - .5) * mix(.9, .18, white) * near + (mid.ba - .5) * .5 * white;
  // Where feet have gone: packed earth, small stones, and leaves along its edges.
  float trail = smoothstep(.16, .52, k.y + (mid.r - .5) * .30 - (leaf.g - .5) * .16); vec3 earth = mix(vec3(.070, .048, .032), vec3(.185, .132, .088), fine.r * .6 + grain.g * .4); vec4 grit = texture2D(uDetail, p * 2.3 + .6); earth = mix(earth, vec3(.165, .150, .130), smoothstep(.70, .76, grit.r) * near * .8); earth = mix(earth, snow * vec3(.70, .72, .76), w.z * .82); a = mix(a, earth, trail * .92);
  float e = .075, made = 0.;
  if (dist < 60.){ float q = printed(p) * soft(s), x = printed(p + vec2(e, 0.)) * soft(s) - q, z = printed(p + vec2(0., e)) * soft(s) - q; made = clamp(abs(q) * 5. + length(vec2(x, z)) / e * .8, 0., 1.) * near; n.xz -= vec2(x, z) / e; a *= 1. - .28 * made; }
  // The root that joins one giant to the next. What the forest knows runs along inside it.
  float d = (1. - k.y) * 3.2 + (mid.r - .5) * .5, root = 0., split1 = 0.;
  if (k.y > .3){ root = smoothstep(.50, .34, d + (grain.r - .5) * .12); float ridge = texture2D(uDetail, vec2(k.z * .035, d * .9)).r; split1 = smoothstep(.055, .01, abs(ridge - .5)); a = mix(a, mix(vec3(.050, .036, .027), vec3(.170, .122, .086), ridge) * (.7 + .6 * grain.g), root * (1. - white * .4)); n.xz += (texture2D(uDetail, vec2(k.z * .05, d * 1.3)).ba - .5) * root * 1.4; a *= 1. - .45 * smoothstep(.30, .0, abs(d - .55)) * near; }
  float shore = smoothstep(.9, -.6, here.x); a *= 1. - .55 * shore; n = normalize(n);
  float sun = sunOn(vW, n0, dist, 0.), under = 1. - .28 * k.x; vec3 c = a * (SUNC * max(dot(n, uSunDir), 0.) * sun * here.w + ambient(n) * under * (.62 + .38 * mix(lie, 1., white)) + lamps(vW, 0.));
  float graze = pow(1. - clamp(dot(n, -rd), 0., 1.), 4.); c += a * SUNC * .22 * pow(max(dot(rd, uSunDir), 0.), 4.) * sun; c += haze(normalize(vec3(rd.x, .12, rd.z))) * graze * (.05 + .5 * shore) * under;
  if (white > .3 && dist < 45.){ vec2 cell = p * 17.; vec3 h = hash33(vec3(floor(cell), 1.)); c += step(.982, h.x) * smoothstep(.42, .1, length(fract(cell) - .5)) * pow(max(dot(reflect(rd, normalize(n + (h - .5) * 1.1)), uSunDir), 0.), 18.) * exp(-dist * .07) * (sun + .08) * vec3(16., 18., 22.); }
  if (k.y > .02){ float run = fract((k.z - uTime * 9.) / 52.), pulse = pow(max(run, 0.), 9.); c += vec3(1., .43, .09) * (root * split1 * (.10 + 2.6 * pulse) + exp(-max(d, 0.) * 1.6) * pulse * .42 * (1. - root * .5)); }
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export const look: Look = {
  sun: [-0.62, 0.62, -0.5],
  mist: 0.0054,
  colours: COLOURS,
  ambient: AMBIENT,
  haze: HAZE,
  heaven: HEAVEN,
  floor: {
    // The same floor as everywhere, but water lies flat and only snow is soft enough for deep prints.
    vertexShader: RUG_VERTEX.replace(
      'h += printed(p);',
      'h += printed(p) * dot(seasonsAt(p), vec4(.28, .40, 1.25, .30)); h = max(h, SEA);',
    ),
    fragmentShader: FLOOR,
  },
  shade: 'understory(w)',
  models: ['taito-gatherer', 'taito-forester', 'taito-lampkeeper', 'taito-reindeer'],
  visitor: {
    model: 'taito-explorer',
    cloth: { tint: C('#75874c'), trim: C('#d9942b') },
    defines: { WEAVE: '9.', ROUGH: '.8', DUSTY: '.45' },
  },
  film: { corner: 0.36, grain: 0.5, punch: 0.9 },
  exposure: 1,
  bloom: 0.34,
};
