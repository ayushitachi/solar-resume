// The sand worms of Afrek. A long body follows the path its head took, sinking into the sand and rising out of it again.
// Light runs along the seams between its plates, the same light that runs through the desert.
import * as THREE from 'three';
import type { Ground } from './ground';
import { box, build, C, DARK, LIGHT, lathe, rod, TRIM, V, BODY } from './models';
import type { Realm } from './realm';
import { type Going, Ride } from './ride';
import { Troupe } from './crowd';

const N = 26; // points along the spine
const GAP = 3.4; // metres between them
const GIRTH = 3.1;
const SEAT = 13; // how far behind the front the visitor stands
const LONG = (N - 1) * GAP;

const SHADER = {
  vertex: /* glsl */ `
uniform vec3 uSpine[${N}]; varying vec3 vN, vW; varying vec2 vQ;
vec3 spine(float t){ // a smooth curve through the points
  float k = clamp(t, 0., 1.) * ${N - 1}., i = min(floor(k), ${N - 2}.), f = k - i; int a = int(i); vec3 p0 = uSpine[max(a - 1, 0)], p1 = uSpine[a], p2 = uSpine[a + 1], p3 = uSpine[min(a + 2, ${N - 1})];
  return .5 * (2. * p1 + (p2 - p0) * f + (2. * p0 - 5. * p1 + 4. * p2 - p3) * f * f + (3. * p1 - p0 - 3. * p2 + p3) * f * f * f);
}
float girth(float t){ // a blunt, shovel-shaped front and a long tail, with every plate lying over the one behind it
  float m = t * ${LONG.toFixed(1)}, nose = sqrt(max(1. - pow(max(1. - m / 9., 0.), 2.2), 0.)), tail = smoothstep(1.02, .45, t), f = fract(m / 2.6);
  return ${GIRTH.toFixed(1)} * nose * (.12 + .88 * tail) * (1. + .085 * (1. - f) * smoothstep(2., 6., m) - .10 * smoothstep(.86, 1., f));
}
void main(){
  float t = position.x, a = position.y, e = .006; vec3 at = spine(t), go = normalize(spine(t - e) - spine(t + e) + vec3(0., 0., 1e-5)), side = normalize(cross(vec3(0., 1., 0.), go) + vec3(1e-5, 0., 0.)), up = cross(go, side);
  float front = smoothstep(9., 0., t * ${LONG.toFixed(1)}); vec2 c = vec2(cos(a), sin(a)); c.x *= 1. + .30 * front; c.y *= mix(.92, c.y > 0. ? .66 : .50, front);
  float r = girth(t), slope = (girth(t + e) - girth(t - e)) / (2. * e * ${LONG.toFixed(1)}); vN = normalize(side * c.x + up * c.y + go * clamp(slope, -3., 3.)); vW = at + (side * c.x + up * c.y) * r; vQ = vec2(t * ${LONG.toFixed(1)}, a);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`,
  fragment: /* glsl */ `
uniform float uStir; varying vec3 vN, vW; varying vec2 vQ;
void main(){
  vec3 to = vW - cameraPosition; float dist = length(to); vec3 rd = to / dist, n = normalize(vN); if (dot(n, rd) > 0.) n = -n;
  float m = vQ.x, f = fract(m / 2.6), id = floor(m / 2.6), up = sin(vQ.y), g = vnoise(vec3(m * 1.7, vQ.y * 5., 2.)) * .6 + vnoise(vec3(m * 7., vQ.y * 17., 5.)) * .4, streak = vnoise(vec3(m * .7, vQ.y * 26., 8.));
  vec3 a = mix(vec3(.022, .017, .020), vec3(.100, .062, .050), g * .6 + streak * .5); a = mix(a, vec3(.30, .17, .10), smoothstep(.10, -.70, up) * .8); a *= .45 + .75 * smoothstep(0., .30, f); a = mix(a, vec3(.50, .25, .11), smoothstep(.50, .80, vnoise(vec3(m * .5, vQ.y * 2.4, 4.)) * .7 + g * .3) * smoothstep(.2, .9, up) * .7); // sand lies on its back
  float deep = vW.y - land(vW.xz); a = mix(vec3(.55, .26, .10), a, smoothstep(-.1, .5 + g * 1.6, deep));
  float seam = smoothstep(.90, .985, f) * step(3., m); a *= 1. - .75 * seam;
  float sun = max(dot(n, uSunDir), 0.), rim = pow(max(1. + dot(n, rd), 0.), 3.); vec3 c = a * (sun * vec3(1., .66, .38) * 4.4 + vec3(.34, .20, .15) * (.6 + .5 * n.y) + haze(normalize(vec3(rd.x, .1, rd.z))) * .35 + vec3(.16, .09, .06) * max(-n.y, 0.));
  c += haze(normalize(vec3(rd.x, .08, rd.z))) * rim * .55 * (.4 + max(dot(rd, uSunDir), 0.));
  // The light starts at the head and runs to the tail.
  float run = fract((m - uTime * 26.) / 44.), pulse = pow(max(1. - run, 0.), 7.); vec3 beam = mix(vec3(1., .50, .14), vec3(.35, .85, 1.), smoothstep(.35, .9, pulse));
  c += beam * seam * (.22 + pulse * 5. * uStir) * (.35 + .65 * smoothstep(-.5, .3, up));
  float eye = smoothstep(.62, .30, length(vec2((m - 5.2) * .8, (abs(abs(vQ.y - 1.5708) - 1.18)) * 4.))); c = mix(c, vec3(1., .62, .20) * (1.6 + .5 * sin(uTime * 1.7)), eye); // three soft lights on each side of the head
  float e2 = smoothstep(.40, .16, length(vec2((m - 6.9) * .9, (abs(abs(vQ.y - 1.5708) - 1.10)) * 5.))) + smoothstep(.32, .12, length(vec2((m - 8.2) * .9, (abs(abs(vQ.y - 1.5708) - 1.04)) * 5.))); c += vec3(1., .55, .16) * clamp(e2, 0., 1.) * 1.2;
  gl_FragColor = vec4(veil(c, rd, dist, vW.y), 1.);
}`,
};
const DUST = {
  vertex: /* glsl */ `
uniform float uPx, uNow; attribute vec4 aS; attribute vec4 aT; varying float vA, vSeed; varying vec3 vW;
void main(){ // aS: where it was thrown up, and when. aT: which way it flies, and how big it is.
  float t = (uNow - aS.w) / (1.5 + aT.w * .5); vec3 w = aS.xyz + aT.xyz * (1. - exp(-t * 2.2)) * 1.1 + vec3(1.4 * t, .8 * t - 2.2 * t * t, 0.); float size = (.7 + 2.6 * sqrt(max(t, 0.))) * aT.w; vA = t < 0. || t > 1. ? 0. : smoothstep(0., .08, t) * (1. - t) * (1. - t); vSeed = fract(aS.w * 7.13 + aT.x);
  vW = w; vec4 m = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * projectionMatrix[1][1] * size / max(-m.z, .1), 0., 260.) * step(.001, vA); vA *= smoothstep(1., 6., -m.z);
}`,
  fragment: /* glsl */ `
varying float vA, vSeed; varying vec3 vW;
void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = length(q); if (d > 1. || vA < .004) discard; vec3 rd = normalize(vW - cameraPosition); float puff = vnoise(vec3(q * 2.1 + vSeed * 40., vSeed * 9.)); float a = vA * smoothstep(1., .25, d + (puff - .5) * .7) * .42;
  vec3 c = vec3(.86, .42, .17) * (1.15 - q.y * -.25 + pow(max(dot(rd, uSunDir), 0.), 5.) * 1.4); gl_FragColor = vec4(mix(c, haze(normalize(vec3(rd.x, .05, rd.z))), .22) * a, a); }`,
};

