// Words and numbers for the orbit challenge.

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
