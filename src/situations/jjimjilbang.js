// jjimjilbang situation (contract §2 situations): a cozy Korean spa.
// Relax sequence (ondol-heated floors, hot/cold rooms) + a 2-question
// spa-etiquette pick, wrapped in towel-sheep-hat flavor. Teaches `ondol`.
//
// Matches situations/_shared.js exactly: panel() flips game.modal on
// open/close, say() routes every line through ui.subtitle (a11y, §0),
// finish() stamps the passport. We ALWAYS close the panel and set
// game.modal=false even on early exit, then return {completed}.

import { panel, say, button, finish } from './_shared.js';

export const id = 'jjimjilbang';

// The two spa-etiquette questions. `answer` is the index of the correct
// option; `tip` explains the rule so a wrong pick still teaches.
export const ETIQUETTE = [
  {
    q: 'Before you slip into the hot bath pools, what comes first?',
    options: [
      'Rinse off in the showers',
      'Jump straight into the water',
      'Take a quick nap',
    ],
    answer: 0,
    tip: 'Always shower and rinse first — the shared pools stay clean for everyone.',
  },
  {
    q: 'In the mixed sauna lounges, what do you wear?',
    options: [
      'The spa shirt and shorts they hand you',
      'Your street clothes and shoes',
      'Nothing at all',
    ],
    answer: 0,
    tip: 'Wear the provided spa clothes in the common rooms. Bare skin stays in the gender-split bath area.',
  },
];

// PURE, tested in test/jjimjilbang.test.js.
// answers: array of chosen option indices. Returns {correct,total,passed}.
// passed = every question answered correctly. Tolerant of short/over-long
// or non-array input (treats missing/invalid picks as wrong).
export function gradeEtiquette(answers) {
  const picks = Array.isArray(answers) ? answers : [];
  let correct = 0;
  for (let i = 0; i < ETIQUETTE.length; i++) {
    if (picks[i] === ETIQUETTE[i].answer) correct++;
  }
  const total = ETIQUETTE.length;
  return { correct, total, passed: correct === total };
}

export async function run(game, spot) {
  const p = panel(game, { title: 'Dragon Hill Jjimjilbang' });

  try {
    // Welcome + the towel-sheep-hat flavor.
    await say(game, 'The attendant hands you a spa shirt, shorts, and a folded towel.');
    await say(game, 'You twist the towel into a snug little ram — the famous "towel sheep" hat. Baa.');

    // Relax sequence: warm up on the ondol floor, then the hot and cold rooms.
    await say(game, 'You pad into the heated hall and lie on the warm stone floor. Aaah.');
    await teachOndol(game, p);
    await say(game, 'Next the jade hot room toasts you pink, then a plunge in the icy room snaps you awake.');
    await say(game, 'Bowl of sikhye rice punch in hand, you feel completely melted. Now — a quick etiquette check.');

    // The 2-question spa-etiquette pick.
    const picks = [];
    for (let i = 0; i < ETIQUETTE.length; i++) {
      const choice = await askEtiquette(game, p, ETIQUETTE[i]);
      picks.push(choice);
    }
    const score = gradeEtiquette(picks);

    // Always a relaxing win — the score just colors the send-off.
    if (score.passed) {
      await say(game, `Perfect etiquette, ${score.correct}/${score.total}. A true jjimjilbang regular!`);
    } else {
      await say(game, `${score.correct}/${score.total} — close enough, your towel sheep forgives you.`);
    }
    await say(game, 'You drift off on the warm floor, fully recharged. Towel sheep stands guard.');

    return finish(game, spot, true);
  } catch (err) {
    // Defensive: never leave the panel open / input frozen on an error.
    return finish(game, spot, false);
  } finally {
    p.close(); // closes panel + sets game.modal = false (even on early exit)
  }
}

// Teach `ondol` with a vocab pop if available, always via subtitle (a11y).
async function teachOndol(game, p) {
  // Surface the term card if the UI offers it (looks up game.data.vocab).
  if (game.ui && typeof game.ui.vocabPop === 'function') game.ui.vocabPop('ondol');
  await say(game, 'That floor warmth is ondol (온돌) — traditional Korean under-floor heating.');
  await say(game, 'Once it was wood smoke piped beneath stone floors; now hot water does the same cozy job.');
  // A small visible note inside the panel reinforces the lesson.
  if (p && p.body) {
    const note = document.createElement('p');
    note.textContent = 'Learned: ondol — under-floor heating that warms you from the ground up.';
    p.body.appendChild(note);
  }
}

// Render one etiquette question as buttons, resolve with the chosen index.
// Mirrors the dialogue-choice pattern: subtitle the prompt, render buttons.
function askEtiquette(game, p, item) {
  return new Promise((resolve) => {
    game.ui.subtitle(item.q);

    const q = document.createElement('p');
    q.textContent = item.q;
    p.body.appendChild(q);

    const btns = [];
    const cleanup = () => {
      q.remove();
      for (const b of btns) b.remove();
    };

    item.options.forEach((label, idx) => {
      const b = button(label, async () => {
        const right = idx === item.answer;
        cleanup();
        // Teach on every pick: confirm or gently correct, both via subtitle.
        await say(game, right ? `Yes! ${item.tip}` : `Not quite. ${item.tip}`);
        resolve(idx);
      });
      btns.push(b);
      p.body.appendChild(b);
    });
  });
}
