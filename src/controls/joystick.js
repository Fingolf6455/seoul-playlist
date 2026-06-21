// On-screen thumbstick for touch devices. Mounts into the #ui overlay.
export function createJoystick(uiRoot) {
  const base = document.createElement('div');
  const knob = document.createElement('div');
  Object.assign(base.style, {
    position: 'fixed', left: '24px', bottom: '24px', width: '120px', height: '120px',
    borderRadius: '50%', background: 'rgba(255,255,255,0.12)',
    border: '2px solid rgba(255,255,255,0.3)', touchAction: 'none', display: 'none', zIndex: '20',
  });
  Object.assign(knob.style, {
    position: 'absolute', left: '35px', top: '35px', width: '50px', height: '50px',
    borderRadius: '50%', background: 'rgba(255,255,255,0.5)',
  });
  base.appendChild(knob); uiRoot.appendChild(base);

  let active = false, id = null, vec = { x: 0, z: 0 };
  const R = 45;
  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) base.style.display = 'block';

  const center = () => ({ x: base.offsetLeft + 60, y: base.offsetTop + 60 });
  const move = (e) => {
    const c = center();
    let dx = e.clientX - c.x, dy = e.clientY - c.y;
    const len = Math.hypot(dx, dy) || 1;
    const cl = Math.min(len, R);
    dx = (dx / len) * cl; dy = (dy / len) * cl;
    knob.style.left = `${35 + dx}px`; knob.style.top = `${35 + dy}px`;
    vec = { x: dx / R, z: dy / R };
  };
  const end = (e) => {
    if (e.pointerId !== id) return;
    active = false; vec = { x: 0, z: 0 };
    knob.style.left = '35px'; knob.style.top = '35px';
  };
  base.addEventListener('pointerdown', (e) => { active = true; id = e.pointerId; base.setPointerCapture(id); move(e); });
  base.addEventListener('pointermove', (e) => { if (active && e.pointerId === id) move(e); });
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);

  return { getMove() { return vec; }, show() { base.style.display = 'block'; } };
}
