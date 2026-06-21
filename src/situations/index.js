// Situation registry — maps a situation id to its run() implementation.
// Each situation module exports `id` and `async run(game, spot)` (contract §2).
import * as tmoney from './tmoney.js';
import * as noraebang from './noraebang.js';
import * as pojangmacha from './pojangmacha.js';
import * as hanbok from './hanbok.js';
import * as banphoto from './banphoto.js';
import * as riverbike from './riverbike.js';
import * as jjimjilbang from './jjimjilbang.js';
import * as busking from './busking.js';

const MODULES = [
  tmoney, noraebang, pojangmacha, hanbok,
  banphoto, riverbike, jjimjilbang, busking,
];

export function createSituations() {
  // Build id -> run from each module's own exported id, so keys stay in sync.
  const registry = new Map();
  for (const mod of MODULES) registry.set(mod.id, mod.run);

  return {
    run(id, game, spot) {
      const fn = registry.get(id);
      if (!fn) {
        console.warn(`[situations] unknown situation id: "${id}"`);
        return Promise.resolve({ completed: false });
      }
      return Promise.resolve(fn(game, spot));
    },
  };
}
