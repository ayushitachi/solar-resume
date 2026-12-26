// Keeps stars in D1, Cloudflare's database. It makes its own tables, so there is nothing to set up by hand.
import type { Star, Store } from './stars.ts';

/** The part of D1 used here. */
interface Statement {
  bind(...values: (string | number)[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface D1 {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
}

type Row = Omit<Star, 'approved'> & { approved: number };

/** `salt` is mixed into each visitor's address before it is stored, so the addresses can't be read back. */
export function d1Store(db: D1, salt: string): Store {
  let made: Promise<unknown> | null = null;
  const ready = () =>
    (made ||= db
      .batch([
        db.prepare(
          'CREATE TABLE IF NOT EXISTS stars (id TEXT PRIMARY KEY, name TEXT NOT NULL, message TEXT NOT NULL, at TEXT NOT NULL, approved INTEGER NOT NULL)',
        ),
        db.prepare('CREATE TABLE IF NOT EXISTS visits (who TEXT NOT NULL, at INTEGER NOT NULL)'),
        db.prepare('CREATE INDEX IF NOT EXISTS visits_who ON visits (who, at)'),
      ])
      .catch((error) => {
        made = null; // so that the next visitor tries again
        throw error;
      }));
  const scramble = async (who: string) => {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${who}`));
    return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
  };
  return {
    async all() {
      await ready();
      const { results } = await db.prepare('SELECT * FROM stars ORDER BY at').all<Row>();
      return results.map((s) => ({ ...s, approved: !!s.approved }));
    },
    async put({ id, name, message, at, approved }) {
      await ready();
      await db
        .prepare(
          'INSERT INTO stars (id, name, message, at, approved) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET approved = excluded.approved',
        )
        .bind(id, name, message, at, Number(approved))
        .run();
    },
    async remove(id) {
      await ready();
      await db.prepare('DELETE FROM stars WHERE id = ?').bind(id).run();
    },
    async allow(who, most, since) {
      await ready();
      const name = await scramble(who);
      await db.prepare('DELETE FROM visits WHERE at <= ?').bind(since).run();
      // One statement both counts and adds, so two stars sent at the same moment can't slip past the limit.
      const { meta } = await db
        .prepare('INSERT INTO visits (who, at) SELECT ?, ? WHERE (SELECT COUNT(*) FROM visits WHERE who = ?) < ?')
        .bind(name, Date.now(), name, most)
        .run();
      return meta.changes > 0;
    },
  };
}
