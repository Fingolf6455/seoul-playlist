// --- PURE traversal helpers (tested; no THREE, no DOM) ---
//
// A dialogue tree:
//   { start:'n1', nodes:{ n1:{ speaker, text, choices:[{label,to}] | to | end:true }, ... } }
//
// A node ends the conversation when it has `end:true`, an explicit `to:null`,
// or a chosen branch whose `to` is null.

export function startNode(tree) {
  return tree && tree.start != null ? tree.start : null;
}

// resolveNext(tree, nodeId, choiceIndex?) -> next nodeId | null  (null = end)
export function resolveNext(tree, nodeId, choiceIndex) {
  const node = tree && tree.nodes ? tree.nodes[nodeId] : null;
  if (!node || node.end) return null;
  if (Array.isArray(node.choices) && node.choices.length) {
    const choice = node.choices[choiceIndex];
    return choice && choice.to != null ? choice.to : null;
  }
  return node.to != null ? node.to : null;
}

// --- System ---
// run(treeId): walks the tree, showing each node's text via ui.subtitle + a
// speaker label; choices render as buttons in uiRoot, otherwise tap-to-advance.
export function createDialogue(game) {
  function makeBox() {
    const box = document.createElement('div');
    box.className = 'dialogue-box';
    box.style.cssText =
      'position:fixed;left:50%;bottom:120px;transform:translateX(-50%);' +
      'max-width:560px;width:calc(100% - 32px);box-sizing:border-box;' +
      'display:flex;flex-direction:column;gap:8px;align-items:stretch;' +
      'pointer-events:auto;z-index:30;';
    return box;
  }

  function speakerLabel(name) {
    const el = document.createElement('div');
    el.className = 'dialogue-speaker';
    el.textContent = name || '';
    el.style.cssText =
      'align-self:flex-start;font-weight:700;font-size:13px;letter-spacing:.04em;' +
      'text-transform:uppercase;opacity:.85;padding:2px 10px;border-radius:10px;' +
      'background:rgba(0,0,0,.35);';
    return el;
  }

  function choiceButton(label, onClick) {
    const b = document.createElement('button');
    b.className = 'dialogue-choice';
    b.textContent = label;
    b.style.cssText =
      'pointer-events:auto;font:inherit;font-size:15px;text-align:left;cursor:pointer;' +
      'padding:10px 14px;border-radius:12px;border:0;color:inherit;' +
      'background:rgba(255,255,255,.12);';
    b.addEventListener('click', onClick);
    return b;
  }

  // Resolve when the player taps anywhere (no choices) or presses Enter/Space.
  function waitAdvance(box) {
    return new Promise((resolve) => {
      function done() {
        box.removeEventListener('click', onTap);
        window.removeEventListener('keydown', onKey);
        resolve();
      }
      function onTap() { done(); }
      function onKey(e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); done(); }
      }
      box.addEventListener('click', onTap);
      window.addEventListener('keydown', onKey);
    });
  }

  // Resolve with the chosen index when a choice button is pressed.
  function waitChoice(box, node) {
    return new Promise((resolve) => {
      node.choices.forEach((choice, i) => {
        box.appendChild(choiceButton(choice.label, () => resolve(i)));
      });
    });
  }

  async function run(treeId) {
    const tree = game.data && game.data.dialogue ? game.data.dialogue[treeId] : null;
    if (!tree) { console.warn(`[dialogue] unknown tree: ${treeId}`); return; }

    game.modal = true;
    let nodeId = startNode(tree);
    try {
      while (nodeId != null) {
        const node = tree.nodes[nodeId];
        if (!node) break;

        game.ui.subtitle(`${node.speaker ? node.speaker + ': ' : ''}${node.text}`);

        const box = makeBox();
        box.appendChild(speakerLabel(node.speaker));
        game.uiRoot.appendChild(box);

        let choiceIndex;
        if (Array.isArray(node.choices) && node.choices.length) {
          choiceIndex = await waitChoice(box, node);
        } else {
          const hint = document.createElement('div');
          hint.className = 'dialogue-advance';
          hint.textContent = 'Tap to continue ▸';
          hint.style.cssText = 'align-self:flex-end;font-size:13px;opacity:.7;';
          box.appendChild(hint);
          await waitAdvance(box);
        }

        box.remove();
        nodeId = resolveNext(tree, nodeId, choiceIndex);
      }
    } finally {
      game.ui.clearSubtitle();
      game.modal = false;
    }
  }

  return { run };
}
