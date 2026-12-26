// Everything sculpted for Taith: coral, a turtle, and the people of the sea bed in their diving dress. Bones are numbered as in
// src/engine/figure.ts, so these people walk like everyone else.
import { ball, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from '../clay.mjs';
import {
  ARM,
  boot,
  both,
  CAPE,
  CHEST,
  coat,
  creases,
  FOOT,
  FORE,
  hand,
  HEAD,
  HIPS,
  apart,
  SHIN,
  skirt,
  spine,
  THIGH,
} from '../figures.mjs';
import { body } from '../rooms.mjs';

const { sin, cos, abs, exp, hypot, max, sqrt, atan2 } = Math;
let seed = 1;
const R = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- coral, about one unit across
/** Antlers: every branch forks, and ends in a pale growing tip. */
function staghorn() {
  seed = 7;
  const out = [],
    grow = (a, dir, long, r, depth) => {
      const b = a.map((v, i) => v + dir[i] * long);
      out.push({ d: limb(a, b, r, r * 0.8), look: depth ? '' : 'trim', bone: 0, k: 0.035 });
      if (!depth) return;
      const n = depth > 2 ? 3 : 2,
        from = R() * 6.283;
      for (let i = 0; i < n; i++) {
        const t = from + (i / n) * 6.283 + R() * 0.7,
          w = 0.5 + R() * 0.25,
          d = [dir[0] + cos(t) * w, dir[1] * 0.9 + 0.22, dir[2] + sin(t) * w],
          l = hypot(...d);
        grow(
          b,
          d.map((v) => v / l),
          long * (0.72 + R() * 0.2),
          r * 0.8,
          depth - 1,
        );
      }
    };
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + R();
    grow([cos(a) * 0.05, -0.08, sin(a) * 0.05], [cos(a) * 0.62, 0.78, sin(a) * 0.62], 0.3, 0.064, 3);
  }
  return out;
}
/** A table: one stalk, and a wide plate of short fingers that all reach for the light. */
function table() {
  const plate = (cx, cy, cz, w, tip) => (x, y, z) => {
    x -= cx;
    z -= cz;
    y -= cy + x * tip;
    const a = atan2(z, x),
      r = hypot(x, z),
      rim = w * (1 + 0.1 * sin(a * 3 + 1) + 0.06 * sin(a * 7 + 2) + 0.03 * sin(a * 17)),
      t = Math.min(1, r / rim),
      mid = 0.09 * t * t,
      thick = mix(0.055, 0.022, t);
    return max(abs(y - mid) - thick, r - rim) * 0.75;
  };
  const fingers = (d) =>
    rough(d, (x, y, z) => {
      const n = 21,
        u = x * n + 0.5 * sin(z * 9),
        v = z * n + 0.5 * sin(x * 11),
        q = 0.5 + 0.5 * sin(u) * sin(v);
      return y > 0.3 ? 0.028 * q * q + 0.006 * noise(x * 14, y * 14, z * 14) : 0.005 * noise(x * 12, y * 12, z * 12);
    });
  return [
    { d: limb([0, -0.12, 0], [0.02, 0.4, 0], 0.17, 0.2), look: 'dark', bone: 0, k: 0.02 },
    { d: fingers(plate(0, 0.45, 0, 0.92, 0.04)), bone: 0, k: 0.1 },
    { d: fingers(plate(0.42, 0.31, 0.3, 0.5, -0.1)), bone: 0, k: 0.04 },
    {
      d: (x, y, z) => {
        const a = atan2(z, x);
        return (
          hypot(
            hypot(x, z) - 0.92 * (1 + 0.1 * sin(a * 3 + 1) + 0.06 * sin(a * 7 + 2) + 0.03 * sin(a * 17)),
            y - 0.545 - x * 0.04,
          ) - 0.03
        );
      },
      look: 'trim',
      bone: 0,
      k: 0.03,
    },
  ];
}
/** A boulder of brain coral, with one long wandering groove. */
function brain() {
  const groove = (x, y, z) => {
    const w = noise(x * 2.6, y * 2.6, z * 2.6) * 1.6 + noise(x * 5.4 + 4, y * 5.4, z * 5.4) * 0.55;
    return abs(sin(w * 7.5));
  };
  const lump = join(
    0.25,
    ball([0, 0.22, 0], [0.62, 0.48, 0.58]),
    ball([0.4, 0.12, 0.22], [0.36, 0.3, 0.34]),
    ball([-0.3, 0.1, 0.34], [0.3, 0.25, 0.28]),
  );
  return [{ d: rough(lump, (x, y, z) => 0.05 * sqrt(groove(x, y, z)) - 0.035), bone: 0, look: '' }];
}
/** Sponges: open pipes with ridged walls. */
function pipes() {
  seed = 23;
  return [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = i * 2.4,
      far = i ? 0.2 + (i % 3) * 0.07 : 0,
      tall = 0.48 + R() * 0.5,
      r = 0.095 + R() * 0.045,
      from = [cos(a) * far, -0.1, sin(a) * far],
      to = [cos(a) * (far + 0.13), tall, sin(a) * (far + 0.13)],
      wall = limb(from, to, r * 0.72, r, (t, q) => 0.009 * sin(q * 9 + t * 3) + 0.006 * sin(t * 31)),
      hole = limb(
        [mix(from[0], to[0], 0.35), tall * 0.3, mix(from[2], to[2], 0.35)],
        [to[0] * 1.02, tall + r * 1.4, to[2] * 1.02],
        r * 0.45,
        r * 0.72,
      ),
      flat = (x, y, z) => y - tall - 0.02 * sin(atan2(z - to[2], x - to[0]) * 3 + i);
    return {
      d: cut((x, y, z) => max(wall(x, y, z), flat(x, y, z)), hole, 0.02),
      look: i % 4 === 3 ? 'trim' : '',
      bone: 0,
      k: 0.03,
    };
  });
}
/** Leaves of stone that curl round one another, like a cabbage. */
function lettuce() {
  const leaf = (turn, r, low, tall, lean) => (x, y, z) => {
    const c = cos(turn),
      s = sin(turn),
      u = x * c - z * s,
      w = x * s + z * c,
      h = (y - low) / tall,
      a = atan2(u, w),
      rad = r + lean * h + 0.055 * h * sin(a * 9 + turn * 3) + 0.03 * h * sin(a * 17 + 1),
      d = abs(hypot(u, w) - rad) - mix(0.03, 0.016, h);
    return max(d * 0.62, y - low - tall * (1 + 0.14 * sin(a * 5 + turn)), low - y, abs(a) * r - r * 1.25);
  };
  const out = [{ d: ball([0, 0.02, 0], [0.4, 0.2, 0.4]), look: 'dark', bone: 0, k: 0.03 }];
  for (let i = 0; i < 11; i++) {
    const r = 0.1 + i * 0.047;
    out.push({
      d: leaf(i * 2.4, r, -0.06, 0.5 - i * 0.018, 0.12 + i * 0.026),
      look: i % 3 === 1 ? 'trim' : '',
      bone: 0,
      k: 0.02,
    });
  }
  return out;
}
/** An anemone: a stout foot and a crown of arms that drift. */
function anemone() {
  seed = 5;
  const out = [
    {
      d: rough(limb([0, -0.1, 0], [0, 0.2, 0], 0.26, 0.33), (x, y, z) => 0.012 * sin(atan2(z, x) * 16)),
      look: 'dark',
      bone: 0,
      k: 0.02,
    },
  ];
  for (let i = 0; i < 64; i++) {
    const t = sqrt((i + 0.5) / 64),
      a = i * 2.39996,
      lean = 0.3 + t * 1.0,
      l = 0.36 + R() * 0.16,
      from = [cos(a) * t * 0.3, 0.2, sin(a) * t * 0.3],
      mid = [from[0] + cos(a) * lean * l * 0.45, 0.2 + l * 0.62, from[2] + sin(a) * lean * l * 0.45],
      end = [mid[0] + cos(a) * lean * l * 0.42, mid[1] + l * (0.62 - t * 0.55), mid[2] + sin(a) * lean * l * 0.42],
      sway = (x, y) => step(0.2, 0.85, y);
    out.push(
      { d: limb(from, mid, 0.036, 0.03), bone: 0, sway, k: 0.012 },
      { d: limb(mid, end, 0.03, 0.026), bone: 0, sway, k: 0.012 },
    );
    out.push({ d: ball(end, 0.035), look: 'trim', bone: 0, sway, k: 0.012 });
  }
  return out;
}
/** Loose rock with old growth on it. */
const boulder = () => [
  {
    d: rough(
      join(
        0.12,
        slab([0, 0.16, 0], [0.5, 0.3, 0.4], 0.2, 0.4, 0.2),
        slab([0.36, 0.05, 0.26], [0.3, 0.2, 0.26], 0.14, 1.1, -0.2),
        ball([-0.32, 0.06, 0.2], [0.26, 0.2, 0.24]),
      ),
      (x, y, z) =>
        0.055 * noise(x * 5, y * 6, z * 5) +
        0.03 * noise(x * 12, y * 12, z * 12) +
        0.012 * noise(x * 28, y * 28, z * 28),
    ),
    bone: 0,
  },
];

