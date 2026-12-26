// Everyone and everything sculpted for Yachay: people dressed for thin, cold air, their llamas and houses, and a condor.
import { ball, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from '../clay.mjs';
import {
  apart,
  ARM,
  boot,
  both,
  camel,
  CAPE,
  CHEST,
  coat,
  creases,
  explorer,
  FORE,
  hand,
  HEAD,
  HIPS,
  SHIN,
  skirt,
  spine,
  THIGH,
} from '../figures.mjs';
import { beast, body } from '../rooms.mjs';

const { sin, cos, abs, exp, max, min, hypot, PI } = Math;
/** Fleece and fur. */
const fluff = (deep, f) => (x, y, z) =>
  deep * (noise(x * f, y * f, z * f) * 0.65 + noise(x * f * 2.2, y * f * 2.2, z * f * 2.2) * 0.4);
/** Knitting: rows of little loops. */
const knit = (deep, rows) => (x, y, z) => deep * sin(y * rows) * (0.75 + 0.25 * sin((x + z) * rows * 0.8));

// ---------------------------------------------------------------- the visitor
/** The same suit, under a quilted jacket with a fur collar. A striped scarf, mittens, gaiters, a rope and an ice axe. */
function climber() {
  const quilt = (many) => (t) => 0.0065 * abs(sin(t * many)) ** 0.6 - 0.004,
    bulge = (x, y, z) => 0.0075 * abs(sin(y * 62 + 0.4)) ** 0.55 + 0.002 * noise(x * 30, y * 30, z * 30);
  return explorer({
    arms: both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
      { d: ball([a[0] + s * 0.004, a[1], a[2]], [0.063, 0.062, 0.062]), bone: ARM[i], k: 0.026 },
      { d: limb(a, e, 0.058, 0.05, quilt(9.5)), bone: ARM[i], k: 0.016 },
      { d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.05, 0.041, quilt(8)), bone: FORE[i], k: 0.014 },
      { d: ring([w[0], w[1] + 0.006, w[2]], 0.036, 0.012, 0.1), look: 'trim', bone: FORE[i], k: 0.004 },
      // Mittens, with the thumb apart.
      {
        d: ball([w[0] - s * 0.002, w[1] - 0.042, w[2] + 0.014], [0.026, 0.044, 0.032]),
        look: 'dark',
        bone: FORE[i],
        k: 0.008,
      },
      {
        d: limb(
          [w[0] - s * 0.014, w[1] - 0.02, w[2] + 0.03],
          [w[0] - s * 0.022, w[1] - 0.045, w[2] + 0.05],
          0.013,
          0.011,
        ),
        look: 'dark',
        bone: FORE[i],
        k: 0.008,
      },
    ]),
    jacket: [
      {
        d: rough(
          join(
            0.06,
            ball([0, 0.56, 0], [0.128, 0.105, 0.106]),
            ball([0, 0.68, 0.004], [0.128, 0.12, 0.104]),
            ball([0, 0.76, 0], [0.134, 0.085, 0.1]),
          ),
          bulge,
        ),
        bone: spine,
        k: 0.014,
      },
      { d: ring([0, 0.478, 0], 0.108, 0.0135, 0, 0.84), look: 'dark', bone: HIPS, k: 0.006 },
      { d: slab([0, 0.64, 0.1], [0.0055, 0.13, 0.012], 0.004), look: 'metal', bone: spine, k: 0.002 },
      // Fur where the hood is folded down.
      {
        d: rough(ring([0, 0.832, -0.004], 0.078, 0.034, 0.16, 1.08), fluff(0.011, 70)),
        look: 'skin',
        bone: CHEST,
        k: 0.006,
      },
    ],
    scarf: [
      {
        d: rough(ring([0, 0.806, 0.012], 0.089, 0.02, 0.2, 1.06), (x, y, z) => 0.003 * sin(y * 210 + z * 26 + x * 30)),
        look: 'trim',
        bone: CHEST,
        k: 0.004,
      },
      {
        d: join(
          0.01,
          slab([0.07, 0.72, 0.112], [0.026, 0.085, 0.0085], 0.006, 0.25, 0.12),
          slab([0.072, 0.6, 0.119], [0.029, 0.06, 0.008], 0.006, 0.25, -0.02),
        ),
        look: 'trim',
        bone: spine,
        sway: (x, y) => 0.5 * step(0.74, 0.55, y),
        k: 0.003,
      },
    ],
    gaiters: both((s, i, { ankle: a }) => [
      {
        d: limb([a[0], 0.215, a[2]], [a[0], 0.085, a[2]], 0.05, 0.047, (t) => 0.0025 * sin(t * 30)),
        look: 'trim',
        bone: SHIN[i],
        k: 0.003,
      },
      { d: ring([a[0], 0.22, a[2]], 0.049, 0.006), look: 'dark', bone: SHIN[i], k: 0.002 },
      // Spikes for the ice.
      ...[-0.03, 0.025, 0.08].map((z) => ({
        d: limb([a[0] + s * 0.028, 0.02, a[2] + z], [a[0] + s * 0.033, -0.006, a[2] + z], 0.0062, 0.003),
        look: 'metal',
        bone: 7 + i,
        k: 0.001,
      })),
    ]),
    climbing: [
      // A coil of rope on one side of the pack, and an axe down the other.
      ...[0, 1, 2].map((i) => ({
        d: (x, y, z) =>
          hypot(hypot((y - 0.7) / 1.5, z + 0.142) - 0.05 - i * 0.002, x - 0.115 - i * 0.012) -
          0.0095 +
          0.0014 * sin(y * 200),
        look: 'skin',
        bone: CHEST,
        k: 0.002,
      })),
      { d: limb([-0.115, 0.55, -0.168], [-0.095, 0.93, -0.182], 0.0085, 0.0085), look: 'dark', bone: CHEST, k: 0.001 },
      { d: limb([-0.095, 0.93, -0.182], [-0.04, 0.905, -0.188], 0.0105, 0.004), look: 'metal', bone: CHEST, k: 0.003 },
      { d: limb([-0.095, 0.93, -0.182], [-0.135, 0.922, -0.18], 0.0115, 0.012), look: 'metal', bone: CHEST, k: 0.003 },
    ],
  });
}

