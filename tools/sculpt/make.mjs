// Sculpts every model and writes it to public/models. Run it with: npm run sculpt
// Each world lists its own in worlds/<its key>.mjs. Give names to make only those: npm run sculpt -- explorer
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pack, sculpt } from './clay.mjs';

const only = process.argv.slice(2),
  to = new URL('../../public/models/', import.meta.url),
  here = new URL('./worlds/', import.meta.url),
  models = {};
for (const file of readdirSync(here).sort())
  for (const [name, model] of Object.entries((await import(new URL(file, here))).models)) {
    if (models[name]) throw new Error(`Two models are called ${name}`);
    models[name] = model;
  }
mkdirSync(to, { recursive: true });
for (const [name, [parts, room, fine, light, finish]] of Object.entries(models)) {
  if (only.length && !only.includes(name)) continue;
  for (const [end, cell] of [
    ['', fine],
    ['-light', light],
  ]) {
    const m = sculpt(parts, { ...room, cell });
    finish?.(m);
    const file = gzipSync(pack(m), { level: 9 });
    writeFileSync(new URL(`${name}${end}.clay`, to), file);
    console.log(
      `${name}${end}: ${m.count} points, ${m.index.length / 3} triangles, ${(file.length / 1024).toFixed(0)} KB`,
    );
  }
}
