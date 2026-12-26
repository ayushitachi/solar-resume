// Things people build: ships, huts, rafts, masts and nets. Shapes are put together in metres, and every point knows where
// it lies along and across its board, so the grain, seams and stitches in the picture follow the way a thing was made.
import * as THREE from 'three';
import type { Ground } from './ground';
import type { Cloth } from './figure';
import { V } from './models';

/** What a part is made of. The shader reads these. */
export enum Of {
  Planks,
  Beam,
  Paint,
  Canvas,
  Rope,
  Copper,
  Lamp,
  Thatch,
  Net,
  /** The inside of a home, lit by its own lamp. */
  Room,
}
type P3 = THREE.Vector3;
interface More {
  /** How much of the open air it can see, from 0 to 1. */
  open?: number;
  /** How freely it moves in the wind, for each point. */
  flex?: (u: number, v: number) => number;
  /** Metres along and across, in place of the distances measured on the sheet. */
  uv?: (u: number, v: number) => [number, number];
}

/** Collects parts, then hands over one shape. */
export class Kit {
  private p: number[] = [];
  private n: number[] = [];
  private g: number[] = [];
  private f: number[] = [];
  private index: number[] = [];

  /** fine: how closely curves are followed. 1 is for things seen up close. */
  constructor(readonly fine = 1) {}
  private many(k: number, least = 1) {
    return Math.max(least, Math.round(k * this.fine));
  }
  /** A curved sheet: at gives a point for u and v, each from 0 to 1. */
  sheet(at: (u: number, v: number) => P3, nu: number, nv: number, of: Of, { open = 1, flex, uv }: More = {}) {
    nu = this.many(nu);
    nv = this.many(nv);
    const start = this.p.length / 3,
      e = 1e-3,
      long = at(0, 0.5).distanceTo(at(0.5, 0.5)) + at(0.5, 0.5).distanceTo(at(1, 0.5)),
      wide = at(0.5, 0).distanceTo(at(0.5, 0.5)) + at(0.5, 0.5).distanceTo(at(0.5, 1));
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          v = j / nv,
          q = at(u, v),
          // Measured a little way in from the edges, where some sheets come to a point.
          uu = Math.min(1 - e, Math.max(e, u)),
          vv = Math.min(1 - e, Math.max(e, v)),
          a = at(uu + e, vv).sub(at(uu - e, vv)),
          b = at(uu, vv + e).sub(at(uu, vv - e)),
          n = a.cross(b).normalize(),
          [s, t] = uv ? uv(u, v) : [u * long, v * wide];
        this.p.push(q.x, q.y, q.z);
        this.n.push(n.x, n.y, n.z);
        this.g.push(s, t, of, open);
        this.f.push(flex ? flex(u, v) : 0);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = start + j * (nu + 1) + i,
          b = a + 1,
          c = a + nu + 1;
        this.index.push(a, b, c, b, c + 1, c);
      }
    return this;
  }
  /** Anything long and round: a mast, a rope, a rail. r: how thick it is on the way along. */
  tube(points: P3[], r: number | ((t: number) => number), of: Of, k = 6, { open = 1, flex }: More = {}) {
    const path = points.length > 2 ? new THREE.CatmullRomCurve3(points) : new THREE.LineCurve3(points[0], points[1]),
      long = path.getLength(),
      n = points.length > 2 ? this.many(points.length * 3, points.length) : 1,
      width = typeof r === 'number' ? () => r : r,
      up = V(),
      side = V();
    return this.sheet(
      (u, v) => {
        const d = path.getTangent(Math.min(1, Math.max(0, u))),
          a = -v * Math.PI * 2;
        side.crossVectors(Math.abs(d.y) > 0.95 ? up.set(1, 0, 0) : up.set(0, 1, 0), d).normalize();
        up.crossVectors(d, side);
        return path
          .getPoint(Math.min(1, Math.max(0, u)))
          .addScaledVector(side, Math.cos(a) * width(u))
          .addScaledVector(up, Math.sin(a) * width(u));
      },
      n / this.fine,
      Math.max(3, k) / this.fine,
      of,
      { open, flex, uv: (u, v) => [u * long, v * width(u) * 6.283] },
    );
  }
  /** A board from a to b. up: which way its broad side faces. */
  board(a: P3, b: P3, wide: number, thick: number, of: Of, { up = V(0, 1, 0), open = 1 } = {}) {
    const go = b.clone().sub(a),
      long = go.length(),
      d = go.clone().normalize(),
      side = V()
        .crossVectors(up, d)
        .normalize()
        .multiplyScalar(wide / 2),
      top = V()
        .crossVectors(d, side)
        .normalize()
        .multiplyScalar(thick / 2),
      seed = (a.x * 3.7 + a.z * 5.3 + a.y * 1.9) % 40,
      face = (o: P3, s: P3, w: number, l = go, ll = long) => {
        // o: the middle of the near edge. s: half the way across.
        const start = this.p.length / 3,
          n = V().crossVectors(l, s).normalize();
        for (const [i, j] of [
          [0, -1],
          [1, -1],
          [0, 1],
          [1, 1],
        ]) {
          const q = o.clone().addScaledVector(l, i).addScaledVector(s, j);
          this.p.push(q.x, q.y, q.z);
          this.n.push(n.x, n.y, n.z);
          this.g.push(seed + i * ll, seed + (j * w) / 2, of, open);
          this.f.push(0);
        }
        this.index.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
      },
      flip = (s: P3) => s.clone().negate();
    face(a.clone().add(top), side, wide);
    face(a.clone().sub(top), flip(side), wide);
    face(a.clone().add(side), flip(top), thick);
    face(a.clone().sub(side), top, thick);
    face(b.clone().sub(top), side, wide, top.clone().multiplyScalar(2), thick);
    face(a.clone().add(top), side, wide, top.clone().multiplyScalar(-2), thick);
    return this;
  }
  /** Something turned: pots, floats, lamps. */
  lathe(points: number[][], at: P3, of: Of, k = 12, { open = 1 } = {}) {
    const path = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return this.sheet(
      (u, v) => {
        const p = path.getPoint(Math.min(1, Math.max(0, u))),
          a = -v * Math.PI * 2;
        return V(at.x + Math.cos(a) * Math.max(p.x, 0.001), at.y + p.y, at.z + Math.sin(a) * Math.max(p.x, 0.001));
      },
      points.length * 1.6,
      k,
      of,
      { open },
    );
  }
  done() {
    const g = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
      .setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 4))
      .setAttribute('aF', new THREE.Float32BufferAttribute(this.f, 1));
    return g.setIndex(this.index);
  }
}