// ---------------------------------------------------------------- the people
const face = (extra = []) => [
  { d: ball([0, 0.908, 0.008], [0.056, 0.073, 0.062]), look: 'skin', bone: HEAD, k: 0.004 },
  { d: ball([0, 0.873, 0.03], [0.034, 0.026, 0.036]), look: 'skin', bone: HEAD, k: 0.02 },
  { d: ball([0, 0.904, 0.069], [0.009, 0.018, 0.0135]), look: 'skin', bone: HEAD, k: 0.01 },
  ...both((s) => [
    { d: ball([s * 0.03, 0.895, 0.045], [0.018, 0.014, 0.016]), look: 'skin', bone: HEAD, k: 0.014 },
    { d: ball([s * 0.0225, 0.919, 0.0635], [0.0092, 0.005, 0.0062]), look: 'dark', bone: HEAD, k: 0.002 },
  ]),
  { d: ball([0, 0.874, 0.063], [0.014, 0.0035, 0.006]), look: 'dark', bone: HEAD, k: 0.004 },
  { d: limb([0, 0.86, -0.004], [0, 0.8, -0.006], 0.036, 0.042), look: 'skin', bone: CHEST, k: 0.012 },
  ...extra,
];
const sleeves = (r, look = '') =>
  both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
    { d: limb(a, e, r, r * 0.9, creases(0.0055, 30, 0.3, 0.9)), look, bone: ARM[i], k: 0.03 },
    {
      d: limb(e, [w[0], w[1] + 0.012, w[2]], r * 0.92, r * 0.8, creases(0.0055, 30, 0.1, 0.7)),
      look,
      bone: FORE[i],
      k: 0.02,
    },
    { d: ring([w[0], w[1] + 0.014, w[2]], r * 0.74, 0.0075, 0.1), look: 'trim', bone: FORE[i], k: 0.003 },
    ...hand(s, i, w, 'skin'),
  ]);
const trousers = (look, end = 0.13) =>
  both((s, i, { hip, knee, ankle }) => [
    {
      d: apart(s, limb([hip[0], 0.5, 0], knee, 0.066, 0.055, creases(0.007, 26, 0.15, 0.9))),
      look,
      bone: THIGH[i],
      k: 0.012,
    },
    {
      d: apart(s, limb(knee, [ankle[0], end, ankle[2]], 0.054, 0.049, creases(0.006, 26, 0.1, 0.8))),
      look,
      bone: SHIN[i],
      k: 0.01,
    },
    // Thick knitted socks above the boot.
    {
      d: rough(limb([ankle[0], 0.15, ankle[2]], [ankle[0], 0.085, ankle[2]], 0.043, 0.042), knit(0.0028, 260)),
      look: 'skin',
      bone: SHIN[i],
      k: 0.004,
    },
    ...boot(s, i, ankle, 'dark', 'dark'),
  ]);
