// The four films that play on Eiga. Each is a small world of its own, drawn into a quarter of one picture. The screens show
// that picture, and so does everything they shine on. Only one film moves on in each frame, as real film does, so together
// they cost about as much as one.
import * as THREE from 'three';
import type { Ground } from './ground';
import { NOISE } from './shaders';

export const FILMS = 4;

const VERTEX = `varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;
const START = /* glsl */ `
varying vec2 vQ; uniform float uTime; uniform sampler2D uDetail;
float soft(vec2 p){ return texture2D(uDetail, p).r; }
float layers(vec2 p){ return soft(p) * .55 + soft(p * 2.7 + .3) * .28 + soft(p * 7.1 + .7) * .17; }
`;
const END = /* glsl */ `
void main(){ vec2 q = vec2(vQ.x, vQ.y * .5); vec3 c = film(q, uTime); c = max(c, 0.); c *= 1. - .28 * dot(vQ, vQ) * .5; gl_FragColor = vec4(c.r >= 0. && c.g >= 0. && c.b >= 0. ? min(c, 6.) : vec3(0.), 1.); }`;

/** A ray over hills, for the two films that have ground in them. Needs float hill(vec2). */
const MARCH = /* glsl */ `
float march(vec3 o, vec3 d, float far){
  float t = .5, was = 0.; for (int i = 0; i < 70; i++){ vec3 p = o + d * t; float h = p.y - hill(p.xz); if (h < .002 * t){ float a = was, b = t; for (int k = 0; k < 5; k++){ float m = (a + b) * .5; vec3 w = o + d * m; if (w.y < hill(w.xz)) b = m; else a = m; } return b; } was = t; t += max(h * .55, .012 * t); if (t > far) break; } return -1.;
}
vec3 slope(vec2 p, float e){ float h = hill(p); return normalize(vec3(h - hill(p + vec2(e, 0.)), e, h - hill(p + vec2(0., e)))); }
float shadow(vec3 p, vec3 s){ float k = 1., t = .3; for (int i = 0; i < 14; i++){ float h = p.y + s.y * t - hill(p.xz + s.xz * t); k = min(k, 7. * h / t); if (k < 0.) return 0.; t += clamp(h, .25, 3.); } return clamp(k, 0., 1.); }
`;

const HOLE = /* glsl */ `
// A small ship passes a black hole. Light is bent a step at a time, so the far side of the disc shows above it and below it.
vec3 dots(vec3 d){ vec3 i = floor(d * 60.), h = hash33(i); if (h.x > .10) return vec3(0.); float a = length(cross(d, normalize(i + .25 + .5 * hash33(i + 7.)))); return exp(-a * a * 2.4e5) * (.25 + 2.2 * pow(h.y, 6.)) * mix(vec3(1., .8, .6), vec3(.7, .85, 1.), h.z); }
vec4 disc(vec3 p, float r, vec3 d){
  float k = smoothstep(2.5, 3.1, r) * smoothstep(10.5, 6., r), turn = atan(p.z, p.x) - uTime * .9 / pow(r, .9) * 1.6; vec2 u = vec2(turn / 6.2832 * 2., r * .22); float streak = texture2D(uDetail, vec2(u.x * .5, r * .55)).r * .5 + texture2D(uDetail, vec2(u.x, r * 1.9)).r * .3 + texture2D(uDetail, vec2(u.x * 2., r * 5.1)).g * .2;
  float hot = pow(3. / r, 1.5), way = dot(normalize(vec3(-p.z, 0., p.x)), d); vec3 c = mix(vec3(1., .40, .12), vec3(1., .84, .62), clamp(hot * 1.1 + (streak - .5), 0., 1.)); return vec4(c * (.35 + 2.8 * hot) * smoothstep(.22, .82, streak + hot * .2) * (1. - .42 * way), 1.) * k * .92;
}
vec3 film(vec2 q, float t){
  float a = .35 + sin(t * .035) * .22; vec3 o = vec3(sin(a) * 21., 1.75 + sin(t * .05) * .8, -cos(a) * 21.), f = normalize(vec3(-3.1, .15, 0.) * vec3(cos(a), 1., sin(a)) * 1. - o), r = normalize(cross(f, vec3(.10, 1., 0.))), u = cross(r, f), d = normalize(f * 1.55 + r * q.x + u * q.y), p = o, v = d; vec3 c = vec3(0.); float left = 1.; vec3 hv = cross(p, v); float h2 = dot(hv, hv); bool gone = false;
  for (int i = 0; i < 74; i++){
    float R = length(p), s = clamp((R - .8) * .22, .06, 2.4); vec3 n = v - 1.5 * h2 * p / pow(R, 5.) * s, w = p + n * s;
    if (p.y * w.y < 0.){ vec3 m = mix(p, w, p.y / (p.y - w.y)); float rr = length(m.xz); if (rr > 2.5 && rr < 10.5){ vec4 g = disc(m, rr, normalize(n)); c += left * g.rgb; left *= 1. - g.a * .85; } }
    p = w; v = n; R = length(p); if (R < 1.02){ gone = true; break; } if (R > 26. && dot(p, v) > 0.) break; }
  if (!gone){ vec3 e = normalize(v); float dusty = vnoise(e * 3.) * .6 + vnoise(e * 8.) * .4; c += left * (dots(e) + vec3(.022, .026, .046) * smoothstep(.3, .9, dusty) + vec3(.05, .025, .018) * smoothstep(.6, .95, vnoise(e * 4. + 9.))); }
  // The ship: a ring of rooms round a hub, slowly turning, lit from one side.
  vec2 s = q - vec2(-.92 + fract(t * .011) * 1.9, -.27 + sin(t * .07) * .05); if (dot(s, s) < .02){ s *= 11.; s.y *= 1.35; float l = length(s), g = atan(s.y, s.x) + t * .35, ring = smoothstep(.035, .02, abs(l - .62) - .045), room = smoothstep(.20, .28, abs(fract(g / 6.2832 * 12.) - .5)), hub = smoothstep(.15, .13, l), arm = smoothstep(.03, .015, abs(sin(g * 1.) * l)) * step(l, .62) + smoothstep(.03, .015, abs(cos(g) * l)) * step(l, .62), all = clamp(ring * room + hub + arm, 0., 1.); c = mix(c, vec3(.05, .055, .07) + vec3(1., .78, .55) * smoothstep(-.4, .7, s.x * .8 + s.y * .4) * .75 + vec3(1., .8, .4) * step(.93, hash13(vec3(floor(g * 14.), floor(l * 18.), 1.))) * ring, all); }
  return c * 1.15;
}`;

const DUNES = /* glsl */ `
// Dunes under two moons. Something large swims below the sand, and five people keep very still on a crest.
float wave(float x){ float f = fract(x), a = pow(f / .68, 1.5), b = pow((1. - f) / .32, 1.2), k = .12, h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
vec2 worm(float t){ float x = -34. + mod(t * 2.1, 86.); return vec2(x, 31. + sin(x * .09) * 3.); }
float mound(vec2 p){ vec2 w = worm(uTime), d = p - w; d.y += sin(d.x * .16) * 1.2; float l = clamp(-d.x / 17., 0., 1.); if (d.x > 3. || d.x < -19.) return 0.; float r = 4.6 * smoothstep(3., -1.5, d.x) * smoothstep(-19., -9., d.x) * (1. + .07 * sin(d.x * 4.4)); return sqrt(max(r * r - d.y * d.y, 0.)) * .95 * (.7 + .3 * sin(d.x * .33 + 1.6)); }
float hill(vec2 p){ float w = vnoise(vec3(p * .021, 1.)) * 1.7, h = wave(dot(p, vec2(.013, .031)) + w) * 6.4 * (.35 + .9 * vnoise(vec3(p * .017, 5.))); h += wave(dot(p, vec2(.062, .038)) + vnoise(vec3(p * .05, 9.)) * .8) * .9; h *= mix(.30, 1., smoothstep(7., 17., abs(p.y - 30.))); return max(h, h * .55 + mound(p)); }
${MARCH}
vec3 sky(vec3 d, vec3 s){ float up = max(d.y, 0.); vec3 c = mix(vec3(1.05, .56, .24), vec3(.42, .20, .15), smoothstep(0., .22, up)); c = mix(c, vec3(.13, .075, .10), smoothstep(.12, .5, up)); return c + vec3(1., .62, .28) * pow(max(dot(d, s), 0.), 7.) * .55; }
vec3 film(vec2 q, float t){
  vec3 s = normalize(vec3(-.78, .23, .62)), o = vec3(sin(t * .02) * 3., 9.6, -9.), f = normalize(vec3(.02 + sin(t * .017) * .05, -.10, 1.)), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r), d = normalize(f * 1.35 + r * q.x + u * q.y), c = sky(d, s);
  for (int i = 0; i < 2; i++){ vec3 m = normalize(i == 0 ? vec3(-.30, .155, 1.) : vec3(.03, .215, 1.)); float size = i == 0 ? .072 : .032; vec3 x = normalize(cross(vec3(0., 1., 0.), m)), y = cross(m, x); vec2 g = vec2(dot(d, x), dot(d, y)) / size; float b = dot(g, g); if (b < 1.){ vec3 n = x * g.x + y * g.y - m * sqrt(1. - b); float pit = layers(g * .13 + float(i) * .4); c = mix(c, c * .55 + vec3(1., .82, .60) * smoothstep(-.1, .9, dot(n, normalize(s + vec3(0., .3, -.9)))) * (.45 + .8 * pit), smoothstep(1., .94, b)); } }
  float g = march(o, d, 190.); if (g > 0.){
    vec3 p = o + d * g, n = slope(p.xz, .05 + g * .004); float m = mound(p.xz), near = exp(-g * .022), rib = sin((p.x + soft(p.xz * .06) * 7.) * 2.6 + p.z * 5.2); n.xz += vec2(.07, .13) * rib * near * step(m, .3); n = normalize(n + (texture2D(uDetail, p.xz * .3).bar - .5) * .22 * near);
    vec3 a = mix(vec3(.62, .30, .11), vec3(.86, .50, .22), layers(p.xz * .02)); if (m > .3) a = mix(vec3(.23, .125, .075), vec3(.44, .25, .14), layers(vec2(p.x - worm(t).x, p.z) * .09)) * (.65 + .35 * smoothstep(-.6, .5, sin((p.x - worm(t).x) * 4.4))); float lit = max(dot(n, s), 0.) * shadow(p + n * .06, s);
    c = mix(sky(normalize(vec3(d.x, .015, d.z)), s), a * (vec3(3.3, 2.05, 1.05) * lit + vec3(.27, .17, .17)), exp(-pow(g * .0092, 1.3))); }
  vec2 w = worm(t); vec3 dust = vec3(w.x, hill(w) + .9, w.y) - o; float along = dot(dust, d), off = length(dust + vec3(1., 0., 0.) - d * along); c = mix(c, vec3(1., .66, .36), exp(-off * off * .10) * .42 * (.4 + .8 * layers(q * .8 - vec2(t * .02, 0.))));
  c = mix(c, vec3(1., .66, .36), smoothstep(.5, .95, layers(vec2(q.x * .35 - t * .035, q.y * 1.3 + t * .002))) * smoothstep(.12, -.35, q.y) * .30);
  for (int i = 0; i < 5; i++){ vec2 z = q - vec2(.36 + float(i) * .043, -.300 - float(i) * .004); z.x += z.y * .06 * sin(float(i) * 3.); float tall = .060 + .012 * hash13(vec3(float(i), 2., 1.)), body = smoothstep(.006, .003, abs(z.x) - .0085 * smoothstep(tall + .006, -.05, z.y)) * step(z.y, tall) + smoothstep(.0095, .0075, length(z - vec2(0., tall))); c = mix(c, vec3(.075, .035, .025) + vec3(.8, .4, .16) * smoothstep(.001, -.009, z.x) * .35, clamp(body, 0., 1.) * step(-.05, z.y)); }
  float crest = -.345 + (soft(vec2(q.x * .12, .3)) - .5) * .10 - .05 * q.x; c = mix(c, vec3(.20, .085, .040) * (.7 + .6 * soft(q * 2.)), smoothstep(.004, -.004, q.y - crest)); return c;
}`;

const ICE = /* glsl */ `
// A wall of ice, a castle in front of it, and a dragon over both. Night, and snow.
float line(float x, float k, float s){ return soft(vec2(x * k, s)) * .62 + soft(vec2(x * k * 3.3, s + .4)) * .26 + soft(vec2(x * k * 9., s + .7)) * .12; }
float tower(vec2 p, float x, float w, float h){ p.x -= x; float d = max(abs(p.x) - w, p.y - h), top = max(abs(p.x) - w * 1.28, abs(p.y - h) - .011), roof = max(abs(p.x) * 2.3 + (p.y - h - .01) - w * 2.6, -(p.y - h)); return min(min(d, top), roof); }
vec3 film(vec2 q, float t){
  q.x += sin(t * .03) * .03; vec2 m = q - vec2(.50, .33); float moon = length(m); vec3 c = mix(vec3(.075, .145, .27), vec3(.010, .020, .060), smoothstep(-.1, .5, q.y)); vec3 st = hash33(vec3(floor(q * 95.), 3.)); c += step(.985, st.x) * smoothstep(.4, .1, length(fract(q * 95.) - .5)) * st.y * .8;
  c += vec3(.62, .80, 1.) * (smoothstep(.056, .052, moon) * (.65 + .55 * layers(m * 2.)) + .20 * exp(-moon * 6.)); float cloud = layers(vec2(q.x * .22 - t * .003, q.y * .75)); c = mix(c, vec3(.13, .20, .33) + vec3(.35, .46, .60) * exp(-moon * 5.), smoothstep(.46, .78, cloud) * .75);
  // The curtain of light that hangs in the north.
  float fold = q.x * 2.1 + sin(q.x * 5. + t * .16) * .25 + soft(vec2(q.x * .3, t * .008)) * 2., ray = soft(vec2(fold * .9, .2)) * soft(vec2(fold * 4.5, .6 + t * .004)); c += vec3(.10, .80, .46) * ray * smoothstep(.17, .24, q.y) * exp(-max(q.y - .24, 0.) * 7.) * .9;
  float peaks = .10 + line(q.x, .55, .1) * .24 - .05; float snow = layers(vec2(q.x * 1.6 + q.y, q.y * 2.2)); c = mix(c, mix(vec3(.05, .09, .16), vec3(.30, .42, .58), smoothstep(.40, .62, snow + (q.y - .1))), smoothstep(.003, -.003, q.y - peaks) * .8);
  float edge = .165 + (soft(vec2(q.x * .9, .55)) - .5) * .035 + q.x * .045, down = edge - q.y; if (down > 0.){ // the wall: clear blue, cracked, with snow caught on its ledges
    float col = soft(vec2(q.x * 2.6, q.y * .22)) * .6 + soft(vec2(q.x * 8.5, q.y * .6 + .3)) * .4, crack = smoothstep(.07, .0, abs(soft(vec2(q.x * 1.7 + q.y * .5, q.y * .5)) - .5)), ledge = smoothstep(.62, .80, soft(vec2(q.x * .8, q.y * 5.2))); float side = soft(vec2(q.x * 2.6 + .012, q.y * .22)) - soft(vec2(q.x * 2.6 - .012, q.y * .22));
    vec3 w = mix(vec3(.035, .095, .19), vec3(.34, .56, .76), smoothstep(.25, .8, col)) * (.55 + 3.6 * max(side, -.10)); w = mix(w, vec3(.02, .06, .13), crack * .6); w = mix(w, vec3(.62, .76, .92), ledge * .22 + smoothstep(.018, .0, down) * .8); w *= .55 + .55 * exp(-abs(q.x - .5) * 1.5); c = mix(c, w, smoothstep(0., .003, down)); c = mix(c, vec3(.13, .21, .33), smoothstep(.10, .46, down) * .75); }
  { float g = -.215 + (soft(vec2(q.x * .5, .9)) - .5) * .05; vec2 k = q - vec2(-.42, g); float d = max(abs(k.x) - .27, k.y - .065 - .008 * step(.5, fract(k.x * 42.))); d = min(d, tower(k, -.27, .030, .115)); d = min(d, tower(k, .27, .032, .105)); d = min(d, tower(k, -.12, .034, .165)); d = min(d, tower(k, .10, .028, .185)); d = min(d, max(abs(k.x + .01) - .085, k.y - .135 - .008 * step(.5, fract(k.x * 42.)))); d = min(d, tower(k, -.015, .040, .235));
    float brick = .8 + .35 * soft(k * vec2(5., 9.)); vec3 wall = mix(vec3(.022, .030, .050), vec3(.075, .10, .15), smoothstep(-.3, .3, sin(k.x * 60. + 1.)) * .5) * brick + vec3(.3, .42, .6) * smoothstep(-.0055, -.001, d) * .25; vec2 cell = vec2(k.x * 62., k.y * 40.), id = floor(cell); float win = step(.90, hash13(vec3(id, 4.))) * smoothstep(.34, .26, abs(fract(cell.x) - .5)) * smoothstep(.40, .32, abs(fract(cell.y) - .5)) * step(.018, k.y) * step(d, -.006); wall += vec3(1., .52, .16) * win * (1.3 + .4 * sin(t * 5. + id.x * 9.)); c = mix(c, wall, smoothstep(.0015, -.0015, d) * step(-.22, k.y)); c += vec3(1., .46, .14) * exp(-length((k - vec2(0., .05)) * vec2(1., 2.4)) * 9.) * .10; }
  { // the dragon, seen from below as it turns
    float a = t * .16; vec2 at = vec2(.02 + sin(a) * .62, .285 + sin(a * 2.) * .045), z = q - at; float way = cos(a) > 0. ? 1. : -1., size = .92 + .25 * sin(a + 1.); z.x *= way; z /= size; z = mat2(.985, .17, -.17, .985) * z; float beat = sin(t * 2.6), w = abs(z.x - .012), up = w * (.55 * beat + .22) - w * w * (2.1 + 1.6 * beat); float chord = .068 * smoothstep(.205, .02, w) + .006, rib = .013 * abs(sin(w * 62.)) * smoothstep(.02, .09, w); float wing = max(abs(z.y - up + chord * .35) - chord * .5 + rib, w - .20); float spine = length(vec2(max(abs(z.x) - .13, 0.), z.y + .012 - sin(z.x * 16. - t * 2.) * .010 * smoothstep(.0, -.13, z.x))) - .0125 * smoothstep(-.15, -.01, z.x) - .0012; float head = length((z - vec2(.142, .000)) * vec2(.62, 1.)) - .0125; float d = min(min(wing, spine), head); c = mix(c, vec3(.012, .015, .026) + vec3(.16, .22, .32) * smoothstep(-.010, 0., d) * .5, smoothstep(.0025, -.0015, d));
    vec2 f = z - vec2(.158, -.004); f = vec2(f.x + f.y * -.35, f.y + f.x * .35); float on = smoothstep(.55, .75, sin(t * .42)); if (f.x > 0. && on > 0.){ float n2 = layers(vec2(f.x * 1.6 - t * .5, f.y * 2.5)), cone = f.x * .30 + .004, fire = smoothstep(cone, cone * .2, abs(f.y) + (n2 - .5) * .035) * smoothstep(.26, .05, f.x + (n2 - .5) * .1) * on; c += mix(vec3(1., .26, .05), vec3(1., .82, .40), fire * fire) * fire * 2.6; } c += vec3(1., .42, .12) * exp(-dot(f - vec2(.09, 0.), f - vec2(.09, 0.)) * 60.) * .30 * on; }
  float drift = q.y + .235 - (soft(vec2(q.x * .42, .15)) - .5) * .14 - .03 * q.x; if (drift < 0.){ float g = layers(q * vec2(1.4, 4.5)); vec3 w = mix(vec3(.16, .24, .38), vec3(.42, .55, .74), smoothstep(.20, .80, g)) * (.55 + .6 * exp(-abs(q.x - .5) * 1.4)); w += vec3(1., .5, .18) * exp(-length((q - vec2(-.42, -.26)) * vec2(1.4, 4.)) * 4.) * .16; c = mix(c, w, smoothstep(0., -.006, drift)); } // snow in front, warm below the windows
  for (int i = 0; i < 11; i++){ float k = float(i), tall = .17 + .11 * hash13(vec3(k, 3., 1.)); vec2 z = q - vec2(.16 + k * .078 + .04 * sin(k * 5.), -.375 - .03 * sin(k * 2.7)); float bough = fract(z.y * 27. + k * .37 + abs(z.x) * 9.), tree = abs(z.x) - (tall - z.y) * .17 * (.55 + .45 * (1. - bough)) - (soft(z * 7. + k) - .5) * .010; c = mix(c, vec3(.012, .022, .036) + vec3(.35, .46, .6) * smoothstep(.55, .05, bough) * smoothstep(.45, .65, soft(z * 6. + k)) * .42, smoothstep(.002, -.002, max(tree, z.y - tall)) * step(-.06, z.y)); }
  for (int i = 0; i < 3; i++){ float k = 13. + float(i) * 9.; vec2 sn = q * k + vec2(t * (1.3 - float(i) * .2) + sin(q.y * 6. + t * .7) * .4, t * (2.3 - float(i) * .35)); vec3 h = hash33(vec3(floor(sn), float(i))); c += vec3(.75, .85, 1.) * step(.72, h.z) * smoothstep(.13, .03, length(fract(sn) - .25 - h.xy * .5)) * (.55 - .13 * float(i)); }
  return c * 1.25;
}`;

const ROAD = /* glsl */ `
// Green country with a burning mountain far behind it, and nine travellers on the ridge.
float hill(vec2 p){ float h = (vnoise(vec3(p * .030, 1.)) - .5) * 15. + (vnoise(vec3(p * .083, 4.)) - .5) * 4.2 + (vnoise(vec3(p * .31, 7.)) - .5) * .5; float ridge2 = exp(-square((p.y - 15. - sin(p.x * .07) * 2.6) * .20)) * 4.4; float run = p.y > 120. ? (p.y - 120.) * .02 : 0.; return h * smoothstep(-6., 26., p.y + 8.) * .8 + ridge2 - 2. - run; }
${MARCH}
vec3 sky(vec3 d, vec3 s, float t){
  float up = max(d.y, 0.), g = max(dot(d, s), 0.); vec3 c = mix(vec3(1.0, .74, .44), vec3(.40, .60, .78), smoothstep(0., .22, up)); c = mix(c, vec3(.12, .27, .52), smoothstep(.12, .55, up)); c += vec3(1., .68, .32) * (pow(g, 6.) * .5 + pow(g, 90.) * 1.2);
  vec2 q = d.xz / (up + .11); float b = layers(q * .035 + t * .0006); c = mix(c, mix(vec3(.55, .48, .52), vec3(1.25, .98, .72), smoothstep(.72, .45, b)), smoothstep(.46, .70, b) * smoothstep(.02, .12, up) * .8); return c;
}
vec3 film(vec2 q, float t){
  vec3 s = normalize(vec3(-.74, .30, .60)), o = vec3(t * .10 - 5., 5.6, -7.), f = normalize(vec3(.10, -.015, 1.)), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r), d = normalize(f * 1.3 + r * q.x + u * q.y), c = sky(d, s, t);
  // Far ranges, then the mountain: rock with rivers of fire, under its own smoke.
  float x = d.x / d.z, y = d.y / d.z; vec2 m = vec2(x - .46, y); for (int i = 0; i < 2; i++){ float k = float(i), top = .085 - k * .050 + (vnoise(vec3(x * (5. + k * 3.), k * 7., 1.)) * .62 + vnoise(vec3(x * (15. + k * 6.), k * 7., 3.)) * .26 + vnoise(vec3(x * 47., k * 7., 5.)) * .12) * (.115 - k * .030), cut2 = smoothstep(.0015, -.0015, y - top), down = top - y, crag = vnoise(vec3(x * 34. - down * 40., down * 16., k * 5.)) * .65 + vnoise(vec3(x * 90. - down * 60., down * 50., k)) * .35, sun2 = smoothstep(.42, .62, crag);
    vec3 far = mix(vec3(.17, .215, .31), vec3(.62, .52, .46), sun2 * .75); far = mix(far, vec3(1.05, .96, .90), smoothstep(.052, .010, down + (crag - .5) * .05) * (1. - k * .6) * (.35 + .65 * sun2)); far = mix(far, vec3(.10, .16, .10) + sun2 * .06, k * .55); c = mix(c, mix(far, vec3(.86, .72, .58), clamp(.24 - k * .08 + smoothstep(.05, .0, y) * .5, 0., 1.)), cut2); if (i == 0){
    float jag = layers(vec2(x * 1.1, y * .9)) - .5, cone = .262 - abs(m.x) * (1.12 - abs(m.x) * .9) - smoothstep(.040, .0, abs(m.x)) * .014 + jag * .035, in2 = smoothstep(.003, -.003, y - cone); vec3 rock = mix(vec3(.10, .075, .095), vec3(.30, .215, .215), smoothstep(-.12, .14, -m.x + jag * .5)) * (.7 + .6 * layers(vec2(m.x * 1.7, y * 1.2))); rock = mix(rock, vec3(.74, .56, .50), .16); float path = sin(y * 34. + jag * 9.) * .010 + (y - .25) * -.16, flow = smoothstep(.006, .0, abs(m.x - path)) + smoothstep(.005, .0, abs(m.x + path * 1.6 + .006)) * step(.12, y); rock += vec3(1., .30, .06) * flow * step(y, .252) * (1.1 + .5 * sin(y * 90. + t * 1.5)) * smoothstep(.03, .10, y); c = mix(c, rock, in2);
    c += vec3(1., .34, .10) * exp(-length((m - vec2(0., .262)) * vec2(1., 1.2)) * 24.) * (1.3 + .3 * sin(t * 2.1)); float rise = y - .245, wide = .018 + rise * .42, bx = m.x - rise * .75 - rise * rise * .8, smoke = smoothstep(wide, wide * .15, abs(bx + (layers(vec2(m.x * .9 - t * .004, y * .9 - t * .011)) - .5) * .20)) * smoothstep(0., .03, rise); c = mix(c, mix(vec3(.115, .095, .11), vec3(.62, .40, .28), smoothstep(.02, -.06, bx + rise * .1) * .7) + vec3(1., .3, .08) * exp(-rise * 26.) * .6, smoke * .88); } }
  float g = march(o, d, 150.); if (g > 0.){
    vec3 p = o + d * g, n = slope(p.xz, .05 + g * .005); float near = exp(-g * .03), tuft = layers(p.xz * .11), blade = texture2D(uDetail, p.xz * vec2(1.1, .5)).g; n = normalize(n + (texture2D(uDetail, p.xz * .45).bar - .5) * .55 * near);
    vec3 a = mix(vec3(.075, .155, .030), vec3(.32, .38, .085), smoothstep(.32, .68, tuft)) * (.65 + .7 * mix(.5, blade, near)); a = mix(a, vec3(.24, .215, .19) * (.6 + .8 * soft(p.xz * .3)), smoothstep(.62, .74, soft(p.xz * .035 + .6) + (1. - n.y) * .5)); a = mix(a, vec3(.022, .050, .018), smoothstep(.60, .66, soft(p.xz * .028 + .15)) * smoothstep(24., 34., g) * .85);
    float lit = max(dot(n, s), 0.) * shadow(p + n * .08, s) * (.45 + .55 * smoothstep(.35, .6, soft(p.xz * .004 - t * .0012 + .3))); vec3 gc = a * (vec3(4.2, 3.1, 1.9) * lit + vec3(.42, .54, .66) * (.6 + .4 * n.y)) + a * vec3(2.4, 1.9, .7) * pow(max(dot(d, s), 0.), 4.) * lit; c = mix(vec3(.93, .74, .52), gc, exp(-pow(g * .0088, 1.35))); }
  // The nine walk in a line along the crest, dark against the light behind them.
  for (int i = 0; i < 9; i++){ float k = float(i), wx = o.x + 4.6 - k * .92 + sin(t * .03) * 5. + hash13(vec3(k, 7., 1.)) * .3, wz = 15. + sin(wx * .07) * 2.6; vec3 w = vec3(wx, hill(vec2(wx, wz)), wz) - o; float tz = dot(w, f); vec2 z = q - vec2(dot(w, r), dot(w, u)) / tz * 1.3; float tall = (i == 1 ? 1.55 : i == 3 || i == 5 || i == 6 || i == 8 ? .82 : i == 4 ? 1.0 : 1.35) / tz * 1.3, step2 = sin(t * 3.6 + k * 1.7); z.y -= abs(step2) * tall * .02; float v = z.y / tall, h = z.x / tall;
    if (abs(h) < .8 && v > -.2 && v < 1.5){ float cloak = abs(h + .02) - mix(.17, .075, smoothstep(0., .8, v)); float legs = min(abs(h - step2 * .10 * (1. - v * 2.)) , abs(h + step2 * .10 * (1. - v * 2.))) - .045; float d2 = v < .24 ? legs : max(cloak, v - .82); d2 = min(d2, length(vec2(h, v - .90)) - .085); if (i == 1){ d2 = min(d2, max(abs(h) - (1.22 - v) * .27, abs(v - 1.09) - .13)); d2 = min(d2, max(abs(h - .27) - .015, abs(v - .62) - .62)); } if (i == 2 || i == 7) d2 = min(d2, max(abs(h + .13 - v * .1) - .016, abs(v - .8) - .33)); vec3 cc = vec3(.055, .045, .042) + vec3(1., .66, .34) * smoothstep(.02, -.10, h) * .32 * step(-.05, -d2 + .03); c = mix(c, cc, smoothstep(.02, -.01, d2) * step(-.03, v)); } }
  c = max(c, 0.); return mix(c, c * c * 1.25, .45) * .98;
}`;

export class Films {
  readonly texture: THREE.Texture;
  private target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private films: THREE.ShaderMaterial[];
  private turn = 0;
  private odd = false;

  constructor(private ground: Ground) {
    const wide = ground.high ? 2048 : 1024;
    this.target = new THREE.WebGLRenderTarget(wide, wide / 2, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      anisotropy: ground.high ? 8 : 2,
    });
    this.texture = this.target.texture;
    const { uTime, uDetail } = ground.uniforms;
    this.films = [HOLE, DUNES, ICE, ROAD].map(
      (film) =>
        new THREE.ShaderMaterial({
          uniforms: { uTime, uDetail },
          vertexShader: VERTEX,
          fragmentShader: NOISE + START + film + END,
          depthTest: false,
          depthWrite: false,
        }),
    );
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.films[0]);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }
  /** Draw the next moment of one film. */
  show(renderer: THREE.WebGLRenderer, i: number) {
    const { target } = this,
      w = target.width / 2,
      h = target.height / 2,
      auto = renderer.autoClear;
    target.viewport.set((i % 2) * w, Math.floor(i / 2) * h, w, h);
    target.scissor.copy(target.viewport);
    target.scissorTest = true;
    this.quad.material = this.films[i];
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
    renderer.autoClear = auto;
  }
  /** Once a frame. seen: how much each screen matters to the picture now, or 0 when it can't be seen. */
  run(renderer: THREE.WebGLRenderer, seen: number[]) {
    this.odd = !this.odd;
    if (!this.ground.high && this.odd) return;
    // Those in sight take turns. The others wait.
    for (let k = 0; k < FILMS; k++) {
      this.turn = (this.turn + 1) % FILMS;
      if (seen[this.turn]) return this.show(renderer, this.turn);
    }
  }
  dispose() {
    this.target.dispose();
    this.quad.geometry.dispose();
    for (const f of this.films) f.dispose();
  }
}
