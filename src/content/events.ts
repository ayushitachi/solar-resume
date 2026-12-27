// Things that happen now and then, to whoever is there to see them.
export type EventName = 'supernova' | 'whale' | 'signal';

export const EVENTS: Record<EventName, string> = {
  supernova: 'A star has just died, a long way from here.',
  whale: 'Something very old is passing through. Watch.',
  signal: 'A signal, very faint. Someone is out there.',
};