/** A heavy square of cloth with a hole for the head. */
const poncho = (foot, wide, deep, look = 'trim') => ({
  d: drape({
    top: 0.856,
    foot,
    wide: (h) => mix(wide, 0.062, step(0.12, 1, h) ** 0.85),
    deep: (h) => mix(deep, 0.06, step(0.2, 1, h)),
    fold: (h) => mix(0.017, 0.002, step(0, 0.9, h)),
    count: 6,
    twist: 0.4,
    slack: 0.62,
  }),
  look,
  bone: (x, y) => (foot > 0.45 ? spine(x, y) : skirt(x, y)),
  sway: (x, y) => coat(y, 0.76, foot, 0.45),
  k: 0.004,
});

/** A keeper of cords: wide wool skirts, a shawl pinned at the chest, a bundle on her back and a flat, fringed hat. */
function weaver() {
  const flare = (top, foot, a, b, fold, count) =>
    drape({
      top,
      foot,
      wide: (h) => mix(a, 0.1, step(0, 0.95, h) ** 0.8),
      deep: (h) => mix(b, 0.082, step(0, 0.95, h) ** 0.8),
      fold: (h) => mix(fold, 0.002, step(0.05, 0.95, h)),
      count,
    });
  return [
    ...both((s, i, { knee, ankle }) => [
      {
        d: rough(limb(knee, [ankle[0], 0.09, ankle[2]], 0.046, 0.04), knit(0.003, 230)),
        look: 'dark',
        bone: SHIN[i],
        k: 0.01,
      },
      ...boot(s, i, ankle, 'dark', 'dark'),
    ]),
    // Three skirts, each a little shorter than the one beneath.
    {
      d: flare(0.58, 0.145, 0.176, 0.166, 0.013, 13),
      look: 'skin',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.14, 0.45),
      k: 0.003,
    },
    {
      d: flare(0.585, 0.172, 0.181, 0.171, 0.013, 13),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.17, 0.45),
      k: 0.002,
    },
    {
      d: flare(0.59, 0.225, 0.18, 0.17, 0.014, 13),
      look: '',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.2, 0.45),
      k: 0.002,
    },
    { d: rough(ring([0, 0.572, 0.002], 0.098, 0.017, 0, 0.84), knit(0.002, 300)), look: 'trim', bone: HIPS, k: 0.004 },
    {
      d: join(0.06, ball([0, 0.64, 0], [0.1, 0.1, 0.08]), ball([0, 0.745, 0], [0.12, 0.085, 0.082])),
      bone: spine,
      k: 0.02,
    },
    ...sleeves(0.043),
    // The shawl hangs in a point down the back.
    {
      d: cut(
        drape({
          top: 0.862,
          foot: 0.5,
          wide: (h) => mix(0.166, 0.06, step(0.1, 1, h)),
          deep: (h) => mix(0.128, 0.06, step(0.2, 1, h)),
          fold: (h) => mix(0.012, 0.002, step(0, 0.9, h)),
          count: 7,
          mid: (h) => [0, mix(-0.014, 0, h)],
          slack: 0.66,
        }),
        (x, y, z) => max(y - (0.66 + 0.55 * abs(x) - 0.5 * z), -0.3 - y),
        0.01,
      ),
      look: 'trim',
      bone: spine,
      sway: (x, y) => coat(y, 0.72, 0.52, 0.4),
      k: 0.004,
    },
    { d: ball([0, 0.772, 0.098], [0.012, 0.012, 0.008]), look: 'metal', bone: CHEST, k: 0.002 },
    { d: limb([0, 0.772, 0.1], [0.022, 0.735, 0.108], 0.0035, 0.003), look: 'metal', bone: CHEST, k: 0.001 },
    // What she carries, tied in a cloth.
    {
      d: rough(
        ball([0.01, 0.7, -0.142], [0.108, 0.088, 0.066]),
        (x, y, z) => 0.006 * noise(x * 16, y * 16, z * 16) + 0.003 * sin(x * 60 + y * 40),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.014,
    },
    ...face(),
    {
      d: rough(ball([0, 0.93, -0.014], [0.06, 0.066, 0.062]), (x, y, z) => 0.0018 * sin(x * 260 + z * 40)),
      look: 'dark',
      bone: HEAD,
      k: 0.002,
    },
    ...both((s) => [
      {
        d: limb([s * 0.036, 0.89, -0.055], [s * 0.05, 0.7, -0.212], 0.0145, 0.0105, (t) => 0.0032 * sin(t * 62)),
        look: 'dark',
        bone: CHEST,
        k: 0.004,
      },
    ]),
    // The hat: a wide flat plate over a cap, with a fringe that keeps off the sun.
    { d: ball([0, 0.968, -0.004], [0.064, 0.034, 0.066]), look: 'dark', bone: HEAD, k: 0.004 },
    {
      d: rough(
        (x, y, z) => max(hypot(x, (z + 0.004) * 0.94) - 0.128, abs(y - 0.984 - 1.6 * (x * x + z * z)) - 0.008),
        (x, y, z) => 0.0018 * sin(hypot(x, z) * 330),
      ),
      look: 'trim',
      bone: HEAD,
      k: 0.004,
    },
    {
      d: (x, y, z) => {
        const r = hypot(x, (z + 0.004) * 0.94);
        return max(abs(r - 0.124) - 0.004, abs(y - 0.991) - 0.017 - 0.005 * sin(Math.atan2(x, z) * 40)) * 0.8;
      },
      look: '',
      bone: HEAD,
      sway: 0.1,
      k: 0.002,
    },
  ];
}
/** A knitted hat that covers the ears, with cords and a tassel. */
const chullo = [
  {
    d: rough(
      join(
        0.04,
        ball([0, 0.945, -0.006], [0.07, 0.064, 0.074]),
        limb([0, 0.985, -0.012], [0, 1.03, -0.03], 0.034, 0.012),
      ),
      knit(0.0026, 260),
    ),
    look: 'trim',
    bone: HEAD,
    k: 0.003,
  },
  { d: rough(ball([0, 1.034, -0.034], 0.017), fluff(0.006, 120)), look: '', bone: HEAD, k: 0.004 },
  { d: rough(ring([0, 0.936, 0], 0.067, 0.009, 0.12, 1.08), knit(0.002, 300)), look: '', bone: HEAD, k: 0.003 },
  ...both((s) => [
    {
      d: rough(ball([s * 0.06, 0.888, 0.002], [0.014, 0.044, 0.03]), knit(0.002, 260)),
      look: 'trim',
      bone: HEAD,
      k: 0.01,
    },
    {
      d: limb([s * 0.062, 0.85, 0.004], [s * 0.07, 0.76, 0.055], 0.0055, 0.0045),
      look: 'trim',
      bone: CHEST,
      sway: 0.3,
      k: 0.003,
    },
    {
      d: rough(ball([s * 0.07, 0.748, 0.06], [0.011, 0.018, 0.011]), fluff(0.004, 150)),
      look: '',
      bone: CHEST,
      sway: 0.4,
      k: 0.003,
    },
  ]),
];
/** A runner: a short poncho, bare-legged speed traded for warm trousers, and a bag of cords. */
function runner() {
  return [
    ...trousers('', 0.15),
    {
      d: join(0.06, ball([0, 0.56, 0], [0.104, 0.09, 0.082]), ball([0, 0.72, 0], [0.118, 0.11, 0.084])),
      bone: spine,
      k: 0.02,
    },
    ...sleeves(0.043, 'dark'),
    { d: rough(ring([0, 0.546, 0.002], 0.102, 0.015, 0, 0.84), knit(0.002, 300)), look: 'trim', bone: HIPS, k: 0.004 },
    poncho(0.545, 0.17, 0.122),
    { d: rough(ring([0, 0.838, 0.004], 0.056, 0.022, 0.16, 1.1), knit(0.003, 200)), look: '', bone: CHEST, k: 0.008 },
    // The bag hangs from a strap across the chest.
    { d: limb([-0.075, 0.83, 0.05], [0.125, 0.56, 0.098], 0.0085, 0.0085), look: 'dark', bone: CHEST, k: 0.002 },
    { d: limb([-0.075, 0.83, -0.05], [0.13, 0.56, -0.07], 0.0085, 0.0085), look: 'dark', bone: CHEST, k: 0.002 },
    {
      d: rough(
        slab([0.142, 0.51, 0.02], [0.026, 0.056, 0.055], 0.018),
        (x, y, z) => 0.003 * noise(x * 40, y * 40, z * 40),
      ),
      look: 'trim',
      bone: HIPS,
      k: 0.004,
    },
    ...[-0.03, -0.01, 0.012, 0.032].map((z) => ({
      d: limb([0.146, 0.458, 0.02 + z], [0.15, 0.405, 0.022 + z * 1.2], 0.0055, 0.004),
      look: '',
      bone: HIPS,
      sway: 0.4,
      k: 0.002,
    })),
    ...face(),
    ...chullo,
  ];
}
/** A herder in a long poncho and a felt hat, scarf up to the chin. */
function herder() {
  return [
    ...trousers('dark'),
    {
      d: join(0.06, ball([0, 0.56, 0], [0.104, 0.09, 0.082]), ball([0, 0.72, 0], [0.118, 0.11, 0.084])),
      bone: spine,
      k: 0.02,
    },
    ...sleeves(0.045),
    poncho(0.36, 0.19, 0.142),
    {
      d: rough(
        ring([0, 0.846, 0.006], 0.058, 0.03, 0.16, 1.1),
        (x, y, z) => 0.0038 * sin((y - x * 0.4) * 170 + z * 26),
      ),
      look: '',
      bone: CHEST,
      k: 0.008,
    },
    ...face(),
    { d: ball([0, 0.925, -0.012], [0.06, 0.05, 0.064]), look: 'dark', bone: HEAD, k: 0.003 },
    {
      d: join(0.02, ball([0, 0.99, -0.004], [0.058, 0.05, 0.064]), slab([0, 0.975, -0.004], [0.05, 0.03, 0.054], 0.03)),
      look: 'skin',
      bone: HEAD,
      k: 0.004,
    },
    {
      d: (x, y, z) => max(hypot(x, z * 0.95) - 0.116, abs(y - 0.953 - 1.5 * x * x + 0.6 * z * z) - 0.0065),
      look: 'skin',
      bone: HEAD,
      k: 0.012,
    },
    { d: ring([0, 0.966, -0.004], 0.061, 0.0075, 0, 1.06), look: 'trim', bone: HEAD, k: 0.002 },
  ];
}

