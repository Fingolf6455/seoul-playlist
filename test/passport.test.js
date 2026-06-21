import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCompletion, unlocksFor } from '../src/passport/state.js';

// --- applyCompletion ------------------------------------------------------

test('applyCompletion adds a stamp and its card', () => {
  const out = applyCompletion({}, { id: 'spot1', card: 'card1' });
  assert.deepEqual(out.stamps, ['spot1']);
  assert.deepEqual(out.cards, ['card1']);
});

test('applyCompletion is idempotent (no dupes on repeat)', () => {
  const once = applyCompletion({}, { id: 'spot1', card: 'card1' });
  const twice = applyCompletion(once, { id: 'spot1', card: 'card1' });
  assert.deepEqual(twice.stamps, ['spot1']);
  assert.deepEqual(twice.cards, ['card1']);
});

test('applyCompletion does not mutate the input state', () => {
  const input = { stamps: ['a'], cards: [] };
  const out = applyCompletion(input, { id: 'b', card: 'cb' });
  assert.deepEqual(input.stamps, ['a']); // unchanged
  assert.deepEqual(out.stamps, ['a', 'b']);
  assert.notEqual(out.stamps, input.stamps);
});

test('applyCompletion handles a spot with no card', () => {
  const out = applyCompletion({}, { id: 'spot1' });
  assert.deepEqual(out.stamps, ['spot1']);
  assert.deepEqual(out.cards, []);
});

test('applyCompletion ignores a missing / id-less spot', () => {
  const base = { stamps: ['a'], cards: ['ca'] };
  assert.deepEqual(applyCompletion(base, null).stamps, ['a']);
  assert.deepEqual(applyCompletion(base, {}).stamps, ['a']);
});

test('applyCompletion accumulates multiple distinct spots', () => {
  let s = {};
  s = applyCompletion(s, { id: 's1', card: 'c1' });
  s = applyCompletion(s, { id: 's2', card: 'c2' });
  s = applyCompletion(s, { id: 's3' });
  assert.deepEqual(s.stamps, ['s1', 's2', 's3']);
  assert.deepEqual(s.cards, ['c1', 'c2']);
});

// --- unlocksFor -----------------------------------------------------------

const DATA = {
  hub: 'gwanghwamun',
  districts: [
    { id: 'citycenter', name: 'City Center' },
    { id: 'palace', name: 'Palace' },
    { id: 'hongdae', name: 'Hongdae' },
    { id: 'itaewon', name: 'Itaewon' },
    { id: 'dongdaemun', name: 'Dongdaemun' },
    { id: 'gangnam', name: 'Gangnam' },
  ],
};

test('unlocksFor unlocks hub + first district with zero stamps', () => {
  const out = unlocksFor({ stamps: [], unlockedDistricts: [] }, DATA);
  assert.deepEqual(out, ['gwanghwamun', 'citycenter']);
});

test('unlocksFor returns nothing already-unlocked items', () => {
  const out = unlocksFor(
    { stamps: [], unlockedDistricts: ['gwanghwamun', 'citycenter'] },
    DATA,
  );
  assert.deepEqual(out, []);
});

test('unlocksFor unlocks the 2nd district at exactly 3 stamps', () => {
  const out = unlocksFor(
    { stamps: ['a', 'b', 'c'], unlockedDistricts: ['gwanghwamun', 'citycenter'] },
    DATA,
  );
  assert.deepEqual(out, ['palace']);
});

test('unlocksFor does not unlock the 2nd district at 2 stamps', () => {
  const out = unlocksFor(
    { stamps: ['a', 'b'], unlockedDistricts: ['gwanghwamun', 'citycenter'] },
    DATA,
  );
  assert.deepEqual(out, []);
});

test('unlocksFor unlocks the 3rd district at 6 stamps', () => {
  const out = unlocksFor(
    {
      stamps: ['a', 'b', 'c', 'd', 'e', 'f'],
      unlockedDistricts: ['gwanghwamun', 'citycenter', 'palace'],
    },
    DATA,
  );
  assert.deepEqual(out, ['hongdae']);
});

test('unlocksFor catches up multiple districts at once', () => {
  // 6 stamps but only baseline unlocked -> hub already counted out, districts 2+3.
  const out = unlocksFor(
    { stamps: ['a', 'b', 'c', 'd', 'e', 'f'], unlockedDistricts: ['gwanghwamun', 'citycenter'] },
    DATA,
  );
  assert.deepEqual(out, ['palace', 'hongdae']);
});

test('unlocksFor caps at the number of districts', () => {
  const out = unlocksFor(
    { stamps: new Array(100).fill('x'), unlockedDistricts: [] },
    DATA,
  );
  // hub + all 6 districts, no more.
  assert.deepEqual(out, [
    'gwanghwamun', 'citycenter', 'palace', 'hongdae', 'itaewon', 'dongdaemun', 'gangnam',
  ]);
});

test('unlocksFor is idempotent — re-running with applied unlocks yields []', () => {
  const state = { stamps: ['a', 'b', 'c'], unlockedDistricts: [] };
  const first = unlocksFor(state, DATA);
  const applied = { ...state, unlockedDistricts: [...state.unlockedDistricts, ...first] };
  const second = unlocksFor(applied, DATA);
  assert.deepEqual(second, []);
});

test('unlocksFor tolerates missing data / districts', () => {
  assert.deepEqual(unlocksFor({ stamps: [] }, {}), []);
  assert.deepEqual(unlocksFor({ stamps: [] }, { hub: 'h', districts: [] }), ['h']);
  assert.deepEqual(unlocksFor({}, null), []);
});
