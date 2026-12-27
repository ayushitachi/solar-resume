// The site on Cloudflare Workers. Cloudflare answers every file in dist/ by itself and only asks this for the rest.
// It has to stay even though it does so little: a deploy with no script would not carry the Worker's secrets along.
export default {
  fetch: () => new Response('There is nothing here.', { status: 404 }),
};
