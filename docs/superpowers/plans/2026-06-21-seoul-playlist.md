# Seoul Playlist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cozy anime-3D walkable "pocket Seoul" exploration game as a 100% static, zero-build Three.js web app.

**Architecture:** Pure ES modules loaded via an importmap against a locally-vendored Three.js — no bundler, no backend, deployable by dragging the folder. Fully procedural low-poly geometry + cel-shaded `MeshToonMaterial`, inverted-hull outlines on hero meshes, a single `timeOfDay` uniform driving a day↔night cycle, `UnrealBloom` for night neon. All content lives in `/data/seoul.json`. Save via `localStorage`.

**Tech Stack:** Three.js r169 (vendored), vanilla JS ES modules, WebAudio, Canvas2D (procedural face textures), Node's built-in test runner (`node --test`) for pure-logic units.

**Spec:** `docs/superpowers/specs/2026-06-21-seoul-playlist-design.md`

**This document:** Phase 1 (Scaffold) in full bite-sized detail + a task-level roadmap for Phases 2–7. Per the writing-plans scope check, each phase is its own runnable deliverable; Phases 2–7 get expanded into detailed task plans at each phase boundary (so later tasks are informed by what earlier phases teach us).

---

## Phase 1 — Scaffold

**Deliverable:** A runnable static app where you walk a toon test plaza with a procedural big-eyed character (third-person follow camera, gentle bob), via WASD/arrows on desktop and an on-screen joystick on touch, with AABB collision against obstacles and plaza bounds.

**Run/verify commands used in this phase:**
- Serve: `cd ~/seoul-playlist && npx --yes serve -l 5173 .` then open `http://localhost:5173`
- Test: `cd ~/seoul-playlist && node --test`

---

### Task 1: Project skeleton & vendored Three.js

**Files:**
- Create: `~/seoul-playlist/.gitignore`
- Create: `~/seoul-playlist/package.json`
- Create: `~/seoul-playlist/index.html`
- Create: `~/seoul-playlist/vendor/three.module.js` (downloaded)
- Create: `~/seoul-playlist/src/main.js` (temporary minimal render)

- [ ] **Step 1: Create `.gitignore`**

```
.DS_Store
node_modules/
*.log
```

- [ ] **Step 2: Create `package.json` (dev-only; the shipped app needs no install/build)**

```json
{
  "name": "seoul-playlist",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test",
    "serve": "npx --yes serve -l 5173 ."
  }
}
```

- [ ] **Step 3: Vendor Three.js r169 locally**

Run:
```bash
mkdir -p ~/seoul-playlist/vendor/addons
curl -L https://unpkg.com/three@0.169.0/build/three.module.js -o ~/seoul-playlist/vendor/three.module.js
ls -la ~/seoul-playlist/vendor/three.module.js
```
Expected: file exists, size > 1,000,000 bytes. (If r169 is unavailable, use the latest `three@0.16x` and update the version note in README later.)

- [ ] **Step 4: Create `index.html`**

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
  <title>Seoul Playlist</title>
  <style>
    :root { color-scheme: dark; }
    html, body { margin: 0; height: 100%; overflow: hidden; background: #0b0e1a; }
    #app { position: fixed; inset: 0; }
    canvas { display: block; }
    #ui { position: fixed; inset: 0; pointer-events: none; }
    #ui > * { pointer-events: auto; }
  </style>
  <script type="importmap">
  {
    "imports": {
      "three": "./vendor/three.module.js",
      "three/addons/": "./vendor/addons/"
    }
  }
  </script>
</head>
<body>
  <div id="app"></div>
  <div id="ui"></div>
  <script type="module" src="./src/main.js"></script>
</body>
</html>
```

- [ ] **Step 5: Create temporary `src/main.js` (sanity render)**

```js
import * as THREE from 'three';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd3ff);
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 4, 8);
camera.lookAt(0, 0, 0);

renderer.render(scene, camera);
console.log('Seoul Playlist scaffold: render OK, THREE', THREE.REVISION);
```

- [ ] **Step 6: Verify in browser**

Run: `cd ~/seoul-playlist && npx --yes serve -l 5173 .`
Open `http://localhost:5173`.
Expected: a solid sky-blue canvas fills the window; DevTools console shows `render OK, THREE 169` and **no errors** (importmap resolves `three`).

