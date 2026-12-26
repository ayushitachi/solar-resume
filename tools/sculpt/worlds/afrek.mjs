// Everyone and everything sculpted for Afrek.
import { cord } from '../clay.mjs';
import { aerial, cairn, camel, drover, explorer, hearth, nomad, saddle, tent, tentRopes } from '../figures.mjs';
import { beast, body } from '../rooms.mjs';

const stones = { lo: [-0.6, -0.12, -0.6], hi: [0.6, 1.3, 0.6] };
/** name: the shapes, the space they fill, the size of the smallest detail in the full and the light version, and what to add last. */
export const models = {
  explorer: [explorer(), body, 0.0076, 0.0125, aerial],
  nomad: [nomad(), body, 0.0125, 0.021],
  drover: [drover(), body, 0.0125, 0.021],
  camel: [camel(false), beast, 0.02, 0.034],
  pack: [camel(true), beast, 0.02, 0.034],
  saddle: [saddle(), { lo: [-1.15, -0.95, -0.85], hi: [1.15, 1.1, 0.85] }, 0.025, 0.04],
  tent: [
    tent(),
    { lo: [-1.35, -0.12, -0.95], hi: [1.35, 1.12, 1.5] },
    0.03,
    0.05,
    (m) => tentRopes.forEach((rope) => cord(m, ...rope)),
  ],
  hearth: [hearth(), { lo: [-0.8, -0.1, -0.8], hi: [0.8, 0.45, 0.8] }, 0.026, 0.045],
  cairn: [cairn(), stones, 0.026, 0.045],
};
