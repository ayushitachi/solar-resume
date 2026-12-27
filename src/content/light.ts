// The trip at the speed of light: how fast it goes when, and the words along the way.

/** Whether what is on screen is so, is so but drawn stronger, or is made up. */
export type Truth = 'Real physics' | 'Real, drawn larger than life' | 'Imagined';

/** One thing to notice on the way. */
export interface Beat {
  /** When it starts, in the pilot's seconds. */
  at: number;
  truth: Truth;
  title: string;
  text: string;
}
export const BEATS: Beat[] = [
  {
    at: 0,
    truth: 'Imagined',
    title: 'Hold on',
    text: 'An engine this strong would crush you. Here it doesn’t.',
  },
  {
    at: 6,
    truth: 'Real physics',
    title: 'The sky leans in',
    text: 'You run into the starlight, so the stars slide ahead of you and turn blue.',
  },
  {
    at: 14,
    truth: 'Real physics',
    title: 'It goes dark behind you',
    text: 'Light from behind can hardly catch up. Look back, and the last of it is red.',
  },
  {
    at: 21,
    truth: 'Real, drawn larger than life',
    title: 'Empty space burns',
    text: 'There are a few atoms in every handful of space. At this speed they hit the shield as radiation.',
  },
  {
    at: 28,
    truth: 'Real, drawn larger than life',
    title: 'The oldest light there is',
    text: 'That glow ahead is left over from the Big Bang. It is too cold to see, unless you fly into it this fast.',
  },
  {
    at: 35.5,
    truth: 'Real physics',
    title: 'The galaxy shrinks',
    text: 'Distances ahead of you get shorter. The whole galaxy is being pressed flat.',
  },
  {
    at: 43,
    truth: 'Real physics',
    title: 'Years go by at home',
    text: 'You have hardly had time to blink. Everyone you left behind is growing old.',
  },
  {
    at: 51,
    truth: 'Imagined',
    title: '100% of the speed of light',
    text: 'Your clock has stopped, and there is no distance left. Setting off and arriving are the same moment. Only light can do this. A ship would need endless energy.',
  },
];
/** The last beat, where the ship does what no ship can. */
export const ARRIVE = BEATS[BEATS.length - 1].at;
/** When the trip is over. */
export const END = 60;

/**
 * How hard the ship has been pushed, as a rapidity: the share of light speed is its tanh, and everything else follows from
 * it. It can grow for ever, while the speed only gets closer to that of light. The last value is chosen so that a few
 * seconds on board are decades at home, with no cheating.
 */
export const PUSH: [seconds: number, rapidity: number][] = [
  [0, 0.02],
  [4, 0.55],
  [9, 1.35],
  [15, 2.5],
  [21, 3.9],
  [28, 6.3],
  [35, 8.8],
  [43, 14.5],
  [50, 20.2],
];
/** How far off the middle of the galaxy is, in light years. */
export const GALAXY = 26000;