- [ ] **Step 7: Commit**

```bash
cd ~/seoul-playlist
git add .gitignore package.json index.html vendor/three.module.js src/main.js
git commit -m "chore: scaffold static project + vendor three r169"
```

---

### Task 2: Collision module (pure logic, TDD)

**Files:**
- Create: `~/seoul-playlist/src/engine/collision.js`
- Test: `~/seoul-playlist/test/collision.test.js`

- [ ] **Step 1: Write the failing test**

`test/collision.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveMovement, clampToBounds } from '../src/engine/collision.js';

test('moves freely when no colliders', () => {
  const r = resolveMovement({ x: 0, z: 0 }, { dx: 1, dz: 2 }, [], 0.4);
  assert.deepEqual(r, { x: 1, z: 2 });
});

test('pushed out of a box from the left', () => {
  const box = { minX: 1, maxX: 3, minZ: -1, maxZ: 1 };
  const r = resolveMovement({ x: 0.5, z: 0 }, { dx: 1.0, dz: 0 }, [box], 0.4);
  assert.equal(r.x, 0.6); // clamped to box.minX - radius
  assert.equal(r.z, 0);
});

test('clampToBounds keeps point inside the zone with radius', () => {
  const b = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const r = clampToBounds({ x: 10, z: -10 }, b, 0.5);
  assert.equal(r.x, 4.5);
  assert.equal(r.z, -4.5);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ~/seoul-playlist && node --test`
Expected: FAIL — cannot find module `../src/engine/collision.js`.

- [ ] **Step 3: Write minimal implementation**

`src/engine/collision.js`:
```js
// 2D (XZ) circle-vs-AABB movement resolution. Pure arithmetic — no THREE
// dependency, so it runs under `node --test`.
// collider: { minX, maxX, minZ, maxZ }   pos/move use {x,z} / {dx,dz}.

export function resolveMovement(pos, move, colliders, radius = 0.4) {
  let x = pos.x + move.dx;
  let z = pos.z + move.dz;
  for (const c of colliders) {
    const minX = c.minX - radius, maxX = c.maxX + radius;
    const minZ = c.minZ - radius, maxZ = c.maxZ + radius;
    if (x > minX && x < maxX && z > minZ && z < maxZ) {
      const dl = x - minX, dr = maxX - x, dt = z - minZ, db = maxZ - z;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) x = minX;
      else if (m === dr) x = maxX;
      else if (m === dt) z = minZ;
      else z = maxZ;
    }
  }
  return { x, z };
}

export function clampToBounds(pos, bounds, radius = 0.4) {
  return {
    x: Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, pos.x)),
    z: Math.max(bounds.minZ + radius, Math.min(bounds.maxZ - radius, pos.z)),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd ~/seoul-playlist && node --test`
Expected: PASS — `tests 3`, `pass 3`, `fail 0`.

- [ ] **Step 5: Commit**

```bash
cd ~/seoul-playlist
git add src/engine/collision.js test/collision.test.js
git commit -m "feat(engine): XZ circle-vs-AABB collision with tests"
```

---

### Task 3: Renderer, scene, toon gradient, lights, ground

**Files:**
- Create: `~/seoul-playlist/src/engine/renderer.js`
- Create: `~/seoul-playlist/src/engine/scene.js`
- Modify: `~/seoul-playlist/src/main.js` (replace temporary render with engine modules)

- [ ] **Step 1: Create `src/engine/renderer.js`**

```js
import * as THREE from 'three';

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  return renderer;
}
```

- [ ] **Step 2: Create `src/engine/scene.js`**

```js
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

export function createGround(scene, gradientMap, size = 80) {
  const geo = new THREE.PlaneGeometry(size, size);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshToonMaterial({ color: 0x8fcf7a, gradientMap });
  const ground = new THREE.Mesh(geo, mat);
  ground.receiveShadow = true;
  scene.add(ground);
  return ground;
}
```

- [ ] **Step 3: Replace `src/main.js` with engine wiring + a temporary orbit-less static camera**

```js
import * as THREE from 'three';
import { createRenderer } from './engine/renderer.js';
import { createScene, makeToonGradient, createGround } from './engine/scene.js';

const app = document.getElementById('app');
const renderer = createRenderer(app);
const { scene } = createScene();
const gradientMap = makeToonGradient(3);
createGround(scene, gradientMap);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 8, 14);
camera.lookAt(0, 0, 0);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera);
```

