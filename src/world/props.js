import * as THREE from 'three';
import { planProps } from './propsPlan.js';
import { hashSeed } from './buildingsPlan.js';

// Street dressing: benches, trees, paper lanterns, pojangmacha food carts.
// Adds meshes into the district `group` (passed in), returns the colliders for
// the solid ones, and registers each lantern glow via game.time.registerSign so
// it joins the day/night + dusk-wave cycle.
//
// scatterProps(game, district, group) -> { colliders }
export function scatterProps(game, district, group) {
  const gradientMap = game.gradientMap;
  const toon = (color, extra = {}) =>
    new THREE.MeshToonMaterial({ color, gradientMap, ...extra });

  const seed = hashSeed((district.id || 'district') + ':props');
  const anchors = (district.spots || []).map((s) => ({
    x: s.anchor[0],
    z: s.anchor[1],
  }));
  const { props, colliders } = planProps(district.bounds, anchors, { seed });

  for (const p of props) {
    let obj;
    if (p.kind === 'bench') obj = makeBench(toon);
    else if (p.kind === 'tree') obj = makeTree(toon);
    else if (p.kind === 'cart') obj = makeCart(toon);
    else if (p.kind === 'lantern') obj = makeLantern(toon, game, district);
    else continue;

    obj.position.set(p.x, 0, p.z);
    obj.rotation.y = p.rot;
    obj.scale.setScalar(p.scale || 1);
    group.add(obj);
  }

  return { colliders };
}

// --- prop factories -------------------------------------------------------

function makeBench(toon) {
  const g = new THREE.Group();
  const wood = toon(0x9c6b3f);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.5), wood);
  seat.position.y = 0.45; seat.castShadow = true; seat.receiveShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.12), wood);
  back.position.set(0, 0.72, -0.2); back.castShadow = true;
  const legGeo = new THREE.BoxGeometry(0.12, 0.45, 0.45);
  const legL = new THREE.Mesh(legGeo, wood); legL.position.set(-0.65, 0.22, 0);
  const legR = new THREE.Mesh(legGeo, wood); legR.position.set(0.65, 0.22, 0);
  legL.castShadow = legR.castShadow = true;
  g.add(seat, back, legL, legR);
  return g;
}

function makeTree(toon) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 1.4, 7),
    toon(0x7a5230),
  );
  trunk.position.y = 0.7; trunk.castShadow = true;
  const canopy = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.0, 0),
    toon(0x6cae5a),
  );
  canopy.position.y = 1.9; canopy.castShadow = true; canopy.receiveShadow = true;
  const canopy2 = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.7, 0),
    toon(0x7fc06a),
  );
  canopy2.position.set(0.35, 2.4, 0.1); canopy2.castShadow = true;
  g.add(trunk, canopy, canopy2);
  return g;
}

function makeCart(toon) {
  const g = new THREE.Group();
  // Cart body.
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.0), toon(0xd24b4b));
  body.position.y = 0.9; body.castShadow = true; body.receiveShadow = true;
  // Orange tarp roof (the classic pojangmacha tent).
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.3), toon(0xff7a2a));
  roof.position.y = 1.95; roof.castShadow = true;
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6);
  const poleA = new THREE.Mesh(poleGeo, toon(0x8a8a8a)); poleA.position.set(-0.85, 1.45, -0.55);
  const poleB = new THREE.Mesh(poleGeo, toon(0x8a8a8a)); poleB.position.set(0.85, 1.45, -0.55);
  const poleC = new THREE.Mesh(poleGeo, toon(0x8a8a8a)); poleC.position.set(-0.85, 1.45, 0.55);
  const poleD = new THREE.Mesh(poleGeo, toon(0x8a8a8a)); poleD.position.set(0.85, 1.45, 0.55);
  // Wheels.
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelL = new THREE.Mesh(wheelGeo, toon(0x2a2a2a)); wheelL.position.set(-0.7, 0.3, 0);
  const wheelR = new THREE.Mesh(wheelGeo, toon(0x2a2a2a)); wheelR.position.set(0.7, 0.3, 0);
  g.add(body, roof, poleA, poleB, poleC, poleD, wheelL, wheelR);
  return g;
}

function makeLantern(toon, game, district) {
  const g = new THREE.Group();
  // Pole.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 2.4, 7),
    toon(0x33302c),
  );
  pole.position.y = 1.2; pole.castShadow = true;
  g.add(pole);

  // Glowing paper-lantern globe. Emissive toon material so it lights up at
  // dusk/night; registered with TimeSystem for the day/night + dusk wave.
  const lampMat = new THREE.MeshToonMaterial({
    color: 0xffd9a0,
    emissive: 0xff8a3d,
    gradientMap: game.gradientMap,
  });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), lampMat);
  lamp.position.y = 2.5;
  g.add(lamp);

  // Top cap.
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.26, 0.2, 8),
    toon(0x33302c),
  );
  cap.position.y = 2.78;
  g.add(cap);

  // Register the glow. registerSign stores world position for the dusk wave; we
  // place the group first via scatterProps, but registerSign reads the mesh's
  // resolved world position lazily during the wave, so this is fine.
  if (game.time && typeof game.time.registerSign === 'function') {
    game.time.registerSign(lamp, lampMat, { base: 0.9 });
  }
  return g;
}
