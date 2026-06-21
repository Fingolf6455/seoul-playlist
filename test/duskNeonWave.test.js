import { test } from 'node:test';
import assert from 'node:assert/strict';
import { staggerOrder } from '../src/time/duskNeonWave.js';

test('orders sign indices nearest-first from the origin', () => {
  const signs = [
    { x: 10, z: 0 },  // index 0, far
    { x: 1, z: 0 },   // index 1, near
    { x: 5, z: 0 },   // index 2, mid
  ];
  assert.deepEqual(staggerOrder(signs, { x: 0, z: 0 }), [1, 2, 0]);
});

test('uses 2D XZ distance (diagonal counts)', () => {
  const signs = [
    { x: 3, z: 4 },   // index 0, distance 5
    { x: 0, z: 2 },   // index 1, distance 2
    { x: 3, z: 0 },   // index 2, distance 3
  ];
  assert.deepEqual(staggerOrder(signs, { x: 0, z: 0 }), [1, 2, 0]);
});

test('ties keep stable original order', () => {
  const signs = [
    { x: 0, z: 1 },   // index 0
    { x: 1, z: 0 },   // index 1, same distance as 0
    { x: -1, z: 0 },  // index 2, same distance
  ];
  assert.deepEqual(staggerOrder(signs, { x: 0, z: 0 }), [0, 1, 2]);
});

test('origin offset shifts the ordering', () => {
  const signs = [
    { x: 0, z: 0 },   // index 0
    { x: 10, z: 0 },  // index 1
  ];
  assert.deepEqual(staggerOrder(signs, { x: 9, z: 0 }), [1, 0]);
});

test('empty signs returns empty order', () => {
  assert.deepEqual(staggerOrder([], { x: 0, z: 0 }), []);
});
