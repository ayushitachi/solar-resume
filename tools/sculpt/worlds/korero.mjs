// Kōrero: people dressed for a cold, wet cave, their boats, their homes, and the stone all round them. One unit tall and
// facing +z, except for the boat, which is two units long, and the hut, which is about one unit wide.
import { ball, clamp, cord, cut, drape, join, limb, mix, noise, ring, rough, slab, step } from '../clay.mjs';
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
  FORE,
  hand,
  HEAD,
  HIPS,
  SHIN,
  skirt,
  THIGH,
} from '../figures.mjs';
import { body } from '../rooms.mjs';

const { sin, cos, abs, max, min, hypot, atan2, PI } = Math;
/** Lines pressed into a surface, such as the gaps between planks. x counts planks. */
const groove = (x, wide = 0.08) => step(wide, 0, abs(x - Math.round(x)));

// ---------------------------------------------------------------- people
/** Boots that reach the thigh, with the top turned down. */
const waders = (s, i, { hip, knee, ankle }) => [
  {
    d: apart(s, limb([hip[0], 0.4, 0], knee, 0.063, 0.053, creases(0.005, 40, 0.5, 0.95))),
    look: 'dark',
    bone: THIGH[i],
    k: 0.006,
  },
  {
    d: apart(s, limb(knee, [ankle[0], 0.09, ankle[2]], 0.052, 0.045, creases(0.006, 38, 0.06, 0.8))),
    look: 'dark',
    bone: SHIN[i],
    k: 0.008,
  },
  { d: apart(s, ring([hip[0] + s * 0.003, 0.405, 0], 0.06, 0.012, 0.08)), look: 'dark', bone: THIGH[i], k: 0.004 },
];
/** A rope wound many times, worn from one shoulder to the other hip. */
const slung = (x0, tip) => ({
  d: (x, y, z) => {
    const c = cos(tip),
      s = sin(tip),
      u = (x - x0) * c - (y - 0.665) * s,
      v = (x - x0) * s + (y - 0.665) * c,
      a = atan2(z / 0.112, v / 0.165),
      k = hypot(z / 0.112, v / 0.165) - 1;
    return hypot(k * 0.115, u * 0.62) - 0.0165 - 0.0032 * sin(u * 330 + a * 9);
  },
  look: 'skin',
  bone: CHEST,
  k: 0.002,
});
/** A storm lantern, hanging from c. */
const lantern = (c, bone, big = 1) => {
  const at = (y) => [c[0], c[1] - y * big, c[2]];
  return [
    { d: ring(at(0.012), 0.012 * big, 0.003 * big, PI / 2), look: 'metal', bone, k: 0.001 },
    { d: slab(at(0.032), [0.019 * big, 0.006 * big, 0.019 * big], 0.004 * big), look: 'metal', bone, k: 0.001 },
    { d: ball(at(0.062), [0.018 * big, 0.026 * big, 0.018 * big]), look: 'light', bone, k: 0.001 },
    { d: slab(at(0.092), [0.022 * big, 0.007 * big, 0.022 * big], 0.004 * big), look: 'metal', bone, k: 0.001 },
  ];
};

