import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_VERSION,
  SAVE_KEY,
  defaultState,
  serialize,
  migrate,
  createSave,
} from '../src/save/store.js';

// Minimal Storage-like fake for createSave injection.
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

test('defaultState has every required field', () => {
  const d = defaultState();
  assert.equal(d.version, SAVE_VERSION);
  assert.deepEqual(d.stamps, []);
  assert.deepEqual(d.cards, []);
  assert.deepEqual(d.photos, []);
  assert.deepEqual(d.unlockedDistricts, []);
  assert.deepEqual(d.cosmetics, []);
  assert.deepEqual(d.settings, {});
  assert.equal(typeof d.time, 'number');
});

test('serialize produces a JSON-safe normalized copy', () => {
  const state = {
    version: 99,
    stamps: ['a', 'a', 'b'],          // de-duped
    cards: ['c1'],
    photos: ['data:1', 42, 'data:2'], // non-strings dropped
    unlockedDistricts: ['hub', 'hub', 'd1'],
    cosmetics: ['hat'],
    settings: { muted: true },
    time: 0.5,
  };
  const out = serialize(state);
  assert.equal(out.version, SAVE_VERSION); // version is always current
  assert.deepEqual(out.stamps, ['a', 'b']);
  assert.deepEqual(out.photos, ['data:1', 'data:2']);
  assert.deepEqual(out.unlockedDistricts, ['hub', 'd1']);
  assert.equal(out.settings.muted, true);
  // No shared references with the input.
  assert.notEqual(out.settings, state.settings);
  assert.notEqual(out.stamps, state.stamps);
  // Round-trips through JSON unchanged.
  assert.deepEqual(JSON.parse(JSON.stringify(out)), out);
});

test('serialize tolerates missing/garbage fields', () => {
  const out = serialize({});
  assert.deepEqual(out, defaultState());
  const out2 = serialize({ stamps: 'nope', settings: ['array'], time: 'x' });
  assert.deepEqual(out2.stamps, []);
  assert.deepEqual(out2.settings, {});
  assert.equal(out2.time, defaultState().time);
});

test('migrate parses a JSON string and normalizes', () => {
  const raw = JSON.stringify({ stamps: ['s1'], cards: ['c1'], time: 0.8 });
  const out = migrate(raw);
  assert.equal(out.version, SAVE_VERSION);
  assert.deepEqual(out.stamps, ['s1']);
  assert.equal(out.time, 0.8);
});

test('migrate returns defaults for null / invalid / non-object', () => {
  assert.deepEqual(migrate(null), defaultState());
  assert.deepEqual(migrate('{not json'), defaultState());
  assert.deepEqual(migrate('[1,2,3]'), defaultState());
  assert.deepEqual(migrate(42), defaultState());
});

test('migrate upgrades an unversioned (v0) save by filling missing fields', () => {
  const v0 = { stamps: ['old'], cards: ['oldcard'] }; // no version, no rest
  const out = migrate(v0);
  assert.equal(out.version, SAVE_VERSION);
  assert.deepEqual(out.stamps, ['old']);
  assert.deepEqual(out.cards, ['oldcard']);
  assert.deepEqual(out.unlockedDistricts, []);
  assert.deepEqual(out.cosmetics, []);
});

test('createSave loads from injected storage', () => {
  const storage = fakeStorage({
    [SAVE_KEY]: JSON.stringify({ stamps: ['s1'], time: 0.6 }),
  });
  const save = createSave(storage);
  const data = save.load();
  assert.deepEqual(data.stamps, ['s1']);
  assert.equal(data.time, 0.6);
  assert.equal(save.data, data);
});

test('createSave starts from defaults when storage is empty', () => {
  const save = createSave(fakeStorage());
  const data = save.load();
  assert.deepEqual(data, defaultState());
});

test('createSave.save persists normalized data into storage', () => {
  const storage = fakeStorage();
  const save = createSave(storage);
  save.load();
  save.data.stamps.push('a', 'a'); // dup intentionally
  save.save();
  const persisted = JSON.parse(storage.getItem(SAVE_KEY));
  assert.deepEqual(persisted.stamps, ['a']); // de-duped by serialize
  assert.equal(persisted.version, SAVE_VERSION);
});

test('createSave.reset clears storage and data', () => {
  const storage = fakeStorage({ [SAVE_KEY]: JSON.stringify({ stamps: ['x'] }) });
  const save = createSave(storage);
  save.load();
  save.reset();
  assert.deepEqual(save.data, defaultState());
  assert.equal(storage.getItem(SAVE_KEY), null);
});

test('createSave degrades gracefully when storage throws', () => {
  const broken = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('blocked'); },
  };
  const save = createSave(broken);
  // load() swallows the throw and returns defaults
  assert.deepEqual(save.load(), defaultState());
  // save()/reset() do not throw
  assert.doesNotThrow(() => save.save());
  assert.doesNotThrow(() => save.reset());
});

test('createSave works with no storage argument resolution', () => {
  // Passing an explicit null storage must not throw.
  const save = createSave(null);
  assert.deepEqual(save.load(), defaultState());
  assert.doesNotThrow(() => save.save());
});
