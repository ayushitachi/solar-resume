// The lost places: three things adrift in open space, found by flying off the usual path or with the scanner.
// Each one tells a piece of real work in full. Facts come from the resume. The places themselves are invented.

import type { Story, World } from '../types';

export interface LostPlace extends World {
  story: Story;
  /** Its call: three notes that answer the scanner, and get clearer as you get closer. */
  call: [number, number, number];
  /** What the pilot's button says beside it. */
  board: string;
  /** What the page says at the moment it is found. */
  moment: string;
}

export const LOST: LostPlace[] = [
  {
    key: 'kapal',
    name: 'Kapal',
    topic: 'Lost place: the big move',
    word: 'Indonesian: ship',
    color: '#ff8d6b',
    call: [50, 57, 62],
    board: 'Board the wreck',
    moment: 'The lights are coming back on.',
    lead: 'An old passenger ship, broken in three and drifting with the rocks. Nobody was lost. Everyone had already moved.',
    story: {
      tale: 'She was a good ship, and full every day. When the new fleet was ready, nobody asked the passengers to get off and wait. They were walked across, deck by deck, while both ships were under way. When the last one had gone, her crew switched off the lights and let her drift out here among the rocks. The three small ships beside her are the new fleet. They still stop by.',
      work: 'PocketPills ran on Angular, and 100K+ people used it every day. I led its move to Next.js, for speed and to give it room to grow. I also built a micro frontend architecture, so Blogs, Drugs and Landing are separate projects. Module Federation lets separately built apps load each other’s code while they run. Turborepo keeps the projects in one repository, and rebuilds only what has changed.',
      steps: [
        ['Move', 'Led the site from Angular to Next.js with 100K+ people using it daily.'],
        ['Split', 'Made Blogs, Drugs and Landing projects of their own.'],
        ['Join', 'Connected them with Module Federation and Turborepo.'],
        ['Share', 'Gave every project one 12-column design system and UI library.'],
      ],
    },
    facts: [['Built with', 'Next.js, Angular, Module Federation, Turborepo']],
  },
  {
    key: 'virta',
    name: 'Virta',
    topic: 'Lost place: the first job',
    word: 'Finnish: a stream, a current',
    color: '#7fd4e0',
    call: [57, 64, 69],
    board: 'Dock at the station',
    moment: 'Something in there is still sending.',
    lead: 'A relay station that once carried video. Its keeper moved on in August 2024, and one lamp was left on.',
    story: {
      tale: 'Every film that crossed this part of space once came through here. The keeper was young, still studying, and learned the work by doing it. No film was ever sent whole. It left the big dish in small pieces, and whoever was watching caught them one by one. Then the keeper got a bigger post further in. One lamp stayed on, in case somebody was still halfway through something.',
      work: 'FeedAnts was my first job, and I joined it in June 2023 while I was still studying. I built its video streaming service with HLS. HLS cuts a video into short segments, each in several qualities, and the player picks the best one the connection can carry at that moment. Uploads work in pieces too: videos are compressed, then sent in chunks. Docker and CI/CD pipelines ship it all.',
      steps: [
        ['Send it down', 'HLS with adaptive quality cut video load time by 70%.'],
        ['Send it up', 'Compression and chunked uploads halved upload time.'],
        ['Ship it', 'Docker and CI/CD halved deployment failures.'],
        ['Speed it up', 'Lazy loading, Suspense and memoization made the site 60% faster.'],
      ],
    },
    facts: [['Built with', 'HLS, React, Docker, CI/CD']],
  },
  {
    key: 'hima',
    name: 'Hima',
    topic: 'Lost place: the frozen pages',
    word: 'Sanskrit, हिम: snow, frost',
    color: '#a9dcff',
    call: [62, 69, 74],
    board: 'Read what the ice holds',
    moment: 'The walls are full of pages.',
    lead: 'A comet too far out to melt. The pages in its walls were frozen before anyone asked for them, and the middle is still warm.',
    story: {
      tale: 'Long ago someone wrote out every page a traveller might ask for, and hung them in the ice so that nobody would have to wait. The comet has carried them ever since. It never comes close enough to the Sun to melt. But the ones who come inside find that the middle is warm, and that the pages nearest to it are still being written, for whoever has just arrived.',
      work: 'At PocketPills I chose how each type of page gets made. The 26K+ drug pages are there to be found through search, so they are generated ahead of time and wait as finished files. Blogs are rendered on the server when someone asks for one. Landing pages use partial prerendering: the fixed part is sent at once, and the live parts follow. This comet works the same way, ice around a warm core.',
      steps: [
        ['Freeze', 'Static generation for 26K+ drug pages.'],
        ['Make fresh', 'Server rendering for the blogs.'],
        ['Do both', 'Partial prerendering for the landing pages.'],
        ['Shorten the way', 'Tuned routing from the Vercel edge to Next.js, which cut infrastructure costs.'],
      ],
    },
    facts: [['Built with', 'Next.js, Vercel']],
  },
];
