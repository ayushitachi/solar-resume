// The people of Wimbo, the world of music. They dress for a low Sun, fine dust and ground that is never quiet: long loose
// cotton, wide hats and wound cloth, and brass cups over the ears. Bones and helpers are the same as in figures.mjs.
import { ball, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from '../clay.mjs';
import {
  apart,
  ARM,
  boot,
  both,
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
  THIGH,
} from '../figures.mjs';
import { body } from '../rooms.mjs';

const { sin, abs, hypot, max } = Math;
/** A flat round plate that faces backward, or to one side when across is set. */
const plate =
  (c, r, thick, across = false) =>
  (x, y, z) => {
    x -= c[0];
    y -= c[1];
    z -= c[2];
    const flat = across ? hypot(y, z) : hypot(x, y),
      deep = across ? x : z;
    return max(flat - r, abs(deep) - thick);
  };
/** A cup over one ear, with a rim and a hub. */
const cup = (s, x, y, z, r) => [
  {
    d: join(0.012, plate([s * x, y, z], r, 0.013, true), ball([s * (x + 0.008), y, z], [0.012, r * 0.8, r * 0.8])),
    look: 'metal',
    bone: HEAD,
    k: 0.002,
  },
  { d: plate([s * (x - 0.014), y, z], r * 1.08, 0.008, true), look: 'dark', bone: HEAD, k: 0.002 },
  { d: ball([s * (x + 0.019), y, z], [0.006, r * 0.34, r * 0.34]), look: 'trim', bone: HEAD, k: 0.001 },
];
/** An arch over the head from ear to ear. */
const band = (y0, wide, high, z0, r) => (x, y, z) => {
  const v = max(y - y0, 0),
    k = hypot(x / wide, v / high),
    g = hypot(x / wide ** 2, v / high ** 2) || 1;
  return y < y0 - 0.02 ? 1 : hypot((k * (k - 1)) / g, max(abs(z - z0) - r * 1.6, 0)) - r;
};
const face = [
  { d: ball([0, 0.913, 0.01], [0.056, 0.073, 0.063]), look: 'skin', bone: HEAD, k: 0.002 },
  { d: ball([0, 0.872, 0.03], [0.034, 0.026, 0.036]), look: 'skin', bone: HEAD, k: 0.018 },
  { d: ball([0, 0.91, 0.071], [0.0095, 0.017, 0.013]), look: 'skin', bone: HEAD, k: 0.008 },
  ...both((s) => [
    { d: ball([s * 0.0215, 0.925, 0.0665], [0.0092, 0.0052, 0.0075]), look: 'dark', bone: HEAD, k: 0.002 },
  ]),
];

/** The visitor's suit for this world: brass cups over the helmet, a dust scarf, a split coat and a record on the pack. */
function listener() {
  const tail = drape({
    top: 0.575,
    foot: 0.315,
    wide: (h) => mix(0.142, 0.107, step(0, 0.9, h)),
    deep: (h) => mix(0.132, 0.088, step(0, 0.9, h)),
    fold: (h) => mix(0.012, 0.002, step(0, 0.9, h)),
    count: 9,
  });
  const gap = (x, y, z) => max(abs(x) - mix(0.075, 0.03, step(0.32, 0.56, y)), 0.02 - z);
  const extra = [
    { d: cut(tail, gap, 0.01), bone: skirt, sway: (x, y) => coat(y, 0.56, 0.32, 0.6), k: 0.004 },
    // A scarf wound loosely round the neck ring, with one end over the shoulder.
    {
      d: rough(
        ring([0, 0.826, 0.002], 0.079, 0.026, 0.12, 1.04),
        (x, y, z) => 0.005 * sin((y + x * 0.4) * 150 + z * 34) + 0.002 * noise(x * 50, y * 50, z * 50),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.006,
    },
    {
      d: rough(
        cut(
          limb([-0.092, 0.82, -0.07], [-0.13, 0.52, -0.2], 0.03, 0.052, (t, a) => 0.006 * sin(a * 4 + t * 5)),
          slab([-0.11, 0.66, -0.29], [0.2, 0.3, 0.1], 0.02),
          0.01,
        ),
        (x, y) => 0.002 * sin(y * 120),
      ),
      look: 'trim',
      bone: CAPE,
      sway: (x, y) => coat(y, 0.8, 0.5),
      k: 0.004,
    },
    ...both((s) => cup(s, 0.106, 0.905, 0.004, 0.047)),
    { d: band(0.905, 0.106, 0.104, 0.0, 0.0085), look: 'metal', bone: HEAD, k: 0.002 },
    // The record: grooves, a label and a brass pin.
    {
      d: rough(plate([0, 0.725, -0.186], 0.098, 0.006), (x, y) => 0.0016 * sin(hypot(x, y - 0.725) * 620)),
      look: 'dark',
      bone: CHEST,
      k: 0.001,
    },
    { d: plate([0, 0.725, -0.188], 0.034, 0.0065), look: 'trim', bone: CHEST, k: 0.001 },
    { d: ball([0, 0.725, -0.194], [0.0095, 0.0095, 0.009]), look: 'light', bone: CHEST, k: 0.001 },
  ];
  // The lamp on top of the pack goes, because its aerial isn't worn here.
  return explorer({ extra }).filter((p) => p.look !== 'light' || p.d(0.058, 1.003, -0.14) > 0);
}

/** A player: a loose cotton robe with wide sleeves, a shawl, a broad woven hat, and a kora carried on the back. */
function griot() {
  const robe = drape({
    top: 0.825,
    foot: 0.3,
    wide: (h) => mix(0.152, 0.112, step(0, 0.7, h)) - 0.03 * step(0.88, 1, h),
    deep: (h) => mix(0.148, 0.084, step(0, 0.7, h)) - 0.016 * step(0.88, 1, h),
    fold: (h) => mix(0.02, 0.0025, step(0.02, 0.75, h)),
    count: 10,
  });
  const brim = (x, y, z) => {
    const r = hypot(x, z + 0.006),
      top = 0.955 + 0.03 * step(0.17, 0.05, r) - 0.012 * step(0.1, 0.18, r) + 0.004 * sin(Math.atan2(x, z) * 3 + 1);
    return max(abs(y - top) - 0.009, r - 0.178) * 0.8;
  };
  return [
    // Wide trousers show below the robe, so that it can end at the knee and leave the legs free to fold.
    ...both((s, i, { hip, knee, ankle }) => [
      ...boot(s, i, ankle, 'dark', 'dark'),
      {
        d: apart(s, limb([hip[0], 0.5, 0], knee, 0.066, 0.063, creases(0.007, 22, 0.2, 0.9))),
        bone: THIGH[i],
        k: 0.012,
      },
      {
        d: apart(s, limb(knee, [ankle[0], 0.1, ankle[2]], 0.062, 0.057, creases(0.009, 20, 0.1, 0.9))),
        bone: SHIN[i],
        k: 0.01,
      },
      { d: ring([ankle[0], 0.102, ankle[2]], 0.05, 0.0075), look: 'trim', bone: SHIN[i], k: 0.002 },
    ]),
    { d: robe, bone: skirt, sway: (x, y) => coat(y, 0.55, 0.3, 0.6), k: 0.004 },
    // A woven border at the hem.
    {
      d: (x, y, z) => max(robe(x, y, z) - 0.004, abs(y - 0.343) - 0.03),
      look: 'trim',
      bone: skirt,
      sway: 0.45,
      k: 0.001,
    },
    {
      d: drape({
        top: 0.858,
        foot: 0.665,
        wide: (h) => mix(0.15, 0.062, step(0, 1, h)),
        deep: (h) => mix(0.112, 0.064, step(0, 1, h)),
        fold: (h) => mix(0.013, 0.004, h),
        count: 8,
        twist: 0.9,
        slack: 0.62,
      }),
      look: 'trim',
      bone: CHEST,
      sway: (x, y) => coat(y, 0.78, 0.67, 0.25),
      k: 0.006,
    },
    {
      d: rough(
        ring([0, 0.842, 0.004], 0.058, 0.023, 0.14, 1.08),
        (x, y, z) => 0.0036 * sin((y + x * 0.35) * 190 + z * 30),
      ),
      bone: CHEST,
      k: 0.008,
    },
    { d: ring([0, 0.795, 0.03], 0.074, 0.0058, 0.62, 1.05), look: 'metal', bone: CHEST, k: 0.001 },
    ...face,
    // The hat: a low crown on a wide brim, tied round with cloth.
    { d: rough(brim, (x, y, z) => 0.0012 * sin(hypot(x, z) * 420)), look: 'skin', bone: HEAD, k: 0.003 },
    { d: join(0.02, ball([0, 0.985, -0.006], [0.066, 0.052, 0.068])), look: 'skin', bone: HEAD, k: 0.012 },
    { d: ring([0, 0.985, -0.006], 0.066, 0.0085), look: 'trim', bone: HEAD, k: 0.002 },
    ...both((s) => cup(s, 0.062, 0.908, 0.004, 0.026)),
    ...both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
      { d: limb(a, e, 0.047, 0.048, creases(0.006, 28, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      {
        d: cut(
          limb(e, [w[0] + s * 0.004, w[1] + 0.004, w[2]], 0.047, 0.062, creases(0.008, 24, 0.2, 0.7)),
          ball([w[0] + s * 0.004, w[1] - 0.052, w[2] + 0.012], [0.05, 0.05, 0.05]),
          0.01,
        ),
        bone: FORE[i],
        sway: (x, y) => coat(y, 0.6, 0.46, 0.45),
        k: 0.022,
      },
      { d: limb(e, w, 0.028, 0.02), look: 'skin', bone: FORE[i], k: 0.004 },
      ...hand(s, i, w, 'skin'),
    ]),
    // The kora: half a gourd with a skin over it, a long neck and brass rings where the strings are tied.
    {
      d: rough(ball([0.03, 0.59, -0.158], [0.092, 0.098, 0.07]), (x, y, z) => 0.002 * noise(x * 24, y * 24, z * 24)),
      look: 'skin',
      bone: CHEST,
      k: 0.003,
    },
    { d: ring([0.03, 0.59, -0.128], 0.092, 0.008, Math.PI / 2), look: 'metal', bone: CHEST, k: 0.002 },
    { d: limb([0.05, 0.5, -0.135], [-0.075, 1.07, -0.135], 0.0105, 0.0085), look: 'dark', bone: CHEST, k: 0.003 },
    ...[0.62, 0.71, 0.8, 0.89].map((t) => ({
      d: ring([mix(0.05, -0.075, t), mix(0.5, 1.07, t), -0.135], 0.0125, 0.0045),
      look: 'metal',
      bone: CHEST,
      k: 0.001,
    })),
    { d: limb([-0.1, 0.8, -0.09], [0.09, 0.66, 0.105], 0.0085, 0.0085), look: 'dark', bone: CHEST, k: 0.004 },
  ];
}

/** A drummer: a short wrapped coat with a wide sash, full trousers bound at the shin, a tall headwrap and a drum. */
function drummer() {
  const wrap = drape({
    top: 0.825,
    foot: 0.345,
    wide: (h) => 0.112 - 0.01 * sin(h * 3.1) + 0.034 * step(0.4, 0, h) - 0.028 * step(0.86, 1, h),
    deep: (h) => 0.082 + 0.034 * step(0.4, 0, h) - 0.014 * step(0.86, 1, h),
    fold: (h) => mix(0.013, 0.0025, step(0, 0.5, h)),
    count: 9,
  });
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      {
        d: apart(s, limb([hip[0], 0.5, 0], knee, 0.068, 0.062, creases(0.008, 22, 0.2, 0.9))),
        look: 'trim',
        bone: THIGH[i],
        k: 0.012,
      },
      {
        d: apart(s, limb(knee, [ankle[0], 0.185, ankle[2]], 0.061, 0.045, creases(0.007, 24, 0.1, 0.8))),
        look: 'trim',
        bone: SHIN[i],
        k: 0.008,
      },
      {
        d: limb(
          [ankle[0], 0.19, ankle[2]],
          [ankle[0], 0.08, ankle[2]],
          0.037,
          0.034,
          (t, q) => 0.003 * sin(t * 34 + q),
        ),
        look: 'dark',
        bone: SHIN[i],
        k: 0.006,
      },
      { d: ring([ankle[0], 0.108, ankle[2]], 0.036, 0.0062), look: 'metal', bone: SHIN[i], k: 0.001 },
      ...boot(s, i, ankle, 'dark', 'dark'),
      { d: limb(a, e, 0.046, 0.043, creases(0.006, 30, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      {
        d: limb(e, [mix(e[0], w[0], 0.4), mix(e[1], w[1], 0.4), mix(e[2], w[2], 0.4)], 0.043, 0.047),
        bone: FORE[i],
        k: 0.02,
      },
      { d: limb(e, w, 0.029, 0.02), look: 'skin', bone: FORE[i], k: 0.004 },
      {
        d: ring([w[0] - s * 0.003, w[1] + 0.02, w[2] - 0.004], 0.022, 0.0065, 0.2),
        look: 'metal',
        bone: FORE[i],
        k: 0.001,
      },
      ...hand(s, i, w, 'skin'),
    ]),
    { d: wrap, bone: skirt, sway: (x, y) => coat(y, 0.55, 0.35, 0.5), k: 0.012 },
    {
      d: (x, y, z) => max(wrap(x, y, z) - 0.004, abs(y - 0.375) - 0.02),
      look: 'trim',
      bone: skirt,
      sway: 0.4,
      k: 0.001,
    },
    // The edge of the coat crosses the chest.
    {
      d: (x, y, z) => max(wrap(x, y, z) - 0.005, abs(x * 0.8 + (y - 0.7) * 0.62) - 0.017, 0.58 - y, -z),
      look: 'trim',
      bone: CHEST,
      k: 0.001,
    },
    {
      d: rough(
        ring([0, 0.56, 0.004], 0.094, 0.024, 0.03, 0.82),
        (x, y, z) => 0.0034 * sin((y + x * 0.2) * 210 + z * 15),
      ),
      look: 'dark',
      bone: HIPS,
      k: 0.004,
    },
    // Brass rings round the neck.
    ...[0, 1, 2].map((i) => ({
      d: ring([0, 0.816 + i * 0.015, 0.006], 0.057 - i * 0.004, 0.0085, 0.12),
      look: 'metal',
      bone: CHEST,
      k: 0.001,
    })),
    { d: limb([0, 0.8, 0], [0, 0.87, 0.004], 0.034, 0.03), look: 'skin', bone: CHEST, k: 0.01 },
    ...face,
    // The headwrap rises and folds over to one side.
    {
      d: rough(
        join(
          0.04,
          ball([0, 0.966, -0.012], [0.076, 0.05, 0.08]),
          ball([0.008, 1.012, -0.03], [0.064, 0.044, 0.062]),
          ball([0.04, 1.034, -0.012], [0.03, 0.03, 0.034]),
        ),
        (x, y, z) => 0.0052 * sin((y + x * 0.55) * 150 + z * 26),
      ),
      look: 'trim',
      bone: HEAD,
      k: 0.004,
    },
    ...both((s) => cup(s, 0.064, 0.908, 0.002, 0.03)),
    // An hourglass drum hangs at the hip, laced from end to end.
    {
      d: (x, y, z) => {
        const t = (z + 0.015) / 0.09,
          r = hypot(x + 0.158, y - 0.5);
        return (
          max(r - 0.03 - 0.026 * t * t - 0.002 * sin(Math.atan2(x + 0.158, y - 0.5) * 9), abs(t) * 0.09 - 0.09) * 0.8
        );
      },
      look: 'skin',
      bone: HIPS,
      k: 0.002,
    },
    ...[1, -1].map((s) => ({
      d: (x, y, z) => hypot(hypot(x + 0.158, y - 0.5) - 0.056, z + 0.015 - s * 0.086) - 0.0075,
      look: 'metal',
      bone: HIPS,
      k: 0.001,
    })),
    { d: limb([-0.15, 0.55, 0], [0.09, 0.815, 0.045], 0.0085, 0.0085), look: 'dark', bone: CHEST, k: 0.004 },
  ];
}

const tall = (y) => ({ ...body, hi: [0.27, y, 0.26] });
export const models = {
  'wimbo-explorer': [listener(), body, 0.0076, 0.0125],
  'wimbo-griot': [griot(), tall(1.11), 0.0118, 0.02],
  'wimbo-drummer': [drummer(), tall(1.1), 0.0118, 0.02],
};
