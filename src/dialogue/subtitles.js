// Bottom caption bar. Every line of teaching/dialogue text is mirrored here
// for accessibility (contract A11y rule). createUI uses this for `subtitle`.
//
// createSubtitles(uiRoot) -> { show(text), clear(), el }

export function createSubtitles(uiRoot) {
  const bar = document.createElement('div');
  bar.className = 'sp-subtitle';
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  Object.assign(bar.style, {
    position: 'fixed',
    left: '50%',
    bottom: '6%',
    transform: 'translateX(-50%) translateY(8px)',
    maxWidth: 'min(720px, 88vw)',
    padding: '10px 18px',
    borderRadius: '14px',
    background: 'var(--scrim, rgba(20,16,12,0.55))',
    color: 'var(--prompt-text, #fff)',
    font: '500 17px/1.4 system-ui, sans-serif',
    textAlign: 'center',
    textShadow: '0 1px 2px rgba(0,0,0,0.5)',
    letterSpacing: '0.2px',
    pointerEvents: 'none',
    opacity: '0',
    transition: 'opacity 160ms ease, transform 160ms ease',
    zIndex: '40',
    boxShadow: '0 0 0 1px var(--border, transparent), 0 0 18px var(--glow, transparent)',
  });
  uiRoot.appendChild(bar);

  let hideTimer = null;

  function show(text) {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (!text) return clear();
    bar.textContent = text;
    bar.style.opacity = '1';
    bar.style.transform = 'translateX(-50%) translateY(0)';
  }

  function clear() {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    bar.style.opacity = '0';
    bar.style.transform = 'translateX(-50%) translateY(8px)';
    hideTimer = setTimeout(() => { bar.textContent = ''; }, 200);
  }

  return { show, clear, el: bar };
}
