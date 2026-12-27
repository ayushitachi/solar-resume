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
          },
          {
            name: 'Baraka',
            at: 1,
            role: 'string winder',
          },
        ],
        spots: [
          {
            name: 'The piano',
            story: {
              tale: 'The keys on this stage climb in a spiral, so whoever wants the high notes has to walk for them. Zuri tunes it. Zuri says you can hear how long someone has played by what they do on the low steps, where nobody is showing off. Six years, Zuri guessed, the first time Ayush sat down here. Perhaps seven.',
              work: 'I have played piano for the past 6 or 7 years, so this system had to have one in it. The music you hear was written for this page and is played by code, on recordings of a real grand piano. It comes in four layers that always run in step: air, drums, chant and piano. Where you are decides how much of each you hear. The drums come up when you fly the ship, and the piano comes forward near the Sun.',
              steps: [
                ['One piece', 'Written for this page.'],
                ['Four layers', 'Air, drums, chant and piano.'],
                ['Kept in step', 'They loop together, to the beat.'],
                ['Mixed by place', 'Each world has its own balance.'],
              ],
              links: [['Read the score', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/sound.ts']],
            },
          },
          {
            name: 'The guitar',
            story: {
              tale: 'Baraka winds strings, and will tell you that a string knows nothing about music. You pull it, let go, and it spends the rest of its life trying to lie still again. All the beauty is in how it fails to. Then Baraka points at the ridges you rode in over, and asks you to go back across them slowly, and listen to the ground do the same.',
              work: 'Guitar is the other instrument I play, and for just as long. The strings you hear on this world aren’t recordings. Each is worked out by the Karplus and Strong method: take a very short burst of noise, repeat it, and average neighbouring samples each time round. The harsh part dies away first, just as it does on a real string, and what is left is a clear note. As you cross the ridges, the height of the ground picks which one.',
              steps: [
                ['A burst of noise', 'As long as one wave of the note.'],
                ['Repeat it', 'That sets the pitch.'],
                ['Average it', 'Each round is a little softer.'],
                ['A plucked string', 'Higher ground, higher note.'],
              ],
              links: [
                [
                  'Read how a string is made',
                  'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/sound.ts',
                ],
              ],
            },
          },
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
          },
          {
            name: 'Jabali',
            at: 1,
            role: 'hotel porter',
          },
        ],
        spots: [
          {
            name: 'The horn',
            story: {
              tale: 'This horn wasn’t brought here. It grew, and smaller ones come up wild in the sand around it. Neema plays it at dusk, and never the same way twice. Someone once asked Neema for the tune from the night before. Neema thought about it honestly, and said that it had been a very good tune, and that it was last night’s.',
              work: 'I listen to a lot of jazz. The land under this horn plays along in its own way. Scatter sand on a metal plate and make the plate ring, and the sand gathers along the lines that stay still. Ernst Chladni drew those patterns in the 1780s. The hills here follow the same kind of sum: where the pattern is close to zero, the sand piles up into a ridge. So you are riding across the picture of a sound.',
              steps: [
                ['A ringing plate', 'Shakes everywhere but on some lines.'],
                ['Those lines', 'Are where the pattern is zero.'],
                ['Sand gathers', 'And becomes a ridge.'],
                ['You ride over it', 'And it plays.'],
              ],
              links: [['Read the land', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/song.ts']],
            },
          },
          {
            name: 'The hotel',
            story: {
              tale: 'You see the lights long before you see the building, away at the end of a road through the sand, and by then you have been driving for hours. Jabali is the porter. Every lamp has to be lit before dark, because someone is always on that road. People ask Jabali how long guests usually stay. Jabali carries the bags in, and doesn’t answer.',
              work: 'My favourite song right now is Hotel California, by the Eagles, so I built the hotel. It is an old mission-style building with an arcade, two bell towers, tiled roofs and a light in every window. No model was downloaded for it. A program cuts each wall from a flat shape with arches in it, sets glass back in the openings, and lays the roofs on top, and the graphics card gives the parts their plaster, tile and brass.',
              steps: [
                ['Draw a wall', 'A flat shape, with arches cut out.'],
                ['Give it depth', 'And set glass back in the holes.'],
                ['Lay the roofs', 'Tiles, towers and bells.'],
                ['Light it all', 'Every window, before dark.'],
              ],
              links: [['Read the hotel', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/props.ts']],
            },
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
          },
        ],
        spots: [
          {
            name: 'The anchor',
            story: {
              tale: 'Gwen looks after the anchor, which has lain here so long that the reef has started to claim it. Follow the chain with your eyes. It goes up, link after link, into the light, and at the top there is a ship that has come a long way. Gwen has never been aboard. An anchor, Gwen says, is the only part of a journey that ever really sees the place.',
              work: 'I have been to Indonesia, a country of more than 17,000 islands, where tall wooden ships still sail. This one is for that trip, and you see it the way a diver would. The light on the sand is worked out, not painted. A program takes a picture of the waves, bends rays of sunlight through it, and counts where they land. Where many arrive together you get the bright moving lines that you see on the floor of any warm sea.',
              steps: [
                ['Waves', 'One picture of the surface.'],
                ['Bend the light', 'A ray for each point of it.'],
                ['Count it', 'Where the rays land together.'],
                ['Bright lines', 'That move over the sand.'],
              ],
              links: [
                ['Read the lagoon', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/lagoon.ts'],
              ],
            },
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
          },
        ],
        spots: [
          {
            name: 'The great helmet',
            story: {
              tale: 'Nobody remembers who wore it. It was here first, as big as a house, looking out over the reef through one round window. Emrys polishes the glass each morning. When strangers ask what it is for, Emrys takes them to the window and turns them round, so that they are looking out. That is what it is for. The first time, everybody goes quiet.',
              work: 'I have tried scuba diving, and that is why this whole world is under water. What stays with you is the colour. Water swallows red light first, so the deeper you go, the bluer everything gets. Here sunlight loses its red more than three times as fast as its green and blue on the way down. The reef is thousands of separate things, and only those close enough to be seen through the water are drawn, in full nearby and more simply further off.',
              steps: [
                ['Sunlight', 'White at the surface.'],
                ['Going down', 'Red is lost first.'],
                ['Blue world', 'What a diver sees.'],
                ['Near is sharp', 'Far things are drawn more simply.'],
              ],
              links: [['Read the reef', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/growth.ts']],
            },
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
          },
          {
            name: 'Takumi',
            at: 1,
            role: 'usher',
          },
        ],
        spots: [
          {
            name: 'Christopher Nolan',
            story: {
              tale: 'Hikari has run this projector for longer than the seats have been here. There are nights when it is only Hikari and one other person, away at the end of the fifth row. When the small ship goes round the edge of the dark, neither of them breathes. Hikari has seen it a few thousand times by now, and still can’t say whether the ship is falling or flying.',
              work: 'Science fiction is my favourite kind of film, and the ones I like most are Christopher Nolan’s. This screen isn’t playing a video. It is drawn as you watch, by a program that runs on the graphics card for every point of the picture. It sends a ray out from each point and bends it past a black hole, up to 74 steps at a time, so the far side of the glowing disc shows above the hole and below it. There is a larger one outside, called Nola.',
              steps: [
                ['One ray', 'For each point on the screen.'],
                ['74 small steps', 'Each one bends it a little.'],
                ['It meets the disc', 'And picks up its colour.'],
                ['A film', 'That was never filmed.'],
              ],
              links: [
                ['Read the four films', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/films.ts'],
              ],
            },
          },
          {
            name: 'The Dune trilogy',
            story: {
              tale: 'Takumi shows people to their seats, and has learned to bring a broom. After this film there is always sand in the aisles. Takumi has stopped wondering where it comes from. Watch the crest of the last dune, Takumi whispers, and keep still. The five people up there are keeping still too, and they have a better reason.',
              work: 'The Dune trilogy is my latest favourite. The desert on this screen is a sum that gives a height for any point. To draw it, a ray walks forward from the camera, taking long strides while it is high above the sand and short ones near it, until it goes under. Then a second walk toward the sun finds out whether that spot is in shadow. The worm is only a mound that moves through the same sum. The one you can really ride is on Afrek.',
              steps: [
                ['A height sum', 'Gives the dunes at any point.'],
                ['Walk a ray', 'Until it goes under the sand.'],
                ['Look to the sun', 'Is that spot in shadow?'],
                ['Add a worm', 'A mound that keeps moving.'],
              ],
              links: [
                ['Read the four films', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/films.ts'],
              ],
            },
          },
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
          { name: 'Aoi', at: 0, role: 'ticket seller' },
          {
            name: 'Haruto',
            at: 1,
            role: 'film critic',
          },
        ],
        spots: [
          {
            name: 'Game of Thrones',
            story: {
              tale: 'Aoi sells the tickets, and won’t sell one for this screen to anybody without a coat. It never stops snowing in there. People laugh, and go in, and come out an hour later rubbing their hands, and walk straight past the dragon that carried them here. Then they stop, and turn, and look at it again.',
              work: 'I like Game of Thrones, and the dragon you came on had to come from somewhere. Its body is a model that my own code sculpted, one point at a time. It isn’t a set of stored movements, though. The neck and tail bend by a formula as it steers. The wings are worked out from their bones: an arm, four long fingers, and a skin between them that fills with every beat. When you get off, it lands, folds them and waits.',
              steps: [
                ['A sculpted body', 'Made by code, point by point.'],
                ['Bend the spine', 'Neck and tail follow the turn.'],
                ['Bones of a wing', 'One arm and four fingers.'],
                ['Skin between', 'It fills with each beat.'],
              ],
              links: [
                ['Read the dragon', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/dragon.ts'],
              ],
            },
          },
          {
            name: 'The Lord of the Rings',
            story: {
              tale: 'Haruto is a critic, and has written an unkind word about almost everything ever shown here. This is the screen where Haruto sits without a notebook. Nine people walk along a ridge, very small, with a burning mountain far behind them. They have been walking for as long as the cinema has been open. Haruto has never once complained that it is slow.',
              work: 'I like The Lord of the Rings, and critically acclaimed films in general. Four films play on this world, and drawing them all in every frame would be too much for a laptop. So they share one picture, and only one of them moves on in each frame. Those in sight take turns, and those behind you wait. Four films then cost about as much as one, and the light they throw on the ground and the people is read from the same picture.',
              steps: [
                ['Four films', 'They share one picture.'],
                ['Which are seen?', 'The ones behind you wait.'],
                ['One for a frame', 'The rest take their turn.'],
                ['Light the ground', 'With the same picture.'],
              ],
              links: [
                ['Read the four films', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/films.ts'],
              ],
            },
          },
        ],
      },
    ],
  },
];

/** The notes of Wimbo, from its south pole to its north. */
export const SCALE = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74];
export const FAR_SKY = { turn: [1.9, -0.9, 0.7] as Triple, tint: [0.84, 0.92, 1.28] as Triple };
