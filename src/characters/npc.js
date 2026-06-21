import { makeCharacter } from './makeCharacter.js';
import { animateCharacter } from './anim.js';
import { initWanderState, stepWander } from './wander.js';

// Ambient NPC: strolls within `wander` radius of its spawn, faces its movement,
// idles when paused. Reuses makeCharacter + animateCharacter (the avatar pattern).
//
// opts: { palette, spawn:[x,z], wander=4, dialogue, id }
export function createNPC(scene, gradientMap, { palette = {}, spawn = [0, 0], wander = 4, dialogue, id } = {}) {
  const [ox, oz] = spawn;
  const group = makeCharacter(palette, gradientMap);
  group.position.set(ox, 0, oz);
  scene.add(group);

  const parts = group.userData.parts;
  group.userData.dialogue = dialogue;
  group.userData.id = id;

  let elapsed = 0;
  let state = initWanderState(ox, oz);
  const opts = { ox, oz, radius: wander };

  function update(dt) {
    elapsed += dt;
    state = stepWander(state, dt, opts);
    group.position.x = state.x;
    group.position.z = state.z;
    group.rotation.y = state.facing;
    animateCharacter(parts, { moving: state.moving, elapsed });
  }

  return { group, update, id, get position() { return group.position; } };
}
