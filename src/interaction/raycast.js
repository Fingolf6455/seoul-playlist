import * as THREE from 'three';
import { nearestInRange } from './proximity.js';

// Tap-selection helper. Converts a pointer/tap (client px) into a world ray
// from game.camera, and offers two pickers:
//   pickGround(clientX, clientY) -> {x,z} | null   (intersection with the y=0 plane)
//   pickAnchor(clientX, clientY, anchors) -> anchor | null
//       (ground point, then the closest anchor whose radius contains it)
//   pickObject(clientX, clientY, objects?) -> { object, point } | null
//       (nearest mesh hit; walks up parents to the nearest userData.anchorId/spot)
export function createRaycaster(game) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  function setRay(clientX, clientY) {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ndc.x = (clientX / w) * 2 - 1;
    ndc.y = -(clientY / h) * 2 + 1;
    raycaster.setFromCamera(ndc, game.camera);
  }

  function pickGround(clientX, clientY) {
    setRay(clientX, clientY);
    const p = raycaster.ray.intersectPlane(groundPlane, hit);
    return p ? { x: p.x, z: p.z } : null;
  }

  function pickAnchor(clientX, clientY, anchors) {
    const g = pickGround(clientX, clientY);
    if (!g) return null;
    return nearestInRange(anchors, g);
  }

  function pickObject(clientX, clientY, objects) {
    setRay(clientX, clientY);
    const targets = objects || game.scene.children;
    const hits = raycaster.intersectObjects(targets, true);
    if (!hits.length) return null;
    const first = hits[0];
    // Walk up to the nearest tagged ancestor (anchor/spot owner) if present.
    let node = first.object;
    while (node && !(node.userData && (node.userData.anchorId || node.userData.spot))) {
      node = node.parent;
    }
    return { object: node || first.object, point: first.point };
  }

  return { pickGround, pickAnchor, pickObject };
}
