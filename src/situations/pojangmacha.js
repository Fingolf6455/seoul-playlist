// Pojangmacha (포장마차) — the street-food tent stall (contract §2 situations).
// Choose among tteokbokki / eomuk / sundae; the ajumma banters per pick; once
// you've tried them all she teaches the classic combo "gim-tteok-sun". All
// teaching goes through game.ui.subtitle (a11y, contract §0). The panel is ALWAYS
// closed and game.modal reset to false — even on early exit — via try/finally.

import { panel, say, button, finish } from './_shared.js';

export const id = 'pojangmacha';

// The three dishes on offer at the stall, in menu order.
export const DISHES = ['tteokbokki', 'eomuk', 'sundae'];

// PURE: warm ajumma banter for each dish choice. Unknown choice -> a gentle nudge.
export function ajummaLine(choice) {
  switch (choice) {
    case 'tteokbokki':
      return 'Ajumma: "Tteokbokki! Spicy-sweet rice cakes — careful, it bites back. 매워!"';
    case 'eomuk':
      return 'Ajumma: "Eomuk skewer, eh? Sip the warm broth for free — on a cold night it\'s the best."';
    case 'sundae':
      return 'Ajumma: "Sundae — Korean blood sausage. Don\'t make that face, just try one bite!"';
    default:
      return 'Ajumma: "Aigoo, point at what you want, the tent is warm!"';
  }
}

// PURE: have all three dishes been tried? (the trigger to teach the combo)
export function comboReady(picks) {
  if (!picks) return false;
  const seen = new Set(picks);
  return DISHES.every((d) => seen.has(d));
}

// PURE: the lesson string for the gim-tteok-sun street-food combo.
export function comboLesson() {
  return 'gim-tteok-sun = gimbap + tteokbokki + sundae — the holy trinity you order together at a pojangmacha.';
}

export async function run(game, spot) {
  const p = panel(game, { title: '포장마차 · Street Food Tent' });

  try {
    await say(game, 'Steam curls off the orange tent. An ajumma waves you onto a plastic stool.');
    await say(game, 'Ajumma: "Welcome, welcome! Sit, sit. What\'ll it be tonight?"');

    const picks = [];

    // Loop the menu until every dish has been tried (then teach + finish).
    while (!comboReady(picks)) {
      const choice = await new Promise((resolve) => {
        p.body.innerHTML = '';

        const prompt = document.createElement('p');
        const left = DISHES.filter((d) => !picks.includes(d)).length;
        prompt.textContent = left === DISHES.length
          ? 'Pick a dish to try.'
          : `Nice. ${left} more on the menu to try.`;
        p.body.appendChild(prompt);

        for (const dish of DISHES) {
          const tried = picks.includes(dish);
          const label = tried ? `${dish} ✓` : dish;
          const b = button(label, () => resolve(dish));
          if (tried) b.disabled = true;
          p.body.appendChild(b);
        }
      });

      if (!picks.includes(choice)) picks.push(choice);
      await say(game, ajummaLine(choice));
    }

    // Tried all three — teach the gim-tteok-sun combo via subtitle.
    p.body.innerHTML = '';
    const note = document.createElement('p');
    note.textContent = 'The ajumma grins and lines up three little dishes.';
    p.body.appendChild(note);

    await say(game, 'Ajumma: "You tried them all! Now you know the secret order…"');
    await say(game, comboLesson());

    return finish(game, spot, true);
  } finally {
    p.close(); // always closes panel + sets game.modal = false
  }
}
