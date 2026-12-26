// Everyone sculpted for Taito: people dressed for a cold forest, the visitor in what they lent, and their reindeer.
import { ball, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from '../clay.mjs';
import {
  aerial,
  apart,
  ARM,
  boot,
  both,
  CAPE,
  CHEST,
  coat,
  creases,
  explorer,
  FOOT,
  FORE,
  HEAD,
  HIPS,
  SHIN,
  skirt,
  THIGH,
} from '../figures.mjs';
import { beast, body } from '../rooms.mjs';

const { sin, abs, exp, max, hypot, atan2, PI } = Math;

/** Rows of knitting, with ribs that run up and down. */
const knit =
  (deep, ribs = 26, rows = 210) =>
  (x, y, z) =>
    deep * (sin(atan2(x, z) * ribs) * 0.7 + sin(y * rows) * 0.4);
/** Thick felt, which is never quite smooth. */
const felt = (deep) => (x, y, z) => deep * noise(x * 34, y * 26, z * 34);
/** Straps pull a roll of cloth in where they go round it. */
const strapped =
  (...at) =>
  (t) =>
    -0.007 * at.reduce((d, w) => d + exp(-(((t - w) / 0.05) ** 2)), 0);

/** A mitten, with its thumb. */
const mitten = (s, i, w, look = 'trim') => [
  {
    d: rough(ring([w[0], w[1] + 0.012, w[2]], 0.027, 0.0125, 0.1), knit(0.002, 20)),
    look,
    bone: FORE[i],
    k: 0.004,
  },
  {
    d: join(
      0.02,
      ball([w[0] - s * 0.001, w[1] - 0.032, w[2] + 0.012], [0.022, 0.038, 0.029]),
      ball([w[0] - s * 0.014, w[1] - 0.026, w[2] + 0.036], [0.011, 0.022, 0.013]),
    ),
    look,
    bone: FORE[i],
    k: 0.008,
  },
];
/** Tall felt boots, turned over at the top. */
const feltBoot = (s, i, a, look = 'skin') => [
  {
    d: rough(limb([a[0], 0.2, a[2]], [a[0], 0.05, a[2]], 0.044, 0.041), felt(0.003)),
    look,
    bone: SHIN[i],
    k: 0.008,
  },
  { d: rough(ring([a[0], 0.2, a[2]], 0.041, 0.0125), felt(0.004)), look: 'trim', bone: SHIN[i], k: 0.004 },
  {
    d: cut(
      join(
        0.035,
        ball([a[0], 0.038, a[2]], [0.042, 0.046, 0.046]),
        ball([a[0] + s * 0.004, 0.03, a[2] + 0.062], [0.041, 0.034, 0.05]),
      ),
      slab([a[0], -0.09, 0], [0.2, 0.1, 0.3]),
    ),
    look,
    bone: FOOT[i],
    k: 0.016,
  },
];
/** A scarf wound twice round the neck, with one end left to hang. */
const scarf = (y, wide, thick, end = 1, look = 'trim') => [
  {
    d: rough(ring([0, y, 0.004], wide, thick, 0.13, 1.06), knit(0.0032, 34, 190)),
    look,
    bone: CHEST,
    k: 0.006,
  },
  {
    d: rough(ring([0, y + thick * 1.1, 0.006], wide * 0.9, thick * 0.8, -0.1, 1.06), knit(0.0028, 30, 190)),
    look,
    bone: CHEST,
    k: 0.004,
  },
  {
    d: rough(
      slab([end * 0.045, y - 0.095, 0.1], [0.026, 0.09, 0.011], 0.009, end * 0.25, 0.1),
      (x, py, z) => 0.0022 * sin(py * 200) + 0.0018 * sin(x * 340 + z),
    ),
    look,
    bone: CHEST,
    sway: (x, py) => coat(py, y - 0.05, y - 0.18, 0.6),
    k: 0.006,
  },
];
const face = ({ beard = false } = {}) => [
  { d: ball([0, 0.915, 0.01], [0.06, 0.075, 0.065]), look: 'skin', bone: HEAD, k: 0.002 },
  { d: ball([0, 0.908, 0.076], [0.0095, 0.0145, 0.0125]), look: 'skin', bone: HEAD, k: 0.009 },
  ...both((s) => [
    { d: ball([s * 0.027, 0.896, 0.058], [0.018, 0.016, 0.014]), look: 'skin', bone: HEAD, k: 0.012 },
    { d: ball([s * 0.0235, 0.922, 0.0715], [0.0082, 0.009, 0.0065]), look: 'dark', bone: HEAD, k: 0.002 },
  ]),
  ...(beard
    ? [
        {
          d: rough(
            cut(
              join(0.03, ball([0, 0.862, 0.044], [0.053, 0.048, 0.04]), ball([0, 0.8, 0.074], [0.034, 0.055, 0.026])),
              ball([0, 0.905, 0.092], [0.034, 0.024, 0.04]),
              0.01,
            ),
            (x, y, z) => 0.0035 * sin(x * 190 + sin(y * 50) * 1.2) + 0.002 * noise(x * 70, y * 24, z * 70),
          ),
          look: 'trim',
          bone: HEAD,
          k: 0.005,
        },
      ]
    : []),
];
/** Trousers for people who kneel on moss all day. */
const trousers = (look) =>
  both((s, i, { hip, knee, ankle }) => [
    {
      d: apart(s, limb([hip[0], 0.5, 0], knee, 0.062, 0.05, creases(0.006, 30, 0.15, 0.92))),
      look,
      bone: THIGH[i],
      k: 0.012,
    },
    {
      d: apart(s, limb(knee, [ankle[0], 0.14, ankle[2]], 0.049, 0.04, creases(0.005, 32, 0.08, 0.8))),
      look,
      bone: SHIN[i],
      k: 0.008,
    },
  ]);
const sleeves = (thick = 1) =>
  both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
    { d: limb(a, e, 0.05 * thick, 0.043 * thick, creases(0.006, 30, 0.35, 0.94)), bone: ARM[i], k: 0.03 },
    {
      d: limb(e, [w[0], w[1] + 0.016, w[2]], 0.043 * thick, 0.037 * thick, creases(0.0055, 30, 0.08, 0.7)),
      bone: FORE[i],
      k: 0.02,
    },
  ]);
