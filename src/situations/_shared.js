// Shared situation primitives (contract §2 situations/_shared.js).
// All UI lives in game.uiRoot (#ui). NO browser modals (alert/confirm/prompt).
// panel() flips game.modal on open/close so the main loop pauses avatar + interaction.

// One injected <style> for the cozy webtoon / neon spa-card look. Theme follows
// the active ui skin via the .skin-night class that ui/skin.js toggles on game.uiRoot.
let _stylesInjected = false;
function injectStyles() {
  if (_stylesInjected || typeof document === 'undefined') return;
  _stylesInjected = true;
  const style = document.createElement('style');
  style.textContent = `
    .sit-panel {
      position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
      min-width: 280px; max-width: min(440px, calc(100vw - 32px));
      max-height: calc(100vh - 48px); overflow-y: auto;
      box-sizing: border-box; padding: 20px 22px 22px;
      border-radius: 22px; z-index: 60; pointer-events: auto;
      font-family: 'Nunito', 'Segoe UI', system-ui, sans-serif;
      background: var(--sit-bg, #fff7ec);
      color: var(--sit-fg, #2a2330);
      border: 2px solid var(--sit-border, #f0c987);
      box-shadow: var(--sit-shadow, 0 18px 48px rgba(120, 80, 30, 0.28));
      animation: sit-pop 220ms cubic-bezier(0.2, 0.9, 0.3, 1.3) both;
    }
    .sit-panel.sit-neon {
      --sit-bg: rgba(14, 16, 34, 0.92);
      --sit-fg: #eafcff;
      --sit-border: rgba(0, 234, 255, 0.55);
      --sit-shadow: 0 0 0 1px rgba(255, 0, 200, 0.25), 0 20px 56px rgba(0, 234, 255, 0.30);
      backdrop-filter: blur(8px);
    }
    .skin-night .sit-panel {
      --sit-bg: rgba(14, 16, 34, 0.92);
      --sit-fg: #eafcff;
      --sit-border: rgba(0, 234, 255, 0.55);
      --sit-shadow: 0 0 0 1px rgba(255, 0, 200, 0.25), 0 20px 56px rgba(0, 234, 255, 0.30);
      backdrop-filter: blur(8px);
    }
    .sit-title {
      margin: 0 0 12px; font-size: 22px; font-weight: 800; letter-spacing: 0.2px;
      color: var(--sit-title, #d9534f);
    }
    .sit-neon .sit-title, .skin-night .sit-panel .sit-title { color: var(--sit-title, #00eaff); }
    .sit-body { display: flex; flex-direction: column; gap: 12px; }
    .sit-body p { margin: 0; line-height: 1.45; font-size: 16px; }
    .sit-btn {
      appearance: none; cursor: pointer; pointer-events: auto;
      font: inherit; font-weight: 800; font-size: 16px;
      padding: 12px 18px; border-radius: 14px;
      border: 2px solid var(--sit-btn-border, #d9534f);
      background: var(--sit-btn-bg, #ffe2c2);
      color: var(--sit-btn-fg, #7a2e1e);
      transition: transform 120ms ease, filter 120ms ease;
    }
    .sit-btn:hover { filter: brightness(1.06); }
    .sit-btn:active { transform: scale(0.96); }
    .sit-btn:focus-visible { outline: 3px solid rgba(255, 180, 80, 0.7); outline-offset: 2px; }
    .sit-neon .sit-btn, .skin-night .sit-panel .sit-btn {
      --sit-btn-border: rgba(0, 234, 255, 0.7);
      --sit-btn-bg: rgba(0, 234, 255, 0.12);
      --sit-btn-fg: #eafcff;
      box-shadow: 0 0 14px rgba(0, 234, 255, 0.25);
    }
    @keyframes sit-pop {
      from { opacity: 0; transform: translate(-50%, -46%) scale(0.92); }
      to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
    }
    @media (prefers-reduced-motion: reduce) { .sit-panel { animation: none; } }
  `;
  document.head.appendChild(style);
}

// Centered card panel in game.uiRoot. Sets game.modal=true on open, false on close.
export function panel(game, { title = '', neon = true } = {}) {
  injectStyles();
  game.modal = true;

  const el = document.createElement('div');
  el.className = 'sit-panel' + (neon ? ' sit-neon' : '');
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');

  const titleEl = document.createElement('h2');
  titleEl.className = 'sit-title';
  titleEl.textContent = title;
  if (title) el.setAttribute('aria-label', title);

  const body = document.createElement('div');
  body.className = 'sit-body';

  el.appendChild(titleEl);
  el.appendChild(body);
  game.uiRoot.appendChild(el);

  let closed = false;
  return {
    el,
    body,
    setTitle(t) { titleEl.textContent = t; if (t) el.setAttribute('aria-label', t); },
    close() {
      if (closed) return;
      closed = true;
      if (el.parentNode) el.parentNode.removeChild(el);
      game.modal = false;
    },
  };
}

// Wait for any tap / Enter / Space. Resolves once, cleans up its listeners.
export function waitTap(game) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') { resolve(); return; }
    const done = () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
      resolve();
    };
    const onPointer = () => done();
    const onKey = (e) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        done();
      }
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
  });
}

// Speak a line: route through subtitle (a11y, contract §0) then wait for tap/Enter.
export async function say(game, text) {
  game.ui.subtitle(text);
  await waitTap(game);
}

// Award completion + report result. If ok && spot: stamp the passport.
export function finish(game, spot, ok = true) {
  if (ok && spot) game.passport.complete(spot);
  return { completed: !!ok };
}

// A styled action button for use inside a panel body.
export function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'sit-btn';
  b.textContent = label;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}
