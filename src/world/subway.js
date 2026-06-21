// PURE: shortest hop count between two stations in an undirected line graph.
// graph: { [stationId]: [neighbourId, ...] }. Returns number of hops, or
// Infinity if `to` is unreachable from `from`. travelCost(g, a, a) === 0.
// No THREE dependency — runs under `node --test`.
export function travelCost(graph, from, to) {
  if (from === to) return 0;
  if (!graph || !graph[from]) return Infinity;
  const seen = new Set([from]);
  let frontier = [from];
  let hops = 0;
  while (frontier.length) {
    hops += 1;
    const next = [];
    for (const node of frontier) {
      const neighbours = graph[node] || [];
      for (const n of neighbours) {
        if (n === to) return hops;
        if (!seen.has(n)) { seen.add(n); next.push(n); }
      }
    }
    frontier = next;
  }
  return Infinity;
}

// Build an undirected adjacency map from the district list. Districts are
// chained in declared order (a single metro line), and every district is also
// reachable from the hub (interchange), so travel is always possible.
function buildGraph(districts, hub) {
  const graph = {};
  const ensure = (id) => { if (!graph[id]) graph[id] = []; };
  const link = (a, b) => {
    if (a === b) return;
    ensure(a); ensure(b);
    if (!graph[a].includes(b)) graph[a].push(b);
    if (!graph[b].includes(a)) graph[b].push(a);
  };
  const ids = districts.map((d) => d.id);
  for (let i = 0; i < ids.length - 1; i++) link(ids[i], ids[i + 1]);
  if (hub) for (const id of ids) link(hub, id);
  for (const id of ids) ensure(id);
  return graph;
}

// System: travel between districts with a fade-out / load / fade-in transition.
export function createSubway(game) {
  const districts = (game.data && game.data.districts) || [];
  const hub = game.data && game.data.hub;
  const graph = buildGraph(districts, hub);

  const stations = districts.map((d) => ({
    id: d.id,
    name: d.name,
    line: d.line || '#888888',
  }));

  // Full-screen fade overlay in the UI layer (no browser modal).
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'absolute',
    inset: '0',
    background: '#0b1026',
    opacity: '0',
    pointerEvents: 'none',
    transition: 'opacity 420ms ease',
    zIndex: '40',
  });
  const root = game.uiRoot || document.body;
  root.appendChild(overlay);

  let busy = false;

  const fade = (to) => new Promise((resolve) => {
    const reduce = game.settings && game.settings.reduceMotion;
    if (reduce) { overlay.style.transition = 'none'; overlay.style.opacity = String(to); resolve(); return; }
    overlay.style.transition = 'opacity 420ms ease';
    const done = () => { overlay.removeEventListener('transitionend', done); resolve(); };
    overlay.addEventListener('transitionend', done);
    // Force a reflow so consecutive opacity changes actually transition.
    void overlay.offsetWidth;
    overlay.style.opacity = String(to);
    // Safety timeout in case transitionend never fires.
    setTimeout(done, 600);
  });

  async function travelTo(districtId) {
    if (busy) return;
    if (!graph[districtId]) return;
    if (game.world && game.world.current === districtId) return;
    busy = true;
    const prevModal = game.modal;
    game.modal = true;
    overlay.style.pointerEvents = 'auto';
    try {
      await fade(1);
      if (game.world && typeof game.world.loadDistrict === 'function') {
        await game.world.loadDistrict(districtId);
      }
      await fade(0);
    } finally {
      overlay.style.pointerEvents = 'none';
      game.modal = prevModal;
      busy = false;
    }
  }

  function update(_dt) {
    // No per-frame work; transitions are CSS-driven.
  }

  return { travelTo, update, stations, graph };
}
