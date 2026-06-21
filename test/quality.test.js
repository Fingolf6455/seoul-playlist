import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickTier } from '../src/engine/quality.js';

test('desktop (not mobile) is always high', () => {
  assert.equal(pickTier({ isMobile: false }), 'high');
  assert.equal(pickTier({ isMobile: false, deviceMemory: 2, cores: 2 }), 'high');
});

test('mobile with low memory is low', () => {
  assert.equal(pickTier({ isMobile: true, deviceMemory: 4 }), 'low');
  assert.equal(pickTier({ isMobile: true, deviceMemory: 2 }), 'low');
});

test('mobile with few cores is low', () => {
  assert.equal(pickTier({ isMobile: true, cores: 4 }), 'low');
  assert.equal(pickTier({ isMobile: true, cores: 2 }), 'low');
});

test('mobile with low memory OR few cores is low (either triggers)', () => {
  assert.equal(pickTier({ isMobile: true, deviceMemory: 8, cores: 4 }), 'low');
  assert.equal(pickTier({ isMobile: true, deviceMemory: 4, cores: 8 }), 'low');
});

test('capable mobile is mid', () => {
  assert.equal(pickTier({ isMobile: true, deviceMemory: 8, cores: 8 }), 'mid');
  assert.equal(pickTier({ isMobile: true, deviceMemory: 6, cores: 6 }), 'mid');
});

test('mobile with unknown caps falls through to mid', () => {
  assert.equal(pickTier({ isMobile: true }), 'mid');
});

test('empty caps defaults to high (isMobile defaults false)', () => {
  assert.equal(pickTier({}), 'high');
  assert.equal(pickTier(), 'high');
});
