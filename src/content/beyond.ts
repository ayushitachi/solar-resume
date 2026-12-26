// The second system, on the far side of the black hole: life away from work.
//
// Each fact is a label and an answer, in Ayush's own words or close to them. One with an empty answer is left out.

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
    lead: 'The ground here settles into the shape of whatever is playing. Click the globe to play it, or land and ride a record across it.',
    facts: [
      ['Favourite song right now', 'Hotel California, by the Eagles'],
      ['I listen to', 'A lot of jazz'],
      ['I play', 'Piano and guitar, for the past 6 or 7 years'],
      ['Favourite artist', ''],
    ],
    marks: [],
    places: [
      {
        key: 'instruments',
        name: 'Piano and guitar',
        kind: 'What I play',
        lat: 18,
        lon: -22,
        size: 0.4,
        tint: '#ff9ec4',
        lead: 'I have played piano and guitar for the past 6 or 7 years.',
        folk: [
          {
            name: 'Zuri',
            at: 0,
            role: 'piano tuner',
            says: 'Six or seven years of piano, and guitar as well. I keep the big one here in tune.',
          },
          {
            name: 'Baraka',
            at: 1,
            role: 'string winder',
            says: 'Ride over the ridges and listen. The higher the ground, the higher the note.',
          },
        ],
        spots: [
          {
            name: 'The piano',
            text: 'I have played piano for the past 6 or 7 years. Here the keys climb like a staircase.',
          },
          { name: 'The guitar', text: 'The other instrument I play, and for just as long.' },
        ],
      },
      {
        key: 'listening',
        name: 'On repeat',
        kind: 'What I listen to',
        lat: -20,
        lon: 26,
        size: 0.36,
        tint: '#ffb070',
        lead: 'A lot of jazz. Right now, my favourite song is Hotel California by the Eagles.',
        folk: [
          {
            name: 'Neema',
            at: 0,
            role: 'horn player',
            says: 'Ayush listens to a lot of jazz, so this horn is never quiet for long.',
          },
          {
            name: 'Jabali',
            at: 1,
            role: 'hotel porter',
            says: 'Hotel California, by the Eagles. It is the favourite right now, so we keep every light on.',
          },
        ],
        spots: [
          { name: 'The horn', text: 'I listen to a lot of jazz.' },
          {
            name: 'The hotel',
            text: 'My favourite song right now is Hotel California, by the Eagles. This hotel is for that one.',
          },
        ],
      },
    ],
  },
  {
    key: 'taith',
    name: 'Taith',
    topic: 'Travel',
    word: 'Welsh: journey',
    color: '#8fe3b0',
    lead: 'Every light is a stop, and the lines are the ways between them. Land, and you are at the bottom of a warm sea.',
    facts: [
      ['I have been to', 'Indonesia'],
      ['I have tried', 'Scuba diving'],
    ],
    marks: [
      { lat: 34, lon: 24, size: 0.3, tint: '#ffe0a0' },
      { lat: -24, lon: 34, size: 0.3, tint: '#ffe0a0' },
      { lat: -30, lon: -26, size: 0.3, tint: '#ffe0a0' },
    ],
    places: [
      {
        key: 'indonesia',
        name: 'Indonesia',
        kind: 'A trip I made',
        lat: 26,
        lon: -34,
        size: 0.3,
        tint: '#ffd08a',
        lead: 'I have made a trip to Indonesia, a country of more than 17,000 islands.',
        folk: [
          {
            name: 'Gwen',
            role: 'anchor keeper',
            says: 'Ayush has been to Indonesia. The ship up there is for that trip. Follow the lamps and you will find it.',
          },
        ],
        spots: [
          {
            name: 'The anchor',
            text: 'I have been to Indonesia. A two-masted ship waits at the top of the chain, as tall ships still do among its islands.',
          },
        ],
      },
      {
        key: 'diving',
        name: 'Scuba diving',
        kind: 'Something I tried',
        lat: 4,
        lon: -6,
        size: 0.3,
        tint: '#7fe8d8',
        lead: 'I have done scuba diving, so this whole world is under water.',
        folk: [
          {
            name: 'Emrys',
            role: 'helmet polisher',
            says: 'Ayush has tried scuba diving. We liked that so much that we moved down here.',
          },
        ],
        spots: [
          {
            name: 'The great helmet',
            text: 'I have tried scuba diving. The kit has become a good deal lighter since this was made.',
          },
        ],
      },
    ],
  },
  {
    key: 'eiga',
    name: 'Eiga',
    topic: 'Films',
    word: 'Japanese, 映画: film',
    color: '#ffd59a',
    lead: 'A silver world with a reel of film for a ring. It never stops running. Down on the ground, the only colour comes from the screens.',
    facts: [
      ['Favourite kind', 'Science fiction'],
      ['Favourite director', 'Christopher Nolan'],
      ['Lately', 'The Dune trilogy'],
      ['Long stories', 'Game of Thrones and The Lord of the Rings'],
      ['I also like', 'Critically acclaimed films'],
    ],
    marks: [],
    places: [
      {
        key: 'science-fiction',
        name: 'Science fiction',
        kind: 'My favourite kind',
        lat: 16,
        lon: -18,
        size: 0.36,
        tint: '#ffb060',
        lead: 'Science fiction is my favourite kind of film.',
        folk: [
          {
            name: 'Hikari',
            at: 0,
            role: 'projectionist',
            says: 'Christopher Nolan is the favourite director here. Everyone stays for the black hole.',
          },
          {
            name: 'Takumi',
            at: 1,
            role: 'usher',
            says: 'The Dune trilogy is the latest favourite. Mind the sand on the seats.',
          },
        ],
        spots: [
          { name: 'Christopher Nolan', text: 'My favourite films are the ones Christopher Nolan makes.' },
          { name: 'The Dune trilogy', text: 'The latest favourite.' },
        ],
      },
      {
        key: 'long-stories',
        name: 'Long stories',
        kind: 'Worlds to stay in',
        lat: -18,
        lon: 28,
        size: 0.3,
        tint: '#8ac0ff',
        lead: 'I also like Game of Thrones, The Lord of the Rings and critically acclaimed films.',
        folk: [
          { name: 'Aoi', at: 0, role: 'ticket seller', says: 'This one is Game of Thrones. Bring a coat.' },
          {
            name: 'Haruto',
            at: 1,
            role: 'film critic',
            says: 'The Lord of the Rings, and anything the critics love. That keeps me in work.',
          },
        ],
        spots: [
          {
            name: 'Game of Thrones',
            text: 'I like Game of Thrones. The dragon you came on had to come from somewhere.',
          },
          {
            name: 'The Lord of the Rings',
            text: 'I like The Lord of the Rings, and critically acclaimed films in general.',
          },
        ],
      },
    ],
  },
];

/** The notes of Wimbo, from its south pole to its north. */
export const SCALE = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74];
export const FAR_SKY = { turn: [1.9, -0.9, 0.7] as Triple, tint: [0.84, 0.92, 1.28] as Triple };
