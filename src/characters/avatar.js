import { makeCharacter } from './makeCharacter.js';
import { animateCharacter } from './anim.js';
import { resolveMovement, clampToBounds } from '../engine/collision.js';

export function createAvatar(scene, gradientMap, { colliders = [], bounds = null, palette = {} } = {}) {
  const group = makeCharacter(palette, gradientMap);
  scene.add(group);
  const parts = group.userData.parts;
  const speedUnits = 4.0; // metres / second
  let facing = 0;
  let _colliders = colliders;
  let _bounds = bounds;

  function setColliders(colliders, bounds) { _colliders = colliders || []; _bounds = bounds || null; }
  function setPosition(x, z) { group.position.x = x; group.position.z = z; }

  function update(input, delta, elapsed) {
    const mag = Math.hypot(input.x, input.z);
    let nx = 0, nz = 0;
    if (mag > 0.01) {
      const clamp = Math.min(mag, 1);
      nx = (input.x / mag) * clamp;
      nz = (input.z / mag) * clamp;
    }
    const dx = nx * speedUnits * delta;
    const dz = nz * speedUnits * delta;

    let next = resolveMovement(
      { x: group.position.x, z: group.position.z }, { dx, dz }, _colliders, 0.4,
    );
    if (_bounds) next = clampToBounds(next, _bounds, 0.4);
    group.position.x = next.x;
    group.position.z = next.z;

    if (mag > 0.01) facing = Math.atan2(nx, nz);
    group.rotation.y = facing;
    animateCharacter(parts, { moving: mag > 0.01, elapsed });
  }

  return { group, update, setColliders, setPosition, get position() { return group.position; } };
}