// ---------------------------------------------------------------- llamas
/** On the same bones as the camels of Afrek: slender legs, a straight neck, ears like bananas and a deep fleece. */
function llama(load) {
  const wool = (deep, f = 20) => fluff(deep, f),
    leg = (s, f, i) => {
      const x = s * 0.09,
        z = f > 0 ? 0.3 : -0.33,
        k = f > 0 ? 0.012 : -0.012;
      return [
        {
          d: rough(limb([x, 0.78, z], [x, 0.45, z + k], f > 0 ? 0.095 : 0.12, 0.052), wool(0.012)),
          bone: 3 + i,
          k: 0.07,
        },
        { d: limb([x, 0.42, z + k], [x, 0.09, z], 0.04, 0.029), bone: 7 + i, k: 0.03 },
        { d: rough(ball([x, 0.2, z], [0.04, 0.08, 0.042]), wool(0.007, 40)), bone: 7 + i, k: 0.03 },
        { d: ball([x, 0.03, z + 0.022], [0.034, 0.034, 0.05]), look: 'dark', bone: 7 + i, k: 0.012 },
      ];
    };
  return [
    {
      d: rough(
        join(
          0.12,
          ball([0, 0.84, 0.2], [0.185, 0.2, 0.23]),
          ball([0, 0.86, -0.06], [0.195, 0.2, 0.27]),
          ball([0, 0.85, -0.29], [0.172, 0.18, 0.18]),
        ),
        wool(0.022, 15),
      ),
      bone: 0,
      k: 0.05,
    },
    {
      d: rough(limb([0, 0.88, 0.36], [0, 1.1, 0.52], 0.125, 0.09), wool(0.02, 17)),
      bone: (x, y) => {
        const t = step(0.86, 1.04, y);
        return [
          [1, t],
          [0, 1 - t],
        ];
      },
      k: 0.09,
    },
    { d: rough(limb([0, 1.08, 0.52], [0, 1.3, 0.7], 0.088, 0.064), wool(0.014, 20)), bone: 1, k: 0.05 },
    { d: rough(ball([0, 1.35, 0.735], [0.058, 0.064, 0.074]), wool(0.007, 34)), bone: 2, k: 0.03 },
    { d: limb([0, 1.335, 0.77], [0, 1.305, 0.875], 0.04, 0.029), bone: 2, k: 0.025 },
    { d: ball([0, 1.305, 0.9], [0.02, 0.015, 0.012]), look: 'dark', bone: 2, k: 0.008 },
    ...both((s) => [
      { d: ball([s * 0.045, 1.352, 0.785], [0.01, 0.012, 0.014]), look: 'dark', bone: 2, k: 0.003 },
      { d: limb([s * 0.036, 1.39, 0.715], [s * 0.05, 1.475 - 0.03, 0.72], 0.019, 0.008), bone: 2, k: 0.012 },
      // Tassels in the ears, so that everyone knows whose it is.
      {
        d: rough(ball([s * 0.066, 1.4, 0.715], [0.011, 0.03, 0.011]), wool(0.004, 90)),
        look: 'trim',
        bone: 2,
        sway: 0.3,
        k: 0.003,
      },
    ]),
    { d: rough(limb([0, 0.94, -0.43], [0, 0.76, -0.52], 0.05, 0.036), wool(0.014, 28)), bone: 11, k: 0.04 },
    ...leg(1, 1, 0),
    ...leg(-1, 1, 1),
    ...leg(1, -1, 2),
    ...leg(-1, -1, 3),
    ...(load
      ? [
          {
            d: rough(
              cut(ball([0, 0.93, -0.04], [0.222, 0.2, 0.25]), ball([0, 0.66, 0], [0.21, 0.24, 0.4]), 0.02),
              wool(0.006, 14),
            ),
            look: 'trim',
            bone: 0,
            k: 0.008,
          },
          ...both((s) => [
            {
              d: rough(ball([s * 0.225, 0.88, -0.03], [0.08, 0.125, 0.165]), wool(0.01, 16)),
              look: 'skin',
              bone: 0,
              k: 0.02,
            },
            { d: ring([s * 0.225, 0.88, 0.04], 0.106, 0.008, PI / 2), look: 'dark', bone: 0, k: 0.003 },
          ]),
          {
            d: rough(
              limb([0, 1.1, 0.12], [0, 1.1, -0.2], 0.055, 0.055, (t) => -0.01 * exp(-(((t - 0.5) / 0.08) ** 2))),
              wool(0.005, 24),
            ),
            look: '',
            bone: 0,
            k: 0.006,
          },
          { d: rough(ring([0, 1.1, 0.555], 0.098, 0.012, 0.75), wool(0.004, 60)), look: 'trim', bone: 1, k: 0.003 },
        ]
      : []),
  ];
}

