import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SFX, DEFAULT_SFX, AMBIENCE, DEFAULT_AMBIENCE,
  sfxRecipe, ambienceRecipe, assetUrl,
} from '../src/audio/sfxRecipes.js';

test('sfxRecipe returns the named recipe', () => {
  assert.equal(sfxRecipe('stamp'), SFX.stamp);
  assert.equal(sfxRecipe('beat'), SFX.beat);
});

test('sfxRecipe falls back to DEFAULT_SFX for unknown / bad ids', () => {
  assert.equal(sfxRecipe('does-not-exist'), DEFAULT_SFX);
  assert.equal(sfxRecipe(''), DEFAULT_SFX);
  assert.equal(sfxRecipe(undefined), DEFAULT_SFX);
  assert.equal(sfxRecipe(42), DEFAULT_SFX);
});

test('every SFX recipe has a usable shape', () => {
  for (const [id, r] of Object.entries(SFX)) {
    assert.ok(['sine', 'square', 'triangle', 'sawtooth'].includes(r.type), `${id} type`);
    assert.ok(typeof r.freq === 'number' && r.freq > 0, `${id} freq`);
    assert.ok(typeof r.dur === 'number' && r.dur > 0, `${id} dur`);
    assert.ok(typeof r.gain === 'number' && r.gain > 0 && r.gain <= 1, `${id} gain`);
    if (r.sweep) assert.ok(typeof r.freqEnd === 'number' && r.freqEnd > 0, `${id} freqEnd`);
  }
  assert.ok(['sine', 'square', 'triangle', 'sawtooth'].includes(DEFAULT_SFX.type));
  assert.ok(DEFAULT_SFX.freq > 0 && DEFAULT_SFX.dur > 0 && DEFAULT_SFX.gain > 0);
});

test('ambienceRecipe returns the named pad', () => {
  assert.equal(ambienceRecipe('hongdae'), AMBIENCE.hongdae);
  assert.equal(ambienceRecipe('lofi'), AMBIENCE.lofi);
});

test('ambienceRecipe falls back to DEFAULT_AMBIENCE for unknown ids', () => {
  assert.equal(ambienceRecipe('nowhere'), DEFAULT_AMBIENCE);
  assert.equal(ambienceRecipe(null), DEFAULT_AMBIENCE);
  assert.equal(ambienceRecipe(undefined), DEFAULT_AMBIENCE);
});

test('every ambience pad is a chord with an lfo', () => {
  const all = { ...AMBIENCE, _default: DEFAULT_AMBIENCE };
  for (const [id, r] of Object.entries(all)) {
    assert.equal(r.kind, 'pad', `${id} kind`);
    assert.ok(Array.isArray(r.notes) && r.notes.length >= 1, `${id} notes`);
    assert.ok(r.notes.every((n) => typeof n === 'number' && n > 0), `${id} note hz`);
    assert.ok(typeof r.gain === 'number' && r.gain > 0 && r.gain <= 1, `${id} gain`);
    assert.ok(r.lfo && r.lfo.rate > 0 && r.lfo.depth > 0, `${id} lfo`);
  }
});

test('assetUrl points at ./audio/<id>.mp3', () => {
  assert.equal(assetUrl('stamp'), './audio/stamp.mp3');
  assert.equal(assetUrl('hongdae'), './audio/hongdae.mp3');
});
