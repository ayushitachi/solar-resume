// The dragon of Eiga. Its body is sculpted (tools/sculpt/worlds/eiga.mjs), and is bent here along its neck and tail. The
// wings are worked out from their bones: an arm, four long fingers, and skin that hangs between them and fills with each
// beat. When the visitor gets off it lands, folds its wings and waits.
import * as THREE from 'three';
import { shape } from './figure';
import type { Ground } from './ground';
import { V } from './models';
import type { Realm } from './realm';
import { type Going, Ride } from './ride';

const SIZE = 7.4; // metres to one unit of the model
const HIGH = 13; // how far it flies above what is below
const LEAST = 20; // it never flies lower than this
const FEET = 0.425;
const SADDLE = V(0, 0.2, 0.13);

/** How the whole animal sits in the world, and the bends that every part of it follows. */
const PLACE = /* glsl */ `
uniform vec3 uAt; uniform mat3 uTurned; uniform vec4 uHead, uTail; uniform float uTuck;
/** Bend everything beyond the shoulders or the hips. uHead: neck to the side and up, jaw, head to the side. */
void bend(inout vec3 p, inout vec3 n, float s, float l, vec2 a, float way){
  if (s <= 0.) return; float t = min(s / l, 1.15); vec2 b = a * t, r = vec2(p.x, p.y), c = cos(b), d = sin(b);
  // Where the middle line has gone by here, and which way it points.
  vec3 mid = vec3(b.x * .5 * (1. - b.x * b.x * .083), b.y * .5 * (1. - b.y * b.y * .083), way * (1. - dot(b, b) / 6.)) * s, go = normalize(vec3(d.x * c.y, d.y, way * c.x * c.y)), side = normalize(vec3(c.x, 0., -way * d.x)), up = normalize(cross(go, side) * way);
  p = vec3(0., 0., p.z - way * s) + mid + side * r.x + up * r.y; n = side * n.x + up * n.y + go * way * n.z;
}
void hinge(inout vec3 p, inout vec3 n, vec3 o, float a){ float c = cos(a), s = sin(a); p -= o; p.yz = vec2(c * p.y + s * p.z, c * p.z - s * p.y); p += o; n.yz = vec2(c * n.y + s * n.z, c * n.z - s * n.y); }
`;
const SHADE = /* glsl */ `
/** Rows of scales, each lapping over the one behind it. x: height. y: how far into the gap between them. */
vec2 scales(vec2 q){
  q.y += mod(floor(q.x), 1.); vec2 best = vec2(-1., 1.); float row = floor(q.y);
  for (int k = 1; k >= -1; k--){ float j = row + float(k); vec2 f = vec2(fract(q.x + mod(j, 2.) * .5) - .5, q.y - j); float r = length(vec2(f.x * 1.75, (f.y - .30) * .92)); if (r < 1. && f.y > -.65){ float h = (1. - r * r) * .55 + .50 * smoothstep(1.3, -.6, f.y) + .10 * (1. - smoothstep(.0, .10, abs(f.x))); return vec2(h, smoothstep(.72, 1., r)); } }
  return vec2(0., 1.);
}
/** Films and stars, as a dull polish shows them. */
vec3 shine(vec3 w, vec3 r, float lod){ vec4 s = seen(w, r, lod); vec3 b = r.y > 0. ? haze(r) + vec3(.05, .08, .13) * pow(max(dot(r, EARTH), 0.), 5.) : DUST * SUNC * .18; return mix(b, s.rgb * 1.3, s.a); }
`;
const BODY = {
  vertex: /* glsl */ `
${PLACE}
attribute vec4 aN, aJ, aLa, aLb; varying vec3 vN, vW, vP; varying vec4 vLa, vLb; varying vec3 vLine; varying float vOpen;
const vec3 LINE[13] = vec3[13](vec3(-2.45, .02, .012), vec3(-2.1, 0., .022), vec3(-1.6, -.015, .042), vec3(-1.1, -.01, .068), vec3(-.7, 0., .1), vec3(-.4, -.005, .135), vec3(-.1, -.012, .15), vec3(.2, -.005, .17), vec3(.42, .045, .13), vec3(.6, .13, .086), vec3(.8, .23, .066), vec3(.98, .295, .06), vec3(1.12, .31, .058));
void pose(float bone, inout vec3 p, inout vec3 n){
  if (bone > .5 && bone < 8.5){ // legs hang back in flight, and stand when it has landed
    float i = mod(bone - 1., 4.), side = mod(i, 2.) < .5 ? 1. : -1., fore = step(i, 1.5), sway = .06 * sin(uTime * 1.7 + bone * 2.) * uTuck; vec3 hip = vec3(side * .12, -.05, fore > .5 ? .31 : -.36), knee = fore > .5 ? vec3(side * .165, -.20, .23) : vec3(side * .18, -.19, -.23); float a = (fore > .5 ? -.75 : -1.05) * uTuck + sway, b = (fore > .5 ? -1.45 : -.85) * uTuck + sway * 2.;
    if (bone > 4.5){ vec3 k = knee, z = vec3(0.); hinge(k, z, hip, a); hinge(p, n, knee, b); p += k - knee; } else hinge(p, n, hip, a); p.x -= side * .035 * uTuck * smoothstep(-.05, -.3, p.y); return; }
  if (bone > 8.5) hinge(p, n, vec3(0., .255, 1.12), -uHead.z);
}
void main(){
  vec3 rest = position * SPAN, p = rest, n = aN.xyz, p2 = rest, n2 = n; pose(floor(aJ.x * 255. + .5), p, n); if (aJ.z < .996){ pose(floor(aJ.y * 255. + .5), p2, n2); p = mix(p2, p, aJ.z); n = mix(n2, n, aJ.z); }
  float breath = 1. + .022 * sin(uTime * 1.4) * smoothstep(.45, .1, abs(p.z - .1)); p.xy *= breath;
  if (p.z > 1.0){ vec3 c = vec3(0., .30, 1.0); float a = uHead.w * smoothstep(1.0, 1.12, p.z), k = cos(a), l = sin(a); p -= c; p.xz = vec2(k * p.x + l * p.z, k * p.z - l * p.x); n.xz = vec2(k * n.x + l * n.z, k * n.z - l * n.x); p += c; }
  bend(p, n, p.z - .40, .72, uHead.xy, 1.);
  float s = -.42 - p.z; if (s > 0.){ float t = s / 2.1; p.x += t * t * uTail.w * sin(s * 2.7 - uTail.z); p.y += t * t * uTail.w * .7 * sin(s * 2.1 - uTail.z * .73 + 1.); bend(p, n, s, 2.1, uTail.xy, -1.); }
  int i = 1; for (int k = 1; k < 12; k++) if (LINE[k].x < rest.z) i = k + 1; vec3 a = LINE[i - 1], b = LINE[i]; float f = clamp((rest.z - a.x) / (b.x - a.x), 0., 1.); vLine = vec3(mix(a.yz, b.yz, f), aJ.x * 255. > .5 && aJ.x * 255. < 8.6 ? 1. : 0.);
  vN = uTurned * n; vP = rest; vLa = aLa; vLb = aLb; vOpen = aN.w; vW = uAt + uTurned * p * BIG; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `
varying vec3 vN, vW, vP; varying vec4 vLa, vLb; varying vec3 vLine; varying float vOpen;
${SHADE}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > .25) n = -n; vec4 la = clamp(vLa, 0., 1.); vec2 lb = clamp(vLb.xy, 0., 1.); float hide = max(1. - la.x - la.y - la.z - la.w - lb.x - lb.y, 0.), near = exp(-dist * .012), px = dist * .0011;
  // Scales run in rows round the body, larger along the back.
  float around = atan(vP.x, vP.y - vLine.x), head = smoothstep(1.02, 1.1, vP.z); vec2 q = vLine.z > .5 ? vec2((abs(vP.x) - vP.z) * 32., -vP.y * 26.) : vec2(around * 4.14, vP.z * mix(19., 30., smoothstep(.45, .7, abs(vP.z)))); q = mix(q, vec2((abs(vP.x) + vP.y * .55) * 74., vP.z * 58.), head);
  float e = .06, fade = smoothstep(.10, .02, px); vec2 h = scales(q), hx = scales(q + vec2(e, 0.)), hy = scales(q + vec2(0., e)); vec3 ahead = normalize(uTurnedZ), across = normalize(cross(vN, ahead) + 1e-4), al = cross(across, normalize(vN)); vec3 tip = across * (hx.x - h.x) / e + al * (hy.x - h.x) / e; if (vLine.z > .5) tip *= .5;
  vec4 d = texture2D(uDetail, vP.zy * 9. + vP.x * 5.), d2 = texture2D(uDetail, vP.xz * 1.7 + vP.y); n = normalize(n - tip * hide * mix(.26, .13, head) * fade * near + (vec3(d.b, d.a, d.g) - .5) * .35 * near * (1. - lb.y));
  float back = smoothstep(-.4, .9, cos(around)), gap = mix(.35, h.y, fade); vec3 a = mix(vec3(.088, .090, .098), vec3(.026, .027, .032), back * (.75 + .5 * (d2.r - .5))); a *= .70 + .55 * mix(.5, h.x, fade); a *= 1. - .68 * gap * fade; a *= .82 + .36 * d.g; a = a * hide + vec3(.21, .19, .165) * la.x * (.55 + .6 * d.r) + vec3(.045, .030, .022) * la.y * (.7 + .6 * d.g) + vec3(.35) * la.z + vec3(.135, .130, .125) * la.w * (.72 + .5 * d.r);
  float open = clamp(vOpen, 0., 1.), lit = max(dot(n, uSunDir), 0.) * sunlit(vW, n, dist), graze = pow(max(1. + dot(n, rd), 0.), 4.); vec3 r = reflect(rd, n);
  vec3 c = a * (SUNC * lit + ambient(n) * 1.25 * (.25 + .75 * open)); float gloss = hide * (.17 + .20 * h.x) * (1. - gap) + la.x * .10 + la.z * .5 + la.y * .05; c += (shine(vW, r, 4.) * (gloss + graze * .30) + SUNC * lit * gloss * 1.3 * pow(max(dot(r, uSunDir), 0.), 22.)) * open;
  c = mix(c, vec3(1., .62, .20) * 2.6, lb.y); gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`.replace('uTurnedZ', 'uTurned[2]'),
};
/** Bones of one wing: shoulder, elbow, wrist, the ends of four fingers, and where the skin meets the hip. */
const WING = {
  vertex: /* glsl */ `
