// noraebang (노래방) — a marker sweeps a bar; tap when it sits inside the
// target zone. Four rounds, each a touch faster. Clear them all → "Daebak!".
// Contract §2 Situations: open a panel, teach via game.ui.subtitle, run the
// mini-interaction, finish(game, spot, true) on success, and ALWAYS close the
// panel + set game.modal=false (even on early exit). Returns {completed}.

import { panel, say, button, finish } from './_shared.js';

export const id = 'noraebang';

// PURE scoring helper (tested in test/noraebang.test.js).
// deltaMs = absolute timing error in milliseconds between the tap and the
// moment the marker crosses the target-zone center. Returns a quality tier;
// any tier other than 'miss' means the tap landed inside the target zone.
export function hitQuality(deltaMs) {
  const d = Math.abs(deltaMs);
  if (d <= 80) return 'perfect';
  if (d <= 180) return 'great';
  if (d <= 320) return 'good';
  return 'miss';
}

const ROUNDS = 4;

// Per-round full sweep duration (ms): a complete left→right→left ping-pong.
// Later rounds sweep faster, so the timing window gets tighter to clear.
function roundPeriod(round) {
  return 2600 - round * 360; // r0:2600  r1:2240  r2:1880  r3:1520
}

// Map the pure 'good' timing window (±320ms at the zone center) onto a pixel
// half-width for the visible target zone, given the marker's px/ms speed.
function zoneHalfWidth(pxPerMs) {
  return Math.min(120, Math.max(28, 320 * pxPerMs));
}

export async function run(game, spot) {
  const reduceMotion = !!(game.settings && game.settings.reduceMotion);

  // panel() sets game.modal = true. Guard with try/finally so the panel always
  // closes (which flips game.modal back to false) on any exit path.
  const ui = panel(game, { title: '노래방 Noraebang', neon: true });
  let raf = 0;
  let cleanupTap = null;

  const stopLoop = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };
  const stopTap = () => { if (cleanupTap) { cleanupTap(); cleanupTap = null; } };

  try {
    await say(game, 'Grab the mic — Korea sings everything in a noraebang (singing room).');
    await say(game, 'A marker sweeps the bar. Tap when it sits in the bright zone. Nail 4 rounds.');

    // --- Build the stage: a sweep bar with a centered target zone + marker. ---
    const stage = document.createElement('div');
    stage.style.display = 'flex';
    stage.style.flexDirection = 'column';
    stage.style.gap = '12px';

    const status = document.createElement('p');
    status.style.fontWeight = '800';
    status.textContent = `Round 1 / ${ROUNDS}`;

    const bar = document.createElement('div');
    bar.style.position = 'relative';
    bar.style.height = '34px';
    bar.style.borderRadius = '17px';
    bar.style.overflow = 'hidden';
    bar.style.background = 'rgba(255,255,255,0.14)';
    bar.style.border = '2px solid var(--sit-border, #f0c987)';

    const zone = document.createElement('div');
    zone.style.position = 'absolute';
    zone.style.top = '0';
    zone.style.bottom = '0';
    zone.style.borderRadius = '12px';
    zone.style.background = 'rgba(0, 234, 255, 0.38)';
    zone.style.boxShadow = '0 0 14px rgba(0, 234, 255, 0.55)';
    bar.appendChild(zone);

    const marker = document.createElement('div');
    marker.style.position = 'absolute';
    marker.style.top = '2px';
    marker.style.bottom = '2px';
    marker.style.width = '8px';
    marker.style.borderRadius = '4px';
    marker.style.background = '#ff3cac';
    marker.style.boxShadow = '0 0 12px rgba(255, 60, 172, 0.8)';
    bar.appendChild(marker);

    const tapBtn = button('TAP', null); // listener wired per round below
    tapBtn.style.alignSelf = 'center';

    stage.appendChild(status);
    stage.appendChild(bar);
    stage.appendChild(tapBtn);
    ui.body.appendChild(stage);

    // Bar width is read at the start of each round (panel is already laid out).
    let cleared = 0;

    for (let round = 0; round < ROUNDS; round++) {
      status.textContent = `Round ${round + 1} / ${ROUNDS}`;
      game.ui.subtitle(`Round ${round + 1}: tap inside the bright zone!`);

      const barW = bar.clientWidth || 320;
      const markerW = 8;
      const travel = Math.max(40, barW - markerW); // px the marker can occupy
      const period = roundPeriod(round);           // full ping-pong in ms
      const pxPerMs = travel / (period / 2);        // speed on each one-way leg
      const halfW = zoneHalfWidth(pxPerMs);

      // Center the target zone in the bar; marker x is the marker's LEFT edge,
      // so its visual center is markerX + markerW/2.
      const zoneCenter = barW / 2;
      zone.style.left = `${zoneCenter - halfW}px`;
      zone.style.width = `${halfW * 2}px`;

      const passed = await playRound({
        marker, markerW, travel, period, pxPerMs, zoneCenter, halfW,
        tapBtn, reduceMotion,
        setLoop: (fn) => { raf = fn; },
        setTap: (fn) => { cleanupTap = fn; },
      });

      stopLoop();
      stopTap();

      if (passed.quality === 'miss') {
        game.ui.subtitle('Off-key! The marker slipped past the zone.');
        zone.style.background = 'rgba(255, 80, 80, 0.4)';
        await say(game, 'Off-key this time — but every round counts. Let\'s start fresh!');
        // Reset progress: noraebang is all-or-nothing across the 4 rounds.
        zone.style.background = 'rgba(0, 234, 255, 0.38)';
        cleared = 0;
        round = -1; // loop will ++ back to 0
        continue;
      }

      cleared++;
      const cheer = passed.quality === 'perfect'
        ? 'Perfect pitch!' : passed.quality === 'great' ? 'Nice!' : 'On beat!';
      game.ui.subtitle(`${cheer}  (${cleared}/${ROUNDS})`);
      flash(marker, reduceMotion);
      await say(game, `${cheer}  Round ${cleared} cleared.`);
    }

    // All four rounds cleared.
    ui.setTitle('대박! Daebak!');
    game.ui.subtitle('Daebak! You brought the house down at the noraebang.');
    const tip = document.createElement('p');
    tip.textContent = 'Daebak (대박) = awesome / jackpot — the whole room is cheering for you.';
    ui.body.appendChild(tip);
    await say(game, 'Daebak! Encore?  (tap to wrap up)');

    if (game.audio) game.audio.play('cheer');
    return finish(game, spot, true);
  } finally {
    stopLoop();
    stopTap();
    game.ui.clearSubtitle();
    ui.close(); // also sets game.modal = false
  }
}

