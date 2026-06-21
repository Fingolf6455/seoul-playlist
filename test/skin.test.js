import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clamp01, lerpHex, rgbaMix, skinTokens } from '../src/ui/skin.js';

test('clamp01 bounds values to 0..1', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(2), 1);
});

test('lerpHex returns the endpoints exactly', () => {
  assert.equal(lerpHex('#000000', '#ffffff', 0), '#000000');
  assert.equal(lerpHex('#000000', '#ffffff', 1), '#ffffff');
});

test('lerpHex blends to the midpoint', () => {
  // 0x00 -> 0xff at t=0.5 is 127.5 -> rounds to 0x80
  assert.equal(lerpHex('#000000', '#ffffff', 0.5), '#808080');
});

test('lerpHex expands 3-digit hex', () => {
  assert.equal(lerpHex('#fff', '#000', 0), '#ffffff');
});

test('lerpHex clamps out-of-range t', () => {
  assert.equal(lerpHex('#000000', '#ffffff', -1), '#000000');
  assert.equal(lerpHex('#000000', '#ffffff', 5), '#ffffff');
});

test('rgbaMix produces an rgba string with alpha', () => {
  assert.equal(rgbaMix('#ff0000', '#0000ff', 1, 0.5), 'rgba(0,0,255,0.5)');
  assert.equal(rgbaMix('#ff0000', '#0000ff', 0, 0.25), 'rgba(255,0,0,0.25)');
});

test('skinTokens at day (0) is light and has no blur', () => {
  const t = skinTokens(0);
  assert.equal(t['--night'], '0.000');
  assert.equal(t['--panel-bg'], '#fff6e9');
  assert.equal(t['--panel-blur'], '0px');
});

test('skinTokens at night (1) is dark glass with blur', () => {
  const t = skinTokens(1);
  assert.equal(t['--night'], '1.000');
  assert.equal(t['--panel-bg'], '#121a33');
  assert.equal(t['--panel-blur'], '10px');
});

test('skinTokens clamps factor and always returns a full token set', () => {
  const t = skinTokens(99);
  assert.equal(t['--night'], '1.000');
  const keys = Object.keys(t);
  assert.ok(keys.includes('--accent'));
  assert.ok(keys.includes('--text'));
  assert.ok(keys.includes('--panel-radius'));
});
