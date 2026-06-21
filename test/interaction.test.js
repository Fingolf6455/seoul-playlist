import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestInRange } from '../src/interaction/proximity.js';

test('returns null when no anchors', () => {
  assert.equal(nearestInRange([], { x: 0, z: 0 }), null);
});

test('returns null when the only anchor is outside its radius', () => {
  const a = { id: 'far', x: 10, z: 0, radius: 3 };
  assert.equal(nearestInRange([a], { x: 0, z: 0 }), null);
});

test('returns the anchor when inside its radius', () => {
  const a = { id: 'near', x: 2, z: 0, radius: 3 };
  assert.equal(nearestInRange([a], { x: 0, z: 0 }), a);
});

test('picks the closest among several in range', () => {
  const far = { id: 'far', x: 0, z: 2.5, radius: 3 };
  const near = { id: 'near', x: 0, z: 1, radius: 3 };
  assert.equal(nearestInRange([far, near], { x: 0, z: 0 }), near);
});

test('respects each anchor own radius (big radius wins over a closer tiny one out of range)', () => {
  const tiny = { id: 'tiny', x: 1.5, z: 0, radius: 1 }; // 1.5 away, radius 1 -> out
  const wide = { id: 'wide', x: 4, z: 0, radius: 5 };   // 4 away, radius 5 -> in
  assert.equal(nearestInRange([tiny, wide], { x: 0, z: 0 }), wide);
});

test('boundary: distance exactly equal to radius is in range', () => {
  const a = { id: 'edge', x: 3, z: 0, radius: 3 };
  assert.equal(nearestInRange([a], { x: 0, z: 0 }), a);
});