/** The visitor, dressed for water: waders, a float collar, a rope, and lamps on the helmet. */
function caver() {
  const legs = both((s, i, j) => [
    { d: apart(s, limb([j.hip[0], 0.49, 0], [j.hip[0], 0.4, 0], 0.064, 0.06)), bone: THIGH[i], k: 0.012 },
    ...waders(s, i, j),
    ...boot(s, i, j.ankle, 'dark', 'dark'),
  ]);
  const extra = [
    // The collar that keeps them up if they fall in.
    {
      d: cut(
        rough(
          join(0.03, ring([0, 0.806, 0.004], 0.093, 0.03, 0.12, 0.92), ball([0, 0.76, 0.083], [0.062, 0.05, 0.026])),
          (x, y, z) => -0.004 * groove(atan2(x, z) * 2.2, 0.16),
        ),
        slab([0, 0.79, 0.12], [0.007, 0.06, 0.05], 0.003),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.004,
    },
    slung(0.01, 0.62),
    ...both((s) => [
      {
        d: limb([s * 0.045, 0.978, 0.05], [s * 0.045, 0.976, 0.092], 0.02, 0.0235),
        look: 'dark',
        bone: HEAD,
        k: 0.002,
      },
      { d: ball([s * 0.045, 0.976, 0.093], [0.018, 0.018, 0.009]), look: 'light', bone: HEAD, k: 0.001 },
    ]),
  ];
  return explorer({ legs, extra });
}

/** Strips of flax sewn on in rows, so that water runs from one row to the next and never reaches the wool. */
const thatch = (top, foot, wide, deep, seed, bone, sway) => ({
  d: rough(
    drape({
      top,
      foot,
      wide,
      deep,
      fold: (h) => mix(0.013, 0.003, step(0, 0.9, h)),
      count: 21 + seed,
      mid: (h) => [0, mix(-0.018, 0, h)],
      slack: 0.66,
    }),
    (x, y, z) => {
      const a = atan2(x, z) * 21 + seed;
      return (
        0.0036 * sin(a * 2.2 + 0.5 * sin(y * 30)) +
        0.0025 * noise(a, y * 9, seed) -
        0.012 * step(foot + 0.05, foot, y) * noise(a * 0.9, 3, seed)
      );
    },
  ),
  bone,
  sway,
  k: 0.003,
});
const caped = (x, y) => [
  [CHEST, step(0.42, 0.68, y)],
  [CAPE, 1 - step(0.42, 0.68, y)],
];
/** Someone who keeps the lights: a long wool coat under a rain cape of flax, a deep hood, and a lantern. */
function keeper() {
  const hood = rough(
    join(
      0.05,
      ball([0, 0.925, -0.012], [0.083, 0.097, 0.097]),
      limb([0, 0.965, -0.05], [0, 0.93, -0.1], 0.044, 0.024),
      ball([0, 0.86, -0.008], [0.088, 0.052, 0.082]),
    ),
    (x, y, z) => 0.003 * sin(z * 95 + y * 40) + 0.002 * noise(x * 40, y * 40, z * 40),
  );
  const front = slab([0, 0.46, 0.13], [0.05, 0.3, 0.13], 0.03);
  return [
    ...both((s, i, { ankle, knee }) => [
      ...boot(s, i, ankle, 'dark', 'dark'),
      { d: limb(knee, [ankle[0], 0.1, ankle[2]], 0.046, 0.041), look: 'dark', bone: SHIN[i], k: 0.01 },
    ]),
    {
      d: drape({
        top: 0.8,
        foot: 0.15,
        wide: (h) => mix(0.135, 0.1, step(0, 0.55, h)),
        deep: (h) => mix(0.124, 0.08, step(0, 0.6, h)),
        fold: (h) => mix(0.013, 0.003, step(0, 0.7, h)),
        count: 9,
      }),
      look: 'trim',
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.15, 0.25),
      k: 0.004,
    },
    { d: ring([0, 0.545, 0.004], 0.1, 0.013, 0.03, 0.82), look: 'dark', bone: HIPS, k: 0.003 },
    // Three rows of flax, the longest underneath, open at the front.
    ...[
      [0.7, 0.3, 0.178, 0.156, 1],
      [0.78, 0.45, 0.168, 0.142, 4],
      [0.85, 0.6, 0.158, 0.128, 7],
    ].map(([top, foot, w, z, seed]) => {
      const p = thatch(
        top,
        foot,
        (h) => mix(w, 0.088, step(0.2, 1, h)),
        (h) => mix(z, 0.074, step(0.2, 1, h)),
        seed,
        caped,
        (x, y) => coat(y, 0.76, foot, 0.4),
      );
      return seed < 7 ? { ...p, d: cut(p.d, front, 0.01) } : p;
    }),
    {
      d: rough(
        ring([0, 0.845, 0.006], 0.062, 0.026, 0.16, 1.08),
        (x, y, z) => 0.0038 * sin((y + x * 0.35) * 190 + z * 30),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.008,
    },
    ...face(),
    {
      d: cut(
        cut(hood, ball([0, 0.912, 0.03], [0.061, 0.076, 0.09]), 0.004),
        ball([0, 0.905, 0.118], [0.062, 0.084, 0.064]),
        0.008,
      ),
      look: 'trim',
      bone: HEAD,
      k: 0.006,
    },
    ...both((s, i, { shoulder: a, elbow: e, wrist: w }) => [
      { d: limb(a, e, 0.044, 0.042, creases(0.006, 30, 0.3, 0.9)), look: 'trim', bone: ARM[i], k: 0.03 },
      {
        d: limb(e, [w[0], w[1] + 0.012, w[2]], 0.041, 0.038, creases(0.007, 28, 0.1, 0.6)),
        look: 'trim',
        bone: FORE[i],
        k: 0.022,
      },
      ...hand(s, i, w, 'skin'),
      ...(s > 0 ? lantern([w[0] + 0.066, w[1] - 0.066, w[2] + 0.05], FORE[i], 1.5) : []),
    ]),
  ];
}
const face = () => [
  { d: ball([0, 0.913, 0.01], [0.055, 0.071, 0.058]), look: 'skin', bone: HEAD, k: 0.002 },
  { d: ball([0, 0.873, 0.026], [0.036, 0.03, 0.037]), look: 'skin', bone: HEAD, k: 0.02 },
  { d: ball([0, 0.91, 0.069], [0.0085, 0.017, 0.012]), look: 'skin', bone: HEAD, k: 0.008 },
  ...both((s) => [{ d: ball([s * 0.0215, 0.923, 0.064], [0.009, 0.0055, 0.007]), look: 'dark', bone: HEAD, k: 0.002 }]),
];
/** Someone who works on the water: an oiled coat, waders, a ribbed wool cap, a thick scarf and a rope. */
function pilot() {
  return [
    ...both((s, i, j) => {
      const { ankle, shoulder: a, elbow: e, wrist: w } = j;
      return [
        ...waders(s, i, j),
        ...boot(s, i, ankle, 'dark', 'dark'),
        { d: limb(a, e, 0.05, 0.043, creases(0.006, 34, 0.3, 0.9)), bone: ARM[i], k: 0.03 },
        { d: limb(e, [w[0], w[1] + 0.02, w[2]], 0.043, 0.037, creases(0.005, 34, 0.08, 0.6)), bone: FORE[i], k: 0.02 },
        { d: ring([w[0], w[1] + 0.02, w[2] - 0.002], 0.033, 0.009, 0.1), look: 'trim', bone: FORE[i], k: 0.003 },
        ...hand(s, i, w, 'dark'),
      ];
    }),
    {
      d: rough(
        drape({
          top: 0.83,
          foot: 0.36,
          wide: (h) => 0.12 - 0.012 * sin(h * 3.1) + 0.026 * step(0.4, 0, h),
          deep: (h) => 0.088 + 0.026 * step(0.4, 0, h),
          fold: (h) => mix(0.008, 0.002, step(0, 0.5, h)),
          count: 8,
        }),
        (x, y, z) =>
          -0.006 * (z > 0 ? step(0.006, 0, abs(x - 0.02)) : 0) +
          0.003 * sin(y * 90 + x * 22) * step(0.62, 0.54, y) * step(0.46, 0.54, y),
      ),
      bone: skirt,
      sway: (x, y) => coat(y, 0.5, 0.36, 0.2),
      k: 0.014,
    },
    { d: ring([0, 0.55, 0.004], 0.106, 0.011, 0.03, 0.84), look: 'dark', bone: HIPS, k: 0.003 },
    // A flap over the shoulders sheds the drips.
    {
      d: drape({
        top: 0.85,
        foot: 0.69,
        wide: (h) => mix(0.152, 0.068, step(0, 1, h)),
        deep: (h) => mix(0.112, 0.064, step(0, 1, h)),
        fold: (h) => mix(0.006, 0.002, h),
        count: 6,
        slack: 0.62,
      }),
      bone: CHEST,
      k: 0.004,
    },
    slung(-0.01, -0.62),
    {
      d: rough(
        ring([0, 0.85, 0.008], 0.058, 0.031, 0.18, 1.12),
        (x, y, z) => 0.0042 * sin((y - x * 0.4) * 170 + z * 26),
      ),
      look: 'trim',
      bone: CHEST,
      k: 0.01,
    },
    {
      d: limb([0.035, 0.83, 0.085], [0.05, 0.67, 0.108], 0.021, 0.027, (t, q) => 0.003 * sin(q * 3 + t * 30)),
      look: 'trim',
      bone: CHEST,
      sway: 0.15,
      k: 0.012,
    },
    ...face(),
    {
      d: rough(
        join(0.02, ball([0, 0.957, -0.005], [0.077, 0.064, 0.084]), ring([0, 0.944, -0.004], 0.061, 0.018, -0.1, 1.12)),
        (x, y, z) => 0.003 * sin(atan2(x, z) * 30) * step(0.985, 0.93, y),
      ),
      look: 'trim',
      bone: HEAD,
      k: 0.003,
    },
  ];
}

// ---------------------------------------------------------------- the boat
/** How high the rail is, how low the keel, and how wide the boat, at a place along it. */
const sheer = (z) => 0.1 + 0.16 * abs(z) ** 3 + (z > 0 ? 0.1 * z ** 5 : 0),
  keel = (z) => -0.17 + 0.2 * abs(z) ** 5,
  beam = (z) => 0.245 * max(1 - abs(z) ** 2.7, 0) ** 0.72;
const PIVOT = [-0.2, 0.16, -0.55];
/** Points along the oar: 0 is where it turns, and its handle is at -1.12. */
const along = (t) => PIVOT.map((p, i) => p + [-0.2, -0.13, -0.18][i] * t);
/** Bone 1 is the oar, and everything else is the boat. */
function skiff(solid = false) {
  const wall = (x, y, z, off) => {
    const s = sheer(z),
      k = keel(z),
      u = clamp((y - k) / (s - k));
    // Planks overlap, with a shadow under the edge of each.
    return abs(x) - max(beam(z) * u ** 0.44, 0.004) - off + (off < 0 ? 0 : 0.009 * groove(u * 5, 0.2));
  };
  const hull = (x, y, z) => {
    const rib = 0.012 * step(0.02, 0.008, abs(((z + 2.05) % 0.16) - 0.08)),
      out = max(wall(x, y, z, 0), keel(z) - y, abs(z) - 0.985),
      hold = max(wall(x, y, z, -0.032 - rib), keel(z) + 0.028 - y, abs(z) - 0.95);
    return max(out, solid ? y - sheer(z) + 0.05 : -hold, y - sheer(z)) * 0.72;
  };
  const rail = (x, y, z) => max(hypot(abs(x) - beam(z) - 0.004, y - sheer(z) - 0.004) - 0.0165, abs(z) - 0.97) * 0.8;
  const boards = (y0, a, b) => (x, y, z) =>
    max(abs(y - y0) - 0.013 + 0.006 * groove(x * 13, 0.14), wall(x, y, z, -0.02), a - z, z - b) * 0.75;
  const wood = (o) => ({ look: 'skin', bone: 0, k: 0.002, ...o });
  return [
    { d: hull, bone: 0 },
    { d: rail, look: 'trim', bone: 0, k: 0.004 },
    wood({ d: boards(-0.075, -0.4, 0.8) }),
    wood({ d: boards(-0.012, -0.93, -0.36) }),
    wood({ d: boards(0.075, 0.7, 0.95) }),
    ...[0.42, 0.04].map((z) => wood({ d: boards(0.045, z - 0.045, z + 0.045) })),
    // The stem curls over and holds the lamp.
    { d: limb([0, -0.05, 0.93], [0, 0.36, 1.03], 0.03, 0.026), look: 'trim', bone: 0, k: 0.02 },
    { d: limb([0, 0.36, 1.03], [0, 0.53, 1.09], 0.026, 0.02), look: 'trim', bone: 0, k: 0.02 },
    { d: limb([0, 0.53, 1.09], [0, 0.55, 1.2], 0.02, 0.013), look: 'trim', bone: 0, k: 0.02 },
    { d: ball([0, 0.545, 1.205], 0.021), look: 'trim', bone: 0, k: 0.01 },
    ...lantern([0, 0.525, 1.2], 0, 2.1),
    { d: limb([0, -0.02, -0.93], [0, 0.31, -1.03], 0.029, 0.021), look: 'trim', bone: 0, k: 0.02 },
    { d: ball([0, 0.325, -1.035], [0.026, 0.032, 0.026]), look: 'trim', bone: 0, k: 0.01 },
    // What is carried: a rope, a chest, and a rolled blanket.
    {
      d: rough(ring([0.02, 0.105, 0.8], 0.05, 0.022), (x, y) => 0.004 * sin(y * 260)),
      look: 'skin',
      bone: 0,
      k: 0.002,
    },
    { d: slab([0.03, -0.012, 0.24], [0.088, 0.052, 0.062], 0.008, 0.12), look: 'dark', bone: 0, k: 0.002 },
    { d: slab([0.03, 0.034, 0.24], [0.094, 0.011, 0.068], 0.006, 0.12), look: 'trim', bone: 0, k: 0.002 },
    {
      d: limb([-0.12, 0.092, 0.05], [0.12, 0.092, 0.035], 0.034, 0.034, (t) => 0.002 * sin(t * 80)),
      look: 'metal',
      bone: 0,
      k: 0.002,
    },
    // The oar, and the crutch that it turns in.
    { d: limb([-0.2, 0.08, -0.55], [-0.2, 0.152, -0.55], 0.015, 0.012), look: 'trim', bone: 0, k: 0.006 },
    { d: ring([-0.2, 0.16, -0.55], 0.02, 0.0075, 0.9), look: 'metal', bone: 0, k: 0.002 },
    {
      d: (x, y, z) => {
        const a = along(1.65),
          b = along(2.75),
          e = b.map((v, i) => v - a[i]),
          t = clamp(((x - a[0]) * e[0] + (y - a[1]) * e[1] + (z - a[2]) * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2)),
          p = [x, y, z].map((v, i) => v - mix(a[i], b[i], t)),
          k = p[0] * 0.67 - p[2] * 0.74, // across the flat of the blade
          w = mix(0.018, 0.044, step(0, 0.5, t));
        return max(abs(k) - 0.0125, hypot(...p) - w) * 0.8;
      },
      look: 'skin',
      bone: 1,
      k: 0.01,
    },
  ];
}

// ---------------------------------------------------------------- homes
/** A cabin of planks on a stone footing, under a thick roof of reeds. */
function hut() {
  const eave = 0.6,
    top = (x, z) => {
      const t = clamp(1 - abs(x) / eave);
      return 0.57 + 0.6 * t ** 0.86 + 0.035 * cos(z * 1.7) * t - 0.02 * sin(z * 5 + 1) * t;
    };
  const reeds = (x, y, z) => {
    const h = top(x, z),
      slope = 1.42,
      row = ((abs(x) * 7.2 + 0.1 * noise(z * 9, 1, x > 0 ? 1 : 5)) % 1) * 0.02, // laid in courses
      hair = 0.007 * noise(z * 62, abs(x) * 6, 3) + 0.012 * noise(z * 17, abs(x) * 5, 8),
      ragged = 0.035 * noise(z * 26, 2, x > 0 ? 3 : 9);
    return (
      max(
        (abs(y - h) - 0.078) / slope + (y > h ? -row - hair + 0.012 : 0),
        abs(x) - eave - 0.02 - ragged,
        abs(z) - 0.74 - 0.02 * noise(x * 24, y * 24, 5) - 0.04 * step(0.5, 0, abs(x)),
      ) * 0.8
    );
  };
  const gable = (x, y, z) => max(y - top(x, z) - 0.01, abs(x) - 0.43, abs(z) - 0.56, -y);
  const planks = (x, y, z) => {
    const side = abs(x) > 0.42 && abs(z) < 0.55 ? z : x;
    return 0.011 * groove(side * 10, 0.12) + 0.006 * noise(Math.floor(side * 10) * 3, y * 3, 1);
  };
  const pane = (c, h, turn = 0) => {
    const [x, y, z] = c,
      flat = abs(cos(turn)) > 0.5;
    return [
      { d: slab(c, [h[0], h[1], 0.014], 0.004, turn), look: 'light', bone: 0, k: 0.001 },
      ...[-1, 0, 1].map((s) => ({
        d: slab(
          flat ? [x + s * h[0], y, z] : [x, y, z + s * h[0]],
          [0.012 + (s ? 0.007 : 0), h[1] + 0.02, 0.026],
          0.004,
          turn,
        ),
        look: 'dark',
        bone: 0,
        k: 0.001,
      })),
      ...[-1, 1].map((s) => ({
        d: slab([x, y + s * h[1], z], [h[0] + 0.03, 0.017, 0.032], 0.004, turn),
        look: 'dark',
        bone: 0,
        k: 0.001,
      })),
    ];
  };
  const post = (x, z, h, r = 0.027) => ({
    d: limb([x, -0.12, z], [x, h, z], r, r * 0.86, (t, a) => 0.003 * sin(a * 3 + t * 9)),
    look: 'dark',
    bone: 0,
    k: 0.004,
  });
  return [
    {
      d: rough(slab([0, -0.03, 0.02], [0.475, 0.12, 0.62], 0.03), (x, y, z) => 0.02 * noise(x * 11, y * 16, z * 11)),
      look: 'metal',
      bone: 0,
    },
    { d: (x, y, z) => gable(x, y, z) + planks(x, y, z), bone: 0, k: 0.003 },
    { d: reeds, look: 'trim', bone: 0, k: 0.002 },
    // Reeds tied along the ridge.
    {
      d: rough(
        limb(
          [0, 1.225, -0.76],
          [0, 1.225, 0.76],
          0.062,
          0.062,
          (t) => -0.014 * step(0.012, 0, abs(((t * 7) % 1) - 0.5) / 7),
        ),
        (x, y, z) => 0.008 * noise(x * 60, y * 60, z * 7),
      ),
      look: 'trim',
      bone: 0,
      k: 0.02,
    },
    { d: slab([-0.12, 0.29, 0.566], [0.115, 0.235, 0.012], 0.006), look: 'dark', bone: 0, k: 0.001 },
    ...[-0.255, 0.015].map((x) => post(x, 0.572, 0.54, 0.02)),
    { d: slab([-0.12, 0.545, 0.575], [0.16, 0.022, 0.03], 0.006), look: 'dark', bone: 0, k: 0.001 },
    { d: ball([-0.04, 0.29, 0.588], 0.013), look: 'metal', bone: 0, k: 0.001 },
    ...pane([0.23, 0.35, 0.566], [0.085, 0.085]),
    ...pane([0.437, 0.35, 0.05], [0.1, 0.085], PI / 2),
    ...pane([-0.437, 0.35, -0.08], [0.1, 0.085], PI / 2),
    ...[-0.41, 0.41].flatMap((x) => [post(x, 0.72, 0.68), post(x, -0.57, 0.64)]),
    { d: slab([0, 0.0, 0.7], [0.46, 0.022, 0.1], 0.008), look: 'dark', bone: 0, k: 0.002 },
    // A flue with a cap, a lamp by the door, a stack of wood, and floats on a line.
    { d: limb([0.2, 0.9, -0.28], [0.2, 1.4, -0.28], 0.036, 0.034), look: 'metal', bone: 0, k: 0.002 },
    { d: ball([0.2, 1.43, -0.28], [0.062, 0.024, 0.062]), look: 'metal', bone: 0, k: 0.002 },
    ...lantern([0.41, 0.56, 0.78], 0, 1.9),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({
      d: limb(
        [0.475 + (i % 3) * 0.062, 0.035 + Math.floor(i / 3) * 0.058, -0.42 + 0.02 * noise(i, 1, 1)],
        [0.475 + (i % 3) * 0.062, 0.035 + Math.floor(i / 3) * 0.058, -0.12 + 0.03 * noise(i, 4, 1)],
        0.031,
        0.03,
      ),
      look: i % 2 ? 'skin' : 'dark',
      bone: 0,
      k: 0.002,
    })),
    ...[0, 1, 2, 3].map((i) => ({
      d: ball([-0.47, 0.42 - 0.05 * sin((i / 3) * PI), 0.3 + i * 0.075], [0.032, 0.036, 0.032]),
      look: 'skin',
      bone: 0,
      k: 0.001,
    })),
  ];
}

