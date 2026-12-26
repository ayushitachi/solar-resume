// The people of Srishti and what lives around them, dressed for wind, salt and cold spray. Bones are the same as in
// ../figures.mjs, so everyone here walks, works and sits like the rest.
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
  hand,
  HEAD,
  HIPS,
  SHIN,
  skirt,
  spine,
  THIGH,
} from '../figures.mjs';
import { body } from '../rooms.mjs';

const { sin, cos, abs, max, hypot } = Math;

/** Turns of rope hung over something, lying in a plane that faces sideways. */
const coil = (c, R, r, side) => (x, y, z) => {
  const u = (y - c[1]) / 1.3,
    v = z - c[2],
    d = hypot(hypot(u, v) - R, x - c[0]) - r;
  return d - 0.0022 * sin(Math.atan2(u, v) * 26 + side + (x - c[0]) * 160);
};

/** The visitor, dressed for the sea: the same suit, with a float vest, an oilskin skirt, high boots and a line at the hip. */
function voyager() {
  const tail = drape({
    top: 0.565,
    foot: 0.235,
    wide: (h) => mix(0.152, 0.112, h),
    deep: (h) => mix(0.142, 0.092, h),
    fold: (h) => mix(0.013, 0.002, h),
    count: 9,
  });
  const wear = [
    // Oilskin that hangs from the belt and parts at the front.
    {
      d: cut(tail, (x, y, z) => max(abs(x) - mix(0.075, 0.012, step(0.24, 0.55, y)), 0.02 - z), 0.01),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.52, 0.24, 0.8),
      k: 0.003,
    },
    // Tubes of air round the chest, laced at the front.
    ...[0.655, 0.69, 0.725].map((y, i) => ({
      d: cut(ring([0, y, 0.004], 0.107 + i * 0.004, 0.0195, 0, 0.84), slab([0, y, 0.11], [0.014, 0.05, 0.05]), 0.006),
      look: 'trim',
      bone: CHEST,
      k: 0.006,
    })),
    // A collar that would hold a head above water.
    { d: ring([0, 0.822, -0.012], 0.082, 0.024, -0.1, 0.98), look: 'trim', bone: CHEST, k: 0.006 },
    ...both((s, i, { knee, ankle }) => [
      {
        d: apart(s, limb([knee[0], 0.262, 0.002], [ankle[0], 0.08, ankle[2]], 0.054, 0.045, creases(0.003, 40, 0.7))),
        look: 'dark',
        bone: SHIN[i],
        k: 0.004,
      },
      { d: apart(s, ring([knee[0], 0.255, 0.002], 0.05, 0.0085)), look: 'trim', bone: SHIN[i], k: 0.003 },
    ]),
    ...[0, 1, 2].map((i) => ({
      d: coil([0.132 + i * 0.011, 0.47, 0.03 - i * 0.004], 0.044, 0.0062, i),
      look: 'skin',
      bone: HIPS,
      k: 0.002,
    })),
    { d: limb([0.126, 0.53, 0.03], [0.142, 0.52, 0.03], 0.009, 0.009), look: 'metal', bone: HIPS, k: 0.002 },
  ];
  return explorer({ wear });
}

const face = [
  { d: ball([0, 0.915, 0.01], [0.057, 0.074, 0.063]), look: 'skin', bone: HEAD, k: 0.002 },
  { d: ball([0, 0.912, 0.072], [0.0085, 0.017, 0.013]), look: 'skin', bone: HEAD, k: 0.008 },
  { d: limb([-0.013, 0.884, 0.0665], [0.013, 0.884, 0.0665], 0.0045, 0.0045), look: 'skin', bone: HEAD, k: 0.004 },
  ...both((s) => [
    { d: ball([s * 0.0225, 0.925, 0.0668], [0.0095, 0.0055, 0.0075]), look: 'dark', bone: HEAD, k: 0.002 },
    {
      d: limb([s * 0.012, 0.938, 0.069], [s * 0.034, 0.938, 0.062], 0.0045, 0.0035),
      look: 'dark',
      bone: HEAD,
      k: 0.003,
    },
  ]),
];

