// Pure proximity math — no THREE, no DOM, so it runs under `node --test`.
// (The THREE-dependent system createInteraction lives in proximity.system.js,
//  mirroring the time/timeOfDay.js + time/timeOfDay.system.js split.)
//
// anchors: [{ id, x, z, radius }]   pos: { x, z }
// Returns the closest anchor whose distance to pos is within its own radius,
// or null when nothing is in range.
export function nearestInRange(anchors, pos) {
  let best = null;
  let bestDist = Infinity;
  for (const a of anchors) {
    const d = Math.hypot(a.x - pos.x, a.z - pos.z);
    if (d <= a.radius && d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}
