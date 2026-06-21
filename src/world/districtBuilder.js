import * as THREE from 'three';
import { buildBuildings } from './buildings.js';
import { scatterProps } from './props.js';
import { buildLandmark } from './landmarks.js';
import { createNPC } from '../characters/npc.js';

// Build one playable district from its data record. Owns a single THREE.Group
// (added to the scene here) and everything in it: ground, skyline buildings,
// street props, landmarks, per-spot glow anchors, and ambient NPCs.
//
// buildDistrict(game, district) -> {
//   group, colliders, bounds,
//   anchors: [{ id, x, z, radius, prompt, spot }],
//   npcs: [npc],
//   dispose(),
// }
//
// The returned `anchors` array is what world/index.js feeds to
// game.interaction.register(...); `spot` is the raw data spot so main.js can
// run its dialogue / situation / card on interact.
export function buildDistrict(game, district) {
  const scene = game.scene;
  const gradientMap = game.gradientMap;
  const bounds = district.bounds;

  const group = new THREE.Group();
  group.name = `district:${district.id}`;
  scene.add(group);

  // Track every sign entry we register with TimeSystem so dispose() can undo it.
  const registeredSigns = [];
  const registerSign = (mesh, material, opts) => {
    if (game.time && typeof game.time.registerSign === 'function') {
      const entry = game.time.registerSign(mesh, material, opts);
      registeredSigns.push(entry);
    }
  };

  // ---- ground ----------------------------------------------------------
  const groundColor = (district.palette && district.palette.day && district.palette.day.ground) || '#8fcf7a';
  const sizeX = (bounds.maxX - bounds.minX);
  const sizeZ = (bounds.maxZ - bounds.minZ);
  // Oversize the plane a touch so the edge never shows under the fog.
  const groundGeo = new THREE.PlaneGeometry(sizeX + 8, sizeZ + 8);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshToonMaterial({ color: new THREE.Color(groundColor), gradientMap });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2);
  ground.receiveShadow = true;
  group.add(ground);

  // ---- skyline buildings (one instanced draw call) ---------------------
  const buildings = buildBuildings(scene, gradientMap, district);
  group.add(buildings.group);

  // ---- street props (benches/trees/lanterns/carts) ---------------------
  // scatterProps adds meshes straight into `group` and registers each lantern
  // glow with game.time itself; we capture its colliders only.
  const propResult = scatterProps(game, district, group);

  // ---- landmarks + per-spot glow anchors + interaction anchors ---------
  const anchors = [];
  const glowAnchors = []; // { mesh, material } persistent ground markers we own

  for (const spot of (district.spots || [])) {
    const [ax, az] = spot.anchor;

    if (spot.landmark) {
      const landmark = buildLandmark(spot.landmark, gradientMap);
      landmark.position.set(ax, 0, az);
      group.add(landmark);
      // Register the landmark's emissive/neon parts for day/night + dusk wave.
      const signs = (landmark.userData && landmark.userData.signs) || [];
      for (const s of signs) registerSign(s.mesh, s.material, { base: 1 });
    }

    // Persistent glow anchor: a soft emissive disc on the ground marking the
    // spot. This is a world sign (registered with game.time), distinct from the
    // single transient highlight ring the InteractionSystem moves around.
    const glow = makeGlowAnchor();
    glow.position.set(ax, 0.04, az);
    group.add(glow);
    registerSign(glow, glow.material, { base: 0.7 });
    glowAnchors.push({ mesh: glow, material: glow.material });

    anchors.push({
      id: spot.id,
      x: ax,
      z: az,
      radius: 3,
      prompt: spot.prompt,
      spot,
    });
  }

  // ---- ambient NPCs ----------------------------------------------------
  const npcs = [];
  for (const n of (district.npcs || [])) {
    const npc = createNPC(scene, gradientMap, {
      palette: n.palette,
      spawn: n.spawn,
      wander: n.wander,
      dialogue: n.dialogue,
      id: n.id,
    });
    group.add(npc.group);
    npcs.push(npc);
  }

  // ---- colliders -------------------------------------------------------
  const colliders = [
    ...(buildings.colliders || []),
    ...((propResult && propResult.colliders) || []),
  ];

  // ---- teardown --------------------------------------------------------
  function dispose() {
    // Unregister every sign we added so TimeSystem stops touching freed material
    // (no-op if TimeSystem does not expose unregisterSign — see returned issues).
    if (game.time && typeof game.time.unregisterSign === 'function') {
      for (const entry of registeredSigns) game.time.unregisterSign(entry);
    }
    // createNPC adds each NPC to the scene, but we re-parent them into `group`
    // (THREE.add detaches from the prior parent), so removing + disposing the
    // group below also tears down every NPC mesh.
    scene.remove(group);
    disposeObject(group);
  }

  return { group, colliders, bounds, anchors, npcs, dispose };
}

// A soft additive disc that reads as a glowing footprint under each spot. Uses
// MeshBasicMaterial (pure glow) so it never self-shades; registered with
// game.time as a sign so it brightens at night with the rest of the neon.
function makeGlowAnchor() {
  const geo = new THREE.CircleGeometry(1.3, 32);
  geo.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: 0x6fe7ff,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.renderOrder = 1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// Recursively dispose geometries + materials under an Object3D so a discarded
// district frees its GPU resources.
function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.geometry && typeof child.geometry.dispose === 'function') {
      child.geometry.dispose();
    }
    const mat = child.material;
    if (Array.isArray(mat)) {
      for (const m of mat) if (m && typeof m.dispose === 'function') m.dispose();
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}
