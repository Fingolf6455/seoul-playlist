// Webtoon-by-day <-> neon-by-night UI theme.
//
// `skinTokens(nightFactor)` is a PURE function: nightFactor 0..1 -> a plain
// object of CSS custom-property values. Day (0) = warm webtoon (cream panels,
// ink text, soft rounded shadows). Night (1) = neon (dark glass panels, cyan /
// magenta glow, same shapes). `applySkin` writes those tokens onto a DOM root
// and flips a `neon`/`day` class so panels can do non-token tweaks via CSS.

// --- pure colour helpers (tested) ---------------------------------------

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex(n) {
  return Math.round(clamp01(n / 255) * 255).toString(16).padStart(2, '0');
}

// Linear blend between two "#rrggbb" colours by t (0..1). PURE.
export function lerpHex(a, b, t) {
  const k = clamp01(t);
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = ca.r + (cb.r - ca.r) * k;
  const g = ca.g + (cb.g - ca.g) * k;
  const bl = ca.b + (cb.b - ca.b) * k;
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

// rgba() string blend (keeps an alpha channel). PURE.
export function rgbaMix(a, b, t, alpha) {
  const k = clamp01(t);
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(ca.r + (cb.r - ca.r) * k);
  const g = Math.round(ca.g + (cb.g - ca.g) * k);
  const bl = Math.round(ca.b + (cb.b - ca.b) * k);
  return `rgba(${r},${g},${bl},${alpha})`;
}

// Day / night anchor palette. The two ends of every token.
const DAY = {
  panelBg: '#fff6e9',
  panelBg2: '#ffeccf',
  text: '#3a2c20',
  textDim: '#8a7458',
  accent: '#ff8fab',
  accent2: '#ffb454',
  border: '#e7c79a',
  scrim: '#3a2c2055',
  glow: '#00000000',
  promptBg: '#fff6e9',
  promptText: '#3a2c20',
};

const NIGHT = {
  panelBg: '#121a33',
  panelBg2: '#0c1226',
  text: '#eafcff',
  textDim: '#7fa8c9',
  accent: '#22e1ff',
  accent2: '#ff3df0',
  border: '#2bd1ff',
  scrim: '#040814cc',
  glow: '#22e1ff',
  promptBg: '#0c1226',
  promptText: '#eafcff',
};

// PURE: nightFactor -> { '--token': value } map (no DOM, no Three).
export function skinTokens(nightFactor) {
  const n = clamp01(nightFactor);
  const glowAlpha = 0.0 + n * 0.55; // glow only emerges at night
  return {
    '--night': String(n.toFixed(3)),
    '--panel-bg': lerpHex(DAY.panelBg, NIGHT.panelBg, n),
    '--panel-bg2': lerpHex(DAY.panelBg2, NIGHT.panelBg2, n),
    '--text': lerpHex(DAY.text, NIGHT.text, n),
    '--text-dim': lerpHex(DAY.textDim, NIGHT.textDim, n),
    '--accent': lerpHex(DAY.accent, NIGHT.accent, n),
    '--accent2': lerpHex(DAY.accent2, NIGHT.accent2, n),
    '--border': lerpHex(DAY.border, NIGHT.border, n),
    '--scrim': n < 0.5 ? DAY.scrim : NIGHT.scrim,
    '--glow': rgbaMix(NIGHT.glow, NIGHT.glow, 0, glowAlpha),
    '--prompt-bg': lerpHex(DAY.promptBg, NIGHT.promptBg, n),
    '--prompt-text': lerpHex(DAY.promptText, NIGHT.promptText, n),
    // panel radius / blur are constant (same shapes), exposed for CSS reuse
    '--panel-radius': '18px',
    '--panel-blur': n > 0.5 ? '10px' : '0px',
  };
}

// Apply tokens + day/neon class to a DOM root element.
export function applySkin(root, nightFactor) {
  if (!root) return;
  const n = clamp01(nightFactor);
  const tokens = skinTokens(n);
  for (const k in tokens) root.style.setProperty(k, tokens[k]);
  root.classList.toggle('neon', n >= 0.5);
  root.classList.toggle('day', n < 0.5);
}
