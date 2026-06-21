// riverbike — hold to pedal a relaxed sunset ride along the Han River.
// Contract §2: hold to pedal (progress bar fills); lo-fi game.audio.play('lofi'); card 'riverbike'.
// Teaches Ttareungi (Seoul's public bike share). ALWAYS closes the panel + sets
// game.modal=false, even on early exit. Returns {completed}.

import { panel, say, finish, button } from './_shared.js';

export const id = 'riverbike';

// PURE (tested): fraction of the ride completed given accumulated pedal time.
// heldMs = milliseconds the player has held the pedal; needMs = total to finish.
// Clamps to [0,1]; tolerant of bad/zero inputs.
export function pedalProgress(heldMs, needMs) {
  if (!(needMs > 0)) return 1;
  const v = heldMs / needMs;
  if (!(v > 0)) return 0;
  return v > 1 ? 1 : v;
}

// PURE (tested): is the ride done? (progress reached full)
export function isComplete(heldMs, needMs) {
  return pedalProgress(heldMs, needMs) >= 1;
}

const NEED_MS = 4200; // ~4s of pedalling to roll the riverside path

export async function run(game, spot) {
  const p = panel(game, { title: '🚲 Ttareungi Riverside' });
  let completed = false;

  try {
    game.ui.subtitle("Grab a Ttareungi — Seoul's public share bike.");
    await say(game, 'The Han River path glows at sunset. Hold to pedal.');

    // Lo-fi soundtrack for the cruise.
    if (game.audio && game.audio.play) game.audio.play('lofi');

    // Build the pedal UI: a hold button + a progress bar.
    const intro = document.createElement('p');
    intro.textContent = 'Press and hold PEDAL. Ease off and you coast to a stop.';
    p.body.appendChild(intro);

    const track = document.createElement('div');
    track.style.cssText =
      'height:18px;border-radius:10px;overflow:hidden;background:rgba(0,0,0,0.18);' +
      'border:2px solid var(--sit-btn-border,#d9534f);';
    const fill = document.createElement('div');
    fill.style.cssText =
      'height:100%;width:0%;border-radius:8px;' +
      'background:linear-gradient(90deg,#ffb36b,#ff7eb3,#7ec8ff);transition:width 90ms linear;';
    track.appendChild(fill);
    p.body.appendChild(track);

    const status = document.createElement('p');
    status.setAttribute('aria-live', 'polite');
    status.textContent = 'Ready when you are.';
    p.body.appendChild(status);

    const reduceMotion = !!(game.settings && game.settings.reduceMotion);

    completed = await new Promise((resolve) => {
      let heldMs = 0;
      let pedalling = false;
      let last = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      let raf = null;
      let settled = false;

      const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

      const render = () => {
        const prog = pedalProgress(heldMs, NEED_MS);
        fill.style.width = (prog * 100).toFixed(1) + '%';
      };

      const tick = () => {
        if (settled) return;
        const t = now();
        const dt = t - last;
        last = t;
        if (pedalling) heldMs += dt;
        render();
        if (isComplete(heldMs, NEED_MS)) { done(true); return; }
        raf = requestAnimationFrame(tick);
      };

      const onDown = (e) => {
        if (e) e.preventDefault();
        if (settled) return;
        pedalling = true;
        last = now();
        status.textContent = 'Pedalling along the river…';
        game.ui.subtitle('Pedalling along the river…');
      };
      const onUp = () => {
        if (settled) return;
        pedalling = false;
        status.textContent = 'Coasting… keep holding to finish the ride.';
      };

      const pedalBtn = button('🚲 PEDAL (hold)', null);
      pedalBtn.style.touchAction = 'none';
      pedalBtn.addEventListener('pointerdown', onDown);
      pedalBtn.addEventListener('pointerup', onUp);
      pedalBtn.addEventListener('pointercancel', onUp);
      pedalBtn.addEventListener('pointerleave', onUp);
      p.body.appendChild(pedalBtn);

      // Keyboard accessibility: hold Space/Enter to pedal.
      const onKeyDown = (e) => {
        if (e.code === 'Space' || e.code === 'Enter' || e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) onDown();
        }
      };
      const onKeyUp = (e) => {
        if (e.code === 'Space' || e.code === 'Enter' || e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onUp();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      const leaveBtn = button('Hop off', () => done(false));
      p.body.appendChild(leaveBtn);

      function cleanup() {
        if (raf != null) cancelAnimationFrame(raf);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
      function done(ok) {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(ok);
      }

      render();
      if (reduceMotion) {
        // No animated bob; the tick loop still advances on a steady clock,
        // which is the only motion here and is information, not decoration.
      }
      raf = requestAnimationFrame(tick);
    });

    if (completed) {
      fill.style.width = '100%';
      await say(game, 'Sunset done. Daebak ride — you found your lo-fi flow. 🌇');
    }
  } finally {
    p.close(); // also sets game.modal = false
  }

  return finish(game, spot, completed);
}
