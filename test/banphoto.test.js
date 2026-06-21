import { test } from 'node:test';
import assert from 'node:assert/strict';
import { id, fountainHeight, snapQuality } from '../src/situations/banphoto.js';

test('exports the situation id', () => {
  assert.equal(id, 'banphoto');
});

// --- fountainHeight ---------------------------------------------------------

test('fountainHeight is 0 at or before t=0', () => {
  assert.equal(fountainHeight(0), 0);
  assert.equal(fountainHeight(-100), 0);
});

test('fountainHeight reaches full crest exactly at the peak', () => {
  assert.equal(fountainHeight(2600, 2600), 1);
});

test('fountainHeight rises monotonically up to the peak', () => {
  let prev = -1;
  for (let t = 0; t <= 2600; t += 130) {
    const h = fountainHeight(t, 2600);
    assert.ok(h >= prev, `expected rising at t=${t}: ${h} >= ${prev}`);
    prev = h;
  }
});

test('fountainHeight stays within [0,1]', () => {
  for (let t = 0; t <= 6000; t += 100) {
    const h = fountainHeight(t, 2600);
    assert.ok(h >= 0 && h <= 1, `out of range at t=${t}: ${h}`);
  }
});

test('fountainHeight eases back down after the crest but never fully off', () => {
  const past = fountainHeight(3600, 2600); // after the peak
  assert.ok(past < 1, 'should be below crest after the peak');
  assert.ok(past > 0.4, 'should still be falling, above the settle floor');
});

test('fountainHeight settles to a calm base far past the tail', () => {
  assert.equal(fountainHeight(10000, 2600), 0.4);
});

test('fountainHeight guards a non-positive peak', () => {
  assert.equal(fountainHeight(1000, 0), 0);
  assert.equal(fountainHeight(1000, -5), 0);
});

// --- snapQuality ------------------------------------------------------------

test('snapQuality: a dead-on snap is perfect with full score', () => {
  const r = snapQuality(0);
  assert.equal(r.grade, 'perfect');
  assert.equal(r.score, 1);
});

test('snapQuality: within the perfect window stays perfect', () => {
  assert.equal(snapQuality(180).grade, 'perfect');
  assert.equal(snapQuality(-150).grade, 'perfect'); // magnitude only
});

test('snapQuality: just outside the window is great, not perfect', () => {
  const r = snapQuality(300);
  assert.equal(r.grade, 'great');
  assert.ok(r.score >= 0.6 && r.score <= 0.99);
});

test('snapQuality: far-off snaps still reward a nice keepsake (never a miss)', () => {
  const r = snapQuality(5000);
  assert.equal(r.grade, 'nice');
  assert.equal(r.score, 0.4);
});

test('snapQuality: great-band score falls off as delta grows', () => {
  const near = snapQuality(200).score;
  const far = snapQuality(560).score;
  assert.ok(near > far, `closer snap should score higher: ${near} > ${far}`);
});

test('snapQuality: handles garbage input as a zero delta (perfect)', () => {
  assert.equal(snapQuality('nonsense').grade, 'perfect');
  assert.equal(snapQuality(undefined).grade, 'perfect');
  assert.equal(snapQuality(NaN).grade, 'perfect');
});

test('snapQuality: respects a custom window', () => {
  // With a tiny 50ms window, a 100ms delta is no longer perfect.
  assert.equal(snapQuality(100, 50).grade, 'great');
  assert.equal(snapQuality(40, 50).grade, 'perfect');
});
