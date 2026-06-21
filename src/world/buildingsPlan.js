// Pure planning math for the box-stack buildings ring. NO THREE, NO DOM —
// runs under `node --test`. The renderer (world/buildings.js) turns these
// plain footprint records into instanced toon meshes.
//
// Footprint record:
//   { x, z, w, d, stacks:[{ y, h, inset }] }      // y = box centre height
// Collider (XZ AABB, matches engine/collision.js):
//   { minX, maxX, minZ, maxZ }

// Deterministic LCG so the same district always lays out identically (stable
// tests, no flicker on reload). Returns a function yielding floats in [0,1).
export function makeRng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return function next() {
    // Numerical Recipes constants.
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Stable integer seed from a district id string (so seeds don't collide).
export function hashSeed(str = '') {
  let h = 2166136261 >>> 0; // FNV-1a
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

// True if a footprint (centre x,z; half extents hw,hd) keeps >= clearance from
// every anchor point. anchors: [{x,z}].
export function clearsAnchors(x, z, hw, hd, anchors, clearance = 6) {
  for (const a of anchors) {
    // Closest point on the footprint AABB to the anchor, then gap distance.
    const dx = Math.max(Math.abs(a.x - x) - hw, 0);
    const dz = Math.max(Math.abs(a.z - z) - hd, 0);
    if (Math.hypot(dx, dz) < clearance) return false;
  }
  return true;
}

// AABB-vs-AABB overlap with a gap margin (keeps a walkable alley between blocks).
export function footprintsOverlap(a, b, gap = 0) {
  return (
    a.minX - gap < b.maxX &&
    a.maxX + gap > b.minX &&
    a.minZ - gap < b.maxZ &&
    a.maxZ + gap > b.minZ
  );
}

// Footprint -> collider AABB.
export function footprintCollider(fp) {
  const hw = fp.w / 2;
  const hd = fp.d / 2;
  return { minX: fp.x - hw, maxX: fp.x + hw, minZ: fp.z - hd, maxZ: fp.z + hd };
}

// Lay a perimeter ring of building plots inside `bounds`, hugging the edges so
// the interior stays open for play. Each plot is a randomised box stack
// (1..3 boxes, each narrower & shorter than the one below). Plots that come
// within `clearance` of any spot anchor — or overlap an already-placed plot —
// are skipped, so the world never walls off a landmark.
//
// bounds: { minX, maxX, minZ, maxZ }, anchors: [{x,z}].
// Returns { footprints, colliders }.
export function planBuildings(bounds, anchors = [], opts = {}) {
  const {
    seed = 1,
    clearance = 6, // contract: buildings kept >= 6u clear of spot anchors
    edgeMargin = 2, // keep stacks just inside the district bounds
    ringDepth = 14, // how far in from the edge buildings may sit
    cell = 9, // nominal plot spacing along each edge
    alleyGap = 1.5, // walkable gap kept between neighbouring plots
    minSize = 4,
    maxSize = 8,
    minH = 4,
    maxH = 12,
  } = opts;

  const rng = makeRng(seed);
  const footprints = [];
  const placed = []; // colliders of accepted plots, for overlap rejection

  const innerMinX = bounds.minX + edgeMargin;
  const innerMaxX = bounds.maxX - edgeMargin;
  const innerMinZ = bounds.minZ + edgeMargin;
  const innerMaxZ = bounds.maxZ - edgeMargin;
  const spanX = innerMaxX - innerMinX;
  const spanZ = innerMaxZ - innerMinZ;
  if (spanX <= 0 || spanZ <= 0) return { footprints, colliders: [] };

  // Candidate plot centres: a band along each of the four edges.
  const candidates = [];
  const stepsX = Math.max(1, Math.round(spanX / cell));
  const stepsZ = Math.max(1, Math.round(spanZ / cell));
  const depthBand = (edge) => edgeMargin + edge * (ringDepth - edgeMargin);

  for (let i = 0; i <= stepsX; i++) {
    const x = innerMinX + (spanX * i) / stepsX;
    // Inward jitter so the ring isn't a perfect rectangle.
    candidates.push({ x, z: bounds.minZ + depthBand(0.2 + rng() * 0.6) }); // north edge
    candidates.push({ x, z: bounds.maxZ - depthBand(0.2 + rng() * 0.6) }); // south edge
  }
  for (let i = 0; i <= stepsZ; i++) {
    const z = innerMinZ + (spanZ * i) / stepsZ;
    candidates.push({ x: bounds.minX + depthBand(0.2 + rng() * 0.6), z }); // west edge
    candidates.push({ x: bounds.maxX - depthBand(0.2 + rng() * 0.6), z }); // east edge
  }

  for (const c of candidates) {
    const w = minSize + rng() * (maxSize - minSize);
    const d = minSize + rng() * (maxSize - minSize);
    const hw = w / 2;
    const hd = d / 2;
    const x = c.x;
    const z = c.z;

    // Stay strictly inside the playable bounds.
    if (x - hw < bounds.minX || x + hw > bounds.maxX) continue;
    if (z - hd < bounds.minZ || z + hd > bounds.maxZ) continue;
    // Keep clear of every spot anchor.
    if (!clearsAnchors(x, z, hw, hd, anchors, clearance)) continue;

    const collider = { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
    // Reject if it crowds a plot we already kept.
    let crowded = false;
    for (const p of placed) {
      if (footprintsOverlap(collider, p, alleyGap)) { crowded = true; break; }
    }
    if (crowded) continue;

    // Stack of 1..3 boxes, each inset & shorter than the one below.
    const stackCount = 1 + Math.floor(rng() * 3);
    const baseH = minH + rng() * (maxH - minH);
    const stacks = [];
    let y = 0;
    let curH = baseH;
    let inset = 0;
    for (let s = 0; s < stackCount; s++) {
      const h = curH;
      stacks.push({ y: y + h / 2, h, inset });
      y += h;
      curH = h * (0.55 + rng() * 0.2); // each tier ~60% the height below
      inset += (0.6 + rng() * 0.5); // each tier pulls in from the edge
      if (curH < 1.5) break;
    }

    footprints.push({ x, z, w, d, stacks });
    placed.push(collider);
  }

  return { footprints, colliders: placed };
}
