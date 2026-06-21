// PHASE-1 SCAFFOLD main. Replaced by the integrated game wiring in the BUILD stage.
import * as THREE from 'three';
import { createRenderer } from './engine/renderer.js';
import { createScene, makeToonGradient, createGround } from './engine/scene.js';
import { createTestPlaza } from './world/testPlaza.js';
import { createAvatar } from './characters/avatar.js';
import { createKeyboard } from './controls/keyboard.js';
import { createJoystick } from './controls/joystick.js';
import { createFollowCamera } from './engine/followCamera.js';

const app = document.getElementById('app');
const ui = document.getElementById('ui');

const renderer = createRenderer(app);
const { scene, sun } = createScene();
const gradientMap = makeToonGradient(3);
createGround(scene, gradientMap);

const { colliders, bounds } = createTestPlaza(scene, gradientMap);
const avatar = createAvatar(scene, gradientMap, { colliders, bounds });

const keyboard = createKeyboard();
const joystick = createJoystick(ui);
const { camera, update: updateCamera } = createFollowCamera();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

const clock = new THREE.Clock();
function frame() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  const k = keyboard.getMove();
  const j = joystick.getMove();
  const input = { x: k.x + j.x, z: k.z + j.z };

  avatar.update(input, delta, elapsed);

  sun.position.set(avatar.position.x + 20, 30, avatar.position.z + 10);
  sun.target.position.copy(avatar.position);

  updateCamera(avatar.position, delta, elapsed);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
