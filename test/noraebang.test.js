import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitQuality } from '../src/situations/noraebang.js';

test('dead-center taps are perfect', () => {
  assert.equal(hitQuality(0), 'perfect');
  assert.equal(hitQuality(80), 'perfect');   // edge of the perfect window
});

test('small timing errors are great', () => {
  assert.equal(hitQuality(81), 'great');
  assert.equal(hitQuality(180), 'great');    // edge of the great window
});

test('moderate timing errors are good (still inside the zone)', () => {
  assert.equal(hitQuality(181), 'good');
  assert.equal(hitQuality(320), 'good');     // edge of the good / zone window
});

test('beyond the zone window is a miss', () => {
  assert.equal(hitQuality(321), 'miss');
  assert.equal(hitQuality(1000), 'miss');
});

test('uses absolute timing error (early vs late are symmetric)', () => {
  assert.equal(hitQuality(-80), 'perfect');
  assert.equal(hitQuality(-180), 'great');
  assert.equal(hitQuality(-320), 'good');
  assert.equal(hitQuality(-321), 'miss');
});

test('tiers are monotonic as the delta grows', () => {
  const rank = { perfect: 0, great: 1, good: 2, miss: 3 };
  let prev = -1;
  for (let d = 0; d <= 500; d += 10) {
    const r = rank[hitQuality(d)];
    assert.ok(r >= prev, `tier should not improve as delta grows (delta=${d})`);
    prev = r;
  }
});

test('a non-miss tier means the tap landed inside the target zone', () => {
  // The 'good' boundary (320ms) is exactly the visible zone half-width window,
  // so every non-miss tier corresponds to an in-zone tap.
  for (const d of [0, 80, 180, 320]) {
    assert.notEqual(hitQuality(d), 'miss');
  }
  assert.equal(hitQuality(320.0001), 'miss');
});
