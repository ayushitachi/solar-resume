// The new look, one world at a time. A world that has it describes itself in looks/<its key>.ts, and everything shared
// between them is here: cast shadows, marks in the ground, sculpted figures and the shader parts those need.
import type * as THREE from 'three';
import type { Triple } from '../types';
import type { Act, Cloth } from './figure';
import { PRINTS_GLSL } from './prints';
import { SHADOW_GLSL } from './shadows';

export interface Look {
  /** Which way the light comes from, and how thick the air is. Left out, a world keeps what it had. */
  sun?: Triple;
  mist?: number;
  /**
   * GLSL that comes before everything else. It must define SUNC, the light's colour and strength; SKIN; DUST, what settles
   * on people and things; and WIND, a vec2 for the way the wind blows. uDetail, the fine patterns, is there already.
   */
  colours: string;
  /** GLSL for vec3 ambient(vec3 n), the light that reaches a surface facing n from everywhere but the Sun. */
  ambient: string;
  /** GLSL that puts the colour of the air in direction d into c. up is how high it points, and s how near the Sun. */
  haze?: string;
  /** GLSL that adds to c what hangs in the sky in direction d: suns, moons, clouds. */
  heaven?: string;
  /** GLSL that returns the colour c as it looks from dist metres away in direction rd, for air that isn't just mist. */
  veil?: string;
  /** A floor of its own, drawn on the rug (see rug.ts). rings: how many squares the rug has, where eight are too many. */
  floor?: { vertexShader: string; fragmentShader: string; rings?: number };
  /** Pictures of its own that its shaders read, by their names there. */
  pictures?: () => Record<string, THREE.Texture>;
  /** A fragment shader for everything built in models.ts: boats, trains, animals, flyers. It gets what BEING in life.ts gets. */
  being?: string;
  /** A GLSL sum, from 0 to 1, for the shade that never moves at a point w on the ground. Worked out once. */
  shade?: string;
  /** Models to fetch from public/models, apart from the visitor's. */
  models: string[];
  /** What the visitor wears here. act: how they hold themselves on the ride. */
  visitor: { model: string; cloth: Cloth; defines?: Record<string, string | number>; act?: Act };
  /** How the picture is finished: dark corners, grain and contrast. */
  film: { corner: number; grain: number; punch: number };
  exposure?: number;
  bloom?: number;
}

/** The first thing in every shader on a world with the new look. */
export const lookColours = (look: Look) => `uniform sampler2D uDetail;
${look.colours}`;
/** What every shader there can use, once the ground and the sky are known. */
export const lookLight = (look: Look) => /* glsl */ `
${SHADOW_GLSL}
${PRINTS_GLSL}
${look.ambient}
/** The last step of each shader: nothing invalid, and nothing too bright, gets out. */
vec4 clean(vec3 c){ return vec4(c.r >= 0. && c.g >= 0. && c.b >= 0. ? min(c, 80.) : vec3(0.), 1.); }
float duneShade(vec2 p){
#ifdef BAKED
  return baked(p).w;
#else
  return 1.;
#endif
}
float sunlit(vec3 w, vec3 n, float dist){ // what is higher up looks over the hills that shade the ground beneath it
  float up = max(w.y - land(w.xz), 0.); return duneShade(w.xz - uSunDir.xz / uSunDir.y * up) * shaded(w, n, dist);
}
`;
