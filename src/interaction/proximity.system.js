import * as THREE from 'three';
import { nearestInRange } from './proximity.js';

// Proximity interaction system. A single reusable glow ring lives in the scene
// and is moved to the active anchor; it is the only highlight visible at a time.
// Pure-glow MeshBasicMaterial (additive, transparent) — this is a transient
// interaction highlight, NOT a persistent world sign, so it is intentionally
// not registered with game.time; its pulse/visibility is driven here.
export function createInteraction(game) {
  const anchors = []; // { id, x, z, radius, prompt, onInteract }
  let active = null;  // currently nearest-in-range anchor

  const ring = buildGlowRing();
  ring.visible = false;
  game.scene.add(ring);

  function register(spec) {
    const { id, x, z, radius = 3, prompt, onInteract } = spec;
    anchors.push({ id, x, z, radius, prompt, onInteract });
  }

  function clear() {
    anchors.length = 0;
    active = null;
    ring.visible = false;
    game.ui.hidePrompt();
  }

  function update(avatarPos) {
    const next = nearestInRange(anchors, { x: avatarPos.x, z: avatarPos.z });
    if (next !== active) {
      active = next;
      if (active) {
        ring.position.set(active.x, 0.06, active.z);
        ring.visible = true;
        game.ui.showPrompt(active.prompt);
      } else {
        ring.visible = false;
        game.ui.hidePrompt();
      }
    }
    if (active && ring.visible) {
      const reduce = game.settings && game.settings.reduceMotion;
      if (!reduce) {
        const t = game.clock ? game.clock.elapsedTime : performance.now() / 1000;
        const beat = 0.5 + 0.5 * Math.sin(t * 4);
        ring.scale.setScalar(1 + 0.12 * Math.sin(t * 4));
        ring.material.opacity = 0.55 + 0.25 * beat;
        ring.rotation.y = t * 0.6; // ring lies flat (normal +Y); spin in-plane
      } else {
        ring.scale.setScalar(1);
        ring.material.opacity = 0.6;
      }
    }
  }

  function tryInteract() {
    if (active && typeof active.onInteract === 'function') {
      return active.onInteract();
    }
    return undefined;
  }

  return { register, clear, update, tryInteract };
}

function buildGlowRing() {
  const geo = new THREE.RingGeometry(1.1, 1.5, 48);
  geo.rotateX(-Math.PI / 2); // lay flat on the ground (surface normal -> +Y)
  const mat = new THREE.MeshBasicMaterial({
    color: 0x4cdcff,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}
