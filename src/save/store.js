// Persistence layer. Pure (de)serialization + migration so it runs under
// `node --test` with an injected fake storage; the `createSave` system wraps a
// Storage-like object (localStorage by default). No THREE, no DOM here.

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'seoul-playlist:save';

// Default, fully-populated state. Every field the rest of the game reads must
// exist here so consumers never have to guard against undefined.
export function defaultState() {
  return {
    version: SAVE_VERSION,
    stamps: [],              // [spotId]
    cards: [],               // [cardId]
    photos: [],              // [dataURL]
    unlockedDistricts: [],   // [districtId]
    cosmetics: [],           // [cosmeticId]
    settings: {},            // { reduceMotion, qualityTier, muted, sobel, autoTime }
    time: 0.35,              // current time-of-day t (mid-morning default)
  };
}

// Unique string array, order preserved, falsy entries dropped.
function uniqStrings(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = new Set();
  for (const v of arr) {
    if (v == null) continue;
    const s = String(v);
    if (seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

// -> plain JSON-safe object. Never returns references into `state`.
export function serialize(state) {
  const s = state || {};
  const settings =
    s.settings && typeof s.settings === 'object' && !Array.isArray(s.settings)
      ? { ...s.settings }
      : {};
  const time = Number.isFinite(s.time) ? s.time : defaultState().time;
  return {
    version: SAVE_VERSION,
    stamps: uniqStrings(s.stamps),
    cards: uniqStrings(s.cards),
    photos: Array.isArray(s.photos) ? s.photos.filter((p) => typeof p === 'string') : [],
    unlockedDistricts: uniqStrings(s.unlockedDistricts),
    cosmetics: uniqStrings(s.cosmetics),
    settings,
    time,
  };
}

// -> normalized state, tolerant of missing/old/garbage fields. `raw` may be a
// JSON string, a parsed object, null, or anything malformed.
export function migrate(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch { obj = null; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return defaultState();

  // Version 0 / unversioned saves: fields may be absent. serialize() already
  // normalizes every field and is tolerant, so it doubles as the v0 -> v1 step.
  // Future versions would branch on obj.version here before normalizing.
  return serialize(obj);
}

// System wrapper. `storage` is any { getItem, setItem, removeItem } (the global
// localStorage by default). Guarded so a disabled/quota-full Storage degrades to
// an in-memory session rather than throwing.
export function createSave(storage = globalThis.localStorage) {
  let data = defaultState();

  function load() {
    let raw = null;
    try { raw = storage ? storage.getItem(SAVE_KEY) : null; } catch { raw = null; }
    data = migrate(raw);
    return data;
  }

  function save() {
    const payload = serialize(data);
    data = payload;
    try { if (storage) storage.setItem(SAVE_KEY, JSON.stringify(payload)); } catch { /* ignore */ }
    return data;
  }

  function reset() {
    data = defaultState();
    try { if (storage) storage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    return data;
  }

  return {
    get data() { return data; },
    set data(v) { data = v; },
    load,
    save,
    reset,
  };
}