- [ ] **Step 4: Verify in browser**

Run: `cd ~/seoul-playlist && npx --yes serve -l 5173 .` → open `http://localhost:5173`.
Expected: a soft green toon ground plane under a blue sky with subtle fog at the horizon; no console errors.

- [ ] **Step 5: Commit**

```bash
cd ~/seoul-playlist
git add src/engine/renderer.js src/engine/scene.js src/main.js
git commit -m "feat(engine): renderer, toon scene, lights, ground"
```

---

### Task 4: Inverted-hull outline + procedural character

**Files:**
- Create: `~/seoul-playlist/src/postfx/outline.js`
- Create: `~/seoul-playlist/src/characters/makeCharacter.js`
- Modify: `~/seoul-playlist/src/main.js` (add one character at origin)

- [ ] **Step 1: Create `src/postfx/outline.js`**

```js
import * as THREE from 'three';

// Inverted-hull outline: a back-face shell extruded along vertex normals.
// Added as a child of `mesh` so it inherits the mesh transform.
export function addOutline(mesh, { thickness = 0.04, color = 0x16213a } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      outlineThickness: { value: thickness },
      outlineColor: { value: new THREE.Color(color) },
    },
    vertexShader: `
      uniform float outlineThickness;
      void main() {
        vec3 p = position + normal * outlineThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 outlineColor;
      void main() { gl_FragColor = vec4(outlineColor, 1.0); }`,
    side: THREE.BackSide,
  });
  const shell = new THREE.Mesh(mesh.geometry, mat);
  mesh.add(shell);
  return shell;
}
```

- [ ] **Step 2: Create `src/characters/makeCharacter.js`**

```js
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
```

- [ ] **Step 3: Add a character at origin in `src/main.js`**

Insert after `createGround(scene, gradientMap);`:
```js
import { makeCharacter } from './characters/makeCharacter.js';
// ...
const hero = makeCharacter({}, gradientMap);
scene.add(hero);
```
(Keep the static camera looking at origin.)

- [ ] **Step 4: Verify in browser**

Reload `http://localhost:5173`.
Expected: a small rounded character stands on the ground — visible big-eyed face on the head, a dark outline rim around torso and head, hair cap on top; casts a shadow. No console errors.

- [ ] **Step 5: Commit**

```bash
cd ~/seoul-playlist
git add src/postfx/outline.js src/characters/makeCharacter.js src/main.js
git commit -m "feat(characters): procedural character + inverted-hull outline"
```

---

### Task 5: Animation, keyboard input, avatar controller

**Files:**
- Create: `~/seoul-playlist/src/characters/anim.js`
- Create: `~/seoul-playlist/src/controls/keyboard.js`
- Create: `~/seoul-playlist/src/characters/avatar.js`
- Modify: `~/seoul-playlist/src/main.js` (use avatar + a temporary animation loop)

- [ ] **Step 1: Create `src/characters/anim.js`**

```js
// Code-driven walk/idle. Mutates limb rotations + torso bob each frame.
export function animateCharacter(parts, { moving, elapsed }) {
  const f = moving ? 8 : 2;
  const amp = moving ? 0.6 : 0.06;
  const s = Math.sin(elapsed * f);
  parts.legL.rotation.x = s * amp;
  parts.legR.rotation.x = -s * amp;
  parts.armL.rotation.x = -s * amp * 0.8;
  parts.armR.rotation.x = s * amp * 0.8;
  parts.torso.position.y = 1.0 + Math.abs(Math.sin(elapsed * f)) * (moving ? 0.05 : 0.015);
}
```

- [ ] **Step 2: Create `src/controls/keyboard.js`**

```js
export function createKeyboard() {
  const keys = {};
  const down = (e) => { keys[e.code] = true; };
  const up = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return {
    getMove() {
      let x = 0, z = 0;
      if (keys.KeyW || keys.ArrowUp) z -= 1;
      if (keys.KeyS || keys.ArrowDown) z += 1;
      if (keys.KeyA || keys.ArrowLeft) x -= 1;
      if (keys.KeyD || keys.ArrowRight) x += 1;
      return { x, z };
    },
    dispose() { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); },
  };
}
```

- [ ] **Step 3: Create `src/characters/avatar.js`**

```js
import { makeCharacter } from './makeCharacter.js';
import { animateCharacter } from './anim.js';
import { resolveMovement, clampToBounds } from '../engine/collision.js';

export function createAvatar(scene, gradientMap, { colliders = [], bounds = null } = {}) {
  const group = makeCharacter({}, gradientMap);
  scene.add(group);
  const parts = group.userData.parts;
  const speedUnits = 4.0; // metres / second
  let facing = 0;

  function update(input, delta, elapsed) {
    const mag = Math.hypot(input.x, input.z);
    let nx = 0, nz = 0;
    if (mag > 0.01) {
      const clamp = Math.min(mag, 1);
      nx = (input.x / mag) * clamp;
      nz = (input.z / mag) * clamp;
    }
    const dx = nx * speedUnits * delta;
    const dz = nz * speedUnits * delta;

    let next = resolveMovement(
      { x: group.position.x, z: group.position.z }, { dx, dz }, colliders, 0.4,
    );
    if (bounds) next = clampToBounds(next, bounds, 0.4);
    group.position.x = next.x;
    group.position.z = next.z;

    if (mag > 0.01) facing = Math.atan2(nx, nz);
    group.rotation.y = facing;
    animateCharacter(parts, { moving: mag > 0.01, elapsed });
  }

  return { group, update, get position() { return group.position; } };
}
```

- [ ] **Step 4: Update `src/main.js` to use the avatar with a temporary fixed camera + rAF loop**

```js
import * as THREE from 'three';
import { createRenderer } from './engine/renderer.js';
import { createScene, makeToonGradient, createGround } from './engine/scene.js';
import { createAvatar } from './characters/avatar.js';
import { createKeyboard } from './controls/keyboard.js';

const app = document.getElementById('app');
const renderer = createRenderer(app);
const { scene } = createScene();
const gradientMap = makeToonGradient(3);
createGround(scene, gradientMap);

const avatar = createAvatar(scene, gradientMap, {});
const keyboard = createKeyboard();

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 8, 14);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function frame() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();
  avatar.update(keyboard.getMove(), delta, elapsed);
  camera.lookAt(avatar.position.x, 1.2, avatar.position.z);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

- [ ] **Step 5: Verify in browser**

Reload. Hold W/A/S/D (or arrows).
Expected: the character moves across the ground; legs/arms swing while moving and settle to a subtle idle when stopped; the body turns to face the movement direction (W walks away from camera). The fixed camera pans to keep the avatar centered. No console errors.

- [ ] **Step 6: Commit**

```bash
cd ~/seoul-playlist
git add src/characters/anim.js src/controls/keyboard.js src/characters/avatar.js src/main.js
git commit -m "feat(characters): walk/idle anim, keyboard input, avatar controller"
```

---

### Task 6: Third-person follow camera

**Files:**
- Create: `~/seoul-playlist/src/engine/followCamera.js`
- Modify: `~/seoul-playlist/src/main.js` (swap fixed camera for follow rig)

- [ ] **Step 1: Create `src/engine/followCamera.js`**

```js
import * as THREE from 'three';

export function createFollowCamera() {
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 500);
  const offset = new THREE.Vector3(0, 6, 9); // Animal-Crossing-ish height/angle
  const desired = new THREE.Vector3();
  const lookAt = new THREE.Vector3();

  function update(targetPos, delta, elapsed) {
    desired.copy(targetPos).add(offset);
    desired.y += Math.sin(elapsed * 1.5) * 0.05; // gentle bob
    // frame-rate-independent smoothing
    camera.position.lerp(desired, 1 - Math.pow(0.0015, delta));
    lookAt.copy(targetPos); lookAt.y += 1.2;
    camera.lookAt(lookAt);
  }

  return { camera, update };
}
```

- [ ] **Step 2: Update `src/main.js` to use the follow camera**

Replace the camera block + loop in `main.js`:
```js
import * as THREE from 'three';
import { createRenderer } from './engine/renderer.js';
import { createScene, makeToonGradient, createGround } from './engine/scene.js';
import { createAvatar } from './characters/avatar.js';
import { createKeyboard } from './controls/keyboard.js';
import { createFollowCamera } from './engine/followCamera.js';

