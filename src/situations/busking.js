// Situation: busking (contract §2). Hongdae street stage — tap on the beat,
// 4 beats, the crowd cheers. Teaches "daebak" via game.ui.subtitle.
// Uses _shared primitives only (panel/say/waitTap/finish/button).
// ALWAYS closes the panel + sets game.modal=false, even on early exit.

import { panel, say, waitTap, finish, button } from './_shared.js';

export const id = 'busking';

// ── Pure scoring (tested in test/busking.test.js — no three, no DOM) ─────────

// Beat windows in ms (|delta| from the exact beat moment). Tighter = better.
export const PERFECT_MS = 120;
export const GREAT_MS = 240;
export const GOOD_MS = 420;
export const TOTAL_BEATS = 4;

// How well a single tap landed relative to its beat. deltaMs is the absolute
// offset; a non-finite/huge delta is a clean miss. -> 'perfect'|'great'|'good'|'miss'
export function beatHitQuality(deltaMs) {
  const d = Math.abs(Number(deltaMs));
  if (!Number.isFinite(d)) return 'miss';
  if (d <= PERFECT_MS) return 'perfect';
  if (d <= GREAT_MS) return 'great';
  if (d <= GOOD_MS) return 'good';
  return 'miss';
}

// A hit counts toward the groove if it is at least 'good'.
export function isHit(quality) {
  return quality === 'perfect' || quality === 'great' || quality === 'good';
}

// Points per quality, for an optional readout.
export function beatPoints(quality) {
  switch (quality) {
    case 'perfect': return 3;
    case 'great': return 2;
    case 'good': return 1;
    default: return 0;
  }
}

// Crowd reaction keyed off how many of TOTAL_BEATS the player landed.
// hits is clamped to [0, TOTAL_BEATS]. Always returns { cheer, daebak }.
export function crowdCheer(hits) {
  const h = Math.max(0, Math.min(TOTAL_BEATS, Math.floor(Number(hits) || 0)));
  if (h >= TOTAL_BEATS) return { cheer: 'DAEBAK! The whole street is roaring!', daebak: true };
  if (h >= 3) return { cheer: 'Whoo! The crowd is clapping along!', daebak: true };
  if (h >= 2) return { cheer: 'Nice groove — a few cheers ring out.', daebak: false };
  if (h >= 1) return { cheer: 'You found one beat. The crowd nods along.', daebak: false };
  return { cheer: 'Off the beat — but the busker grins and keeps playing.', daebak: false };
}

// Success = at least half the beats landed.
export function buskingPassed(hits) {
  return (Math.floor(Number(hits) || 0)) >= Math.ceil(TOTAL_BEATS / 2);
}

