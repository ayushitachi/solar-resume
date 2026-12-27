// Newtonian gravity, integrated with a leapfrog scheme so orbits stay stable.
// Distances and sizes are compressed to fit a screen. The motion is not faked:
// every body only ever knows its position, its velocity and the pull on it.

import type { Body, Mover, Orbit, Triple } from '../types';

/** What a moving thing ran into. No body means it left the system. */
export type Hit<P, C> = { planet: P; comet?: undefined } | { planet?: undefined; comet: C; body: P | 'sun' | null };

export const GM_SUN = 735; // a body 31 units out takes about 40 seconds to go round
export const SUN_RADIUS = 5.5;
const STEP = 0.02;

/** A moon. Its world holds it with `hold`, which is far more than the world pulls on the planets, so that moons can be near. */
export interface Moon<P extends Body = Body> extends Mover {
  host: P;
  radius: number;
  tint: Triple;
  hold: number;
  /** Where it starts: how far out, how tipped, and how far round in degrees. */
  far: number;
  tip: number;
  phase: number;
}
export type MoonPlan = Omit<Moon, 'host' | keyof Mover> & { host: string };

export class Gravity<P extends Body = Body, C extends Mover = Mover> {
  planets: P[];
  comets: C[];
  moons: Moon<P>[];
  sun: number;
  beltCount: number;
  beltPos: Float32Array;
  beltVel: Float32Array;

  constructor(planets: Orbit[], beltCount: number, moons: MoonPlan[] = []) {
    this.planets = planets.map((p) => ({ ...p, r: [0, 0, 0], v: [0, 0, 0], a: [0, 0, 0] }) as unknown as P);
    this.comets = [];
    this.moons = moons.map((m) => ({
      ...m,
      host: this.planets.find((p) => p.key === m.host)!,
      r: [0, 0, 0],
      v: [0, 0, 0],
      a: [0, 0, 0],
    }));
    this.sun = 1; // multiplier on the Sun's mass
    this.beltCount = beltCount;
    this.beltPos = new Float32Array(beltCount * 3);
    this.beltVel = new Float32Array(beltCount * 3);
    this.reset();
    this.resetBelt();
  }

  reset() {
    this.sun = 1;
    for (const p of this.planets) this.placeOnOrbit(p);
  }

  placeOnOrbit(p: Body, angle = p.phase) {
    // Start at a point on a real ellipse with the listed eccentricity and tilt.
    const th = (angle * Math.PI) / 180,
      w = (p.peri * Math.PI) / 180,
      inc = (p.inc * Math.PI) / 180;
    const nu = th - w,
      semi = p.orbit * (1 - p.ecc * p.ecc),
      r = semi / (1 + p.ecc * Math.cos(nu));
    const k = Math.sqrt((GM_SUN * this.sun || GM_SUN) / semi);
    const x = r * Math.cos(th),
      y = r * Math.sin(th);
    const vx = k * (-Math.sin(th) - p.ecc * Math.sin(w)),
      vy = k * (Math.cos(th) + p.ecc * Math.cos(w));
    p.r = [x, y * Math.sin(inc), -y * Math.cos(inc)];
    p.v = [vx, vy * Math.sin(inc), -vy * Math.cos(inc)];
    p.a = this.pull(p.r, p);
    for (const m of this.moons) if (m.host === p) this.placeMoon(m);
  }

  /** Put a moon on a circle around its world, moving just fast enough to stay there. */
  placeMoon(m: Moon<P>) {
    const a = (m.phase * Math.PI) / 180,
      tip = (m.tip * Math.PI) / 180,
      v = Math.sqrt(m.hold / m.far),
      { r, v: w } = m.host,
      flat = Math.cos(tip),
      up = Math.sin(tip);
    m.r = [r[0] + Math.cos(a) * m.far, r[1] + Math.sin(a) * up * m.far, r[2] - Math.sin(a) * flat * m.far];
    m.v = [w[0] - Math.sin(a) * v, w[1] + Math.cos(a) * up * v, w[2] - Math.cos(a) * flat * v];
    m.a = this.moonPull(m);
  }
  /** The Sun and the planets pull on a moon as on anything else. Its own world has the firmer hold. */
  private moonPull(m: Moon<P>): Triple {
    const a = this.pull(m.r, m.host),
      { r } = m.host,
      x = r[0] - m.r[0],
      y = r[1] - m.r[1],
      z = r[2] - m.r[2],
      d2 = x * x + y * y + z * z + 0.01,
      g = m.hold / (d2 * Math.sqrt(d2));
    a[0] += x * g;
    a[1] += y * g;
    a[2] += z * g;
    return a;
  }
  /** A moon that ended up inside its world, in the Sun or out of the system starts again. */
  private keepMoons() {
    for (const m of this.moons) {
      const { r } = m.host,
        d = Math.hypot(m.r[0] - r[0], m.r[1] - r[1], m.r[2] - r[2]),
        out = Math.hypot(...m.r);
      if (d < m.host.radius + m.radius * 0.6 || out < SUN_RADIUS + m.radius || (out > 520 && d > 60)) this.placeMoon(m);
    }
  }

