// Pure ambient-wander step for NPCs. No THREE, no DOM — runs under node --test.
//
// state: { x, z, tx, tz, facing, pauseT, moving }
//   x,z      : current position (XZ plane, y is always 0 in the world)
//   tx,tz    : current wander target
//   facing   : heading in radians (atan2(dx,dz) — forward is -Z, matches avatar)
//   pauseT   : seconds remaining of an idle pause (>0 => standing still)
//   moving   : whether the NPC stepped this frame (drives walk vs idle anim)
//
// opts: { ox, oz, radius, speed=1.2, arrive=0.25, pauseMin=0.8, pauseMax=2.6, rand=Math.random }
//   ox,oz    : spawn origin the NPC wanders around
//   radius   : max distance from origin a target may be picked
//   rand     : injectable 0..1 source so tests are deterministic
//
// Returns a NEW state object (never mutates the input).

export function initWanderState(ox, oz) {
  return { x: ox, z: oz, tx: ox, tz: oz, facing: 0, pauseT: 0, moving: false };
}

// Pick a new target uniformly within `radius` of the origin (uses two rand draws).
export function pickTarget(ox, oz, radius, rand = Math.random) {
  const ang = rand() * Math.PI * 2;
  const r = Math.sqrt(rand()) * radius; // sqrt -> uniform over the disc
  return { tx: ox + Math.cos(ang) * r, tz: oz + Math.sin(ang) * r };
}

export function pickPause(pauseMin, pauseMax, rand = Math.random) {
  return pauseMin + rand() * (pauseMax - pauseMin);
}

export function stepWander(state, dt, opts) {
  const {
    ox, oz, radius,
    speed = 1.2,
    arrive = 0.25,
    pauseMin = 0.8,
    pauseMax = 2.6,
    rand = Math.random,
  } = opts;

  let { x, z, tx, tz, facing, pauseT } = state;

  // Paused / idling: count the timer down, then pick a fresh target.
  if (pauseT > 0) {
    pauseT = Math.max(0, pauseT - dt);
    if (pauseT === 0) {
      const t = pickTarget(ox, oz, radius, rand);
      tx = t.tx; tz = t.tz;
    }
    return { x, z, tx, tz, facing, pauseT, moving: false };
  }

  const dx = tx - x;
  const dz = tz - z;
  const dist = Math.hypot(dx, dz);

  // Reached the target: stop and start an idle pause.
  if (dist <= arrive) {
    return { x, z, tx, tz, facing, pauseT: pickPause(pauseMin, pauseMax, rand), moving: false };
  }

  // Walk toward the target, never overshooting it.
  const ux = dx / dist;
  const uz = dz / dist;
  const stepLen = Math.min(speed * dt, dist);
  x += ux * stepLen;
  z += uz * stepLen;
  facing = Math.atan2(ux, uz); // forward = -Z convention (same as avatar.js)

  return { x, z, tx, tz, facing, pauseT: 0, moving: true };
}
