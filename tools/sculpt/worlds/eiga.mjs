// Everyone and everything sculpted for Eiga, the world of films. There is no air, so all of them wear pressure suits.
// People share the bones in figures.mjs. The dragon has its own, which src/engine/dragon.ts bends.
import { ball, cord, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from '../clay.mjs';
import { apart, both, creases, hand, spine } from '../figures.mjs';
import { body } from '../rooms.mjs';

const { sin, cos, exp, abs, hypot, max } = Math;
const HIPS = 0,
  CHEST = 1,
  HEAD = 2,
  THIGH = [3, 4],
  SHIN = [5, 6],
  FOOT = [7, 8],
  ARM = [9, 10],
  FORE = [11, 12],
  CAPE = 15;

/** A thick overshoe, with a sole that grips dust. */
const moonBoot = (s, i, a, look = '') => [
  { d: limb([a[0], 0.15, a[2]], [a[0], 0.06, a[2]], 0.05, 0.045), look, bone: SHIN[i], k: 0.008 },
  { d: ring([a[0], 0.152, a[2]], 0.045, 0.0085), look: 'dark', bone: SHIN[i], k: 0.003 },
  {
    d: cut(
      join(
        0.03,
        ball([a[0], 0.042, a[2] - 0.004], [0.044, 0.048, 0.05]),
        ball([a[0] + s * 0.004, 0.034, a[2] + 0.062], [0.044, 0.036, 0.054]),
      ),
      slab([a[0], -0.085, 0], [0.2, 0.1, 0.3]),
    ),
    look,
    bone: FOOT[i],
    k: 0.014,
  },
  {
    d: rough(
      cut(
        join(
          0.03,
          ball([a[0], 0.006, a[2] - 0.004], [0.047, 0.021, 0.054]),
          ball([a[0] + s * 0.004, 0.006, a[2] + 0.062], [0.047, 0.021, 0.058]),
        ),
        slab([a[0], -0.1, 0], [0.2, 0.1, 0.3]),
      ),
      (x, y, z) => 0.0018 * sin(z * 260),
    ),
    look: 'dark',
    bone: FOOT[i],
    k: 0.003,
  },
];
/** A joint that bends like a bellows. */
const bellows =
  (at, wide, deep, many = 60) =>
  (t) =>
    deep * exp(-(((t - at) / wide) ** 2)) * sin(t * many);

/** A helmet seen from outside: a shell, a wide visor with a rim, and the collar that it locks into. */
const helmet = ({ r = 0.1, y = 0.915, shell = '', wide = 0.078, tall = 0.062 }) => {
  const c = [0, y, 0.002],
    face = ball([0, y, 0.072], [wide + 0.006, tall + 0.004, 0.066]);
  return [
    { d: ring([0, 0.832, 0], 0.074, 0.0145), look: 'metal', bone: CHEST, k: 0.004 },
    { d: ring([0, 0.812, 0], 0.081, 0.011), look: 'dark', bone: CHEST, k: 0.004 },
    { d: cut(ball(c, [r, r * 1.03, r * 1.06]), face, 0.008), look: shell, bone: HEAD, k: 0.003 },
    {
      d: (x, yy, z) => {
        const a = wide - 0.002,
          b = tall - 0.001,
          q = hypot(x / a, (yy - y) / b),
          g = hypot(x / a ** 2, (yy - y) / b ** 2) || 1;
        return hypot((q * (q - 1)) / g, z - 0.077 + 4.6 * x * x) - 0.0085;
      },
      look: 'dark',
      bone: HEAD,
      k: 0.002,
    },
    { d: ball([0, y, 0.02], [r * 0.87, r * 0.74, r * 0.9]), look: 'glass', bone: HEAD, k: 0.001 },
  ];
};

/** The visitor, dressed for a place with no air: a thick white suit, a gold visor and a large pack. */
function moonwalker() {
  const legs = both((s, i, { hip, knee, ankle }) => [
    {
      d: apart(
        s,
        limb(
          [hip[0], 0.49, 0],
          knee,
          0.074,
          0.061,
          (t, a) => creases(0.006, 40, 0.1)(t, a) + bellows(0.95, 0.16, 0.005)(t),
        ),
      ),
      bone: THIGH[i],
      k: 0.012,
    },
    {
      d: apart(
        s,
        limb(
          knee,
          [ankle[0], 0.12, ankle[2]],
          0.06,
          0.054,
          (t, a) => bellows(0.04, 0.16, 0.005)(t) + creases(0.005, 36, 0.8)(t, a),
        ),
      ),
      bone: SHIN[i],
      k: 0.008,
    },
    { d: apart(s, ring([hip[0] + s * 0.003, 0.4, 0], 0.068, 0.0085, 0.05)), look: 'trim', bone: THIGH[i], k: 0.003 },
    { d: slab([hip[0] + s * 0.068, 0.36, 0.006], [0.017, 0.045, 0.036], 0.01), bone: THIGH[i], k: 0.006 },
    {
      d: slab([hip[0] + s * 0.079, 0.386, 0.006], [0.009, 0.013, 0.037], 0.004),
      look: 'dark',
      bone: THIGH[i],
      k: 0.002,
    },
    ...moonBoot(s, i, ankle),
  ]);
  const arms = both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
    { d: ball([a[0] + s * 0.006, a[1] - 0.002, a[2]], [0.064, 0.066, 0.064]), bone: ARM[i], k: 0.02 },
    { d: ring([a[0] - s * 0.012, a[1] + 0.002, a[2]], 0.058, 0.009, 0), look: 'metal', bone: CHEST, k: 0.003 },
    { d: limb(a, e, 0.056, 0.051, (t) => bellows(0.92, 0.2, 0.005)(t)), bone: ARM[i], k: 0.02 },
    {
      d: limb(
        e,
        [w[0], w[1] + 0.02, w[2]],
        0.051,
        0.041,
        (t, q) => bellows(0.05, 0.2, 0.005)(t) + creases(0.004, 36, 0.7)(t, q),
      ),
      bone: FORE[i],
      k: 0.018,
    },
    {
      d: ring([mix(a[0], e[0], 0.4), mix(a[1], e[1], 0.4), a[2] - 0.004], 0.055, 0.0085, 0),
      look: 'trim',
      bone: ARM[i],
      k: 0.003,
    },
    { d: ring([w[0], w[1] + 0.017, w[2] - 0.002], 0.039, 0.0095, 0.1), look: 'metal', bone: FORE[i], k: 0.003 },
    {
      d: slab([w[0] + s * 0.034, w[1] + 0.06, w[2]], [0.008, 0.026, 0.02], 0.004),
      look: 'dark',
      bone: FORE[i],
      k: 0.003,
    },
    ...hand(s, i, w, 'dark'),
  ]);
  const torso = [
    { d: ball([0, 0.52, 0], [0.122, 0.092, 0.096]), bone: HIPS, k: 0.03 },
    {
      d: rough(
        join(0.07, ball([0, 0.63, 0.002], [0.118, 0.11, 0.093]), ball([0, 0.735, 0], [0.13, 0.1, 0.1])),
        (x, y) => 0.005 * sin(y * 150) * exp(-(((y - 0.6) / 0.035) ** 2)),
      ),
      bone: spine,
      k: 0.03,
    },
    { d: slab([0, 0.735, 0.022], [0.104, 0.068, 0.086], 0.045), bone: CHEST, k: 0.01 },
    // The box on the chest, with its dials and hoses.
    { d: slab([0, 0.688, 0.118], [0.066, 0.042, 0.03], 0.01, 0, -0.08), bone: CHEST, k: 0.004 },
    { d: slab([0, 0.727, 0.121], [0.052, 0.007, 0.022], 0.004), look: 'dark', bone: CHEST, k: 0.002 },
    { d: slab([0.03, 0.692, 0.149], [0.018, 0.013, 0.004], 0.003, 0, -0.08), look: 'light', bone: CHEST, k: 0.001 },
    ...[-0.044, -0.022, 0].map((x) => ({
      d: ball([x, 0.69, 0.149], 0.0082),
      look: x ? 'dark' : 'trim',
      bone: CHEST,
      k: 0.001,
    })),
    ...both((s) => [
      { d: slab([s * 0.078, 0.75, 0.022], [0.014, 0.084, 0.094], 0.014), look: 'dark', bone: CHEST, k: 0.002 },
      {
        d: limb([s * 0.052, 0.67, 0.13], [s * 0.128, 0.64, 0.05], 0.0105, 0.0105, (t) => 0.0016 * sin(t * 80)),
        look: s > 0 ? 'trim' : 'dark',
        bone: CHEST,
        k: 0.002,
      },
      {
        d: limb([s * 0.128, 0.64, 0.05], [s * 0.115, 0.65, -0.1], 0.0105, 0.0105, (t) => 0.0016 * sin(t * 100)),
        look: s > 0 ? 'trim' : 'dark',
        bone: CHEST,
        k: 0.002,
      },
    ]),
    { d: ring([0, 0.556, 0.001], 0.115, 0.0125, 0, 0.82), look: 'metal', bone: HIPS, k: 0.004 },
    { d: slab([0.1, 0.52, 0.045], [0.022, 0.036, 0.028], 0.009, 0.5), look: 'dark', bone: HIPS, k: 0.004 },
  ];
  const pack = [
    { d: slab([0, 0.735, -0.15], [0.115, 0.15, 0.06], 0.024), bone: CHEST, k: 0.004 },
    { d: slab([0, 0.905, -0.142], [0.1, 0.032, 0.046], 0.014), bone: CHEST, k: 0.003 },
    { d: slab([0, 0.76, -0.212], [0.07, 0.085, 0.007], 0.006), look: 'trim', bone: CHEST, k: 0.002 },
    { d: slab([0, 0.645, -0.21], [0.085, 0.014, 0.008], 0.004), look: 'dark', bone: CHEST, k: 0.002 },
    { d: slab([0, 0.812, -0.22], [0.034, 0.0065, 0.004], 0.003), look: 'light', bone: CHEST, k: 0.001 },
    { d: slab([0, 0.578, -0.14], [0.09, 0.022, 0.048], 0.014), look: 'dark', bone: CHEST, k: 0.002 },
    ...both((s) => [
      { d: slab([s * 0.118, 0.74, -0.15], [0.006, 0.11, 0.04], 0.004), look: 'dark', bone: CHEST, k: 0.002 },
      { d: ball([s * 0.085, 0.9, -0.192], 0.0105), look: 'metal', bone: CHEST, k: 0.002 },
    ]),
    { d: ball([0.083, 1.032, -0.14], 0.008), look: 'light', bone: CHEST, k: 0.001 },
  ];
  const head = [
    ...helmet({ r: 0.107, wide: 0.083, tall: 0.066 }),
    // A hood that shades the visor from a Sun with no sky to soften it.
    {
      d: cut(ball([0, 0.918, 0.0], [0.118, 0.119, 0.121]), ball([0, 0.888, 0.112], [0.105, 0.088, 0.112]), 0.006),
      bone: HEAD,
      k: 0.002,
    },
    { d: slab([0, 1.03, -0.01], [0.012, 0.007, 0.07], 0.005), look: 'trim', bone: HEAD, k: 0.003 },
    ...both((s) => [
      { d: ball([s * 0.112, 0.92, -0.004], [0.012, 0.03, 0.03]), look: 'dark', bone: HEAD, k: 0.003 },
      { d: slab([s * 0.103, 0.966, 0.036], [0.011, 0.012, 0.024], 0.005), look: 'dark', bone: HEAD, k: 0.002 },
      { d: ball([s * 0.103, 0.966, 0.06], [0.0085, 0.0095, 0.005]), look: 'light', bone: HEAD, k: 0.001 },
    ]),
  ];
  return [...legs, ...arms, ...torso, ...pack, ...head];
}

