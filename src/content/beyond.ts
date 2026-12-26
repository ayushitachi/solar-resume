// The second system, on the far side of the black hole: life away from work.
//
// Each fact is a label and an answer, in Ayush's own words or close to them. One with an empty answer is left out.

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
    lead: 'The star of the second system. This side is for life away from work: music, travel and films.',
    facts: [['Where home is', '']],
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
      ['Favourite song right now', 'Hotel California, by the Eagles'],
      ['I listen to', 'A lot of jazz'],
      ['I play', 'Piano and guitar, for the past 6 or 7 years'],
      ['Favourite artist', ''],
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
      ['I have been to', 'Indonesia'],
      ['I have tried', 'Scuba diving'],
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
      ['Favourite kind', 'Science fiction'],
      ['Favourite director', 'Christopher Nolan'],
      ['Lately', 'The Dune trilogy'],
      ['Long stories', 'Game of Thrones and The Lord of the Rings'],
      ['I also like', 'Critically acclaimed films'],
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
