// Settings panel. A small gear button (top-right) opens a cozy/neon panel of
// toggles bound to game.settings. Each control applies immediately to the live
// systems (quality.set / composer.setSobel / time.toggle/setAuto /
// audio.toggleMute) and persists via game.save.save().
//
// createSettings(game) -> { open(), close(), button }

function row(label, control) {
  const r = document.createElement('div');
  Object.assign(r.style, {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    gap: '16px', padding: '10px 2px', borderBottom: '1px solid var(--border, #0002)',
  });
  const l = document.createElement('span');
  l.textContent = label;
  Object.assign(l.style, { font: '500 15px/1.3 system-ui, sans-serif', color: 'var(--text, #222)' });
  r.append(l, control);
  return r;
}

function toggle(initial, onChange) {
  const btn = document.createElement('button');
  btn.setAttribute('role', 'switch');
  let on = !!initial;
  Object.assign(btn.style, {
    appearance: 'none', cursor: 'pointer', border: '0', position: 'relative',
    width: '52px', height: '30px', borderRadius: '999px', flex: '0 0 auto',
    transition: 'background 160ms ease', touchAction: 'manipulation',
  });
  const knob = document.createElement('span');
  Object.assign(knob.style, {
    position: 'absolute', top: '3px', left: '3px', width: '24px', height: '24px',
    borderRadius: '50%', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
    transition: 'left 160ms ease',
  });
  btn.appendChild(knob);
  const paint = () => {
    btn.style.background = on ? 'var(--accent, #ff8fab)' : 'rgba(120,120,120,0.4)';
    knob.style.left = on ? '25px' : '3px';
    btn.setAttribute('aria-checked', String(on));
  };
  paint();
  btn.addEventListener('click', () => { on = !on; paint(); onChange(on); });
  return { el: btn, set(v) { on = !!v; paint(); }, get() { return on; } };
}

function segmented(options, initial, onChange) {
  const wrap = document.createElement('div');
  Object.assign(wrap.style, {
    display: 'inline-flex', borderRadius: '10px', overflow: 'hidden',
    border: '1px solid var(--border, #0003)', flex: '0 0 auto',
  });
  let value = initial;
  const buttons = [];
  const paint = () => {
    for (const b of buttons) {
      const sel = b.dataset.value === value;
      b.style.background = sel ? 'var(--accent, #ff8fab)' : 'transparent';
      b.style.color = sel ? '#1b1f44' : 'var(--text, #222)';
      b.style.fontWeight = sel ? '700' : '500';
    }
  };
  for (const opt of options) {
    const b = document.createElement('button');
    b.textContent = opt.label;
    b.dataset.value = opt.value;
    Object.assign(b.style, {
      appearance: 'none', cursor: 'pointer', border: '0',
      padding: '7px 14px', font: '500 14px/1 system-ui, sans-serif',
      touchAction: 'manipulation', transition: 'background 120ms ease',
    });
    b.addEventListener('click', () => { value = opt.value; paint(); onChange(value); });
    buttons.push(b); wrap.appendChild(b);
  }
  paint();
  return { el: wrap, set(v) { value = v; paint(); } };
}