const app = document.getElementById('app');
const renderer = createRenderer(app);
const { scene } = createScene();
const gradientMap = makeToonGradient(3);
createGround(scene, gradientMap);

const avatar = createAvatar(scene, gradientMap, {});
const keyboard = createKeyboard();
const { camera, update: updateCamera } = createFollowCamera();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function frame() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();
  avatar.update(keyboard.getMove(), delta, elapsed);
  updateCamera(avatar.position, delta, elapsed);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

- [ ] **Step 3: Verify in browser**

Reload. Walk around.
Expected: the camera follows behind/above the avatar at a cozy angle, smoothly catching up (not rigidly locked), with a barely-perceptible vertical bob. No console errors.

- [ ] **Step 4: Commit**

```bash
cd ~/seoul-playlist
git add src/engine/followCamera.js src/main.js
git commit -m "feat(engine): smooth third-person follow camera with bob"
```

---

### Task 7: Test plaza + collision/bounds wiring

**Files:**
- Create: `~/seoul-playlist/src/world/testPlaza.js`
- Modify: `~/seoul-playlist/src/main.js` (build plaza, feed colliders+bounds to avatar)

- [ ] **Step 1: Create `src/world/testPlaza.js`**

```js
import * as THREE from 'three';

// A flat plaza with a few box obstacles. Returns colliders + walkable bounds.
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
```

