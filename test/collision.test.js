import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveMovement, clampToBounds } from '../src/engine/collision.js';

test('moves freely when no colliders', () => {
  const r = resolveMovement({ x: 0, z: 0 }, { dx: 1, dz: 2 }, [], 0.4);
  assert.deepEqual(r, { x: 1, z: 2 });
});

test('pushed out of a box from the left', () => {
  const box = { minX: 1, maxX: 3, minZ: -1, maxZ: 1 };
  const r = resolveMovement({ x: 0.5, z: 0 }, { dx: 1.0, dz: 0 }, [box], 0.4);
  assert.equal(r.x, 0.6); // clamped to box.minX - radius
  assert.equal(r.z, 0);
});

test('clampToBounds keeps point inside the zone with radius', () => {
  const b = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const r = clampToBounds({ x: 10, z: -10 }, b, 0.5);
  assert.equal(r.x, 4.5);
  assert.equal(r.z, -4.5);
});
