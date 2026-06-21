// situations/hanbok.js (contract §2)
// Pick a hanbok color -> palace gate opens (free entry) -> yangban "Come and serve!"
// gag -> teach dancheong. Awards the `hanbok` card. ALWAYS closes the panel and sets
// game.modal=false, even on early exit. Returns {completed}.

import { panel, say, finish, button } from './_shared.js';

export const id = 'hanbok';

// PURE (tested in test/hanbok.test.js).
// The obangsaek (five cardinal colors) of a hanbok, each tied to the matching
// dancheong pigment that paints the palace eaves. Choosing a hue is the hook that
// leads into the dancheong lesson.
export const HANBOK_COLORS = [
  { id: 'cheong', label: 'Sky Blue', hex: '#3aa0d8', korean: 'cheong', meaning: 'wood / east — spring growth' },
  { id: 'jeok', label: 'Crimson', hex: '#d8443a', korean: 'jeok', meaning: 'fire / south — passion' },
  { id: 'hwang', label: 'Royal Yellow', hex: '#f0c84a', korean: 'hwang', meaning: 'earth / center — the king' },
  { id: 'baek', label: 'Pure White', hex: '#f3f1ea', korean: 'baek', meaning: 'metal / west — purity' },
  { id: 'heuk', label: 'Ink Black', hex: '#2a2733', korean: 'heuk', meaning: 'water / north — wisdom' },
];

// PURE: resolve a chosen hanbok color id to its dancheong lesson fields.
// Falls back to the first obangsaek color for an unknown / missing id so the
// situation can never dead-end on a bad pick.
export function dancheongFor(colorId) {
  const found = HANBOK_COLORS.find((c) => c.id === colorId);
  return found || HANBOK_COLORS[0];
}

export async function run(game, spot) {
  const ui = panel(game, { title: 'Gyeongbokgung Hanbok' });

  try {
    await say(game, 'A rental ajumma waves you over: "Try on a hanbok! Pick your color, dear."');

    const chosen = await pickColor(game, ui);

    const color = dancheongFor(chosen);
    await say(game, `You slip into a ${color.label} hanbok. It suits you!`);

    // Hanbok unlocks free palace entry on Culture Day.
    await say(game, 'The palace guard nods at your hanbok: "In traditional dress? Free entry today — please, go through." The great gate swings open.');

    // Yangban gag.
    await say(game, 'Inside, a costumed yangban nobleman spots you and bellows with a grin: "You there! Come and serve! Fan me, bring my tea!"');
    await say(game, 'He winks — it is just a photo gag. You strike a pose together. Daebak.');

    // Teach dancheong (subtitle a11y is handled by say()).
    await say(game, `Dancheong (dan-cheong): the vivid five-color painting on palace eaves and pillars.`);
    await say(game, `Your ${color.label} echoes the ${color.korean} of obangsaek — ${color.meaning}.`);
    await say(game, 'Dancheong protects the wood from rot and wards off evil — beauty with a job to do.');

    return finish(game, spot, true);
  } finally {
    ui.close(); // always close panel + set game.modal=false, even on early exit/throw.
  }
}

// Render the color buttons into the panel body and resolve with the chosen id.
function pickColor(game, ui) {
  return new Promise((resolve) => {
    game.ui.subtitle('Pick a hanbok color.');

    const prompt = document.createElement('p');
    prompt.textContent = 'Pick a hanbok color:';
    ui.body.appendChild(prompt);

    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.flexWrap = 'wrap';
    row.style.gap = '10px';

    const buttons = [];
    let picked = false;

    for (const c of HANBOK_COLORS) {
      const b = button(c.label, () => {
        if (picked) return;
        picked = true;
        for (const el of buttons) el.disabled = true;
        resolve(c.id);
      });
      b.style.borderColor = c.hex;
      buttons.push(b);
      row.appendChild(b);
    }

    ui.body.appendChild(row);
  });
}
