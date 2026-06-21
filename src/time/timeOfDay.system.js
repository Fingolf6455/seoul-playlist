import * as THREE from 'three';
import { sunElevation, nightFactor } from './timeOfDay.js';
import { staggerOrder } from './duskNeonWave.js';

// Day/night palettes. Day = warm webtoon pastel; night = deep neon ink.
const DAY = {
  sky: new THREE.Color('#bfe6ff'),
  fog: new THREE.Color('#cfe9ff'),
  hemiSky: new THREE.Color('#bfe3ff'),
  hemiGround: new THREE.Color('#caa37a'),
  sun: new THREE.Color('#fff2cc'),
};
const NIGHT = {
  sky: new THREE.Color('#0b1026'),
  fog: new THREE.Color('#0b1026'),
  hemiSky: new THREE.Color('#1b2350'),
  hemiGround: new THREE.Color('#14102a'),
  sun: new THREE.Color('#9bb6ff'),
};

// Bloom strength ramps with night; sun/hemi intensities fade with night.
const BLOOM_DAY = 0.25;
const BLOOM_NIGHT = 1.4;
const SUN_DAY = 1.4;
const SUN_NIGHT = 0.12;
const HEMI_DAY = 0.7;
const HEMI_NIGHT = 0.22;

// Sun travels along an arc; radius keeps it well outside the play area.
const SUN_RADIUS = 60;

