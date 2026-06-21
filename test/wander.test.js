import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initWanderState, pickTarget, pickPause, stepWander } from '../src/characters/wander.js';

// Deterministic rand: cycles through a fixed sequence.
function seq(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

test('initWanderState starts at the origin, idle, not moving', () => {
  const s = initWanderState(3, -2);
  assert.equal(s.x, 3);
  assert.equal(s.z, -2);
  assert.equal(s.tx, 3);
  assert.equal(s.tz, -2);
  assert.equal(s.pauseT, 0);
  assert.equal(s.moving, false);
});

test('pickTarget stays within the radius of the origin', () => {
  const r = seq([0.37, 0.81, 0.05, 0.99, 0.5, 0.5]);
  for (let i = 0; i < 3; i++) {
    const t = pickTarget(10, -5, 4, r);
    const dist = Math.hypot(t.tx - 10, t.tz - (-5));
    assert.ok(dist <= 4 + 1e-9, `target ${dist} should be <= radius`);
  }
});

test('pickTarget at radius 0 returns the origin', () => {
  const t = pickTarget(2, 2, 0, seq([0.42, 0.7]));
  assert.equal(t.tx, 2);
  assert.equal(t.tz, 2);
});

test('pickPause is within [min,max]', () => {
  assert.equal(pickPause(1, 3, () => 0), 1);
  assert.equal(pickPause(1, 3, () => 1), 3);
  assert.equal(pickPause(1, 3, () => 0.5), 2);
});

test('stepWander walks toward the target and reports moving', () => {
  // Target straight ahead on +X; pure motion, no rand draw needed while moving.
  let s = { x: 0, z: 0, tx: 10, tz: 0, facing: 0, pauseT: 0, moving: false };
  s = stepWander(s, 1, { ox: 0, oz: 0, radius: 10, speed: 2 });
  assert.equal(s.moving, true);
  assert.ok(Math.abs(s.x - 2) < 1e-9, 'advances by speed*dt');
  assert.equal(s.z, 0);
  // Faces +X: atan2(1,0) = PI/2.
  assert.ok(Math.abs(s.facing - Math.PI / 2) < 1e-9);
});

test('stepWander never overshoots the target', () => {
  let s = { x: 0, z: 0, tx: 1, tz: 0, facing: 0, pauseT: 0, moving: false };
  s = stepWander(s, 1, { ox: 0, oz: 0, radius: 5, speed: 100 });
  assert.equal(s.x, 1, 'clamped to target, not past it');
  assert.equal(s.z, 0);
});

test('reaching the target starts an idle pause (moving=false)', () => {
  // Already within arrive distance -> should pause, not move.
  let s = { x: 0.9, z: 0, tx: 1, tz: 0, facing: 0, pauseT: 0, moving: true };
  s = stepWander(s, 0.016, { ox: 0, oz: 0, radius: 5, arrive: 0.25, pauseMin: 1, pauseMax: 1 });
  assert.equal(s.moving, false);
  assert.equal(s.pauseT, 1);
  // Position unchanged while arriving.
  assert.equal(s.x, 0.9);
});

test('pause counts down and picks a new target when it expires', () => {
  const r = seq([0.25, 0.6]); // used by pickTarget when pause hits 0
  let s = { x: 1, z: 1, tx: 1, tz: 1, facing: 0, pauseT: 0.5, moving: false };
  // Halfway through the pause: still idle, target unchanged.
  s = stepWander(s, 0.2, { ox: 0, oz: 0, radius: 4, rand: r });
  assert.equal(s.moving, false);
  assert.ok(Math.abs(s.pauseT - 0.3) < 1e-9);
  assert.equal(s.tx, 1);
  // Finish the pause: a fresh target is chosen within radius of the origin.
  s = stepWander(s, 0.5, { ox: 0, oz: 0, radius: 4, rand: r });
  assert.equal(s.pauseT, 0);
  const dist = Math.hypot(s.tx - 0, s.tz - 0);
  assert.ok(dist <= 4 + 1e-9);
});

test('stepWander returns a new object (does not mutate input)', () => {
  const s0 = { x: 0, z: 0, tx: 5, tz: 0, facing: 0, pauseT: 0, moving: false };
  const s1 = stepWander(s0, 0.5, { ox: 0, oz: 0, radius: 5, speed: 1 });
  assert.notEqual(s1, s0);
  assert.equal(s0.x, 0, 'original untouched');
});
