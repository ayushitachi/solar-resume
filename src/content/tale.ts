// The missing song: one mystery that runs through every world.
//
// Long ago one song held the worlds together. The Tuners raised the pillars on Afrek and hung a string for each world inside
// the black hole. Then the song stopped, and each world lost its note. A chapter is one world getting its note back.
//
// Three rules for every line here. If the world can show it, nobody says it. A line says what is wrong, gives a clue or
// answers what the visitor did. What really happened in Ayush's life comes last, once the chapter is over.

/** What someone says before the visitor has done anything, and then after each step. */
type Says = [before: string, ...after: string[]];

export interface ChapterText {
  /** The place where it begins. */
  start: string;
  title: string;
  /** Shown above the world, to draw the visitor down. */
  call: string;
  go: string;
  /** For each step still to be done: said when the visitor has been getting nowhere for a while. */
  nudge: string[];
  /** Said once, where there is something to be done. */
  act: string;
  /** What people say until the chapter is over. After that they say what is in worlds.ts. */
  folk: Record<string, Says>;
  done: string;
  /** What goes in the log. */
  clue: string;
  truth: string;
}

export const CHAPTERS: Record<string, ChapterText> = {
  afrek: {
    start: 'signals',
    title: 'The lost caravans',
    call: 'Four caravans went out past the first pillar and never arrived.',
    go: 'Go to the first pillar',
    nudge: [
      'The tracks go on past the first pillar, to the right.',
      'New tracks lead away from the second pillar, to the left.',
    ],
    act: 'Something hums under the sand. Follow the notes.',
    folk: {
      Sigrún: [
        'Four caravans went past this pillar. I can tell you when. I can’t tell you where.',
        'The second pillar is lit. I haven’t seen that since they left.',
      ],
      Katla: [
        'It went dark the night the song stopped. Caravans steer by the light, and they had nothing to steer by.',
        'So it was only buried. More tracks go on from here. See where they stop.',
      ],
      Björn: [
        'I watch this pillar every night. Nothing yet.',
        'The second one is burning! Then this one can’t be far behind.',
      ],
      Freyja: [
        'Travellers used to come down both of these roads. Ask Sigrún, by the first pillar. She counted them out.',
      ],
      Ari: ['No light on the road, so nobody on the road. I keep the gate open anyway.'],
      Hekla: ['This crack used to hum. It stopped on the same night as the song.'],
      Jökull: ['I would carry a call for help, if I knew who to carry it to.'],
    },
    done: 'Afrek has its note back',
    clue: 'A crane pilot told Björn that the lamps on Shigoto went out the same way.',
    truth:
      'Ayush built ad tracking from scratch at PocketPills. Before it, $1M a month in ads went out and nobody could see where it led.',
  },
};

export const JOURNAL = {
  title: 'The missing song',
  question: 'Still unanswered: who is sending the signal?',
  /** Before the signal has been heard, and before the first note is found. */
  silent: 'Nothing yet. Listen for a signal while you look at the whole system.',
  begin: 'The signal said to start where the light goes out, on Afrek.',
  notes: (n: number, all: number) => `${n} of ${all} notes found`,
  rest: 'The other worlds are still silent.',
  clue: 'Clue',
  truth: 'What really happened',
};

/** What the signal says, by how many notes have been found. */
export const SIGNAL = {
  first: 'The song has stopped. If you can hear this, start where the light goes out. Start on Afrek.',
  later: 'One note. I remember that one. Please keep going.',
};