/** A lantern no bigger than a fist. */
const lantern = ([x, y, z], bone, k = 1) => [
  { d: slab([x, y, z], [0.02 * k, 0.027 * k, 0.02 * k], 0.006), look: 'light', bone, k: 0.001 },
  { d: slab([x, y + 0.032 * k, z], [0.027 * k, 0.0075 * k, 0.027 * k], 0.004), look: 'dark', bone, k: 0.001 },
  { d: slab([x, y - 0.031 * k, z], [0.025 * k, 0.0065 * k, 0.025 * k], 0.003), look: 'dark', bone, k: 0.001 },
  ...[1, -1].flatMap((s) =>
    [1, -1].map((t) => ({
      d: limb(
        [x + s * 0.02 * k, y - 0.03 * k, z + t * 0.02 * k],
        [x + s * 0.02 * k, y + 0.03 * k, z + t * 0.02 * k],
        0.0045,
        0.0045,
      ),
      look: 'dark',
      bone,
      k: 0.001,
    })),
  ),
];

/** Someone who gathers: a belted felt coat, a knitted hat with a bobble, felt boots, and a birch-bark basket on their back. */
function gatherer() {
  const skirts = {
      top: 0.83,
      foot: 0.215,
      wide: (h) => 0.117 - 0.016 * sin(h * 3.14) + 0.05 * step(0.5, 0, h) - 0.03 * step(0.9, 1, h),
      deep: (h) => 0.088 - 0.006 * sin(h * 3.14) + 0.05 * step(0.5, 0, h) - 0.014 * step(0.9, 1, h),
      fold: (h) => mix(0.013, 0.002, step(0, 0.55, h)),
      count: 9,
    },
    whole = rough(drape(skirts), felt(0.0025)),
    opening = (x, y, z) => max(abs(x - 0.012) - mix(0.028, 0.002, step(0.22, 0.5, y)), 0.03 - z);
  const basket = (y) => mix(0.068, 0.088, step(0.55, 0.8, y));
  return [
    ...trousers('dark'),
    ...both((s, i, { ankle }) => feltBoot(s, i, ankle)),
    { d: cut(whole, opening, 0.008), bone: skirt, sway: (x, y) => coat(y, 0.5, 0.22, 0.4), k: 0.006 },
    // A woven band at the hem, and another down the front.
    {
      d: (x, y, z) =>
        max(cut(whole, opening, 0.008)(x, y, z) - 0.0035, abs(y - 0.248 - 0.004 * sin(atan2(x, z) * 24)) - 0.016),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.22, 0.4),
      k: 0.001,
    },
    {
      d: (x, y, z) => max(whole(x, y, z) - 0.003, abs(x - 0.044) - 0.009, 0.03 - z, 0.24 - y, y - 0.8),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.22, 0.4),
      k: 0.001,
    },
    { d: ring([0, 0.548, 0.002], 0.103, 0.0125, 0.03, 0.8), look: 'dark', bone: HIPS, k: 0.003 },
    { d: slab([0.012, 0.548, 0.086], [0.019, 0.016, 0.007], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    { d: slab([-0.095, 0.515, 0.035], [0.022, 0.034, 0.026], 0.011, -0.5), look: 'skin', bone: HIPS, k: 0.003 },
    ...sleeves(),
    ...both((s, i, { wrist: w }) => mitten(s, i, w)),
    ...scarf(0.838, 0.064, 0.022, -1),
    ...face(),
    {
      d: rough(cut(ball([0, 0.956, -0.004], [0.077, 0.066, 0.081]), slab([0, 0.88, 0], [0.2, 0.05, 0.2])), knit(0.003)),
      look: 'trim',
      bone: HEAD,
      k: 0.004,
    },
    {
      d: rough(ring([0, 0.944, -0.002], 0.068, 0.0165, -0.1, 1.06), knit(0.0034, 32, 40)),
      look: 'trim',
      bone: HEAD,
      k: 0.003,
    },
    {
      d: rough(ball([0, 1.034, -0.008], 0.024), (x, y, z) => 0.006 * noise(x * 120, y * 120, z * 120)),
      look: '',
      bone: HEAD,
      k: 0.004,
    },
    // Plaits.
    ...both((s) => [
      {
        d: limb([s * 0.05, 0.9, -0.01], [s * 0.066, 0.755, 0.07], 0.0165, 0.011, (t) => 0.0035 * sin(t * 44)),
        look: 'dark',
        bone: CHEST,
        k: 0.004,
      },
    ]),
    // The basket: strips of bark, woven over and under.
    {
      d: rough(
        cut(
          (x, y, z) => {
            const r = basket(y),
              q = (abs(x) ** 3 + abs((z + 0.158) * 1.35) ** 3) ** (1 / 3);
            return max(q - r, abs(y - 0.675) - 0.125) * 0.8;
          },
          (x, y, z) => {
            const q = (abs(x) ** 3 + abs((z + 0.158) * 1.35) ** 3) ** (1 / 3);
            return max(q - basket(y) + 0.012, 0.74 - y);
          },
          0.004,
        ),
        (x, y, z) => 0.0035 * Math.sign(sin(y * 150)) * sin(atan2(x, z + 0.158) * 14),
      ),
      look: 'skin',
      bone: CHEST,
      k: 0.002,
    },
    {
      d: (x, y, z) =>
        hypot((abs(x) ** 3 + abs((z + 0.158) * 1.35) ** 3) ** (1 / 3) - basket(0.8), y - 0.8) * 0.8 - 0.0085,
      look: 'dark',
      bone: CHEST,
      k: 0.002,
    },
    // What they have found today.
    ...[
      [0, 0.79, -0.15, 0.036],
      [0.035, 0.785, -0.17, 0.03],
      [-0.036, 0.782, -0.163, 0.032],
      [0.012, 0.785, -0.195, 0.026],
    ].map(([x, y, z, r], i) => ({
      d: ball([x, y, z], [r, r * 0.75, r]),
      look: i % 2 ? '' : 'trim',
      bone: CHEST,
      k: 0.002,
    })),
    ...both((s) => [
      {
        d: slab([s * 0.072, 0.735, 0.012], [0.0105, 0.088, 0.088], 0.012),
        look: 'skin',
        bone: CHEST,
        k: 0.002,
      },
    ]),
  ];
}