/** A lighthouse of cut stone, one unit from the ground to the tip. Trim marks the painted bands. */
function lighthouse() {
  const wide = (y) => 0.054 + 0.024 * (1 - clamp(y / 0.8)) ** 1.6 + 0.016 * step(0.05, 0, y),
    shaft = (x, y, z) => max((hypot(x, z) - wide(y)) * 0.98, y - 0.8, -0.04 - y);
  const slit = (y, a) => {
    const r = wide(y),
      c = [sin(a) * r, y, cos(a) * r];
    return [
      { d: slab(c, [0.0085, 0.0165, 0.0055], 0.002, a), look: 'light', bone: 0, k: 0.0005 },
      { d: slab([c[0], y - 0.02, c[2]], [0.0135, 0.0032, 0.0085], 0.001, a), look: 'metal', bone: 0, k: 0.0005 },
      { d: slab([c[0], y + 0.02, c[2]], [0.0135, 0.0042, 0.0085], 0.001, a), look: 'metal', bone: 0, k: 0.0005 },
      ...[-1, 1].map((s) => ({
        d: slab([c[0] + cos(a) * s * 0.0105, y, c[2] - sin(a) * s * 0.0105], [0.0028, 0.019, 0.0085], 0.001, a),
        look: 'metal',
        bone: 0,
        k: 0.0005,
      })),
    ];
  };
  const round = (y, r, h) => (x, yy, z) => max(hypot(x, z) - r, abs(yy - y) - h);
  return [
    { d: shaft, look: 'metal', bone: 0 },
    ...[
      [0.2, 0.36],
      [0.52, 0.68],
    ].map(([a, b]) => ({
      d: (x, y, z) => max(shaft(x, y, z) - 0.0012, a - y, y - b),
      look: 'trim',
      bone: 0,
      k: 0.0004,
    })),
    // Rough footing, and steps up to the door.
    {
      d: rough(
        (x, y, z) => max(hypot(x, z) - 0.108 + 0.25 * clamp(y, 0, 0.1), y - 0.018, -0.05 - y),
        (x, y, z) => 0.005 * noise(x * 60, y * 90, z * 60),
      ),
      look: 'metal',
      bone: 0,
      k: 0.003,
    },
    ...[0, 1, 2].map((i) => ({
      d: slab([0, 0.014 - i * 0.006, 0.108 + i * 0.012], [0.026 + i * 0.004, 0.006, 0.012], 0.001),
      look: 'metal',
      bone: 0,
      k: 0.0005,
    })),
    {
      d: (x, y, z) =>
        max(min(max(abs(x) - 0.017, y - 0.056), hypot(x, y - 0.056) - 0.017), abs(z - 0.09) - 0.011, 0.016 - y),
      look: 'metal',
      bone: 0,
      k: 0.0005,
    },
    {
      d: (x, y, z) =>
        max(min(max(abs(x) - 0.012, y - 0.054), hypot(x, y - 0.054) - 0.012), abs(z - 0.092) - 0.0105, 0.017 - y),
      look: 'dark',
      bone: 0,
      k: 0.0002,
    },
    ...slit(0.15, 0.5),
    ...slit(0.3, -0.7),
    ...slit(0.44, 0.25),
    ...slit(0.6, 1.4),
    ...slit(0.6, -1.9),
    ...slit(0.7, 0),
    // The gallery on its brackets.
    ...Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * 2 * PI;
      return {
        d: limb([sin(a) * 0.05, 0.765, cos(a) * 0.05], [sin(a) * 0.079, 0.798, cos(a) * 0.079], 0.006, 0.005),
        look: 'metal',
        bone: 0,
        k: 0.004,
      };
    }),
    { d: round(0.804, 0.088, 0.0055), look: 'metal', bone: 0, k: 0.001 },
    { d: round(0.822, 0.05, 0.016), look: 'metal', bone: 0, k: 0.001 },
    // The lamp room: a lens like a hive, bars, and a copper cap.
    {
      d: (x, y, z) =>
        (hypot(x, z) - 0.029 * Math.sqrt(max(1 - ((y - 0.878) / 0.042) ** 2, 0.02)) - 0.0022 * sin(y * 900)) * 0.7 +
        max(abs(y - 0.878) - 0.04, 0),
      look: 'light',
      bone: 0,
      k: 0.0005,
    },
    ...Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * 2 * PI;
      return {
        d: limb([sin(a) * 0.045, 0.835, cos(a) * 0.045], [sin(a) * 0.045, 0.926, cos(a) * 0.045], 0.0026, 0.0026),
        look: 'dark',
        bone: 0,
        k: 0.0005,
      };
    }),
    { d: ring([0, 0.88, 0], 0.045, 0.002), look: 'dark', bone: 0, k: 0.0005 },
    {
      d: (x, y, z) =>
        max(hypot(x, z) - 0.058 * Math.sqrt(max(1 - clamp((y - 0.924) / 0.046) ** 1.7, 0.0004)), 0.922 - y, y - 0.97) *
        0.7,
      look: 'dark',
      bone: 0,
      k: 0.0005,
    },
    { d: ball([0, 0.974, 0], 0.0085), look: 'dark', bone: 0, k: 0.003 },
    { d: limb([0, 0.97, 0], [0, 1.0, 0], 0.003, 0.002), look: 'dark', bone: 0, k: 0.002 },
  ];
}
/** The rails round the gallery. */
const rails = Array.from({ length: 18 }, (_, i) => {
  const p = (k, y) => {
    const a = (k / 18) * 2 * PI;
    return [sin(a) * 0.084, y, cos(a) * 0.084];
  };
  return [
    [p(i, 0.808), p(i, 0.838), 0.0013, 'dark', { parts: 1 }],
    [p(i, 0.838), p(i + 1, 0.838), 0.0014, 'dark', { parts: 1 }],
    [p(i, 0.824), p(i + 1, 0.824), 0.0009, 'dark', { parts: 1 }],
  ];
}).flat();