${PLACE}
uniform vec3 uWing[16]; uniform float uFill; attribute vec2 aK; varying vec3 vN, vW; varying vec4 vQ; varying float vKind;
vec3 finger(int o, int i, float u){ vec3 w = uWing[o + 2], t = uWing[o + 3 + i], d = t - w; return w + d * u + vec3(0., .16, 0.) * length(d) * u * (1. - u); } // they bow upward
vec3 arm(int o, float v){ vec3 s = uWing[o], e = uWing[o + 1], w = uWing[o + 2]; return v < .5 ? mix(w, e, v * 2.) : mix(e, s, v * 2. - 1.); }
vec3 skin(int o, float kind, int i, float u, float v){
  float pull = 4. * v * (1. - v);
  if (kind < .5){ float s = u * (1. - .24 * pull); vec3 p = mix(finger(o, i, s), finger(o, i + 1, s), v); return p + vec3(0., uFill * pull * u * .55 * length(finger(o, i, u) - finger(o, i + 1, u)), 0.); }
  if (kind < 1.5){ vec3 a = arm(o, v), t = mix(uWing[o + 6], uWing[o + 7], v); t = mix(t, a, .27 * pull); vec3 p = mix(a, t, u); p += (finger(o, 3, u) - mix(uWing[o + 2], uWing[o + 6], u)) * (1. - v); return p + vec3(0., uFill * pull * sin(u * 3.1416) * .16 + uFill * pull * u * .10, 0.); }
  vec3 a = arm(o, v), f = mix(uWing[o + 2], uWing[o] + vec3(0., 0., .10), v); return mix(a, mix(f, a, .18 * pull), u); // the small one ahead of the elbow
}
void main(){
  int o = position.x > 0. ? 0 : 8, i = int(aK.y + .5); float kind = aK.x, u = position.y, v = position.z; vec3 p, n; vQ = vec4(u, v, aK.y, position.x); vKind = kind;
  if (kind < 2.5){ p = skin(o, kind, i, u, v); float e = .02; vec3 a = skin(o, kind, i, u + e, v) - p, b = skin(o, kind, i, u, v + e) - p; if (dot(a, a) < 1e-8) a = skin(o, kind, i, u + e, v + .3) - p; if (dot(b, b) < 1e-8) b = skin(o, kind, i, u + .1, v + e) - skin(o, kind, i, u + .1, v); n = cross(a, b); n = dot(n, n) > 1e-14 ? normalize(n) : vec3(0., 1., 0.); if (n.y < 0.) n = -n; }
  else { // a bone: v goes round it
    float t = u, r; vec3 q; if (kind < 3.5){ p = finger(o, i, t); q = finger(o, i, t + .02); r = mix(.020, .0045, t) * (1. + .5 * exp(-square(t * 24.)) + .35 * exp(-square((t - .42) * 26.))); } else { p = i == 0 ? mix(uWing[o], uWing[o + 1], t) : mix(uWing[o + 1], uWing[o + 2], t); q = p + (i == 0 ? uWing[o + 1] - uWing[o] : uWing[o + 2] - uWing[o + 1]) * .02; r = i == 0 ? mix(.070, .036, smoothstep(0., .9, t)) + .012 * sin(t * 3.14) : mix(.036, .024, t) + .012 * sin(min(t * 1.6, 1.) * 3.14); }
    vec3 go = normalize(q - p), side = normalize(cross(go, vec3(0., 1., .01))), up = cross(side, go); float a = v * 6.28318; n = side * cos(a) + up * sin(a); p += n * r; }
  vN = uTurned * n; vW = uAt + uTurned * p * BIG; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `
varying vec3 vN, vW; varying vec4 vQ; varying float vKind;
${SHADE}
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; float near = exp(-dist * .012), sun = sunlit(vW, n, dist); vec3 r = reflect(rd, n), c;
  if (vKind > 2.5){ vec4 d = texture2D(uDetail, vec2(vQ.y * 2., vQ.x * 7.)); n = normalize(n + (vec3(d.b, d.a, d.g) - .5) * .5 * near); vec3 a = vec3(.10, .102, .112) * (.7 + .6 * d.r); float lit = max(dot(n, uSunDir), 0.) * sun; c = a * (SUNC * lit + ambient(n)) + shine(vW, r, 4.) * .10 + SUNC * lit * .14 * pow(max(dot(r, uSunDir), 0.), 20.); }
  else { // skin, thin enough for light to come through, with veins that branch out from the bones
    float u = vQ.x, v = vQ.y, edge = min(v, 1. - v); vec2 q = vec2(v * 1.3 + vQ.z * .37, u * .55); vec4 d = texture2D(uDetail, q), d2 = texture2D(uDetail, q * vec2(3.1, 2.3)), d3 = texture2D(uDetail, q * 9.); float bow = v + (d.r - .5) * .10, vein = smoothstep(.055, .0, abs(fract(bow * 5. + u * (v < .5 ? 1.4 : -1.4) + (d2.r - .5) * .5) - .5)) * .6 + smoothstep(.10, .0, abs(d2.r - .5)) * .35, fold = sin(v * 40. + d.r * 9.) * smoothstep(.1, .5, u) * .5;
    n = normalize(n + ((d2.b - .5) * .5 + fold * .10) * uTurned[0] + (d2.a - .5) * .5 * uTurned[2] + (d3.b - .5) * .3 * near); float thick = clamp(smoothstep(.12, .0, edge) * .7 + smoothstep(.35, .0, u) * .5 + vein * .6, 0., 1.); if (vKind > 1.5) thick = .6;
    vec3 a = mix(vec3(.135, .130, .135), vec3(.055, .054, .060), thick) * (.75 + .5 * d.r) * (.85 + .3 * d3.g), thin = mix(vec3(.34, .20, .145), vec3(.045, .022, .018), thick) * (.8 + .4 * d.g); float face = dot(n, uSunDir), lit = max(face, 0.) * sun, through = max(-face, 0.) * sunlit(vW, -n, dist);
    c = a * (SUNC * lit + ambient(n)) + thin * (SUNC * through * .85 + ambient(-n) * .8) + shine(vW, r, 5.) * (.03 + .30 * pow(max(1. + dot(n, rd), 0.), 4.)) + SUNC * lit * .05 * pow(max(dot(r, uSunDir), 0.), 12.); }
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`,
};

