// PURE logic for landmark keys (no three, no DOM) so it can be unit-tested.
// world/landmarks.js imports these to decide which builder to run.

export const LANDMARK_KEYS = [
  'nTower',
  'ddp',
  'banpoFountain',
  'hanok',
  'sejongStatue',
  'yiStatue',
  'hongdaeStage',
  'mosque',
  'jazzClub',
  'coexFacade',
  'cheonggyecheon',
  'deoksugung',
  'beautyStore',
  'kiosk',
];

export const DEFAULT_LANDMARK_KEY = 'kiosk';

// Returns a known key, or the default ('kiosk') for anything unknown/missing.
export function resolveLandmarkKey(key) {
  return LANDMARK_KEYS.includes(key) ? key : DEFAULT_LANDMARK_KEY;
}

// True only for keys that have a dedicated builder (all but the fallback duplicates).
export function isKnownLandmark(key) {
  return LANDMARK_KEYS.includes(key);
}
