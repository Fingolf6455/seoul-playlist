// Pure placement math for street props (benches, trees, lanterns, food carts).
// NO THREE, NO DOM — runs under `node --test`. world/props.js turns these
// plain records into toon meshes and registers lantern emissives.
//
// Prop record: { kind, x, z, rot, scale }   kind in PROP_KINDS.
// Each kind carries a footprint radius used for spacing + colliders.

import { clearsAnchors, footprintsOverlap, makeRng } from './buildingsPlan.js';

// Approx XZ footprint radius per kind (metres). Trees/carts block movement;
// lanterns are thin poles; benches are low + wide-ish.
export const PROP_RADIUS = {
  bench: 0.9,
  tree: 0.7,
  lantern: 0.35,
  cart: 1.1,
};

export const PROP_KINDS = Object.keys(PROP_RADIUS);

// Prop -> collider AABB (square footprint around the radius). Lanterns are thin
// enough that we let the player brush past them, so they get no collider.
export function propCollider(p) {
  const r = (PROP_RADIUS[p.kind] || 0.5) * (p.scale || 1);
  return { minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r };
}

export function blocksMovement(kind) {
  return kind === 'bench' || kind === 'tree' || kind === 'cart';
}

// Scatter props across the playable interior, biased toward the mid-ring so the
// centre and the very edge (where buildings sit) stay readable. Props keep
// `clearance` from spot anchors (never block an interaction ring) and a spacing
// gap from each other. Carts cluster a touch tighter; lanterns line up more.
//
// bounds: { minX, maxX, minZ, maxZ }, anchors: [{x,z}].
// Returns { props, colliders }.
export function planProps(bounds, anchors = [], opts = {}) {
  const {
    seed = 7,
    clearance = 4, // props sit back from interaction rings
    edgeMargin = 4, // don't bury props in the building ring
    spacing = 2.5, // gap between neighbouring props
    counts = { bench: 6, tree: 10, lantern: 8, cart: 3 },
    tries = 30, // rejection-sample attempts per prop
  } = opts;

  const rng = makeRng(seed);
  const props = [];
  const placed = []; // {minX,maxX,minZ,maxZ} of accepted props

  const innerMinX = bounds.minX + edgeMargin;
  const innerMaxX = bounds.maxX - edgeMargin;
  const innerMinZ = bounds.minZ + edgeMargin;
  const innerMaxZ = bounds.maxZ - edgeMargin;
  const spanX = innerMaxX - innerMinX;
  const spanZ = innerMaxZ - innerMinZ;
  if (spanX <= 0 || spanZ <= 0) return { props, colliders: [] };

  const order = ['cart', 'tree', 'bench', 'lantern']; // big footprints first
  for (const kind of order) {
    const want = counts[kind] || 0;
    const r = PROP_RADIUS[kind];
    for (let n = 0; n < want; n++) {
      let placedOne = false;
      for (let t = 0; t < tries; t++) {
        const x = innerMinX + rng() * spanX;
        const z = innerMinZ + rng() * spanZ;
        if (!clearsAnchors(x, z, r, r, anchors, clearance)) continue;
        const box = { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r };
        let crowded = false;
        for (const p of placed) {
          if (footprintsOverlap(box, p, spacing)) { crowded = true; break; }
        }
        if (crowded) continue;
        props.push({ kind, x, z, rot: rng() * Math.PI * 2, scale: 0.9 + rng() * 0.3 });
        placed.push(box);
        placedOne = true;
        break;
      }
      // If we couldn't fit it after `tries`, skip — a sparse district beats an
      // overlapping mess. (Deterministic given the seed.)
      if (!placedOne) continue;
    }
  }

  const colliders = props.filter((p) => blocksMovement(p.kind)).map(propCollider);
  return { props, colliders };
}