// ── Situation runner ─────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function run(game, spot) {
  const ui = panel(game, { title: 'Busking Street' });

  try {
    // First-tap audio unlock (contract §audio: unlock on first tap).
    game.audio?.unlock?.();

    game.ui.subtitle('Hongdae nights turn the street into a free stage. Catch the beat!');

    const intro = document.createElement('p');
    intro.textContent =
      'A busker counts you in. When the beat dot pulses bright, tap on it — ' +
      'four beats, then the crowd reacts.';
    ui.body.appendChild(intro);

    // Visual beat dot the player reads to time their taps.
    const stage = document.createElement('div');
    stage.style.cssText =
      'display:flex;flex-direction:column;align-items:center;gap:10px;margin:6px 0 2px;';
    const dot = document.createElement('div');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText =
      'width:64px;height:64px;border-radius:50%;background:var(--sit-btn-bg,#ffe2c2);' +
      'border:3px solid var(--sit-btn-border,#d9534f);' +
      'transition:transform 90ms ease, filter 90ms ease, box-shadow 90ms ease;';
    const readout = document.createElement('p');
    readout.textContent = ' ';
    stage.appendChild(dot);
    stage.appendChild(readout);
    ui.body.appendChild(stage);

    const reduceMotion = !!game.settings?.reduceMotion;
    const pulseOn = () => {
      if (reduceMotion) {
        dot.style.filter = 'brightness(1.4)';
        return;
      }
      dot.style.transform = 'scale(1.35)';
      dot.style.filter = 'brightness(1.5)';
      dot.style.boxShadow = '0 0 22px rgba(255,180,80,0.7)';
    };
    const pulseOff = () => {
      dot.style.transform = 'scale(1)';
      dot.style.filter = 'brightness(1)';
      dot.style.boxShadow = 'none';
    };

    // Start gate so the player is ready before the count-in.
    await new Promise((resolve) => {
      const startBtn = button('Start the set', () => {
        startBtn.remove();
        resolve();
      });
      ui.body.appendChild(startBtn);
    });

    // Steady tempo. The pure scorer judges |tapTime - beatMoment|.
    const beatInterval = 900; // ms between beats
    let hits = 0;
    let points = 0;

    for (let i = 0; i < TOTAL_BEATS; i++) {
      readout.textContent = `Beat ${i + 1} of ${TOTAL_BEATS} — wait for the pulse...`;
      game.ui.subtitle(`Beat ${i + 1} of ${TOTAL_BEATS} — tap on the pulse!`);

      // Lead-in so the player can anticipate the beat moment.
      await sleep(beatInterval);

      const beatMoment = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      pulseOn();
      game.audio?.play?.('beat');

      // Race the player's tap against the closing of the scoring window.
      const tapTime = await new Promise((resolve) => {
        let settled = false;
        const onTap = () => {
          if (settled) return;
          settled = true;
          window.removeEventListener('pointerdown', onTap);
          window.removeEventListener('keydown', onKey);
          resolve(typeof performance !== 'undefined' ? performance.now() : Date.now());
        };
        const onKey = (e) => {
          if (e.code === 'Enter' || e.code === 'Space' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTap();
          }
        };
        window.addEventListener('pointerdown', onTap);
        window.addEventListener('keydown', onKey);
        // Miss window: if no tap, resolve null after the good window passes.
        setTimeout(() => {
          if (settled) return;
          settled = true;
          window.removeEventListener('pointerdown', onTap);
          window.removeEventListener('keydown', onKey);
          resolve(null);
        }, GOOD_MS + 60);
      });

      pulseOff();

      const delta = tapTime == null ? Infinity : tapTime - beatMoment;
      const quality = beatHitQuality(delta);
      if (isHit(quality)) hits++;
      points += beatPoints(quality);

      const label =
        quality === 'perfect' ? 'Perfect!' :
        quality === 'great' ? 'Great!' :
        quality === 'good' ? 'Good!' : 'Missed it!';
      readout.textContent = label;
      game.ui.subtitle(label);

      await sleep(reduceMotion ? 120 : 300);
    }

    // Crowd reacts based on the groove landed.
    const { cheer, daebak } = crowdCheer(hits);
    readout.textContent = `${hits}/${TOTAL_BEATS} on the beat`;
    game.ui.subtitle(cheer);
    game.audio?.play?.('cheer');

    const cheerLine = document.createElement('p');
    cheerLine.textContent = cheer;
    ui.body.appendChild(cheerLine);

    // Teach the vocab, always — the busker calls it out either way.
    await say(game, daebak
      ? '"Daebak!" (dae-bak) — awesome, a jackpot. That is what the crowd is shouting.'
      : 'The busker shouts "Daebak!" (dae-bak) anyway — it means awesome, a jackpot.');

    const passed = buskingPassed(hits);
    if (passed) {
      game.ui.subtitle('You caught the beat — daebak!');
    } else {
      game.ui.subtitle('Not your tightest set, but the street loved the energy.');
    }

    // Acknowledge before closing so the card/stamp toast is readable.
    await new Promise((resolve) => {
      const doneBtn = button(passed ? 'Take a bow' : 'Step off stage', () => resolve());
      ui.body.appendChild(doneBtn);
    });

    ui.close();
    // Stamp the passport (and show the culture card) on a passing set.
    return finish(game, spot, passed);
  } catch (err) {
    // Never leave the player stuck modal.
    ui.close();
    return finish(game, spot, false);
  } finally {
    // Belt-and-suspenders: panel.close() already clears modal, but guarantee it.
    ui.close();
    game.modal = false;
  }
}