- [ ] **Step 2: Wire plaza into `src/main.js`**

After `createGround(scene, gradientMap);` and before creating the avatar:
```js
import { createTestPlaza } from './world/testPlaza.js';
// ...
const { colliders, bounds } = createTestPlaza(scene, gradientMap);
const avatar = createAvatar(scene, gradientMap, { colliders, bounds });
```
(Remove the old `const avatar = createAvatar(scene, gradientMap, {});` line.)

- [ ] **Step 3: Verify in browser**

Reload. Walk into a box and toward the plaza edge.
Expected: the avatar is blocked by the four colored boxes (slides along faces, no tunneling) and cannot walk past the plaza bounds. No console errors.

- [ ] **Step 4: Commit**

```bash
cd ~/seoul-playlist
git add src/world/testPlaza.js src/main.js
git commit -m "feat(world): test plaza with obstacle collision + bounds"
```

---

### Task 8: Touch joystick + responsive finalize (Phase 1 deliverable)

**Files:**
- Create: `~/seoul-playlist/src/controls/joystick.js`
- Modify: `~/seoul-playlist/src/main.js` (mount joystick, combine inputs, pixelRatio on resize)
- Create: `~/seoul-playlist/README.md`

- [ ] **Step 1: Create `src/controls/joystick.js`**

```js
// On-screen thumbstick for touch devices. Mounts into the #ui overlay.
export function createJoystick(uiRoot) {
  const base = document.createElement('div');
  const knob = document.createElement('div');
  Object.assign(base.style, {
    position: 'fixed', left: '24px', bottom: '24px', width: '120px', height: '120px',
    borderRadius: '50%', background: 'rgba(255,255,255,0.12)',
    border: '2px solid rgba(255,255,255,0.3)', touchAction: 'none', display: 'none',
  });
  Object.assign(knob.style, {
    position: 'absolute', left: '35px', top: '35px', width: '50px', height: '50px',
    borderRadius: '50%', background: 'rgba(255,255,255,0.5)',
  });
  base.appendChild(knob); uiRoot.appendChild(base);

  let active = false, id = null, vec = { x: 0, z: 0 };
  const R = 45;
  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (isTouch) base.style.display = 'block';

  const center = () => ({ x: base.offsetLeft + 60, y: base.offsetTop + 60 });
  const move = (e) => {
    const c = center();
    let dx = e.clientX - c.x, dy = e.clientY - c.y;
    const len = Math.hypot(dx, dy) || 1;
    const cl = Math.min(len, R);
    dx = (dx / len) * cl; dy = (dy / len) * cl;
    knob.style.left = `${35 + dx}px`; knob.style.top = `${35 + dy}px`;
    vec = { x: dx / R, z: dy / R };
  };
  const end = (e) => {
    if (e.pointerId !== id) return;
    active = false; vec = { x: 0, z: 0 };
    knob.style.left = '35px'; knob.style.top = '35px';
  };
  base.addEventListener('pointerdown', (e) => { active = true; id = e.pointerId; base.setPointerCapture(id); move(e); });
  base.addEventListener('pointermove', (e) => { if (active && e.pointerId === id) move(e); });
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);

  return { getMove() { return vec; }, show() { base.style.display = 'block'; } };
}
```

