import * as THREE from 'three';
import { addOutline } from '../postfx/outline.js';

function faceTexture(skin = '#ffe0bd') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = skin; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#1a1a2e';                         // big eyes
  g.beginPath(); g.arc(44, 64, 12, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(84, 64, 12, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';                            // catchlights
  g.beginPath(); g.arc(48, 60, 4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(88, 60, 4, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c0392b'; g.lineWidth = 3;      // smile
  g.beginPath(); g.arc(64, 84, 12, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// palette: { body, hair, skin (css color), pants }
export function makeCharacter(palette = {}, gradientMap) {
  const { body = 0xff8fab, hair = 0x3a2a2a, skin = '#ffe0bd', pants = 0x4a5d8a } = palette;
  const group = new THREE.Group();
  const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.5, 4, 12), toon(body));
  torso.position.y = 1.0; torso.castShadow = true;
  group.add(torso); addOutline(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 18), toon(0xffffff));
  head.position.y = 1.7; head.castShadow = true;
  head.material.map = faceTexture(skin);
  group.add(head); addOutline(head);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
    toon(hair),
  );
  cap.position.y = 1.74; group.add(cap);

  const armGeo = new THREE.CapsuleGeometry(0.1, 0.45, 4, 8);
  const armL = new THREE.Mesh(armGeo, toon(body)); armL.position.set(-0.42, 1.05, 0); armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, toon(body)); armR.position.set(0.42, 1.05, 0); armR.castShadow = true;
  group.add(armL, armR);

  const legGeo = new THREE.CapsuleGeometry(0.12, 0.5, 4, 8);
  const legL = new THREE.Mesh(legGeo, toon(pants)); legL.position.set(-0.16, 0.45, 0); legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, toon(pants)); legR.position.set(0.16, 0.45, 0); legR.castShadow = true;
  group.add(legL, legR);

  group.userData.parts = { torso, head, armL, armR, legL, legR };
  return group;
}
