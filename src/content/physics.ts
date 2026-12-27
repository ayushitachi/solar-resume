// Words and numbers for the orbit challenge and the life of a star.

/** One orbit challenge: get from one world to another on a single push. */
export interface Level {
  from: string;
  to: string;
  title: string;
  text: string;
  /** How long the planets run from their first places before it starts. It decides where everything stands. */
  wait: number;
  /** The hardest push allowed. */
  most: number;
  /** A push known to work, along the world's own motion and out to its right. It is also the one to beat. */
  best: [along: number, aside: number];
}
export const LEVELS: Level[] = [
  {
    from: 'srishti',
    to: 'afrek',
    title: 'Climb to the next world',
    text: 'Your engine is off, and you get one push. Push ahead and you climb away from the Sun.',
    wait: 30,
    most: 2,
    best: [0.55, -0.08],
  },
  {
    from: 'afrek',
    to: 'yachay',
    title: 'Fall toward the Sun',
    text: 'To go in, don’t aim at the Sun. Push backward and lose speed, and its gravity brings you down.',
    wait: 42,
    most: 2.2,
    best: [-0.78, -0.35],
  },
  {
    from: 'yachay',
    to: 'shigoto',
    title: 'Cross the belt',
    text: 'A long way out this time. The harder you push, the further you climb before you fall back.',
    wait: 12,
    most: 2.4,
    best: [1.37, -0.29],
  },
  {
    from: 'korero',
    to: 'yachay',
    title: 'Borrow a world',
    text: 'This push is too weak to get there alone. Pass close to Taito, and let its gravity throw you the rest of the way.',
    wait: 48,
    most: 1.05,
    best: [-0.78, -0.56],
  },
];

/** A stage in the life of a star with fifteen times the mass of the Sun. */
export interface Stage {
  /** Where it starts, from 0 to 1 along the slider. */
  from: number;
  stop: string;
  title: string;
  text: string;
}
export const STAGES: Stage[] = [
  {
    from: 0,
    stop: 'Cloud',
    title: 'A cloud falls in',
    text: 'Cold gas falls together under its own weight. The tighter it is squeezed, the hotter the middle gets.',
  },
  {
    from: 0.16,
    stop: 'Star',
    title: 'A star lights up',
    text: 'Hydrogen starts to fuse. Heat pushes out, gravity pulls in, and the two hold each other for eleven million years. The Sun will last hundreds of times longer, because it is lighter and burns slowly.',
  },
  {
    from: 0.4,
    stop: 'Red giant',
    title: 'It swells and turns red',
    text: 'The hydrogen in the middle runs out. The core shrinks, and the outside swells and cools. In the Sun’s place, it would swallow Mars.',
  },
  {
    from: 0.61,
    stop: 'Collapse',
    title: 'The core gives way',
    text: 'The core is iron now, and iron gives no heat when it fuses. Nothing holds it up any more. It falls in on itself in less than a second.',
  },
  {
    from: 0.7,
    stop: 'Supernova',
    title: 'It explodes',
    text: 'For a few weeks it can outshine a whole galaxy. Most of the oxygen you breathe was made in stars like this one.',
  },
  {
    from: 0.84,
    stop: 'Pulsar',
    title: 'What is left keeps time',
    text: 'A ball about 20 km wide, heavier than the Sun. It spins many times a second, slowed down here so that you can see it. Each time a beam sweeps past us, it flashes.',
  },
];
/** Values between these points are blended. */
export type Track = [at: number, value: number][];
/** The star's age in years, until it explodes. */
export const AGE: Track = [
  [0, 0],
  [0.16, 1e5],
  [0.4, 11.2e6],
  [0.61, 12.6e6],
];
/** Years since the explosion. */
export const AFTER: Track = [
  [0.7, 0],
  [0.74, 1],
  [0.85, 300],
  [1, 1000],
];
/** The temperature of its surface, in kelvin. */
export const KELVIN: Track = [
  [0, 15],
  [0.09, 2500],
  [0.16, 29000],
  [0.38, 27000],
  [0.46, 9000],
  [0.54, 3700],
  [0.7, 3500],
];
/** How many times as wide as the Sun it is. */
export const WIDTH: Track = [
  [0.09, 60],
  [0.16, 5],
  [0.38, 8],
  [0.46, 120],
  [0.56, 700],
  [0.7, 760],
];
