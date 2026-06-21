import * as THREE from 'three';

// Hard 3-step cel gradient for MeshToonMaterial.
export function makeToonGradient(steps = 3) {
  const colors = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) colors[i] = Math.round((i / (steps - 1)) * 255);
  const tex = new THREE.DataTexture(colors, steps, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd3ff);
  scene.fog = new THREE.Fog(0x9fd3ff, 35, 130);

  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0xcaa37a, 0.7);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff2cc, 1.4);
  sun.position.set(20, 30, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 130;
  const d = 45;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0002;
  scene.add(sun);
  scene.add(sun.target);

  return { scene, hemi, sun };
}

export function createGround(scene, gradientMap, size = 80, color = 0x8fcf7a) {
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshToonMaterial({ color, gradientMap });
  const ground = new THREE.Mesh(geo, mat);
  ground.receiveShadow = true;
  scene.add(ground);
  return ground;
}