/** A blanket, a rail to hold and a lamp on a pole. */
function saddle() {
  return build(
    [
      lathe([
        [0, 0.02],
        [0.62, -0.02],
        [0.74, -0.16],
        [0.7, -0.17],
      ]),
      TRIM,
    ],
    [
      lathe([
        [0.44, 0.03],
        [0.5, 0.05],
        [0.44, 0.06],
      ]),
      BODY,
    ],
    [rod(V(-0.34, 0, 0.42), V(-0.3, 0.44, 0.46), 0.022), DARK],
    [rod(V(0.34, 0, 0.42), V(0.3, 0.44, 0.46), 0.022), DARK],
    [rod(V(-0.36, 0.43, 0.46), V(0.36, 0.43, 0.46), 0.026), TRIM],
    [rod(V(0.44, 0, -0.34), V(0.47, 1.12, -0.38), 0.02, 0.013), DARK],
    [rod(V(0.47, 1.1, -0.38), V(0.47, 1.12, -0.2), 0.012), DARK],
    [box(0.11, 0.15, 0.11, 0.47, 1.0, -0.2), LIGHT],
  );
}

export class Worm extends Ride {
  readonly pace = 21;
  readonly rush = 44;
  readonly agile = 1.05;
  readonly room = 4.6;
  readonly back = 17;
  readonly reach = 40;
  readonly stop = 46;
  override readonly leave = true;
  private spine = Array.from({ length: N }, (_, i) => new THREE.Vector3(0, -40, i * GAP));
  /** Where the head has been, newest first, one step apart. */
  private path: THREE.Vector3[] = [];
  private run = 0;
  /** 0 lying low in the sand, 1 up and moving. */
  private up = 1;
  private stir = { value: 1 };
  private now = { value: 0 };
  private dust: { at: THREE.BufferAttribute; to: THREE.BufferAttribute; next: number; owed: number };
  private saddle?: Troupe;
  private goal = { turn: 0, x: 0, z: 0 };

