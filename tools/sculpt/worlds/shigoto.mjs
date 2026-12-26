// The people of Shigoto, dressed for a night of rain, and the visitor in a raincoat. One unit tall and facing +z, on the
// same bones as everyone else.
import { ball, clamp, cord, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from '../clay.mjs';
import {
  aerial,
  ARM,
  apart,
  boot,
  both,
  CHEST,
  coat,
  creases,
  explorer,
  FOOT,
  FORE,
  hand,
  HEAD,
  HIPS,
  SHIN,
  skirt,
  spine,
  THIGH,
} from '../figures.mjs';
import { body } from '../rooms.mjs';

const { sin, exp, abs, hypot } = Math;
/** Rubber boots that come up to the calf. */
const wellies = (s, i, a, look) => [
  { d: limb([a[0], 0.2, a[2] - 0.002], [a[0], 0.05, a[2]], 0.05, 0.039), look, bone: SHIN[i], k: 0.004 },
  { d: ring([a[0], 0.205, a[2] - 0.002], 0.047, 0.0075), look, bone: SHIN[i], k: 0.004 },
  {
    d: cut(
      join(
        0.03,
        ball([a[0], 0.032, a[2] - 0.004], [0.038, 0.042, 0.046]),
        ball([a[0] + s * 0.004, 0.024, a[2] + 0.06], [0.041, 0.034, 0.056]),
      ),
      slab([a[0], -0.1, 0], [0.2, 0.1, 0.3]),
    ),
    look,
    bone: FOOT[i],
    k: 0.014,
  },
];
const trousers = (s, i, { hip, knee, ankle }, wide = 1, look = 'dark') => [
  {
    d: apart(s, limb([hip[0], 0.5, 0], knee, 0.062 * wide, 0.05 * wide, creases(0.006, 28, 0.15, 0.9))),
    look,
    bone: THIGH[i],
    k: 0.012,
  },
  {
    d: apart(s, limb(knee, [ankle[0], 0.1, ankle[2]], 0.048 * wide, 0.041 * wide, creases(0.0055, 30, 0.1, 0.85))),
    look,
    bone: SHIN[i],
    k: 0.008,
  },
];
/** Eyes, nose and ears, which every bare face has. */
const face = () => [
  { d: ball([0, 0.915, 0.008], [0.057, 0.074, 0.064]), look: 'skin', bone: HEAD, k: 0.002 },
  { d: ball([0, 0.873, 0.026], [0.036, 0.028, 0.038]), look: 'skin', bone: HEAD, k: 0.02 },
  { d: limb([0, 0.93, 0.066], [0, 0.905, 0.079], 0.0065, 0.0095), look: 'skin', bone: HEAD, k: 0.01 },
  { d: limb([0, 0.86, 0.0], [0, 0.8, -0.004], 0.034, 0.038), look: 'skin', bone: CHEST, k: 0.01 },
  ...both((s) => [
    { d: ball([s * 0.0225, 0.925, 0.0665], [0.009, 0.0055, 0.0065]), look: 'dark', bone: HEAD, k: 0.002 },
    { d: limb([s * 0.013, 0.942, 0.067], [s * 0.034, 0.941, 0.06], 0.004, 0.003), look: 'dark', bone: HEAD, k: 0.002 },
    { d: ball([s * 0.058, 0.915, 0.0], [0.009, 0.018, 0.012]), look: 'skin', bone: HEAD, k: 0.004 },
  ]),
];

/** The visitor's suit from before, with a long raincoat over it: open in front, a high collar, the hood hanging down. */
function visitor() {
  const swap = { '': 'trim', trim: 'dark' },
    suit = explorer().map((p) => ({ ...p, look: swap[p.look ?? ''] ?? p.look }));
  const cloth = drape({
      top: 0.83,
      foot: 0.225,
      wide: (h) => mix(0.166, 0.129, step(0, 0.5, h)) - 0.05 * step(0.86, 1, h),
      deep: (h) => mix(0.158, 0.108, step(0, 0.55, h)) - 0.02 * step(0.88, 1, h),
      fold: (h) => mix(0.021, 0.003, step(0, 0.7, h)),
      count: 7,
      mid: (h) => [0, mix(-0.022, -0.004, h)],
    }),
    open = (x, y, z) => Math.max(abs(x - 0.008) - mix(0.085, 0.022, step(0.22, 0.7, y)), 0.03 - z),
    inner = drape({
      top: 0.9,
      foot: 0.1,
      wide: (h) => mix(0.15, 0.1, step(0, 0.6, h)),
      deep: (h) => mix(0.14, 0.082, step(0, 0.6, h)),
      fold: () => 0,
      mid: (h) => [0, mix(-0.022, -0.004, h)],
    });
  return [
    ...suit,
    {
      d: cut(cut(cloth, open, 0.01), inner, 0.004),
      bone: skirt,
      sway: (x, y) => coat(y, 0.6, 0.2),
      k: 0.003,
    },
    // A band that throws light back runs round the hem, and another across the back.
    {
      d: (x, y, z) => Math.max(cut(cut(cloth, open, 0.01), inner, 0.004)(x, y, z) - 0.0022, abs(y - 0.285) - 0.011),
      look: 'metal',
      bone: skirt,
      sway: (x, y) => coat(y, 0.6, 0.2),
      k: 0.001,
    },
    // The collar stands up behind, and the hood lies over the shoulders.
    {
      d: cut(ring([0, 0.825, -0.004], 0.083, 0.022, 0.16), slab([0, 0.83, 0.1], [0.045, 0.06, 0.05], 0.01), 0.008),
      bone: CHEST,
      k: 0.012,
    },
    {
      d: rough(ball([0, 0.822, -0.092], [0.082, 0.04, 0.036]), (x, y, z) => 0.004 * sin(x * 60 + y * 80 + z * 20)),
      bone: CHEST,
      k: 0.018,
    },
    ...both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
      { d: ball([a[0] + s * 0.006, a[1] - 0.002, a[2]], [0.064, 0.062, 0.064]), bone: ARM[i], k: 0.026 },
      { d: limb(a, e, 0.059, 0.052, creases(0.0065, 30, 0.35, 0.95)), bone: ARM[i], k: 0.02 },
      {
        d: limb(
          e,
          [mix(e[0], w[0], 0.8), mix(e[1], w[1], 0.8), mix(e[2], w[2], 0.8)],
          0.051,
          0.05,
          creases(0.006, 26, 0.1, 0.7),
        ),
        bone: FORE[i],
        sway: (x, y) => coat(y, 0.6, 0.48, 0.15),
        k: 0.016,
      },
      {
        d: ring([mix(e[0], w[0], 0.74), mix(e[1], w[1], 0.74), mix(e[2], w[2], 0.74)], 0.046, 0.0085, 0.1),
        look: 'metal',
        bone: FORE[i],
        k: 0.002,
      },
    ]),
  ];
}

