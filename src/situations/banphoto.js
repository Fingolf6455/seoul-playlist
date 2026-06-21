// Banpo Bridge Moonlight Rainbow Fountain — photo op (contract §2 situations).
// A short timed rainbow-fountain build-up: the jets climb to a peak, you tap to
// SNAP a screenshot of the live canvas, and the shot is saved to the passport.
// Card `banpo`. Renderer is created with preserveDrawingBuffer:true (main wiring)
// so toDataURL captures the rendered frame.
//
// Pure scoring lives here (snapQuality) and is tested in test/banphoto.test.js.

import { panel, say, finish, button } from './_shared.js';

export const id = 'banphoto';

// --- Pure scoring -----------------------------------------------------------

// How tall the fountain stands as a 0..1 build-up over a one-shot ramp of
// `peakMs`: a smooth ease-in/out swell that crests at the peak and settles.
// 0 at t<=0, climbs to 1 at t=peakMs, then eases back down toward a calm base.
// Deterministic, no time/DOM — drives both the visual swell and the score.
export function fountainHeight(elapsedMs, peakMs = 2600) {
  if (!(peakMs > 0)) return 0;
  if (elapsedMs <= 0) return 0;
  const tail = peakMs * 1.6; // jets keep dancing a bit past the crest
  if (elapsedMs >= tail) return 0.4; // settled spray, never fully off
  if (elapsedMs <= peakMs) {
    const x = elapsedMs / peakMs;            // 0..1 rising
    return x * x * (3 - 2 * x);              // smoothstep up to full crest
  }
  const x = (elapsedMs - peakMs) / (tail - peakMs); // 0..1 falling
  const ease = x * x * (3 - 2 * x);
  return 1 - ease * 0.6;                     // 1.0 -> 0.4 settle
}

// Score the snap by how close it lands to the fountain's crest.
// deltaMs = |snapMs - peakMs|. Returns one of three grades + a 0..1 score.
// Window: <=180ms -> 'perfect', <=600ms -> 'great', else 'nice' (never a miss —
// a photo op should always reward the player with a keepsake).
export function snapQuality(deltaMs, window = 180) {
  const d = Math.abs(Number(deltaMs) || 0);
  const w = window > 0 ? window : 180;
  if (d <= w) return { grade: 'perfect', score: 1 };
  if (d <= w * 3.3) {
    // linear falloff across the 'great' band
    const span = w * 3.3 - w;
    const score = 0.6 + 0.39 * (1 - (d - w) / span);
    return { grade: 'great', score: Math.max(0.6, Math.min(0.99, score)) };
  }
  return { grade: 'nice', score: 0.4 };
}

// --- Situation --------------------------------------------------------------

const PEAK_MS = 2600;

export async function run(game, spot) {
  const p = panel(game, { title: 'Banpo Rainbow Fountain' });

  try {
    game.ui.subtitle('Banpo Bridge — the Moonlight Rainbow Fountain.');
    await say(game, 'Banpo Bridge — the Moonlight Rainbow Fountain.');
    await say(
      game,
      'Watch the jets climb the rainbow. When they crest, SNAP for the perfect shot.',
    );

    // Build the prompt + a live "build-up" meter inside the panel body.
    const intro = document.createElement('p');
    intro.textContent = 'Rainbow building… tap SNAP at the peak!';
    p.body.appendChild(intro);

    const meterWrap = document.createElement('div');
    meterWrap.style.cssText =
      'height:14px;border-radius:8px;overflow:hidden;background:rgba(0,0,0,0.18);';
    const meterFill = document.createElement('div');
    meterFill.style.cssText =
      'height:100%;width:0%;border-radius:8px;transition:width 80ms linear;' +
      'background:linear-gradient(90deg,#ff5d8f,#ffb347,#ffe66d,#7ad7c0,#5bc0eb,#9b6dff);';
    meterWrap.appendChild(meterFill);
    p.body.appendChild(meterWrap);

    const snapBtn = button('SNAP 📸', null);
    p.body.appendChild(snapBtn);

    game.ui.subtitle('Rainbow building… tap SNAP at the peak!');

    // Run the timed swell. Resolve when the player taps SNAP (button, tap, or
    // Enter/Space) or when the build-up fully settles (auto-snap fallback).
    const startMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    let snapped = false;
    let raf = 0;

    const result = await new Promise((resolve) => {
      const reduce = game.settings && game.settings.reduceMotion;

      function finishSnap() {
        if (snapped) return;
        snapped = true;
        const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs;
        cleanup();
        resolve(elapsed);
      }

      function cleanup() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        snapBtn.removeEventListener('click', onSnap);
        window.removeEventListener('keydown', onKey);
      }

      function onSnap() { finishSnap(); }
      function onKey(e) {
        if (e.code === 'Enter' || e.code === 'Space' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          finishSnap();
        }
      }

      function tick() {
        const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startMs;
        const h = fountainHeight(elapsed, PEAK_MS);
        if (!reduce) meterFill.style.width = `${Math.round(h * 100)}%`;
        // Auto-snap once the fountain has fully settled (graceful fallback).
        if (elapsed >= PEAK_MS * 1.8) { finishSnap(); return; }
        raf = requestAnimationFrame(tick);
      }

      snapBtn.addEventListener('click', onSnap);
      window.addEventListener('keydown', onKey);
      if (reduce) {
        // No animation: just light the meter at the crest and wait for the tap.
        meterFill.style.width = '100%';
      } else {
        raf = requestAnimationFrame(tick);
      }
    });

    // Capture the live canvas (preserveDrawingBuffer enables this).
    let saved = false;
    try {
      const dataURL = game.renderer.domElement.toDataURL('image/png');
      if (dataURL) {
        game.passport.addPhoto(dataURL);
        saved = true;
      }
    } catch (_err) {
      saved = false; // canvas unavailable / tainted — still finish gracefully
    }

    const quality = snapQuality(result - PEAK_MS);
    const blurb =
      quality.grade === 'perfect'
        ? 'Daebak! Perfect timing — the rainbow caught the lens.'
        : quality.grade === 'great'
          ? 'Lovely shot! The colours really popped.'
          : 'Nice one — a keepsake from the Han River nights.';
    game.ui.subtitle(blurb);
    if (game.audio) game.audio.play('camera');

    // Clear the build-up controls before the closing line.
    intro.remove();
    meterWrap.remove();
    snapBtn.remove();

    const done = document.createElement('p');
    done.textContent = saved
      ? `${blurb} Saved to your passport gallery.`
      : `${blurb}`;
    p.body.appendChild(done);

    const okBtn = button('Done', null);
    p.body.appendChild(okBtn);
    await new Promise((resolve) => {
      const onClick = () => { okBtn.removeEventListener('click', onClick); resolve(); };
      okBtn.addEventListener('click', onClick);
    });

    return finish(game, spot, true);
  } catch (_err) {
    return { completed: false };
  } finally {
    // ALWAYS close the panel + release modal, even on early exit (contract §2).
    p.close();
    game.modal = false;
  }
}
