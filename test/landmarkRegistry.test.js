import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LANDMARK_KEYS,
  DEFAULT_LANDMARK_KEY,
  resolveLandmarkKey,
  isKnownLandmark,
} from '../src/world/landmarkRegistry.js';

test('every contract key is registered', () => {
  const required = [
    'nTower', 'ddp', 'banpoFountain', 'hanok', 'sejongStatue', 'yiStatue',
    'hongdaeStage', 'mosque', 'jazzClub', 'coexFacade', 'cheonggyecheon',
    'deoksugung', 'beautyStore', 'kiosk',
  ];
  for (const k of required) assert.ok(LANDMARK_KEYS.includes(k), `missing ${k}`);
});

test('default key is kiosk', () => {
  assert.equal(DEFAULT_LANDMARK_KEY, 'kiosk');
});

test('resolveLandmarkKey passes through known keys', () => {
  assert.equal(resolveLandmarkKey('nTower'), 'nTower');
  assert.equal(resolveLandmarkKey('coexFacade'), 'coexFacade');
});

test('resolveLandmarkKey falls back to kiosk for unknown/missing', () => {
  assert.equal(resolveLandmarkKey('teleporter'), 'kiosk');
  assert.equal(resolveLandmarkKey(undefined), 'kiosk');
  assert.equal(resolveLandmarkKey(''), 'kiosk');
  assert.equal(resolveLandmarkKey(null), 'kiosk');
});

test('isKnownLandmark reports membership', () => {
  assert.equal(isKnownLandmark('ddp'), true);
  assert.equal(isKnownLandmark('nope'), false);
});
