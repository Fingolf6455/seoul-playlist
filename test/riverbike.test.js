import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pedalProgress, isComplete } from '../src/situations/riverbike.js';

test('pedalProgress is 0 at start', () => {
  assert.equal(pedalProgress(0, 4200), 0);
});

test('pedalProgress is the held/need fraction in the middle', () => {
  assert.equal(pedalProgress(2100, 4200), 0.5);
  assert.equal(pedalProgress(1050, 4200), 0.25);
});

test('pedalProgress clamps to 1 when over-held', () => {
  assert.equal(pedalProgress(4200, 4200), 1);
  assert.equal(pedalProgress(9999, 4200), 1);
});

test('pedalProgress clamps to 0 on negative held time', () => {
  assert.equal(pedalProgress(-500, 4200), 0);
});

test('pedalProgress is 1 when need is zero or invalid (degenerate, never stuck)', () => {
  assert.equal(pedalProgress(0, 0), 1);
  assert.equal(pedalProgress(100, -1), 1);
  assert.equal(pedalProgress(100, NaN), 1);
});

test('isComplete is false before the ride is done', () => {
  assert.equal(isComplete(0, 4200), false);
  assert.equal(isComplete(4199, 4200), false);
});

test('isComplete is true at or past full progress', () => {
  assert.equal(isComplete(4200, 4200), true);
  assert.equal(isComplete(5000, 4200), true);
});
