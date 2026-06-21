// Seoul Playlist — integrated game wiring (ARCHITECTURE-CONTRACT §4).
// This is the ONLY module allowed to import everything together. It builds the
// shared `game` context, wires every system, runs the title screen, loads the
// hub district, and drives the single-Clock render loop.
import * as THREE from 'three';

import { createRenderer } from './engine/renderer.js';
import { createScene, makeToonGradient } from './engine/scene.js';
import { createFollowCamera } from './engine/followCamera.js';
import { createQuality } from './engine/quality.js';

import { createComposer } from './postfx/composer.js';
import { createTime } from './time/timeOfDay.system.js';
import { createAudio } from './audio/manager.js';
import { createUI } from './ui/hud.js';
import { createSettings } from './ui/settings.js';
import { showTitle } from './ui/title.js';

import { createSave } from './save/store.js';
import { createPassport } from './passport/state.js';
import { createPassportScreen } from './passport/screen.js';

import { createDialogue } from './dialogue/runner.js';
import { createInteraction } from './interaction/proximity.system.js';
import { createSituations } from './situations/index.js';

import { createWorld } from './world/index.js';
import { createParticles } from './world/particles.js';
import { createAvatar } from './characters/avatar.js';

import { createKeyboard } from './controls/keyboard.js';
import { createJoystick } from './controls/joystick.js';

// Known settings keys with their defaults. Saved settings merge over these so
// every system can read game.settings.* without guarding for undefined.
const DEFAULT_SETTINGS = {
  reduceMotion: false,
  qualityTier: null,   // null => let quality auto-detect the device tier
  muted: false,
  sobel: false,
  autoTime: false,
};

async function boot() {
  // ---- DOM roots ----
  const app = document.getElementById('app');
  const uiRoot = document.getElementById('ui');

  // ---- renderer (preserveDrawingBuffer handled in createRenderer) ----
  const renderer = createRenderer(app);

  // ---- scene + lights + shared toon gradient ----
  const { scene, hemi, sun } = createScene();
  const lights = { hemi, sun };
  const gradientMap = makeToonGradient(3);

  // ---- follow camera ----
  const { camera, update: updateCamera, setBob } = createFollowCamera();

  // ---- data ----
  let data = {};
  try {
    const res = await fetch('./data/seoul.json');
    data = await res.json();
  } catch (err) {
    console.error('[main] failed to load data/seoul.json', err);
    data = { hub: null, districts: [], dialogue: {}, cards: {}, vocab: [], tips: [] };
  }

  // ---- save + settings ----
  const save = createSave();
  save.load();
  const settings = { ...DEFAULT_SETTINGS, ...(save.data.settings || {}) };
  save.data.settings = settings; // future save() persists the merged settings

  // ---- quality (honour a saved tier override) ----
  const quality = createQuality(settings.qualityTier || undefined);
  // Keep the persisted tier in sync with whatever was actually chosen.
  settings.qualityTier = quality.tier;
  // Restore the Sobel flag so the composer can honour it at construction time.
  quality.sobel = !!settings.sobel;
  // Apply tier-driven render settings that the renderer/lights own.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatioCap));
  if (sun && sun.shadow && sun.shadow.mapSize) {
    sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  }

  // ---- the shared game context (filled progressively, in contract order) ----
  const clock = new THREE.Clock();
  const game = {
    scene, renderer, camera, clock,
    gradientMap,
    lights,
    uiRoot,
    data,
    settings,
    modal: false,
    quality,
    composer: null,
    time: null,
    audio: null,
    ui: null,
    save,
    passport: null,
    passportScreen: null,
    dialogue: null,
    interaction: null,
    situations: null,
    world: null,
    particles: null,
    avatar: null,
    input: null,
  };

  // Camera bob respects reduce-motion.
  setBob(settings.reduceMotion ? 0 : 1);

  // ---- ui ----
  game.ui = createUI(game);

  // ---- audio (apply persisted mute) ----
  game.audio = createAudio();
  if (settings.muted && !game.audio.muted) game.audio.toggleMute();

  // ---- time-of-day (created before composer per contract; reads composer/ui lazily) ----
  game.time = createTime(game);
  game.time.setAuto(settings.autoTime);
  if (Number.isFinite(save.data.time)) game.time.set(save.data.time);

  // ---- composer (bloom + optional sobel ink) ----
  // The composer honours quality.sobel (restored above) at construction time.
  game.composer = createComposer(game);
  // Re-apply current time now that the composer exists so bloom matches the sky.
  game.time.set(game.time.value);

  // ---- passport + its book screen (wire ui.openPassport to the screen) ----
  game.passport = createPassport(game);
  game.passportScreen = createPassportScreen(game);
  game.ui.openPassport = game.passportScreen.open;
  game.ui.closePassport = game.passportScreen.close;

  // ---- dialogue, interaction, situations ----
  game.dialogue = createDialogue(game);
  game.interaction = createInteraction(game);
  game.situations = createSituations();

  // ---- world + particles ----
  game.world = createWorld(game);
  game.particles = createParticles(game);

  // ---- avatar ----
  game.avatar = createAvatar(scene, gradientMap, { colliders: [], bounds: null });

  // ---- input: keyboard + joystick movement, edge-triggered interact ----
  game.input = createInput(game, uiRoot);

  // ---- per-spot runner used by interaction.tryInteract() (world wires onInteract -> game.runSpot) ----
  game.runSpot = (spot) => runSpot(game, spot);

  // ---- settings panel (gear button) ----
  createSettings(game);

  // ---- title screen: block until Start, then unlock audio + load the hub ----
  await showTitle(game);
  await game.audio.unlock();
  await game.world.loadDistrict(data.hub);

  // ---- resize handling ----
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, game.quality.pixelRatioCap));
    game.composer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---- main loop (single THREE.Clock, delta clamp) ----
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const el = clock.getElapsedTime();

    // Reduce-motion may have been toggled in Settings; keep the bob in sync.
    setBob(game.settings.reduceMotion ? 0 : 1);

    // Avatar + interaction are paused while a situation/menu owns input.
    const move = game.modal ? { x: 0, z: 0 } : game.input.getMove();
    if (!game.modal) {
      game.avatar.update(move, dt, el);
      game.interaction.update(game.avatar.position);
      if (game.input.interactPressed()) game.interaction.tryInteract();
    } else {
      // Drain any interact edge so it doesn't fire the instant the modal closes.
      game.input.interactPressed();
    }

    // World drives npcs + river + subway; time + particles advance every frame.
    game.world.update(dt);
    game.time.update(dt);
    game.particles.update(dt);

    // Keep the sun framed around the avatar for tight shadow coverage.
    sun.target.position.copy(game.avatar.position);
    sun.target.updateMatrixWorld();

    updateCamera(game.avatar.position, dt, el);
    game.composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Run a spot's content flow: dialogue first (if any), then situation (if any).
