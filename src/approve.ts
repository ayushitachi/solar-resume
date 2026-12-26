// The page where Ayush approves visitor stars. The key stays in this tab and is only ever sent to this site.
interface Star {
  id: string;
  name: string;
  message: string;
  at: string;
  approved: boolean;
}
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let key = decodeURIComponent(location.hash.slice(1));
if (key) history.replaceState(null, '', location.pathname); // keeps it out of the history and of screenshots

async function ask(path: string, action?: string) {
  const answer = await fetch(`./api/stars/${path}`, {
    method: action ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: action && JSON.stringify({ action }),
  });
  const body = await answer.json();
  if (!answer.ok) throw new Error(body.error);
  return body;
}
function row(star: Star) {
  const li = document.createElement('li'),
    name = document.createElement('strong'),
    when = document.createElement('time'),
    words = document.createElement('p');
  name.textContent = star.name;
  when.textContent = ` ${new Date(star.at).toLocaleString()}`;
  words.textContent = star.message;
  li.append(name, when, words);
  const act = (text: string, action: string, cls = '') => {
    const b = document.createElement('button');
    b.textContent = text;
    b.className = cls;
    b.setAttribute('aria-label', `${text} the star from ${star.name}`);
    b.addEventListener('click', () => {
      b.disabled = true;
      ask(star.id, action).then(show, fail);
    });
    li.append(b);
  };
  if (!star.approved) act('Approve', 'approve', 'yes');
  act('Remove', 'remove');
  return li;
}
const fail = (error: unknown) => {
  $('note').textContent = error instanceof Error ? error.message : 'Something went wrong.';
};
async function show() {
  const { stars } = (await ask('all')) as { stars: Star[] },
    waiting = stars.filter((s) => !s.approved),
    shown = stars.filter((s) => s.approved).reverse();
  $('open').hidden = true;
  $('lists').hidden = false;
  $('note').textContent = waiting.length ? `${waiting.length} waiting.` : 'Nothing is waiting.';
  $('waiting').replaceChildren(...waiting.map(row));
  $('shown').replaceChildren(...shown.map(row));
}
$('open').addEventListener('submit', (e) => {
  e.preventDefault();
  key = $<HTMLInputElement>('key').value;
  show().catch(fail);
});
if (key) show().catch(fail);
