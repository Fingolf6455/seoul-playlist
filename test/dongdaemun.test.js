import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const url = new URL('../data/districts/dongdaemun.json', import.meta.url);
const data = JSON.parse(readFileSync(fileURLToPath(url), 'utf8'));
const { district, dialogue, cards } = data;

const HEX = /^#[0-9a-fA-F]{6}$/;

test('top-level shape: district, dialogue, cards present', () => {
  assert.ok(district && typeof district === 'object');
  assert.ok(dialogue && typeof dialogue === 'object');
  assert.ok(cards && typeof cards === 'object');
});

test('district core fields per contract §3', () => {
  assert.equal(district.id, 'dongdaemun');
  assert.equal(district.name, 'Dongdaemun');
  assert.match(district.line, HEX);
  for (const k of ['sky', 'fog', 'ground']) {
    assert.match(district.palette.day[k], HEX, `day.${k}`);
    assert.match(district.palette.night[k], HEX, `night.${k}`);
  }
  assert.equal(district.spawn.length, 2);
  for (const k of ['minX', 'maxX', 'minZ', 'maxZ']) {
    assert.equal(typeof district.bounds[k], 'number', k);
  }
  assert.ok(Array.isArray(district.spots) && district.spots.length >= 1);
  assert.ok(Array.isArray(district.npcs) && district.npcs.length >= 2 && district.npcs.length <= 3);
});

test('spawn is inside bounds', () => {
  const { minX, maxX, minZ, maxZ } = district.bounds;
  const [sx, sz] = district.spawn;
  assert.ok(sx >= minX && sx <= maxX, 'spawn x in bounds');
  assert.ok(sz >= minZ && sz <= maxZ, 'spawn z in bounds');
});

test('every spot has required fields and a 2-element anchor', () => {
  for (const s of district.spots) {
    assert.equal(typeof s.id, 'string');
    assert.equal(typeof s.name, 'string');
    assert.equal(typeof s.prompt, 'string');
    assert.ok(Array.isArray(s.anchor) && s.anchor.length === 2, `${s.id} anchor`);
    assert.equal(typeof s.anchor[0], 'number');
    assert.equal(typeof s.anchor[1], 'number');
  }
});

test('every spot anchor is within bounds', () => {
  const { minX, maxX, minZ, maxZ } = district.bounds;
  for (const s of district.spots) {
    const [x, z] = s.anchor;
    assert.ok(x >= minX && x <= maxX, `${s.id} anchor x in bounds`);
    assert.ok(z >= minZ && z <= maxZ, `${s.id} anchor z in bounds`);
  }
});

test('spot anchors do not overlap (>=6u apart)', () => {
  const a = district.spots.map((s) => s.anchor);
  for (let i = 0; i < a.length; i++) {
    for (let j = i + 1; j < a.length; j++) {
      const d = Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1]);
      assert.ok(d >= 6, `spots ${district.spots[i].id} / ${district.spots[j].id} are ${d.toFixed(1)}u apart`);
    }
  }
});

test('the four assigned spots exist with the assigned landmark/card/situation', () => {
  const byId = Object.fromEntries(district.spots.map((s) => [s.id, s]));

  assert.ok(byId['dongdaemun-ddp']);
  assert.equal(byId['dongdaemun-ddp'].landmark, 'ddp');
  assert.equal(byId['dongdaemun-ddp'].card, 'ddp');

  assert.ok(byId['dongdaemun-fashion']);
  assert.equal(byId['dongdaemun-fashion'].landmark, 'kiosk');
  assert.equal(byId['dongdaemun-fashion'].card, 'fashion');

  const poj = byId['dongdaemun-pojangmacha'];
  assert.ok(poj);
  assert.equal(poj.landmark, 'kiosk');
  assert.equal(poj.situation, 'pojangmacha');
  assert.equal(poj.card, 'pojangmacha');
  assert.deepEqual(poj.vocab, ['pojangmacha', 'gim-tteok-sun']);

  const dak = byId['dongdaemun-dakhanmari'];
  assert.ok(dak);
  assert.equal(dak.landmark, 'kiosk');
  assert.equal(dak.card, 'dakhanmari');
});

