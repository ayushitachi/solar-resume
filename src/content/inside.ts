/** What is inside the black hole: a note for each world and one true line about the work there. */
export const STRINGS: Record<string, { note: number; line: string }> = {
  yachay: { note: 50, line: 'Yachay: four years of Computer Science, 8.54 CGPA.' },
  taito: { note: 57, line: 'Taito: Next.js, React, TypeScript and everything that holds them up.' },
  shigoto: { note: 62, line: 'Shigoto: 100K+ people use PocketPills every day.' },
  afrek: { note: 65, line: 'Afrek: $1M a month in ad spend, on tracking built from scratch.' },
  srishti: { note: 69, line: 'Srishti: Droplet, a whole machine in a browser tab.' },
  korero: { note: 74, line: 'Kōrero: ayushc010@gmail.com. Say hello.' },
};

/** What the page says as the beings in there wake, sing and answer. */
export const STORY = {
  arrive: 'You found every world',
  play: 'Each one left a string in here. Run across them to play, or press 1 to 6.',
  playTouch: 'Each one left a string in here. Run a finger across them to play.',
  first: 'Something heard you',
  awake: (n: number, all: number) => (n === all ? 'All of them are awake' : `${n} of ${all} are awake`),
  sing: 'They are singing the way you came',
  answer: 'Play it back to them',
  follow: 'Follow the string that glows.',
  open: 'Now they know your song',
  echo: 'Whatever you play, they will sing it back.',
};
