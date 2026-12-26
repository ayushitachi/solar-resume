// The look of each world. Each one lives in a file of its own, so this list never needs to change.
import type { Look } from '../look';
import { look as afrek } from './afrek';
import { look as eiga } from './eiga';
import { look as korero } from './korero';
import { look as shigoto } from './shigoto';
import { look as srishti } from './srishti';
import { look as taith } from './taith';
import { look as taito } from './taito';
import { look as wimbo } from './wimbo';
import { look as yachay } from './yachay';

export const LOOKS: Record<string, Look | null> = {
  shigoto,
  taito,
  srishti,
  afrek,
  yachay,
  korero,
  wimbo,
  taith,
  eiga,
};