test('every card referenced by a spot exists in cards', () => {
  for (const s of district.spots) {
    if (s.card) assert.ok(cards[s.card], `missing card "${s.card}" for ${s.id}`);
  }
});

test('every dialogue referenced by a spot or npc exists in dialogue', () => {
  for (const s of district.spots) {
    if (s.dialogue) assert.ok(dialogue[s.dialogue], `missing dialogue "${s.dialogue}" for ${s.id}`);
  }
  for (const n of district.npcs) {
    if (n.dialogue) assert.ok(dialogue[n.dialogue], `missing dialogue "${n.dialogue}" for ${n.id}`);
  }
});

test('no orphan dialogue trees (every tree is referenced)', () => {
  const referenced = new Set();
  for (const s of district.spots) if (s.dialogue) referenced.add(s.dialogue);
  for (const n of district.npcs) if (n.dialogue) referenced.add(n.dialogue);
  for (const id of Object.keys(dialogue)) {
    assert.ok(referenced.has(id), `dialogue tree "${id}" is never referenced`);
  }
});

test('no orphan cards (every card is referenced by a spot)', () => {
  const referenced = new Set(district.spots.map((s) => s.card).filter(Boolean));
  for (const id of Object.keys(cards)) {
    assert.ok(referenced.has(id), `card "${id}" is never referenced`);
  }
});

test('every card is accurate-shaped: spot, why, term, romanization, tip', () => {
  for (const [id, c] of Object.entries(cards)) {
    for (const k of ['spot', 'why', 'term', 'romanization', 'tip']) {
      assert.equal(typeof c[k], 'string', `card ${id}.${k} should be a string`);
      assert.ok(c[k].trim().length > 0, `card ${id}.${k} should be non-empty`);
    }
    assert.match(c.romanization, /-/, `card ${id} romanization should be syllable-hyphenated`);
  }
});

test('every dialogue tree is traversable: start exists, choices/to point to real nodes, reaches an end', () => {
  for (const [treeId, tree] of Object.entries(dialogue)) {
    assert.equal(typeof tree.start, 'string', `${treeId} has a start`);
    assert.ok(tree.nodes[tree.start], `${treeId} start node "${tree.start}" exists`);

    let sawEndOrNull = false;
    for (const [nodeId, node] of Object.entries(tree.nodes)) {
      assert.equal(typeof node.text, 'string', `${treeId}.${nodeId} text`);
      assert.ok(node.text.trim().length > 0, `${treeId}.${nodeId} text non-empty`);
      assert.equal(typeof node.speaker, 'string', `${treeId}.${nodeId} speaker`);

      if (node.choices) {
        for (const ch of node.choices) {
          assert.equal(typeof ch.label, 'string', `${treeId}.${nodeId} choice label`);
          if (ch.to === null) sawEndOrNull = true;
          else assert.ok(tree.nodes[ch.to], `${treeId}.${nodeId} choice -> "${ch.to}" exists`);
        }
      } else if (node.end === true) {
        sawEndOrNull = true;
      } else if (Object.prototype.hasOwnProperty.call(node, 'to')) {
        if (node.to === null) sawEndOrNull = true;
        else assert.ok(tree.nodes[node.to], `${treeId}.${nodeId} to -> "${node.to}" exists`);
      } else {
        assert.fail(`${treeId}.${nodeId} has no choices, no end, no to`);
      }
    }
    assert.ok(sawEndOrNull, `${treeId} reaches an end (end:true or to:null)`);
  }
});

test('npcs have a palette and a 2-element spawn within bounds', () => {
  const { minX, maxX, minZ, maxZ } = district.bounds;
  for (const n of district.npcs) {
    assert.equal(typeof n.id, 'string');
    assert.ok(n.palette && typeof n.palette === 'object', `${n.id} palette`);
    assert.match(n.palette.body, HEX, `${n.id} palette.body`);
    assert.ok(Array.isArray(n.spawn) && n.spawn.length === 2, `${n.id} spawn`);
    const [x, z] = n.spawn;
    assert.ok(x >= minX && x <= maxX, `${n.id} spawn x in bounds`);
    assert.ok(z >= minZ && z <= maxZ, `${n.id} spawn z in bounds`);
  }
});