// ---------------------------------------------------------------- houses
/** Stone walls that lean in, under a deep roof of mountain grass tied down with rope. */
function house() {
  const RIDGE = 0.93,
    pitch = 0.98,
    c = cos(pitch),
    s = sin(pitch);
  /** Distance above one of the two slopes, and how far down it. */
  const slope = (y, z) => (y - RIDGE) * c + abs(z) * s,
    down = (y, z) => (RIDGE - y) * s + abs(z) * c;
  const straw = (x, y, z) => {
    const l = down(y, z),
      lay = (l * 6.4) % 1;
    return (
      0.016 * lay +
      0.008 * noise(x * 46, l * 3, 1) +
      0.005 * noise(x * 90, l * 7, z > 0 ? 4 : 9) +
      0.014 * noise(x * 5, l * 5, z > 0 ? 2 : 6)
    );
  };
  const wall = (x, y, z) => {
    const lean = 0.055 * (y - 0.1);
    return max(abs(x) - 0.42 + lean, abs(z) - 0.3 + lean, slope(y, z) + 0.05, -0.12 - y) * 0.95;
  };
  const door = (w, h) => (x, y, z) => max(abs(x + 0.1) - w + 0.12 * (y - 0.1), y - h, -0.2 - y, 0.2 - z),
    pane = (x, y, z) => max(abs(x - 0.2) - 0.045 + 0.1 * (y - 0.25), abs(y - 0.255) - 0.052, 0.2 - z);
  return [
    { d: cut(cut(wall, door(0.082, 0.3), 0.006), pane, 0.006), bone: 0, k: 0.004 },
    { d: (x, y, z) => max(door(0.12, 0.34)(x, y, z), abs(z - 0.246) - 0.006), look: 'dark', bone: 0, k: 0.001 },
    { d: slab([0.2, 0.255, 0.252], [0.055, 0.055, 0.004], 0.002), look: 'light', bone: 0, k: 0.001 },
    // Beams over the openings, and a cloth across the door.
    {
      d: rough(
        slab([-0.1, 0.323, 0.291], [0.14, 0.024, 0.026], 0.01),
        (x, y, z) => 0.004 * noise(x * 12, y * 60, z * 60),
      ),
      look: 'skin',
      bone: 0,
      k: 0.002,
    },
    {
      d: rough(
        slab([0.2, 0.325, 0.284], [0.075, 0.018, 0.02], 0.008),
        (x, y, z) => 0.003 * noise(x * 12, y * 60, z * 60),
      ),
      look: 'skin',
      bone: 0,
      k: 0.002,
    },
    { d: slab([-0.1, 0.02, 0.35], [0.12, 0.028, 0.05], 0.012), look: '', bone: 0, k: 0.004 },
    {
      d: rough((x, y, z) => max(slope(y, z), -0.085 - slope(y, z), abs(x) - 0.5, down(y, z) - 0.62) * 0.8, straw),
      look: 'trim',
      bone: 0,
      k: 0.004,
    },
    {
      d: rough(
        limb([-0.5, RIDGE, 0], [0.5, RIDGE, 0], 0.045, 0.045),
        (x, y, z) => 0.007 * noise(x * 60, y * 9, z * 9) + 0.004 * sin(x * 40),
      ),
      look: 'trim',
      bone: 0,
      k: 0.02,
    },
    // Ropes over the roof, held down by stones.
    ...[-0.4, -0.13, 0.14, 0.41].flatMap((x0) => [
      {
        d: (x, y, z) => max(hypot(x - x0, slope(y, z) - 0.026) - 0.009, down(y, z) - 0.6),
        look: 'skin',
        bone: 0,
        k: 0.003,
      },
      ...[1, -1].map((q) => ({
        d: ball([x0, RIDGE - 0.6 * s - 0.05, q * (0.6 * c + 0.035)], [0.026, 0.034, 0.024]),
        look: 'dark',
        bone: 0,
        k: 0.003,
      })),
    ]),
    // Poles that stick out at the gables.
    ...[1, -1].map((q) => ({
      d: limb([-0.56, RIDGE - 0.17, q * 0.05], [0.56, RIDGE - 0.17, q * 0.05], 0.014, 0.014),
      look: 'skin',
      bone: 0,
      k: 0.002,
    })),
    // By the door: a jar, a bench and a pile of firewood.
    {
      d: join(
        0.02,
        ball([0.07, 0.06, 0.37], [0.045, 0.055, 0.045]),
        limb([0.07, 0.11, 0.37], [0.07, 0.13, 0.37], 0.022, 0.028),
      ),
      look: 'skin',
      bone: 0,
      k: 0.002,
    },
    { d: slab([0.27, 0.075, 0.365], [0.1, 0.014, 0.035], 0.008), look: 'skin', bone: 0, k: 0.002 },
    ...[0.2, 0.34].map((x) => ({
      d: slab([x, 0.03, 0.365], [0.02, 0.04, 0.03], 0.012),
      look: 'dark',
      bone: 0,
      k: 0.002,
    })),
    ...[0, 1, 2, 3, 4, 5].map((i) => ({
      d: limb(
        [0.445, 0.02 + 0.036 * Math.floor(i / 2.01), -0.2 + (i % 3) * 0.04 + 0.012 * i],
        [0.47, 0.024 + 0.036 * Math.floor(i / 2.01), 0.1 + (i % 2) * 0.04],
        0.02,
        0.018,
      ),
      look: 'skin',
      bone: 0,
      k: 0.002,
    })),
  ];
}