/** The skin and bones of both wings. Points only say where on the wing they are, and the shader finds the rest. */
function wings(fine: boolean) {
  const p: number[] = [],
    k: number[] = [],
    index: number[] = [],
    patch = (side: number, kind: number, i: number, nu: number, nv: number) => {
      const start = p.length / 3;
      for (let a = 0; a <= nu; a++)
        for (let b = 0; b <= nv; b++) {
          p.push(side, a / nu, b / nv);
          k.push(kind, i);
          if (a < nu && b < nv) {
            const c = start + a * (nv + 1) + b,
              d = c + nv + 1;
            index.push(c, d, c + 1, d, d + 1, c + 1);
          }
        }
    },
    f = fine ? 1 : 0.5;
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++) patch(side, 0, i, 18 * f, 14 * f);
    patch(side, 1, 0, 16 * f, 20 * f);
    patch(side, 2, 0, 4, 12 * f);
    for (let i = 0; i < 4; i++) patch(side, 3, i, 24 * f, 8);
    for (let i = 0; i < 2; i++) patch(side, 4, i, 12 * f, 10);
  }
  const g = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    .setAttribute('aK', new THREE.Float32BufferAttribute(k, 2));
  g.setIndex(index);
  return g;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export class Dragon extends Ride {
  readonly pace = 22;
  readonly rush = 50;
  readonly agile = 1.1;
  readonly back = 20;
  readonly reach = 52;
  readonly stop = 62;
  readonly room = 6;
  override readonly flies = true;
  override readonly leave = true;
  private at = V();
  private turn = 0;
  private pitch = 0;
  private climb = 0;
  private roll = 0;
  /** Where it is in a beat, how hard it beats, and how far its wings are folded. */
  private phase = 0;
  private effort = 0.7;
  private fold = 0;
  private started = false;
  private clock = 0;
  private spin = new THREE.Matrix4();
  private euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private uniforms = {
    uAt: { value: this.at },
    uTurned: { value: new THREE.Matrix3() },
    uHead: { value: new THREE.Vector4() },
    uTail: { value: new THREE.Vector4() },
    uTuck: { value: 1 },
    uFill: { value: 0 },
    uWing: { value: Array.from({ length: 16 }, () => V()) },
  };

  constructor(realm: Realm, ground: Ground, LAND: string) {
    super(realm);
    const { attributes, index, span } = shape(ground.high ? 'eiga-dragon' : 'eiga-dragon-light'),
      body = new THREE.BufferGeometry();
    for (const k in attributes) body.setAttribute(k, attributes[k]);
    body.setIndex(index);
    const uniforms = { ...ground.uniforms, ...this.uniforms };
    for (const [g, s] of [
      [body, BODY],
      [wings(ground.high), WING],
    ] as const) {
      const m = ground.material(
        {
          vertexShader: LAND + s.vertex,
          fragmentShader: LAND + s.fragment.replace(SHADE, `uniform mat3 uTurned;${SHADE}`),
        },
        { side: g === body ? THREE.FrontSide : THREE.DoubleSide },
        { SPAN: span.toFixed(6), BIG: SIZE.toFixed(1) },
      );
      m.uniforms = uniforms;
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      ground.scene.add(mesh);
      ground.shadows?.cast(mesh);
    }
  }
  put(x: number, z: number, turn: number) {
    this.started = false;
    this.climb = this.roll = this.fold = 0;
    this.update(0, { x, z, turn, speed: 0, lean: 0 }, true);
  }
  update(dt: number, go: Going, ridden: boolean) {
    const { realm, at } = this,
      ease = (k: number) => 1 - Math.exp(-dt * k),
      floor = realm.height(at.x, at.z) + FEET * SIZE;
    this.clock += dt;
    let want = floor,
      down = 0; // how nearly it has landed
    if (ridden || !this.started) {
      // Look ahead, so that it is already climbing when a slope arrives.
      let below = LEAST - HIGH;
      for (const d of [0, 14, 30, 50])
        below = Math.max(below, realm.under(go.x + Math.sin(go.turn) * d, go.z + Math.cos(go.turn) * d) - d * 0.12);
      want = below + HIGH;
      if (!this.started) at.y = want;
      this.started = true;
      at.x = go.x;
      at.z = go.z;
      this.turn = go.turn;
    } else down = 1 - Math.min(1, Math.max(0, (at.y - floor) / 7));
    const was = at.y;
    at.y += (want - at.y) * ease(ridden ? (want > at.y ? 1.7 : 0.8) : 1.3);
    if (dt) this.climb += ((at.y - was) / dt - this.climb) * ease(3);
    const lean = ridden ? go.lean : 0,
      speed = ridden ? go.speed : 0;
    this.roll += (lean * 0.6 - this.roll) * ease(2.4);
    this.pitch += (-Math.atan2(this.climb, Math.max(12, speed)) * 0.7 * (1 - down) - this.pitch) * ease(4);
    // It beats hard to climb, to hurry or to hover, and glides the rest of the time.
    const glide = 0.5 + 0.5 * Math.sin(this.clock * 0.37),
      work = Math.max(0.28 + 0.25 * glide, Math.min(1, this.climb * 0.12 + speed / this.rush - 0.1), 0.5 - speed / 14);
    this.effort += (work * (1 - down) - this.effort) * ease(1.6);
    this.phase += dt * 6.283 * (0.34 + 0.34 * this.effort);
    this.fold += ((down > 0.75 ? 1 : 0) - this.fold) * ease(1.7);
    this.bones(lean, down, speed);
    this.euler.set(this.pitch, this.turn, this.roll);
    this.uniforms.uTurned.value.setFromMatrix4(this.spin.makeRotationFromEuler(this.euler));
    // The body sinks a little as the wings come up.
    const heave = Math.sin(this.phase) * this.effort * 0.35;
    at.y -= heave;
    this.seat.copy(SADDLE).multiplyScalar(SIZE).applyEuler(this.euler).add(at);
    this.uniforms.uAt.value = this.seat.clone().sub(V().copy(SADDLE).multiplyScalar(SIZE).applyEuler(this.euler));
    at.y += heave;
    this.seat.y -= 1.12; // from the saddle down to where a rider's feet would be if they stood
  }
  /** Work out where every joint is now. */
  private bones(lean: number, down: number, speed: number) {
    const u = this.uniforms,
      { phase, effort, clock } = this,
      calm = Math.sin(clock * 0.4) * 0.5 + Math.sin(clock * 0.23 + 1) * 0.5,
      ease = (v: THREE.Vector4, x: number, y: number, z: number, w: number) => {
        v.x += (x - v.x) * 0.06;
        v.y += (y - v.y) * 0.06;
        v.z = z;
        v.w += (w - v.w) * 0.06;
      },
      beat = Math.sin(phase - 0.9) * effort;
    ease(
      u.uHead.value,
      lean * 0.55 + calm * mix(0.08, 0.55, down),
      -0.1 - beat * 0.07 + down * (0.35 + 0.18 * Math.sin(clock * 0.31)) - Math.min(0.12, speed * 0.003),
      0.05 + 0.05 * Math.sin(clock * 1.4) + 0.4 * Math.max(0, Math.sin(clock * 0.19)) ** 24,
      lean * 0.3 + calm * mix(0.12, 0.5, down),
    );
    ease(u.uTail.value, -lean * 0.7 + down * 0.5, 0.05 + beat * 0.12 - down * 0.02, clock * 1.6, mix(0.17, 0.05, down));
    u.uTuck.value = 1 - Math.min(1, Math.max(0, down * 1.6 - 0.3));
    u.uFill.value = 0.12 + 0.24 * Math.max(-0.6, -Math.cos(phase - 0.5)) * effort;
    // On the way up the wings draw in, and on the way down they are spread.
    const up = Math.max(0, Math.cos(phase)) * effort,
      f = Math.max(this.fold, up * 0.18),
      shut = this.fold;
    for (const side of [1, -1]) {
      const o = side > 0 ? 0 : 8,
        wing = u.uWing.value,
        hold = 0.13 + lean * side * 0.1,
        lift = (lag: number, most: number) => (Math.sin(phase - lag) * most * effort + hold) * (1 - shut),
        // out: how far it points away from the body, from 0 straight out to -90 degrees straight back.
        step = (to: THREE.Vector3, from: THREE.Vector3, out: number, high: number, long: number) =>
          to.set(
            from.x + side * Math.cos(out) * Math.cos(high) * long,
            from.y +
              Math.cos(out) * Math.sin(high) * long +
              Math.sin(high) * long * shut * 0.9 +
              Math.sin(out) * long * 0.2 * (1 - shut),
            from.z + Math.sin(out) * long,
          );
      wing[o].set(side * 0.1, 0.12, 0.3);
      wing[o + 7].set(side * 0.105, 0.03, -0.42);
      step(wing[o + 1], wing[o], mix(-0.42, -1.25, f), lift(0, 0.5) + shut * 0.45, 0.44);
      step(wing[o + 2], wing[o + 1], mix(0.48, 1.25, f), lift(0.35, 0.55) + shut * 0.2, 0.66);
      [
        [-0.2, 1.42],
        [-0.62, 1.34],
        [-1.05, 1.12],
        [-1.5, 0.88],
      ].forEach(([out, long], i) =>
        step(
          wing[o + 3 + i],
          wing[o + 2],
          mix(out, -1.5 - i * 0.035, shut) - (f - shut) * 0.75,
          lift(0.8 + i * 0.12, 0.62) - 0.06 - shut * (0.2 + i * 0.09),
          long * mix(1, 0.93, shut),
        ),
      );
    }
  }
}
