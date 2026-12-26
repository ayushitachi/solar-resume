// The site on Cloudflare Workers. Cloudflare answers every file in dist/ by itself and only asks this for the rest.
import { d1Store, type D1 } from './d1-store.ts';
import { starsApi } from './stars.ts';

interface Env {
  DB: D1;
  /** A secret, set in Cloudflare. Until it is there, stars can be left but nobody can approve them. */
  STARS_KEY?: string;
}

/** One home connection has a whole /64 of IPv6 addresses, so those count as one visitor. */
const visitor = (address: string) => {
  if (!address.includes(':')) return address;
  const [head, tail] = address.split('::'),
    start = head ? head.split(':') : [],
    end = tail ? tail.split(':') : [],
    gap = tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length);
  return [...start, ...Array<string>(gap).fill('0'), ...end].slice(0, 4).join(':');
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const key = env.STARS_KEY,
      handle = starsApi({ store: d1Store(env.DB, key ?? ''), key });
    try {
      const answer = await handle(request, visitor(request.headers.get('cf-connecting-ip') ?? ''));
      return answer ?? new Response('There is nothing here.', { status: 404 });
    } catch (error) {
      console.error(error);
      return Response.json({ error: 'Something went wrong. Try again later.' }, { status: 500 });
    }
  },
};
