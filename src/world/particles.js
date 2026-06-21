import * as THREE from 'three';

// createParticles(game) -> { setSeason(name), update(dt), group, dispose }
//   GPU point systems sharing one parent group:
//     cherryBlossom  — pink petals drifting down (spring)
//     fireworks      — sparks bursting + falling (river / festival nights)
//     fountainSpray  — droplets jetting up then arcing down (Banpo fountain)
//     lanternMotes   — slow glowing motes rising (palace / night ambience)
//   Counts scale by game.quality.particles (0..1). Everything is hidden and
//   frozen when game.settings.reduceMotion is true.
//
//   setSeason(name): name may be a single system id, 'all', 'none', or a
//   space/comma separated list. Only the named systems are made visible.

const SYSTEM_IDS = ['cherryBlossom', 'fireworks', 'fountainSpray', 'lanternMotes'];

// Base counts at quality.particles === 1; scaled down for lower tiers.
const BASE_COUNT = {
  cherryBlossom: 260,
  fireworks: 200,
  fountainSpray: 220,
  lanternMotes: 120,
};

function discTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.5, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(32, 32, 32, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParticles(game) {
  const group = new THREE.Group();
  group.name = 'particles';
  if (game.scene) game.scene.add(group);

  const scale = (game.quality && typeof game.quality.particles === 'number')
    ? game.quality.particles : 1;

  const countFor = (id) => Math.max(0, Math.round(BASE_COUNT[id] * scale));

  const petalTex = discTexture('rgba(255,205,225,1)', 'rgba(255,205,225,0)');
  const sparkTex = discTexture('rgba(255,255,255,1)', 'rgba(255,180,80,0)');
  const dropTex = discTexture('rgba(220,240,255,1)', 'rgba(160,210,255,0)');
  const moteTex = discTexture('rgba(255,228,150,1)', 'rgba(255,180,90,0)');

  // --- shared builder for a Points system with per-particle CPU velocity ---
  function makeSystem(id, { texture, color, size, opacity = 1, additive = false }) {
    const n = countFor(id);
    const positions = new Float32Array(Math.max(1, n) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size,
      map: texture,
      color: new THREE.Color(color),
      transparent: true,
      opacity,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.visible = false;
    points.renderOrder = 2;
    group.add(points);
    return {
      id,
      n,
      points,
      geo,
      mat,
      positions,
      vel: new Float32Array(Math.max(1, n) * 3),
      life: new Float32Array(Math.max(1, n)),
      maxLife: new Float32Array(Math.max(1, n)),
    };
  }

  const rand = (a, b) => a + Math.random() * (b - a);

  // ---------- cherry blossom: petals drift down + sway ----------
  const blossom = makeSystem('cherryBlossom', { texture: petalTex, color: 0xffd7e6, size: 0.55, opacity: 0.95 });
  function spawnPetal(s, i, fresh) {
    const p = s.positions, v = s.vel;
    p[i * 3] = rand(-55, 55);
    p[i * 3 + 1] = fresh ? rand(2, 22) : rand(18, 24);
    p[i * 3 + 2] = rand(-30, 30);
    v[i * 3] = rand(-0.4, 0.4);
    v[i * 3 + 1] = rand(-1.1, -0.6);
    v[i * 3 + 2] = rand(-0.4, 0.4);
  }

  // ---------- lantern motes: glow rising slowly ----------
  const motes = makeSystem('lanternMotes', { texture: moteTex, color: 0xffe39a, size: 0.5, opacity: 0.9, additive: true });
  function spawnMote(s, i, fresh) {
    const p = s.positions, v = s.vel;
    p[i * 3] = rand(-45, 45);
    p[i * 3 + 1] = fresh ? rand(0.5, 14) : rand(0.2, 1.5);
    p[i * 3 + 2] = rand(-30, 30);
    v[i * 3] = rand(-0.15, 0.15);
    v[i * 3 + 1] = rand(0.4, 0.9);
    v[i * 3 + 2] = rand(-0.15, 0.15);
  }

  // ---------- fountain spray: jets up from origin then falls ----------
  const spray = makeSystem('fountainSpray', { texture: dropTex, color: 0xcfe9ff, size: 0.35, opacity: 0.9, additive: true });
  const sprayOrigin = new THREE.Vector3(0, 0.5, 0);
  function spawnSpray(s, i) {
    const p = s.positions, v = s.vel, life = s.life, maxLife = s.maxLife;
    p[i * 3] = sprayOrigin.x + rand(-0.6, 0.6);
    p[i * 3 + 1] = sprayOrigin.y;
    p[i * 3 + 2] = sprayOrigin.z + rand(-0.6, 0.6);
    const ang = rand(0, Math.PI * 2);
    const spread = rand(0.4, 1.6);
    v[i * 3] = Math.cos(ang) * spread;
    v[i * 3 + 1] = rand(5.0, 8.5);
    v[i * 3 + 2] = Math.sin(ang) * spread;
    maxLife[i] = rand(1.0, 2.0);
    life[i] = maxLife[i];
  }

  // ---------- fireworks: bursts of sparks that fall + fade ----------
  const fireworks = makeSystem('fireworks', { texture: sparkTex, color: 0xffd27a, size: 0.45, opacity: 1, additive: true });
  function igniteBurst(s) {
    if (s.n === 0) return;
    const cx = rand(-30, 30), cy = rand(14, 26), cz = rand(-25, 25);
    const burst = Math.min(s.n, 40 + Math.floor(rand(0, 30)));
    const tint = new THREE.Color().setHSL(Math.random(), 0.8, 0.6);
    s.mat.color.copy(tint);
    for (let k = 0; k < burst; k++) {
      const i = (fireworks._cursor++) % s.n;
      const p = s.positions, v = s.vel, life = s.life, maxLife = s.maxLife;
      p[i * 3] = cx; p[i * 3 + 1] = cy; p[i * 3 + 2] = cz;
      const theta = rand(0, Math.PI * 2);
      const phi = Math.acos(rand(-1, 1));
      const sp = rand(3, 7);
      v[i * 3] = Math.sin(phi) * Math.cos(theta) * sp;
      v[i * 3 + 1] = Math.cos(phi) * sp;
      v[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * sp;
      maxLife[i] = rand(0.8, 1.6);
      life[i] = maxLife[i];
    }
  }
  fireworks._cursor = 0;
  let fireTimer = 0;

  const systems = { cherryBlossom: blossom, fireworks, fountainSpray: spray, lanternMotes: motes };

  // Seed continuous systems so they look populated immediately when shown.
  function seed() {
    for (let i = 0; i < blossom.n; i++) spawnPetal(blossom, i, true);
    for (let i = 0; i < motes.n; i++) spawnMote(motes, i, true);
    blossom.geo.attributes.position.needsUpdate = true;
    motes.geo.attributes.position.needsUpdate = true;
  }
  seed();

  let active = new Set();

  function setSeason(name) {
    active = new Set();
    const raw = (name == null ? '' : String(name)).trim().toLowerCase();
    let wanted;
    if (raw === '' || raw === 'none') wanted = [];
    else if (raw === 'all') wanted = SYSTEM_IDS.slice();
    else wanted = raw.split(/[\s,]+/).filter(Boolean);

    const norm = (w) => SYSTEM_IDS.find((id) => id.toLowerCase() === w);
    for (const w of wanted) {
      const id = norm(w);
      if (id) active.add(id);
    }
    const reduce = game.settings && game.settings.reduceMotion;
    for (const id of SYSTEM_IDS) {
      systems[id].points.visible = !reduce && active.has(id);
    }
  }

  function update(dt) {
    const reduce = game.settings && game.settings.reduceMotion;
    if (reduce) {
      for (const id of SYSTEM_IDS) systems[id].points.visible = false;
      return;
    }
    if (dt > 0.1) dt = 0.1; // clamp huge frame gaps

    // cherry blossom — continuous fall + recycle
    if (blossom.points.visible && blossom.n) {
      const p = blossom.positions, v = blossom.vel;
      for (let i = 0; i < blossom.n; i++) {
        p[i * 3] += (v[i * 3] + Math.sin(p[i * 3 + 1] * 1.5 + i) * 0.3) * dt;
        p[i * 3 + 1] += v[i * 3 + 1] * dt;
        p[i * 3 + 2] += v[i * 3 + 2] * dt;
        if (p[i * 3 + 1] < 0) spawnPetal(blossom, i, false);
      }
      blossom.geo.attributes.position.needsUpdate = true;
    }

    // lantern motes — continuous rise + recycle
    if (motes.points.visible && motes.n) {
      const p = motes.positions, v = motes.vel;
      for (let i = 0; i < motes.n; i++) {
        p[i * 3] += v[i * 3] * dt;
        p[i * 3 + 1] += v[i * 3 + 1] * dt;
        p[i * 3 + 2] += v[i * 3 + 2] * dt;
        if (p[i * 3 + 1] > 16) spawnMote(motes, i, false);
      }
      motes.geo.attributes.position.needsUpdate = true;
    }

    // fountain spray — ballistic, refill expired
    if (spray.points.visible && spray.n) {
      const p = spray.positions, v = spray.vel, life = spray.life;
      for (let i = 0; i < spray.n; i++) {
        if (life[i] <= 0) { spawnSpray(spray, i); continue; }
        v[i * 3 + 1] -= 9.8 * dt;
        p[i * 3] += v[i * 3] * dt;
        p[i * 3 + 1] += v[i * 3 + 1] * dt;
        p[i * 3 + 2] += v[i * 3 + 2] * dt;
        life[i] -= dt;
        if (p[i * 3 + 1] < 0) life[i] = 0;
      }
      spray.geo.attributes.position.needsUpdate = true;
    }

    // fireworks — periodic bursts, gravity + fade
    if (fireworks.points.visible && fireworks.n) {
      fireTimer -= dt;
      if (fireTimer <= 0) { igniteBurst(fireworks); fireTimer = rand(0.9, 2.2); }
      const p = fireworks.positions, v = fireworks.vel, life = fireworks.life;
      let maxA = 0;
      for (let i = 0; i < fireworks.n; i++) {
        if (life[i] <= 0) { p[i * 3 + 1] = -1000; continue; } // park dead sparks
        v[i * 3 + 1] -= 4.5 * dt;
        p[i * 3] += v[i * 3] * dt;
        p[i * 3 + 1] += v[i * 3 + 1] * dt;
        p[i * 3 + 2] += v[i * 3 + 2] * dt;
        life[i] -= dt;
        if (life[i] > maxA) maxA = life[i];
      }
      fireworks.mat.opacity = Math.min(1, 0.4 + maxA);
      fireworks.geo.attributes.position.needsUpdate = true;
    }
  }

  function dispose() {
    for (const id of SYSTEM_IDS) {
      const s = systems[id];
      s.geo.dispose();
      s.mat.dispose();
    }
    petalTex.dispose(); sparkTex.dispose(); dropTex.dispose(); moteTex.dispose();
    if (game.scene) game.scene.remove(group);
  }

  return { setSeason, update, group, dispose, systems };
}
