// 2D (XZ) circle-vs-AABB movement resolution. Pure arithmetic — no THREE
// dependency, so it runs under `node --test`.
// collider: { minX, maxX, minZ, maxZ }   pos/move use {x,z} / {dx,dz}.

export function resolveMovement(pos, move, colliders, radius = 0.4) {
  let x = pos.x + move.dx;
  let z = pos.z + move.dz;
  for (const c of colliders) {
    const minX = c.minX - radius, maxX = c.maxX + radius;
    const minZ = c.minZ - radius, maxZ = c.maxZ + radius;
    if (x > minX && x < maxX && z > minZ && z < maxZ) {
      const dl = x - minX, dr = maxX - x, dt = z - minZ, db = maxZ - z;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) x = minX;
      else if (m === dr) x = maxX;
      else if (m === dt) z = minZ;
      else z = maxZ;
    }
  }
  return { x, z };
}

export function clampToBounds(pos, bounds, radius = 0.4) {
  return {
    x: Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, pos.x)),
    z: Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, pos.z)),
  };
}
