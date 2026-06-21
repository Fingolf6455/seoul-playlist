import * as THREE from 'three';
import { resolveLandmarkKey } from './landmarkRegistry.js';

// Stylized low-poly Seoul landmarks. Every landmark is a THREE.Group built from
// MeshToonMaterial parts sharing the game's gradientMap. Emissive / neon / sign
// parts are collected into group.userData.signs = [{mesh, material}] so the
// districtBuilder can register them with game.time (day/night + dusk wave).
//
// buildLandmark(key, gradientMap) -> THREE.Object3D
//   keys: nTower, ddp, banpoFountain, hanok, sejongStatue, yiStatue,
//         hongdaeStage, mosque, jazzClub, coexFacade, cheonggyecheon,
//         deoksugung, beautyStore, and 'kiosk' (default/fallback).

export function buildLandmark(key, gradientMap) {
  const builder = BUILDERS[resolveLandmarkKey(key)] || BUILDERS.kiosk;
  const group = builder(makeKit(gradientMap));
  group.userData.signs = group.userData.signs || [];
  return group;
}

// ---------------------------------------------------------------------------
// Toolkit shared by every builder. `kit.signs` accumulates emissive parts.
// ---------------------------------------------------------------------------
function makeKit(gradientMap) {
  const group = new THREE.Group();
  const signs = [];
  group.userData.signs = signs;

  const toon = (color, opts = {}) =>
    new THREE.MeshToonMaterial({ color, gradientMap, ...opts });

  // A solid toon mesh. Casts + receives shadow by default.
  const solid = (geo, color, opts = {}) => {
    const mat = toon(color, opts);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // A glowing / sign mesh: toon with emissive, auto-registered into signs.
  // It does not cast shadow (it is light, not mass).
  const neon = (geo, color, { emissive = color, emissiveIntensity = 1 } = {}) => {
    const mat = toon(color, { emissive: new THREE.Color(emissive), emissiveIntensity });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    signs.push({ mesh: m, material: mat });
    return m;
  };

  // Pure-glow billboard (no shading) for signs/text strips.
  const glow = (geo, color) => {
    const mat = new THREE.MeshBasicMaterial({ color });
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = false;
    signs.push({ mesh: m, material: mat });
    return m;
  };

  return { group, signs, toon, solid, neon, glow };
}

// ---------------------------------------------------------------------------
// Builders. Each takes the kit and returns the kit.group.
// ---------------------------------------------------------------------------

// N Seoul Tower — tapered shaft on Namsan plinth, lattice deck, glowing spire.
function nTower(kit) {
  const { group, solid, neon } = kit;

  const hill = solid(new THREE.ConeGeometry(4.5, 2.2, 6), 0x6f8f5a);
  hill.position.y = 1.1;
  group.add(hill);

  const base = solid(new THREE.CylinderGeometry(1.1, 1.6, 3, 8), 0xcdd3da);
  base.position.y = 3.7;
  group.add(base);

  const shaft = solid(new THREE.CylinderGeometry(0.45, 0.9, 7, 8), 0xe6eaef);
  shaft.position.y = 8.7;
  group.add(shaft);

  // Observation deck — a flat disc collar.
  const deck = solid(new THREE.CylinderGeometry(1.5, 1.5, 0.7, 8), 0xb8c0cc);
  deck.position.y = 10.6;
  group.add(deck);

  // Glowing deck ring (neon at night, registered as a sign).
  const ring = kit.neon(new THREE.TorusGeometry(1.55, 0.12, 6, 16), 0x6fe7ff, {
    emissive: 0x39d6ff,
  });
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 10.95;
  group.add(ring);

  const antenna = solid(new THREE.CylinderGeometry(0.06, 0.18, 4.5, 6), 0xd0d6dd);
  antenna.position.y = 13.5;
  group.add(antenna);

  const beacon = neon(new THREE.SphereGeometry(0.28, 10, 8), 0xff5d8f, {
    emissive: 0xff2e6e,
  });
  beacon.position.y = 16;
  group.add(beacon);

  return group;
}

// DDP — Zaha Hadid swooping silver shell: stacked flattened ellipsoids + a seam.
function ddp(kit) {
  const { group, solid, neon } = kit;

  for (let i = 0; i < 3; i++) {
    const blob = solid(new THREE.SphereGeometry(3.2 - i * 0.5, 12, 8), 0xc6ccd4);
    blob.scale.set(1.6, 0.42 + i * 0.05, 1.0);
    blob.position.set(i * 1.4 - 1.2, 1.3 + i * 0.9, i * 0.4);
    blob.rotation.y = i * 0.25;
    group.add(blob);
  }

  // Long horizontal LED seam line that wraps the shell at night.
  const seam = neon(new THREE.BoxGeometry(9, 0.12, 0.12), 0x9bd1ff, {
    emissive: 0x4ab0ff,
  });
  seam.position.set(0, 2.1, 1.9);
  seam.rotation.z = 0.06;
  group.add(seam);

  // Ground LED rose (the famous LED garden) as a glowing strip.
  const led = kit.glow(new THREE.PlaneGeometry(7, 2.4), 0xb46bff);
  led.rotation.x = -Math.PI / 2;
  led.position.set(0, 0.02, -3.6);
  group.add(led);

  return group;
}

// Banpo Bridge Rainbow Fountain — bridge deck + arcing neon water jets.
function banpoFountain(kit) {
  const { group, solid, neon } = kit;

  const deck = solid(new THREE.BoxGeometry(12, 0.6, 2.2), 0x9aa3ad);
  deck.position.y = 3;
  group.add(deck);

  const railL = solid(new THREE.BoxGeometry(12, 0.5, 0.18), 0x7c858f);
  railL.position.set(0, 3.55, 0.9);
  group.add(railL);
  const railR = solid(new THREE.BoxGeometry(12, 0.5, 0.18), 0x7c858f);
  railR.position.set(0, 3.55, -0.9);
  group.add(railR);

  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    const pier = solid(new THREE.CylinderGeometry(0.45, 0.6, 3, 6), 0x8a929c);
    pier.position.set(x, 1.5, 0);
    group.add(pier);
  }

  // Rainbow arcs of falling water — thin glowing torus slices in band colors.
  const colors = [0xff5d6c, 0xffb24d, 0xffe14d, 0x5de08a, 0x4ab0ff, 0xb46bff];
  colors.forEach((c, i) => {
    const arc = neon(
      new THREE.TorusGeometry(2.2 + i * 0.18, 0.05, 6, 18, Math.PI),
      c,
      { emissive: c },
    );
    arc.position.set(-5 + i * 0.4, 2.6, 0);
    arc.rotation.z = Math.PI; // open side downward, water spilling out
    group.add(arc);
  });

  return group;
}