// Animate one round: ping-pong the marker; resolve when the player taps with
// the quality tier + the timing delta. If reduceMotion, the marker jumps to a
// random spot and freezes — a single tap still scores against the zone center.
function playRound(ctx) {
  const {
    marker, markerW, travel, period, pxPerMs, zoneCenter, halfW,
    tapBtn, reduceMotion, setLoop, setTap,
  } = ctx;

  return new Promise((resolve) => {
    let resolved = false;
    let markerX = 0; // left edge of the marker, in px

    const finishRound = () => {
      if (resolved) return;
      resolved = true;
      const center = markerX + markerW / 2;
      const offsetPx = Math.abs(center - zoneCenter);
      const deltaMs = pxPerMs > 0 ? offsetPx / pxPerMs : offsetPx;
      const quality = hitQuality(deltaMs);
      resolve({ quality, deltaMs, inZone: offsetPx <= halfW });
    };

    // Tap wiring: button click + window pointer/key (so any tap works).
    const onTap = (e) => {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      finishRound();
    };
    const onKey = (e) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finishRound();
      }
    };
    tapBtn.addEventListener('click', onTap);
    window.addEventListener('pointerdown', onTap);
    window.addEventListener('keydown', onKey);
    setTap(() => {
      tapBtn.removeEventListener('click', onTap);
      window.removeEventListener('pointerdown', onTap);
      window.removeEventListener('keydown', onKey);
    });

    if (reduceMotion) {
      // No sweeping motion: drop the marker somewhere and let the player tap.
      markerX = Math.random() * travel;
      marker.style.left = `${markerX}px`;
      // Resolution happens on the player's tap (listeners above).
      return;
    }

    const startTs = (typeof performance !== 'undefined' && performance.now)
      ? performance.now() : Date.now();
    const half = period / 2;

    const tick = () => {
      if (resolved) return;
      const now = (typeof performance !== 'undefined' && performance.now)
        ? performance.now() : Date.now();
      const phase = ((now - startTs) % period) / half; // 0..2 ping-pong
      const frac = phase <= 1 ? phase : 2 - phase;      // 0..1..0 triangle
      markerX = frac * travel;
      marker.style.left = `${markerX}px`;
      setLoop(requestAnimationFrame(tick));
    };
    setLoop(requestAnimationFrame(tick));
  });
}

// Brief celebratory flash on the marker (skipped under reduceMotion).
function flash(marker, reduceMotion) {
  if (reduceMotion) return;
  const prev = marker.style.background;
  marker.style.background = '#fff7a8';
  marker.style.boxShadow = '0 0 18px rgba(255, 247, 168, 0.95)';
  setTimeout(() => {
    marker.style.background = prev || '#ff3cac';
    marker.style.boxShadow = '0 0 12px rgba(255, 60, 172, 0.8)';
  }, 160);
}
