// How light, air, grass and water behave on Shigoto: a mild morning after rain, with big white clouds over a green valley.
// The Sun stands low in the west, so hills, trees and islands are lit from the side and their shadows run toward the sea.
import type { Look } from '../look';
import { C } from '../models';
import { RUG_VERTEX } from '../rug';

/** Metres covered by the picture of paths and woods. */
export const MAP_SPAN = 720;

const COLOURS = /* glsl */ `
#define SUNC vec3(5.6, 4.75, 3.45)
#define SKIN vec3(.40, .235, .155)
#define DUST vec3(.150, .140, .070)
#define WIND vec2(.83, .56)
`;
const AMBIENT = /* glsl */ `
/** Light from everywhere but the Sun: blue from above, and green thrown back by the grass. */
vec3 ambient(vec3 n){
  float side = .5 + .5 * dot(normalize(n + vec3(0., .001, 0.)), normalize(vec3(uSunDir.x, 0., uSunDir.z)));
  return mix(vec3(.40, .47, .30), vec3(.66, .86, 1.14), smoothstep(-.7, .8, n.y)) * (.80 + .34 * side);
}
float sunlit(vec3 w, vec3 n, float dist);
// What the trees in timber.ts ask of a world.
float sunOn(vec3 w, vec3 n, float dist, float up){ return sunlit(w, n, dist); }
vec4 seasonsAt(vec2 p){ return vec4(1., 0., 0., 0.); }
vec3 blend(vec4 s, vec3 a, vec3 b, vec3 c, vec3 d){ return a; }
vec3 lamps(vec3 w, float up){ return vec3(0.); }
`;
const HAZE = /* glsl */ `
  c = mix(vec3(.50, .665, .85), vec3(.215, .430, .790), smoothstep(0., .30, up)); c = mix(c, vec3(.060, .180, .480), smoothstep(.22, .95, up));
  c += vec3(1., .74, .42) * (pow(s, 4.) * .16 + pow(s, 24.) * .30) * smoothstep(1., .1, up);
`;
const HEAVEN = /* glsl */ `
  // A second world, pale in the daylight.
  c = disc(c, d, normalize(vec3(.34, .40, -.85)), .115, vec3(.62, .72, .86) * 1.15, .42, vec3(-.8, .5, .3));
  c += SUNC * (smoothstep(.9990, .9995, s) * 5. + pow(s, 500.) * .5);
  // The rain has moved out over the sea, and the Sun behind you still finds it.
  float bow = degrees(acos(clamp(-dot(d, uSunDir), -1., 1.))), band = (bow - 40.2) / 2.6; if (band > 0. && band < 1.) c += vec3(smoothstep(.45, .85, band) + .25 * smoothstep(.2, .0, band), smoothstep(.15, .5, band) * smoothstep(.9, .55, band), smoothstep(.45, .1, band)) * vec3(.30, .26, .34) * smoothstep(0., .12, band) * smoothstep(1., .88, band) * smoothstep(.0, .05, up) * smoothstep(.62, .2, up);
  // Fair-weather clouds. They stand in heaps along the horizon and drift overhead in smaller pieces.
  vec2 round2 = d.xz / max(length(d.xz), .001); vec3 q = vec3(round2 * 2.3 + uTime * .0016, up * 5.2 + 3.), toSun = vec3(uSunDir.xz * .10, .16);
  float big = vnoise(q) * .58 + vnoise(q * 2.3 + 4.) * .28, fine = steps > 10. ? vnoise(q * 5.6 + 9.) * .11 + vnoise(q * 13. + 2.) * .05 : .08, heap = big + fine + .20 * smoothstep(.16, .02, up) - up * .62;
  float cover = smoothstep(.47, .535, heap), above = vnoise(q + toSun) * .58 + vnoise((q + toSun) * 2.3 + 4.) * .28 + fine * .6 + .20 * smoothstep(.16, .02, up) - up * .62, light = clamp(.62 + (heap - above) * 3.4, 0., 1.);
  vec3 cloud = mix(vec3(.46, .56, .70), vec3(1.42, 1.32, 1.16), light) + vec3(1., .8, .5) * pow(s, 6.) * .5; c = mix(c, mix(haze(vec3(0., .01, 0.) + d * .02), cloud, smoothstep(.0, .13, up) * .75 + .25), cover * .95 * smoothstep(-.01, .03, d.y));
  if (up > .16){ vec2 p = d.xz / (up + .10) * .62 + uTime * .004; float a = vnoise(vec3(p, 7.)) * .56 + vnoise(vec3(p * 2.6, 2.)) * .28 + (steps > 10. ? vnoise(vec3(p * 6.5, 5.)) * .16 : .08), b = vnoise(vec3(p + uSunDir.xz * .16, 7.)) * .56 + vnoise(vec3((p + uSunDir.xz * .16) * 2.6, 2.)) * .28 + .08; c = mix(c, mix(vec3(.58, .68, .82), vec3(1.40, 1.33, 1.20), clamp(.6 + (a - b) * 2.4, 0., 1.)), smoothstep(.57, .72, a) * smoothstep(.16, .34, up) * .88); }
`;

