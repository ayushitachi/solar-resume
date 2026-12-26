// What the sea of Srishti does where it is not a surface: it falls into the abyss, hangs in the air as mist and spray, and
// gathers into drops. The three heavy worlds are here too.

import { ABYSS } from './ocean';
const f1 = (n: number) => n.toFixed(1),
  MID = `vec2(${f1(ABYSS.x)}, ${f1(ABYSS.z)})`;
/** How far down the mist at the bottom lies. */
const FLOOR = -168;

/** The falls. position.x goes round, and position.y goes down. */
export const FALLS = {
  vertex: /* glsl */ `
varying vec3 vW, vN; varying vec2 vQ;
vec3 pour(float a, float t){ // it leaves the edge as one sheet, then parts into ropes that swing out and in
  float run = sqrt(max(t, 0.)) * 5. - uTime * .30, rope = vnoise(vec3(cos(a) * 9., sin(a) * 9., run)) * .6 + vnoise(vec3(cos(a) * 27., sin(a) * 27., run * 1.7)) * .4;
  float r = ${f1(ABYSS.r + 0.4)} - 17. * (1. - exp(-t * 9.)) - 15. * t + (rope - .5) * 9. * smoothstep(.02, .35, t); return vec3(${f1(ABYSS.x)} + cos(a) * r, -11. - 1.5 * smoothstep(0., .02, t) - 200. * pow(max(t, 0.), 1.3), ${f1(ABYSS.z)} + sin(a) * r);
}
void main(){ float a = position.x, t = position.y; vQ = vec2(a, t); vW = pour(a, t); vec3 u = pour(a + .012, t) - vW, v = pour(a, t + .012) - vW; vN = normalize(cross(u, v) + 1e-5); if (dot(vN.xz, vec2(cos(a), sin(a))) > 0.) vN = -vN; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `
varying vec3 vW, vN; varying vec2 vQ;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; float t = max(vQ.y, 0.), run = sqrt(t) * 1.15 - uTime * .085, a = vQ.x / 6.28318;
  vec4 s1 = texture2D(uDetail, vec2(a * 22., run * .55)), s2 = texture2D(uDetail, vec2(a * 61., run * 1.25 + .3)), s3 = texture2D(uDetail, vec2(a * 9., run * .3 + .6)); float s = s1.r * .45 + s2.r * .30 + s3.r * .25;
  vec3 n = normalize(vN + vec3((s1.b - .5) * -sin(vQ.x), s1.a - .5, (s1.b - .5) * cos(vQ.x)) * 1.5); if (dot(n, rd) > 0.) n = -n;
  float white = smoothstep(.60 - .34 * smoothstep(0., .30, t), .86 - .26 * smoothstep(0., .3, t), s), sun = max(dot(n, uSunDir), 0.), wall = smoothstep(-.1, .9, -dot(normalize(vW.xz - ${MID}), normalize(uSunDir.xz))) * smoothstep(.36, .0, t); // the Sun reaches the top of the far side only
  vec3 r = reflect(rd, n); r.y = abs(r.y); vec3 sheet = vec3(.010, .042, .050) + vec3(.05, .15, .13) * (1. - t) * s3.r * (.3 + .7 * wall) + haze(normalize(r)) * (.05 + .5 * pow(max(1. + dot(n, rd), 0.), 4.)), foam = vec3(.60, .65, .66) * (ambient(n) * (.85 - .5 * t) + SUNC * (.20 + .8 * sun) * wall);
  vec3 c = mix(sheet, foam, white * .92); vec3 low = vec3(1., .47, .17); c += low * (.06 + .55 * white) * smoothstep(.30, 1., t) * .55; // lit from under
  vec3 mist = mix(haze(vec3(rd.x, .06, rd.z)) * .55, low * .62, smoothstep(.35, 1., t)); c = mix(c, mist, smoothstep(.22, 1., t + (s3.g - .5) * .15) * .90);
  gl_FragColor = clean(mix(c, veil(c, rd, dist, 20.), .75));
}`,
};
/** The bottom: a slow whirl of mist with light under it. */
export const WELL = {
  vertex: /* glsl */ `varying vec3 vW; varying vec2 vQ; void main(){ vQ = position.xz; vW = vec3(${f1(ABYSS.x)} + position.x * 64., ${f1(FLOOR)}, ${f1(ABYSS.z)} + position.z * 64.); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec3 vW; varying vec2 vQ; void main(){ vec3 to = vW - cameraPosition; float dist = length(to), r = length(vQ), a = atan(vQ.y, vQ.x) + 2.6 * log(r + .12) + uTime * .05; vec2 q = vec2(cos(a), sin(a)) * r; float s = texture2D(uDetail, q * .42 + uTime * .004).r * .6 + texture2D(uDetail, q * 1.1 - uTime * .006).r * .4; vec3 c = mix(vec3(1., .50, .19) * (.55 + 1.7 * exp(-r * r * 5.)), vec3(.34, .24, .20), smoothstep(.30, .75, s) * .6); gl_FragColor = clean(mix(c, veil(c, to / dist, dist, vW.y), .7)); }`,
};

/**
 * Mist, drawn as soft cards that face the camera. aS: kind, and three numbers of its own.
 * 0 stands over the abyss, 1 blows off the crest of the great wave, and 2 rises where a whale lands.
 */
export const MIST = {
  vertex: /* glsl */ `
attribute vec4 aS; uniform vec4 uWhale[4]; varying vec2 vQ; varying vec3 vW; varying float vA, vSeed, vLow;
void main(){
  vec3 at; float size, t, a = aS.y * 6.28318; vQ = position.xy; vSeed = aS.w; vLow = 0.;
  if (aS.x < .5){ t = fract(uTime * (.016 + .012 * aS.z) + aS.w * 7.); float r = mix(68., 38., aS.z); at = vec3(${f1(ABYSS.x)} + cos(a) * r, mix(-62., 26. + 40. * aS.z, t), ${f1(ABYSS.z)} + sin(a) * r); at.xz += WIND * t * 22.; size = mix(20., 46., t); vA = smoothstep(0., .22, t) * smoothstep(1., .45, t) * .20; vLow = smoothstep(.35, 0., t); }
  else if (aS.x < 1.5){ t = fract(uTime * .05 + aS.w * 5.); a = 1.25 + (aS.y - .5) * 1.7; float k = uTime * .016; at.xz = vec2(sin(a), -cos(a)) * (690. + 46. * sin(a * 3. + 1. - k) + 16. * sin(a * 11. + k * 5.)); at.y = giant(at.xz).x + 2. + 16. * t - 14. * t * t; at.xz += vec2(sin(a), -cos(a)) * t * 60.; size = mix(16., 46., t) * (.7 + .6 * aS.z); vA = smoothstep(0., .1, t) * smoothstep(1., .3, t) * .55 * smoothstep(50., 95., at.y); }
  else { vec4 w = uWhale[int(aS.y * 3.99)]; t = clamp(w.z * (.7 + .6 * aS.z), 0., 1.); a = aS.w * 40.; at = vec3(w.x + cos(a) * w.w * (.2 + .5 * t), tide(w.xy) + w.w * (.10 + 1.1 * t * (1. - t) * (.5 + aS.z)), w.y + sin(a) * w.w * (.2 + .5 * t)); size = w.w * (.20 + .45 * t); vA = step(.001, t) * smoothstep(0., .06, t) * pow(1. - t, 1.5) * .8; }
  vec3 to = normalize(at - cameraPosition), x = normalize(cross(to, vec3(0., 1., 0.))), y = cross(x, to); vW = at + (x * position.x + y * position.y) * size; vA *= smoothstep(4., 26., distance(at, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); if (vA < .004) gl_Position = vec4(2., 2., 2., 1.);
}`,
  fragment: /* glsl */ `
varying vec2 vQ; varying vec3 vW; varying float vA, vSeed, vLow;
void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist; float r = length(vQ), turn = vSeed * 40. + uTime * .03 * (vSeed - .5); vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vQ; float s = texture2D(uDetail, q * .21 + vSeed * 3. + uTime * .004).r * .65 + texture2D(uDetail, q * .52 - uTime * .007).r * .35, a = smoothstep(1., .15, r) * smoothstep(.22, .82, s + .28 * (1. - r)) * vA;
  float gold = pow(max(dot(rd, uSunDir), 0.), 5.); vec3 c = ambient(vec3(0., .6, 0.)) * .72 + SUNC * (.045 + .30 * gold) + vec3(1., .46, .17) * vLow * .35; c = veil(c, rd, dist, vW.y); gl_FragColor = vec4(clean(c).rgb * a, a); }`,
};
/** Spray thrown up by the bow, and specks torn off the waves by the wind. */
export const SPRAY = {
  vertex: /* glsl */ `
attribute vec4 aS; uniform float uPx; uniform vec4 uShip; uniform float uGo; varying float vA; varying vec3 vC;
void main(){
  vec3 at; float size, s = sin(uShip.w), c = cos(uShip.w); vec2 go = vec2(s, c), side = vec2(c, -s);
  if (aS.x < .55){ // from the bow, to either side, and left behind
    float t = fract(uTime * (.75 + .5 * aS.y) + aS.w * 13.), way = aS.z < .5 ? -1. : 1., big = .4 + aS.w; vec2 p = uShip.xz + go * (9.6 - 4. * aS.y - uGo * 27. * t) + side * way * (1.1 + aS.y * 1.4 + (2.4 + 5. * aS.w) * t * (.4 + uGo)); at = vec3(p.x, uShip.y + .1 + (4.5 * uGo * big) * t - 5.2 * t * t, p.y); size = .10 + .16 * aS.w + .22 * t; vA = smoothstep(.25, .8, uGo) * (1. - t) * .75;
  } else { vec2 p = aS.yz * 90. + WIND * uTime * (9. + 9. * aS.w); p = mod(p - cameraPosition.xz + 45., 90.) - 45. + cameraPosition.xz; float k = fract(uTime * .31 + aS.w * 9.); vec3 w = sea(p, .5); at = vec3(p.x, w.x + .1 + k * 1.7, p.y); size = .055 + .05 * aS.w; vA = (1. - k) * smoothstep(.6, 2.4, w.x) * .5; }
  vec4 m = viewMatrix * vec4(at, 1.); float px = uPx * projectionMatrix[1][1] * size * 2. / -m.z; vC = ambient(vec3(0., 1., 0.)) * .9 + SUNC * (.10 + .5 * pow(max(dot(normalize(at - cameraPosition), uSunDir), 0.), 4.)); gl_Position = projectionMatrix * m; gl_PointSize = clamp(px, 1.5, 46.); vA *= min(1., px / 1.5) * exp(m.z * .010) * smoothstep(.5, 3., -m.z);
}`,
  fragment: /* glsl */ `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2., a = vA * smoothstep(1., .15, d); gl_FragColor = vec4(vC * a, a); }`,
};

/** The skin of a great drop: clear in the middle, dark where you look through its edge, with the sky sliding over it. */
export const DROP = {
  vertex: /* glsl */ `uniform float uTone; varying vec3 vN, vW, vP; void main(){ vec3 k = position; float w = uTime * .8 + uTone * 9.; float low = smoothstep(-.2, -1., k.y); vec3 q = k * (1. + sin(k.y * 3. + w) * .022 + sin(k.x * 4. - w * 1.2) * .016 + sin(k.z * 5. + w * .7) * .012); q.y -= low * low * .16; vN = normalize(normal + vec3(cos(k.x * 4. - w * 1.2) * .07, -cos(k.y * 3. + w) * .07, cos(k.z * 5. + w * .7) * .06)); vP = k; vec4 a = modelMatrix * vec4(q, 1.); vW = a.xyz; gl_Position = projectionMatrix * viewMatrix * a; }`,
  fragment: /* glsl */ `uniform float uTone; varying vec3 vN, vW, vP; void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); vec4 run = texture2D(uDetail, vec2(atan(vP.z, vP.x) * .95, vP.y * .30 + uTime * .010)); n = normalize(n + vec3(run.b - .5, 0., run.a - .5) * .16);
  float d = min(max(dot(n, -rd), 0.), 1.), fr = pow(1. - d, 4.), edge = pow(1. - d, 2.2); vec3 r = reflect(rd, n); r.y = r.y * .5 + .5 * abs(r.y); r = normalize(r); vec3 back = refract(rd, n, .752);
  vec3 c = haze(vec3(r.x, max(r.y, 0.), r.z)) * (.05 + 1.05 * fr) + vec3(.016, .052, .058) * edge; // sky on the outside, sea in the glass
  c += haze(normalize(vec3(-back.x, .12 - back.y * .9, -back.z))) * edge * (1. - fr) * .34; // the horizon behind it, upside down
  c += SUNC * (pow(max(dot(reflect(rd, n), uSunDir), 0.), 420.) * 5. + pow(max(dot(back, uSunDir), 0.), 26.) * .16 + pow(max(dot(reflect(back, -n), uSunDir), 0.), 60.) * .25); c += vec3(1., .72, .46) * pow(max(-dot(n, uSunDir), 0.), 7.) * .22 * (.6 + .8 * run.r); // light gathers on the far side
  float a = clamp(.035 + edge * .30 + fr * .60, 0., 1.), far = clamp(1. - exp(-pow(max(dist * uFog, 0.), 1.25)), 0., 1.); gl_FragColor = vec4(clean(mix(c, haze(rd) * a, far)).rgb, a); }`,
};
/** Small drops that go up from the abyss without end, and a thread of them that feeds each great drop. aS: where, and three numbers of its own. */
export const RISING = {
  vertex: /* glsl */ `attribute vec4 aS, aO; varying vec3 vN, vW; varying float vA; void main(){ float t = fract(uTime * (.012 + .016 * aS.z) + aS.w * 7.), thread = step(.5, aO.w), w = uTime * 2. + aS.w * 40.; vec3 at = vec3(aO.x, mix(-70., 170., t), aO.z); if (thread > .5){ t = fract(uTime * .035 + aS.w); vec2 from = normalize(aO.xz - ${MID}) * 66. + ${MID}; at = vec3(mix(from.x, aO.x, smoothstep(0., .75, t)), mix(-24., aO.y - 13.5, t) + 0., mix(from.y, aO.z, smoothstep(0., .75, t))); at.xz += vec2(sin(t * 21. + aS.y * 9.), cos(t * 17. + aS.z * 9.)) * 1.1 * (1. - t); }
  float size = aS.x * smoothstep(0., .1, t) * smoothstep(1., .9, t); vec3 k = position * (1. + .10 * sin(position.y * 4. + w)); k.y *= 1. + .14 * sin(w * .7); vN = normal; vW = at + k * size; vA = t; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
  fragment: /* glsl */ `varying vec3 vN, vW; varying float vA; void main(){ vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); float d = min(max(dot(n, -rd), 0.), 1.), fr = .03 + .97 * pow(1. - d, 4.); vec3 t = refract(rd, n, .752), r = reflect(rd, n); r.y = abs(r.y); vec3 c = mix(haze(normalize(vec3(-t.x, .14 - t.y, -t.z))) * .85, haze(normalize(r)), fr) * mix(.55, 1., d); c += SUNC * (pow(max(dot(reflect(rd, n), uSunDir), 0.), 160.) * 3. + pow(max(dot(t, uSunDir), 0.), 20.) * .25); gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};

/** The heavy worlds: one that everything circles, one that swallows light, and one with land on it. */
export const HEAVY_WORLD = {
  vertex: /* glsl */ `uniform float uTone; varying vec3 vN, vW, vP; void main(){ float a = uTime * .06, c = cos(a), s = sin(a); vP = position; vP.xz = mat2(c, s, -s, c) * vP.xz; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: /* glsl */ `uniform float uTone; varying vec3 vN, vW, vP; void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN), p = normalize(vP), c; float sun = smoothstep(-.12, 1., dot(n, uSunDir)), up = max(dot(n, -rd), 0.), rim = pow(1. - min(up, 1.), 3.);
  if (uTone < .5){ float swirl = fbm(vec3(p.x * 2., p.y * 5., p.z * 2.)) - .5, y = p.y * 1.0 + swirl * .10 * (1. - p.y * p.y), band = texture2D(uDetail, vec2(.31, y * .55)).r * .6 + texture2D(uDetail, vec2(.77, y * 1.7)).r * .4, fine = fbm(vec3(p.x * 5., y * 34., p.z * 5.)); vec3 a = mix(vec3(.30, .13, .070), vec3(.80, .56, .36), smoothstep(.22, .72, band)); a = mix(a, vec3(.86, .74, .60), smoothstep(.55, .75, fine) * .35); vec2 e = vec2(atan(p.z, p.x) - .6, (p.y + .30) * 2.6); a = mix(a, vec3(.52, .17, .08), smoothstep(.42, .26, length(e))); c = a * (SUNC * sun * .62 + ambient(n) * .8) + vec3(1., .60, .34) * rim * (.12 + .7 * sun); }
  else if (uTone < 1.5){ float ring = smoothstep(.40, .12, up) * smoothstep(.0, .10, up); c = vec3(1., .60, .28) * (pow(ring, 2.) * 5. + ring * .25); } // nothing comes back but the light that goes round it
  else { float l = fbm(p * 2.3 + 5.) + .10 * (fbm(p * 9.) - .5), land2 = smoothstep(.500, .520, l), high = smoothstep(.55, .74, l), ice = smoothstep(.80, .90, abs(p.y) + .10 * l); vec3 a = mix(mix(vec3(.010, .050, .095), vec3(.020, .13, .16), smoothstep(.42, .50, l)), mix(vec3(.075, .13, .050), vec3(.33, .26, .17), high), land2); a = mix(a, vec3(.82, .86, .90), ice); float cloud = smoothstep(.50, .72, fbm(p * vec3(3., 5., 3.) + vec3(uTime * .012, 9., fbm(p * 4.) * 1.5))); a = mix(a, vec3(.85), cloud * .9); c = a * (SUNC * sun * .62 + ambient(n) * .55) + SUNC * pow(max(dot(reflect(rd, n), uSunDir), 0.), 40.) * (1. - land2) * (1. - cloud) * .5 + vec3(.36, .62, .86) * rim * (.12 + .75 * sun); float night = smoothstep(.12, .0, sun) * land2; c += vec3(1., .55, .22) * step(.80, vnoise(p * 60.)) * night * .9; }
  gl_FragColor = clean(veil(c, rd, dist, vW.y)); }`,
};
/** Light on its way into the second one, turning faster the closer it is. */
export const DISK = {
  vertex: /* glsl */ `varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: /* glsl */ `varying vec2 vQ; varying vec3 vW; void main(){ vec3 to = vW - cameraPosition; float dist = length(to), r = length(vQ), k = (r - 1.25) / 1.45, a = atan(vQ.y, vQ.x), turn = a + 2.2 / (r * r) * 2. - uTime * 1.1 / (r * sqrt(r)); float s = texture2D(uDetail, vec2(cos(turn), sin(turn)) * r * .16).r * .55 + texture2D(uDetail, vec2(r * 1.1, .3)).r * .45; vec3 c = mix(vec3(1., .80, .55) * 3.4, vec3(.95, .30, .10) * .8, smoothstep(0., .8, k)) * smoothstep(.18, .75, s) * smoothstep(0., .07, k) * smoothstep(1., .45, k); c *= 1. + .55 * sin(a + 1.); float f = exp(-pow(dist * uFog, 1.25)); gl_FragColor = vec4(clean(c * f).rgb, clamp(smoothstep(0., .07, k) * smoothstep(1., .5, k) * .55, 0., 1.)); }`,
};
