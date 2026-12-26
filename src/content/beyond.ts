// The second system, on the far side of the black hole: life away from work.
//
// EVERYTHING PERSONAL HERE IS STILL TO BE WRITTEN BY AYUSH. Each fact is a label and an answer. An empty
// answer shows on the page as "To be added", in a dashed box. Fill in the second text of each pair.

import type { Triple, World } from '../types';

/** A place that is lit up on a globe. These can't be landed on. */
export interface Mark {
  lat: number;
  lon: number;
  size: number;
  tint: string;
}
export type FarWorld = World & { marks: Mark[] };

export const STAR = 'ghar';
export const BEYOND: FarWorld[] = [
  {
    key: STAR,
    name: 'Ghar',
    topic: 'Home',
    word: 'Hindi, घर: home',
    color: '#b9c4ff',
    lead: 'The star of the second system. This side is for life away from work.',
    facts: [
      ['Where home is', ''],
      ['A perfect day off', ''],
    ],
    marks: [],
  },
  {
    key: 'wimbo',
    name: 'Wimbo',
    topic: 'Music',
    word: 'Swahili: song',
    color: '#ff9ec4',
    lead: 'The ground here settles into the shape of whatever is playing. Click the globe to play it.',
    facts: [
      ['On repeat right now', ''],
      ['Favourite song of all time', ''],
      ['Artist to see live', ''],
    ],
    marks: [
      { lat: 18, lon: -22, size: 0.4, tint: '#ff9ec4' },
      { lat: -20, lon: 26, size: 0.36, tint: '#c79bff' },
    ],
  },
  {
    key: 'taith',
    name: 'Taith',
    topic: 'Travel',
    word: 'Welsh: journey',
    color: '#8fe3b0',
    lead: 'Every light is a stop, and the lines are the ways between them.',
    facts: [
      ['Favourite place so far', ''],
      ['Best trip', ''],
      ['Next on the list', ''],
    ],
    marks: [
      { lat: 26, lon: -34, size: 0.3, tint: '#ffe0a0' },
      { lat: 4, lon: -6, size: 0.3, tint: '#ffe0a0' },
      { lat: 34, lon: 24, size: 0.3, tint: '#ffe0a0' },
      { lat: -24, lon: 34, size: 0.3, tint: '#ffe0a0' },
      { lat: -30, lon: -26, size: 0.3, tint: '#ffe0a0' },
    ],
  },
  {
    key: 'eiga',
    name: 'Eiga',
    topic: 'Films',
    word: 'Japanese, 映画: film',
    color: '#ffd59a',
    lead: 'A silver world with a reel of film for a ring. It never stops running.',
    facts: [
      ['Favourite film', ''],
      ['The one I have watched the most', ''],
      ['Favourite director', ''],
    ],
    marks: [
      { lat: 16, lon: -18, size: 0.36, tint: '#ffe9c8' },
      { lat: -18, lon: 28, size: 0.3, tint: '#ffe9c8' },
    ],
  },
];

/** The notes of Wimbo, from its south pole to its north. */
export const SCALE = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74];
export const FAR_SKY = { turn: [1.9, -0.9, 0.7] as Triple, tint: [0.84, 0.92, 1.28] as Triple };
