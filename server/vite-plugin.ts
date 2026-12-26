// Runs the visitor stars inside `npm run dev` and `npm run preview`.
import { randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import type { Plugin, PreviewServer, ViteDevServer } from 'vite';
import { fileStore } from './file-store.ts';
import { starsApi } from './stars.ts';

const MOST = 8192;
async function bodyOf(req: IncomingMessage) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > MOST) return null;
    parts.push(part);
  }
  return Buffer.concat(parts);
}

export function visitorStars(): Plugin {
  // STARS_KEY sets a key that stays the same. Otherwise there is a new one each time the server starts.
  const key = process.env.STARS_KEY || randomBytes(12).toString('hex');
  const attach = (server: ViteDevServer | PreviewServer) => {
    const handle = starsApi({ store: fileStore(resolve(server.config.root, '.data/stars.json')), key });
    const answer = async (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => {
      try {
        const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await bodyOf(req);
        if (body === null) {
          res.writeHead(413).end();
          return;
        }
        const headers = new Headers();
        for (const name of ['content-type', 'authorization'])
          if (req.headers[name]) headers.set(name, String(req.headers[name]));
        const request = new Request(new URL(req.url ?? '/', 'http://localhost'), { method: req.method, headers, body }),
          response = await handle(request, req.socket.remoteAddress ?? '');
        if (!response) return next();
        res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
      } catch (error) {
        next(error);
      }
    };
    server.middlewares.use((req, res, next) => {
      if (req.url?.startsWith('/api/stars')) void answer(req, res, next);
      else next();
    });
    const print = server.printUrls.bind(server);
    server.printUrls = () => {
      print();
      const base = server.resolvedUrls?.local[0] ?? '/';
      server.config.logger.info(`  \u279c  Approve visitor stars: ${base}approve.html#${key}`);
    };
  };
  return { name: 'visitor-stars', configureServer: attach, configurePreviewServer: attach };
}
