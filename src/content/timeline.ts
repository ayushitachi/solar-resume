// When each world came to be. Dates come from the resume. "today" is for anything without a date yet:
// it joins at the end of the timeline.

/** A year and month, such as '2023-06', or 'today'. */
export type When = `${number}-${number}` | 'today';

/** How a world grows: from each date on, it is this share of its full size. */
export const BORN: Record<string, [when: When, size: number][]> = {
  sun: [['2020-10', 1]],
  yachay: [['2020-10', 1]],
  shigoto: [
    ['2023-06', 0.45], // FeedAnts, the bay
    ['2024-09', 1], // PocketPills, the lake and its islands
  ],
  afrek: [['today', 1]],
  taito: [['today', 1]],
  srishti: [['2025-10', 1]], // Droplet
  korero: [['today', 1]],
  hole: [['today', 1]],
};

export interface Era {
  when: When;
  /** The name on the track. An era without one still has its own words. */
  stop?: string;
  title: string;
  text: string;
}
export const ERAS: Era[] = [
  {
    when: '2020-10',
    stop: 'University',
    title: 'One small world',
    text: 'I start a Bachelor’s in Computer Science at Medicaps University.',
  },
  {
    when: '2023-06',
    stop: 'FeedAnts',
    title: 'Work begins',
    text: 'FeedAnts takes me on as a full-stack developer trainee, while I am still studying.',
  },
  {
    when: '2024-08',
    title: 'Two endings',
    text: 'I finish at FeedAnts, and graduate with a CGPA of 8.54.',
  },
  {
    when: '2024-09',
    stop: 'PocketPills',
    title: 'The big valley',
    text: 'I join PocketPills, and the world of work grows to its full size.',
  },
  {
    when: '2025-10',
    stop: 'Droplet',
    title: 'Something of my own',
    text: 'I build Droplet, a cloud IDE that gives each user a private machine. The world of projects begins.',
  },
  {
    when: 'today',
    stop: 'Today',
    title: 'The whole system',
    text: 'Skills and achievements join in, each with a world of its own.',
  },
];
