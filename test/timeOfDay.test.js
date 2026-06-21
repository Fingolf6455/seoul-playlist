import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunElevation, nightFactor } from '../src/time/timeOfDay.js';

const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('sunElevation at the four quarters of the day', () => {
  assert.ok(close(sunElevation(0), -1));    // midnight: deepest below
  assert.ok(close(sunElevation(0.25), 0));  // sunrise: horizon
  assert.ok(close(sunElevation(0.5), 1));   // noon: highest
  assert.ok(close(sunElevation(0.75), 0));  // sunset: horizon
});

test('nightFactor at the four quarters of the day', () => {
  assert.ok(close(nightFactor(0), 1));      // midnight: full night (clamped from 1.2)
  assert.ok(close(nightFactor(0.25), 0.5)); // sunrise: dusk midpoint
  assert.ok(close(nightFactor(0.5), 0));    // noon: full day (clamped from -0.2)
  assert.ok(close(nightFactor(0.75), 0.5)); // sunset: dusk midpoint
});

test('nightFactor is clamped to [0,1]', () => {
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const n = nightFactor(t);
    assert.ok(n >= 0 && n <= 1, `nightFactor(${t})=${n} out of range`);
  }
});
