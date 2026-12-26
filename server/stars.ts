// Visitor stars: the whole back end. It takes a web Request and gives a web Response, so the same code runs in
// Vite while developing and on any host that speaks those, such as Cloudflare Workers. Only the store changes.
//
//   GET  /api/stars            the approved stars
//   POST /api/stars            leave one: { name, message }. It waits for approval.
//   GET  /api/stars/all        every star, waiting ones too      (needs the key)
//   POST /api/stars/<id>       { action: 'approve' | 'remove' }  (needs the key)

export interface Star {
  id: string;
  name: string;
  message: string;
  /** When it was left, as an ISO date. */
  at: string;
  approved: boolean;
}
export interface Store {
  all(): Promise<Star[]>;
  put(star: Star): Promise<void>;
  remove(id: string): Promise<void>;
}
interface Options {
  store: Store;
  /** The secret that opens the approval page. Without one, nobody can approve anything. */
  key: string | undefined;
}

export const LIMITS = { name: 40, message: 140 };
const MOST_WAITING = 300, // so that a flood can't fill the disk
  MOST_SHOWN = 500,
  MOST_AN_HOUR = 5,
  MOST_BYTES = 4096;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
const no = (status: number, error: string) => json({ error }, status);

/** One line of ordinary text: no control or invisible formatting characters, and no runs of spaces. */
const clean = (value: unknown) =>
  typeof value === 'string'
    ? value
        .normalize('NFC')
        .replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ')
        .replace(/[\u202a-\u202e\u2066-\u2069\u200b\u2060\ufeff]/g, '')
        .trim()
    : '';

/** Compares digests, so the time it takes says nothing about how much of the key was right. */
async function same(a: string, b: string) {
  const digest = async (s: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((off, v, i) => off | (v ^ y[i]), 0) === 0;
}

async function read(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > MOST_BYTES) return null;
  try {
    const body: unknown = JSON.parse(text);
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function starsApi({ store, key }: Options) {
  const recent = new Map<string, number[]>(); // when each address last left a star; kept in memory only
  const tooMany = (who: string) => {
    const hourAgo = Date.now() - 3_600_000;
    for (const [k, times] of recent) if (times.at(-1)! < hourAgo) recent.delete(k);
    const times = (recent.get(who) ?? []).filter((t) => t > hourAgo);
    if (times.length >= MOST_AN_HOUR) return true;
    recent.set(who, [...times, Date.now()]);
    return false;
  };
  const isOwner = async (request: Request) => {
    const given = request.headers.get('authorization')?.replace(/^Bearer /, '');
    return !!key && !!given && same(given, key);
  };

  /** `who` is the visitor's address. Returns null for a path that is not ours. */
  return async function handle(request: Request, who: string): Promise<Response | null> {
    const [, rest] = new URL(request.url).pathname.match(/^\/api\/stars(?:\/([\w-]+))?\/?$/) ?? [null, null],
      { method } = request;
    if (rest === null) return null;

    if (!rest && method === 'GET') {
      const shown = (await store.all()).filter((s) => s.approved).slice(-MOST_SHOWN);
      return json({ stars: shown.map(({ id, name, message, at }) => ({ id, name, message, at })) });
    }
    if (!rest && method === 'POST') {
      const body = await read(request);
      if (!body) return no(400, 'That could not be read.');
      const name = clean(body.name),
        message = clean(body.message);
      if (!name || !message) return no(400, 'A star needs a name and a message.');
      if ([...name].length > LIMITS.name || [...message].length > LIMITS.message) return no(400, 'That is too long.');
      const star: Star = { id: crypto.randomUUID(), name, message, at: new Date().toISOString(), approved: false };
      if (body.website) return json({ id: star.id }, 201); // a field people can't see, so only a bot fills it in
      if (tooMany(who)) return no(429, 'That is a lot of stars. Try again in an hour.');
      if ((await store.all()).filter((s) => !s.approved).length >= MOST_WAITING)
        return no(503, 'Too many stars are waiting. Try again another day.');
      await store.put(star);
      return json({ id: star.id }, 201);
    }
    if (!rest) return no(405, 'Not allowed.');

    if (!(await isOwner(request))) return no(401, 'That key is not right.');
    if (rest === 'all' && method === 'GET') return json({ stars: await store.all() });
    if (method !== 'POST') return no(405, 'Not allowed.');
    const star = (await store.all()).find((s) => s.id === rest),
      action = (await read(request))?.action;
    if (!star) return no(404, 'There is no such star.');
    if (action === 'approve') await store.put({ ...star, approved: true });
    else if (action === 'remove') await store.remove(star.id);
    else return no(400, 'Approve or remove?');
    return json({ ok: true });
  };
}
