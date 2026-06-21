import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROP_RADIUS,
  PROP_KINDS,
  propCollider,
  blocksMovement,
  planProps,
} from '../src/world/propsPlan.js';
import { clearsAnchors, footprintsOverlap } from '../src/world/buildingsPlan.js';

const BOUNDS = { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };

test('PROP_KINDS covers the four prop types', () => {
  assert.deepEqual([...PROP_KINDS].sort(), ['bench', 'cart', 'lantern', 'tree']);
});

test('blocksMovement: lanterns are passable, others solid', () => {
  assert.equal(blocksMovement('lantern'), false);
  assert.equal(blocksMovement('bench'), true);
  assert.equal(blocksMovement('tree'), true);
  assert.equal(blocksMovement('cart'), true);
});

test('propCollider scales the footprint by the prop scale', () => {
  const c = propCollider({ kind: 'tree', x: 4, z: 4, scale: 2 });
  const r = PROP_RADIUS.tree * 2;
  assert.deepEqual(c, { minX: 4 - r, maxX: 4 + r, minZ: 4 - r, maxZ: 4 + r });
});

test('planProps is deterministic for the same inputs', () => {
  const a = planProps(BOUNDS, [], { seed: 13 });
  const b = planProps(BOUNDS, [], { seed: 13 });
  assert.deepEqual(a.props, b.props);
  assert.deepEqual(a.colliders, b.colliders);
});

test('planProps produces props of each kind', () => {
  const { props } = planProps(BOUNDS, [], { seed: 21 });
  assert.ok(props.length > 0);
  const kinds = new Set(props.map((p) => p.kind));
  for (const k of PROP_KINDS) assert.ok(kinds.has(k), `missing kind ${k}`);
});

test('planProps colliders come only from movement-blocking props', () => {
  const { props, colliders } = planProps(BOUNDS, [], { seed: 8 });
  const blocking = props.filter((p) => blocksMovement(p.kind)).length;
  assert.equal(colliders.length, blocking);
  // Lanterns must not contribute colliders.
  const lanternCount = props.filter((p) => p.kind === 'lantern').length;
  assert.equal(props.length - blocking, lanternCount);
});

test('planProps keeps props clear of anchors', () => {
  const anchors = [{ x: 0, z: 0 }, { x: 15, z: 15 }];
  const { props } = planProps(BOUNDS, anchors, { seed: 31, clearance: 4 });
  for (const p of props) {
    const r = PROP_RADIUS[p.kind] * (p.scale || 1);
    assert.equal(
      clearsAnchors(p.x, p.z, r, r, anchors, 4),
      true,
      `prop ${p.kind} at ${p.x},${p.z} too near an anchor`,
    );
  }
});

test('planProps keeps props inside the bounds', () => {
  const { props } = planProps(BOUNDS, [], { seed: 17 });
  for (const p of props) {
    assert.ok(p.x >= BOUNDS.minX && p.x <= BOUNDS.maxX);
    assert.ok(p.z >= BOUNDS.minZ && p.z <= BOUNDS.maxZ);
  }
});

test('planProps spaces props apart (no crowding among placed)', () => {
  const { props } = planProps(BOUNDS, [], { seed: 25 });
  const boxes = props.map((p) => {
    const r = PROP_RADIUS[p.kind] * (p.scale || 1);
    return { minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r };
  });
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      // Some spacing was requested; props should not hard-overlap (gap 0).
      assert.equal(
        footprintsOverlap(boxes[i], boxes[j], 0),
        false,
        `props ${i} and ${j} overlap`,
      );
    }
  }
});

test('planProps returns empty when bounds are degenerate', () => {
  const r = planProps({ minX: 0, maxX: 2, minZ: 0, maxZ: 2 }, [], { seed: 1 });
  assert.deepEqual(r.props, []);
  assert.deepEqual(r.colliders, []);
});
