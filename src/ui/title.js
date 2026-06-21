// Title screen. Cozy webtoon cover with a neon Seoul-night glow on the title.
// Resolves the returned Promise when the player presses Start, and unlocks the
// AudioContext at that first gesture (contract: ui/title.js).
//
// showTitle(game) -> Promise<void>

export function showTitle(game) {
  const root = game.uiRoot;

  const overlay = document.createElement('div');
  overlay.className = 'sp-title';
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '28px',
    textAlign: 'center',
    pointerEvents: 'auto',
    zIndex: '100',
    // dusk gradient: warm horizon up into deep Seoul-night ink
    background:
      'radial-gradient(120% 90% at 50% 110%, #ffb56b 0%, #ff7aa2 18%, #6a4f9e 44%, #1b1f44 72%, #0b1026 100%)',
    color: '#fff8f0',
    fontFamily: 'system-ui, sans-serif',
    transition: 'opacity 420ms ease',
  });

  // soft city-light specks behind the title
  const specks = document.createElement('div');
  Object.assign(specks.style, {
    position: 'absolute', inset: '0', pointerEvents: 'none', opacity: '0.5',
    background:
      'radial-gradient(2px 2px at 20% 30%, #ffe9a8 50%, transparent 51%),' +
      'radial-gradient(2px 2px at 70% 22%, #9be8ff 50%, transparent 51%),' +
      'radial-gradient(2px 2px at 82% 64%, #ff9bd6 50%, transparent 51%),' +
      'radial-gradient(2px 2px at 35% 70%, #fff2c4 50%, transparent 51%),' +
      'radial-gradient(2px 2px at 55% 48%, #b6ffe0 50%, transparent 51%)',
  });
  overlay.appendChild(specks);

  const wrap = document.createElement('div');
  Object.assign(wrap.style, { position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' });

  const kicker = document.createElement('div');
  kicker.textContent = 'A cozy walk through';
  Object.assign(kicker.style, {
    font: '600 15px/1 system-ui, sans-serif', letterSpacing: '3px', textTransform: 'uppercase',
    color: '#ffe1b0', opacity: '0.9',
  });

  const title = document.createElement('h1');
  title.textContent = 'Seoul Playlist';
  Object.assign(title.style, {
    margin: '0', font: '800 clamp(40px, 11vw, 92px)/0.95 system-ui, sans-serif',
    letterSpacing: '-1px',
    background: 'linear-gradient(180deg, #fff8f0 0%, #ffd9ec 100%)',
    WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
    textShadow: '0 0 30px rgba(34,225,255,0.35)',
    filter: 'drop-shadow(0 0 18px rgba(255,61,240,0.35))',
  });

  const sub = document.createElement('p');
  sub.textContent = 'Explore six neighborhoods. Collect culture stamps. Learn to live like a local.';
  Object.assign(sub.style, {
    margin: '4px 0 0', maxWidth: '480px', font: '400 16px/1.5 system-ui, sans-serif',
    color: '#f3e7da', opacity: '0.92', padding: '0 20px',
  });

  wrap.append(kicker, title, sub);
  overlay.appendChild(wrap);

  const start = document.createElement('button');
  start.textContent = 'Start ▸';
  start.setAttribute('aria-label', 'Start the game');
  Object.assign(start.style, {
    position: 'relative',
    appearance: 'none', cursor: 'pointer', border: '0',
    padding: '16px 44px', borderRadius: '999px',
    font: '700 19px/1 system-ui, sans-serif', letterSpacing: '0.5px',
    color: '#1b1f44',
    background: 'linear-gradient(180deg, #fff 0%, #ffe9c4 100%)',
    boxShadow: '0 10px 30px rgba(0,0,0,0.35), 0 0 26px rgba(34,225,255,0.45)',
    transition: 'transform 120ms ease, box-shadow 160ms ease',
    touchAction: 'manipulation',
  });
  start.addEventListener('pointerenter', () => { start.style.transform = 'translateY(-2px)'; });
  start.addEventListener('pointerleave', () => { start.style.transform = 'translateY(0)'; });
  start.addEventListener('pointerdown', () => { start.style.transform = 'translateY(1px)'; });

  const hint = document.createElement('div');
  hint.textContent = 'Move: WASD / arrows / on-screen stick   ·   Interact: E or Space';
  Object.assign(hint.style, {
    position: 'relative', font: '400 13px/1.4 system-ui, sans-serif',
    color: '#e8d8c8', opacity: '0.8', padding: '0 20px',
  });

  overlay.append(start, hint);
  root.appendChild(overlay);

  return new Promise((resolve) => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      try { game.audio && game.audio.unlock && game.audio.unlock(); } catch (_) { /* audio optional */ }
      overlay.style.opacity = '0';
      window.removeEventListener('keydown', onKey);
      setTimeout(() => { overlay.remove(); resolve(); }, 440);
    };
    const onKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') { e.preventDefault(); go(); }
    };
    start.addEventListener('click', go);
    window.addEventListener('keydown', onKey);
  });
}