// ---------------------------------------------------------------- a turtle, facing +z. The shader beats what is far out to the sides.
function turtle() {
  const shell = ball([0, 0.04, 0], [0.42, 0.2, 0.52]),
    scutes = (x, y, z) => {
      const u = x * 4.4,
        v = z * 3.3,
        a = abs(((u + 100.5) % 1) - 0.5),
        b = abs(((v + 100 + (Math.floor(u + 100.5) % 2) * 0.5) % 1) - 0.5);
      return y > 0.03 ? 0.011 * step(0.5, 0.4, max(a, b)) + 0.012 * exp(-((x / 0.03) ** 2)) : 0;
    };
  return [
    { d: cut(rough(shell, scutes), slab([0, -0.3, 0], [1, 0.32, 1])), bone: 0, k: 0.004 },
    { d: ball([0, 0.0, 0], [0.36, 0.115, 0.47]), look: 'trim', bone: 0, k: 0.01 },
    { d: ring([0, 0.025, 0], 0.425, 0.02, 0, 1.23), bone: 0, k: 0.02 },
    { d: limb([0, 0.02, 0.42], [0, 0.05, 0.64], 0.095, 0.078), look: 'skin', bone: 0, k: 0.03 },
    { d: ball([0, 0.065, 0.7], [0.082, 0.078, 0.115]), look: 'skin', bone: 0, k: 0.03 },
    { d: ball([0, 0.04, 0.79], [0.036, 0.034, 0.045]), look: 'dark', bone: 0, k: 0.02 },
    ...[1, -1].flatMap((s) => [
      { d: ball([s * 0.066, 0.085, 0.74], 0.017), look: 'dark', bone: 0, k: 0.002 },
      {
        d: (x, y, z) => {
          const t = Math.min(1, max(0, (s * x - 0.28) / 0.62)),
            mid = 0.32 + 0.12 * sin(t * 2.4) - 0.34 * t * t,
            wide = 0.115 * (1 - t * t * 0.75) + 0.01;
          return max(hypot(max(abs(z - mid) - wide, 0), y - 0.0) - 0.02 * (1.1 - t), s * x - 0.92, 0.25 - s * x) * 0.8;
        },
        look: 'skin',
        bone: 0,
        k: 0.02,
      },
      { d: ball([s * 0.35, -0.01, -0.44], [0.17, 0.022, 0.1]), look: 'skin', bone: 0, k: 0.03 },
    ]),
    { d: limb([0, 0, -0.48], [0, -0.01, -0.62], 0.035, 0.01), look: 'skin', bone: 0, k: 0.03 },
  ];
}