  /** The body whose tide is strong enough to pull a loose snowball apart here, if there is one. This is the Roche limit. */
  tide(r: Triple): P | 'sun' | null {
    if (this.sun > 0.2 && Math.hypot(...r) < SUN_RADIUS * 1.9 * Math.cbrt(this.sun)) return 'sun';
    return this.planets.find((p) => Math.hypot(r[0] - p.r[0], r[1] - p.r[1], r[2] - p.r[2]) < p.radius * 2.44) ?? null;
  }

  resetBelt() {
    for (let i = 0; i < this.beltCount; i++) {
      const spread = (Math.random() + Math.random() + Math.random()) / 3;
      const r = 45.5 + spread * 11,
        th = Math.random() * Math.PI * 2,
        k = Math.sqrt(GM_SUN / r) * (0.985 + Math.random() * 0.03);
      const y = (Math.random() + Math.random() - 1) * 1.7;
      this.beltPos.set([r * Math.cos(th), y, -r * Math.sin(th)], i * 3);
      this.beltVel.set([-k * Math.sin(th), (Math.random() - 0.5) * 0.12, -k * Math.cos(th)], i * 3);
    }
  }

  pull(r: Triple, self: Body | null, boost = 1): Triple {
    const d2 = r[0] * r[0] + r[1] * r[1] + r[2] * r[2] + 0.05,
      s = (-GM_SUN * this.sun) / (d2 * Math.sqrt(d2));
    const a: Triple = [r[0] * s, r[1] * s, r[2] * s];
    for (const p of this.planets) {
      if (p === self) continue;
      const x = p.r[0] - r[0],
        y = p.r[1] - r[1],
        z = p.r[2] - r[2];
      const e2 = x * x + y * y + z * z + 0.08,
        g = (p.gm * boost) / (e2 * Math.sqrt(e2));
      a[0] += x * g;
      a[1] += y * g;
      a[2] += z * g;
    }
    return a;
  }

  kick(b: Mover, h: number) {
    b.v[0] += b.a[0] * h;
    b.v[1] += b.a[1] * h;
    b.v[2] += b.a[2] * h;
  }
  drift(b: Mover, h: number) {
    b.r[0] += b.v[0] * h;
    b.r[1] += b.v[1] * h;
    b.r[2] += b.v[2] * h;
  }

  /** Advance the system. Returns collisions: { comet, body } or { planet } for a planet that reached the Sun. */
  advance(dt: number): Hit<P, C>[] {
    const hits: Hit<P, C>[] = [];
    const n = Math.max(1, Math.ceil(dt / STEP)),
      h = dt / n;
    for (let s = 0; s < n; s++) {
      const movers = [...this.planets, ...this.moons, ...this.comets];
      for (const b of movers) {
        this.kick(b, h / 2);
        this.drift(b, h);
      }
      for (const b of this.planets) {
        b.a = this.pull(b.r, b);
        this.kick(b, h / 2);
      }
      for (const m of this.moons) {
        m.a = this.moonPull(m);
        this.kick(m, h / 2);
      }
      for (const c of this.comets) {
        c.a = this.pull(c.r, null, COMET_BOOST);
        this.kick(c, h / 2);
      }
      this.beltStep(h);
      for (const p of this.planets) if (Math.hypot(...p.r) < SUN_RADIUS + p.radius * 0.5) hits.push({ planet: p });
      this.comets = this.comets.filter((c) => {
        const body = this.touching(c.r);
        if (body) hits.push({ comet: c, body });
        else if (Math.hypot(...c.r) > 520) hits.push({ comet: c, body: null });
        else return true;
        return false;
      });
    }
    this.keepMoons();
    return hits;
  }

  /** Run the system backwards. Leapfrog is reversible, so this really does retrace every orbit. */
  rewind(dt: number): Hit<P, C>[] {
    this.reverse();
    const hits = this.advance(dt);
    this.reverse();
    return hits;
  }
  private reverse() {
    for (const b of [...this.planets, ...this.moons, ...this.comets]) for (let i = 0; i < 3; i++) b.v[i] = -b.v[i];
    for (let i = 0; i < this.beltVel.length; i++) this.beltVel[i] = -this.beltVel[i];
  }

  touching(r: Triple): P | 'sun' | null {
    if (Math.hypot(...r) < SUN_RADIUS) return 'sun';
    return this.planets.find((p) => Math.hypot(r[0] - p.r[0], r[1] - p.r[1], r[2] - p.r[2]) < p.radius + 0.12) || null;
  }