- [ ] **Step 2: Finalize `src/main.js` (combine keyboard + joystick, fix pixelRatio on resize)**

```js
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

  // keep the shadow frustum centered on the avatar
  sun.position.set(avatar.position.x + 20, 30, avatar.position.z + 10);
  sun.target.position.copy(avatar.position);

  updateCamera(avatar.position, delta, elapsed);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

- [ ] **Step 3: Create `README.md`**

```markdown
# Seoul Playlist

A cozy anime-3D walkable pocket Seoul. 100% static — no build step, no backend.

## Run locally
Any static server works. Easiest:

    npx --yes serve -l 5173 .

Then open http://localhost:5173

(Or: `python3 -m http.server 5173`. A plain `file://` open will NOT work — ES modules need http.)

## Deploy
Drag the whole folder to Netlify, or push to GitHub Pages. No build, no env vars.

## Tests (dev only)
Pure logic has unit tests via Node's built-in runner:

    node --test

Tests are not part of the deployed app.

## Project layout
- `index.html` — importmap → vendored Three.js, mounts the canvas + UI overlay
- `vendor/` — Three.js (vendored locally; no CDN)
- `src/` — ES modules (engine, world, characters, controls, …)
- `data/seoul.json` — all game content (added in later phases)

## Three.js version
Vendored from `three@0.169.0`. To update, replace `vendor/three.module.js`.
```

- [ ] **Step 4: Verify (desktop + simulated mobile)**

Desktop: reload `http://localhost:5173`, walk with WASD — camera follows, collision works, ~60fps.
Mobile sim: open DevTools → device toolbar (iPhone) → reload. Expected: the joystick appears bottom-left; dragging it moves the avatar; tap-drag stays captured; releasing recenters the knob and stops the avatar. Resize the window: canvas stays sharp and correctly proportioned.

- [ ] **Step 5: Commit**

```bash
cd ~/seoul-playlist
git add src/controls/joystick.js src/main.js README.md
git commit -m "feat(controls): touch joystick + responsive finalize (phase 1 scaffold)"
```

**✅ Phase 1 complete — runnable test plaza. Check in with the user before Phase 2.**

---

## Phases 2–7 — Roadmap (expand to detailed task plans at each boundary)

Each phase ships a runnable static app and ends with a user check-in. Detailed bite-sized tasks (with real code + tests + commits) are written when the phase begins, informed by the prior phase.

### Phase 2 — Day/night system + dusk neon-wave
- `time/timeOfDay.js`: single `timeOfDay` (0..1) → `setTimeOfDay(t)` ramps sky color, sun dir/color/intensity, fog, bloom strength. **Pure ramp helpers unit-tested** (e.g. `skyColorFor(t)`, `sunParamsFor(t)`).
- Emissive-material **registry** (`registerEmissive(material)`) so glow scales globally.
- `postfx/composer.js`: vendor + wire `EffectComposer`, `RenderPass`, `UnrealBloomPass`. Vendor addon files into `/vendor/addons`.
- `time/duskNeonWave.js`: staggered spatial ramp of registered signs 0→full; **ordering logic unit-tested**.
- A few emissive test signs in the plaza to prove the wave + bloom.
- Manual verify: scrub day→night, watch the neon-wave + bloom bloom-in.

### Phase 3 — Core loop (hub + Hongdae + dialogue + one situation + passport)
- `world/districtBuilder.js`, instanced `buildings.js`, `landmarks.js` (Gwanghwamun statues + Hongdae stage).
- `interaction/proximity.js` (anchor distance → highlight + prompt) + `interaction/raycast.js`. **Distance/nearest-pick logic unit-tested.**
- `dialogue/runner.js` (data-driven tree) + `dialogue/subtitles.js`. **Tree traversal unit-tested.**
- `situations/_shared.js` interface + `situations/noraebang.js` (rhythm/timing). **Scoring/timing-window logic unit-tested.**
- `passport/state.js` (stamps, cards) + minimal stamp/card UI. **State reducers unit-tested.**
- First slice of `data/seoul.json` (hub + Hongdae). Manual verify: full loop end-to-end.

