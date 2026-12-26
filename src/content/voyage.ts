// The guided voyage: one minute, cut to the music. Every cut falls on a bar (2.4 seconds).
// It starts at bar 8 of the score, where the drums come in. The chant arrives at 19.2 s and the full height at 38.4 s.
export const CUE = 19.2,
  LENGTH = 60;
// Space shots: turn, lift and dist go from the first number to the second. Ground shots move between two of the place's own
// views (0 is the whole place, 1 and up a landmark), each with an offset [right, up, back].
type Pair = [from: number, to: number];
type Offset = [view: number, right: number, up: number, back: number];
interface Cut {
  at: number;
  big: string;
  small: string;
  /** Open on a flash, for the moments when the music lands. */
  hit?: boolean;
  hero?: boolean;
  end?: boolean;
}
export interface SpaceShot extends Cut {
  space: string;
  turn: Pair;
  lift: Pair;
  dist: Pair;
}
export interface GroundShot extends Cut {
  space?: undefined;
  world: string;
  place: string;
  from: Offset;
  to: Offset;
}

export const SHOTS: (SpaceShot | GroundShot)[] = [
  {
    at: 0,
    space: 'overview',
    turn: [-0.5, 0.15],
    lift: [0.25, -0.05],
    dist: [1.15, 0.62],
    big: 'Ayush Choudhary',
    small: 'Frontend Engineer',
  },
  {
    at: 7.2,
    space: 'shigoto',
    turn: [0.5, 0.05],
    lift: [0.16, 0],
    dist: [1.5, 0.78],
    big: 'Work',
    small: 'PocketPills, and FeedAnts before it',
  },
  {
    at: 12,
    world: 'shigoto',
    place: 'pocketpills',
    from: [0, 26, 26, 24],
    to: [0, -6, -6, -34],
    big: '100K+ people',
    small: 'use PocketPills every day. I moved it from Angular to Next.js while they did.',
  },
  {
    at: 19.2,
    world: 'afrek',
    place: 'signals',
    from: [0, -10, 10, 14],
    to: [0, 6, -3, -26],
    big: '$1M a month',
    small: 'in ad spend runs on tracking I designed from scratch.',
    hit: true,
    hero: true,
  },
  {
    at: 26.4,
    world: 'afrek',
    place: 'signals',
    from: [3, 14, 5, 16],
    to: [3, -4, 0, -6],
    big: 'A bug in the tool',
    small: 'The numbers did not add up. I traced it into the Mixpanel SDK and reported it.',
  },
  {
    at: 31.2,
    world: 'taito',
    place: 'interface',
    from: [0, 16, 8, 16],
    to: [2, 4, 2, 10],
    big: 'The craft',
    small: 'Next.js, React, TypeScript, Angular, Node.js, GraphQL, Docker, Kubernetes',
  },
  {
    at: 38.4,
    world: 'srishti',
    place: 'droplet',
    from: [0, -14, 14, 20],
    to: [0, 4, -2, -20],
    big: 'Droplet',
    small: 'An IDE in the cloud. Open a browser tab and get your own machine.',
    hit: true,
  },
  {
    at: 45.6,
    world: 'srishti',
    place: 'droplet',
    from: [2, 10, 12, 16],
    to: [2, -4, 8, -2],
    big: 'Still running',
    small: 'Close the tab, and your work keeps going.',
  },
  {
    at: 50.4,
    space: 'hole',
    turn: [0.3, -0.12],
    lift: [0.1, -0.06],
    dist: [1.7, 0.92],
    big: 'Let’s talk',
    small: 'ayushc010@gmail.com',
    end: true,
  },
];
export const shotAt = (t: number) => SHOTS.findLastIndex((s) => t >= s.at);
export const spanOf = (i: number) => (SHOTS[i + 1]?.at ?? LENGTH) - SHOTS[i].at;