// aP: place and turn. aQ: nose down, right side down, size, and how fast it goes.
const VERTEX = /* glsl */ `
attribute vec4 aG, aP, aQ; attribute float aF; attribute vec3 aC, aT; varying vec3 vN, vW, vP, vTint, vTrim; varying vec4 vG; varying float vWater;
void main(){
  float c = cos(aP.w), s = sin(aP.w), cx = cos(aQ.x), sx = sin(aQ.x), cz = cos(aQ.y), sz = sin(aQ.y); vec3 q = position, m = normal, at = aP.xyz;
  mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx) * mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.);
#ifdef AFLOAT
  vec3 lie = sea(at.xz, 0.); at.y += lie.x; m = normalize(m + vec3(-lie.y, 0., -lie.z)); q.y += dot((R * q).xz, lie.yz); // rides the water by itself
#endif
  if (aF > 0.) q += m * aF * (.10 * sin(uTime * 1.1 + at.x) + (.035 + .05 * aQ.w) * sin(uTime * 6.5 + position.y * 1.9 + position.z * 1.3 + at.z)); // cloth breathes, and shivers when the ship is fast
  vN = R * m; vP = position; vG = aG; vTint = aC; vTrim = aT; vW = at + R * q * aQ.z; vWater = land(vW.xz); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const FRAGMENT = /* glsl */ `
