import * as THREE from 'three';

export function createFollowCamera() {
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
  const offset = new THREE.Vector3(0, 6, 9); // Animal-Crossing-ish height/angle
  const desired = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let bob = 1; // scaled to 0 under reduce-motion

  function setBob(scale) { bob = scale; }

  function update(targetPos, delta, elapsed) {
    desired.copy(targetPos).add(offset);
    desired.y += Math.sin(elapsed * 1.5) * 0.05 * bob; // gentle bob
    // frame-rate-independent smoothing
    camera.position.lerp(desired, 1 - Math.pow(0.0015, delta));
    lookAt.copy(targetPos); lookAt.y += 1.2;
    camera.lookAt(lookAt);
  }

  return { camera, update, setBob };
}