/** Someone who sails in all weathers: a long oilskin with a hood and a short cape, a rope for a belt, and sea boots. */
function mariner() {
  const body = drape({
      top: 0.83,
      foot: 0.17,
      wide: (h) => mix(0.158, 0.106, step(0, 0.55, h)) + 0.014 * step(0.55, 0.85, h),
      deep: (h) => mix(0.148, 0.084, step(0, 0.6, h)),
      fold: (h) => mix(0.015, 0.002, step(0, 0.6, h)),
      count: 8,
    }),
    hood = rough(
      join(
        0.05,
        ball([0, 0.93, -0.012], [0.086, 0.096, 0.098]),
        limb([0, 0.96, -0.05], [0, 0.9, -0.1], 0.045, 0.028),
        ball([0, 0.862, -0.006], [0.084, 0.05, 0.08]),
      ),
      (x, y, z) => 0.0026 * sin(z * 80 + y * 50) + 0.0015 * noise(x * 40, y * 40, z * 40),
    );
  return [
    ...both((s, i, { knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      ...boot(s, i, ankle, 'dark', 'dark'),
      { d: apart(s, limb(knee, [ankle[0], 0.09, ankle[2]], 0.05, 0.043)), look: 'dark', bone: SHIN[i], k: 0.008 },
      { d: limb(a, e, 0.047, 0.044, creases(0.005, 26, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      { d: limb(e, [w[0], w[1] + 0.01, w[2]], 0.042, 0.04, creases(0.005, 26, 0.1, 0.7)), bone: FORE[i], k: 0.02 },
      { d: ring([w[0], w[1] + 0.012, w[2]], 0.036, 0.0075, 0.1), look: 'trim', bone: FORE[i], k: 0.003 },
      ...hand(s, i, w, 'skin'),
    ]),
    {
      d: cut(body, (x, y, z) => max(abs(x) - mix(0.05, 0.004, step(0.18, 0.5, y)), 0.03 - z, y - 0.5), 0.008),
      bone: skirt,
      sway: (x, y) => coat(y, 0.55, 0.17, 0.75),
      k: 0.004,
    },
    // The flap down the front, with toggles.
    {
      d: rough(slab([0.012, 0.655, 0.088], [0.02, 0.14, 0.008], 0.005, 0, 0.03), () => 0),
      look: '',
      bone: spine,
      k: 0.004,
    },
    ...[0.74, 0.685, 0.63].map((y) => ({
      d: limb([-0.004, y, 0.1], [0.028, y, 0.1], 0.0062, 0.0062),
      look: 'skin',
      bone: CHEST,
      k: 0.002,
    })),
    {
      d: rough(
        ring([0, 0.555, 0.003], 0.102, 0.0095, 0.03, 0.84),
        (x, y, z) => 0.0022 * sin(Math.atan2(x, z) * 44 + y * 260),
      ),
      look: 'skin',
      bone: HIPS,
      k: 0.003,
    },
    {
      d: limb([0.04, 0.55, 0.092], [0.05, 0.43, 0.108], 0.0085, 0.0075),
      look: 'skin',
      bone: HIPS,
      sway: 0.2,
      k: 0.002,
    },
    // A short cape sheds the rain past the shoulders.
    {
      d: drape({
        top: 0.862,
        foot: 0.665,
        wide: (h) => mix(0.166, 0.066, step(0.1, 1, h)),
        deep: (h) => mix(0.122, 0.064, step(0.1, 1, h)),
        fold: (h) => mix(0.009, 0.002, h),
        count: 6,
        slack: 0.62,
      }),
      bone: CHEST,
      sway: (x, y) => coat(y, 0.78, 0.665, 0.35),
      k: 0.004,
    },
    {
      d: rough(
        ring([0, 0.846, 0.01], 0.058, 0.021, 0.16, 1.05),
        (x, y, z) => 0.0035 * sin((y + x * 0.4) * 200 + z * 30),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.006,
    },
    ...face,
    {
      d: cut(
        cut(hood, ball([0, 0.915, 0.03], [0.063, 0.078, 0.09]), 0.004),
        ball([0, 0.9, 0.12], [0.063, 0.082, 0.068]),
        0.008,
      ),
      bone: HEAD,
      k: 0.006,
    },
    // The peak of the hood, stiff enough to keep spray out of the eyes.
    {
      d: cut(ball([0, 0.975, 0.05], [0.066, 0.014, 0.05]), slab([0, 0.93, 0.05], [0.1, 0.035, 0.1]), 0.004),
      bone: HEAD,
      k: 0.008,
    },
  ];
}

/** Someone who fishes from the rafts: a wide hat of palm leaf, a knotted waistcloth over bare shins, and a wool shawl. */
function fisher() {
  const hat = (x, y, z) => {
    const r = hypot(x, z),
      a = Math.atan2(x, z),
      h = 1.036 - 0.52 * r - 0.012 * r * 8 + 0.004 * abs(sin(a * 8)) * step(0.02, 0.1, r);
    return max(abs(y - h) * 0.86 - 0.006, r - 0.182 - 0.004 * sin(a * 16)) * 0.9;
  };
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      { d: apart(s, limb([hip[0], 0.5, 0], knee, 0.062, 0.045)), look: 'skin', bone: THIGH[i], k: 0.012 },
      {
        d: apart(
          s,
          join(
            0.03,
            limb(knee, [ankle[0], 0.06, ankle[2]], 0.042, 0.028),
            ball([knee[0], 0.2, -0.008], [0.041, 0.07, 0.044]),
          ),
        ),
        look: 'skin',
        bone: SHIN[i],
        k: 0.01,
      },
      // bare feet
      {
        d: cut(
          join(
            0.03,
            ball([ankle[0], 0.03, -0.012], [0.028, 0.034, 0.036]),
            ball([ankle[0] + s * 0.004, 0.016, 0.052], [0.031, 0.021, 0.05]),
          ),
          slab([ankle[0], -0.1, 0], [0.2, 0.1, 0.3]),
        ),
        look: 'skin',
        bone: FOOT[i],
        k: 0.014,
      },
      // sleeves rolled to the elbow
      { d: limb(a, e, 0.046, 0.043, creases(0.006, 30, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      { d: ring([e[0] + s * 0.004, e[1] - 0.004, e[2]], 0.036, 0.012, 0), bone: FORE[i], k: 0.006 },
      { d: limb(e, [w[0], w[1] + 0.006, w[2]], 0.034, 0.024), look: 'skin', bone: FORE[i], k: 0.008 },
      ...hand(s, i, w, 'skin'),
    ]),
    {
      d: drape({
        top: 0.82,
        foot: 0.47,
        wide: (h) => 0.11 - 0.012 * sin(h * 3.1) + 0.016 * step(0.3, 0, h),
        deep: (h) => 0.079 + 0.016 * step(0.3, 0, h),
        fold: (h) => mix(0.007, 0.003, step(0, 0.5, h)),
        count: 10,
      }),
      bone: spine,
      k: 0.01,
    },
    // The waistcloth: wrapped, folded up once and tied in front.
    {
      d: drape({
        top: 0.575,
        foot: 0.255,
        wide: (h) => mix(0.128, 0.108, h),
        deep: (h) => mix(0.112, 0.088, h),
        fold: (h) => mix(0.009, 0.004, h),
        count: 9,
        twist: 0.7,
      }),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.25, 0.5),
      k: 0.004,
    },
    {
      d: drape({
        top: 0.58,
        foot: 0.4,
        wide: () => 0.122,
        deep: () => 0.1,
        fold: (h) => mix(0.013, 0.004, h),
        count: 7,
        twist: -1.2,
      }),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.52, 0.4, 0.3),
      k: 0.004,
    },
    { d: ball([-0.03, 0.555, 0.098], [0.026, 0.02, 0.018]), look: 'trim', bone: HIPS, k: 0.012 },
    // A shawl thrown over one shoulder.
    {
      d: cut(
        drape({
          top: 0.86,
          foot: 0.56,
          wide: (h) => mix(0.152, 0.064, step(0.3, 1, h)),
          deep: (h) => mix(0.118, 0.064, step(0.3, 1, h)),
          fold: (h) => mix(0.016, 0.003, h),
          count: 7,
        }),
        (x, y) => y - 0.735 - x * 0.95 + 0.05,
        0.012,
      ),
      look: '',
      bone: (x, y) => [
        [CHEST, step(0.54, 0.7, y)],
        [CAPE, 1 - step(0.54, 0.7, y)],
      ],
      sway: (x, y) => coat(y, 0.76, 0.56, 0.6),
      k: 0.004,
    },
    {
      d: rough(
        ring([0, 0.846, 0.004], 0.056, 0.024, 0.14, 1.08),
        (x, y, z) => 0.0035 * sin((y - x * 0.4) * 180 + z * 26),
      ),
      look: '',
      bone: CHEST,
      k: 0.01,
    },
    ...face,
    { d: ball([0, 0.945, -0.012], [0.064, 0.05, 0.066]), look: 'dark', bone: HEAD, k: 0.004 },
    // Palm leaf, pleated from the point to the brim, tied under the chin.
    { d: hat, look: 'metal', bone: HEAD, k: 0.002 },
    ...both((s) => [
      {
        d: limb([s * 0.062, 0.985, 0.012], [s * 0.03, 0.852, 0.05], 0.0036, 0.0036),
        look: 'dark',
        bone: HEAD,
        k: 0.001,
      },
    ]),
  ];
}

/** A humpback, one unit long and heading for +z. Its belly is pale and pleated, and its fins are a third of its length. */
function whale() {
  const pleats = (x, y, z) =>
    0.0032 * sin(Math.atan2(x, -y - 0.01) * 46) * step(-0.02, -0.05, y) * step(-0.06, 0.06, z) * step(0.47, 0.4, z);
  const body = rough(
    join(
      0.1,
      ball([0, 0, 0.14], [0.112, 0.108, 0.25]),
      ball([0, 0.004, 0.33], [0.082, 0.062, 0.17]),
      ball([0, -0.035, 0.3], [0.086, 0.062, 0.17]),
      limb([0, 0.006, -0.02], [0, 0.012, -0.4], 0.092, 0.021),
    ),
    pleats,
  );
  const blade = (c, long, wide, thick, turn, dip) => (x, y, z) => {
    // A flat fin that reaches out from c, swept back, with a scalloped front edge.
    const s = x - c[0],
      t = Math.min(1, max(0, s / long)),
      mid = c[2] - turn * t * t * long - 0.1 * t * long,
      w = wide * (1 - 0.72 * t ** 1.4) * (s < 0 ? 0.8 : 1) + 0.004 * sin(t * 40) * step(0, 0.3, z - mid),
      yy = y - c[1] + dip * t * long,
      q = hypot((z - mid) / w, yy / (thick * (1 - 0.6 * t)));
    return max((q - 1) * thick * (1 - 0.6 * t), s - long, -s - 0.03) * 0.7;
  };
  const flip = (f) => (x, y, z) => f(-x, y, z);
  const fin = blade([0.075, -0.045, 0.2], 0.3, 0.046, 0.013, 0.75, 0.28),
    fluke = blade([0.004, 0.012, -0.42], 0.17, 0.052, 0.012, 0.55, -0.06);
  return [
    { d: body, bone: 0 },
    {
      d: (x, y, z) => max(body(x, y, z) - 0.0012, y + 0.036 - 0.05 * step(0.1, 0.45, z) + 0.12 * step(0.05, -0.2, z)),
      look: 'trim',
      bone: 0,
      k: 0.004,
    },
    { d: fin, bone: 0, k: 0.02 },
    { d: flip(fin), bone: 0, k: 0.02 },
    { d: fluke, bone: 0, k: 0.015 },
    { d: flip(fluke), bone: 0, k: 0.015 },
    {
      d: join(0.03, ball([0, 0.095, -0.12], [0.012, 0.022, 0.045]), ball([0, 0.082, -0.18], [0.014, 0.014, 0.08])),
      bone: 0,
      k: 0.03,
    },
    ...[1, -1].map((s) => ({
      d: ball([s * 0.085, -0.012, 0.29], [0.006, 0.006, 0.008]),
      look: 'dark',
      bone: 0,
      k: 0.004,
    })),
    // knobs along the snout
    ...[0.34, 0.38, 0.42, 0.45].flatMap((z, i) =>
      [1, 0, -1].map((s) => ({ d: ball([s * 0.034, 0.058 - i * 0.008, z], 0.0062), bone: 0, k: 0.006 })),
    ),
  ];
}

/** A tooth of black rock, one unit tall, split by the sea. It leans over the edge and stands well below zero. */
function crag() {
  const beds = (x, y, z) => {
    const t = y * 9 + x * 1.6 + noise(x * 2, y * 2, z * 2) * 0.9,
      f = t - Math.floor(t);
    return (
      0.03 * (f ** 3 - 0.3) +
      0.05 * noise(x * 4 + 3, y * 2.4, z * 4) +
      0.024 * noise(x * 11, y * 6, z * 11) +
      0.009 * noise(x * 27, y * 18, z * 27)
    );
  };
  const near = (f) => (x, y, z) => {
    const d = f(x, y, z);
    return (abs(d) < 0.2 ? d - beds(x, y, z) : d) * 0.62;
  };
  return [
    {
      d: near(
        join(
          0.05,
          limb([0, -0.5, 0], [0.06, 0.72, 0.05], 0.3, 0.1),
          limb([0.06, 0.6, 0.05], [0.12, 0.94, 0.08], 0.13, 0.03),
        ),
      ),
      bone: 0,
    },
    { d: near(limb([-0.24, -0.5, 0.12], [-0.2, 0.36, 0.1], 0.22, 0.07)), bone: 0, k: 0.03 },
    { d: near(limb([0.26, -0.5, -0.14], [0.27, 0.2, -0.1], 0.2, 0.08)), look: 'dark', bone: 0, k: 0.03 },
    { d: near(ball([0.02, -0.05, 0.3], [0.22, 0.13, 0.17])), bone: 0, k: 0.04 },
  ];
}
/** An island small enough to fit in a drop: grass on top, roots of stone underneath. Its ground is at 0. */
function islet() {
  const rock = (x, y, z) => {
    const r = hypot(x, z),
      a = Math.atan2(x, z),
      edge = 0.92 + 0.07 * sin(a * 3 + 1) + 0.04 * sin(a * 7),
      under =
        -0.1 -
        0.95 * max(0, 1 - r / edge) ** 0.75 +
        0.1 * noise(x * 4, y * 2, z * 4) +
        0.1 * abs(noise(x * 7, y, z * 7)),
      top = -0.02 + 0.035 * noise(x * 3, 1, z * 3);
    return max(y - top, under - y, (r - edge) * 0.8 - 0.05 * noise(x * 6, y * 9, z * 6)) * 0.5;
  };
  return [
    { d: rock, bone: 0 },
    {
      d: (x, y, z) => {
        const r = hypot(x, z),
          a = Math.atan2(x, z),
          edge = 0.93 + 0.07 * sin(a * 3 + 1) + 0.05 * sin(a * 11),
          h =
            0.012 + 0.035 * noise(x * 3, 1, z * 3) + 0.014 * noise(x * 19, 4, z * 19) - 0.13 * step(0.78, 1, r / edge);
        return max(abs(y - h) - 0.035, r - edge) * 0.55;
      },
      look: 'trim',
      bone: 0,
      k: 0.02,
    },
    ...[1, 2.4, 4.1, 5.3].map((a, i) => ({
      d: rough(
        ball([sin(a) * 0.72, 0.03, cos(a) * 0.72], [0.09 + i * 0.01, 0.08, 0.075]),
        (x, y, z) => 0.014 * noise(x * 16, y * 16, z * 16),
      ),
      bone: 0,
      k: 0.02,
    })),
  ];
}

/** name: the shapes, the space they fill, the size of the smallest detail in the full and the light version, and what to add last. */
export const models = {
  'srishti-voyager': [voyager(), body, 0.0076, 0.0125, aerial],
  'srishti-mariner': [mariner(), body, 0.0115, 0.019],
  'srishti-fisher': [fisher(), body, 0.0115, 0.019],
  'srishti-whale': [whale(), { lo: [-0.46, -0.3, -0.66], hi: [0.46, 0.2, 0.56] }, 0.0095, 0.017],
  'srishti-crag': [crag(), { lo: [-0.75, -0.72, -0.75], hi: [0.75, 1.05, 0.75] }, 0.026, 0.045],
  'srishti-islet': [islet(), { lo: [-1.15, -1.25, -1.15], hi: [1.15, 0.25, 1.15] }, 0.034, 0.055],
};