export function createSettings(game) {
  const root = game.uiRoot;
  const isDesktop = !(game.quality && game.quality.isMobile);

  // gear button
  const button = document.createElement('button');
  button.textContent = '⚙';
  button.setAttribute('aria-label', 'Settings');
  Object.assign(button.style, {
    position: 'fixed', top: 'calc(env(safe-area-inset-top, 0px) + 14px)', right: '14px',
    width: '44px', height: '44px', borderRadius: '50%',
    appearance: 'none', cursor: 'pointer', border: '1px solid var(--border, #fff4)',
    background: 'var(--panel-bg, rgba(255,246,233,0.9))', color: 'var(--text, #222)',
    font: '700 20px/1 system-ui, sans-serif',
    boxShadow: '0 4px 14px rgba(0,0,0,0.25), 0 0 14px var(--glow, transparent)',
    backdropFilter: 'blur(var(--panel-blur, 0px))',
    zIndex: '60', touchAction: 'manipulation', pointerEvents: 'auto',
  });
  root.appendChild(button);

  // backdrop + panel
  const backdrop = document.createElement('div');
  Object.assign(backdrop.style, {
    position: 'fixed', inset: '0', display: 'none', alignItems: 'center', justifyContent: 'center',
    background: 'var(--scrim, rgba(20,16,12,0.45))', zIndex: '70', pointerEvents: 'auto',
  });

  const panel = document.createElement('div');
  Object.assign(panel.style, {
    width: 'min(420px, 92vw)', maxHeight: '86vh', overflowY: 'auto',
    padding: '20px 22px', borderRadius: 'var(--panel-radius, 18px)',
    background: 'var(--panel-bg, #fff6e9)', color: 'var(--text, #222)',
    border: '1px solid var(--border, #e7c79a)',
    boxShadow: '0 18px 50px rgba(0,0,0,0.4), 0 0 26px var(--glow, transparent)',
    backdropFilter: 'blur(var(--panel-blur, 0px))', fontFamily: 'system-ui, sans-serif',
  });

  const header = document.createElement('div');
  Object.assign(header.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' });
  const h = document.createElement('h2');
  h.textContent = 'Settings';
  Object.assign(h.style, { margin: '0', font: '800 22px/1 system-ui, sans-serif', color: 'var(--text, #222)' });
  const x = document.createElement('button');
  x.textContent = '✕'; x.setAttribute('aria-label', 'Close settings');
  Object.assign(x.style, {
    appearance: 'none', cursor: 'pointer', border: '0', background: 'transparent',
    font: '700 20px/1 system-ui, sans-serif', color: 'var(--text-dim, #888)', padding: '4px 8px',
  });
  header.append(h, x);
  panel.appendChild(header);

  const s = game.settings;

  // --- reduce motion ---
  const tReduce = toggle(s.reduceMotion, (on) => {
    s.reduceMotion = on;
    game.save && game.save.save();
  });
  panel.appendChild(row('Reduce motion', tReduce.el));

  // --- quality tier ---
  const segQuality = segmented(
    [{ label: 'Low', value: 'low' }, { label: 'Mid', value: 'mid' }, { label: 'High', value: 'high' }],
    s.qualityTier || (game.quality && game.quality.tier) || 'mid',
    (tier) => {
      s.qualityTier = tier;
      if (game.quality && game.quality.set) {
        const caps = { low: { pixelRatioCap: 1, bloom: false, particles: 0.3 },
          mid: { pixelRatioCap: 1.5, bloom: true, particles: 0.6 },
          high: { pixelRatioCap: 2, bloom: true, particles: 1 } }[tier];
        game.quality.set({ tier, ...caps });
      }
      game.save && game.save.save();
    },
  );
  panel.appendChild(row('Quality', segQuality.el));

  // --- mute ---
  const tMute = toggle(s.muted, (on) => {
    s.muted = on;
    if (game.audio && game.audio.toggleMute && game.audio.muted !== on) game.audio.toggleMute();
    game.save && game.save.save();
  });
  panel.appendChild(row('Mute audio', tMute.el));

  // --- Sobel city-ink (desktop only) ---
  let segSobelSet = null;
  if (isDesktop) {
    const tSobel = toggle(s.sobel, (on) => {
      s.sobel = on;
      if (game.quality && game.quality.set) game.quality.set({ sobel: on });
      if (game.composer && game.composer.setSobel) game.composer.setSobel(on);
      game.save && game.save.save();
    });
    segSobelSet = tSobel.set;
    panel.appendChild(row('City-ink edges (Sobel)', tSobel.el));
  }

  // --- day / night ---
  // autoTime drives the live time-of-day cycle; the segmented control also lets
  // the player jump straight to day or night via time.toggle().
  const tAuto = toggle(s.autoTime, (on) => {
    s.autoTime = on;
    if (game.time && game.time.setAuto) game.time.setAuto(on);
    game.save && game.save.save();
  });
  panel.appendChild(row('Auto day / night cycle', tAuto.el));

  const jump = document.createElement('div');
  Object.assign(jump.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', padding: '10px 2px' });
  const jl = document.createElement('span');
  jl.textContent = 'Jump time';
  Object.assign(jl.style, { font: '500 15px/1.3 system-ui, sans-serif', color: 'var(--text, #222)' });
  const jb = document.createElement('button');
  jb.textContent = 'Toggle day ⇄ night';
  Object.assign(jb.style, {
    appearance: 'none', cursor: 'pointer', border: '1px solid var(--border, #0003)',
    background: 'transparent', color: 'var(--text, #222)', padding: '7px 14px',
    borderRadius: '10px', font: '600 14px/1 system-ui, sans-serif', touchAction: 'manipulation',
  });
  jb.addEventListener('click', () => {
    if (game.time && game.time.toggle) game.time.toggle();
    game.save && game.save.save();
  });
  jump.append(jl, jb);
  panel.appendChild(jump);

  backdrop.appendChild(panel);
  root.appendChild(backdrop);

  function open() {
    // sync controls to current settings before showing
    tReduce.set(s.reduceMotion);
    segQuality.set(s.qualityTier || (game.quality && game.quality.tier) || 'mid');
    tMute.set(s.muted);
    if (segSobelSet) segSobelSet(s.sobel);
    tAuto.set(s.autoTime);
    backdrop.style.display = 'flex';
    game.modal = true;
  }
  function close() {
    backdrop.style.display = 'none';
    game.modal = false;
  }

  button.addEventListener('click', () => (backdrop.style.display === 'flex' ? close() : open()));
  x.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });

  return { open, close, button };
}
