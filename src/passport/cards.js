// Culture-card rendering. A card is a small learning artifact earned by
// completing a spot: { spot, why, term, romanization, tip }. Returns a detached
// DOM element so it can be dropped into the HUD modal or the passport book.
// No THREE; DOM-only (not pure, so no sibling test).

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// -> DOM element for a culture card. `card` may be missing fields; each line is
// rendered only when present.
export function renderCard(card) {
  const c = card || {};
  const root = el('article', 'sp-card');

  if (c.spot) root.appendChild(el('h3', 'sp-card-spot', c.spot));

  if (c.term) {
    const term = el('div', 'sp-card-term');
    term.appendChild(el('span', 'sp-card-term-word', c.term));
    if (c.romanization) {
      term.appendChild(el('span', 'sp-card-term-rom', `[${c.romanization}]`));
    }
    root.appendChild(term);
  }

  if (c.why) {
    const why = el('p', 'sp-card-why');
    why.appendChild(el('span', 'sp-card-label', 'Why it matters'));
    why.appendChild(el('span', 'sp-card-why-text', c.why));
    root.appendChild(why);
  }

  if (c.tip) {
    const tip = el('p', 'sp-card-tip');
    tip.appendChild(el('span', 'sp-card-tip-icon', '★')); // ★
    tip.appendChild(el('span', 'sp-card-tip-text', c.tip));
    root.appendChild(tip);
  }

  return root;
}