// Hanok — traditional tiled roof house: low body, big curved-eave roof, posts.
function hanok(kit) {
  const { group, solid, neon } = kit;

  const platform = solid(new THREE.BoxGeometry(8, 0.5, 5), 0x9b8466);
  platform.position.y = 0.25;
  group.add(platform);

  const body = solid(new THREE.BoxGeometry(6.4, 2.2, 3.6), 0xf2e6cf);
  body.position.y = 1.6;
  group.add(body);

  for (const x of [-3, -1, 1, 3]) {
    const post = solid(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 6), 0x8c3b2a);
    post.position.set(x, 1.6, 1.85);
    group.add(post);
  }

  // Hip-and-gable tiled roof — a wide flattened pyramid, slate-blue.
  const roof = solid(new THREE.ConeGeometry(5.6, 2, 4), 0x3b4a63);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.0, 1.0, 0.66);
  roof.position.y = 3.9;
  group.add(roof);

  // Painted ridge beam (dancheong) — a colorful glowing strip under the eave.
  const ridge = neon(new THREE.BoxGeometry(6.6, 0.22, 0.22), 0x4ab0ff, {
    emissive: 0x2f7bd6,
    emissiveIntensity: 0.6,
  });
  ridge.position.set(0, 2.85, 1.95);
  group.add(ridge);

  // Hanging gate lantern.
  const lantern = neon(new THREE.SphereGeometry(0.28, 8, 6), 0xff6b4d, {
    emissive: 0xff5a3c,
  });
  lantern.scale.y = 1.3;
  lantern.position.set(0, 2.6, 2.4);
  group.add(lantern);

  return group;
}