const FLOOR = /* glsl */ `
varying vec3 vW; uniform sampler2D uPlan;
#if MARCH > 0
uniform vec4 uIsles[ISLES]; uniform float uDeeps[ISLES];
#endif
vec4 plan(vec2 p){ vec2 q = p / ${MAP_SPAN.toFixed(1)} + .5; return any(greaterThan(abs(q - .5), vec2(.498))) ? vec4(0., .5, 0., 0.) : texture2D(uPlan, q); }
/** What the land looks like from far away. Water mirrors this. */
vec3 broadly(vec3 w, float steep){ vec3 a = mix(vec3(.105, .165, .040), vec3(.040, .085, .035), smoothstep(14., 60., w.y)); a = mix(a, vec3(.20, .195, .19), smoothstep(.55, .9, steep) + smoothstep(170., 230., w.y)); return mix(a, vec3(.80, .86, .95), smoothstep(270., 330., w.y)); }
void water(vec2 p, vec3 rd, float h0, float dist){
  float sea = smoothstep(60., 150., p.x), far = exp(-dist * .0065); vec4 a = texture2D(uDetail, p * .031 + uTime * vec2(.007, .005)), b = texture2D(uDetail, p * .13 - uTime * vec2(.011, .016)), e = texture2D(uDetail, p * .0065 + uTime * .0012);
  vec3 n = normalize(vec3(((a.ba - .5) * .34 + (b.ba - .5) * .30) * far * mix(.55, 1.25, sea) * (.5 + e.r), 1.).xzy), r = reflect(rd, n); r.y = abs(r.y) + .004; r = normalize(r);
  vec3 up = heavenIn(r, 4.);
#if MARCH > 0
  if (dist < 460.){ float t = 5., hit = 0.; vec3 w = vW; for (int i = 0; i < MARCH; i++){ w = vW + r * t; float over = w.y - land(w.xz); if (over < 0.){ hit = 1.; break; } t += max(over * .9, t * .16); } // the hills, upside down
    if (hit > .5){ vec4 g = baked(w.xz); vec3 m = normalize(vec3(g.y, 1., g.z)), l = broadly(w, 1. - m.y) * (SUNC * max(dot(m, uSunDir), 0.) * g.w + ambient(m)); up = mix(veil(l, r, t, w.y), up, smoothstep(260., 460., dist)); } else t = 1e5;
    for (int i = 0; i < ISLES; i++){ vec3 size = vec3(uIsles[i].w, uDeeps[i], uIsles[i].w), o = (vW - uIsles[i].xyz) / size, v = r / size; float A = dot(v, v), B = dot(o, v), D = B * B - A * (dot(o, o) - 1.); if (D <= 0.) continue; float s = (-B - sqrt(D)) / A; if (s < 1. || s > t) continue; t = s; vec3 m = normalize((o + v * s) / size); up = mix(mix(vec3(.24, .195, .155), vec3(.10, .17, .04), smoothstep(.2, .6, m.y)) * (SUNC * max(dot(m, uSunDir), 0.) + ambient(m)), up, smoothstep(.30, .0, D / (A * 1.)) * .0); } }
#endif
  float deep = max(SEA - h0, 0.), f = .025 + .975 * pow(1. - clamp(dot(n, -rd), 0., 1.), 5.), sun = shaded(vW, vec3(0., 1., 0.), dist) * duneShade(p);
  vec3 sand = vec3(.52, .455, .315) * (.75 + .5 * a.r), stones = vec3(.150, .145, .100) * (.5 + a.r), bed = mix(stones, sand, sea), tint = mix(vec3(.52, .15, .17), vec3(.62, .085, .055), sea); vec3 light = SUNC * uSunDir.y * sun + ambient(vec3(0., 1., 0.));
  vec3 gone = exp(-deep * tint * 1.9), body = mix(vec3(.008, .070, .082), vec3(.004, .100, .125), sea); vec3 c = (bed * gone + body * (1. - gone)) * light; float net = abs(texture2D(uDetail, p * .09 + (a.ba - .5) * .25 + uTime * .010).r - .5); c += bed * gone * smoothstep(.07, .0, net) * SUNC * .16 * sun * exp(-dist * .02);
  c = mix(c, up, f); c += SUNC * pow(max(dot(r, uSunDir), 0.), 420.) * 7. * sun;
  float edge = (deep + (b.r - .5) * .35) * mix(1.6, .75, sea), wash = smoothstep(.16, .0, abs(fract(edge * .8 + uTime * .06) - .5) - .02 * sea) * smoothstep(1.5, .2, edge) * sea, foam = max(smoothstep(.30, .0, edge) * .8, wash * .75) * smoothstep(.30, .62, b.g * .6 + a.g * .4 + .12);
  c = mix(c, vec3(.82, .88, .90) * light * .30, foam * .8); gl_FragColor = clean(veil(c, rd, dist, vW.y));
}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; vec2 p = vW.xz; vec4 here = baked(p); if (here.x < SEA){ water(p, rd, here.x, dist); return; }
  vec3 n = vec3(here.y, 1., here.z), n0 = normalize(n); vec4 k = plan(p); float near = exp(-dist * .022), steep = 1. - n0.y, high2 = here.x;
  vec4 wide = texture2D(uDetail, p * .0041), broad = texture2D(uDetail, p * .017), mid = texture2D(uDetail, p * .083), fine = texture2D(uDetail, p * .61);
  // Meadow: short where animals graze, long and paler where they don't, with flowers in drifts.
  float t = wide.r * .5 + broad.r * .5, lush = smoothstep(.30, .72, t); vec3 grass = mix(vec3(.190, .225, .050), vec3(.085, .185, .035), lush); grass = mix(grass, vec3(.300, .270, .085), smoothstep(.62, .80, broad.r * .4 + mid.r * .6) * .55); grass *= (.66 + .42 * mid.g + .30 * (fine.g - .5) * near * 2.) ;
  float drift = smoothstep(.55, .72, texture2D(uDetail, p * .0088 + .37).r) * smoothstep(.45, .6, mid.r); vec3 petals = mix(mix(vec3(.62, .34, .60), vec3(.78, .62, .12), step(.5, broad.r)), vec3(.80, .78, .72), smoothstep(.55, .62, wide.r)); grass = mix(grass, petals, drift * (.12 + .5 * smoothstep(.60, .74, fine.r)) * smoothstep(.35, .15, steep));
  // Under the trees, and on the slopes that are wooded all over.
  float woods = max(k.y * step(length(p), 356.), smoothstep(16., 40., high2 + (broad.r - .5) * 34.) * smoothstep(300., 380., length(p))); vec2 crown = (texture2D(uDetail, p * .047).ba - .5) * 2.4 + (texture2D(uDetail, p * .021).ba - .5) * 2.; float tops = texture2D(uDetail, p * .052).r * .6 + mid.r * .4, wild = smoothstep(300., 380., length(p)) * woods;
  vec3 floor2 = mix(vec3(.050, .085, .020), vec3(.120, .125, .045), mid.r), canopy = mix(vec3(.016, .040, .016), vec3(.075, .125, .036), tops); vec3 a = mix(grass, mix(floor2, canopy, smoothstep(300., 380., length(p))), woods * .88);
  // Rock wherever it is too steep for anything to grow, and snow on the heights.
  float bare = smoothstep(.20, .42, steep + (mid.r - .5) * .18 + (broad.r - .5) * .12 + smoothstep(120., 210., high2) * .24); vec4 bed = texture2D(uDetail, vec2(p.x * .012 + p.y * .012, high2 * .045)); vec3 rock = mix(vec3(.105, .102, .108), vec3(.330, .300, .265), bed.r * .55 + mid.r * .45); a = mix(a, rock, bare);
  float snow = smoothstep(190., 235., high2 + (broad.r - .5) * 46. + n0.z * -14.) * smoothstep(.66, .40, steep + (mid.r - .5) * .2); a = mix(a, vec3(.74, .80, .88), snow);
  // The great mountain: woods round its foot, bare blue slate above them, and snow that runs down its gullies.
  vec2 q = p - FUJI; float mount = smoothstep(700., 520., length(q)); if (mount > 0.){ vec2 way = q / max(length(q), 1.); float runs = vnoise(vec3(way * 9., 3.)) * .5 + vnoise(vec3(way * 23., 8.)) * .3 + vnoise(vec3(way * 61., 4.)) * .2, slate = smoothstep(105., 165., high2 + (broad.r - .5) * 60.); a = mix(a, mix(vec3(.085, .095, .130), vec3(.170, .165, .190), broad.r * .6 + mid.r * .4), slate * mount); float white = smoothstep(-14., 14., high2 - 250. + runs * 150. - 45. + (broad.r - .5) * 40.) * mount; a = mix(a, vec3(.80, .85, .93), white); snow = max(snow * (1. - mount), white); bare = mix(bare, max(slate, .3), mount); }
  // Paths, and the sand along the water.
  float trail = smoothstep(.30, .62, k.x + (mid.r - .5) * .34 + (fine.r - .5) * .16 * near) * (1. - bare); a = mix(a, mix(vec3(.225, .165, .095), vec3(.400, .315, .200), fine.g * .5 + mid.r * .5), trail * .9);
  float beach = smoothstep(60., 100., p.x), sand = smoothstep(mix(.35, 2.6, beach), mix(-.4, .9, beach), high2 + (mid.r - .5) * 1.2) * (1. - bare); vec3 grit = mix(mix(vec3(.170, .150, .105), vec3(.300, .270, .205), fine.g), mix(vec3(.500, .420, .280), vec3(.660, .575, .410), fine.g * .5 + mid.r * .5), beach); grit *= mix(.55, 1., smoothstep(SEA, SEA + .9, high2)); a = mix(a, grit, sand);
  n.xz += (fine.ba - .5) * mix(1.0, .45, max(sand, trail)) * near + (mid.ba - .5) * mix(.55, 1.5, bare) * exp(-dist * .006) + crown * wild + (broad.ba - .5) * 2.2 * bare; n = normalize(n);
  float sun = shaded(vW, n0, dist) * here.w, under = 1. - .35 * woods * step(length(p), 340.); // clouds sail over, and take the light with them
  float passing = vnoise(vec3(p * .0052 - uTime * vec2(.012, .008), 4.)); sun *= mix(.34, 1., smoothstep(.70, .52, passing));
  vec3 c = a * (SUNC * max(dot(n, uSunDir), 0.) * sun + ambient(n) * under); c += a * vec3(1.05, 1.1, .5) * SUNC * .22 * pow(max(dot(rd, uSunDir), 0.), 3.) * sun * (1. - bare) * (1. - snow); c += haze(normalize(vec3(rd.x, .2, rd.z))) * pow(1. - clamp(dot(n, -rd), 0., 1.), 5.) * .08;
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

export const look: Look = {
  sun: [-0.8, 0.52, -0.42],
  mist: 0.0008,
  colours: COLOURS,
  ambient: AMBIENT,
  haze: HAZE,
  heaven: HEAVEN,
  floor: {
    // Water lies flat, and grass springs back, so nobody leaves prints.
    vertexShader: RUG_VERTEX.replace(
      'if (s < 1.5) h += printed(p); vW = vec3(p.x, h, p.y);',
      'vW = vec3(p.x, max(h, SEA), p.y);',
    ),
    fragmentShader: FLOOR,
  },
  models: ['shigoto-porter', 'shigoto-commuter', 'shigoto-courier', 'taito-reindeer'],
  visitor: {
    model: 'shigoto-visitor',
    cloth: { tint: C('#c22a20'), trim: C('#d8cfbf') },
    defines: { WEAVE: '7.', ROUGH: '.55', DUSTY: '0.' },
  },
  film: { corner: 0.26, grain: 0.4, punch: 0.85 },
  exposure: 0.86,
  bloom: 0.26,
};