/** Someone who looks after trees: a pointed hood and short cape, bound shins, an axe in one hand and firewood on their back. */
function forester() {
  const hood = rough(
      join(
        0.05,
        ball([0, 0.925, -0.008], [0.083, 0.098, 0.097]),
        limb([0, 0.97, -0.04], [0, 1.0, -0.135], 0.05, 0.016),
        ball([0, 0.86, -0.008], [0.084, 0.05, 0.078]),
      ),
      felt(0.0035),
    ),
    axe = { a: [-0.196, 0.452, -0.13], b: [-0.196, 0.452, 0.2] };
  const cape = drape({
    top: 0.862,
    foot: 0.5,
    wide: (h) => mix(0.178, 0.068, step(0.3, 1, h)),
    deep: (h) => mix(0.136, 0.066, step(0.3, 1, h)),
    fold: (h) => mix(0.016, 0.003, step(0, 0.9, h)),
    count: 8,
    mid: (h) => [0, mix(-0.02, 0, h)],
  });
  const front = (x, y, z) => max(abs(x) - mix(0.075, 0.006, step(0.5, 0.79, y)), 0.02 - z);
  return [
    ...trousers('dark'),
    ...both((s, i, { ankle }) => [
      // Birch bark bound round the shins keeps the snow out.
      {
        d: limb(
          [ankle[0], 0.225, ankle[2]],
          [ankle[0], 0.085, ankle[2]],
          0.046,
          0.042,
          (t, q) => 0.0032 * sin(t * 30 + q),
        ),
        look: 'skin',
        bone: SHIN[i],
        k: 0.005,
      },
      ...boot(s, i, ankle, 'dark', 'dark'),
    ]),
    {
      d: rough(
        drape({
          top: 0.82,
          foot: 0.375,
          wide: (h) => 0.112 - 0.012 * sin(h * 3.1) + 0.024 * step(0.35, 0, h),
          deep: (h) => 0.083 + 0.024 * step(0.35, 0, h),
          fold: (h) => mix(0.008, 0.002, step(0, 0.5, h)),
          count: 10,
        }),
        knit(0.0022, 60, 150),
      ),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.52, 0.38, 0.3),
      k: 0.012,
    },
    { d: ring([0, 0.55, 0.002], 0.103, 0.0135, 0.02, 0.8), look: 'dark', bone: HIPS, k: 0.003 },
    { d: slab([0, 0.55, 0.086], [0.017, 0.015, 0.007], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    ...sleeves(0.96),
    ...both((s, i, { wrist: w }) => mitten(s, i, w, 'skin')),
    {
      d: cut(rough(cape, felt(0.0025)), front, 0.01),
      bone: (x, y) => [
        [CHEST, step(0.54, 0.74, y)],
        [CAPE, 1 - step(0.54, 0.74, y)],
      ],
      sway: (x, y) => coat(y, 0.78, 0.5, 0.8),
      k: 0.004,
    },
    { d: slab([0, 0.808, 0.074], [0.022, 0.0085, 0.01], 0.005, 0, -0.3), look: 'metal', bone: CHEST, k: 0.002 },
    ...face({ beard: true }),
    {
      d: cut(
        cut(hood, ball([0, 0.912, 0.03], [0.066, 0.08, 0.09]), 0.004),
        ball([0, 0.905, 0.112], [0.064, 0.086, 0.07]),
        0.008,
      ),
      bone: HEAD,
      sway: (x, y, z) => 0.2 * step(-0.04, -0.13, z),
      k: 0.006,
    },
    // Split logs, tied in a bundle.
    ...[
      [0, 0.655, -0.16],
      [0.012, 0.705, -0.168],
      [-0.01, 0.752, -0.162],
      [0.006, 0.68, -0.208],
      [-0.006, 0.732, -0.21],
    ].map(([x, y, z], i) => ({
      d: rough(
        limb([x - 0.15 - 0.012 * (i % 3), y + 0.006, z], [x + 0.15 + 0.012 * (i % 2), y - 0.004, z], 0.0265, 0.0245),
        (px, py, pz) => 0.003 * noise(px * 9, py * 90, pz * 90),
      ),
      look: i % 2 ? 'skin' : 'dark',
      bone: CHEST,
      k: 0.002,
    })),
    ...both((s) => [
      {
        d: (x, y, z) =>
          max(
            hypot(max(abs(y - 0.706) - 0.045, 0), max(abs(z + 0.183) - 0.022, 0)) - 0.034,
            abs(x - s * 0.085) - 0.007,
          ),
        look: 'trim',
        bone: CHEST,
        k: 0.001,
      },
    ]),
    { d: limb(axe.a, axe.b, 0.0088, 0.0088), look: 'skin', bone: FORE[1], k: 0.002 },
    {
      // The blade widens and thins toward its edge.
      d: (x, y, z) => {
        const t = (0.475 - y) / 0.105;
        return (
          max(
            abs(x + 0.196) - mix(0.0145, 0.003, step(0, 1, t)),
            abs(z - 0.172 - 0.012 * t) - mix(0.02, 0.043, step(0.1, 1, t)),
            y - 0.475,
            0.37 - y,
          ) * 0.7
        );
      },
      look: 'metal',
      bone: FORE[1],
      k: 0.002,
    },
  ];
}

/** Someone who keeps the lamps lit: a long quilted coat with a fur collar, a felt hat with flaps, and a lantern. */
function lampkeeper() {
  const quilt = (x, y, z) => 0.0035 * abs(sin(y * 46)) ** 0.5 + 0.0015 * noise(x * 30, y * 30, z * 30) - 0.003,
    whole = rough(
      drape({
        top: 0.83,
        foot: 0.13,
        wide: (h) => mix(0.158, 0.116, step(0, 0.55, h)) - 0.03 * step(0.9, 1, h),
        deep: (h) => mix(0.142, 0.088, step(0, 0.55, h)) - 0.014 * step(0.9, 1, h),
        fold: (h) => mix(0.012, 0.0015, step(0, 0.6, h)),
        count: 7,
      }),
      quilt,
    ),
    slit = (x, y, z) => max(abs(x) - mix(0.034, 0.001, step(0.13, 0.46, y)), 0.03 - z),
    fur = (x, y, z) => 0.008 * noise(x * 75, y * 60, z * 75) + 0.004 * noise(x * 150, y * 120, z * 150);
  return [
    ...trousers('dark'),
    ...both((s, i, { ankle }) => boot(s, i, ankle, 'skin', 'dark')),
    { d: cut(whole, slit, 0.008), bone: skirt, sway: (x, y) => coat(y, 0.5, 0.13, 0.35), k: 0.006 },
    {
      d: rough((x, y, z) => max(cut(whole, slit, 0.008)(x, y, z) - 0.009, abs(y - 0.15) - 0.02), fur),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.13, 0.35),
      k: 0.004,
    },
    {
      d: rough(
        ring([0, 0.555, 0.002], 0.108, 0.0185, 0.03, 0.8),
        (x, y, z) => 0.003 * sin((y + x * 0.2) * 220 + z * 15),
      ),
      look: 'trim',
      bone: HIPS,
      k: 0.003,
    },
    { d: slab([0.058, 0.5, 0.098], [0.016, 0.055, 0.007], 0.006, 0.4), look: 'trim', bone: HIPS, sway: 0.4, k: 0.003 },
    ...[0.62, 0.68, 0.74].map((y) => ({
      d: limb([-0.02, y, 0.091], [0.02, y, 0.091], 0.0065, 0.0065),
      look: 'skin',
      bone: CHEST,
      k: 0.002,
    })),
    ...sleeves(1.04),
    ...both((s, i, { wrist: w }) => mitten(s, i, w, 'dark')),
    { d: rough(ring([0, 0.828, 0], 0.078, 0.032, 0.12, 1), fur), look: 'trim', bone: CHEST, k: 0.01 },
    ...face(),
    {
      d: rough(cut(ball([0, 0.955, -0.004], [0.08, 0.07, 0.084]), slab([0, 0.872, 0], [0.2, 0.06, 0.2])), felt(0.003)),
      bone: HEAD,
      k: 0.004,
    },
    {
      d: rough(slab([0, 0.966, 0.07], [0.052, 0.026, 0.014], 0.012, 0, 0.18), fur),
      look: 'trim',
      bone: HEAD,
      k: 0.004,
    },
    ...both((s) => [
      { d: rough(ball([s * 0.07, 0.905, 0.0], [0.017, 0.05, 0.036]), fur), look: 'trim', bone: HEAD, k: 0.006 },
    ]),
    // A lantern on a short stick, held out in front.
    { d: limb([0.182, 0.45, 0.0], [0.172, 0.475, 0.2], 0.0085, 0.0075), look: 'skin', bone: FORE[0], k: 0.002 },
    { d: limb([0.172, 0.472, 0.192], [0.172, 0.43, 0.192], 0.0045, 0.0045), look: 'dark', bone: FORE[0], k: 0.001 },
    ...lantern([0.172, 0.385, 0.192], FORE[0], 1.35),
  ];
}