// King Sejong statue — seated bronze figure on a stone pedestal.
function sejongStatue(kit) {
  const { group, solid, neon } = kit;

  const pedestal = solid(new THREE.BoxGeometry(3, 1.6, 2.4), 0xbfae8e);
  pedestal.position.y = 0.8;
  group.add(pedestal);

  const seat = solid(new THREE.BoxGeometry(2, 0.7, 1.6), 0xb89968);
  seat.position.y = 1.95;
  group.add(seat);

  const bronze = 0x8a6f3c;
  const robe = solid(new THREE.CylinderGeometry(1.0, 1.4, 1.8, 8), bronze);
  robe.position.y = 3.0;
  group.add(robe);

  const head = solid(new THREE.SphereGeometry(0.5, 12, 10), bronze);
  head.position.y = 4.2;
  group.add(head);

  // Crown / gwanmo cap.
  const crown = solid(new THREE.CylinderGeometry(0.35, 0.5, 0.4, 8), bronze);
  crown.position.y = 4.7;
  group.add(crown);

  // Open book / Hangul plaque held forward — glows faintly.
  const book = neon(new THREE.BoxGeometry(1.4, 0.1, 0.9), 0xffe9b0, {
    emissive: 0xffcf66,
    emissiveIntensity: 0.5,
  });
  book.position.set(0, 2.7, 1.1);
  book.rotation.x = -0.5;
  group.add(book);

  return group;
}

// Admiral Yi Sun-sin statue — standing armored figure with sword on pedestal.
function yiStatue(kit) {
  const { group, solid, neon } = kit;

  const pedestal = solid(new THREE.CylinderGeometry(1.6, 2.0, 2.4, 8), 0x9c9488);
  pedestal.position.y = 1.2;
  group.add(pedestal);

  const bronze = 0x7d6b48;
  const body = solid(new THREE.CylinderGeometry(0.7, 0.95, 2.6, 8), bronze);
  body.position.y = 3.7;
  group.add(body);

  const head = solid(new THREE.SphereGeometry(0.42, 12, 10), bronze);
  head.position.y = 5.2;
  group.add(head);

  const helm = solid(new THREE.ConeGeometry(0.46, 0.55, 8), bronze);
  helm.position.y = 5.6;
  group.add(helm);

  // Sword held vertically.
  const sword = solid(new THREE.BoxGeometry(0.1, 2.4, 0.1), 0xb9bcc2);
  sword.position.set(0.8, 4.0, 0.2);
  group.add(sword);
  const guard = solid(new THREE.BoxGeometry(0.5, 0.12, 0.12), bronze);
  guard.position.set(0.8, 3.0, 0.2);
  group.add(guard);

  // Bronze plaque on the pedestal, lit at night.
  const plaque = neon(new THREE.PlaneGeometry(1.6, 0.7), 0xffcf66, {
    emissive: 0xd99a2b,
    emissiveIntensity: 0.5,
  });
  plaque.position.set(0, 1.4, 2.01);
  group.add(plaque);

  return group;
}