/** Someone who carries things through the rain: a wide woven hat, a cape of straw and a sash. */
function porter() {
  const straw = drape({
    top: 0.855,
    foot: 0.46,
    wide: (h) => mix(0.222, 0.066, step(0.42, 1, h)),
    deep: (h) => mix(0.168, 0.062, step(0.4, 1, h)),
    fold: () => 0.004,
    count: 9,
    mid: (h) => [0, mix(-0.024, 0, h)],
    slack: 0.6,
  });
  // Straw hangs in three rows, ragged at the ends.
  const rows = (x, y, z) => {
    const a = Math.atan2(x, z),
      f = clamp((y - 0.46) / 0.39),
      t = (f * 3 + 0.12 * sin(a * 23) + 0.08 * sin(a * 41 + 1)) % 1;
    return 0.013 * (1 - t) + 0.0045 * sin(a * 58 + sin(y * 50) * 0.6);
  };
  return [
    ...both((s, i, j) => [
      ...trousers(s, i, j, 1.06, 'dark'),
      {
        d: limb(
          [j.ankle[0], 0.2, j.ankle[2]],
          [j.ankle[0], 0.075, j.ankle[2]],
          0.044,
          0.036,
          (t, q) => 0.003 * sin(t * 40 + q),
        ),
        look: 'trim',
        bone: SHIN[i],
        k: 0.005,
      },
      ...boot(s, i, j.ankle, 'dark', 'dark'),
      { d: limb(j.shoulder, j.elbow, 0.05, 0.047, creases(0.0055, 30, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      {
        d: limb(j.elbow, [j.wrist[0], j.wrist[1] + 0.03, j.wrist[2]], 0.045, 0.05, creases(0.005, 26, 0.1, 0.6)),
        bone: FORE[i],
        k: 0.012,
      },
      ...hand(s, i, j.wrist, 'skin'),
    ]),
    // A short working coat, crossed in front, and the sash that shuts it.
    {
      d: drape({
        top: 0.83,
        foot: 0.36,
        wide: (h) => 0.112 - 0.01 * sin(h * 3.1) + 0.032 * step(0.35, 0, h),
        deep: (h) => 0.083 + 0.03 * step(0.35, 0, h),
        fold: (h) => mix(0.008, 0.003, step(0, 0.5, h)),
        count: 9,
      }),
      bone: skirt,
      sway: (x, y) => coat(y, 0.55, 0.36, 0.5),
      k: 0.012,
    },
    {
      d: rough(
        ring([0, 0.555, 0.004], 0.092, 0.034, 0, 0.84),
        (x, y, z) => 0.0028 * sin((y + x * 0.15) * 190 + z * 12),
      ),
      look: 'trim',
      bone: HIPS,
      k: 0.004,
    },
    { d: slab([0, 0.56, -0.115], [0.05, 0.04, 0.02], 0.014), look: 'trim', bone: HIPS, k: 0.008 },
    ...both((s) => [
      {
        d: limb([s * 0.02, 0.53, -0.125], [s * 0.05, 0.4, -0.13], 0.018, 0.022),
        look: 'trim',
        bone: HIPS,
        sway: 0.5,
        k: 0.006,
      },
    ]),
    {
      d: cut(
        rough(straw, (x, y, z) => -rows(x, y, z) * 1.0),
        (x, y, z) => Math.max(abs(x) - mix(0.1, 0.02, step(0.46, 0.84, y)), 0.02 - z),
        0.012,
      ),
      look: 'metal',
      bone: spine,
      sway: (x, y) => coat(y, 0.78, 0.46, 0.35),
      k: 0.004,
    },
    ...face(),
    { d: ball([0, 0.955, -0.012], [0.062, 0.045, 0.068]), look: 'dark', bone: HEAD, k: 0.004 },
    // The hat: woven strips, a stiff rim and a cord under the chin.
    {
      d: (x, y, z) => {
        const r = hypot(x, z),
          top = 1.055 - r * 0.52 - 0.02 * step(0.1, 0, r),
          weave = 0.0022 * sin(Math.atan2(x, z) * 26) * step(0.02, 0.12, r) + 0.002 * sin(r * 210);
        return Math.max((abs(y - top) - 0.0125 - weave) * 0.82, r - 0.2);
      },
      look: 'metal',
      bone: HEAD,
      k: 0.002,
    },
    { d: ring([0, 0.952, 0], 0.199, 0.0095), look: 'dark', bone: HEAD, k: 0.002 },
    ...both((s) => [
      {
        d: limb([s * 0.064, 0.95, 0.012], [s * 0.022, 0.848, 0.034], 0.006, 0.006),
        look: 'trim',
        bone: HEAD,
        k: 0.002,
      },
    ]),
  ];
}

/** On the way home from work: a long belted coat, a scarf, a case in one hand and an umbrella in the other. */
function commuter() {
  const lift = { e: [-0.165, 0.655, 0.035], w: [-0.088, 0.735, 0.118] }; // this arm holds the umbrella, so it does not swing
  const shell = (x, y, z) => {
    const X = x + 0.05,
      Z = z - 0.045,
      r = hypot(X, Z),
      a = Math.atan2(X, Z),
      rib = abs(sin(a * 4)),
      rim = 0.33 - 0.03 * rib,
      top = 1.235 - 1.12 * r * r - 0.012 * rib * step(0, 0.3, r);
    return Math.max((abs(y - top) - 0.0115) * 0.78, r - rim);
  };
  return [
    ...both((s, i, j) => [
      ...trousers(s, i, j, 0.98),
      ...boot(s, i, j.ankle, 'dark', 'dark'),
      ...(s > 0
        ? [
            { d: limb(j.shoulder, j.elbow, 0.05, 0.043, creases(0.0055, 32, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
            {
              d: limb(
                j.elbow,
                [j.wrist[0], j.wrist[1] + 0.012, j.wrist[2]],
                0.042,
                0.037,
                creases(0.005, 30, 0.1, 0.7),
              ),
              bone: FORE[i],
              k: 0.012,
            },
            ...hand(s, i, j.wrist, 'skin'),
            {
              d: slab([j.wrist[0] + 0.004, 0.325, j.wrist[2] + 0.02], [0.02, 0.062, 0.092], 0.012),
              look: 'dark',
              bone: FORE[i],
              k: 0.002,
            },
            {
              d: ring([j.wrist[0] + 0.004, 0.395, j.wrist[2] + 0.02], 0.022, 0.006, Math.PI / 2),
              look: 'metal',
              bone: FORE[i],
              k: 0.002,
            },
          ]
        : [
            { d: limb(j.shoulder, lift.e, 0.05, 0.043, creases(0.0055, 32, 0.4, 0.9)), bone: CHEST, k: 0.03 },
            { d: limb(lift.e, lift.w, 0.042, 0.036, creases(0.005, 30, 0.1, 0.7)), bone: CHEST, k: 0.012 },
            { d: ball([-0.079, 0.757, 0.127], [0.021, 0.027, 0.023]), look: 'skin', bone: CHEST, k: 0.006 },
          ]),
    ]),
    {
      d: cut(
        drape({
          top: 0.835,
          foot: 0.21,
          wide: (h) =>
            mix(0.148, 0.112, step(0, 0.5, h)) - 0.012 * exp(-(((h - 0.54) / 0.1) ** 2)) - 0.04 * step(0.86, 1, h),
          deep: (h) => mix(0.138, 0.086, step(0, 0.52, h)) - 0.012 * step(0.9, 1, h),
          fold: (h) => mix(0.017, 0.003, step(0, 0.6, h)),
          count: 8,
          mid: (h) => [0, mix(-0.014, 0, h)],
        }),
        (x, y, z) => Math.max(abs(x - 0.014) - mix(0.045, 0.002, step(0.21, 0.5, y)), 0.03 - z),
        0.01,
      ),
      bone: skirt,
      sway: (x, y) => coat(y, 0.55, 0.21, 0.8),
      k: 0.01,
    },
    { d: ring([0, 0.548, 0.003], 0.093, 0.0145, 0, 0.84), look: 'dark', bone: HIPS, k: 0.003 },
    { d: slab([0.012, 0.548, 0.088], [0.015, 0.016, 0.008], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    // Lapels and shoulder flaps.
    ...both((s) => [
      { d: slab([s * 0.036, 0.755, 0.077], [0.02, 0.058, 0.011], 0.008, s * 0.35, -0.12), bone: CHEST, k: 0.003 },
      { d: slab([s * 0.09, 0.825, 0.0], [0.03, 0.009, 0.02], 0.006), bone: CHEST, k: 0.003 },
      { d: ball([s * 0.026, 0.655, 0.082], [0.007, 0.007, 0.006]), look: 'dark', bone: CHEST, k: 0.001 },
      { d: ball([s * 0.026, 0.605, 0.082], [0.007, 0.007, 0.006]), look: 'dark', bone: CHEST, k: 0.001 },
    ]),
    {
      d: rough(
        ring([0, 0.842, 0.004], 0.052, 0.026, 0.12, 1.08),
        (x, y, z) => 0.004 * sin((y + x * 0.35) * 170 + z * 30),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.008,
    },
    {
      d: limb([0.03, 0.82, 0.075], [0.044, 0.66, 0.098], 0.021, 0.024, (t, q) => 0.003 * sin(q * 3 + t * 8)),
      look: 'trim',
      bone: CHEST,
      sway: 0.35,
      k: 0.008,
    },
    ...face(),
    {
      d: rough(
        cut(ball([0, 0.945, -0.012], [0.068, 0.062, 0.076]), slab([0, 0.89, 0.075], [0.09, 0.052, 0.05], 0.02), 0.012),
        (x, y, z) => 0.0035 * sin(x * 120 + sin(z * 40) * 1.5) + 0.002 * noise(x * 60, y * 60, z * 60),
      ),
      look: 'dark',
      bone: HEAD,
      k: 0.004,
    },
    { d: shell, look: 'trim', bone: CHEST, k: 0.001 },
    { d: ball([-0.05, 1.248, 0.045], [0.009, 0.026, 0.009]), look: 'dark', bone: CHEST, k: 0.003 },
  ];
}
/** The parts of the umbrella that are too thin for the grid. */
const umbrella = [
  [[-0.05, 1.235, 0.045], [-0.083, 0.68, 0.135], 0.0062, 'metal', { bone: CHEST }],
  ...Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return [
      [-0.055, 1.13, 0.056],
      [-0.05 + sin(a) * 0.2, 1.235 - 1.12 * 0.04 - 0.012, 0.045 + Math.cos(a) * 0.2],
      0.003,
      'metal',
      { bone: CHEST, parts: 2 },
    ];
  }),
];

/** Brings things to the door: a hooded cape down to the thigh, rubber boots, a mask, and a box with a light on it. */
function courier() {
  const cape = drape({
      top: 0.845,
      foot: 0.36,
      wide: (h) => mix(0.205, 0.07, step(0.1, 1, h)),
      deep: (h) => mix(0.158, 0.068, step(0.05, 1, h)),
      fold: (h) => mix(0.022, 0.003, step(0, 0.85, h)),
      count: 6,
      mid: (h) => [0, mix(-0.012, 0, h)],
      slack: 0.6,
    }),
    hood = rough(
      join(
        0.05,
        ball([0, 0.925, -0.012], [0.08, 0.092, 0.092]),
        ball([0, 0.852, -0.01], [0.08, 0.05, 0.075]),
        limb([0, 0.985, 0.03], [0, 0.985, 0.078], 0.03, 0.02),
      ),
      (x, y, z) => 0.0028 * sin(z * 85 + y * 50),
    );
  return [
    ...both((s, i, j) => [
      ...trousers(s, i, j, 0.94),
      ...wellies(s, i, j.ankle, 'trim'),
      {
        d: limb(j.shoulder, j.elbow, 0.046, 0.041, creases(0.0055, 32, 0.3, 0.9)),
        look: 'dark',
        bone: ARM[i],
        k: 0.02,
      },
      {
        d: limb(j.elbow, [j.wrist[0], j.wrist[1] + 0.012, j.wrist[2]], 0.04, 0.033, creases(0.005, 30, 0.1, 0.7)),
        look: 'dark',
        bone: FORE[i],
        k: 0.012,
      },
      ...hand(s, i, j.wrist, 'dark'),
    ]),
    {
      d: join(0.06, ball([0, 0.53, 0], [0.1, 0.09, 0.08]), ball([0, 0.7, 0], [0.105, 0.13, 0.08])),
      look: 'dark',
      bone: spine,
      k: 0.02,
    },
    { d: cape, bone: spine, sway: (x, y) => coat(y, 0.8, 0.36, 0.8), k: 0.004 },
    {
      d: (x, y, z) => Math.max(cape(x, y, z) - 0.0025, abs(y - 0.425) - 0.012),
      look: 'metal',
      bone: spine,
      sway: (x, y) => coat(y, 0.8, 0.36, 0.8),
      k: 0.001,
    },
    ...face(),
    { d: ball([0, 0.878, 0.031], [0.045, 0.034, 0.05]), look: 'trim', bone: HEAD, k: 0.003 },
    {
      d: cut(
        cut(hood, ball([0, 0.91, 0.02], [0.062, 0.078, 0.082]), 0.004),
        ball([0, 0.905, 0.115], [0.058, 0.078, 0.066]),
        0.008,
      ),
      bone: HEAD,
      k: 0.005,
    },
    // The box, on straps.
    { d: slab([0, 0.68, -0.205], [0.112, 0.128, 0.082], 0.016), look: 'trim', bone: CHEST, k: 0.003 },
    { d: slab([0, 0.785, -0.205], [0.116, 0.01, 0.086], 0.008), look: 'dark', bone: CHEST, k: 0.002 },
    { d: slab([0, 0.67, -0.29], [0.052, 0.018, 0.005], 0.003), look: 'light', bone: CHEST, k: 0.001 },
    ...both((s) => [
      { d: slab([s * 0.062, 0.76, 0.0], [0.013, 0.1, 0.095], 0.03), look: 'dark', bone: CHEST, k: 0.002 },
    ]),
  ];
}

/** name: the shapes, the space they fill, the size of the smallest detail in the full and the light version, and what to add last. */
export const models = {
  'shigoto-visitor': [visitor(), body, 0.0084, 0.0145, aerial],
  'shigoto-porter': [porter(), { ...body, lo: [-0.29, -0.02, -0.28], hi: [0.29, 1.1, 0.28] }, 0.0112, 0.021],
  'shigoto-commuter': [
    commuter(),
    { ...body, lo: [-0.42, -0.02, -0.33], hi: [0.32, 1.3, 0.42] },
    0.0112,
    0.021,
    (m) => umbrella.forEach((part) => cord(m, ...part)),
  ],
  'shigoto-courier': [courier(), { ...body, lo: [-0.27, -0.02, -0.32] }, 0.0112, 0.021],
};