  beltStep(h: number) {
    const P = this.beltPos,
      V = this.beltVel,
      gm = GM_SUN * this.sun * h;
    for (let i = 0; i < P.length; i += 3) {
      const d2 = P[i] * P[i] + P[i + 1] * P[i + 1] + P[i + 2] * P[i + 2] + 4,
        s = gm / (d2 * Math.sqrt(d2));
      V[i] -= P[i] * s;
      V[i + 1] -= P[i + 1] * s;
      V[i + 2] -= P[i + 2] * s;
      P[i] += V[i] * h;
      P[i + 1] += V[i + 1] * h;
      P[i + 2] += V[i + 2] * h;
    }
    // A comet ploughing through the belt scatters what it passes.
    for (const c of this.comets) {
      for (let i = 0; i < P.length; i += 3) {
        const x = P[i] - c.r[0],
          y = P[i + 1] - c.r[1],
          z = P[i + 2] - c.r[2],
          d2 = x * x + y * y + z * z;
        if (d2 < 9) {
          const k = (h * 26) / (d2 + 0.6);
          V[i] += x * k + c.v[0] * h * 0.25;
          V[i + 1] += y * k;
          V[i + 2] += z * k + c.v[2] * h * 0.25;
        }
      }
    }
  }

  /** Where a comet thrown now would travel, with the planets moving too. */
  predict(r0: Triple, v0: Triple, steps = 420, h = 0.045) {
    const ghost = Object.create(Gravity.prototype) as Gravity;
    ghost.sun = this.sun;
    ghost.planets = this.planets.map((p) => ({ ...(p as Body), r: [...p.r], v: [...p.v], a: [...p.a] }));
    const c: Mover = { r: [...r0], v: [...v0], a: ghost.pull(r0, null, COMET_BOOST) },
      path: number[] = [...r0];
    for (let i = 0; i < steps; i++) {
      for (const p of ghost.planets) {
        const d2 = p.r[0] ** 2 + p.r[1] ** 2 + p.r[2] ** 2,
          s = (-GM_SUN * this.sun) / (d2 * Math.sqrt(d2));
        p.v[0] += p.r[0] * s * h;
        p.v[1] += p.r[1] * s * h;
        p.v[2] += p.r[2] * s * h;
        ghost.drift(p, h);
      }
      ghost.kick(c, h / 2);
      ghost.drift(c, h);
      c.a = ghost.pull(c.r, null, COMET_BOOST);
      ghost.kick(c, h / 2);
      path.push(...c.r);
      const hit = ghost.touching(c.r);
      if (hit) return { path, hit: hit === 'sun' ? 'sun' : hit.key };
    }
    return { path, hit: null };
  }

  /** The conic section a body is on right now, as points running backwards from the body. */
  orbitPoints(b: Mover, out: Float32Array, count: number) {
    const mu = GM_SUN * this.sun,
      [x, y, z] = b.r,
      [vx, vy, vz] = b.v;
    const line = () => {
      for (let i = 0; i < count; i++) {
        const t = (i / (count - 1)) * 30;
        out[i * 3] = x - vx * t;
        out[i * 3 + 1] = y - vy * t;
        out[i * 3 + 2] = z - vz * t;
      }
    };
    if (mu < 20) return line();
    const hx = y * vz - z * vy,
      hy = z * vx - x * vz,
      hz = x * vy - y * vx,
      h2 = hx * hx + hy * hy + hz * hz,
      r = Math.hypot(x, y, z);
    const ex = (vy * hz - vz * hy) / mu - x / r,
      ey = (vz * hx - vx * hz) / mu - y / r,
      ez = (vx * hy - vy * hx) / mu - z / r;
    const e = Math.hypot(ex, ey, ez),
      h = Math.sqrt(h2),
      p = h2 / mu;
    const X = [x / r, y / r, z / r],
      Y = [(hy * X[2] - hz * X[1]) / h, (hz * X[0] - hx * X[2]) / h, (hx * X[1] - hy * X[0]) / h];
    const nu0 = Math.atan2(-(ex * Y[0] + ey * Y[1] + ez * Y[2]), ex * X[0] + ey * X[1] + ez * X[2]);
    let span = Math.PI * 2;
    if (e > 0.985) span = Math.max(0.05, nu0 + Math.acos(Math.max(-1, -1 / e)) * 0.94);
    for (let i = 0; i < count; i++) {
      const d = (-i / (count - 1)) * span,
        rr = Math.min(700, p / Math.max(1e-3, 1 + e * Math.cos(nu0 + d))),
        c = Math.cos(d) * rr,
        s = Math.sin(d) * rr;
      out[i * 3] = X[0] * c + Y[0] * s;
      out[i * 3 + 1] = X[1] * c + Y[1] * s;
      out[i * 3 + 2] = X[2] * c + Y[2] * s;
    }
  }
}

// Planets are given real mass ratios for each other, but pull harder on comets
// so that a near miss bends the path enough to see.
export const COMET_BOOST = 22;
