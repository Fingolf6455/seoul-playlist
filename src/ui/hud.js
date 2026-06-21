// HUD / UI system. All on-screen panels live in game.uiRoot (#ui). No browser
// modals. Cozy webtoon by day, neon by night, driven by setSkin(nightFactor)
// via applySkin. Subtitles are delegated to createSubtitles (A11y bar).
//
// createUI(game) -> per contract section 2.

import { applySkin } from './skin.js';
import { createSubtitles } from '../dialogue/subtitles.js';

let styleInjected = false;
function injectStyle() {
  if (styleInjected) return;
  styleInjected = true;
  const css = `
  #ui .sp-card-actions button:hover,
  #ui .sp-card-actions button:focus-visible { transform: translateY(-1px); }
  #ui .neon .sp-panel,
  #ui .neon .sp-card { box-shadow: 0 18px 50px rgba(0,0,0,0.5), 0 0 28px var(--glow); }
  #ui *::-webkit-scrollbar { width: 8px; }
  #ui *::-webkit-scrollbar-thumb { background: var(--border); border-radius: 8px; }
  @keyframes sp-banner-in { 0% { opacity: 0; transform: translateX(-50%) translateY(-12px); }
                            12% { opacity: 1; transform: translateX(-50%) translateY(0); }
                            88% { opacity: 1; transform: translateX(-50%) translateY(0); }
                            100% { opacity: 0; transform: translateX(-50%) translateY(-12px); } }
  `;
  const tag = document.createElement('style');
  tag.textContent = css;
  document.head.appendChild(tag);
}

const panelBase = {
  background: 'var(--panel-bg, #fff6e9)', color: 'var(--text, #3a2c20)',
  border: '1px solid var(--border, #e7c79a)', borderRadius: 'var(--panel-radius, 18px)',
  boxShadow: '0 14px 40px rgba(0,0,0,0.3)', backdropFilter: 'blur(var(--panel-blur, 0px))',
  fontFamily: 'system-ui, sans-serif',
};

function makeButton(label, onClick, { primary = false } = {}) {
  const b = document.createElement('button');
  b.textContent = label;
  Object.assign(b.style, {
    appearance: 'none', cursor: 'pointer', border: primary ? '0' : '1px solid var(--border, #0003)',
    padding: '11px 20px', borderRadius: '12px',
    font: '600 15px/1 system-ui, sans-serif',
    color: primary ? '#1b1f44' : 'var(--text, #3a2c20)',
    background: primary ? 'var(--accent, #ff8fab)' : 'transparent',
    boxShadow: primary ? '0 6px 16px rgba(0,0,0,0.2), 0 0 14px var(--glow, transparent)' : 'none',
    transition: 'transform 120ms ease, background 120ms ease',
    touchAction: 'manipulation',
  });
  b.addEventListener('click', onClick);
  return b;
}