export function createTime(game) {
  const emissives = [];           // { material, base }
  const signs = [];               // { mesh, material, base, x, z }
  const _sky = new THREE.Color();
  const _fog = new THREE.Color();
  const _hemiSky = new THREE.Color();
  const _hemiGround = new THREE.Color();
  const _sun = new THREE.Color();

  let value = 0.5;                // start at noon
  let auto = !!(game.settings && game.settings.autoTime);
  let autoSpeed = 1 / 240;        // full day cycle in 240s when auto
  let dusk = null;                // active dusk-wave animation state, or null
  let toggleAnim = null;          // active day<->night toggle ramp, or null

  function apply(t) {
    const night = nightFactor(t);

    // Sky + fog.
    const scene = game.scene;
    if (scene) {
      if (scene.background && scene.background.isColor) {
        scene.background.copy(_sky.lerpColors(DAY.sky, NIGHT.sky, night));
      }
      if (scene.fog) {
        scene.fog.color.copy(_fog.lerpColors(DAY.fog, NIGHT.fog, night));
      }
    }

    // Sun: arc position + color + intensity by elevation/night.
    const lights = game.lights || {};
    const sun = lights.sun;
    if (sun) {
      const elev = sunElevation(t);
      const az = (t - 0.25) * Math.PI * 2;           // sweep east->west over the day
      sun.position.set(
        Math.cos(az) * SUN_RADIUS * 0.5,
        Math.max(2, elev * SUN_RADIUS),              // keep above ground for shadows
        Math.sin(az) * SUN_RADIUS * 0.5 + 10,
      );
      if (sun.target) sun.target.updateMatrixWorld?.();
      sun.color.copy(_sun.lerpColors(DAY.sun, NIGHT.sun, night));
      sun.intensity = SUN_DAY + (SUN_NIGHT - SUN_DAY) * night;
    }

    // Hemisphere ambient.
    const hemi = lights.hemi;
    if (hemi) {
      hemi.color.copy(_hemiSky.lerpColors(DAY.hemiSky, NIGHT.hemiSky, night));
      hemi.groundColor.copy(_hemiGround.lerpColors(DAY.hemiGround, NIGHT.hemiGround, night));
      hemi.intensity = HEMI_DAY + (HEMI_NIGHT - HEMI_DAY) * night;
    }

    // Day-only emissives: glow scales up with night.
    for (const e of emissives) {
      if (e.material.emissiveIntensity !== undefined) {
        e.material.emissiveIntensity = e.base * night;
      }
    }

    // Signs scale with night too, unless a dusk wave is overriding them.
    if (!dusk) {
      for (const s of signs) {
        if (s.material.emissiveIntensity !== undefined) {
          s.material.emissiveIntensity = s.base * night;
        }
      }
    }

    // Bloom + UI skin.
    if (game.composer && game.composer.setBloom) {
      game.composer.setBloom(BLOOM_DAY + (BLOOM_NIGHT - BLOOM_DAY) * night);
    }
    if (game.ui && game.ui.setSkin) {
      game.ui.setSkin(night);
    }
  }

  function set(t) {
    value = ((t % 1) + 1) % 1;     // wrap into [0,1)
    apply(value);
    return value;
  }

  function registerEmissive(material, { base = 1 } = {}) {
    emissives.push({ material, base });
    if (material.emissiveIntensity !== undefined) {
      material.emissiveIntensity = base * nightFactor(value);
    }
  }

  function registerSign(mesh, material, { base = 1 } = {}) {
    const pos = new THREE.Vector3();
    if (mesh && mesh.getWorldPosition) mesh.getWorldPosition(pos);
    else if (mesh && mesh.position) pos.copy(mesh.position);
    const entry = { mesh, material, base, x: pos.x, z: pos.z };
    signs.push(entry);
    if (material.emissiveIntensity !== undefined) {
      material.emissiveIntensity = base * nightFactor(value);
    }
    return entry;
  }

  // Light the neon up as a ripple spreading from the avatar (or origin), then
  // settle to the steady night glow level.
  function duskWave() {
    if (!signs.length) return;
    const reduce = game.settings && game.settings.reduceMotion;
    const origin = (game.avatar && game.avatar.position)
      ? { x: game.avatar.position.x, z: game.avatar.position.z }
      : { x: 0, z: 0 };
    const order = staggerOrder(signs.map((s) => ({ x: s.x, z: s.z })), origin);

    if (reduce) {
      // Snap to full night glow with no animation.
      for (const s of signs) {
        if (s.material.emissiveIntensity !== undefined) s.material.emissiveIntensity = s.base;
      }
      dusk = null;
      return;
    }

    // Each sign turns on over RISE seconds, staggered by STEP along the order.
    const STEP = 0.12;
    const RISE = 0.45;
    for (let k = 0; k < signs.length; k++) {
      if (signs[k].material.emissiveIntensity !== undefined) {
        signs[k].material.emissiveIntensity = 0;
      }
    }
    dusk = { order, STEP, RISE, t: 0, total: order.length * STEP + RISE };
  }

  function tickDusk(dt) {
    if (!dusk) return;
    dusk.t += dt;
    const night = nightFactor(value);
    for (let rank = 0; rank < dusk.order.length; rank++) {
      const idx = dusk.order[rank];
      const s = signs[idx];
      if (!s || s.material.emissiveIntensity === undefined) continue;
      const localStart = rank * dusk.STEP;
      const p = Math.max(0, Math.min(1, (dusk.t - localStart) / dusk.RISE));
      // Overshoot slightly then settle to the steady night level.
      const overshoot = Math.sin(p * Math.PI) * 0.35;
      const target = s.base * Math.max(night, p);
      s.material.emissiveIntensity = target + overshoot * s.base * (1 - night);
    }
    if (dusk.t >= dusk.total) {
      // Settle to steady night glow.
      for (const s of signs) {
        if (s.material.emissiveIntensity !== undefined) {
          s.material.emissiveIntensity = s.base * nightFactor(value);
        }
      }
      dusk = null;
    }
  }

  function setAuto(on) {
    auto = !!on;
    if (game.settings) game.settings.autoTime = auto;
  }

  // Smoothly ramp to the opposite half of the day (day<->night), triggering the
  // dusk wave when crossing into night.
  function toggle() {
    const goingNight = nightFactor(value) < 0.5;
    const target = goingNight ? 0.0 : 0.5;   // midnight or noon
    toggleAnim = { from: value, to: target, t: 0, dur: 1.5, firedWave: false };
  }

  function tickToggle(dt) {
    if (!toggleAnim) return;
    const a = toggleAnim;
    a.t += dt;
    const p = Math.min(1, a.t / a.dur);
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; // easeInOut
    set(a.from + (a.to - a.from) * eased);
    if (!a.firedWave && nightFactor(value) >= 0.5) {
      a.firedWave = true;
      duskWave();
    }
    if (p >= 1) toggleAnim = null;
  }

  function update(dt) {
    if (auto && !toggleAnim) {
      set(value + dt * autoSpeed);
    }
    tickToggle(dt);
    tickDusk(dt);
  }

  // Initial application so the scene matches `value` immediately.
  apply(value);

  return {
    get value() { return value; },
    set,
    registerEmissive,
    registerSign,
    duskWave,
    setAuto,
    toggle,
    update,
  };
}
