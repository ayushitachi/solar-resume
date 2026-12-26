// The look of Wimbo: how light, air, sand and bare stone behave there. See docs/ART.md for the ideas behind it.
import type { Look } from '../look';
import { C } from '../models';
import { RUG_VERTEX } from '../rug';
import { SONG_FLOOR } from '../song';

const COLOURS = /* glsl */ `
#define SUNC vec3(5.3, 3.75, 2.95)
#define SKIN vec3(.235, .125, .080)
#define DUST vec3(.39, .245, .215)
#define METAL vec3(.36, .19, .066)
#define WIND vec2(.80, -.60)
`;
const AMBIENT = /* glsl */ `
/** Light from everywhere but the Sun: mauve from the sky, rose from the sand below. */
vec3 ambient(vec3 n){
  float side = .5 + .5 * dot(normalize(n + vec3(0., .001, 0.)), normalize(vec3(uSunDir.x, 0., uSunDir.z)));
  return mix(mix(vec3(.40, .205, .195), vec3(.370, .345, .545), smoothstep(-.7, .8, n.y)), vec3(.86, .50, .44), side * side * .34);
}
/** What something shiny sees in a direction: the sky above, and sand and dark stone below. */
vec3 around(vec3 r, float rough){
  vec3 up = haze(normalize(vec3(r.x, max(r.y, 0.) + .02, r.z))), down = mix(DUST * vec3(2.3, 1.75, 1.6), vec3(.10, .055, .085), smoothstep(-.02, -.55, r.y)); return mix(down, up, smoothstep(-.05 - rough, .05 + rough, r.y));
}
`;
const HAZE = /* glsl */ `
  c = mix(vec3(.66, .405, .385), vec3(.335, .245, .325), smoothstep(0., .22, up)); c = mix(c, vec3(.068, .056, .135), smoothstep(.10, .70, up)); c *= mix(vec3(.60, .66, .92), vec3(1.), smoothstep(-.9, .5, dot(d, uSunDir)));
  c += vec3(1., .60, .44) * (pow(max(s, 0.), 5.) * .32 + pow(max(s, 0.), 36.) * .55); c *= mix(vec3(1.), uTintA * 1.2, .12);
`;
const HEAVEN = /* glsl */ `
  c += stars(d) * smoothstep(.30, .75, up) * .5;
  // The world's own rings: five fine lines from one side of the sky to the other, and small moons that keep to them.
  vec3 q = normalize(vec3(-.20, .885, .42)), x = normalize(cross(q, vec3(0., 0., 1.))), z = cross(x, q); float lift = (dot(d, q) - .010) / .0190, line = abs(lift - floor(lift + .5)), wide = .026, on = step(-2.45, lift) * step(lift, 2.45), along = atan(dot(d, x), dot(d, z)), low = smoothstep(.02, .20, d.y);
  c += vec3(1., .74, .62) * on * low * (smoothstep(wide + .055, wide, line) * .30 + .10 * exp(-line * line * 60.) + .012) * smoothstep(-1.1, .5, sin(along * 1.0 + .9)) * (.55 + .45 * vnoise(vec3(along * 9., floor(lift + .5) * 4., 2.)));
  for (int i = 0; i < 5; i++){ float k = float(i), a = 2.18 + k * .30 + .05 * sin(k * 5.) + uTime * .0012, l = (mod(k * 3., 5.) - 2.) * .0190 + .010; vec3 m = normalize(q * l + (x * sin(a) + z * cos(a)) * sqrt(1. - l * l)); c = disc(c, d, m, .0135 + .004 * sin(k * 3.), vec3(1.15, .88, .80), .85 * low, uSunDir + vec3(.1, .3, .3)); }
  float sunned = smoothstep(.99915, .99955, s); c += vec3(1., .76, .60) * sunned * 20. + vec3(1., .55, .38) * pow(max(s, 0.), 480.) * 2.6;
  // Fine dust high up, drawn out by the wind.
  vec2 w = d.xz / (up + .13); float thin = vnoise(vec3(dot(w, WIND) * .5 + uTime * .009, dot(w, vec2(-WIND.y, WIND.x)) * 1.9, 3.)) * .58 + vnoise(vec3(dot(w, WIND) * 1.5, dot(w, vec2(-WIND.y, WIND.x)) * 6., 8.)) * .30 + vnoise(vec3(w * 9., 5.)) * .12;
  c += (vec3(.175, .115, .135) + vec3(1., .52, .38) * pow(max(s, 0.), 6.) * .7) * smoothstep(.46, .84, thin) * smoothstep(.03, .22, d.y) * smoothstep(1.1, .4, up) * .66;
`;
/** song.ts gives the shape of the ground: ringing, chladni, stage, town, road, beat and record. */
const FLOOR = /* glsl */ `
varying vec3 vW;
${SONG_FLOOR}
// Ripples: a gentle face to the wind and a steep one behind it. Gives the slope along the wind, gone before it could shimmer.
float ripple(float x, float edge){ float f = fract(x), k = smoothstep(.55, .16, edge); return mix(.42 * smoothstep(0., .2, f), -.8 * smoothstep(1., .82, f), smoothstep(.58, .76, f)) * k; }
/** Thin lines of sand on bare stone, at one size. Gives their slope, and in z how much sand there is. */
vec3 figure(vec2 q, float size, float thin, float dist){
  float e = .012, m = chladni(q), fade = smoothstep(.75, .25, dist * .0016 * size); if (fade <= 0.) return vec3(0., 0., .30); float a = exp(-m * m * thin), b = chladni(q + vec2(e, 0.)), c = chladni(q + vec2(0., e)); return vec3((vec2(exp(-b * b * thin), exp(-c * c * thin)) - a) / e, a) * vec3(fade, fade, 1.);
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz;
  vec4 here = baked(p); vec3 slope = vec3(here.y, 1., here.z), n0 = normalize(slope); float steep = 1. - n0.y, lee = dot(n0.xz, WIND), near = exp(-dist * .012), on = stage(p), away = town(p), way = road(p), far = length(p);
  vec4 broad = texture2D(uDetail, p * .0041), mid = texture2D(uDetail, p * .031), fine = texture2D(uDetail, p * .43), grain = texture2D(uDetail, p * 1.9 + .3);
  float rock = smoothstep(400., 440., far) * smoothstep(.12, .26, steep), m = ringing(p), pulse = beat(p);
  // Sand lies along the lines that stay still. Between them the plate shows, crossed by the same pattern again and again, each time smaller.
  float level2 = min(smoothstep(0., 9., on), smoothstep(-6., 4., away)) * smoothstep(4., 9., way); vec2 bend = (broad.rg - .5) * .8 + (mid.rg - .5) * .08;
  float deep = exp(-m * m * 3.4), bare = level2 * smoothstep(.62, .30, deep + (mid.r - .5) * .30) * (1. - smoothstep(380., 430., far)), cover = 1., small = smoothstep(90., 45., dist); vec3 f1 = vec3(0.), f2 = vec3(0.);
  if (bare > .01){
    f1 = figure(p * .150 + bend, .150, 26., dist); if (small > 0.) f2 = figure(p * .60 + 3., .60, 16., dist) * vec3(small, small, 1.);
    cover = clamp(1. - bare * (1. - clamp(f1.z * 1.25 + f2.z * .30 * (1. - smoothstep(20., 60., dist)) + (fine.r - .5) * .22 + (grain.r - .5) * .36 * near, 0., 1.)), 0., 1.);
  }
  float along = dot(p, WIND), across = dot(p, vec2(-WIND.y, WIND.x)), warp = (mid.r - .5) * 1.5 + m * 7.5, x1 = (along + warp) / 3.1 + sin(across * .16 + mid.r * 3.) * .10, x2 = (along + warp * .9 + (texture2D(uDetail, p * .057).r - .5) * .62) / .40 + sin(across * 1.1 + mid.r * 9.) * .11;
  float slip = smoothstep(.10, .20, steep) * smoothstep(.0, .25, lee), calm = (1. - slip) * (1. - rock) * (1. - bare), r1 = ripple(x1, fwidth(x1)) * (.35 + .65 * broad.r), r2 = ripple(x2, fwidth(x2)) * smoothstep(.20, .58, mid.r * .6 + broad.r * .4) * smoothstep(-2., 12., on); vec3 n = slope;
  n.xz -= WIND * (r1 * .070 + r2 * .17) * calm; n.xz -= (f1.xy * .150 * .42 + f2.xy * .60 * .030) * bare;
  n.xz += ((fine.ba - .5) * .32 + (grain.ba - .5) * .52 * near) * cover + (fine.ba - .5) * .06 * (1. - cover);
  float e = .075, made = 0.;
  if (dist < 70.){ float a = printed(p); vec2 g = vec2(printed(p + vec2(e, 0.)) - a, printed(p + vec2(0., e)) - a) / e; made = clamp(abs(a) * 5. + length(g) * .8, 0., 1.) * exp(-dist * .02) * smoothstep(-1., 1., on); n.xz -= g * smoothstep(-1., 1., on); }
  // Each beat runs outward from the stages and lifts the grains as it passes.
  n.xz += (grain.rg - .5) * pulse * 1.3 * near * cover;
  n = normalize(n);
  vec3 sand = mix(vec3(.300, .182, .165), vec3(.455, .305, .270), broad.r * .5 + mid.r * .5); sand *= .84 + .32 * mix(.5, grain.g, near); sand = mix(sand, sand * vec3(1.10, 1.06, 1.03), slip * .7); sand *= mix(vec3(1.), uTintA * 1.12, .14); sand *= 1. - .18 * made; sand *= 1. - .10 * smoothstep(-.2, -.9, r2);
  sand = mix(sand, sand * vec3(.80, .74, .78), smoothstep(6., -8., away) * (.35 + .5 * mid.r)); // trodden, around the homes
  if (rock > .01){ float y = vW.y * .15 + (mid.r - .5) * .9, lay = texture2D(uDetail, vec2(y * .23, .5)).r; vec3 stone = mix(vec3(.105, .050, .072), vec3(.36, .20, .185), lay) * (.7 + .6 * mid.r); sand = mix(sand, stone, rock); }
  vec3 plate = mix(vec3(.040, .021, .036), vec3(.088, .046, .070), mid.g * .5 + broad.r * .5) * (.8 + .4 * fine.g) * mix(1., .55 + .9 * grain.g, near), base = mix(plate, sand, cover); float shine = 1. - cover;
  if (way < 9. && on > -1.){ // the road to the hotel: old tar, sand blown over its edges, and worn paint
    float drift = smoothstep(3.3, 5.1, way + (mid.r - .5) * 3.4 + (fine.r - .5) * 1.2), clear = (1. - drift) * smoothstep(0., 1.5, on); vec3 tar = vec3(.034, .028, .036) * (.7 + .7 * grain.g) + sand * .10 * mid.g; float paint = smoothstep(.17, .11, way) * step(.45, fract((p.x - p.y) * .088)) + smoothstep(.10, .05, abs(way - 3.1)) * .8; tar = mix(tar, vec3(.62, .50, .40), clamp(paint, 0., 1.) * smoothstep(.30, .52, fine.r + .1)); base = mix(base, tar, clear); shine *= 1. - clear; cover = mix(cover, .7, clear); }
  float lit = max(dot(n, uSunDir), 0.); lit = mix(lit, sqrt(lit) * .72, .22 * cover * (1. - rock));
  float sun = here.w * shaded(vW, n0, dist), low = clamp(.72 + .5 * (n0.y - .9) * 4., .62, 1.);
  vec3 c = base * (SUNC * lit * sun + ambient(n) * low), r = reflect(rd, n); float graze = pow(clamp(1. + dot(n, rd), 0., 1.), 4.);
  c += shine * (around(vec3(r.x, abs(r.y), r.z), .1) * (.05 + .40 * graze) + SUNC * pow(max(dot(r, uSunDir), 0.), 30.) * .10 * sun);
  float to2 = max(dot(rd, uSunDir), 0.); c += sand * SUNC * .15 * pow(to2, 4.) * (.35 + .65 * sun) * cover * (1. - rock); // light through the skin of the ridges
  // A few grains flash as the visitor moves, and many more where a beat passes.
  if (dist < 70.){ vec2 cell = p * 19.; vec3 h = hash33(vec3(floor(cell), 1.)); float dot2 = smoothstep(.42, .10, length(fract(cell) - .5)); c += step(.985 - .10 * pulse, h.x) * dot2 * (pow(max(dot(reflect(rd, normalize(n + (h - .5) * 1.1)), uSunDir), 0.), 22.) + pulse * .06) * exp(-dist * .05) * sun * vec3(26., 18., 12.) * cover * step(0., on); }
  if (on < .6) c = record(c, p, on, n, rd, sun, dist, mid, fine);
  // Sand blowing low over the ground.
  vec2 blow = vec2(along * .035 - uTime * .50, across * .16 + sin(along * .05 + uTime * .3) * .25); float veilA = texture2D(uDetail, blow * .5).r * .6 + texture2D(uDetail, blow * vec2(1.3, 2.1) + .4).r * .4, sheet = smoothstep(.52, .86, veilA) * smoothstep(4., 30., dist);
  c = mix(c, haze(normalize(vec3(rd.x, .10, rd.z))) * .92, sheet * .17 * (1. - rock));
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export const look: Look = {
  // The Sun stands low in the west, so it runs along the front of every instrument and picks out the grain.
  sun: [-0.9, 0.33, 0.06],
  mist: 0.0019,
  colours: COLOURS,
  ambient: AMBIENT,
  haze: HAZE,
  heaven: HEAVEN,
  floor: { vertexShader: RUG_VERTEX, fragmentShader: FLOOR },
  models: ['wimbo-griot', 'wimbo-drummer'],
  visitor: {
    model: 'wimbo-explorer',
    cloth: { tint: C('#b3a29c'), trim: C('#b8792a') },
    defines: { WEAVE: '9.', ROUGH: '.7', DUSTY: '.6' },
  },
  film: { corner: 0.3, grain: 0.55, punch: 1 },
};