/** What the forest lends the visitor: a hooded cape, a knitted scarf, leather trousers and gaiters, a blanket and a lantern. */
function visitor() {
  const legs = both((s, i, { hip, knee, ankle }) => [
    {
      d: apart(s, limb([hip[0], 0.49, 0], knee, 0.066, 0.051, creases(0.0055, 46, 0.12, 0.92))),
      look: 'skin',
      bone: THIGH[i],
      k: 0.012,
    },
    {
      d: apart(s, limb(knee, [ankle[0], 0.1, ankle[2]], 0.049, 0.043, creases(0.005, 44, 0.08, 0.5))),
      look: 'skin',
      bone: SHIN[i],
      k: 0.008,
    },
    {
      d: cut(
        ball([knee[0], knee[1] + 0.004, knee[2] + 0.026], [0.037, 0.047, 0.033]),
        slab([knee[0], 0.27, -0.03], [0.1, 0.1, 0.05]),
      ),
      look: 'dark',
      bone: SHIN[i],
      k: 0.006,
    },
    // Wool wound round the shins, and tied off below the knee.
    {
      d: limb(
        [ankle[0], 0.21, ankle[2] + 0.002],
        [ankle[0], 0.085, ankle[2]],
        0.0495,
        0.0435,
        (t, q) => 0.0036 * sin(t * 32 + q),
      ),
      bone: SHIN[i],
      k: 0.004,
    },
    { d: ring([ankle[0], 0.208, ankle[2] + 0.002], 0.049, 0.0065, 0.05), look: 'trim', bone: SHIN[i], k: 0.002 },
    ...boot(s, i, ankle, 'dark', 'dark'),
  ]);
  const arms = both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
    { d: ball([a[0] + s * 0.004, a[1], a[2]], [0.056, 0.058, 0.056]), bone: ARM[i], k: 0.026 },
    { d: limb(a, e, 0.05, 0.042, creases(0.005, 42, 0.3, 0.95)), bone: ARM[i], k: 0.02 },
    {
      d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.042, 0.035, creases(0.0045, 40, 0.06, 0.6)),

      bone: FORE[i],
      k: 0.018,
    },
    ...mitten(s, i, w),
  ]);
  const cape = rough(
      drape({
        top: 0.858,
        foot: 0.4,
        wide: (h) => mix(0.186, 0.078, step(0.3, 1, h)),
        deep: (h) => mix(0.142, 0.076, step(0.3, 1, h)),
        fold: (h) => mix(0.017, 0.003, step(0, 0.9, h)),
        count: 8,
        mid: (h) => [0, mix(-0.026, 0, h)],
      }),
      felt(0.0016),
    ),
    front = (x, y, z) => max(abs(x) - mix(0.105, 0.02, step(0.42, 0.8, y)), 0.012 - z),
    hang = {
      bone: (x, y) => [
        [CHEST, step(0.5, 0.74, y)],
        [CAPE, 1 - step(0.5, 0.74, y)],
      ],
      sway: (x, y) => coat(y, 0.78, 0.4, 0.8),
    };
  return explorer({
    legs,
    arms,
    cape: [
      { d: cut(cape, front, 0.01), ...hang, k: 0.004 },
      {
        d: (x, y, z) => max(cut(cape, front, 0.01)(x, y, z) - 0.003, abs(y - 0.425) - 0.0085),
        look: 'trim',
        ...hang,
        k: 0.001,
      },
      // The hood lies folded behind the helmet.
      {
        d: rough(
          join(0.03, ring([0, 0.842, -0.018], 0.082, 0.024, -0.2, 1), ball([0, 0.818, -0.105], [0.066, 0.04, 0.036])),
          felt(0.003),
        ),
        bone: CHEST,
        k: 0.012,
      },
    ],
    scarf: scarf(0.822, 0.079, 0.019, 1),
    pack: [
      { d: slab([0, 0.705, -0.152], [0.08, 0.098, 0.04], 0.022), look: 'skin', bone: CHEST, k: 0.004 },
      { d: slab([0, 0.76, -0.176], [0.074, 0.044, 0.028], 0.016), look: 'skin', bone: CHEST, k: 0.002 },
      { d: slab([0, 0.722, -0.206], [0.012, 0.03, 0.005], 0.004), look: 'dark', bone: CHEST, k: 0.002 },
      { d: slab([0, 0.708, -0.211], [0.017, 0.01, 0.004], 0.003), look: 'metal', bone: CHEST, k: 0.001 },
      { d: slab([0, 0.665, -0.192], [0.045, 0.028, 0.008], 0.006), look: 'dark', bone: CHEST, k: 0.002 },
      { d: slab([0, 0.665, -0.201], [0.026, 0.0055, 0.004], 0.003), look: 'light', bone: CHEST, k: 0.001 },
      // A blanket on top, and the bottles that keep them alive below.
      {
        d: rough(limb([-0.112, 0.583, -0.16], [0.112, 0.583, -0.16], 0.037, 0.037, strapped(0.2, 0.8)), felt(0.002)),
        look: 'trim',
        bone: CHEST,
        k: 0.002,
      },
      ...both((s) => [
        {
          d: (x, y, z) => max(abs(hypot(y - 0.583, z + 0.16) - 0.0355) - 0.0055, abs(x - s * 0.067) - 0.006),
          look: 'dark',
          bone: CHEST,
          k: 0.001,
        },
        {
          d: limb([s * 0.094, 0.645, -0.15], [s * 0.094, 0.765, -0.15], 0.02, 0.02),
          look: 'metal',
          bone: CHEST,
          k: 0.002,
        },
        { d: ring([s * 0.094, 0.7, -0.15], 0.02, 0.0045), look: 'dark', bone: CHEST, k: 0.002 },
      ]),
      { d: limb([0.108, 0.79, -0.162], [0.152, 0.79, -0.168], 0.006, 0.005), look: 'dark', bone: CHEST, k: 0.002 },
      { d: limb([0.15, 0.79, -0.168], [0.15, 0.745, -0.168], 0.0035, 0.0035), look: 'dark', bone: CHEST, k: 0.001 },
      ...lantern([0.15, 0.705, -0.168], CHEST, 0.95),
      { d: ball([0.058, 1.003, -0.14], 0.0072), look: 'light', bone: CHEST, k: 0.001 },
    ],
  });
}

