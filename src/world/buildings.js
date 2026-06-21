import * as THREE from 'three';
import { planBuildings, hashSeed } from './buildingsPlan.js';

// Low-poly box-stack skyline ringing a district. All boxes share ONE
// InstancedMesh (one draw call) of unit cubes scaled per-instance, so a full
// district of buildings stays cheap. Returns { colliders, group } — the caller
// (districtBuilder) owns the group and adds it to the scene.
//
// buildBuildings(scene, gradientMap, district) -> { colliders, group }
export function buildBuildings(scene, gradientMap, district) {
  const group = new THREE.Group();
  group.name = 'buildings';

  const bounds = district.bounds;
  const anchors = (district.spots || []).map((s) => ({
    x: s.anchor[0],
    z: s.anchor[1],
  }));

  const seed = hashSeed(district.id || 'district');
  const { footprints, colliders } = planBuildings(bounds, anchors, { seed });

  // Flatten every stack box into a single instance list.
  const boxes = []; // { x, y, z, w, h, d }
  for (const fp of footprints) {
    for (const s of fp.stacks) {
      const inset = s.inset || 0;
      const w = Math.max(1, fp.w - inset * 2);
      const d = Math.max(1, fp.d - inset * 2);
      boxes.push({ x: fp.x, y: s.y, z: fp.z, w, h: s.h, d });
    }
  }

  if (boxes.length > 0) {
    const geo = new THREE.BoxGeometry(1, 1, 1); // unit cube, scaled per instance
    // Per-building tint comes from InstancedMesh.setColorAt (instanceColor);
    // three enables USE_INSTANCING_COLOR automatically — no vertexColors flag.
    const mat = new THREE.MeshToonMaterial({ gradientMap });
    const inst = new THREE.InstancedMesh(geo, mat, boxes.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const color = new THREE.Color();

    // A muted concrete/brick palette; tinted slightly per building for variety.
    const palette = [0xcdc7bd, 0xb9b0a3, 0xd7cab5, 0xc2bcc9, 0xb6c2c9, 0xd2bdb0];

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      pos.set(b.x, b.y, b.z);
      scl.set(b.w, b.h, b.d);
      m.compose(pos, q, scl);
      inst.setMatrixAt(i, m);
      color.setHex(palette[i % palette.length]);
      inst.setColorAt(i, color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    group.add(inst);
  }

  return { colliders, group };
}