/** Quilting: soft pads between rows of stitches. */
const quilt = (deep, many) => (t, a) => deep * (abs(sin(t * many)) - 0.6) + creases(0.003, 30, 0.9)(t, a);
/** Someone out for the evening: a quilted suit, a heavy scarf, and a blanket cape to keep warm in during the film. */
function filmgoer() {
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      {
        d: apart(s, limb([hip[0], 0.5, 0], knee, 0.069, 0.058, quilt(0.007, 13))),
        look: 'dark',
        bone: THIGH[i],
        k: 0.01,
      },
      {
        d: apart(s, limb(knee, [ankle[0], 0.12, ankle[2]], 0.057, 0.05, quilt(0.007, 11))),
        look: 'dark',
        bone: SHIN[i],
        k: 0.008,
      },
      ...moonBoot(s, i, ankle, 'skin'),
      { d: limb(a, e, 0.053, 0.048, quilt(0.006, 11)), bone: ARM[i], k: 0.028 },
      { d: limb(e, [w[0], w[1] + 0.016, w[2]], 0.048, 0.04, quilt(0.006, 11)), bone: FORE[i], k: 0.014 },
      { d: ring([w[0], w[1] + 0.014, w[2]], 0.036, 0.009, 0.1), look: 'metal', bone: FORE[i], k: 0.003 },
      ...hand(s, i, w, 'dark'),
    ]),
    {
      d: rough(
        join(
          0.07,
          ball([0, 0.53, 0], [0.118, 0.1, 0.095]),
          ball([0, 0.66, 0], [0.12, 0.13, 0.095]),
          ball([0, 0.75, 0], [0.12, 0.08, 0.09]),
        ),
        (x, y) => 0.006 * (abs(sin(y * 62)) - 0.6),
      ),
      bone: spine,
      k: 0.02,
    },
    { d: ring([0, 0.55, 0], 0.112, 0.011, 0, 0.82), look: 'dark', bone: HIPS, k: 0.003 },
    { d: slab([0, 0.55, 0.093], [0.02, 0.015, 0.008], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    // The cape, pinned at the neck and open at the front.
    {
      d: cut(
        drape({
          top: 0.838,
          foot: 0.355,
          wide: (h) => mix(0.19, 0.075, step(0.3, 1, h)),
          deep: (h) => mix(0.164, 0.072, step(0.34, 1, h)),
          fold: (h) => mix(0.021, 0.003, step(0, 0.9, h)),
          count: 8,
          mid: () => [0, -0.02],
        }),
        (x, y, z) => max(abs(x + 0.01) - mix(0.105, 0.012, step(0.42, 0.8, y)), 0.03 - z),
        0.01,
      ),
      bone: (x, y) => [
        [CHEST, step(0.42, 0.7, y)],
        [CAPE, 1 - step(0.42, 0.7, y)],
      ],
      sway: (x, y) => 0.6 * step(0.75, 0.36, y),
      k: 0.004,
    },
    {
      d: rough(
        ring([0, 0.822, 0.004], 0.077, 0.032, 0.1, 1.04),
        (x, y, z) => 0.0042 * sin((y + x * 0.4) * 170 + z * 26),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.006,
    },
    {
      d: limb([0.05, 0.8, 0.08], [0.062, 0.64, 0.112], 0.022, 0.029, (t, q) => 0.004 * sin(q * 3 + t * 5)),
      look: 'trim',
      bone: CHEST,
      sway: 0.3,
      k: 0.01,
    },
    ...helmet({ r: 0.098, wide: 0.083, tall: 0.07, shell: 'metal' }),
    ...both((s) => [{ d: ball([s * 0.098, 0.915, 0], [0.013, 0.027, 0.027]), look: 'trim', bone: HEAD, k: 0.003 }]),
  ];
}

/** Someone who runs the pictures: harness, tools, a lamp on the helmet, and a reel of film on their back. */
function crew() {
  const hub = [0, 0.7, -0.155],
    reel = (x, y, z) => {
      const u = x - hub[0],
        v = y - hub[1],
        r = hypot(u, v);
      let d = max(r - 0.142, abs(z - hub[2]) - 0.0095);
      for (let i = 0; i < 5; i++)
        d = max(d, 0.033 - hypot(u - 0.084 * cos(i * 1.2566 + 0.3), v - 0.084 * sin(i * 1.2566 + 0.3)));
      return max(d, 0.012 - r);
    };
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      {
        d: apart(s, limb([hip[0], 0.5, 0], knee, 0.068, 0.056, creases(0.007, 30, 0.12, 0.92))),
        bone: THIGH[i],
        k: 0.012,
      },
      {
        d: apart(s, limb(knee, [ankle[0], 0.12, ankle[2]], 0.055, 0.049, creases(0.006, 30, 0.1, 0.85))),
        bone: SHIN[i],
        k: 0.008,
      },
      {
        d: cut(ball([knee[0], 0.274, 0.036], [0.044, 0.052, 0.036]), slab([knee[0], 0.27, -0.03], [0.1, 0.1, 0.055])),
        look: 'dark',
        bone: SHIN[i],
        k: 0.005,
      },
      ...moonBoot(s, i, ankle, 'dark'),
      { d: limb(a, e, 0.052, 0.046, creases(0.006, 32, 0.3, 0.92)), bone: ARM[i], k: 0.03 },
      { d: limb(e, [w[0], w[1] + 0.016, w[2]], 0.046, 0.038, creases(0.005, 32, 0.08, 0.7)), bone: FORE[i], k: 0.014 },
      {
        d: ring([mix(a[0], e[0], 0.45), mix(a[1], e[1], 0.45), a[2] - 0.004], 0.051, 0.01, 0),
        look: 'trim',
        bone: ARM[i],
        k: 0.003,
      },
      {
        d: limb([w[0], w[1] + 0.055, w[2] - 0.003], [w[0], w[1] - 0.005, w[2]], 0.043, 0.037),
        look: 'dark',
        bone: FORE[i],
        k: 0.004,
      },
      ...hand(s, i, w, 'dark'),
      // Harness, front to back.
      { d: slab([s * 0.066, 0.72, 0], [0.0135, 0.112, 0.103], 0.013), look: 'dark', bone: CHEST, k: 0.002 },
      { d: slab([s * 0.066, 0.705, 0.103], [0.016, 0.011, 0.007], 0.004), look: 'metal', bone: CHEST, k: 0.002 },
      { d: slab([s * 0.112, 0.505, 0.03], [0.021, 0.042, 0.036], 0.009, s * 0.15), look: 'skin', bone: HIPS, k: 0.004 },
    ]),
    {
      d: rough(
        join(
          0.07,
          ball([0, 0.525, 0], [0.114, 0.095, 0.09]),
          ball([0, 0.65, 0], [0.114, 0.12, 0.09]),
          ball([0, 0.745, 0], [0.124, 0.09, 0.092]),
        ),
        (x, y, z) => 0.0045 * sin(y * 105 + sin(x * 22) + z * 12) * exp(-(((y - 0.6) / 0.04) ** 2)),
      ),
      bone: spine,
      k: 0.03,
    },
    { d: ring([0, 0.55, 0], 0.112, 0.0135, 0, 0.82), look: 'skin', bone: HIPS, k: 0.003 },
    { d: slab([0, 0.55, 0.094], [0.022, 0.017, 0.008], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    { d: limb([0.05, 0.53, 0.1], [0.055, 0.4, 0.105], 0.011, 0.008), look: 'metal', bone: HIPS, k: 0.002 },
    { d: slab([0, 0.7, -0.108], [0.088, 0.1, 0.03], 0.014), look: 'dark', bone: CHEST, k: 0.004 },
    { d: reel, look: 'metal', bone: CHEST, k: 0.001 },
    { d: (x, y, z) => max(hypot(x, y - 0.7) - 0.118, abs(z + 0.141) - 0.007), look: 'dark', bone: CHEST, k: 0.001 },
    { d: limb([0, 0.7, -0.13], [0, 0.7, -0.17], 0.02, 0.016), look: 'trim', bone: CHEST, k: 0.002 },
    ...helmet({ r: 0.1, wide: 0.076, tall: 0.058 }),
    { d: slab([0, 1.012, 0.01], [0.022, 0.012, 0.07], 0.006), look: 'trim', bone: HEAD, k: 0.004 },
    { d: slab([0, 0.997, 0.082], [0.026, 0.018, 0.018], 0.006, 0, 0.3), look: 'dark', bone: HEAD, k: 0.003 },
    { d: ball([0, 0.995, 0.101], [0.018, 0.013, 0.007]), look: 'light', bone: HEAD, k: 0.001 },
    ...both((s) => [{ d: ball([s * 0.1, 0.915, -0.004], [0.014, 0.034, 0.034]), look: 'dark', bone: HEAD, k: 0.003 }]),
  ];
}

