// How light, air and water behave on Kōrero: a cave so big that it has a sky of its own. The light is blue-green and comes
// from glow-worms and the Moon, and the only warm colours are lamps, fires and what people paint.
import { Act } from '../figure';
import { GROTTO_AIR, GROTTO_FLOOR, GROTTO_LIGHT, MOON } from '../grotto';
import type { Look } from '../look';
import { C } from '../models';
import { RUG_VERTEX } from '../rug';

const COLOURS = /* glsl */ `
#define SUNC vec3(1.45, 1.95, 2.60)
#define SKIN vec3(.27, .145, .085)
#define DUST vec3(.030, .036, .034) // what settles here is water, so hems get darker
#define WIND vec2(.80, .60)
${GROTTO_AIR}`;
const HAZE = /* glsl */ `
  c = mix(vec3(.018, .070, .088), vec3(.0065, .024, .036), smoothstep(0., .42, up)); c = mix(c, vec3(.0035, .012, .020), smoothstep(.35, .95, up)); c += vec3(.030, .055, .070) * pow(s, 6.) * smoothstep(.1, .6, up);
`;
const HEAVEN = /* glsl */ `
  // The night outside, which only shows through the holes: stars, the Moon, and this world's own rings.
  { float high2 = smoothstep(.16, .40, up); vec3 night = mix(vec3(.040, .070, .120), vec3(.012, .022, .060), smoothstep(.2, .9, up)) + stars(d) * 1.1; night += vec3(.80, .92, 1.) * (smoothstep(.9982, .9988, s) * 7. + pow(s, 220.) * .5 + pow(s, 24.) * .09);
    vec3 q = normalize(vec3(.50, .75, .14)); float a = dot(d, q), e = (a - .02) * 5.2, bands = .55 + .45 * vnoise(vec3(e * 26., 1., 0.)) - .25 * smoothstep(.45, .7, vnoise(vec3(e * 9., 4., 0.))); night += vec3(.62, .74, .86) * smoothstep(0., .04, e) * smoothstep(1., .93, e) * (1. - .85 * smoothstep(.02, 0., abs(e - .62))) * bands * .20;
    c = mix(c, night, high2); }
  c = lightIn(c, d, 700.);
`;

/** Mist, and then the light that hangs in it. */
const VEIL = /* glsl */ `
  { float mist = 1. - exp(-pow(max(dist * uFog, 0.), 1.25)) * mix(.80, 1., clamp(y * .055, 0., 1.)); return lightIn(mix(c, haze(normalize(vec3(rd.x, max(rd.y, 0.), rd.z))), clamp(mist, 0., 1.)), rd, dist); }
`;

export const look: Look = {
  sun: MOON,
  mist: 0.003,
  colours: COLOURS,
  ambient: GROTTO_LIGHT,
  haze: HAZE,
  heaven: HEAVEN,
  veil: VEIL,
  floor: { vertexShader: RUG_VERTEX, fragmentShader: GROTTO_FLOOR },
  shade: 'max(pool(w.xz), .13)',
  models: ['keeper', 'pilot', 'skiff', 'hut', 'lighthouse', 'boulder', 'spire', 'floater']
    .map((m) => `korero-${m}`)
    .concat('hearth', ...['keeper', 'pilot', 'skiff', 'hut', 'boulder'].map((m) => `korero-${m}-far`)),
  visitor: {
    model: 'korero-explorer',
    cloth: { tint: C('#8fa6a4'), trim: C('#e88a34') },
    defines: { WEAVE: '9.', ROUGH: '.7', DUSTY: '.75' },
    act: Act.Scull,
  },
  film: { corner: 0.34, grain: 0.5, punch: 1 },
  exposure: 1.4,
};
