// Things that happen now and then, to whoever is there to see them.
export type EventName = 'supernova' | 'whale' | 'signal';

export const EVENTS: Record<EventName, string> = {
  supernova: 'A star has just died, a long way from here.',
  whale: 'Something very old is passing through. Watch.',
  signal: 'A signal, very faint. Someone is out there.',
};

/** What a lost signal says once it is tuned in. All of it is true. */
export const SIGNALS = [
  'Moved a site with 100K+ daily users from Angular to Next.js.',
  'Found a bug in the Mixpanel SDK, and told them about it.',
  'Built 26K+ pages before anyone asked for them.',
  'Cut video load time by 70%.',
  'If you can read this, say hello: ayushc010@gmail.com',
];
