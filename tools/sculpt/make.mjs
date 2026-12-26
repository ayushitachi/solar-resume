// Sculpts every model and writes it to public/models. Run it with: npm run sculpt
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { cord, pack, sculpt } from './clay.mjs';
import { cairn, camel, drover, explorer, hearth, nomad, saddle, tent, tentRopes } from './figures.mjs';

// A leg never pulls on the skin of the other one.
const allow = (bone, x) => {
  if (bone < 3 || bone > 8) return 1;
  const side = bone % 2 ? x : -x;
  return side < -0.004 ? 1e-4 : 0.15 + 0.85 * Math.min(1, Math.max(0, side / 0.03));
};
// Which bone each one grows from.
const PERSON = [0, 0, 1, 0, 0, 3, 4, 5, 6, 1, 1, 9, 10, 0, 0, 1],
  BEAST = [0, 0, 1, 0, 0, 0, 0, 3, 4, 5, 6, 0],
  meet = (tree) => (a, b) =>
    tree[a] === b || tree[b] === a || (tree === PERSON && a > 12 && b > 12 && a < 15 && b < 15);
const body = { allow, kin: meet(PERSON), lo: [-0.27, -0.02, -0.26], hi: [0.27, 1.05, 0.26] },
  beast = { kin: meet(BEAST), lo: [-0.36, -0.03, -0.62], hi: [0.36, 1.45, 1.0] },
  stones = { lo: [-0.6, -0.12, -0.6], hi: [0.6, 1.3, 0.6] };
// name: the shapes, the space they fill, and the size of the smallest detail for the full and the light version.
const models = {
  explorer: [explorer(), body, 0.0076, 0.0125],
  nomad: [nomad(), body, 0.0125, 0.021],
  drover: [drover(), body, 0.0125, 0.021],
  camel: [camel(false), beast, 0.02, 0.034],
  pack: [camel(true), beast, 0.02, 0.034],
  saddle: [saddle(), { lo: [-1.15, -0.95, -0.85], hi: [1.15, 1.1, 0.85] }, 0.025, 0.04],
  tent: [tent(), { lo: [-1.35, -0.12, -0.95], hi: [1.35, 1.12, 1.5] }, 0.03, 0.05],
  hearth: [hearth(), { lo: [-0.8, -0.1, -0.8], hi: [0.8, 0.45, 0.8] }, 0.026, 0.045],
  cairn: [cairn(), stones, 0.026, 0.045],
};
const only = process.argv.slice(2),
  to = new URL('../../public/models/', import.meta.url);
mkdirSync(to, { recursive: true });
for (const [name, [parts, room, fine, light]] of Object.entries(models)) {
  if (only.length && !only.includes(name)) continue;
  for (const [end, cell] of [
    ['', fine],
    ['-light', light],
  ]) {
    const m = sculpt(parts, { ...room, cell });
    if (name === 'explorer') cord(m, [0.052, 0.82, -0.13], [0.058, 1.0, -0.14], 0.0032, 'dark', { bone: 1 });
    if (name === 'tent') for (const rope of tentRopes) cord(m, ...rope);
    const file = gzipSync(pack(m), { level: 9 });
    writeFileSync(new URL(`${name}${end}.clay`, to), file);
    console.log(
      `${name}${end}: ${m.count} points, ${m.index.length / 3} triangles, ${(file.length / 1024).toFixed(0)} KB`,
    );
  }
}
