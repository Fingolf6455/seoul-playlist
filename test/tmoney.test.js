import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payResult, CARD_PRICE, TOPUP } from '../src/situations/tmoney.js';

const owed = CARD_PRICE + TOPUP;

test('cash with enough money settles the bill and returns change', () => {
  const r = payResult('cash', owed, owed + 2000);
  assert.equal(r.ok, true);
  assert.equal(r.reason, 'paid');
  assert.equal(r.change, 2000);
});

test('cash with exact money succeeds with zero change', () => {
  const r = payResult('cash', owed, owed);
  assert.equal(r.ok, true);
  assert.equal(r.change, 0);
});

test('cash short of the bill fails with reason short', () => {
  const r = payResult('cash', owed, owed - 1);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'short');
});

test('tapping a card to buy the card is the gag — never ok', () => {
  const r = payResult('card-tap', owed, 999999);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'no-card-yet');
});

test('walking out bails without paying', () => {
  const r = payResult('walk-out', owed, owed);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'left');
});

test('unknown method is not ok', () => {
  const r = payResult('venmo', owed, owed);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'unknown');
});

test('the card price and top-up are the documented amounts', () => {
  assert.equal(CARD_PRICE, 2500);
  assert.equal(TOPUP, 10000);
  assert.equal(owed, 12500);
});
