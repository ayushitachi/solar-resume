// The people and animals, one unit tall and facing +z. Bones are numbered as in src/engine/figure.ts.
import { ball, cord, clamp, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from './clay.mjs';

const { sin, exp, abs } = Math;
export const HIPS = 0,
  CHEST = 1,
  HEAD = 2,
  THIGH = [3, 4],
  SHIN = [5, 6],
  FOOT = [7, 8],
  ARM = [9, 10],
  FORE = [11, 12],
  COAT = [13, 14],
  CAPE = 15;

/** Creases that gather where a sleeve or a trouser leg bends. */
export const creases =
  (deep, many, ...where) =>
  (t, a) => {
    let near = 0;
    for (const w of where) near += exp(-(((t - w) / 0.16) ** 2));
    return deep * near * (sin(t * many + sin(a * 2 + 1) * 1.1) * 0.7 + sin(t * many * 1.7 + a * 3) * 0.4);
  };
export const J = (s) => ({
  hip: [s * 0.05, 0.5, 0],
  knee: [s * 0.055, 0.27, 0.006],
  ankle: [s * 0.057, 0.05, -0.008],
  shoulder: [s * 0.108, 0.79, -0.004],
  elbow: [s * 0.16, 0.632, -0.012],
  wrist: [s * 0.19, 0.487, 0.022],
});
export const both = (f) => [1, -1].flatMap((s, i) => f(s, i, J(s)));
/** Keep one leg's cloth clear of the other's, so that they can part. */
export const apart = (s, d) => (x, y, z) => Math.max(d(x, y, z), (0.0115 - s * x) * step(0.475, 0.455, y));
/** Waist up follows the chest, and below it the hips. */
export const spine = (x, y) => {
  const t = step(0.52, 0.68, y);
  return [
    [CHEST, t],
    [HIPS, 1 - t],
  ];
};
/** Long cloth below the belt follows whichever leg is nearer. */
export const skirt = (x, y) => {
  const t = step(0.52, 0.4, y),
    l = step(-0.05, 0.05, x);
  if (t < 0.02) return spine(x, y);
  return t < 0.5
    ? [
        [HIPS, 1 - t],
        [l > 0.5 ? COAT[0] : COAT[1], t],
      ]
    : [
        [COAT[0], l],
        [COAT[1], 1 - l],
      ];
};

export const hand = (s, i, w, look) => [
  { d: ball([w[0] + s * 0.002, w[1] - 0.03, w[2] + 0.008], [0.017, 0.03, 0.023]), look, bone: FORE[i], k: 0.012 },
  {
    d: limb(
      [w[0] - s * 0.006, w[1] - 0.045, w[2] + 0.016],
      [w[0] - s * 0.012, w[1] - 0.075, w[2] + 0.027],
      0.012,
      0.009,
    ),
    look,
    bone: FORE[i],
    k: 0.01,
  },
  {
    d: limb(
      [w[0] - s * 0.012, w[1] - 0.018, w[2] + 0.024],
      [w[0] - s * 0.02, w[1] - 0.045, w[2] + 0.04],
      0.0085,
      0.007,
    ),
    look,
    bone: FORE[i],
    k: 0.006,
  },
];
export const boot = (s, i, a, look, sole) => [
  { d: limb([a[0], 0.115, a[2]], [a[0], 0.05, a[2]], 0.041, 0.036), look, bone: SHIN[i], k: 0.008 },
  {
    d: cut(
      join(
        0.03,
        ball([a[0], 0.035, a[2] - 0.004], [0.034, 0.04, 0.042]),
        ball([a[0] + s * 0.004, 0.028, a[2] + 0.06], [0.036, 0.03, 0.05]),
      ),
      slab([a[0], -0.09, 0], [0.2, 0.1, 0.3]),
    ),
    look,
    bone: FOOT[i],
    k: 0.014,
  },
  {
    d: cut(
      join(
        0.03,
        ball([a[0], 0.004, a[2] - 0.004], [0.037, 0.019, 0.046]),
        ball([a[0] + s * 0.004, 0.004, a[2] + 0.06], [0.04, 0.019, 0.055]),
      ),
      slab([a[0], -0.1, 0], [0.2, 0.1, 0.3]),
    ),
    look: sole,
    bone: FOOT[i],
    k: 0.003,
  },
];

/**
 * The visitor: a worn pressure suit, a deep helmet, a harness and a pack that keeps them alive.
 * outfit: other shapes for any of legs, arms, torso, pack and head ([] leaves a part out), and more under any other name.
 */
export function explorer(outfit = {}) {
  const legs = both((s, i, { hip, knee, ankle }) => [
    {
      d: apart(s, limb([hip[0], 0.49, 0], knee, 0.066, 0.05, creases(0.0055, 46, 0.12, 0.92))),
      bone: THIGH[i],
      k: 0.012,
    },
    {
      d: apart(s, limb(knee, [ankle[0], 0.1, ankle[2]], 0.049, 0.043, creases(0.005, 44, 0.08, 0.86))),
      bone: SHIN[i],
      k: 0.008,
    },
    {
      d: cut(
        ball([knee[0], knee[1] + 0.004, knee[2] + 0.026], [0.036, 0.046, 0.032]),
        slab([knee[0], 0.27, -0.03], [0.1, 0.1, 0.05]),
      ),
      look: 'dark',
      bone: SHIN[i],
      k: 0.006,
    },
    {
      d: apart(s, ring([hip[0] + s * 0.004, 0.415, 0.0], 0.061, 0.0068, 0.05)),
      look: 'dark',
      bone: THIGH[i],
      k: 0.003,
    },
    { d: slab([hip[0] + s * 0.062, 0.39, 0.004], [0.014, 0.036, 0.03], 0.008), look: 'trim', bone: THIGH[i], k: 0.004 },
    ...boot(s, i, ankle, 'dark', 'dark'),
    { d: ring([ankle[0], 0.118, ankle[2]], 0.041, 0.008), look: 'metal', bone: SHIN[i], k: 0.003 },
  ]);
  const arms = both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
    { d: ball([a[0] + s * 0.004, a[1], a[2]], [0.056, 0.058, 0.056]), bone: ARM[i], k: 0.026 },
    { d: limb(a, e, 0.05, 0.041, creases(0.005, 42, 0.3, 0.95)), bone: ARM[i], k: 0.02 },
    { d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.041, 0.034, creases(0.0045, 40, 0.06, 0.7)), bone: FORE[i], k: 0.018 },
    {
      d: ring([mix(a[0], e[0], 0.42), mix(a[1], e[1], 0.42), a[2] - 0.004], 0.049, 0.007, 0),
      look: 'trim',
      bone: ARM[i],
      k: 0.003,
    },
    { d: ring([w[0], w[1] + 0.012, w[2] - 0.002], 0.033, 0.008, 0.1), look: 'metal', bone: FORE[i], k: 0.003 },
    ...hand(s, i, w, 'dark'),
  ]);
  const torso = [
    { d: ball([0, 0.515, 0], [0.108, 0.085, 0.083]), bone: HIPS, k: 0.03 },
    {
      d: rough(
        join(0.07, ball([0, 0.62, 0.004], [0.1, 0.1, 0.078]), ball([0, 0.735, 0], [0.122, 0.095, 0.088])),
        (x, y, z) => 0.0045 * sin(y * 120 + sin(x * 20) + z * 14) * exp(-(((y - 0.605) / 0.035) ** 2)),
      ),
      bone: spine,
      k: 0.03,
    },
    // A hard upper shell, and the straps that hold the pack on.
    {
      d: cut(join(0.03, slab([0, 0.742, 0.012], [0.098, 0.062, 0.084], 0.04)), ball([0, 0.88, 0], 0.075)),
      look: '',
      bone: CHEST,
      k: 0.004,
    },
    { d: slab([0, 0.702, 0.09], [0.056, 0.036, 0.02], 0.009, 0, -0.06), look: 'dark', bone: CHEST, k: 0.004 },
    { d: slab([0.024, 0.712, 0.111], [0.016, 0.012, 0.004], 0.003, 0, -0.06), look: 'light', bone: CHEST, k: 0.002 },
    { d: limb([-0.03, 0.69, 0.112], [-0.03, 0.714, 0.112], 0.0085, 0.0085), look: 'metal', bone: CHEST, k: 0.002 },
    ...both((s) => [
      { d: slab([s * 0.069, 0.745, 0.02], [0.0125, 0.082, 0.083], 0.012), look: 'dark', bone: CHEST, k: 0.002 },
      // Hoses from the chest round to the pack.
      {
        d: limb([s * 0.05, 0.69, 0.1], [s * 0.112, 0.65, 0.045], 0.0088, 0.0088, (t) => 0.0014 * sin(t * 70)),
        look: 'dark',
        bone: CHEST,
        k: 0.002,
      },
      {
        d: limb([s * 0.112, 0.65, 0.045], [s * 0.1, 0.655, -0.085], 0.0088, 0.0088, (t) => 0.0014 * sin(t * 90)),
        look: 'dark',
        bone: CHEST,
        k: 0.002,
      },
    ]),
    { d: ring([0, 0.558, 0.001], 0.106, 0.012, 0, 0.8), look: 'dark', bone: HIPS, k: 0.004 },
    { d: slab([0, 0.558, 0.087], [0.02, 0.014, 0.008], 0.004), look: 'metal', bone: HIPS, k: 0.002 },
    { d: slab([-0.082, 0.54, 0.058], [0.026, 0.03, 0.022], 0.009, -0.7), look: 'trim', bone: HIPS, k: 0.004 },
    { d: slab([0.1, 0.535, 0.03], [0.018, 0.034, 0.028], 0.008, 0.2), look: 'dark', bone: HIPS, k: 0.004 },
  ];
  const pack = [
    { d: slab([0, 0.71, -0.122], [0.088, 0.118, 0.045], 0.022), look: '', bone: CHEST, k: 0.004 },
    { d: slab([0, 0.72, -0.168], [0.05, 0.078, 0.01], 0.008), look: 'trim', bone: CHEST, k: 0.002 },
    { d: slab([0, 0.765, -0.18], [0.03, 0.006, 0.004], 0.003), look: 'light', bone: CHEST, k: 0.002 },
    { d: slab([0, 0.592, -0.125], [0.076, 0.02, 0.04], 0.014), look: 'dark', bone: CHEST, k: 0.002 },
    ...both((s) => [
      {
        d: limb([s * 0.084, 0.63, -0.15], [s * 0.084, 0.8, -0.15], 0.0235, 0.0235),
        look: 'metal',
        bone: CHEST,
        k: 0.002,
      },
      { d: ring([s * 0.084, 0.67, -0.15], 0.0235, 0.0045), look: 'dark', bone: CHEST, k: 0.002 },
      { d: ring([s * 0.084, 0.765, -0.15], 0.0235, 0.0045), look: 'dark', bone: CHEST, k: 0.002 },
    ]),
    { d: ball([0.058, 1.003, -0.14], 0.0072), look: 'light', bone: CHEST, k: 0.001 },
  ];
  const c = [0, 0.905, 0.004],
    face = ball([0, 0.905, 0.064], [0.07, 0.056, 0.062]);
  const head = [
    { d: ring([0, 0.832, 0.0], 0.066, 0.0135), look: 'metal', bone: CHEST, k: 0.004 },
    { d: cut(ball(c, [0.09, 0.094, 0.098]), face, 0.008), bone: HEAD, k: 0.003 },
    // A rim that hides where glass and shell meet.
    {
      d: (x, y, z) => {
        const q = Math.hypot(x / 0.0655, (y - 0.905) / 0.054),
          g = Math.hypot(x / 0.0655 ** 2, (y - 0.905) / 0.054 ** 2) || 1;
        return Math.hypot((q * (q - 1)) / g, z - 0.071 + 0.55 * x * x * 9) - 0.0078;
      },
      look: 'dark',
      bone: HEAD,
      k: 0.002,
    },
    { d: ball([0, 0.905, 0.022], [0.076, 0.066, 0.079]), look: 'glass', bone: HEAD, k: 0.001 },
    ...both((s) => [
      { d: ball([s * 0.089, 0.905, 0.006], [0.0125, 0.028, 0.028]), look: 'dark', bone: HEAD, k: 0.003 },
      { d: slab([s * 0.083, 0.946, 0.034], [0.009, 0.0095, 0.021], 0.004), look: 'light', bone: HEAD, k: 0.002 },
    ]),
    { d: slab([0, 0.996, -0.006], [0.011, 0.006, 0.062], 0.004), look: 'trim', bone: HEAD, k: 0.003 },
  ];
  return Object.values({ legs, arms, torso, pack, head, ...outfit }).flat();
}
/** The thin aerial on the pack, added once the rest is sculpted. */
export const aerial = (m) => cord(m, [0.052, 0.82, -0.13], [0.058, 1.0, -0.14], 0.0032, 'dark', { bone: CHEST });

