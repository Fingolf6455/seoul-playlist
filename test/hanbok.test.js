import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HANBOK_COLORS, dancheongFor } from '../src/situations/hanbok.js';

test('HANBOK_COLORS holds the five obangsaek colors with full lesson fields', () => {
  assert.equal(HANBOK_COLORS.length, 5);
  for (const c of HANBOK_COLORS) {
    assert.equal(typeof c.id, 'string');
    assert.ok(c.id.length > 0);
    assert.equal(typeof c.label, 'string');
    assert.ok(c.label.length > 0);
    assert.match(c.hex, /^#[0-9a-fA-F]{6}$/);
    assert.equal(typeof c.korean, 'string');
    assert.ok(c.korean.length > 0);
    assert.equal(typeof c.meaning, 'string');
    assert.ok(c.meaning.length > 0);
  }
});

test('HANBOK_COLORS ids are unique', () => {
  const ids = HANBOK_COLORS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('dancheongFor resolves a known color id to its full entry', () => {
  const hwang = dancheongFor('hwang');
  assert.equal(hwang.id, 'hwang');
  assert.equal(hwang.label, 'Royal Yellow');
  assert.match(hwang.meaning, /king/);
});

test('dancheongFor returns each color when asked by its own id', () => {
  for (const c of HANBOK_COLORS) {
    assert.equal(dancheongFor(c.id), c);
  }
});

test('dancheongFor falls back to the first color for an unknown id', () => {
  assert.equal(dancheongFor('not-a-color'), HANBOK_COLORS[0]);
});

test('dancheongFor falls back to the first color for missing/undefined id', () => {
  assert.equal(dancheongFor(undefined), HANBOK_COLORS[0]);
  assert.equal(dancheongFor(), HANBOK_COLORS[0]);
  assert.equal(dancheongFor(null), HANBOK_COLORS[0]);
});