// ---------------------------------------------------------------- the condor
/** Its body, without the feathers that src/engine/condor.ts lays over it. The visitor sits on the blanket. */
function condor() {
  const trunk = join(
    0.12,
    ball([0, -0.01, 0.12], [0.165, 0.15, 0.25]),
    ball([0, -0.01, -0.12], [0.135, 0.12, 0.3]),
    ball([0, 0.005, -0.4], [0.075, 0.045, 0.16]),
  );
  return [
    { d: trunk, look: 'dark', bone: 0, k: 0.03 },
    { d: limb([0, 0.03, 0.34], [0, 0.085, 0.5], 0.085, 0.052), look: 'dark', bone: 0, k: 0.06 },
    { d: rough(ring([0, 0.075, 0.445], 0.066, 0.034, 1.15, 1), fluff(0.012, 60)), look: '', bone: 0, k: 0.02 },
    // Bare skin in folds, a comb and a hooked bill.
    {
      d: limb([0, 0.082, 0.47], [0, 0.118, 0.6], 0.047, 0.038, (t) => 0.004 * sin(t * 44)),
      look: 'skin',
      bone: 0,
      k: 0.012,
    },
    { d: ball([0, 0.128, 0.63], [0.041, 0.041, 0.062]), look: 'skin', bone: 0, k: 0.02 },
    { d: rough(ball([0, 0.17, 0.655], [0.011, 0.027, 0.05]), fluff(0.004, 80)), look: 'skin', bone: 0, k: 0.008 },
    {
      d: join(
        0.015,
        limb([0, 0.124, 0.68], [0, 0.118, 0.745], 0.024, 0.02),
        limb([0, 0.118, 0.745], [0, 0.088, 0.765], 0.019, 0.006),
      ),
      look: 'metal',
      bone: 0,
      k: 0.004,
    },
    ...both((s) => [
      { d: ball([s * 0.036, 0.14, 0.655], [0.008, 0.0095, 0.0095]), look: 'glass', bone: 0, k: 0.002 },
      { d: limb([s * 0.07, -0.1, -0.12], [s * 0.066, -0.135, -0.34], 0.026, 0.017), look: 'dark', bone: 0, k: 0.02 },
      ...[-1, 0, 1].map((q) => ({
        d: limb([s * 0.066, -0.135, -0.34], [s * 0.066 + q * 0.022, -0.137, -0.43], 0.012, 0.005),
        look: 'metal',
        bone: 0,
        k: 0.006,
      })),
    ]),
    // A thick woven blanket, a girth and a handle of rope.
    {
      d: rough(
        cut(
          (x, y, z) => max(trunk(x, y, z) - 0.03, abs(z - 0.02) - 0.16 - 0.006 * sin(x * 60), 0.0 - y),
          (x, y, z) => trunk(x, y, z) + 0.01,
          0.004,
        ),
        (x, y, z) => 0.003 * noise(x * 30, y * 30, z * 30),
      ),
      look: 'trim',
      bone: 0,
      k: 0.004,
    },
    {
      d: rough(
        (x, y, z) => max(trunk(x, y, z) - 0.05, abs(z - 0.02) - 0.075, abs(x) - 0.085, 0.06 - y),
        (x, y, z) => 0.004 * noise(x * 40, y * 40, z * 40),
      ),
      look: '',
      bone: 0,
      k: 0.012,
    },
    {
      d: (x, y, z) => max(abs(trunk(x, y, z) - 0.016) - 0.016, abs(z - 0.02) - 0.02, y - 0.06),
      look: 'skin',
      bone: 0,
      k: 0.003,
    },
    {
      d: (x, y, z) => hypot(hypot(x, (y - 0.13) * 1.1) - 0.062, z - 0.155) - 0.0085 + 0.0014 * sin(x * 190 + y * 90),
      look: 'skin',
      bone: 0,
      k: 0.004,
    },
  ];
}
void min;
void CAPE;

export const models = {
  'yachay-visitor': [climber(), body, 0.0076, 0.0125],
  'yachay-weaver': [weaver(), body, 0.0115, 0.02],
  'yachay-runner': [runner(), body, 0.0115, 0.02],
  'yachay-herder': [herder(), body, 0.0115, 0.02],
  'yachay-llama': [llama(false), { ...beast, hi: [0.36, 1.52, 1.0] }, 0.02, 0.034],
  'yachay-pack': [llama(true), { ...beast, hi: [0.36, 1.52, 1.0] }, 0.02, 0.034],
  'yachay-house': [house(), { lo: [-0.62, -0.1, -0.55], hi: [0.62, 1.05, 0.55] }, 0.0165, 0.03],
  'yachay-condor': [condor(), { lo: [-0.25, -0.24, -0.62], hi: [0.25, 0.28, 0.82] }, 0.0115, 0.019],
};
