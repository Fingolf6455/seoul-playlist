// situations/tmoney.js — convenience-store buy flow that teaches T-money.
// Movement-tutorial framing: the player just learned to walk; the clerk points
// them at the subway, but they need a T-money card first. Buying + charging the
// card is the lesson. On success we unlock the subway (game.world.unlockSubway?.())
// + toast, and stamp the passport with the `tmoney` card via the spot.
//
// Contract §2 situations: uses _shared (panel/say/waitTap/finish/button), teaches
// through game.ui.subtitle, ALWAYS closes the panel + sets game.modal=false (even
// on early exit), and returns {completed}.

import { panel, say, finish, button } from './_shared.js';

export const id = 'tmoney';

// Card price + the top-up the clerk rings in (won). Kept here so the pure helper
// and the UI copy agree on one source of truth.
export const CARD_PRICE = 2500;   // blank T-money card from the counter
export const TOPUP = 10000;       // a friendly first charge

// PURE (tested): resolve a payment choice at the counter.
// method: 'cash' | 'card-tap' | 'walk-out'
// owed:   total won the clerk asks for (price + top-up)
// cash:   won the player is carrying
// Returns { ok, reason } — ok=true only when the chosen method actually settles
// the bill. 'card-tap' is the punchline (you can't tap a card to buy that very
// card), 'walk-out' bails, 'cash' succeeds when you carry enough.
export function payResult(method, owed, cash) {
  if (method === 'walk-out') return { ok: false, reason: 'left' };
  if (method === 'card-tap') return { ok: false, reason: 'no-card-yet' };
  if (method === 'cash') {
    if (cash >= owed) return { ok: true, reason: 'paid', change: cash - owed };
    return { ok: false, reason: 'short' };
  }
  return { ok: false, reason: 'unknown' };
}

// One button-choice step inside the open panel: clears the body, prints the
// prompt (also via subtitle for a11y), renders the choices, resolves the picked
// value. Re-used for the wallet check and the counter.
function choose(game, p, promptText, choices) {
  return new Promise((resolve) => {
    p.body.replaceChildren();
    game.ui.subtitle(promptText);

    const line = document.createElement('p');
    line.textContent = promptText;
    p.body.appendChild(line);

    for (const c of choices) {
      const b = button(c.label, () => resolve(c.value));
      p.body.appendChild(b);
    }
  });
}

export async function run(game, spot) {
  const p = panel(game, { title: 'GS25 Convenience Store' });
  let completed = false;

  try {
    // --- Framing: you can walk now; the city runs on the subway. ---
    await say(game, 'Clerk: Eoseo oseyo! Welcome. You walked all the way here? Daebak.');
    await say(game, 'Clerk: To really get around Seoul, take the subway. But first — you need a T-money card.');
    await say(game, 'T-money is a rechargeable transit card. One tap pays for subway, bus, even this store.');

    const owed = CARD_PRICE + TOPUP;
    let cash = 12000; // enough for the card + a starter top-up

    // --- The buy flow. Loop until they pay or walk out. ---
    while (!completed) {
      const method = await choose(
        game, p,
        `Buy a T-money card? It's ₩${CARD_PRICE.toLocaleString()}, plus a ₩${TOPUP.toLocaleString()} charge. You have ₩${cash.toLocaleString()} cash.`,
        [
          { label: `Pay ₩${owed.toLocaleString()} cash`, value: 'cash' },
          { label: 'Tap a card to pay', value: 'card-tap' },
          { label: 'Maybe later', value: 'walk-out' },
        ],
      );

      const res = payResult(method, owed, cash);

      if (res.ok) {
        await say(game, `Clerk: ₩${res.change.toLocaleString()} change. Here's your T-money card — already charged. Beep it at the gate!`);
        await say(game, 'You charged ₩10,000. Each subway ride deducts the fare automatically — no tickets, no fumbling.');
        completed = true;
        break;
      }

      if (res.reason === 'no-card-yet') {
        await say(game, "Clerk: Ha! You can't tap a card to buy the card. Cash for the first one — then you tap it everywhere after.");
        continue; // back to the counter
      }

      if (res.reason === 'left') {
        await say(game, "Clerk: No subway without T-money! Come back when you're ready.");
        // Early exit: NOT completed. finally still closes panel + clears modal.
        return finish(game, spot, false);
      }

      // 'short' or anything unexpected — top up their wallet a touch and retry.
      await say(game, "Clerk: That's not enough cash. Check your wallet... ah, found a little more.");
      cash = owed; // exact change, keep the lesson moving
    }

    // --- Success: unlock the subway + toast, then stamp the passport. ---
    game.world?.unlockSubway?.();
    game.ui.toast('Subway unlocked — tap your T-money at any gate!');
    return finish(game, spot, true); // stamps spot + awards the `tmoney` card
  } finally {
    // ALWAYS close the panel + release input ownership, even on early exit/throw.
    p.close();
    game.modal = false;
  }
}