### Phase 4 — Data-drive remaining districts + subway + Han River
- Generalize district building from `data/seoul.json`; fill all 6 districts + hub content.
- `world/subway.js` (station anchors → fade fast-travel). **Travel-graph logic unit-tested.**
- `world/hanRiver.js` (water shader; planar reflection desktop / flat emissive mobile; night = liquid neon, tied to `timeOfDay`).
- Manual verify: travel between districts; river day/night.

### Phase 5 — Signature situations
- `situations/`: `tmoney.js` (movement tutorial → unlock subway), `pojangmacha.js`, `hanbok.js`, `banphoto.js` (canvas snap), `riverbike.js`, `jjimjilbang.js`, `busking.js`.
- Each: vignette + reward(stamp, card). Pure scoring/state bits unit-tested where they exist.
- Manual verify: each situation completes and awards its card.

### Phase 6 — Meta (passport screen, gallery, save, settings)
- `passport/screen.js` + `passport/cards.js` + `passport/gallery.js` (photo dataURLs).
- `save/store.js`: versioned `localStorage` (passport, unlocks, cosmetics, photos, settings). **Serialize/migrate logic unit-tested.**
- `ui/settings.js`: audio, reduce-motion, quality, **Sobel city-ink toggle (desktop)**, day/night toggle. `engine/quality.js` tier selection **unit-tested**.
- `postfx/outline.js`: add the desktop Sobel pass (depth+normal edge) behind the Settings toggle.
- Manual verify: persistence across reload; settings take effect.

### Phase 7 — Polish
- `audio/manager.js` + bundled CC0 clips (lo-fi loop, per-district ambience, SFX) + crossfade + mute. Provenance in README.
- Particles: cherry blossoms / fireworks / fountain spray / lantern motes (instanced, quality-scaled, reduce-motion aware).
- `ui/skin.js`: webtoon↔neon UI theme driven by `timeOfDay`. `ui/title.js`: title + onboarding.
- Seasonal event toggles (blossoms / fireworks / lantern festival).
- Manual verify: cohesive cozy feel, desktop + phone; degrade check on a real phone.

---

## Self-Review

**Spec coverage (§ of spec → where handled):**
- §1 locked decisions → Phase 1 tooling/vendor/procedural/outline; later phases for audio/Sobel. ✓
- §2 architecture/file map → Phase 1 creates engine/world/characters/controls; remaining dirs created in their phases. ✓
- §3 rendering/art (toon, outline, day/night, dusk wave, Han River, bloom, particles) → Phase 1 (toon+outline), Phase 2 (day/night, wave, bloom), Phase 4 (river), Phase 7 (particles). ✓
- §4 mobile/perf/a11y → joystick+pixelRatio (Phase 1); quality tiers, reduce-motion, subtitles (Phases 6/3). ✓
- §5 world/characters/camera/controls → Phase 1 (character, follow cam, controls, collision); Phases 3–4 (districts/landmarks). ✓
- §6 gameplay systems → Phases 3 (interaction/dialogue/situation/passport), 4 (subway/river), 5 (situations), 6 (save/gallery). ✓
- §7 content (seoul.json) → Phase 3 (slice) + Phase 4 (full). ✓
- §8 audio → Phase 7. ✓
- §9 build phases → mirrored exactly. ✓
- §10 deliverables → README (Phase 1), full app across phases. ✓
- §11 out-of-scope → respected (no backend/build/downloaded models). ✓

**Placeholder scan:** No TBD/TODO/"handle edge cases" in Phase 1 tasks — every code step shows complete code; every verify step states exact command + expected result. Phases 2–7 are intentionally roadmap-level and will be expanded before execution. ✓

**Type consistency (Phase 1):** `resolveMovement(pos,move,colliders,radius)` / `clampToBounds(pos,bounds,radius)` used identically in `avatar.js` and tests; `makeCharacter(palette, gradientMap)` returns a group with `userData.parts` consumed by `animateCharacter(parts, {moving, elapsed})`; `createAvatar(...).position` getter used by `followCamera.update(targetPos, delta, elapsed)`; `getMove()` returns `{x,z}` on both keyboard and joystick. ✓