// ---------------------------------------------------------------- the dragon
/** Bones of the dragon. The neck and tail bend by themselves, along z. Left before right. */
const LEG = [1, 2, 3, 4],
  PAW = [5, 6, 7, 8],
  JAW = 9;
/** The line its body follows when nothing bends it: from the tip of the tail to the back of the skull. */
const LINE = [
  [-2.45, 0.02, 0.012],
  [-2.1, 0.0, 0.022],
  [-1.6, -0.015, 0.042],
  [-1.1, -0.01, 0.068],
  [-0.7, 0.0, 0.1],
  [-0.4, -0.005, 0.135],
  [-0.1, -0.012, 0.15],
  [0.2, -0.005, 0.17],
  [0.42, 0.045, 0.13],
  [0.6, 0.13, 0.086],
  [0.8, 0.23, 0.066],
  [0.98, 0.295, 0.06],
  [1.12, 0.31, 0.058],
];
const along = (z) => {
  let i = LINE.findIndex((p) => p[0] > z);
  if (i < 0) i = LINE.length - 1;
  i = max(1, i);
  const at = (k) => LINE[Math.min(LINE.length - 1, max(0, k))],
    [p0, p1, p2, p3] = [at(i - 2), at(i - 1), at(i), at(i + 1)],
    t = Math.min(1, max(0, (z - p1[0]) / (p2[0] - p1[0]))),
    f = (k) =>
      0.5 *
      (2 * p1[k] +
        (p2[k] - p0[k]) * t +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t +
        (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t);
  return [f(1), f(2)];
};
/** A blade that leans back. at: its root. tall, long and thin: its size. */
const fin = (x, y, z, tall, long, thin, lean = 0.7) => {
  const d = limb([0, y - 0.02, z], [0, y + tall, z - lean * tall], long, 0.012),
    k = long / thin;
  return (px, py, pz) => d((px - x) * k, py, pz) / k;
};
function dragon() {
  const trunk = (x, y, z) => {
    const q = Math.min(1.12, max(-2.45, z)),
      [mid, r] = along(q),
      // Deep at the chest, narrow at the waist, and never quite round.
      wide = 0.9 + 0.08 * step(-0.2, 0.25, z) - 0.06 * step(0.5, 0.8, z),
      u = x / wide,
      v = y - mid,
      keel = v < 0 ? 1 - 0.16 * step(-0.3, 0.2, z) * step(0.6, 0.35, z) : 1.02;
    return (hypot(u, v * keel, z - q) - r) * 0.82;
  };
  const muscle = both((s, i) => [
    // Shoulders carry the wings, and hips carry the rest.
    { d: ball([s * 0.095, 0.06, 0.28], [0.088, 0.1, 0.17]), bone: 0, k: 0.05 },
    { d: ball([s * 0.075, -0.05, 0.31], [0.08, 0.1, 0.12]), bone: 0, k: 0.06 },
    { d: ball([s * 0.095, -0.035, -0.36], [0.07, 0.1, 0.14]), bone: 0, k: 0.06 },
    // Front legs.
    { d: limb([s * 0.12, -0.05, 0.31], [s * 0.165, -0.2, 0.23], 0.072, 0.047), bone: LEG[i], k: 0.05 },
    { d: limb([s * 0.165, -0.2, 0.23], [s * 0.165, -0.375, 0.29], 0.047, 0.03), bone: PAW[i], k: 0.03 },
    ...[-1, 0, 1].flatMap((t) => [
      {
        d: limb([s * 0.165, -0.385, 0.29], [s * 0.165 + t * 0.045, -0.41, 0.37], 0.024, 0.017),
        bone: PAW[i],
        k: 0.018,
      },
      {
        d: limb([s * 0.165 + t * 0.045, -0.405, 0.375], [s * 0.165 + t * 0.055, -0.428, 0.425], 0.013, 0.004),
        look: 'trim',
        bone: PAW[i],
        k: 0.004,
      },
    ]),
    // Back legs, with a heel that never touches the ground.
    { d: limb([s * 0.12, -0.05, -0.36], [s * 0.18, -0.19, -0.23], 0.1, 0.058), bone: LEG[i + 2], k: 0.05 },
    { d: limb([s * 0.18, -0.19, -0.23], [s * 0.17, -0.3, -0.43], 0.05, 0.028), bone: PAW[i + 2], k: 0.03 },
    { d: limb([s * 0.17, -0.3, -0.43], [s * 0.17, -0.395, -0.36], 0.027, 0.025), bone: PAW[i + 2], k: 0.02 },
    ...[-1, 0, 1].flatMap((t) => [
      {
        d: limb([s * 0.17, -0.395, -0.36], [s * 0.17 + t * 0.05, -0.412, -0.27], 0.025, 0.017),
        bone: PAW[i + 2],
        k: 0.018,
      },
      {
        d: limb([s * 0.17 + t * 0.05, -0.408, -0.265], [s * 0.17 + t * 0.06, -0.428, -0.215], 0.013, 0.004),
        look: 'trim',
        bone: PAW[i + 2],
        k: 0.004,
      },
    ]),
  ]);
  const belly = {
    d: (x, y, z) => {
      const q = Math.min(1.0, max(-1.2, z)),
        [mid, r] = along(q),
        fold = 0.004 * abs(sin(z * 44));
      return (
        max(ball([0, mid - r * 0.62, q], [r * 0.62, r * 0.5 + fold, 0.2])(x, y, q) + abs(z - q), y - mid + r * 0.35) *
        0.8
      );
    },
    look: 'skin',
    bone: 0,
    k: 0.012,
  };
  const ridge = [];
  for (let i = 0; i < 42; i++) {
    const z = 1.02 - i * 0.082;
    if (z < 0.36 && z > -0.02) continue; // room for a saddle
    const [mid, r] = along(z),
      tall = 0.035 + 0.05 * step(-2.4, -0.9, z) * step(0.4, 0.0, abs(z + 0.25) - 0.35) + 0.03 * step(0.45, 0.8, z);
    ridge.push({
      d: fin(0, mid + r * 0.9, z, tall + 0.012 * noise(i * 3.1, 1, 1), 0.036, 0.011),
      look: 'trim',
      bone: 0,
      k: 0.006,
    });
  }
  const skull = [
    { d: ball([0, 0.215, 1.17], [0.072, 0.062, 0.105]), bone: 0, k: 0.04 },
    { d: limb([0, 0.212, 1.22], [0, 0.182, 1.42], 0.052, 0.034), bone: 0, k: 0.035 },
    { d: ball([0, 0.192, 1.425], [0.036, 0.026, 0.036]), bone: 0, k: 0.02 },
    // Jaw, a little open.
    { d: limb([0, 0.16, 1.15], [0, 0.118, 1.38], 0.04, 0.02), bone: JAW, k: 0.012 },
    { d: limb([0, 0.158, 1.2], [0, 0.132, 1.36], 0.028, 0.014), look: 'dark', bone: JAW, k: 0.003 },
    ...both((s) => [
      { d: ball([s * 0.05, 0.19, 1.13], [0.035, 0.045, 0.06]), bone: 0, k: 0.03 },
      // Brows, eyes and nostrils.
      { d: limb([s * 0.052, 0.268, 1.14], [s * 0.034, 0.24, 1.29], 0.018, 0.01), bone: 0, k: 0.02 },
      { d: ball([s * 0.058, 0.232, 1.225], [0.012, 0.012, 0.018]), look: 'light', bone: 0, k: 0.003 },
      { d: ball([s * 0.02, 0.21, 1.447], [0.007, 0.006, 0.01]), look: 'dark', bone: 0, k: 0.004 },
      // Horns that sweep back, and smaller ones along the cheek.
      {
        d: limb([s * 0.046, 0.262, 1.12], [s * 0.088, 0.33, 0.96], 0.024, 0.017, (t) => 0.0015 * sin(t * 60)),
        look: 'trim',
        bone: 0,
        k: 0.01,
      },
      {
        d: limb([s * 0.088, 0.33, 0.96], [s * 0.1, 0.35, 0.8], 0.017, 0.005, (t) => 0.001 * sin(t * 50)),
        look: 'trim',
        bone: 0,
        k: 0.008,
      },
      { d: limb([s * 0.066, 0.225, 1.09], [s * 0.125, 0.235, 0.96], 0.017, 0.004), look: 'trim', bone: 0, k: 0.008 },
      { d: limb([s * 0.062, 0.185, 1.09], [s * 0.112, 0.165, 0.99], 0.014, 0.004), look: 'trim', bone: 0, k: 0.008 },
      { d: limb([s * 0.03, 0.135, 1.15], [s * 0.052, 0.092, 1.07], 0.012, 0.004), look: 'trim', bone: JAW, k: 0.006 },
      // Teeth.
      ...[0, 1, 2, 3, 4].flatMap((k) => {
        const z = 1.41 - k * 0.036,
          w = 0.026 + k * 0.0045;
        return [
          {
            d: limb([s * w, 0.172, z], [s * w * 1.02, 0.146 - (k ? 0 : 0.006), z + 0.003], 0.0072, 0.002),
            look: 'trim',
            bone: 0,
            k: 0.002,
          },
          {
            d: limb([s * w * 0.74, 0.134, z - 0.04], [s * w * 0.8, 0.156, z - 0.038], 0.0062, 0.002),
            look: 'trim',
            bone: JAW,
            k: 0.002,
          },
        ];
      }),
    ]),
    { d: limb([0, 0.255, 1.28], [0, 0.236, 1.4], 0.011, 0.006), look: 'trim', bone: 0, k: 0.012 },
  ];
  // The head is modelled around the end of the neck, then made larger.
  const BIG = 1.28,
    head = skull.map((p) => ({
      ...p,
      d: (x, y, z) => p.d(x / BIG, 0.2 + (y - 0.3) / BIG, 1.1 + (z - 1.08) / BIG) * BIG,
      k: p.k * BIG,
    }));
  // Two blades at the end of the tail.
  const tip = both((s) => [
    {
      d: (x, y, z) => {
        const t = Math.min(1, max(0, (z + 2.62) / 0.42)),
          w = 0.105 * max(sin(t * 3.1416), 0) ** 0.7 * (0.55 + 0.45 * t);
        return (
          max(
            hypot(max(s * x - w, -s * x, 0), max(abs(y - 0.018) - 0.006 * (1 - max(s * x, 0) / 0.13), 0)),
            abs(z + 2.41) - 0.21,
          ) *
            0.75 -
          0.002
        );
      },
      look: 'trim',
      bone: 0,
      k: 0.006,
    },
  ]);
  // A leather saddle, with a pad below it and straps round the chest.
  const strap = (z, w) => (x, y, q) => {
    const [mid, r] = along(q);
    return max(abs(hypot(x / 0.98, y - mid) - r * 1.02) - 0.012, abs(q - z) - w) * 0.8;
  };
  const saddle = [
    { d: strap(0.29, 0.016), look: 'dark', bone: 0, k: 0.003 },
    { d: strap(0.03, 0.016), look: 'dark', bone: 0, k: 0.003 },
    {
      d: rough(ball([0, 0.118, 0.16], [0.145, 0.062, 0.175]), (x, y, z) => 0.003 * noise(x * 40, y * 40, z * 40)),
      look: 'dark',
      bone: 0,
      k: 0.006,
    },
    {
      d: join(
        0.04,
        ball([0, 0.172, 0.15], [0.07, 0.03, 0.1]),
        ball([0, 0.2, 0.06], [0.075, 0.045, 0.024]),
        ball([0, 0.2, 0.245], [0.034, 0.045, 0.022]),
      ),
      look: 'dark',
      bone: 0,
      k: 0.006,
    },
    { d: limb([-0.035, 0.244, 0.248], [0.035, 0.244, 0.248], 0.009, 0.009), look: 'metal', bone: 0, k: 0.003 },
    ...both((s) => [
      { d: slab([s * 0.142, 0.075, 0.03], [0.022, 0.034, 0.06], 0.012), look: 'dark', bone: 0, k: 0.004 },
      { d: slab([s * 0.158, 0.085, 0.03], [0.009, 0.008, 0.014], 0.004), look: 'metal', bone: 0, k: 0.002 },
    ]),
  ];
  return [{ d: trunk, bone: 0, k: 0.02 }, ...muscle, belly, ...head, ...ridge, ...tip, ...saddle];
}

// ---------------------------------------------------------------- rocks
/** Moon rock, broken once by something that fell and worn by dust ever since. */
function boulder() {
  const lump = (c, r, seed, flats) => {
    const base = ball(c, r),
      planes = Array.from({ length: flats }, (_, i) => {
        const a = noise(seed + i * 3.7, 1.3, 2) * 6.3,
          b = noise(seed, i * 2.9, 7) * 1.4;
        return [cos(b) * sin(a), sin(b) * 0.8 + 0.15, cos(b) * cos(a), 0.7 + 0.22 * noise(i * 5.1, seed, 3)];
      });
    return (x, y, z) => {
      let d = base(x, y, z);
      const m = Math.min(...r);
      for (const [a, b, e, f] of planes) d = max(d, (x - c[0]) * a + (y - c[1]) * b + (z - c[2]) * e - m * f);
      return (
        d -
        0.022 * noise(x * 6 + seed, y * 6, z * 6) -
        0.01 * noise(x * 15, y * 15 + seed, z * 15) -
        0.005 * noise(x * 34, y * 34, z * 34 + seed)
      );
    };
  };
  return [
    { d: lump([0, 0.3, 0], [0.62, 0.46, 0.5], 4, 9), bone: 0, k: 0.01 },
    { d: lump([0.62, 0.08, 0.3], [0.24, 0.2, 0.22], 19, 7), bone: 0, k: 0.01 },
    { d: lump([-0.5, 0.04, 0.5], [0.16, 0.13, 0.15], 33, 6), bone: 0, k: 0.01 },
  ];
}

const aerial = (m) => cord(m, [0.083, 0.93, -0.14], [0.083, 1.03, -0.14], 0.0032, 'dark', { bone: CHEST });

export const models = {
  'eiga-visitor': [moonwalker(), body, 0.0078, 0.0125, aerial],
  'eiga-filmgoer': [filmgoer(), body, 0.0125, 0.021],
  'eiga-crew': [crew(), body, 0.0115, 0.02],
  'eiga-dragon': [dragon(), { lo: [-0.3, -0.46, -2.68], hi: [0.3, 0.6, 1.62] }, 0.0108, 0.019],
  'eiga-boulder': [boulder(), { lo: [-0.8, -0.15, -0.7], hi: [1.0, 0.85, 0.8] }, 0.028, 0.055],
};
