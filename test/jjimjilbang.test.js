import { test } from 'node:test';
import assert from 'node:assert/strict';
import { id, ETIQUETTE, gradeEtiquette } from '../src/situations/jjimjilbang.js';

test('exports the correct situation id', () => {
  assert.equal(id, 'jjimjilbang');
});

test('ETIQUETTE has two well-formed questions', () => {
  assert.equal(ETIQUETTE.length, 2);
  for (const item of ETIQUETTE) {
    assert.equal(typeof item.q, 'string');
    assert.ok(Array.isArray(item.options) && item.options.length >= 2);
    assert.equal(typeof item.answer, 'number');
    assert.ok(item.answer >= 0 && item.answer < item.options.length, 'answer in range');
    assert.equal(typeof item.tip, 'string');
  }
});

test('all-correct answers pass with full score', () => {
  const answers = ETIQUETTE.map((e) => e.answer);
  assert.deepEqual(gradeEtiquette(answers), { correct: 2, total: 2, passed: true });
});

test('one wrong answer does not pass', () => {
  const answers = ETIQUETTE.map((e, i) => (i === 0 ? (e.answer + 1) % e.options.length : e.answer));
  const r = gradeEtiquette(answers);
  assert.equal(r.correct, 1);
  assert.equal(r.total, 2);
  assert.equal(r.passed, false);
});

test('all-wrong answers score zero', () => {
  const answers = ETIQUETTE.map((e) => (e.answer + 1) % e.options.length);
  assert.deepEqual(gradeEtiquette(answers), { correct: 0, total: 2, passed: false });
});

test('missing / short answer array treats unanswered as wrong', () => {
  assert.deepEqual(gradeEtiquette([]), { correct: 0, total: 2, passed: false });
  const onlyFirst = [ETIQUETTE[0].answer];
  assert.deepEqual(gradeEtiquette(onlyFirst), { correct: 1, total: 2, passed: false });
});

test('non-array input is tolerated as no correct answers', () => {
  assert.deepEqual(gradeEtiquette(undefined), { correct: 0, total: 2, passed: false });
  assert.deepEqual(gradeEtiquette(null), { correct: 0, total: 2, passed: false });
  assert.deepEqual(gradeEtiquette(42), { correct: 0, total: 2, passed: false });
});

test('extra answers beyond the question count are ignored', () => {
  const answers = [...ETIQUETTE.map((e) => e.answer), 0, 1, 2];
  assert.deepEqual(gradeEtiquette(answers), { correct: 2, total: 2, passed: true });
});