// A spot with only dialogue + a card awards the stamp at dialogue end.
async function runSpot(game, spot) {
  if (!spot) return;
  if (game.modal) return; // already busy

  // First-tap audio unlock safety for mobile (no-op if already unlocked).
  if (game.audio && game.audio.unlock) { try { await game.audio.unlock(); } catch (_) { /* optional */ } }

  // Teach any vocab the spot references (non-blocking pop cards).
  if (Array.isArray(spot.vocab) && game.ui && game.ui.vocabPop) {
    for (const term of spot.vocab) game.ui.vocabPop(term);
  }

  if (spot.dialogue && game.dialogue) {
    await game.dialogue.run(spot.dialogue);
  }

  if (spot.situation && game.situations) {
    // The situation awards completion via its own finish(game, spot, true).
    await game.situations.run(spot.situation, game, spot);
    return;
  }

  // Dialogue-only (or content-only) spot with a card: award here.
  if (spot.card && game.passport) {
    game.passport.complete(spot);
  }
}

// Combine keyboard + joystick into the contract's input interface:
//   getMove(): {x,z}      sum of keyboard + joystick, clamped by the avatar
//   interactPressed():    edge-trigger on E / Space, or an on-screen Interact button
function createInput(game, uiRoot) {
  const keyboard = createKeyboard();
  const joystick = createJoystick(uiRoot);

  // Edge-triggered interact: latch on key/button down, consumed by the reader.
  let interactLatched = false;
  const onKeyDown = (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Space') {
      // Don't hijack Space while typing in a field (none here, but be safe).
      if (e.code === 'Space') e.preventDefault();
      interactLatched = true;
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // On-screen Interact button (bottom-right), mirrors the E/Space key.
  const btn = document.createElement('button');
  btn.textContent = 'Interact';
  btn.setAttribute('aria-label', 'Interact');
  Object.assign(btn.style, {
    position: 'fixed', right: '24px', bottom: '32px',
    minWidth: '96px', padding: '16px 22px', borderRadius: '999px',
    appearance: 'none', cursor: 'pointer', border: '1px solid var(--border, #fff4)',
    background: 'var(--accent, #ff8fab)', color: '#1b1f44',
    font: '800 16px/1 system-ui, sans-serif',
    boxShadow: '0 8px 22px rgba(0,0,0,0.3), 0 0 18px var(--glow, transparent)',
    touchAction: 'manipulation', pointerEvents: 'auto', zIndex: '40',
  });
  btn.addEventListener('click', () => { interactLatched = true; });
  uiRoot.appendChild(btn);

  function getMove() {
    const k = keyboard.getMove();
    const j = joystick.getMove();
    return { x: k.x + j.x, z: k.z + j.z };
  }

  // Reading consumes the latch (single edge per press).
  function interactPressed() {
    if (interactLatched) { interactLatched = false; return true; }
    return false;
  }

  return { getMove, interactPressed };
}

boot();