  constructor(
    realm: Realm,
    private ground: Ground,
    LAND: string,
    private wild = false,
  ) {
    super(realm);
    const rings = ground.high ? 260 : 150,
      sides = ground.high ? 30 : 18,
      p: number[] = [],
      index: number[] = [];
    for (let i = 0; i <= rings; i++)
      for (let k = 0; k <= sides; k++) {
        p.push((i / rings) ** 1.15, (k / sides) * Math.PI * 2, 0); // closer together at the head
        if (i < rings && k < sides) {
          const a = i * (sides + 1) + k,
            b = a + sides + 1;
          index.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(index);
    const own = (m: THREE.ShaderMaterial, more: Record<string, THREE.IUniform>) => {
        m.uniforms = { ...ground.uniforms, ...more };
        return m;
      },
      body = new THREE.Mesh(
        g,
        own(
          ground.material(
            { vertexShader: LAND + SHADER.vertex, fragmentShader: LAND + SHADER.fragment },
            { side: THREE.DoubleSide },
          ),
          { uSpine: { value: this.spine }, uStir: this.stir },
        ),
      );
    body.frustumCulled = false;
    const n = ground.high ? 220 : 90,
      at = new THREE.BufferAttribute(new Float32Array(n * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage),
      to = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage),
      cloud = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
        .setAttribute('aS', at)
        .setAttribute('aT', to),
      dust = new THREE.Points(
        cloud,
        own(
          ground.material(
            { vertexShader: LAND + DUST.vertex, fragmentShader: LAND + DUST.fragment },
            {
              transparent: true,
              depthWrite: false,
              blending: THREE.CustomBlending,
              blendSrc: THREE.OneFactor,
              blendDst: THREE.OneMinusSrcAlphaFactor,
            },
          ),
          { uNow: this.now },
        ),
      );
    dust.frustumCulled = false;
    dust.renderOrder = 5;
    this.dust = { at, to, next: 0, owed: 0 };
    ground.scene.add(body, dust);
    if (!wild) this.saddle = new Troupe(ground, LAND, saddle(), 2.5, [{ tint: C('#c98a3c'), trim: C('#7a2c22') }]);
    this.put(0, 0, 0);
  }

  put(x: number, z: number, turn: number) {
    this.path = Array.from(
      { length: Math.ceil(LONG) + 4 },
      (_, i) => new THREE.Vector3(x - Math.sin(turn) * i, NaN, z - Math.cos(turn) * i),
    );
    for (const p of this.path) p.y = this.realm.height(p.x, p.z);
    this.up = this.wild ? 1 : 0.35;
    this.update(0, { x, z, turn, speed: 0, lean: 0 }, !this.wild);
  }
  shift(dx: number, dz: number) {
    for (const p of this.path) {
      p.x += dx;
      p.z += dz;
    }
  }

  update(dt: number, go: Going, ridden: boolean) {
    this.now.value += dt;
    this.up += ((ridden || this.wild ? 1 : 0) - this.up) * Math.min(1, dt * 1.1);
    const fast = Math.min(1, go.speed / this.pace);
    this.stir.value += (0.25 + 0.75 * fast - this.stir.value) * Math.min(1, dt * 2);
    if (ridden || this.wild) {
      // Remember the way the head went, one point for every metre.
      const { path } = this;
      let first = path[0],
        far = Math.hypot(go.x - first.x, go.z - first.z);
      for (let guard = 0; far >= 1 && guard < 40; guard++) {
        const p = path.pop()!;
        p.set(first.x + (go.x - first.x) / far, 0, first.z + (go.z - first.z) / far);
        // The body cuts through crests instead of tracing every ripple.
        p.y = first.y + (this.realm.height(p.x, p.z) - first.y) * 0.16;
        path.unshift(p);
        first = p;
        far = Math.hypot(go.x - p.x, go.z - p.z);
        this.run++;
      }
      this.shape(go, far);
    } else this.shape(go, 0);
    if (dt) this.kick(dt, fast);
  }

  /** Lay the spine along the path. rest: how far the head has gone since the last point of it. */
  private shape(go: Going, rest: number) {
    const { path, spine } = this,
      travelled = this.run + rest;
    for (let i = 0; i < N; i++) {
      const s = i * GAP - rest,
        k = Math.max(0, Math.min(path.length - 1.001, s)),
        a = path[Math.floor(k)],
        b = path[Math.floor(k) + 1],
        f = k - Math.floor(k),
        m = i * GAP,
        p = spine[i];
      if (s < 0) p.set(go.x, path[0].y, go.z).lerp(path[0], 1 - rest * (1 - m / Math.max(rest, 0.001)) || 0);
      else p.lerpVectors(a, b, f);
      const ground = Math.max(p.y, this.realm.height(p.x, p.z) - 1.5);
      // The front rides high. Behind the visitor the body goes under and comes up again.
      const wave = Math.sin((m - 24) * 0.17) * 0.5 + 0.5,
        calm = GIRTH * (0.5 - 0.35 * Math.max(0, 1 - m / 6)),
        dive = this.wild
          ? Math.sin((travelled - m) * 0.052) * GIRTH * 3.2 - GIRTH * 1.2
          : GIRTH * (0.55 - 1.9 * wave) + Math.sin((travelled - m) * 0.12) * 0.5,
        k2 = this.wild ? 1 : Math.min(1, Math.max(0, (m - 19) / 12));
      p.y = ground + (calm * (1 - k2) + dive * k2) - (1 - this.up) * GIRTH * 1.15;
    }
    const j = SEAT / GAP,
      q = Math.floor(j);
    this.seat.lerpVectors(spine[q], spine[q + 1], j - q);
    this.seat.y += GIRTH * 0.97;
    if (this.saddle) {
      this.saddle.set(0, this.seat.x, this.seat.y, this.seat.z, go.turn, 0, 0, 0, 2.5);
      this.saddle.send();
      const body = this.ground.uniforms.uBody.value as THREE.Vector4[];
      body.forEach((b, i) => {
        const p = spine[Math.min(N - 1, i * 3)];
        b.set(p.x, p.z, p.y - this.realm.height(p.x, p.z), GIRTH);
      });
    }
  }

  /** Throw up sand where the body meets the ground. */
  private kick(dt: number, fast: number) {
    const { dust, spine } = this,
      n = dust.at.count;
    dust.owed = Math.min(12, dust.owed + dt * fast * (n / 1.9));
    let changed = false;
    while (dust.owed >= 1) {
      dust.owed--;
      const i = Math.random() < 0.45 ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * (N - 4)),
        a = spine[i],
        b = spine[i + 1],
        y = this.realm.height(a.x, a.z);
      if (Math.abs(a.y - y) > GIRTH * 1.15) continue;
      const side = Math.random() < 0.5 ? 1 : -1,
        dx = b.x - a.x,
        dz = b.z - a.z,
        L = Math.hypot(dx, dz) || 1,
        k = dust.next++ % n,
        far = GIRTH * (0.75 + Math.random() * 0.35);
      dust.at.setXYZW(k, a.x + (-dz / L) * side * far, y + 0.2, a.z + (dx / L) * side * far, this.now.value);
      const v = 2 + Math.random() * 4;
      dust.to.setXYZW(k, (-dz / L) * side * v, 1 + Math.random() * 3.4, (dx / L) * side * v, 1 + Math.random() * 1.3);
      changed = true;
    }
    if (changed) dust.at.needsUpdate = dust.to.needsUpdate = true;
  }

  /** A wild one, going round the desert by itself. */
  wander(dt: number, time: number, which: number) {
    const a = time * 0.055 * (which ? -1 : 1) + which * 2.4,
      r = 300 + Math.sin(a * 3 + which) * 60,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const g = this.goal,
      turn = Math.atan2(x - g.x, z - g.z);
    if (!g.x && !g.z) this.put(x, z, a);
    this.goal = { x, z, turn };
    this.update(dt, { x, z, turn, speed: 18, lean: 0 }, false);
  }
}
