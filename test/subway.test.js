import { test } from 'node:test';
import assert from 'node:assert/strict';
import { travelCost } from '../src/world/subway.js';

// A small undirected line graph: a - b - c - d, plus a hub interchange `h`
// connected to every station.
const line = {
  a: ['b', 'h'],
  b: ['a', 'c', 'h'],
  c: ['b', 'd', 'h'],
  d: ['c', 'h'],
  h: ['a', 'b', 'c', 'd'],
};

test('same station costs zero hops', () => {
  assert.equal(travelCost(line, 'b', 'b'), 0);
});

test('adjacent stations cost one hop', () => {
  assert.equal(travelCost(line, 'a', 'b'), 1);
});

test('shortest path uses the hub interchange', () => {
  // a->b->c->d is 3 hops, but a->h->d is 2 hops; BFS finds the shorter one.
  assert.equal(travelCost(line, 'a', 'd'), 2);
});

test('unreachable station returns Infinity', () => {
  const split = { a: ['b'], b: ['a'], x: ['y'], y: ['x'] };
  assert.equal(travelCost(split, 'a', 'x'), Infinity);
});

test('unknown origin returns Infinity', () => {
  assert.equal(travelCost(line, 'zzz', 'a'), Infinity);
});

test('unknown destination returns Infinity', () => {
  assert.equal(travelCost(line, 'a', 'zzz'), Infinity);
});

test('tolerates missing graph', () => {
  assert.equal(travelCost(null, 'a', 'b'), Infinity);
  assert.equal(travelCost(undefined, 'a', 'b'), Infinity);
});

test('symmetric: reverse direction matches forward', () => {
  assert.equal(travelCost(line, 'd', 'a'), travelCost(line, 'a', 'd'));
});