varying vec3 vN, vW, vP, vTint, vTrim; varying vec4 vG; varying float vWater;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n; int of = int(vG.z + .5); float open = vG.w, near = exp(-dist * .022); vec2 u = vG.xy;
  // Which way along and across run in the world, so that relief can follow them.
  vec3 px = dFdx(vW), py = dFdy(vW); vec2 ux = dFdx(u), uy = dFdy(u); vec3 r1 = cross(py, n), r2 = cross(n, px), T = r1 * ux.x + r2 * uy.x, B = r1 * ux.y + r2 * uy.y; float len = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); T *= len; B *= len;
  vec4 soft = texture2D(uDetail, vP.xz * .061 + vP.y * .083), grit = texture2D(uDetail, u * .83); vec3 a = vTint, c; vec2 bump = vec2(0.); float gloss = .06, thin = 0., high = vW.y - vWater, wet = smoothstep(1.5 + soft.r, .1, high);
  if (of == ${Of.Net}){ vec2 w = abs(fract(vec2(u.x + u.y, u.x - u.y) / .34) - .5) * .34; float k = .016 + dist * .0006; if (min(w.x, w.y) > k) discard; a = vec3(.20, .17, .13); }
  else if (of <= ${Of.Paint}){ // timber, with or without paint
    float wide = of == ${Of.Beam} ? 9. : .27, row = floor(u.y / wide), f = fract(u.y / wide), id = floor((u.x + row * 1.73) / 4.3), end = fract((u.x + row * 1.73) / 4.3) * 4.3, tone = hash13(vec3(row, id, 4.)), edge = min(f, 1. - f) * wide, aa = max(fwidth(u.y), .004), seam = of == ${Of.Beam} ? 0. : smoothstep(.012 + aa, .002, edge) * clamp(.03 / aa, 0., 1.);
    seam = max(seam, of == ${Of.Beam} ? 0. : smoothstep(.02, .004, min(end, 4.3 - end)) * near); vec4 g1 = texture2D(uDetail, vec2(u.x * .11, u.y * 1.25) + tone * 7.3), g2 = texture2D(uDetail, vec2(u.x * .34, u.y * 4.1) + tone * 3.1);
    float grain = g1.r * .6 + g2.r * .4, old = smoothstep(.25, .85, soft.r * .5 + max(n.y, 0.) * .55 + tone * .15); a *= (.70 + .55 * tone) * (.55 + .85 * grain); a = mix(a, vec3(dot(a, vec3(.4, .5, .3))) * vec3(1.12, 1.10, 1.05) + .035, old * .62);
    if (of == ${Of.Paint}){ float worn = smoothstep(.52, .74, g1.r * .55 + g2.g * .45 + (soft.r - .5) * .5); a = mix(vTrim * (.80 + .35 * soft.r), a * .85, worn); }
    float nail = near * step(of == ${Of.Beam} ? 1. : 0., 0.) * smoothstep(.022, .012, length(vec2(min(end, 4.3 - end) - .09, abs(f - .5) * wide - .07))); a = mix(a, vec3(.035, .030, .028), max(seam * .82, nail * .7));
    bump = vec2(0., (g1.a - .5) * .9 + (g2.a - .5) * .9) * near + vec2(0., sign(f - .5) * smoothstep(.035, .0, edge) * .8 * near * (of == ${Of.Beam} ? 0. : 1.)); gloss = .05 + .55 * wet; a *= mix(1., .42, wet); a = mix(a, vec3(.055, .085, .060), smoothstep(.45, .0, high) * .55 * soft.r); // weed grows where it is always wet
  } else if (of == ${Of.Canvas}){ // strips sewn together, stained by weather
    float wide = .92, f = fract(u.y / wide), edge = min(f, 1. - f) * wide, aa = max(fwidth(u.y), .004), seam = smoothstep(.030 + aa, .012, edge) * clamp(.05 / aa, 0., 1.), row = hash13(vec3(floor(u.y / wide), 2., 9.)); a *= .86 + .16 * row + .18 * (soft.r - .5); a = mix(a, a * vec3(.80, .72, .62), smoothstep(.48, .8, texture2D(uDetail, vec2(u.x * .05, u.y * .13)).r) * .8); a *= 1. - .30 * seam;
    vec4 fold = texture2D(uDetail, vec2(u.x * .045, u.y * .20)); bump = (fold.ba - .5) * .9 + (grit.ba - .5) * .35 * near; thin = .62 * (1. - .35 * seam);
#ifdef EMBLEM
    vec2 q = (u - EMBLEM) / 1.45; q.x = -q.x; float drop = length(vec2(q.y * (1. + .75 * smoothstep(-.2, 1.5, q.x)), q.x * (q.x > 0. ? .62 : 1.))) - 1., paint = smoothstep(.02, -.02, abs(drop + .10) - .10) + smoothstep(.02, -.02, length(q - vec2(-.12, 0.)) - .34); a = mix(a, vTrim * .9, clamp(paint, 0., 1.) * (.68 + .3 * grit.g)); // a drop with a world inside it
#endif
  } else if (of == ${Of.Rope}){ float tw = sin((u.x * 34. + u.y * 26.)); a = vec3(.27, .205, .135) * (.72 + .28 * tw * near) * (.75 + .5 * soft.r); bump = vec2(tw * .5 * near); a *= mix(1., .5, wet); }
  else if (of == ${Of.Copper}){ float green = smoothstep(.50, .78, soft.r * .6 + grit.r * .4 + .12 * (1. - open)); a = mix(vec3(.52, .235, .115), vec3(.13, .25, .215), green * .8) * (.8 + .4 * grit.g); gloss = .85 * (1. - green * .75); bump = (grit.ba - .5) * .4; }
  else if (of == ${Of.Thatch}){ // layers of palm leaf, each with a ragged edge over the next
    float lay = u.y / .36 + (texture2D(uDetail, vec2(u.x * 1.1, 1.)).r - .5) * .55, f = fract(lay), row = floor(lay); vec4 g = texture2D(uDetail, vec2(u.x * 2.3 + row * .37, u.y * .16)); a *= (.55 + .75 * g.r) * (.50 + .60 * smoothstep(0., .5, f)); a = mix(a, vec3(dot(a, vec3(.4))) * vec3(1., 1., .97), .45 * soft.r); bump = vec2((g.b - .5) * 1.9, -.55 * (1. - f)) * mix(.4, 1., near); gloss = .04; }
  else if (of == ${Of.Room}){ a = vec3(.10, .065, .042) * (.6 + .6 * grit.r); }
  n = normalize(n + (T * bump.x + B * bump.y) * .55);
  float sun = max(dot(n, uSunDir), 0.), lit = sun * (sun > 0. || thin > 0. ? sunlit(vW, n, dist) : 0.), graze = pow(max(1. + dot(n, rd), 0.), 5.);
  c = a * (SUNC * lit + ambient(n) * (.22 + .78 * open)); if (thin > 0.) c += a * vec3(1., .86, .70) * SUNC * thin * max(dot(-n, uSunDir), 0.) * sunlit(vW, -n, dist) * .72; // sailcloth glows with the Sun behind it
  vec3 r = reflect(rd, n); r.y = abs(r.y) + .02; r = normalize(r); vec3 sheen = of == ${Of.Copper} ? a * 2.4 : vec3(1.); c += haze(r) * sheen * gloss * (.12 + .88 * graze) * open * (of == ${Of.Copper} ? 1.6 : 1.) + SUNC * sheen * gloss * pow(max(dot(r, uSunDir), 0.), mix(24., 90., wet)) * lit * 1.1;
  c += a * haze(normalize(vec3(rd.x, .12, rd.z))) * graze * .5 * open;
  if (of == ${Of.Lamp}) c = vec3(1., .52, .20) * (3.4 + .5 * sin(uTime * 5. + vP.x * 9. + vW.x)); if (of == ${Of.Room}) c += (a + .02) * vec3(1., .46, .17) * (4.2 + .5 * sin(uTime * 4. + vP.z)) ;
  gl_FragColor = clean(veil(c, rd, dist, vW.y));
}`;

/** Any number of copies of something built, each with a place, a tilt and colours of its own. */
export class Fleet {
  readonly mesh: THREE.Mesh;
  private where: THREE.InstancedBufferAttribute;
  private lean: THREE.InstancedBufferAttribute;
  private geometry = new THREE.InstancedBufferGeometry();

  constructor(
    ground: Ground,
    LAND: string,
    shape: THREE.BufferGeometry,
    looks: Cloth[],
    { defines = {}, shadow = true }: { defines?: Record<string, string | number>; shadow?: boolean } = {},
  ) {
    const g = this.geometry,
      n = looks.length,
      own = (k: number, of?: (l: Cloth) => THREE.Color) =>
        new THREE.InstancedBufferAttribute(
          of ? new Float32Array(looks.flatMap((l) => of(l).toArray())) : new Float32Array(n * k),
          k,
        );
    g.index = shape.index;
    for (const k of ['position', 'normal', 'aG', 'aF']) g.setAttribute(k, shape.attributes[k]);
    g.setAttribute('aP', (this.where = own(4).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute('aQ', (this.lean = own(4).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute(
      'aC',
      own(3, (l) => l.tint),
    ).setAttribute(
      'aT',
      own(3, (l) => l.trim),
    );
    g.instanceCount = n;
    this.mesh = new THREE.Mesh(
      g,
      ground.material(
        { vertexShader: LAND + VERTEX, fragmentShader: LAND + FRAGMENT },
        { side: THREE.DoubleSide },
        defines,
      ),
    );
    this.mesh.frustumCulled = false;
    ground.scene.add(this.mesh);
    if (shadow) ground.shadows?.cast(this.mesh);
  }
  /** pitch: nose down. roll: right side down. go: speed, from 0 to 1. */
  set(i: number, x: number, y: number, z: number, turn: number, pitch = 0, roll = 0, size = 1, go = 0) {
    this.where.setXYZW(i, x, y, z, turn);
    this.lean.setXYZW(i, pitch, roll, size, go);
    this.where.needsUpdate = this.lean.needsUpdate = true;
  }
}