// Hongdae busking stage — small platform, amp stacks, neon backdrop arch.
function hongdaeStage(kit) {
  const { group, solid, neon, glow } = kit;

  const stage = solid(new THREE.BoxGeometry(6, 0.5, 4), 0x2b2b3a);
  stage.position.y = 0.25;
  group.add(stage);

  // Amp stacks.
  for (const x of [-2.2, 2.2]) {
    const amp = solid(new THREE.BoxGeometry(1, 1.6, 0.9), 0x1c1c26);
    amp.position.set(x, 1.3, -1.2);
    group.add(amp);
    const cone = neon(new THREE.CircleGeometry(0.32, 12), 0x6fe7ff, {
      emissive: 0x39d6ff,
    });
    cone.position.set(x, 1.5, -0.75);
    group.add(cone);
  }

  // Neon backdrop arch (two posts + a beam).
  const postL = neon(new THREE.BoxGeometry(0.18, 3.2, 0.18), 0xff5d8f, {
    emissive: 0xff2e6e,
  });
  postL.position.set(-2.6, 1.85, -1.9);
  group.add(postL);
  const postR = neon(new THREE.BoxGeometry(0.18, 3.2, 0.18), 0xb46bff, {
    emissive: 0x8a3bff,
  });
  postR.position.set(2.6, 1.85, -1.9);
  group.add(postR);
  const beam = neon(new THREE.BoxGeometry(5.4, 0.18, 0.18), 0x6fe7ff, {
    emissive: 0x39d6ff,
  });
  beam.position.set(0, 3.4, -1.9);
  group.add(beam);

  // Glowing marquee strip.
  const marquee = glow(new THREE.PlaneGeometry(4.6, 0.6), 0xffe14d);
  marquee.position.set(0, 3.0, -1.78);
  group.add(marquee);

  return group;
}

// Seoul Central Mosque — domed prayer hall with twin minarets.
function mosque(kit) {
  const { group, solid, neon } = kit;

  const hall = solid(new THREE.BoxGeometry(6, 3, 5), 0xf1ece0);
  hall.position.y = 1.5;
  group.add(hall);

  // Central dome.
  const dome = solid(new THREE.SphereGeometry(2.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x3f6f5e);
  dome.position.y = 3;
  group.add(dome);
  const finial = solid(new THREE.ConeGeometry(0.2, 0.7, 6), 0xd4b24a);
  finial.position.y = 5.3;
  group.add(finial);

  // Twin minarets.
  for (const x of [-3.4, 3.4]) {
    const tower = solid(new THREE.CylinderGeometry(0.4, 0.5, 5.5, 8), 0xf1ece0);
    tower.position.set(x, 2.75, 1.6);
    group.add(tower);
    const cap = solid(new THREE.ConeGeometry(0.5, 0.9, 8), 0x3f6f5e);
    cap.position.set(x, 6.0, 1.6);
    group.add(cap);
    // Lit balcony band.
    const band = neon(new THREE.TorusGeometry(0.45, 0.07, 6, 12), 0x9be0c4, {
      emissive: 0x5fc8a3,
      emissiveIntensity: 0.5,
    });
    band.rotation.x = Math.PI / 2;
    band.position.set(x, 4.6, 1.6);
    group.add(band);
  }

  // Crescent over the entrance.
  const crescent = neon(new THREE.TorusGeometry(0.5, 0.08, 6, 14, Math.PI * 1.35), 0xffe9b0, {
    emissive: 0xffcf66,
    emissiveIntensity: 0.5,
  });
  crescent.position.set(0, 4.4, 2.55);
  group.add(crescent);

  return group;
}

// All That Jazz club — dim brick storefront with a warm neon saxophone sign.
function jazzClub(kit) {
  const { group, solid, neon, glow } = kit;

  const front = solid(new THREE.BoxGeometry(5, 3.4, 3), 0x4a3326);
  front.position.y = 1.7;
  group.add(front);

  const awning = solid(new THREE.BoxGeometry(4.4, 0.3, 1.2), 0x2c1d15);
  awning.position.set(0, 2.4, 1.5);
  awning.rotation.x = -0.2;
  group.add(awning);

  // Warm window glow.
  const window = glow(new THREE.PlaneGeometry(3.2, 1.4), 0xffb24d);
  window.position.set(0, 1.5, 1.52);
  group.add(window);

  // Neon "sax" sign — an L of glowing tubes standing in for a saxophone.
  const tubeA = neon(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), 0xffd24d, {
    emissive: 0xffb000,
  });
  tubeA.position.set(0, 3.6, 1.55);
  group.add(tubeA);
  const tubeB = neon(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 6), 0xffd24d, {
    emissive: 0xffb000,
  });
  tubeB.rotation.z = Math.PI / 2;
  tubeB.position.set(0.4, 2.85, 1.55);
  group.add(tubeB);
  const bell = neon(new THREE.ConeGeometry(0.3, 0.5, 8, 1, true), 0xff8c42, {
    emissive: 0xff6a1a,
  });
  bell.rotation.z = -Math.PI / 2;
  bell.position.set(1.0, 2.85, 1.55);
  group.add(bell);

  return group;
}

