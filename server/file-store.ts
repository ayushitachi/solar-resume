// Keeps stars in a file on this computer, for working locally.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Star, Store } from './stars.ts';

export function fileStore(path: string): Store {
  const visits = new Map<string, number[]>(); // kept in memory only
  let last: Promise<unknown> = Promise.resolve();
  const all = async (): Promise<Star[]> => {
    try {
      return JSON.parse(await readFile(path, 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error; // a damaged file must not be mistaken for an empty one, and then written over
    }
  };
  /** One change at a time. The file is replaced whole, so a crash can't leave half of it. */
  const change = (f: (stars: Star[]) => Star[]) => {
    const run = last.then(async () => {
      const stars = f(await all());
      await mkdir(dirname(path), { recursive: true });
      await writeFile(`${path}.new`, JSON.stringify(stars, null, 2));
      await rename(`${path}.new`, path);
    });
    last = run.catch(() => {});
    return run;
  };
  return {
    all: () => last.then(all),
    put: (star) =>
      change((stars) =>
        stars.some((s) => s.id === star.id) ? stars.map((s) => (s.id === star.id ? star : s)) : [...stars, star],
      ),
    remove: (id) => change((stars) => stars.filter((s) => s.id !== id)),
    async allow(who, most, since) {
      for (const [k, times] of visits) if (times.at(-1)! <= since) visits.delete(k);
      const times = (visits.get(who) ?? []).filter((t) => t > since);
      if (times.length >= most) return false;
      visits.set(who, [...times, Date.now()]);
      return true;
    },
  };
}
