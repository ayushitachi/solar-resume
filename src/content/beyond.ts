// The second system, on the far side of the wormhole. Its worlds are drafts: places to explore, with nothing to read about
// Ayush on them. Keep it that way, and put anything about real work in worlds.ts.

import type { Triple, World } from '../types';

/** A light on a globe that is only for show. Places are the ones to land on. */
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
    topic: 'The other sun',
    word: 'Hindi, घर: home',
    color: '#b9c4ff',
    lead: 'A hotter, bluer star than the one you came from. Three worlds go round it, and nobody has written a word about them yet.',
    marks: [],
  },
  {
    key: 'wimbo',
    name: 'Wimbo',
    topic: 'The singing plain',
    word: 'Swahili: song',
    color: '#ff9ec4',
    lead: 'The ground here has settled into the shape of a sound. Click the globe to play it, or land and ride a record across it.',
    marks: [],
    places: [
      {
        key: 'strings',
        name: 'The string stages',
        kind: 'Where the ridges are highest',
        lat: 18,
        lon: -22,
        size: 0.4,
        tint: '#ff9ec4',
        lead: 'Two instruments as tall as hills, with a town of drums between them.',
        folk: [],
        spots: [
          { name: 'The spiral piano', text: 'Its keys climb in a spiral, so the high notes are a walk away.' },
          {
            name: 'The great guitar',
            text: 'The ridges run right up to its stage. Ride across them slowly and listen.',
          },
        ],
      },
      {
        key: 'road',
        name: 'The long road',
        kind: 'Lamps across the sand',
        lat: -20,
        lon: 26,
        size: 0.36,
        tint: '#ffb070',
        lead: 'A road with a lamp every few steps, and a lit building at the far end of it.',
        folk: [],
        spots: [
          { name: 'The horn', text: 'Smaller ones come up wild in the sand all around it.' },
          { name: 'The hotel', text: 'You see its lights long before you see the building.' },
        ],
      },
    ],
  },
  {
    key: 'taith',
    name: 'Taith',
    topic: 'The coral sea',
    word: 'Welsh: journey',
    color: '#8fe3b0',
    lead: 'The lights are stops, and the lines are the ways between them. Land, and you are at the bottom of a warm sea.',
    marks: [
      { lat: 34, lon: 24, size: 0.3, tint: '#ffe0a0' },
      { lat: -24, lon: 34, size: 0.3, tint: '#ffe0a0' },
      { lat: -30, lon: -26, size: 0.3, tint: '#ffe0a0' },
    ],
    places: [
      {
        key: 'anchorage',
        name: 'The anchorage',
        kind: 'Under a tall ship',
        lat: 26,
        lon: -34,
        size: 0.3,
        tint: '#ffd08a',
        lead: 'A ship floats far overhead. Its chain comes all the way down to the sand.',
        folk: [],
        spots: [{ name: 'The anchor', text: 'It has lain here so long that the reef has started to claim it.' }],
      },
      {
        key: 'garden',
        name: 'The deep garden',
        kind: 'Where the reef is thickest',
        lat: 4,
        lon: -6,
        size: 0.3,
        tint: '#7fe8d8',
        lead: 'Coral on every rock, and turtles that take no notice of you.',
        folk: [],
        spots: [
          { name: 'The great helmet', text: 'As big as a house, with one round window that looks out over the reef.' },
        ],
      },
    ],
  },
  {
    key: 'eiga',
    name: 'Eiga',
    topic: 'The silver plain',
    word: 'Japanese, 映画: film',
    color: '#ffd59a',
    lead: 'A silver world with a reel of film for a ring. Down on the ground, the only colour comes from the screens.',
    marks: [],
    places: [
      {
        key: 'night-screens',
        name: 'The night screens',
        kind: 'Two films, always on',
        lat: 16,
        lon: -18,
        size: 0.36,
        tint: '#ffb060',
        lead: 'Rows of seats under a black sky, and two screens that never go dark.',
        folk: [],
        spots: [
          { name: 'The dark star', text: 'A small ship goes round the edge of the dark, again and again.' },
          { name: 'The dunes', text: 'Watch the crest of the last dune. Something moves under it.' },
        ],
      },
      {
        key: 'far-screens',
        name: 'The far screens',
        kind: 'Snow and mountains',
        lat: -18,
        lon: 28,
        size: 0.3,
        tint: '#8ac0ff',
        lead: 'Two colder films, further out on the plain.',
        folk: [],
        spots: [
          { name: 'The winter', text: 'It never stops snowing in there.' },
          { name: 'The long walk', text: 'A few small figures on a ridge, and a burning mountain far behind them.' },
        ],
      },
    ],
  },
];

/** The notes of Wimbo, from its south pole to its north. */
export const SCALE = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74];
export const FAR_SKY = { turn: [1.9, -0.9, 0.7] as Triple, tint: [0.84, 0.92, 1.28] as Triple };
