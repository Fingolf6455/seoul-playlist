import { buildDistrict } from './districtBuilder.js';
import { createSubway } from './subway.js';
import { createHanRiver } from './hanRiver.js';

// World orchestrator. Owns the currently-loaded district, the subway transition
// system, and the Han River backdrop. Per the contract, particles are created
// in main.js (game.particles); world only drives their update each frame.
//
// createWorld(game) -> {
//   loadDistrict(id), travelTo(id), unlockSubway(),
//   current, update(dt),
// }
export function createWorld(game) {
  const districts = (game.data && game.data.districts) || [];
  const byId = Object.fromEntries(districts.map((d) => [d.id, d]));

  let built = null;        // result of buildDistrict for the active district
  let currentId = null;
  let subwayUnlocked = false;

  // Subway + river are persistent across districts; both expose update(dt).
  const subway = createSubway(game);
  const river = createHanRiver(game, { width: 160, depth: 48, center: [0, 70], y: 0.02 });
  river.mesh.visible = false;          // shown only in river-side districts
  if (game.scene) game.scene.add(river.mesh);

  // Which seasonal particle systems each district should run.
  function seasonFor(id) {
    switch (id) {
      case 'gwanghwamun': return 'lanternMotes';
      case 'palace': return 'lanternMotes';
      case 'citycenter': return 'cherryBlossom';
      case 'hongdae': return 'cherryBlossom lanternMotes';
      case 'itaewon': return 'lanternMotes';
      case 'dongdaemun': return 'lanternMotes';
      case 'gangnam': return 'fireworks fountainSpray';
      default: return 'lanternMotes';
    }
  }

  // The Han River backdrop is only meaningful in the riverside district.
  function riverVisibleFor(id) {
    return id === 'gangnam';
  }

  async function loadDistrict(id) {
    const district = byId[id];
    if (!district) {
      console.warn(`[world] unknown district "${id}"`);
      return;
    }

    // Tear down the previous district and its interaction anchors.
    if (built && typeof built.dispose === 'function') built.dispose();
    if (game.interaction && typeof game.interaction.clear === 'function') {
      game.interaction.clear();
    }

    // Build the new district.
    built = buildDistrict(game, district);
    currentId = id;

    // Register interaction anchors. main.js's interact handler reads
    // anchor.spot to decide dialogue / situation / card flow; we forward an
    // onInteract that delegates to game.runSpot when present (wired in main).
    if (game.interaction && typeof game.interaction.register === 'function') {
      for (const a of built.anchors) {
        game.interaction.register({
          id: a.id,
          x: a.x,
          z: a.z,
          radius: a.radius,
          prompt: a.prompt,
          onInteract: () => {
            if (typeof game.runSpot === 'function') return game.runSpot(a.spot);
            return undefined;
          },
        });
      }
    }

    // Place the avatar: feed the new colliders/bounds and drop it at spawn.
    if (game.avatar) {
      if (typeof game.avatar.setColliders === 'function') {
        game.avatar.setColliders(built.colliders, built.bounds);
      }
      const [sx, sz] = district.spawn || [0, 0];
      if (typeof game.avatar.setPosition === 'function') {
        game.avatar.setPosition(sx, sz);
      }
    }

    // River + ambience + entry banner + season particles.
    river.mesh.visible = riverVisibleFor(id);
    if (game.audio && typeof game.audio.setAmbience === 'function') {
      game.audio.setAmbience(id);
    }
    if (game.ui && typeof game.ui.banner === 'function') {
      game.ui.banner(district.name);
    }
    if (game.particles && typeof game.particles.setSeason === 'function') {
      game.particles.setSeason(seasonFor(id));
    }
  }

  // Travel between districts with the subway fade transition (which calls
  // loadDistrict in the middle of the fade). Requires the subway to be unlocked.
  async function travelTo(id) {
    if (!subwayUnlocked) {
      if (game.ui && typeof game.ui.toast === 'function') {
        game.ui.toast('Get a T-money card first.');
      }
      return;
    }
    await subway.travelTo(id);
  }

  function unlockSubway() {
    if (subwayUnlocked) return;
    subwayUnlocked = true;
    if (game.ui && typeof game.ui.toast === 'function') {
      game.ui.toast('Subway unlocked — travel the whole city.');
    }
  }

  function update(dt) {
    if (built && built.npcs) {
      for (const npc of built.npcs) npc.update(dt);
    }
    river.update(dt);
    subway.update(dt);
  }

  return {
    loadDistrict,
    travelTo,
    unlockSubway,
    update,
    subway,
    get current() { return currentId; },
    get isSubwayUnlocked() { return subwayUnlocked; },
  };
}
