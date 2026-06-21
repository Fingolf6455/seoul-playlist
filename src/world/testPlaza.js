import * as THREE from 'three';

// PHASE-1 SCAFFOLD ONLY. Superseded by data-driven districts (world/districtBuilder.js).
// Kept as a minimal standalone walkable scene for the foundation checkpoint.
export function createTestPlaza(scene, gradientMap) {
  const colliders = [];
  const bounds = { minX: -38, maxX: 38, minZ: -38, maxZ: 38 };

  const box = (x, z, w, h, depth, color) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, depth),
      new THREE.MeshToonMaterial({ color, gradientMap }),
    );
    m.position.set(x, h / 2, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - depth / 2, maxZ: z + depth / 2 });
  };

  box(-6, -6, 3, 3, 3, 0xffb3c1);
  box(7, -4, 4, 5, 4, 0x9bd1ff);
  box(0, 10, 6, 4, 2, 0xffe08a);
  box(-10, 6, 2, 6, 2, 0xb39ddb);

  return { colliders, bounds };
}
