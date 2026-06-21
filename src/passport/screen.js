// The passport "book" — a full-screen overlay listing earned stamps + culture
// cards with a Gallery tab. Opening sets game.modal=true (the loop then skips
// avatar/interaction); closing restores it. DOM-only (not pure, no sibling test).

import { renderCard } from './cards.js';
import { renderGallery } from './gallery.js';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function createPassportScreen(game) {
  let overlay = null;     // root, while open
  let bodyEl = null;      // tab content host
  let active = 'cards';   // 'cards' | 'gallery'
  let tabButtons = {};

  const passport = () => game.passport || { stamps: new Set(), cards: [], photos: [] };
  const dataCards = () => (game.data && game.data.cards) || {};

  // Map a card id -> its display title (the card's `spot`) for the stamps list.
  function cardTitle(id) {
    const c = dataCards()[id];
    return (c && c.spot) ? c.spot : id;
  }

  function renderCardsTab() {
    const p = passport();
    const wrap = el('div', 'sp-passport-cards');

    // Progress line.
    const stampCount = p.stamps ? p.stamps.size : 0;
    const cardCount = p.cards ? p.cards.length : 0;
    const summary = el('p', 'sp-passport-summary',
      `${stampCount} stamp${stampCount === 1 ? '' : 's'} · ${cardCount} card${cardCount === 1 ? '' : 's'} collected`);
    wrap.appendChild(summary);

    if (cardCount === 0) {
      wrap.appendChild(el('p', 'sp-passport-empty',
        'Your passport is empty. Explore Seoul and complete spots to earn culture cards.'));
      return wrap;
    }

    const list = el('div', 'sp-passport-cardlist');
    for (const id of p.cards) {
      const card = dataCards()[id];
      if (card) {
        list.appendChild(renderCard(card));
      } else {
        // A stamped spot whose card data is missing — show a plain title chip.
        list.appendChild(el('div', 'sp-card sp-card-plain', cardTitle(id)));
      }
    }
    wrap.appendChild(list);
    return wrap;
  }

  function renderGalleryTab() {
    return renderGallery(passport().photos);
  }

  function renderBody() {
    bodyEl.replaceChildren();
    bodyEl.appendChild(active === 'gallery' ? renderGalleryTab() : renderCardsTab());
    for (const key of Object.keys(tabButtons)) {
      tabButtons[key].classList.toggle('sp-tab-active', key === active);
    }
  }

  function setTab(name) {
    active = name;
    renderBody();
  }

  function open() {
    if (overlay) return; // already open
    game.modal = true;

    overlay = el('div', 'sp-passport-overlay');
    const book = el('div', 'sp-passport-book');

    // Header: title + close.
    const header = el('div', 'sp-passport-header');
    header.appendChild(el('h2', 'sp-passport-title', 'Passport'));
    const close = el('button', 'sp-passport-close', '✕'); // ✕
    close.type = 'button';
    close.setAttribute('aria-label', 'Close passport');
    close.addEventListener('click', () => closeScreen());
    header.appendChild(close);
    book.appendChild(header);

    // Tabs.
    const tabs = el('div', 'sp-passport-tabs');
    tabButtons = {};
    for (const [key, label] of [['cards', 'Cards'], ['gallery', 'Gallery']]) {
      const b = el('button', 'sp-tab', label);
      b.type = 'button';
      b.addEventListener('click', () => setTab(key));
      tabButtons[key] = b;
      tabs.appendChild(b);
    }
    book.appendChild(tabs);

    // Body.
    bodyEl = el('div', 'sp-passport-body');
    book.appendChild(bodyEl);

    overlay.appendChild(book);
    (game.uiRoot || document.body).appendChild(overlay);

    // Click on the backdrop (outside the book) closes.
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeScreen();
    });
    onKey = (e) => { if (e.key === 'Escape') closeScreen(); };
    window.addEventListener('keydown', onKey);

    renderBody();
  }

  let onKey = null;

  function closeScreen() {
    if (!overlay) return;
    if (onKey) { window.removeEventListener('keydown', onKey); onKey = null; }
    overlay.remove();
    overlay = null;
    bodyEl = null;
    tabButtons = {};
    active = 'cards';
    game.modal = false;
  }

  return { open, close: closeScreen };
}
