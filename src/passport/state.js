// Passport reducers. The pure functions (applyCompletion, unlocksFor) operate on
// the array-based save state shape so they are testable with no THREE / no DOM.
// `createPassport` is the runtime system that mirrors that state into game.save
// and drives UI/audio side effects.

import { serialize } from '../save/store.js';

// Returns a NEW state with the spot's stamp + (if any) its card added. Idempotent:
// completing the same spot twice yields an equivalent state with no duplicates.
export function applyCompletion(state, spot) {
  const base = serialize(state); // normalized, de-duped, fresh copy
  if (!spot || spot.id == null) return base;

  const id = String(spot.id);
  if (!base.stamps.includes(id)) base.stamps.push(id);

  if (spot.card != null) {
    const cardId = String(spot.card);
    if (!base.cards.includes(cardId)) base.cards.push(cardId);
  }
  return base;
}

// Returns [districtId] for districts that SHOULD now be unlocked but are not yet
// present in state.unlockedDistricts.
//
// Rule: the hub and the first district are always unlocked. Every 3 stamps
// unlocks the next still-locked district, in `data.districts` order.
export function unlocksFor(state, data) {
  const s = state || {};
  const already = new Set((s.unlockedDistricts || []).map(String));
  const stampCount = Array.isArray(s.stamps) ? s.stamps.length : 0;

  const districts = (data && Array.isArray(data.districts)) ? data.districts : [];
  const hub = data && data.hub != null ? String(data.hub) : null;

  // Districts that should be unlocked, in order: hub first, then the first
  // district, then one more per completed group of 3 stamps.
  const target = [];
  if (hub != null) target.push(hub);

  // How many districts (from the ordered list) are unlocked: 1 baseline (first)
  // + floor(stamps / 3), capped at the number of districts.
  const districtSlots = Math.min(
    districts.length,
    1 + Math.floor(stampCount / 3),
  );
  for (let i = 0; i < districtSlots; i++) {
    target.push(String(districts[i].id));
  }

  // Newly unlocked = in target, not already unlocked. De-dup while preserving order.
  const newly = [];
  const seen = new Set();
  for (const id of target) {
    if (already.has(id) || seen.has(id)) continue;
    seen.add(id);
    newly.push(id);
  }
  return newly;
}

// ---------------------------------------------------------------------------
// Runtime system. Holds live Sets/arrays for fast lookup, mirrors into
// game.save.data on every change, and fires UI/audio side effects.
export function createPassport(game) {
  const stamps = new Set();
  const cards = [];
  const photos = [];
  const unlockedDistricts = new Set();

  // Hydrate from the loaded save (if any).
  function hydrate() {
    const d = (game.save && game.save.data) || {};
    stamps.clear(); unlockedDistricts.clear();
    cards.length = 0; photos.length = 0;
    for (const s of d.stamps || []) stamps.add(String(s));
    for (const c of d.cards || []) cards.push(String(c));
    for (const p of d.photos || []) photos.push(p);
    for (const u of d.unlockedDistricts || []) unlockedDistricts.add(String(u));
  }
  hydrate();

  // Write the live collections back into game.save.data, then persist.
  function mirror() {
    if (!game.save) return;
    const data = game.save.data;
    data.stamps = [...stamps];
    data.cards = [...cards];
    data.photos = [...photos];
    data.unlockedDistricts = [...unlockedDistricts];
    game.save.save();
  }

  function has(spotId) { return stamps.has(String(spotId)); }
  function isDistrictUnlocked(id) { return unlockedDistricts.has(String(id)); }
  function count() { return stamps.size; }

  function complete(spot) {
    if (!spot || spot.id == null) return;

    // Pure reducer over the current array-shaped state.
    const before = {
      stamps: [...stamps],
      cards: [...cards],
      unlockedDistricts: [...unlockedDistricts],
    };
    const next = applyCompletion(before, spot);
    const isNew = !stamps.has(String(spot.id));

    stamps.clear();
    for (const s of next.stamps) stamps.add(s);
    cards.length = 0;
    for (const c of next.cards) cards.push(c);

    // District unlocks based on the updated stamp count.
    const newly = unlocksFor(
      { stamps: [...stamps], unlockedDistricts: [...unlockedDistricts] },
      game.data,
    );
    for (const id of newly) unlockedDistricts.add(id);

    mirror();

    // Side effects (only meaningful for a genuinely new completion).
    if (spot.card != null && game.data && game.data.cards && game.ui) {
      const card = game.data.cards[spot.card];
      if (card) game.ui.showCard(card);
    }
    if (game.ui && game.data) {
      for (const id of newly) {
        const dist = (game.data.districts || []).find((x) => String(x.id) === id);
        const label = dist ? dist.name : id;
        game.ui.toast(`Unlocked: ${label}`);
      }
    }
    if (isNew && game.audio) game.audio.play('stamp');
  }

  function addPhoto(dataURL) {
    if (typeof dataURL !== 'string') return;
    photos.push(dataURL);
    mirror();
  }

  return {
    stamps, cards, photos, unlockedDistricts,
    has, isDistrictUnlocked, count,
    complete, addPhoto,
    hydrate,
  };
}