// ---------------------------------------------------------------- stone
/** Blocks that fell from the roof long ago, split along their beds and worn by water. */
function boulder() {
  const lump = (c, h, turn, tip, seed) =>
    rough(
      slab(c, h, min(...h) * 0.62, turn, tip),
      (x, y, z) =>
        0.05 * noise(x * 4.2 + seed, y * 5, z * 4.2) +
        0.02 * noise(x * 11 + seed, y * 17, z * 11) +
        0.014 * sin(y * 46 + 5 * noise(x * 3, y * 3, z * 3 + seed)) * step(0, 0.3, y) +
        0.007 * noise(x * 30, y * 44, z * 30 + seed),
    );
  return [
    { d: lump([0, 0.2, 0], [0.5, 0.4, 0.38], 0.3, 0.14, 1), bone: 0 },
    { d: lump([0.42, 0.05, 0.24], [0.26, 0.24, 0.24], 1.1, -0.2, 9), bone: 0, k: 0.02 },
    { d: lump([-0.4, 0.0, 0.3], [0.21, 0.17, 0.26], 2.0, 0.1, 17), bone: 0, k: 0.02 },
  ];
}
/** Stalagmites: stone that grew a drop at a time. */
function spire() {
  const grow = (x0, z0, h, r, seed) => (x, y, z) => {
    const t = clamp(y / h),
      a = atan2(x - x0, z - z0),
      lean = 0.03 * sin(y * 3 + seed),
      rings =
        0.012 * sin(y * 58 + sin(a * 2 + seed) * 1.6 + 3 * noise(y * 4, seed, 1)) +
        0.014 * sin(a * 7 + y * 4 + seed) * (1 - t),
      w =
        r * (1 - t) ** 0.62 * (0.72 + 0.28 * (1 - t) ** 3) +
        0.02 +
        r * 0.5 * step(0.12, -0.08, y) +
        rings * min(1, r * 7);
    return max((hypot(x - x0 - lean, z - z0) - w) * 0.8, y - h, -0.12 - y);
  };
  return [
    { d: grow(0, 0, 1, 0.17, 1), bone: 0 },
    { d: grow(0.24, 0.1, 0.58, 0.12, 4), bone: 0, k: 0.05 },
    { d: grow(-0.17, 0.2, 0.36, 0.1, 7), bone: 0, k: 0.05 },
    { d: grow(-0.2, -0.16, 0.7, 0.1, 11), bone: 0, k: 0.05 },
  ];
}
/** A bowl of folded flax with a flame in it, left on the water. */
function floater() {
  return [
    {
      d: cut(
        rough(ball([0, 0.16, 0], [0.5, 0.24, 0.5]), (x, y, z) => 0.03 * sin(atan2(x, z) * 8) * step(0, 0.2, y)),
        ball([0, 0.34, 0], [0.43, 0.3, 0.43]),
        0.02,
      ),
      bone: 0,
    },
    { d: limb([0, 0.05, 0], [0, 0.3, 0], 0.1, 0.09), look: 'skin', bone: 0, k: 0.01 },
    { d: ball([0, 0.42, 0], [0.055, 0.12, 0.055]), look: 'light', bone: 0, k: 0.002 },
  ];
}