// ---------------------------------------------------------------- people
/** A copper helmet with a round window in front, one on each side, and a small one over the brow. */
function helmet(c, r, { bars = false, face = true } = {}) {
  const [, y, z] = c,
    ball2 = ball(c, [r, r * 1.05, r * 1.02]),
    port = (turn, tip, R0, out = 0.94) => {
      const d = [sin(turn) * cos(tip), sin(tip), cos(turn) * cos(tip)],
        at = [c[0] + d[0] * r * out, y + d[1] * r * out * 1.05, z + d[2] * r * out * 1.02],
        u = [cos(turn), 0, -sin(turn)],
        v = [-sin(tip) * sin(turn), cos(tip), -sin(tip) * cos(turn)],
        to = (px, py, pz) => {
          const q = [px - at[0], py - at[1], pz - at[2]],
            dot = (w) => q[0] * w[0] + q[1] * w[1] + q[2] * w[2];
          return [dot(u), dot(v), dot(d)];
        };
      return {
        hole: (px, py, pz) => {
          const [a, b, e] = to(px, py, pz);
          return max(hypot(a, b) - R0, abs(e) - 0.05);
        },
        rim: (px, py, pz) => {
          const [a, b, e] = to(px, py, pz);
          return hypot(hypot(a, b) - R0, max(abs(e - 0.004) - 0.008, 0)) - 0.0088;
        },
        pane: (px, py, pz) => {
          const [a, b, e] = to(px, py, pz);
          return max(hypot(a, b) - R0, abs(e + 0.006) - 0.004);
        },
        grid: (px, py, pz) => {
          const [a, b, e] = to(px, py, pz),
            near = max(hypot(a, b) - R0, 0);
          return Math.min(hypot(a, e - 0.012, near), hypot(abs(b) - R0 * 0.4, e - 0.012, near)) - 0.0034;
        },
      };
    },
    front = port(0, 0.0, r * 0.56, 0.96),
    sides = [port(1.42, 0, r * 0.36), port(-1.42, 0, r * 0.36)],
    brow = port(0, 1.02, r * 0.27);
  let shell = cut(ball2, ball(c, [r * 0.8, r * 0.85, r * 0.82]), 0.002);
  for (const p of [front, ...sides, brow]) shell = cut(shell, p.hole, 0.002);
  const on = { bone: HEAD, k: 0.002 };
  return [
    { d: shell, look: 'metal', ...on },
    ...[front, ...sides, brow].flatMap((p, i) => [
      { d: p.rim, look: 'trim', ...on },
      ...(i || !face ? [{ d: p.pane, look: 'glass', ...on }] : []),
      ...(bars && i ? [{ d: p.grid, look: 'metal', ...on }] : []),
    ]),
    // A lock at the back, a valve and the elbow where the air goes in.
    { d: ball([r * 0.62, y - r * 0.45, z + r * 0.62], [0.013, 0.013, 0.013]), look: 'trim', ...on },
    {
      d: limb([-r * 0.35, y + r * 0.45, z - r * 0.8], [-r * 0.4, y + r * 0.3, z - r * 1.22], 0.017, 0.015),
      look: 'trim',
      ...on,
    },
    {
      d: limb([r * 0.35, y + r * 0.45, z - r * 0.8], [r * 0.4, y + r * 0.3, z - r * 1.18], 0.013, 0.012),
      look: 'trim',
      ...on,
    },
  ];
}
/** A face behind the glass. */
const face = (y, z) => [
  { d: ball([0, y, z], [0.05, 0.066, 0.052]), look: 'skin', bone: HEAD, k: 0.002 },
  { d: ball([0, y - 0.004, z + 0.052], [0.008, 0.015, 0.01]), look: 'skin', bone: HEAD, k: 0.008 },
  ...both((s) => [
    { d: ball([s * 0.02, y + 0.01, z + 0.047], [0.0085, 0.0055, 0.007]), look: 'dark', bone: HEAD, k: 0.002 },
  ]),
  { d: ball([0, y + 0.036, z - 0.008], [0.055, 0.042, 0.055]), look: 'dark', bone: HEAD, k: 0.004 },
];
/** Standard dress: thick canvas that hangs in folds, a corselet bolted on, lead on the chest and on the boots. */
function deepdiver() {
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      {
        d: apart(s, limb([hip[0], 0.5, 0], knee, 0.075, 0.062, creases(0.01, 24, 0.2, 0.92))),
        bone: THIGH[i],
        k: 0.014,
      },
      {
        d: apart(s, limb(knee, [ankle[0], 0.12, ankle[2]], 0.062, 0.053, creases(0.0095, 26, 0.1, 0.85))),
        bone: SHIN[i],
        k: 0.01,
      },
      { d: ring([ankle[0], 0.135, ankle[2]], 0.047, 0.0085), look: 'dark', bone: SHIN[i], k: 0.004 },
      ...boot(s, i, ankle, 'dark', 'metal'),
      { d: ball([ankle[0], 0.034, ankle[2] + 0.095], [0.038, 0.027, 0.028]), look: 'trim', bone: FOOT[i], k: 0.004 },
      { d: ring([ankle[0], 0.066, ankle[2] + 0.02], 0.042, 0.006, 0.5), look: 'skin', bone: FOOT[i], k: 0.003 },
      { d: limb(a, e, 0.056, 0.049, creases(0.0085, 26, 0.35, 0.92)), bone: ARM[i], k: 0.03 },
      { d: limb(e, [w[0], w[1] + 0.02, w[2]], 0.049, 0.036, creases(0.0075, 26, 0.08, 0.75)), bone: FORE[i], k: 0.02 },
      { d: ring([w[0], w[1] + 0.014, w[2] - 0.002], 0.031, 0.0085, 0.1), look: 'dark', bone: FORE[i], k: 0.003 },
      ...hand(s, i, w, 'skin'),
    ]),
    {
      d: rough(
        join(
          0.08,
          ball([0, 0.52, 0], [0.125, 0.1, 0.1]),
          ball([0, 0.63, 0.002], [0.122, 0.11, 0.096]),
          ball([0, 0.725, 0], [0.13, 0.09, 0.092]),
        ),
        (x, y, z) => 0.0065 * sin(y * 92 + sin(x * 22 + z * 9) * 1.4) * exp(-(((y - 0.6) / 0.07) ** 2)),
      ),
      bone: spine,
      k: 0.03,
    },
    // corselet: a collar of copper over the shoulders, with a row of bolts
    {
      d: cut(join(0.02, ball([0, 0.755, 0], [0.138, 0.078, 0.108])), slab([0, 0.64, 0], [0.3, 0.075, 0.3]), 0.004),
      look: 'metal',
      bone: CHEST,
      k: 0.003,
    },
    { d: ring([0, 0.722, 0], 0.13, 0.0085, 0, 0.79), look: 'trim', bone: CHEST, k: 0.002 },
    ...Array.from({ length: 10 }, (_, i) => {
      const a = i * 0.628 + 0.31;
      return { d: ball([sin(a) * 0.129, 0.734, cos(a) * 0.102], 0.0098), look: 'trim', bone: CHEST, k: 0.001 };
    }),
    { d: ring([0, 0.823, 0], 0.074, 0.0125), look: 'trim', bone: CHEST, k: 0.003 },
    // lead weights, front and back, on a rope
    { d: slab([0, 0.655, 0.108], [0.042, 0.048, 0.016], 0.014, 0, -0.05), look: 'dark', bone: CHEST, k: 0.004 },
    { d: slab([0, 0.655, -0.106], [0.05, 0.055, 0.018], 0.014, 0, 0.05), look: 'dark', bone: CHEST, k: 0.004 },
    ...both((s) => [
      {
        d: limb([s * 0.03, 0.69, 0.114], [s * 0.066, 0.812, 0.062], 0.006, 0.006, (t) => 0.0012 * sin(t * 120)),
        look: 'skin',
        bone: CHEST,
        k: 0.002,
      },
    ]),
    { d: ring([0, 0.545, 0.0], 0.118, 0.012, 0.03, 0.82), look: 'dark', bone: HIPS, k: 0.004 },
    { d: slab([0, 0.545, 0.1], [0.021, 0.017, 0.007], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    { d: limb([0.115, 0.55, 0.02], [0.125, 0.44, 0.03], 0.013, 0.01), look: 'metal', bone: HIPS, k: 0.003 },
    {
      d: rough(
        ball([-0.115, 0.5, 0.03], [0.034, 0.05, 0.042]),
        (x, y, z) => 0.0035 * sin(x * 210 + y * 210) * sin(y * 210 - z * 210),
      ),
      look: 'skin',
      bone: HIPS,
      k: 0.004,
    },
    ...helmet([0, 0.916, 0.0], 0.1, { bars: true }),
    ...face(0.913, 0.014),
  ];
}
/** Lighter dress for those who go far: a coat of woven weed that trails in the current, and a small helmet with a wide glass. */
function drifter() {
  const c = [0, 0.912, 0.002],
    window2 = ball([0, 0.908, 0.07], [0.07, 0.062, 0.066]);
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      {
        d: apart(s, limb([hip[0], 0.5, 0], knee, 0.06, 0.046, creases(0.004, 40, 0.1, 0.94))),
        look: 'dark',
        bone: THIGH[i],
        k: 0.012,
      },
      {
        d: apart(s, limb(knee, [ankle[0], 0.1, ankle[2]], 0.046, 0.037, creases(0.004, 40, 0.08, 0.85))),
        look: 'dark',
        bone: SHIN[i],
        k: 0.008,
      },
      {
        d: limb([ankle[0], 0.21, ankle[2]], [ankle[0], 0.1, ankle[2]], 0.043, 0.04, (t) => 0.004 * sin(t * 30)),
        look: 'trim',
        bone: SHIN[i],
        k: 0.004,
      },
      ...boot(s, i, ankle, 'dark', 'dark'),
      { d: limb(a, e, 0.046, 0.04, creases(0.005, 32, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      {
        d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.04, 0.043, creases(0.005, 30, 0.1, 0.6)),
        bone: FORE[i],
        sway: (x, y) => coat(y, 0.58, 0.48, 0.25),
        k: 0.02,
      },
      ...hand(s, i, w, 'dark'),
    ]),
    {
      d: drape({
        top: 0.83,
        foot: 0.27,
        wide: (h) => 0.116 - 0.016 * sin(h * 3.1) + 0.05 * step(0.5, 0, h),
        deep: (h) => 0.084 + 0.05 * step(0.5, 0, h),
        fold: (h) => mix(0.018, 0.003, step(0, 0.6, h)),
        count: 9,
      }),
      bone: skirt,
      sway: (x, y) => coat(y, 0.6, 0.27, 0.9),
      k: 0.012,
    },
    { d: ring([0, 0.555, 0.004], 0.1, 0.014, 0.03, 0.82), look: 'dark', bone: HIPS, k: 0.004 },
    { d: slab([0.03, 0.555, 0.088], [0.018, 0.015, 0.007], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    // the cape: strands of weed, layered like feathers
    ...[
      [0.6, 0.152, 0.13, 0.028],
      [0.46, 0.142, 0.12, 0.0],
    ].map(([foot, w, d, back], i) => ({
      d: rough(
        drape({
          top: 0.862,
          foot: foot - 0.02,
          wide: (h) => mix(w, 0.07, step(0.2, 1, h)),
          deep: (h) => mix(d, 0.066, step(0.25, 1, h)),
          fold: (h) => mix(0.021, 0.003, step(0, 0.95, h)),
          count: 13 + i * 2,
          mid: (h) => [0, mix(-0.03 - back, -0.004, h)],
        }),
        (x, y, z) => 0.003 * sin(atan2(z, x) * 46 + y * 30),
      ),
      look: i ? 'trim' : '',
      bone: (x, y) => [
        [CHEST, step(0.52, 0.74, y)],
        [CAPE, 1 - step(0.52, 0.74, y)],
      ],
      sway: (x, y) => coat(y, 0.8, 0.46, 1),
      k: 0.004,
      front: true,
    })),
    { d: ring([0, 0.826, 0.0], 0.07, 0.0145), look: 'metal', bone: CHEST, k: 0.004 },
    {
      d: cut(cut(ball(c, [0.09, 0.096, 0.095]), ball(c, [0.081, 0.087, 0.086]), 0.002), window2, 0.004),
      look: 'metal',
      bone: HEAD,
      k: 0.003,
    },
    {
      d: (x, y, z) => {
        const q = hypot(x / 0.064, (y - 0.908) / 0.057),
          g = hypot(x / 0.064 ** 2, (y - 0.908) / 0.057 ** 2) || 1;
        return hypot((q * (q - 1)) / g, z - 0.068 + 4.6 * x * x) - 0.0075;
      },
      look: 'trim',
      bone: HEAD,
      k: 0.002,
    },
    ...face(0.908, 0.004),
    // a lamp on the brow, and a bottle of air across the back
    { d: slab([0, 1.003, 0.03], [0.017, 0.016, 0.022], 0.007), look: 'metal', bone: HEAD, k: 0.004 },
    { d: ball([0, 1.003, 0.052], [0.013, 0.013, 0.007]), look: 'light', bone: HEAD, k: 0.001 },
    { d: limb([-0.085, 0.69, -0.13], [0.085, 0.71, -0.13], 0.035, 0.035), look: 'metal', bone: CHEST, k: 0.004 },
    {
      d: limb([0.12, 0.712, -0.125], [0.066, 0.87, -0.07], 0.0085, 0.0085, (t) => 0.0014 * sin(t * 90)),
      look: 'dark',
      bone: CHEST,
      k: 0.002,
    },
  ].map(({ front, ...p }) =>
    front ? { ...p, d: cut(p.d, slab([0, 0.6, 0.12], [0.075, 0.215, 0.1], 0.03), 0.01) } : p,
  );
}
/** The visitor, dressed for the deep: a smooth suit with bright seams, a round glass helmet, two bottles and fins on the heels. */
function diver() {
  const c = [0, 0.908, 0.006];
  const seam = (d, look, bone, k = 0.003) => ({ d, look, bone, k });
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      {
        d: apart(s, limb([hip[0], 0.49, 0], knee, 0.064, 0.046, creases(0.0026, 60, 0.06, 0.95))),
        bone: THIGH[i],
        k: 0.014,
      },
      {
        d: apart(
          s,
          join(
            0.03,
            limb(knee, [ankle[0], 0.1, ankle[2]], 0.045, 0.035),
            ball([knee[0], 0.2, -0.014], [0.042, 0.07, 0.042]),
          ),
        ),
        bone: SHIN[i],
        k: 0.01,
      },
      {
        d: ball([knee[0], knee[1] + 0.002, knee[2] + 0.022], [0.034, 0.044, 0.03]),
        look: 'dark',
        bone: SHIN[i],
        k: 0.005,
      },
      seam(limb([hip[0] + s * 0.056, 0.47, 0.004], [knee[0] + s * 0.044, 0.3, 0.006], 0.012, 0.009), 'trim', THIGH[i]),
      seam(limb([knee[0] + s * 0.04, 0.24, 0.0], [ankle[0] + s * 0.034, 0.12, -0.006], 0.009, 0.008), 'trim', SHIN[i]),
      ...boot(s, i, ankle, 'dark', 'dark'),
      // a short fin, strapped over the toes
      {
        d: (x, y, z) => {
          const u = z - ankle[2] - 0.05,
            t = Math.min(1, max(0, u / 0.15)),
            wide = mix(0.034, 0.06, t);
          return (
            max(
              abs(x - ankle[0] - s * 0.008 * t) - wide,
              abs(y - 0.022 + 0.006 * t) -
                mix(0.013, 0.006, t) -
                0.004 * exp(-(((abs(x - ankle[0]) - wide * 0.8) / 0.007) ** 2)),
              -u,
              u - 0.15 + 0.012 * cos((x - ankle[0]) * 50),
            ) * 0.9
          );
        },
        look: 'trim',
        bone: FOOT[i],
        k: 0.006,
      },
      { d: ring([ankle[0], 0.05, ankle[2] + 0.018], 0.043, 0.006, 0.7), look: 'dark', bone: FOOT[i], k: 0.003 },
      { d: ball([a[0] + s * 0.002, a[1], a[2]], [0.052, 0.054, 0.052]), bone: ARM[i], k: 0.026 },
      { d: limb(a, e, 0.046, 0.037, creases(0.0024, 60, 0.92)), bone: ARM[i], k: 0.02 },
      { d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.037, 0.028, creases(0.0024, 60, 0.06)), bone: FORE[i], k: 0.016 },
      seam(
        limb([a[0] + s * 0.042, a[1] - 0.01, a[2]], [e[0] + s * 0.036, e[1] + 0.02, e[2]], 0.0095, 0.008),
        'trim',
        ARM[i],
      ),
      { d: ring([w[0], w[1] + 0.014, w[2] - 0.002], 0.027, 0.0075, 0.1), look: 'metal', bone: FORE[i], k: 0.003 },
      ...(i
        ? []
        : [
            {
              d: slab([w[0] + s * 0.012, w[1] + 0.05, w[2] + 0.026], [0.018, 0.024, 0.008], 0.006, 0.3),
              look: 'light',
              bone: FORE[i],
              k: 0.002,
            },
          ]),
      ...hand(s, i, w, 'dark'),
    ]),
    { d: ball([0, 0.515, 0], [0.105, 0.085, 0.08]), bone: HIPS, k: 0.03 },
    {
      d: rough(
        join(0.07, ball([0, 0.62, 0.002], [0.095, 0.1, 0.072]), ball([0, 0.735, 0], [0.118, 0.094, 0.084])),
        (x, y, z) => 0.0024 * sin(y * 150 + z * 14) * exp(-(((y - 0.605) / 0.03) ** 2)),
      ),
      bone: spine,
      k: 0.03,
    },
    // vest with pockets, and the straps over the shoulders
    {
      d: cut(
        join(0.03, slab([0, 0.72, 0.004], [0.1, 0.075, 0.086], 0.042)),
        slab([0, 0.72, 0.1], [0.022, 0.09, 0.05], 0.01),
        0.006,
      ),
      look: 'dark',
      bone: CHEST,
      k: 0.004,
    },
    ...both((s) => [
      { d: slab([s * 0.06, 0.69, 0.088], [0.028, 0.034, 0.013], 0.009, s * 0.12), look: 'dark', bone: CHEST, k: 0.004 },
      { d: slab([s * 0.06, 0.716, 0.1], [0.024, 0.0055, 0.004], 0.003, s * 0.12), look: 'trim', bone: CHEST, k: 0.002 },
      { d: slab([s * 0.064, 0.765, 0.02], [0.013, 0.06, 0.076], 0.012), look: 'trim', bone: CHEST, k: 0.002 },
      // bottles
      {
        d: limb([s * 0.047, 0.585, -0.135], [s * 0.047, 0.8, -0.135], 0.043, 0.043),
        look: 'metal',
        bone: CHEST,
        k: 0.003,
      },
      {
        d: limb([s * 0.047, 0.82, -0.135], [s * 0.047, 0.866, -0.135], 0.013, 0.012),
        look: 'dark',
        bone: CHEST,
        k: 0.006,
      },
      { d: ring([s * 0.047, 0.65, -0.135], 0.043, 0.0055), look: 'trim', bone: CHEST, k: 0.002 },
      { d: ring([s * 0.047, 0.76, -0.135], 0.043, 0.0055), look: 'trim', bone: CHEST, k: 0.002 },
      {
        d: limb([s * 0.05, 0.862, -0.135], [s * 0.118, 0.8, -0.05], 0.0095, 0.0095, (t) => 0.0014 * sin(t * 80)),
        look: 'dark',
        bone: CHEST,
        k: 0.002,
      },
      {
        d: limb([s * 0.118, 0.8, -0.05], [s * 0.07, 0.742, 0.085], 0.0095, 0.0095, (t) => 0.0014 * sin(t * 90)),
        look: 'dark',
        bone: CHEST,
        k: 0.002,
      },
    ]),
    { d: slab([0, 0.866, -0.135], [0.05, 0.011, 0.011], 0.005), look: 'metal', bone: CHEST, k: 0.003 },
    { d: slab([0, 0.72, -0.176], [0.009, 0.05, 0.005], 0.004), look: 'light', bone: CHEST, k: 0.002 },
    { d: ring([0, 0.553, 0.0], 0.102, 0.0135, 0, 0.79), look: 'dark', bone: HIPS, k: 0.004 },
    ...[-0.075, -0.03, 0.045, 0.085].map((x) => ({
      d: slab([x, 0.553, 0.081 - x * x * 4], [0.017, 0.018, 0.012], 0.006, x * 5),
      look: 'metal',
      bone: HIPS,
      k: 0.002,
    })),
    // the helmet: glass nearly all round, held in a frame
    { d: ring([0, 0.832, 0.0], 0.07, 0.014), look: 'metal', bone: CHEST, k: 0.004 },
    {
      d: cut(
        cut(ball(c, [0.097, 0.099, 0.1]), ball(c, [0.09, 0.092, 0.093]), 0.002),
        (x, y, z) => max(0.0 - z + (y - 0.9) * 0.35, hypot(x / 1.05, y - 0.908) - 0.076),
        0.004,
      ),
      bone: HEAD,
      k: 0.003,
    },
    { d: ball([c[0], c[1], c[2] + 0.004], [0.0905, 0.0925, 0.0945]), look: 'glass', bone: HEAD, k: 0.001 },
    { d: slab([0, 1.004, -0.012], [0.012, 0.007, 0.062], 0.005), look: 'trim', bone: HEAD, k: 0.003 },
    ...both((s) => [
      { d: ball([s * 0.095, 0.905, -0.004], [0.013, 0.03, 0.03]), look: 'dark', bone: HEAD, k: 0.003 },
      {
        d: limb([s * 0.088, 0.965, -0.01], [s * 0.088, 0.965, 0.045], 0.0125, 0.0135),
        look: 'dark',
        bone: HEAD,
        k: 0.003,
      },
      { d: ball([s * 0.088, 0.965, 0.054], [0.0115, 0.0115, 0.006]), look: 'light', bone: HEAD, k: 0.001 },
    ]),
  ];
}
/** What the visitor holds on to when riding the manta: a padded harness, a rail and a lamp. Its top is at 0. */
function harness() {
  const back = ball([0, -2.2, 0], [3.4, 2.2, 5]),
    pad = (w, l, t) => (x, y, z) =>
      max(abs(back(x, y - t, z)) - 0.026, abs(x) - w - 0.05 * cos(z * 3), abs(z) - l) * 0.8;
  return [
    {
      d: rough(pad(0.62, 0.62, -0.04), (x, y, z) => 0.012 * abs(sin(x * 12)) * abs(sin(z * 12))),
      look: 'dark',
      bone: 0,
    },
    { d: rough(pad(0.86, 0.085, -0.03), (x) => 0.003 * sin(x * 70)), look: 'trim', bone: 0 },
    ...both((s) => [
      { d: limb([s * 0.36, -0.05, 0.42], [s * 0.3, 0.44, 0.47], 0.027, 0.023), look: 'metal', bone: 0 },
      { d: limb([s * 0.36, -0.03, 0.42], [s * 0.42, 0.1, -0.2], 0.018, 0.016), look: 'metal', bone: 0, k: 0.02 },
      { d: limb([s * 0.42, 0.1, -0.2], [s * 0.4, -0.06, -0.46], 0.016, 0.018), look: 'metal', bone: 0, k: 0.02 },
      { d: ring([s * 0.66, 0.0, 0], 0.06, 0.016), look: 'metal', bone: 0, k: 0.004 },
      {
        d: rough(
          limb([s * 0.42, 0.02, -0.4], [s * 0.42, 0.03, -0.02], 0.055, 0.055),
          (x, y, z) => 0.004 * noise(x * 20, y * 30, z * 30),
        ),
        look: 'trim',
        bone: 0,
        k: 0.01,
      },
    ]),
    {
      d: limb([-0.36, 0.44, 0.47], [0.36, 0.44, 0.47], 0.027, 0.027, (t) => 0.004 * sin(t * 90)),
      look: 'skin',
      bone: 0,
    },
    { d: limb([0, 0.44, 0.48], [0, 0.5, 0.56], 0.016, 0.014), look: 'metal', bone: 0 },
    { d: ball([0, 0.54, 0.59], [0.055, 0.06, 0.055]), look: 'light', bone: 0, k: 0.002 },
    { d: ring([0, 0.54, 0.59], 0.058, 0.01), look: 'metal', bone: 0, k: 0.002 },
    { d: ring([0, 0.6, 0.59], 0.03, 0.012), look: 'metal', bone: 0, k: 0.002 },
  ];
}

const reef = { lo: [-1.3, -0.16, -1.3], hi: [1.3, 1.35, 1.3] };
/** name: the shapes, the space they fill, and the size of the smallest detail in the full and the light version. */
export const models = {
  'taith-visitor': [diver(), body, 0.0076, 0.0125],
  'taith-deepdiver': [deepdiver(), body, 0.0125, 0.021],
  'taith-drifter': [drifter(), body, 0.0125, 0.021],
  'taith-harness': [harness(), { lo: [-1.7, -0.75, -0.8], hi: [1.7, 0.8, 0.8] }, 0.03, 0.05],
  'taith-turtle': [turtle(), { lo: [-1, -0.25, -0.75], hi: [1, 0.32, 0.95] }, 0.034, 0.045],
  'taith-staghorn': [staghorn(), reef, 0.032, 0.062],
  'taith-table': [table(), reef, 0.046, 0.08],
  'taith-brain': [brain(), reef, 0.038, 0.07],
  'taith-pipes': [pipes(), reef, 0.04, 0.068],
  'taith-lettuce': [lettuce(), reef, 0.05, 0.08],
  'taith-anemone': [anemone(), reef, 0.045, 0.07],
  'taith-boulder': [boulder(), reef, 0.05, 0.09],
};