// COEX facade — glassy mall block with a huge media wall + library archway.
function coexFacade(kit) {
  const { group, solid, neon, glow } = kit;

  const block = solid(new THREE.BoxGeometry(10, 7, 4), 0xb9c4d0);
  block.position.y = 3.5;
  group.add(block);

  // Curved-screen media wall (the wave billboard) — a big glowing panel.
  const media = glow(new THREE.PlaneGeometry(8.4, 4.2), 0x4ab0ff);
  media.position.set(0, 4.3, 2.02);
  group.add(media);

  // Scrolling neon accent bars across the screen.
  for (let i = 0; i < 3; i++) {
    const bar = neon(new THREE.BoxGeometry(8.0, 0.18, 0.06), 0xffffff, {
      emissive: 0x9be0ff,
    });
    bar.position.set(0, 5.6 - i * 1.2, 2.05);
    group.add(bar);
  }

  // Starfield library entry arch glow at the base.
  const arch = neon(new THREE.TorusGeometry(1.4, 0.16, 6, 16, Math.PI), 0xffe14d, {
    emissive: 0xffc400,
  });
  arch.position.set(0, 0.2, 2.05);
  group.add(arch);

  return group;
}

// Cheonggyecheon stream — sunken stone channel with glowing water + stepstones.
function cheonggyecheon(kit) {
  const { group, solid, neon, glow } = kit;

  // Sunken stone banks.
  const bankL = solid(new THREE.BoxGeometry(12, 0.8, 1.4), 0x9aa0a6);
  bankL.position.set(0, 0.4, 2);
  group.add(bankL);
  const bankR = solid(new THREE.BoxGeometry(12, 0.8, 1.4), 0x9aa0a6);
  bankR.position.set(0, 0.4, -2);
  group.add(bankR);

  // Water ribbon — glows neon at night.
  const water = glow(new THREE.PlaneGeometry(12, 2.6), 0x4ab0ff);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.06, 0);
  group.add(water);

  // Stepping stones.
  for (const x of [-3, 0, 3]) {
    const stone = solid(new THREE.CylinderGeometry(0.45, 0.5, 0.3, 6), 0x7d8389);
    stone.position.set(x, 0.18, 0);
    group.add(stone);
  }

  // The Spring sculpture (Oldenburg cone) — glowing red/blue spiral marker.
  const spring = neon(new THREE.ConeGeometry(0.9, 3.2, 10), 0xff5d6c, {
    emissive: 0xff2e44,
  });
  spring.position.set(-5.5, 1.6, 0);
  group.add(spring);

  // Light ribbon along the bank.
  const ribbon = neon(new THREE.BoxGeometry(12, 0.08, 0.08), 0x9be0ff, {
    emissive: 0x5fc8ff,
  });
  ribbon.position.set(0, 0.85, 1.3);
  group.add(ribbon);

  return group;
}