export const coat = (y, a, b, sway = 1) => sway * step(a, b, y);
/** Someone of the desert in a hooded cloak that nearly touches the sand. */
export function nomad() {
  const outer = drape({
    top: 0.835,
    foot: 0.035,
    wide: (h) => mix(0.168, 0.112, step(0, 0.6, h)) - 0.045 * step(0.84, 1, h),
    deep: (h) => mix(0.172, 0.088, step(0, 0.66, h)) - 0.025 * step(0.86, 1, h),
    fold: (h) => mix(0.024, 0.004, step(0.02, 0.8, h)),
    count: 8,
    mid: (h) => [0, mix(-0.022, 0, h)],
  });
  const open = (x, y, z) => {
    // The front hangs open, wider toward the ground.
    const w = mix(0.074, 0.008, step(0.04, 0.72, y));
    return Math.max(abs(x + 0.012) - w, 0.035 - z);
  };
  const hood = rough(
    join(
      0.05,
      ball([0, 0.922, -0.01], [0.083, 0.1, 0.1]),
      limb([0, 0.955, -0.05], [0, 0.905, -0.118], 0.045, 0.02),
      ball([0, 0.86, -0.012], [0.082, 0.05, 0.078]),
    ),
    (x, y, z) => 0.0035 * sin(z * 95 + y * 40) + 0.002 * noise(x * 40, y * 40, z * 40),
  );
  return [
    ...both((s, i, { ankle, knee }) => [
      ...boot(s, i, ankle, 'dark', 'dark'),
      { d: limb(knee, [ankle[0], 0.1, ankle[2]], 0.042, 0.034), look: 'dark', bone: SHIN[i], k: 0.01 },
    ]),
    {
      d: drape({
        top: 0.8,
        foot: 0.11,
        wide: (h) => mix(0.128, 0.1, step(0, 0.55, h)),
        deep: (h) => mix(0.118, 0.078, step(0, 0.6, h)),
        fold: (h) => mix(0.01, 0.003, step(0, 0.7, h)),
        count: 11,
      }),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.1, 0.4),
      k: 0.004,
    },
    { d: cut(outer, open, 0.012), bone: skirt, sway: (x, y) => coat(y, 0.6, 0.05), k: 0.004 },
    { d: ring([0, 0.545, 0.006], 0.099, 0.011, 0.04, 0.82), look: 'dark', bone: HIPS, k: 0.003 },
    { d: slab([0.05, 0.525, 0.085], [0.02, 0.026, 0.014], 0.007, 0.4), look: 'dark', bone: HIPS, k: 0.004 },
    // A shawl over the shoulders, wrapped once round the neck.
    {
      d: drape({
        top: 0.865,
        foot: 0.655,
        wide: (h) => mix(0.146, 0.062, step(0, 1, h)),
        deep: (h) => mix(0.114, 0.066, step(0, 1, h)),
        fold: (h) => mix(0.014, 0.004, h),
        count: 7,
        twist: 1.1,
        slack: 0.62,
      }),
      bone: CHEST,
      sway: (x, y) => coat(y, 0.76, 0.66, 0.25),
      k: 0.008,
    },
    {
      d: rough(
        ring([0, 0.842, 0.004], 0.06, 0.025, 0.14, 1.08),
        (x, y, z) => 0.0038 * sin((y + x * 0.35) * 190 + z * 30),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.008,
    },
    { d: ball([0, 0.912, 0.012], [0.053, 0.068, 0.052]), look: 'skin', bone: HEAD, k: 0.002 },
    // Cloth over the nose and mouth.
    {
      d: rough(ball([0, 0.884, 0.016], [0.053, 0.042, 0.057]), (x, y, z) => 0.002 * sin(y * 210 + x * 40 + z * 20)),
      look: 'trim',
      bone: HEAD,
      k: 0.002,
    },
    ...both((s) => [
      { d: ball([s * 0.021, 0.923, 0.0585], [0.0095, 0.0055, 0.0075]), look: 'dark', bone: HEAD, k: 0.002 },
    ]),
    { d: ball([0, 0.913, 0.062], [0.008, 0.016, 0.011]), look: 'skin', bone: HEAD, k: 0.008 },
    {
      d: cut(
        cut(hood, ball([0, 0.91, 0.03], [0.06, 0.077, 0.092]), 0.004),
        ball([0, 0.902, 0.118], [0.06, 0.084, 0.066]),
        0.008,
      ),
      bone: HEAD,
      sway: (x, y, z) => 0.12 * step(0, -0.08, z),
      k: 0.006,
    },
    ...both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
      { d: limb(a, e, 0.045, 0.042, creases(0.006, 30, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      {
        d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.041, 0.042, creases(0.007, 28, 0.1, 0.6)),
        bone: FORE[i],
        sway: (x, y) => coat(y, 0.6, 0.48, 0.2),
        k: 0.022,
      },
      ...hand(s, i, w, 'skin'),
    ]),
  ];
}
/** Someone who walks far: a wound headscarf, a short cape, wide trousers bound at the shin, and a bedroll. */
export function drover() {
  return [
    ...both((s, i, { hip, knee, ankle, shoulder: a, elbow: e, wrist: w }) => [
      {
        d: apart(s, limb([hip[0], 0.5, 0], knee, 0.064, 0.054, creases(0.007, 26, 0.15, 0.9))),
        look: 'trim',
        bone: THIGH[i],
        k: 0.012,
      },
      {
        d: apart(s, limb(knee, [ankle[0], 0.17, ankle[2]], 0.053, 0.04, creases(0.006, 28, 0.1, 0.8))),
        look: 'trim',
        bone: SHIN[i],
        k: 0.008,
      },
      {
        d: limb(
          [ankle[0], 0.185, ankle[2]],
          [ankle[0], 0.08, ankle[2]],
          0.038,
          0.035,
          (t, q) => 0.003 * sin(t * 34 + q),
        ),
        look: 'skin',
        bone: SHIN[i],
        k: 0.006,
      },
      ...boot(s, i, ankle, 'dark', 'dark'),
      { d: limb(a, e, 0.045, 0.039, creases(0.0055, 32, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
      {
        d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.037, 0.03, (t, q) => 0.0026 * sin(t * 40 + q)),
        look: 'dark',
        bone: FORE[i],
        k: 0.012,
      },
      ...hand(s, i, w, 'skin'),
    ]),
    {
      d: drape({
        top: 0.82,
        foot: 0.39,
        wide: (h) => 0.112 - 0.012 * sin(h * 3.1) + 0.028 * step(0.35, 0, h),
        deep: (h) => 0.08 + 0.028 * step(0.35, 0, h),
        fold: (h) => mix(0.009, 0.003, step(0, 0.5, h)),
        count: 10,
      }),
      bone: skirt,
      sway: (x, y) => coat(y, 0.55, 0.39, 0.5),
      k: 0.012,
    },
    {
      d: rough(ring([0, 0.55, 0.004], 0.096, 0.02, 0.03, 0.82), (x, y, z) => 0.003 * sin((y + x * 0.2) * 230 + z * 15)),
      look: 'trim',
      bone: HIPS,
      k: 0.004,
    },
    {
      d: drape({
        top: 0.862,
        foot: 0.47,
        wide: (h) => mix(0.152, 0.066, step(0.25, 1, h)),
        deep: (h) => mix(0.12, 0.062, step(0.3, 1, h)),
        fold: (h) => mix(0.019, 0.003, step(0, 0.9, h)),
        count: 7,
        mid: (h) => [0.012, mix(-0.045, -0.004, h)],
      }),
      bone: (x, y) => [
        [CHEST, step(0.5, 0.74, y)],
        [CAPE, 1 - step(0.5, 0.74, y)],
      ],
      sway: (x, y) => coat(y, 0.78, 0.47),
      k: 0.004,
      front: true,
    },
    {
      d: rough(
        ring([0, 0.845, 0.006], 0.058, 0.028, 0.16, 1.1),
        (x, y, z) => 0.004 * sin((y - x * 0.4) * 170 + z * 26),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.01,
    },
    { d: ball([0, 0.915, 0.01], [0.058, 0.074, 0.064]), look: 'skin', bone: HEAD, k: 0.002 },
    { d: ball([0, 0.912, 0.073], [0.0085, 0.017, 0.013]), look: 'skin', bone: HEAD, k: 0.008 },
    ...both((s) => [
      { d: ball([s * 0.0225, 0.925, 0.068], [0.0095, 0.0055, 0.0075]), look: 'dark', bone: HEAD, k: 0.002 },
    ]),
    { d: ball([0, 0.878, 0.026], [0.043, 0.033, 0.046]), look: 'dark', bone: HEAD, k: 0.006 },
    // The headscarf goes round and round, with its end down the back.
    {
      d: rough(
        ball([0, 0.958, -0.006], [0.077, 0.05, 0.081]),
        (x, y, z) => 0.0052 * sin((y + x * 0.45) * 165 + z * 12),
      ),
      look: 'trim',
      bone: HEAD,
      k: 0.004,
    },
    {
      d: limb([0.03, 0.93, -0.07], [0.045, 0.77, -0.112], 0.022, 0.03, (t, q) => 0.004 * sin(q * 3 + t * 6)),
      look: 'trim',
      bone: CHEST,
      sway: 0.5,
      k: 0.012,
    },
    {
      d: limb(
        [-0.115, 0.7, -0.115],
        [0.125, 0.745, -0.118],
        0.038,
        0.038,
        (t) => -0.006 * (exp(-(((t - 0.25) / 0.05) ** 2)) + exp(-(((t - 0.75) / 0.05) ** 2))),
      ),
      look: 'skin',
      bone: CHEST,
      k: 0.004,
    },
  ].map(({ front, ...p }) =>
    front ? { ...p, d: cut(p.d, slab([0.01, 0.6, 0.12], [0.085, 0.2, 0.1], 0.03), 0.01) } : p,
  );
}

// ---------------------------------------------------------------- animals
/** One unit at the shoulder. Bones: 0 body, 1 neck, 2 head, 3 to 6 upper legs, 7 to 10 lower legs, 11 tail. Left before right, front before back. */
export function camel(load) {
  const leg = (s, f, i) => {
    const x = s * 0.085,
      z = f > 0 ? 0.3 : -0.33,
      hipY = 0.78,
      k = f > 0 ? 0.012 : -0.012;
    return [
      { d: limb([x, hipY, z], [x, 0.42, z + k], f > 0 ? 0.088 : 0.112, 0.043), bone: 3 + i, k: 0.07 },
      { d: ball([x, 0.415, z + k + 0.008], [0.046, 0.052, 0.047]), bone: 7 + i, k: 0.025 },
      { d: limb([x, 0.4, z + k], [x, 0.07, z], 0.034, 0.027), bone: 7 + i, k: 0.02 },
      { d: ball([x, 0.052, z + 0.004], [0.034, 0.036, 0.036]), bone: 7 + i, k: 0.02 },
      {
        d: cut(ball([x, 0.02, z + 0.026], [0.05, 0.033, 0.066]), slab([x, -0.1, z], [0.2, 0.1, 0.2])),
        look: 'dark',
        bone: 7 + i,
        k: 0.012,
      },
    ];
  };
  const wool = (deep, f) => (x, y, z) =>
    deep * (noise(x * f, y * f * 0.55, z * f) * 0.7 + noise(x * f * 2.1, y * f, z * f * 2.1) * 0.35);
  const saddle = [
    {
      d: rough(
        cut(ball([0, 0.99, -0.02], [0.205, 0.225, 0.25]), ball([0, 0.72, 0], [0.18, 0.2, 0.4]), 0.02),
        (x, y, z) => 0.006 * noise(x * 14, y * 14, z * 14),
      ),
      look: 'trim',
      bone: 0,
      k: 0.012,
    },
  ];
  const goods = [1, -1].flatMap((s) => [
    {
      d: rough(ball([s * 0.215, 0.86, 0.02], [0.085, 0.145, 0.17]), (x, y, z) => 0.01 * noise(x * 16, y * 16, z * 16)),
      look: 'skin',
      bone: 0,
      k: 0.02,
    },
    { d: ring([s * 0.215, 0.86, 0.09], 0.12, 0.009, Math.PI / 2), look: 'dark', bone: 0, k: 0.003 },
    {
      d: limb(
        [s * 0.135, 1.09, 0.17],
        [s * 0.125, 1.09, -0.21],
        0.05,
        0.05,
        (t) => -0.01 * exp(-(((t - 0.5) / 0.08) ** 2)),
      ),
      look: s > 0 ? 'skin' : '',
      bone: 0,
      k: 0.006,
    },
  ]);
  return [
    {
      d: rough(
        join(
          0.12,
          ball([0, 0.83, 0.19], [0.172, 0.205, 0.225]),
          ball([0, 0.86, -0.06], [0.178, 0.185, 0.27]),
          ball([0, 0.82, -0.29], [0.152, 0.175, 0.165]),
        ),
        wool(0.009, 18),
      ),
      bone: 0,
      k: 0.05,
    },
    { d: rough(ball([0, 1.03, -0.06], [0.1, 0.17, 0.17]), wool(0.01, 20)), bone: 0, k: 0.11 },
    // The neck dips before it rises.
    {
      d: rough(limb([0, 0.83, 0.36], [0, 0.83, 0.55], 0.118, 0.083), wool(0.012, 20)),
      bone: (x, y, z) => {
        const t = step(0.38, 0.58, z);
        return [
          [1, t],
          [0, 1 - t],
        ];
      },
      k: 0.08,
    },
    { d: rough(limb([0, 0.83, 0.55], [0, 1.02, 0.7], 0.082, 0.062), wool(0.014, 20)), bone: 1, k: 0.05 },
    { d: limb([0, 1.02, 0.7], [0, 1.26, 0.735], 0.06, 0.05), bone: 1, k: 0.04 },
    { d: ball([0, 1.315, 0.77], [0.054, 0.062, 0.082]), bone: 2, k: 0.04 },
    { d: limb([0, 1.3, 0.8], [0, 1.262, 0.905], 0.043, 0.034), bone: 2, k: 0.035 },
    { d: ball([0, 1.238, 0.905], [0.027, 0.02, 0.036]), bone: 2, k: 0.02 },
    ...[1, -1].flatMap((s) => [
      { d: ball([s * 0.047, 1.335, 0.8], [0.012, 0.012, 0.015]), look: 'dark', bone: 2, k: 0.004 },
      { d: ball([s * 0.018, 1.283, 0.936], [0.007, 0.005, 0.007]), look: 'dark', bone: 2, k: 0.003 },
      { d: limb([s * 0.043, 1.36, 0.735], [s * 0.066, 1.402, 0.715], 0.016, 0.007), bone: 2, k: 0.012 },
    ]),
    { d: ring([0, 1.282, 0.852], 0.049, 0.0055, 1.2), look: 'trim', bone: 2, k: 0.002 },
    { d: limb([0, 0.92, -0.44], [0, 0.6, -0.5], 0.024, 0.014), bone: 11, k: 0.03 },
    { d: ball([0, 0.56, -0.503], [0.022, 0.06, 0.022]), look: 'dark', bone: 11, k: 0.02 },
    ...leg(1, 1, 0),
    ...leg(-1, 1, 1),
    ...leg(1, -1, 2),
    ...leg(-1, -1, 3),
    ...saddle,
    ...(load ? goods : []),
  ];
}

// ---------------------------------------------------------------- stones
const chip = (c, h, turn, tip, seed) =>
  rough(
    slab(c, h, Math.min(...h) * 0.42, turn, tip),
    (x, y, z) => 0.016 * noise(x * 9 + seed, y * 15, z * 9) + 0.007 * noise(x * 26 + seed, y * 34, z * 26),
  );
/** A varða: rough stones laid in rings that narrow toward one tall stone at the top. */
export function cairn() {
  const out = [];
  let y = 0,
    seed = 0;
  for (let r = 0; r < 7; r++) {
    const wide = mix(0.33, 0.07, r / 6),
      n = Math.max(1, Math.round(6.4 - r * 1.05)),
      h = 0.072 * (1 - r * 0.035);
    for (let i = 0; i < n; i++) {
      seed += 7.31;
      const a = (i / n) * 6.283 + r * 0.9 + 0.3 * noise(seed, 1, 1),
        far = n > 1 ? wide * 0.72 : 0,
        q = 1 + 0.28 * noise(seed, 5, 2);
      out.push({
        d: chip(
          [sin(a) * far, y + h * (1 + 0.2 * noise(seed, 2, 2)), Math.cos(a) * far],
          [(n > 1 ? 0.155 : 0.12) * q, h * 1.02, 0.125 * q],
          a,
          0.14 * noise(seed, 3, 3),
          seed,
        ),
        look: i % 4 === 2 ? 'trim' : i % 5 === 3 ? 'dark' : '',
        bone: 0,
        k: 0.006,
      });
    }
    y += h * 1.72;
  }
  out.push({ d: chip([0.01, y + 0.13, 0], [0.066, 0.165, 0.05], 0.5, 0.05, 91), look: 'trim', bone: 0, k: 0.006 });
  return out;
}

// ---------------------------------------------------------------- things
/** What the visitor stands on when riding: blankets, a deck of planks, a rail to hold, bedrolls and a lamp. Its top is at 0. */
export function saddle() {
  const back = ball([0, -1.72, 0], [1.76, 1.72, 6]);
  const cloth = (w, l, t, k) =>
    rough(
      (x, y, z) => {
        const d = Math.max(
          abs(back(x, y - t, z)) - 0.022,
          abs(x) - w - 0.03 * sin(z * 17 + k),
          abs(z) - l - 0.02 * sin(x * 13 + k),
        );
        return d * 0.8;
      },
      (x, y, z) => 0.008 * noise(x * 9 + k, y * 6, z * 9) + 0.004 * sin(z * 60),
    );
  return [
    { d: cloth(1.02, 0.6, -0.085, 1), look: 'trim', bone: 0, sway: 0 },
    { d: cloth(0.8, 0.7, -0.045, 4), look: '', bone: 0 },
    ...[-2, -1, 0, 1, 2].map((i) => ({
      d: rough(
        slab([i * 0.142, -0.012, 0], [0.066, 0.022, 0.5 - abs(i) * 0.03], 0.01),
        (x, y, z) => 0.003 * noise(x * 60, y * 40, z * 5),
      ),
      look: 'skin',
      bone: 0,
      k: 0.003,
    })),
    ...both((s) => [
      { d: limb([s * 0.33, 0, 0.43], [s * 0.29, 0.44, 0.47], 0.024, 0.02), look: 'dark', bone: 0 },
      { d: limb([s * 0.33, 0.02, -0.43], [s * 0.36, 0.22, -0.46], 0.024, 0.02), look: 'dark', bone: 0 },
      { d: limb([s * 0.31, 0.2, 0.45], [s * 0.36, 0.2, -0.46], 0.011, 0.011), look: 'skin', bone: 0 },
    ]),
    {
      d: limb([-0.34, 0.435, 0.47], [0.34, 0.435, 0.47], 0.024, 0.024, (t) => 0.004 * sin(t * 90)),
      look: 'skin',
      bone: 0,
    },
    {
      d: rough(
        limb(
          [-0.28, 0.075, -0.4],
          [0.24, 0.08, -0.41],
          0.082,
          0.078,
          (t) => -0.012 * (exp(-(((t - 0.22) / 0.04) ** 2)) + exp(-(((t - 0.78) / 0.04) ** 2))),
        ),
        (x, y, z) => 0.004 * noise(x * 20, y * 30, z * 30),
      ),
      look: 'trim',
      bone: 0,
      k: 0.01,
    },
    { d: limb([0.4, 0, -0.36], [0.44, 0.98, -0.4], 0.02, 0.014), look: 'dark', bone: 0 },
    { d: limb([0.44, 0.98, -0.4], [0.45, 1.04, -0.22], 0.013, 0.01), look: 'dark', bone: 0 },
    { d: slab([0.45, 0.9, -0.22], [0.038, 0.055, 0.038], 0.012), look: 'light', bone: 0, k: 0.002 },
    { d: slab([0.45, 0.965, -0.22], [0.05, 0.013, 0.05], 0.008), look: 'metal', bone: 0, k: 0.002 },
    { d: slab([0.45, 0.838, -0.22], [0.046, 0.01, 0.046], 0.006), look: 'metal', bone: 0, k: 0.002 },
  ];
}
/** A wide, low tent of woven cloth over three poles, open to the front, as desert people pitch them. */
export function tent() {
  const roof = (x, z) => {
    const ridge = 0.8 + 0.12 * Math.cos(x * 2.1) - 0.085 * abs(sin((x / 0.62) * Math.PI)),
      end = clamp(1 - Math.max(abs(x) - 0.66, 0) / 0.62),
      back = clamp(1 + z / 0.82),
      front = clamp(1 - z / 0.86),
      h = z < 0 ? mix(0.02, ridge, back ** 1.35) : mix(0.5 - 0.05 * abs(sin((x / 0.8) * Math.PI)), ridge, front ** 1.3);
    return h * end ** 0.8 + 0.012 * sin(x * 16 + z * 4) * (1 - end * 0.4) + 0.008 * sin(z * 19 + x * 5);
  };
  const sheet = (x, y, z) => {
    const e = 0.02,
      h = roof(x, z),
      a = (roof(x + e, z) - h) / e,
      b = (roof(x, z + e) - h) / e;
    return (
      Math.max(
        (abs(y - h) - 0.021 * Math.sqrt(1 + a * a + b * b)) / Math.sqrt(1 + a * a + b * b),
        abs(x) - 1.24,
        z - 0.84,
        -0.84 - z,
      ) * 0.8
    );
  };
  const pole = (x, z, h, lean = 0) => ({
    d: limb([x, -0.05, z], [x + lean, h, z + lean], 0.026, 0.022),
    look: 'skin',
    bone: 0,
    k: 0.004,
  });
  return [
    { d: sheet, bone: 0, sway: (x, y) => 0.4 * step(0.6, 0.1, abs(y - 0.4)) },
    // Bands woven into the cloth.
    { d: (x, y, z) => Math.max(sheet(x, y, z) - 0.003, abs(abs(x) - 0.4) - 0.05), look: 'trim', bone: 0, k: 0.001 },
    pole(-0.6, 0, 0.86),
    pole(0, 0, 1.0),
    pole(0.6, 0, 0.86),
    pole(-0.8, 0.82, 0.5),
    pole(0, 0.84, 0.56),
    pole(0.8, 0.82, 0.5),
    {
      d: rough(slab([0, 0.0, 0.25], [0.82, 0.022, 0.52], 0.015), (x, y, z) => 0.004 * noise(x * 8, 1, z * 8)),
      look: 'trim',
      bone: 0,
    },
    {
      d: rough(ball([-0.55, 0.08, -0.12], [0.21, 0.09, 0.14]), (x, y, z) => 0.008 * noise(x * 14, y * 14, z * 14)),
      look: '',
      bone: 0,
      k: 0.02,
    },
    {
      d: rough(ball([0.42, 0.1, -0.2], [0.13, 0.12, 0.12]), (x, y, z) => 0.008 * noise(x * 14, y * 14, z * 14)),
      look: 'skin',
      bone: 0,
      k: 0.02,
    },
    { d: slab([0.66, 0.09, -0.02], [0.11, 0.09, 0.08], 0.02, 0.4), look: 'dark', bone: 0 },
    { d: ball([0.12, 0.63, 0.3], [0.045, 0.06, 0.045]), look: 'light', bone: 0, k: 0.003 },
  ];
}
/** The ropes that hold a tent: from, to, how thick, what it is made of, and how much it sags. */
export const tentRopes = [
  [[-0.8, 0.47, 0.82], [-1.1, -0.06, 1.4], 0.0075, 'skin', { sag: 0.02 }],
  [[0.8, 0.47, 0.82], [1.1, -0.06, 1.4], 0.0075, 'skin', { sag: 0.02 }],
  [[0, 0.53, 0.84], [0.05, -0.06, 1.5], 0.0075, 'skin', { sag: 0.02 }],
  [[0.6, 0.83, 0], [1.5, -0.06, 0.1], 0.0075, 'skin', { sag: 0.03 }],
  [[-0.6, 0.83, 0], [-1.5, -0.06, 0.1], 0.0075, 'skin', { sag: 0.03 }],
  [[0.12, 0.66, 0.3], [0.12, 0.9, 0.3], 0.005, 'dark', {}],
];
/** Stones round a fire, logs, and a pot on three legs. */
export function hearth() {
  const out = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 0.628;
    out.push({
      d: chip([sin(a) * 0.52, 0.06, Math.cos(a) * 0.52], [0.13, 0.1 + 0.03 * noise(i, 2, 1), 0.11], a, 0.1, i * 5),
      look: i % 3 ? 'dark' : 'trim',
      bone: 0,
    });
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256 + 0.3;
    out.push({
      d: limb([sin(a) * 0.36, 0.03, Math.cos(a) * 0.36], [sin(a) * -0.04, 0.24, Math.cos(a) * -0.04], 0.045, 0.036),
      look: 'dark',
      bone: 0,
    });
  }
  return out;
}
void clamp;
