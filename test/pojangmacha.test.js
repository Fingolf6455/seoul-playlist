import { test } from 'node:test';
import assert from 'node:assert/strict';
import { id, DISHES, ajummaLine, comboReady, comboLesson } from '../src/situations/pojangmacha.js';

test('exports the contract id', () => {
  assert.equal(id, 'pojangmacha');
});

test('DISHES are the three stall dishes in menu order', () => {
  assert.deepEqual(DISHES, ['tteokbokki', 'eomuk', 'sundae']);
});

test('ajummaLine gives distinct banter for each dish', () => {
  const t = ajummaLine('tteokbokki');
  const e = ajummaLine('eomuk');
  const s = ajummaLine('sundae');
  assert.match(t, /[Tt]teokbokki/);
  assert.match(e, /[Ee]omuk/);
  assert.match(s, /[Ss]undae/);
  assert.notEqual(t, e);
  assert.notEqual(e, s);
  assert.notEqual(t, s);
});

test('ajummaLine falls back gently on an unknown choice', () => {
  const line = ajummaLine('pizza');
  assert.match(line, /Ajumma:/);
  assert.notEqual(line, ajummaLine('tteokbokki'));
});

test('comboReady is false until every dish is tried', () => {
  assert.equal(comboReady([]), false);
  assert.equal(comboReady(['tteokbokki']), false);
  assert.equal(comboReady(['tteokbokki', 'eomuk']), false);
});

test('comboReady is true once all three dishes are tried', () => {
  assert.equal(comboReady(['tteokbokki', 'eomuk', 'sundae']), true);
});

test('comboReady ignores order and duplicates', () => {
  assert.equal(comboReady(['sundae', 'eomuk', 'tteokbokki']), true);
  assert.equal(comboReady(['tteokbokki', 'tteokbokki', 'eomuk', 'sundae']), true);
});

test('comboReady tolerates null / undefined', () => {
  assert.equal(comboReady(null), false);
  assert.equal(comboReady(undefined), false);
});

test('comboLesson teaches the gim-tteok-sun combo', () => {
  const lesson = comboLesson();
  assert.match(lesson, /gim-tteok-sun/);
  assert.match(lesson, /gimbap/);
  assert.match(lesson, /tteokbokki/);
  assert.match(lesson, /sundae/);
});