/** name: the shapes, the space they fill, the size of the smallest detail in the full and the light version, and what to add last. */
export const models = {
  'korero-explorer': [caver(), body, 0.0076, 0.0125, aerial],
  'korero-keeper': [keeper(), body, 0.0122, 0.0205],
  'korero-pilot': [pilot(), body, 0.0118, 0.0205],
  'korero-skiff': [
    skiff(),
    { lo: [-0.72, -0.34, -1.12], hi: [0.32, 0.64, 1.32] },
    0.0145,
    0.0215,
    (m) => cord(m, along(-1.12), along(2.2), 0.0125, 'skin', { bone: 1 }),
  ],
  'korero-hut': [hut(), { lo: [-0.72, -0.2, -0.84], hi: [0.74, 1.5, 0.88] }, 0.022, 0.04],
  'korero-lighthouse': [
    lighthouse(),
    { lo: [-0.13, -0.06, -0.13], hi: [0.13, 1.01, 0.15] },
    0.0054,
    0.0082,
    (m) => rails.forEach((rail) => cord(m, ...rail)),
  ],
  'korero-boulder': [boulder(), { lo: [-0.8, -0.35, -0.65], hi: [0.85, 0.75, 0.75] }, 0.032, 0.055],
  // What is drawn when they are far away.
  'korero-keeper-far': [keeper(), body, 0.036, 0.042],
  'korero-pilot-far': [pilot(), body, 0.036, 0.042],
  'korero-skiff-far': [
    skiff(true),
    { lo: [-0.72, -0.34, -1.12], hi: [0.32, 0.64, 1.32] },
    0.044,
    0.05,
    (m) => cord(m, along(-1.12), along(2.6), 0.018, 'skin', { bone: 1, parts: 2 }),
  ],
  'korero-hut-far': [hut(), { lo: [-0.72, -0.2, -0.84], hi: [0.74, 1.5, 0.88] }, 0.062, 0.075],
  'korero-boulder-far': [boulder(), { lo: [-0.8, -0.35, -0.65], hi: [0.85, 0.75, 0.75] }, 0.1, 0.13],
  'korero-spire': [spire(), { lo: [-0.5, -0.12, -0.5], hi: [0.6, 1.05, 0.55] }, 0.021, 0.036],
  'korero-floater': [floater(), { lo: [-0.6, -0.12, -0.6], hi: [0.6, 0.6, 0.6] }, 0.045, 0.07],
};
