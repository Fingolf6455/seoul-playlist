import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeRng,
  hashSeed,
  clearsAnchors,
  footprintsOverlap,
  footprintCollider,
  planBuildings,
} from '../src/world/buildingsPlan.js';

const BOUNDS = { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };

test('makeRng is deterministic for a given seed', () => {
  const a = makeRng(42);
  const b = makeRng(42);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
});

test('makeRng yields values in [0,1)', () => {
  const r = makeRng(123);
  for (let i = 0; i < 100; i++) {
    const v = r();
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('hashSeed is stable and differs by string', () => {
  assert.equal(hashSeed('hongdae'), hashSeed('hongdae'));
  assert.notEqual(hashSeed('hongdae'), hashSeed('gangnam'));
  assert.equal(typeof hashSeed('x'), 'number');
});

test('clearsAnchors rejects footprints inside the clearance ring', () => {
  const anchors = [{ x: 0, z: 0 }];
  // Footprint centred at origin obviously fails.
  assert.equal(clearsAnchors(0, 0, 2, 2, anchors, 6), false);
  // Edge of a 4-wide box is at x=2; anchor 6 away from centre -> gap 4 < 6 fails.
  assert.equal(clearsAnchors(6, 0, 2, 2, anchors, 6), false);
  // Far enough: box edge at x=8, gap 8 > 6 -> passes.
  assert.equal(clearsAnchors(10, 0, 2, 2, anchors, 6), true);
});

test('footprintsOverlap respects the gap margin', () => {
  const a = { minX: 0, maxX: 4, minZ: 0, maxZ: 4 };
  const b = { minX: 5, maxX: 9, minZ: 0, maxZ: 4 };
  assert.equal(footprintsOverlap(a, b, 0), false); // 1u apart, no gap required
  assert.equal(footprintsOverlap(a, b, 1.5), true); // gap 1.5 > 1u apart -> too close
});

test('footprintCollider derives the AABB from centre + size', () => {
  const c = footprintCollider({ x: 10, z: -5, w: 4, d: 6 });
  assert.deepEqual(c, { minX: 8, maxX: 12, minZ: -8, maxZ: -2 });
});

test('planBuildings is deterministic for the same inputs', () => {
  const a = planBuildings(BOUNDS, [], { seed: 9 });
  const b = planBuildings(BOUNDS, [], { seed: 9 });
  assert.deepEqual(a.colliders, b.colliders);
  assert.equal(a.footprints.length, b.footprints.length);
});

test('planBuildings produces buildings and matching colliders', () => {
  const { footprints, colliders } = planBuildings(BOUNDS, [], { seed: 5 });
  assert.ok(footprints.length > 0, 'expected some buildings');
  assert.equal(footprints.length, colliders.length);
  for (const c of colliders) {
    assert.ok(c.maxX > c.minX && c.maxZ > c.minZ);
  }
});

test('planBuildings keeps every footprint >= 6u clear of anchors', () => {
  const anchors = [
    { x: 0, z: 0 },
    { x: 20, z: -20 },
    { x: -30, z: 30 },
  ];
  const { footprints } = planBuildings(BOUNDS, anchors, { seed: 11, clearance: 6 });
  for (const fp of footprints) {
    const hw = fp.w / 2;
    const hd = fp.d / 2;
    assert.equal(
      clearsAnchors(fp.x, fp.z, hw, hd, anchors, 6),
      true,
      `footprint at ${fp.x},${fp.z} too close to an anchor`,
    );
  }
});

test('planBuildings keeps every footprint inside the bounds', () => {
  const { footprints } = planBuildings(BOUNDS, [], { seed: 3 });
  for (const fp of footprints) {
    assert.ok(fp.x - fp.w / 2 >= BOUNDS.minX);
    assert.ok(fp.x + fp.w / 2 <= BOUNDS.maxX);
    assert.ok(fp.z - fp.d / 2 >= BOUNDS.minZ);
    assert.ok(fp.z + fp.d / 2 <= BOUNDS.maxZ);
  }
});

test('planBuildings placed footprints do not overlap each other', () => {
  const { colliders } = planBuildings(BOUNDS, [], { seed: 7 });
  for (let i = 0; i < colliders.length; i++) {
    for (let j = i + 1; j < colliders.length; j++) {
      assert.equal(
        footprintsOverlap(colliders[i], colliders[j], 0),
        false,
        `colliders ${i} and ${j} overlap`,
      );
    }
  }
});

test('planBuildings returns empty when bounds are degenerate', () => {
  const r = planBuildings({ minX: 0, maxX: 1, minZ: 0, maxZ: 1 }, [], { seed: 1 });
  assert.deepEqual(r.colliders, []);
  assert.deepEqual(r.footprints, []);
});

test('planBuildings stacks taper upward', () => {
  const { footprints } = planBuildings(BOUNDS, [], { seed: 4 });
  for (const fp of footprints) {
    for (let i = 1; i < fp.stacks.length; i++) {
      assert.ok(fp.stacks[i].h <= fp.stacks[i - 1].h, 'tiers should not grow taller');
      assert.ok(fp.stacks[i].inset >= fp.stacks[i - 1].inset, 'tiers should inset inward');
    }
  }
});