/** One unit at the shoulder, on the same bones as the camel. */
function reindeer() {
  const fur = (deep, f) => (x, y, z) =>
    deep * (noise(x * f, y * f * 0.5, z * f) * 0.7 + noise(x * f * 2.3, y * f, z * f * 2.3) * 0.4);
  const leg = (s, f, i) => {
    const x = s * 0.092,
      z = f > 0 ? 0.3 : -0.33,
      k = f > 0 ? 0.012 : -0.012;
    return [
      { d: limb([x, 0.78, z], [x, 0.44, z + k], f > 0 ? 0.083 : 0.112, 0.038), bone: 3 + i, k: 0.07 },
      { d: ball([x, 0.415, z + k + 0.004], [0.037, 0.05, 0.041]), bone: 7 + i, k: 0.025 },
      { d: limb([x, 0.4, z + k], [x, 0.09, z], 0.03, 0.024), look: 'dark', bone: 7 + i, k: 0.02 },
      { d: ring([x, 0.098, z], 0.024, 0.0095), look: 'trim', bone: 7 + i, k: 0.012 },
      // Wide split hooves that hold them up on snow.
      ...[1, -1].map((t) => ({
        d: cut(ball([x + t * 0.019, 0.026, z + 0.02], [0.024, 0.045, 0.047]), slab([x, -0.1, z], [0.2, 0.1, 0.2])),
        look: 'dark',
        bone: 7 + i,
        k: 0.004,
      })),
    ];
  };
  const horn = { look: 'skin', bone: 2, k: 0.012 };
  const antler = (s) => {
    const at = (t) => [
        s * (0.035 + 0.2 * sin(t * 2.1)),
        1.375 + 0.47 * t ** 0.85,
        0.735 - 0.2 * sin(t * PI) + 0.11 * t,
      ],
      parts = [0, 0.16, 0.34, 0.54, 0.77, 1];
    return [
      ...parts
        .slice(1)
        .map((t, i) => ({ d: limb(at(parts[i]), at(t), 0.0205 - i * 0.0018, 0.0185 - i * 0.0018), ...horn })),
      { d: limb(at(0.07), [s * 0.045, 1.44, 0.9], 0.0145, 0.0125), ...horn },
      { d: limb([s * 0.045, 1.44, 0.9], [s * 0.04, 1.5, 0.915], 0.0125, 0.011), ...horn },
      { d: limb(at(0.3), [s * 0.17, 1.63, 0.755], 0.0145, 0.011), ...horn },
      { d: limb(at(0.62), [s * 0.26, 1.8, 0.56], 0.0135, 0.0105), ...horn },
      { d: limb(at(0.82), [s * 0.17, 1.885, 0.83], 0.0135, 0.0105), ...horn },
      { d: limb(at(1), [s * 0.265, 1.93, 0.76], 0.0125, 0.0105), ...horn },
    ];
  };
  return [
    {
      d: rough(
        join(
          0.12,
          ball([0, 0.85, 0.2], [0.168, 0.2, 0.225]),
          ball([0, 0.86, -0.06], [0.176, 0.178, 0.28]),
          ball([0, 0.875, -0.29], [0.158, 0.172, 0.17]),
        ),
        fur(0.01, 22),
      ),
      bone: 0,
      k: 0.05,
    },
    // A pale mane that hangs under the neck.
    {
      d: rough(limb([0, 0.9, 0.34], [0, 1.19, 0.66], 0.115, 0.07), fur(0.014, 24)),
      look: 'trim',
      bone: (x, y, z) => {
        const t = step(0.32, 0.52, z);
        return [
          [1, t],
          [0, 1 - t],
        ];
      },
      k: 0.08,
    },
    { d: rough(ball([0, 0.93, 0.5], [0.062, 0.14, 0.075]), fur(0.018, 26)), look: 'trim', bone: 1, k: 0.05 },
    { d: limb([0, 1.16, 0.62], [0, 1.3, 0.74], 0.068, 0.058), look: 'trim', bone: 1, k: 0.04 },
    { d: ball([0, 1.32, 0.765], [0.06, 0.064, 0.085]), bone: 2, k: 0.04 },
    { d: limb([0, 1.3, 0.81], [0, 1.235, 0.93], 0.049, 0.036), bone: 2, k: 0.035 },
    { d: ball([0, 1.228, 0.95], [0.036, 0.032, 0.03]), look: 'dark', bone: 2, k: 0.018 },
    ...[1, -1].flatMap((s) => [
      { d: ball([s * 0.05, 1.335, 0.81], [0.011, 0.013, 0.015]), look: 'dark', bone: 2, k: 0.004 },
      { d: ball([s * 0.105, 1.352, 0.705], [0.05, 0.022, 0.017]), bone: 2, k: 0.018 },
      ...antler(s),
    ]),
    // A woven collar with a bell.
    { d: ring([0, 1.06, 0.56], 0.099, 0.0115, 0.95, 1), look: 'dark', bone: 1, k: 0.003 },
    { d: ball([0, 0.975, 0.645], [0.021, 0.026, 0.021]), look: 'metal', bone: 1, k: 0.002 },
    { d: rough(ball([0, 0.9, -0.455], [0.052, 0.082, 0.035]), fur(0.012, 34)), look: 'trim', bone: 11, k: 0.03 },
    ...leg(1, 1, 0),
    ...leg(-1, 1, 1),
    ...leg(1, -1, 2),
    ...leg(-1, -1, 3),
  ];
}

const herd = { ...beast, lo: [-0.36, beast.lo[1], beast.lo[2]], hi: [0.36, 1.98, beast.hi[2]] };
/** name: the shapes, the space they fill, the size of the smallest detail in the full and the light version, and what to add last. */
export const models = {
  'taito-explorer': [visitor(), body, 0.0076, 0.0125, aerial],
  'taito-gatherer': [gatherer(), body, 0.0112, 0.0205],
  'taito-forester': [forester(), body, 0.0112, 0.0205],
  'taito-lampkeeper': [lampkeeper(), body, 0.0112, 0.0205],
  'taito-reindeer': [reindeer(), herd, 0.0175, 0.03],
};