// Deoksugung gate — Daehanmun: stone base, painted wooden gate, tiered roof.
function deoksugung(kit) {
  const { group, solid, neon } = kit;

  const base = solid(new THREE.BoxGeometry(8, 1.4, 3), 0x9c9488);
  base.position.y = 0.7;
  group.add(base);

  // Three arched doorways implied by red gate pillars.
  for (const x of [-2.6, 0, 2.6]) {
    const post = solid(new THREE.BoxGeometry(0.6, 2.6, 0.6), 0xb23a2e);
    post.position.set(x, 2.4, 0);
    group.add(post);
  }

  const lintel = solid(new THREE.BoxGeometry(7.4, 0.6, 1.4), 0xb23a2e);
  lintel.position.set(0, 3.9, 0);
  group.add(lintel);

  // Lower tiered roof.
  const roof1 = solid(new THREE.ConeGeometry(5.4, 1.4, 4), 0x3b4a63);
  roof1.rotation.y = Math.PI / 4;
  roof1.scale.set(1.0, 1.0, 0.45);
  roof1.position.y = 4.9;
  group.add(roof1);

  const roof2 = solid(new THREE.ConeGeometry(4.4, 1.3, 4), 0x33425a);
  roof2.rotation.y = Math.PI / 4;
  roof2.scale.set(1.0, 1.0, 0.45);
  roof2.position.y = 5.9;
  group.add(roof2);

  // Dancheong painted band under the eave — colorful glow.
  const dancheong = neon(new THREE.BoxGeometry(7.4, 0.3, 0.3), 0x2f7bd6, {
    emissive: 0x2f7bd6,
    emissiveIntensity: 0.6,
  });
  dancheong.position.set(0, 4.35, 0.75);
  group.add(dancheong);

  return group;
}

// K-beauty store — bright glass shopfront with stacked pastel neon signage.
function beautyStore(kit) {
  const { group, solid, neon, glow } = kit;

  const shop = solid(new THREE.BoxGeometry(5, 4, 3), 0xfff4f7);
  shop.position.y = 2;
  group.add(shop);

  // Bright window display.
  const display = glow(new THREE.PlaneGeometry(4, 2.4), 0xffe6f0);
  display.position.set(0, 1.6, 1.52);
  group.add(display);

  // Stacked pastel neon sign panels up the side.
  const panelColors = [0xff8fc6, 0x9be0ff, 0xffe14d];
  panelColors.forEach((c, i) => {
    const panel = neon(new THREE.BoxGeometry(1.6, 0.7, 0.18), c, { emissive: c });
    panel.position.set(2.9, 1.2 + i * 1.0, 0.4);
    group.add(panel);
  });

  // Top marquee.
  const marquee = neon(new THREE.BoxGeometry(4.6, 0.7, 0.2), 0xff5d8f, {
    emissive: 0xff2e6e,
  });
  marquee.position.set(0, 4.3, 1.4);
  group.add(marquee);

  return group;
}

// Convenience-store kiosk — DEFAULT fallback. Bright box with a lit sign + canopy.
function kiosk(kit) {
  const { group, solid, neon, glow } = kit;

  const box = solid(new THREE.BoxGeometry(4, 2.8, 3), 0xf3f6f8);
  box.position.y = 1.4;
  group.add(box);

  // Canopy.
  const canopy = solid(new THREE.BoxGeometry(4.6, 0.3, 1.4), 0x2e7d5b);
  canopy.position.set(0, 2.5, 1.4);
  group.add(canopy);

  // Glowing storefront window.
  const window = glow(new THREE.PlaneGeometry(3.2, 1.5), 0xeafff4);
  window.position.set(0, 1.3, 1.52);
  group.add(window);

  // Lit sign band over the door.
  const sign = neon(new THREE.BoxGeometry(3.6, 0.6, 0.2), 0x39d98a, {
    emissive: 0x18c270,
  });
  sign.position.set(0, 2.85, 1.45);
  group.add(sign);

  // Small vertical accent sign.
  const accent = neon(new THREE.BoxGeometry(0.5, 1.6, 0.18), 0xff5d6c, {
    emissive: 0xff2e44,
  });
  accent.position.set(2.2, 2.2, 1.2);
  group.add(accent);

  return group;
}

const BUILDERS = {
  nTower,
  ddp,
  banpoFountain,
  hanok,
  sejongStatue,
  yiStatue,
  hongdaeStage,
  mosque,
  jazzClub,
  coexFacade,
  cheonggyecheon,
  deoksugung,
  beautyStore,
  kiosk,
};
