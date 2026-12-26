// How light and air behave on Srishti. The Sun sits on the horizon under a lid of cloud, and a storm stands on the other
// side. The water itself is in ocean.ts. See docs/ART.md for the ideas behind it.
import { Act } from '../figure';
import type { Look } from '../look';
import { C } from '../models';
import { OCEAN_FLOOR } from '../ocean';

const COLOURS = /* glsl */ `
#define SUNC vec3(6.0, 4.35, 2.95)
#define SKIN vec3(.215, .118, .072)
#define DUST vec3(.115, .125, .125)
#define WIND vec2(.627, .779)
/** Lightning, a few times a minute: 0 for nearly all of the time. */
float flash(){ float n = floor(uTime / 9.), t = fract(uTime / 9.) * 9. - 5. * hash13(vec3(n, 3., 1.)); return step(.45, hash13(vec3(n, 1., 7.))) * step(0., t) * (exp(-t * 9.) + .7 * exp(-abs(t - .22) * 16.)) * .55; }
`;
const AMBIENT = /* glsl */ `
/** Light from everywhere but the Sun: pearl from the gap in the cloud, slate from the storm, green from the water. */
vec3 ambient(vec3 n){
  float side = .5 + .5 * dot(normalize(n + vec3(0., .001, 0.)), normalize(vec3(uSunDir.x, 0., uSunDir.z)));
  return mix(mix(vec3(.170, .250, .265), vec3(.62, .70, .78), smoothstep(-.7, .8, n.y)), vec3(.92, .72, .55), side * side * .42) * (1. + flash() * 1.6);
}
`;
const HAZE = /* glsl */ `
  float west = .5 + .5 * dot(normalize(d.xz + vec2(0., 1e-4)), normalize(uSunDir.xz)); // 1 toward the Sun, 0 toward the storm
  c = mix(mix(vec3(.072, .094, .118), vec3(.52, .435, .365), smoothstep(.12, 1., west)), mix(vec3(.040, .054, .073), vec3(.30, .335, .375), west), smoothstep(0., .26, up)); c = mix(c, mix(vec3(.030, .040, .056), vec3(.105, .140, .190), west), smoothstep(.18, .85, up));
  c += vec3(1., .66, .40) * (pow(max(s, 0.), 6.) * .10 + pow(max(s, 0.), 40.) * .42); c *= mix(vec3(1.), uTintA * 1.1, .06);
`;
const HEAVEN = /* glsl */ `
  vec2 far = d.xz / max(length(d.xz), .001); float west = .5 + .5 * dot(far, normalize(uSunDir.xz)), storm = smoothstep(.62, .10, west);
  // The lid of cloud, seen from below, with a clear band along the horizon under the Sun.
  vec2 q = d.xz / (up + .075); float roll = vnoise(vec3(q * .42 + uTime * .006, 3.)) * .52 + vnoise(vec3(q * 1.15 - uTime * .004, 6.)) * .28 + vnoise(vec3(q * 3.1, 9.)) * .14 + vnoise(vec3(q * 7.7, 12.)) * .06;
  float lid = smoothstep(.30 + .22 * west, .72, roll + storm * .28 - .10 * west) * smoothstep(.045, .17, up), under = smoothstep(.35, .80, roll);
  vec3 cloud = mix(mix(vec3(.045, .058, .076), vec3(.235, .255, .285), west), mix(vec3(.016, .022, .032), vec3(.085, .100, .125), west), under);
  cloud += vec3(1., .60, .36) * pow(west, 3.) * (1. - under) * exp(-up * 3.4) * .75; // copper on the bellies that face the Sun
  c = mix(c, cloud, lid * .93);
  // Long torn banks across the clear band.
  float bank = vnoise(vec3(far * 3.1, up * 26. + uTime * .004)) * .6 + vnoise(vec3(far * 9., up * 60.)) * .4; c = mix(c, mix(vec3(.10, .115, .14), vec3(.50, .36, .28), west), smoothstep(.52, .74, bank) * smoothstep(.02, .05, up) * smoothstep(.22, .10, up) * .75);
  // The storm: a wall of cloud that spreads out at the top, with rain under it.
  float puff = fbm(vec3(far * 5.5, d.y * 8. - uTime * .007)), top = .34 + .20 * vnoise(vec3(far * 1.7, 4.)), wall = smoothstep(0., .12, top - up + (puff - .5) * .34) * storm;
  vec3 dark = mix(vec3(.013, .018, .027), vec3(.115, .130, .152), smoothstep(.36, .80, puff + up * .55)); dark += vec3(.62, .70, 1.) * flash() * smoothstep(.35, .75, puff) * 1.5 * smoothstep(.5, .95, vnoise(vec3(far * 2.6, floor(uTime / 9.))) + .35); c = mix(c, dark, wall * .94);
  float shaft = vnoise(vec3(atan(far.x, far.y) * 9., up * 1.3 + uTime * .03, 2.)) * .6 + vnoise(vec3(atan(far.x, far.y) * 27. + up * 3., up * 2., 5.)) * .4; c = mix(c, vec3(.050, .064, .082), smoothstep(.36, .74, shaft) * storm * smoothstep(.17, .02, up) * .85); // rain
  c += vec3(1., .80, .56) * smoothstep(.99935, .99962, s) * 26. * (1. - lid) + vec3(1., .62, .36) * pow(max(s, 0.), 520.) * 2.6;
  // Rays that fan out from the Sun, where the cloud lets them through.
  vec3 sx = normalize(cross(vec3(0., 1., 0.), uSunDir)), sy = cross(uSunDir, sx); float turn2 = atan(dot(d, sy), dot(d, sx)), ray = vnoise(vec3(turn2 * 7., uTime * .05, 1.)) * .6 + vnoise(vec3(turn2 * 19., uTime * .08, 4.)) * .4; c += vec3(1., .70, .46) * smoothstep(.50, .85, ray) * pow(max(s, 0.), 9.) * smoothstep(.0, .3, turn2 * sign(turn2)) * .16;
`;

export const look: Look = {
  // On the horizon and to the left as the visitor arrives, so the faces of the waves are lit from behind.
  sun: [-0.62, 0.165, -0.77],
  mist: 0.00135,
  colours: COLOURS,
  ambient: AMBIENT,
  haze: HAZE,
  heaven: HEAVEN,
  floor: OCEAN_FLOOR,
  models: ['srishti-mariner', 'srishti-fisher', 'srishti-whale', 'srishti-crag', 'srishti-islet'],
  visitor: {
    model: 'srishti-voyager',
    cloth: { tint: C('#a9adb0'), trim: C('#c08a44') },
    defines: { WEAVE: '9.', ROUGH: '.7', DUSTY: '.2' },
    act: Act.Ride,
  },
  film: { corner: 0.32, grain: 0.55, punch: 1 },
  exposure: 1.02,
  bloom: 0.15,
};
