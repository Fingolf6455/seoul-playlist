export function createKeyboard() {
  const keys = {};
  const down = (e) => { keys[e.code] = true; };
  const up = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return {
    getMove() {
      let x = 0, z = 0;
      if (keys.KeyW || keys.ArrowUp) z -= 1;
      if (keys.KeyS || keys.ArrowDown) z += 1;
      if (keys.KeyA || keys.ArrowLeft) x -= 1;
      if (keys.KeyD || keys.ArrowRight) x += 1;
      return { x, z };
    },
    isDown(code) { return !!keys[code]; },
    dispose() { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); },
  };
}
