import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  beatHitQuality,
  isHit,
  beatPoints,
  crowdCheer,
  buskingPassed,
  PERFECT_MS,
  GREAT_MS,
  GOOD_MS,
  TOTAL_BEATS,
} from '../src/situations/busking.js';

test('beatHitQuality buckets by absolute timing offset', () => {
  assert.equal(beatHitQuality(0), 'perfect');
  assert.equal(beatHitQuality(PERFECT_MS), 'perfect');
  assert.equal(beatHitQuality(-PERFECT_MS), 'perfect');
  assert.equal(beatHitQuality(PERFECT_MS + 1), 'great');
  assert.equal(beatHitQuality(GREAT_MS), 'great');
  assert.equal(beatHitQuality(GREAT_MS + 1), 'good');
  assert.equal(beatHitQuality(GOOD_MS), 'good');
  assert.equal(beatHitQuality(GOOD_MS + 1), 'miss');
});

test('beatHitQuality treats non-finite / missing taps as a miss', () => {
  assert.equal(beatHitQuality(Infinity), 'miss');
  assert.equal(beatHitQuality(-Infinity), 'miss');
  assert.equal(beatHitQuality(NaN), 'miss');
  assert.equal(beatHitQuality(undefined), 'miss');
});

test('isHit is true only for good-or-better', () => {
  assert.equal(isHit('perfect'), true);
  assert.equal(isHit('great'), true);
  assert.equal(isHit('good'), true);
  assert.equal(isHit('miss'), false);
  assert.equal(isHit('whatever'), false);
});

test('beatPoints maps quality to a score', () => {
  assert.equal(beatPoints('perfect'), 3);
  assert.equal(beatPoints('great'), 2);
  assert.equal(beatPoints('good'), 1);
  assert.equal(beatPoints('miss'), 0);
  assert.equal(beatPoints('???'), 0);
});

test('crowdCheer scales with hits and flags daebak on strong sets', () => {
  assert.equal(crowdCheer(TOTAL_BEATS).daebak, true);
  assert.equal(crowdCheer(3).daebak, true);
  assert.equal(crowdCheer(2).daebak, false);
  assert.equal(crowdCheer(1).daebak, false);
  assert.equal(crowdCheer(0).daebak, false);
  // Always returns a non-empty cheer string.
  for (let h = 0; h <= TOTAL_BEATS; h++) {
    assert.equal(typeof crowdCheer(h).cheer, 'string');
    assert.ok(crowdCheer(h).cheer.length > 0);
  }
});

test('crowdCheer clamps out-of-range / junk hit counts', () => {
  assert.equal(crowdCheer(-5).daebak, false);
  assert.equal(crowdCheer(99).daebak, true);
  assert.equal(crowdCheer(2.9).daebak, false); // floored to 2
  assert.equal(crowdCheer(NaN).daebak, false);
  assert.equal(crowdCheer(undefined).daebak, false);
});

test('buskingPassed requires landing at least half the beats', () => {
  const need = Math.ceil(TOTAL_BEATS / 2); // 2 of 4
  assert.equal(buskingPassed(need - 1), false);
  assert.equal(buskingPassed(need), true);
  assert.equal(buskingPassed(TOTAL_BEATS), true);
  assert.equal(buskingPassed(0), false);
});

test('TOTAL_BEATS matches the contract (4 beats)', () => {
  assert.equal(TOTAL_BEATS, 4);
});