export function createUI(game) {
  injectStyle();
  const root = game.uiRoot;
  applySkin(root, 0);

  const subtitles = createSubtitles(root);

  // ---- interaction prompt (bottom-center pill above the joystick) ----
  const prompt = document.createElement('div');
  prompt.className = 'sp-prompt';
  Object.assign(prompt.style, {
    position: 'fixed', left: '50%', bottom: '18%', transform: 'translateX(-50%) translateY(10px)',
    padding: '9px 18px', borderRadius: '999px',
    background: 'var(--prompt-bg, #fff6e9)', color: 'var(--prompt-text, #3a2c20)',
    font: '600 15px/1 system-ui, sans-serif',
    border: '1px solid var(--border, #e7c79a)',
    boxShadow: '0 6px 18px rgba(0,0,0,0.25), 0 0 16px var(--glow, transparent)',
    pointerEvents: 'none', opacity: '0', transition: 'opacity 140ms ease, transform 140ms ease',
    display: 'flex', alignItems: 'center', gap: '8px', zIndex: '35',
  });
  const promptKey = document.createElement('span');
  promptKey.textContent = 'E';
  Object.assign(promptKey.style, {
    display: 'inline-grid', placeItems: 'center', minWidth: '20px', height: '20px', padding: '0 5px',
    borderRadius: '6px', background: 'var(--accent, #ff8fab)', color: '#1b1f44',
    font: '700 12px/1 system-ui, sans-serif',
  });
  const promptText = document.createElement('span');
  prompt.append(promptKey, promptText);
  root.appendChild(prompt);

  function showPrompt(text) {
    promptText.textContent = text || 'Interact';
    prompt.style.opacity = '1';
    prompt.style.transform = 'translateX(-50%) translateY(0)';
  }
  function hidePrompt() {
    prompt.style.opacity = '0';
    prompt.style.transform = 'translateX(-50%) translateY(10px)';
  }

  // ---- toast (transient, top-center) ----
  const toastWrap = document.createElement('div');
  Object.assign(toastWrap.style, {
    position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 70px)', left: '50%',
    transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', gap: '8px',
    alignItems: 'center', pointerEvents: 'none', zIndex: '55',
  });
  root.appendChild(toastWrap);

  function toast(text, ms = 1800) {
    const t = document.createElement('div');
    t.textContent = text;
    Object.assign(t.style, {
      ...panelBase, padding: '10px 18px', borderRadius: '999px',
      font: '600 14px/1.2 system-ui, sans-serif', textAlign: 'center',
      maxWidth: '80vw', opacity: '0', transform: 'translateY(-6px)',
      transition: 'opacity 180ms ease, transform 180ms ease', pointerEvents: 'none',
    });
    toastWrap.appendChild(t);
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'translateY(0)'; });
    setTimeout(() => {
      t.style.opacity = '0'; t.style.transform = 'translateY(-6px)';
      setTimeout(() => t.remove(), 220);
    }, ms);
  }

  // ---- district banner (entry name card, ~2s) ----
  const banner = document.createElement('div');
  banner.className = 'sp-banner';
  Object.assign(banner.style, {
    position: 'fixed', top: '16%', left: '50%', transform: 'translateX(-50%)',
    padding: '12px 30px', borderRadius: '14px', ...panelBase,
    font: '800 26px/1 system-ui, sans-serif', letterSpacing: '0.5px',
    display: 'none', textAlign: 'center', zIndex: '52', pointerEvents: 'none',
  });
  root.appendChild(banner);
  let bannerTimer = null;
  function showBanner(text) {
    banner.textContent = text;
    banner.style.display = 'block';
    const reduce = game.settings && game.settings.reduceMotion;
    banner.style.animation = reduce ? 'none' : 'sp-banner-in 2s ease forwards';
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { banner.style.display = 'none'; }, 2050);
  }

  // ---- culture card modal (sets game.modal) ----
  const cardBackdrop = document.createElement('div');
  Object.assign(cardBackdrop.style, {
    position: 'fixed', inset: '0', display: 'none', alignItems: 'center', justifyContent: 'center',
    background: 'var(--scrim, rgba(20,16,12,0.5))', zIndex: '80', pointerEvents: 'auto',
  });
  root.appendChild(cardBackdrop);

  function showCard(card) {
    if (!card) return;
    cardBackdrop.innerHTML = '';
    const reduceMotion = !!(game.settings && game.settings.reduceMotion);
    const el = document.createElement('div');
    el.className = 'sp-card';
    Object.assign(el.style, {
      ...panelBase, width: 'min(440px, 92vw)', padding: '24px', position: 'relative',
      opacity: '0', transform: 'scale(0.97)',
      transition: reduceMotion ? 'none' : 'opacity 200ms ease, transform 200ms ease',
    });

    const kicker = document.createElement('div');
    kicker.textContent = '★ Culture Card';
    Object.assign(kicker.style, { font: '700 12px/1 system-ui, sans-serif', letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--text-dim, #8a7458)', marginBottom: '8px' });

    const spot = document.createElement('h2');
    spot.textContent = card.spot || '';
    Object.assign(spot.style, { margin: '0 0 10px', font: '800 24px/1.1 system-ui, sans-serif', color: 'var(--text, #3a2c20)' });

    const why = document.createElement('p');
    why.textContent = card.why || '';
    Object.assign(why.style, { margin: '0 0 14px', font: '400 15px/1.5 system-ui, sans-serif', color: 'var(--text, #3a2c20)' });

    const termRow = document.createElement('div');
    Object.assign(termRow.style, {
      display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap',
      padding: '12px 14px', borderRadius: '12px', background: 'var(--panel-bg2, #ffeccf)',
      border: '1px solid var(--border, #e7c79a)', marginBottom: '14px',
    });
    if (card.term) {
      const term = document.createElement('span');
      term.textContent = card.term;
      Object.assign(term.style, { font: '800 20px/1 system-ui, sans-serif', color: 'var(--accent2, #ffb454)' });
      termRow.appendChild(term);
    }
    if (card.romanization) {
      const rom = document.createElement('span');
      rom.textContent = card.romanization;
      Object.assign(rom.style, { font: '500 15px/1 system-ui, sans-serif', color: 'var(--text-dim, #8a7458)', fontStyle: 'italic' });
      termRow.appendChild(rom);
    }

    const tip = document.createElement('p');
    tip.textContent = card.tip ? `💡 ${card.tip}` : '';
    Object.assign(tip.style, { margin: '0 0 18px', font: '400 14px/1.5 system-ui, sans-serif', color: 'var(--text-dim, #8a7458)' });

    const actions = document.createElement('div');
    actions.className = 'sp-card-actions';
    Object.assign(actions.style, { display: 'flex', justifyContent: 'flex-end' });
    actions.appendChild(makeButton('Got it!', hideCard, { primary: true }));

    el.append(kicker, spot, why);
    if (card.term || card.romanization) el.appendChild(termRow);
    if (card.tip) el.appendChild(tip);
    el.appendChild(actions);
    cardBackdrop.appendChild(el);
    cardBackdrop.style.display = 'flex';
    requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'scale(1)'; });
    game.modal = true;

    // mirror to subtitle for A11y
    const lines = [card.spot, card.why, card.tip].filter(Boolean).join('. ');
    if (lines) subtitles.show(lines);
  }
  function hideCard() {
    cardBackdrop.style.display = 'none';
    cardBackdrop.innerHTML = '';
    subtitles.clear();
    game.modal = false;
  }

  // ---- pop-cards (vocab / tip): small auto-dismissing cards, no modal lock ----
  const popWrap = document.createElement('div');
  Object.assign(popWrap.style, {
    position: 'fixed', right: '14px', top: 'calc(env(safe-area-inset-top, 0px) + 70px)',
    display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end',
    pointerEvents: 'none', zIndex: '50', maxWidth: 'min(320px, 80vw)',
  });
  root.appendChild(popWrap);

  function pushPop({ title, body, sub }) {
    const el = document.createElement('div');
    Object.assign(el.style, {
      ...panelBase, padding: '14px 16px', minWidth: '200px',
      opacity: '0', transform: 'translateX(12px)',
      transition: 'opacity 200ms ease, transform 200ms ease', pointerEvents: 'none',
    });
    const t = document.createElement('div');
    t.textContent = title || '';
    Object.assign(t.style, { font: '800 16px/1.2 system-ui, sans-serif', color: 'var(--accent2, #ffb454)', marginBottom: sub ? '2px' : '6px' });
    el.appendChild(t);
    if (sub) {
      const sEl = document.createElement('div');
      sEl.textContent = sub;
      Object.assign(sEl.style, { font: '500 13px/1.2 system-ui, sans-serif', color: 'var(--text-dim, #8a7458)', fontStyle: 'italic', marginBottom: '6px' });
      el.appendChild(sEl);
    }
    if (body) {
      const bEl = document.createElement('div');
      bEl.textContent = body;
      Object.assign(bEl.style, { font: '400 14px/1.45 system-ui, sans-serif', color: 'var(--text, #3a2c20)' });
      el.appendChild(bEl);
    }
    popWrap.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = '1'; el.style.transform = 'translateX(0)'; });
    setTimeout(() => {
      el.style.opacity = '0'; el.style.transform = 'translateX(12px)';
      setTimeout(() => el.remove(), 240);
    }, 4200);
    return el;
  }

  function vocabPop(term) {
    const list = (game.data && game.data.vocab) || [];
    const entry = list.find((v) => v.term === term) || { term };
    pushPop({ title: entry.term, sub: entry.romanization, body: entry.meaning || '' });
    const line = [entry.term, entry.romanization, entry.meaning].filter(Boolean).join(' — ');
    subtitles.show(line);
  }

  function tip(tipObj) {
    if (!tipObj) return;
    pushPop({ title: tipObj.title || 'Tip', body: tipObj.text || '' });
    const line = [tipObj.title, tipObj.text].filter(Boolean).join(': ');
    if (line) subtitles.show(line);
  }

  // ---- skin ----
  function setSkin(nightFactor) {
    applySkin(root, nightFactor);
  }

  // ---- passport delegation (wired by main: game.ui.openPassport = passportScreen.open) ----
  function openPassport() {
    if (game.passportScreen && game.passportScreen.open) game.passportScreen.open();
  }
  function closePassport() {
    if (game.passportScreen && game.passportScreen.close) game.passportScreen.close();
  }

  return {
    showPrompt, hidePrompt,
    toast,
    subtitle: (text) => subtitles.show(text),
    clearSubtitle: () => subtitles.clear(),
    banner: showBanner,
    showCard, hideCard,
    vocabPop,
    tip,
    setSkin,
    openPassport, closePassport,
    root,
  };
}
