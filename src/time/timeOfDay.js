// Pure time-of-day math — no THREE, no DOM, so it runs under `node --test`.
// t is a normalized day fraction: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset.

const TWO_PI = Math.PI * 2;

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// Sun height above the horizon in [-1, 1]: -1 deep night, +1 high noon.
export function sunElevation(t) {
  return Math.sin((t - 0.25) * TWO_PI);
}

// How "night" it is in [0, 1]: 0 full day, 1 deep night.
export function nightFactor(t) {
  return clamp01(0.5 - sunElevation(t) * 0.7);
}
