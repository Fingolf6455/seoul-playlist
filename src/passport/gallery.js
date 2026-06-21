// Photo gallery for the passport. Renders the saved photo dataURLs (from banphoto)
// as a responsive grid. DOM-only (not pure, so no sibling test).

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// -> DOM element: a grid of saved photos, or an empty-state hint.
export function renderGallery(photos) {
  const list = Array.isArray(photos) ? photos : [];
  const root = el('div', 'sp-gallery');

  if (list.length === 0) {
    root.appendChild(
      el('p', 'sp-gallery-empty', 'No snaps yet. Find the Banpo Bridge fountain to take your first photo.'),
    );
    return root;
  }

  const grid = el('div', 'sp-gallery-grid');
  for (let i = 0; i < list.length; i++) {
    const cell = el('figure', 'sp-gallery-cell');
    const img = el('img', 'sp-gallery-img');
    img.src = list[i];
    img.alt = `Seoul snapshot ${i + 1}`;
    img.loading = 'lazy';
    cell.appendChild(img);
    grid.appendChild(cell);
  }
  root.appendChild(grid);
  return root;
}
