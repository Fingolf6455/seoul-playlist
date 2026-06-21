// Pure dusk-wave ordering — no THREE, no DOM, so it runs under `node --test`.
// Returns sign indices sorted nearest-first from `origin`, so neon lights up as
// a ripple spreading outward across the district at dusk.

// signs: [{ x, z }], origin: { x, z } -> array of indices (closest first).
export function staggerOrder(signs, origin) {
  const ox = origin?.x ?? 0;
  const oz = origin?.z ?? 0;
  return signs
    .map((s, i) => {
      const dx = s.x - ox;
      const dz = s.z - oz;
      return { i, d2: dx * dx + dz * dz };
    })
    .sort((a, b) => a.d2 - b.d2 || a.i - b.i) // ties resolve by original index (stable)
    .map((e) => e.i);
}
