import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startNode, resolveNext } from '../src/dialogue/runner.js';

const tree = {
  start: 'n1',
  nodes: {
    n1: {
      speaker: 'Busker',
      text: "Yo! Feel the beat?",
      choices: [
        { label: "Let's go!", to: 'n2' },
        { label: 'Maybe later', to: null },
      ],
    },
    n2: { speaker: 'Busker', text: 'Daebak! Clap with me.', end: true },
    n3: { speaker: 'Busker', text: 'Linear line.', to: 'n2' },
  },
};

test('startNode returns the tree start node id', () => {
  assert.equal(startNode(tree), 'n1');
});

test('startNode returns null for a tree without a start', () => {
  assert.equal(startNode({ nodes: {} }), null);
  assert.equal(startNode(null), null);
});

test('resolveNext follows a chosen branch', () => {
  assert.equal(resolveNext(tree, 'n1', 0), 'n2');
});

test('resolveNext returns null when the chosen branch ends (to:null)', () => {
  assert.equal(resolveNext(tree, 'n1', 1), null);
});

test('resolveNext returns null on an end node', () => {
  assert.equal(resolveNext(tree, 'n2'), null);
});

test('resolveNext follows a plain `to` when there are no choices', () => {
  assert.equal(resolveNext(tree, 'n3'), 'n2');
});

test('resolveNext returns null for an unknown node id', () => {
  assert.equal(resolveNext(tree, 'nope', 0), null);
});

test('resolveNext returns null when choiceIndex misses (no such choice)', () => {
  assert.equal(resolveNext(tree, 'n1', 5), null);
  assert.equal(resolveNext(tree, 'n1'), null);
});
