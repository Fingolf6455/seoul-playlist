# SEOUL PLAYLIST — Design Spec

**Date:** 2026-06-21
**Status:** Approved (brainstorming) — ready for implementation planning
**Working title:** Seoul Playlist

A cozy, anime-3D open world of Seoul explored on foot (Animal Crossing meets a chill webtoon). The player wanders, bumps into short authored "situations" that teach Seoul's nightlife, food, culture, and daily life. It must feel like a relaxing mini-game first, gently educational second — you learn by wandering, not by reading.

---

## 1. Locked decisions (from brainstorming)

| Decision | Choice | Why |
|---|---|---|
| Delivery | Plan first, then build in phases; ship a runnable static app each phase; check in at phase boundaries | Catch drift early; user reviews architecture before code grows |
| Location | `~/seoul-playlist` (new standalone folder + git repo) | Unrelated to Hivemind repos |
| Build tooling | **Plain static, no build step.** Three.js + addons **vendored locally** in `/vendor`, loaded via `<script type="importmap">` | Honors "no build step / drag-to-deploy / non-coder-editable"; works offline; can't break static hosting |
| 3D assets | **Fully procedural** — every building, prop, landmark, and character built from Three.js geometry in code. Zero downloaded models, zero 3D toolchain | Most faithful to the strongest hard constraints; truly self-contained |
| Characters | Procedural primitive bodies + **canvas-drawn big-eyed faces**; **code-driven animation, no skeleton** | No rigging/GLTF toolchain; diverse cast via data-driven palettes |
| Audio | **Bundled CC0 audio files** (lo-fi loop, per-district ambience, SFX), provenance listed in README | Warmer than synthesis; still static |
| Outline | **B1 inverted-hull on hero meshes (characters + chosen props) + desktop-only Sobel city-ink toggle in Settings** | Matches the Animal-Crossing reference (clean world, characters pop); identical on mobile/desktop by default; preserves mobile GPU budget for neon bloom; Sobel toggle lets the inked-city look be decided on real geometry, upgradeable later |

### Hard constraints (non-negotiable, from brief)
- 100% client-side. Deployable as static files (Vercel / Netlify / GitHub Pages). NO backend, DB, server, API keys, login. Save via `localStorage`.
- All content lives in editable local data (`/data/seoul.json`) so a non-coder can add a spot.
- Runs in normal browsers, desktop AND mobile (on-screen joystick + tap to interact). ~60fps on a laptop; degrade gracefully on phones (cap pixelRatio, drop bloom).
- Three.js (latest r16x). No heavy game engine. Simple asset pipeline.
- One clean codebase; runnable after every step.

---

## 2. Architecture

### File structure
```
seoul-playlist/
  index.html              # importmap → /vendor; mounts <canvas> + UI overlay roots
  /vendor/                # three.module.js + addons (EffectComposer, RenderPass,
                          #   UnrealBloomPass, ShaderPass) — vendored, no CDN, offline-safe
  /src/
    main.js               # boot: build engine + systems, wire game loop
    engine/
      renderer.js         # WebGLRenderer, tone mapping, color space, shadow config
      scene.js            # scene, fog, sky dome
      followCamera.js     # third-person AC-height follow rig (smooth-damp, gentle bob)
      loop.js             # requestAnimationFrame loop, Clock delta, system tick order
      quality.js          # device detect + auto/manual quality tiers
    world/
      districtBuilder.js  # build a zone from seoul.json (bounds, ground, colliders)
      buildings.js        # instanced generic buildings; merged static geometry
      props.js            # lanterns, food carts, signage, benches (instanced)
      landmarks.js        # procedural N Tower, DDP, Banpo fountain, hanok, statues
      hanRiver.js         # water plane + day/night shader (planar reflection on desktop)
      subway.js           # station anchors + fast-travel transition
    time/
      timeOfDay.js        # single timeOfDay (0..1); setTimeOfDay() ramps sky/sun/fog/
                          #   emissive/bloom; emissive-material registry; duskNeonWave()
    postfx/
      composer.js         # EffectComposer: render -> bloom -> (Sobel desktop toggle)
      outline.js          # inverted-hull addOutline(mesh); Sobel pass module
    characters/
      makeCharacter.js    # factory: body primitives + canvas face; palette from data
      avatar.js           # player controller (velocity, state machine, anim)
      npc.js              # ambient NPC wander + idle; dialogue anchor
      anim.js             # code-driven walk/idle (limb swing + body bob)
    controls/
      keyboard.js         # WASD / arrows
      joystick.js         # on-screen touch joystick
      interactInput.js    # tap-to-interact / interact-nearest button
    interaction/
      proximity.js        # avatar -> spot-anchor distance test, highlight + prompt
      raycast.js          # tap selection of in-range spots
    dialogue/
      runner.js           # data-driven dialogue-tree runner (branching choices)
      subtitles.js        # subtitle UI (a11y)
    situations/
      index.js            # registry: id -> situation module
      tmoney.js noraebang.js pojangmacha.js hanbok.js
      banphoto.js riverbike.js jjimjilbang.js busking.js
      _shared.js          # start(ctx) -> completion -> reward(stamp, card) interface
    passport/
      state.js            # stamps, cards, unlocks, cosmetics, photos
      screen.js           # passport book UI (webtoon by day / neon by night)
      cards.js            # culture-card rendering
      gallery.js          # photo gallery (in-game snaps)
    ui/
      hud.js              # prompts, district name, vocab pop-cards
      title.js            # title screen + onboarding
      settings.js         # audio, reduce-motion, quality, Sobel toggle, day/night toggle
      skin.js             # webtoon<->neon UI theme driven by timeOfDay
    audio/
      manager.js          # WebAudio: load, district ambience crossfade, SFX, mute
    save/
      store.js            # localStorage load/save (versioned schema)
  /data/seoul.json        # ALL content (districts/spots/npcs/dialogue/situations/cards/vocab)
  /audio/                 # bundled CC0 clips
  README.md               # run locally, deploy, "add a spot/situation by editing JSON"
```

### Principles
- Pure ES modules. Each system is a small module with a clear interface and one purpose.
- `seoul.json` is the **single content source** — content is edited as data, never code.
- No bundler. A static server (`npx serve`, Python http, or Netlify/Pages) serves it as-is.

---

## 3. Rendering & art direction

### Toon look
- `MeshToonMaterial` + a custom 2–3 step `gradientMap` (NearestFilter `DataTexture`) for hard cel banding.
- Rounded low-poly geometry (Animal-Crossing proportions). Flat pastel day palette; neon CMYK night palette.

### Outlines (B1 + desktop Sobel toggle)
- **Inverted-hull** on characters + chosen hero props: back-face, normal-extruded dark shell behind the mesh. `addOutline(mesh, {thickness, color})`. Constant screen-ish thickness via normal extrusion in a tiny vertex shader so differently-sized meshes match.
- **Sobel city-ink:** a desktop-only post pass (depth+normal edge detection) toggled in Settings. Default off on mobile, available on desktop. The city has no ink unless this is on.

### Day↔night system (single uniform)
- One `timeOfDay` value in `[0,1)`. `setTimeOfDay(t)` ramps, in one place:
  - sky dome color gradient + `scene.background`
  - sun `DirectionalLight` direction, color, intensity (+ hemisphere fill)
  - fog color + density
  - **emissive strength** on all registered sign/lantern/fountain materials (an **emissive-material registry** collects them at build time)
  - bloom strength (low by day, high at night)
  - UI skin crossfade (webtoon ↔ neon)
- Manual day/night toggle in Settings drives the same `setTimeOfDay`.

### Signature dusk moment
- At the dusk threshold, `duskNeonWave()` walks the sign registry in a **staggered spatial order**, ramping each sign's emissive 0→full (the flicker wave), while the Han River shader crossfades to **liquid neon**. This is the memorable beat — built and verified in Phase 2.

### Han River
- A plane with a scrolling-noise ShaderMaterial. Day = soft blue with gentle ripple; night = emissive neon ripple reflecting the CMYK palette. **Planar reflection** (second render target) on desktop; **flat emissive ripple** on mobile.

### Bloom & post
- `UnrealBloomPass` for night neon. Composer order: RenderPass → UnrealBloom → (Sobel, desktop+toggle) → output. FXAA/gamma as needed.

### Particles
- Cherry blossoms (spring), fireworks (autumn), fountain spray, lantern glow motes — instanced points/sprites, count scaled by quality tier, disabled under reduce-motion.

---

## 4. Mobile, performance, accessibility

### Quality scaling (`engine/quality.js`)
- Detect mobile/low-end. Tiers adjust: pixelRatio cap (≤2 desktop, ≤1.5 mobile), bloom on/off, Han River reflection on/off, Sobel on/off, shadow map size or shadows off, particle counts.
- Auto on first load + manual override in Settings.

### Targets
- ~60fps laptop; graceful phone degradation. Budget protected for night neon bloom (the signature).

### Accessibility
- Keyboard + touch fully playable.
- **Subtitles for all dialogue.**
- Color-safe palettes (don't rely on hue alone for prompts/highlights — also use motion/shape/label).
- **Reduce-motion** toggle: damps camera bob, particles, neon flicker, transitions.

---

## 5. World, characters, camera, controls

### World
- Districts are `seoul.json` zones: instanced generic buildings + procedurally-built named landmarks; static geometry merged per district to keep draw calls low. Hub = Gwanghwamun Square (King Sejong & Admiral Yi Sun-sin statues).
- Connected by (a) tap-to-travel **subway** (colored Seoul lines) and (b) the **Han River** with bridges.

### Characters (fully procedural)
- `makeCharacter(palette)`: primitive body groups (torso, head sphere, limbs) + a **canvas-drawn big-eyed face** texture on the head. Diverse cast via randomized palettes / hair / outfits from data.
- Animation is **code-driven, no skeleton**: walk = limb-group swing + body bob; idle = breathing bob. Small state machine (idle / walk / talk).
- Avatar and NPCs share the factory.

### Camera
- Custom third-person follow rig at Animal-Crossing height/angle, smooth-damped, gentle bob, `lookAt` avatar. Not OrbitControls.

### Controls & collision
- WASD / arrows + on-screen joystick (touch). Avatar velocity → flat **XZ AABB** collision vs building/zone bounds. No physics engine; ground is flat per district.

---

## 6. Gameplay systems

### Interaction loop
- Proximity test avatar → spot anchors → glow highlight + floating prompt; key/tap triggers dialogue or a situation. Mobile = "interact with nearest in range" button + raycast tap.

### Dialogue
- Data-driven trees in `seoul.json`; branching choices; subtitle UI; NPC "talk" anim.

### Situations (mini-games)
- One module per situation, all sharing `start(ctx) → completion → reward(stamp, card)`.
- Built: **T-money** (buy card at convenience store = movement tutorial, then tap subway), **noraebang** (rhythm/timing mini-game → "Daebak!"), **pojangmacha** (pick tteokbokki/eomuk/sundae, learn words, ajumma banter), **hanbok at the palace** (dress up → free gate → yangban "Come and serve!" gag → learn dancheong), **Banpo fountain** (timed rainbow show → snap an in-game photo), **Han River bike** (relaxed Ttareungi sunset ride, lo-fi), **jjimjilbang** (relax, towel-sheep-hat, sikhye, spa etiquette), **Hongdae busking** (clap-along / B-boy beat).
- No-fail, cozy. No combat, no death.

### Passport spine (collectible)
- Each completion = **stamp + culture card**. Card = spot · one line "why it matters" · Korean term + romanization · one real-world tip.
- Filling the passport unlocks cosmetics, new districts, and night mode.

### Save (`save/store.js`, localStorage, versioned)
- Passport (stamps, cards), unlocked districts, cosmetics, **photo gallery** (in-game snap = grab canvas → dataURL), settings (audio, reduce-motion, quality, day/night, Sobel).

### Photo gallery
- In-game "snap" at photo moments (e.g. Banpo fountain) captures the canvas to a stored dataURL; viewable in the passport gallery.

---

## 7. Content (pre-filled in `/data/seoul.json`, grounded in the Seoul guides)

Hub: **Gwanghwamun Square** (King Sejong, Admiral Yi Sun-sin).

1. **City Center (Myeongdong / Euljiro / Namdaemun):** K-beauty street (skincare haul); Myeongdong Gyoja (kalguksu + dumplings, since 1966); Nanta (non-verbal samulnori cooking-drum show); Deoksugung evening stroll; N Seoul Tower at night (panorama + love-lock fence); Euljiro "Hipjiro" / Nogari Alley (retro outdoor beer + dried pollack, 70s vibe).
2. **Palace Quarter (Gwanghwamun / Insadong / Bukchon):** Gyeongbokgung (rent hanbok → free entry; learn dancheong; "Come and serve!" yangban gag; night palace opening); Cheonggyecheon Stream (lantern-festival stroll, Proposal Wall); Bukchon hanok village; Insadong makgeolli pub with gayageum; King Sejong / hangeul exhibition.
3. **Hongdae / University (Hongik / Sinchon):** busking street (B-boys, indie singers; BTS/Blackpink nods), live-music clubs; dance clubs (bulgeum = fiery Friday, peak 2–5am), noraebang; Seonyudo eco-park; café street.
4. **Itaewon / Yongsan:** multicultural food street (Thai / Spanish / Vietnamese / halal; Seoul Central Mosque); All That Jazz (jazz club since 1976); Dragon Hill jjimjilbang ("Running Man"); Halloween costume-night flavor.
5. **Dongdaemun:** DDP (spaceship-like Design Plaza) glowing at night; all-night fashion malls; pojangmacha street food (tteokbokki / eomuk / gimbap), dakhanmari; "city that never sleeps" 24h energy.
6. **Gangnam + Han River:** Garosu-gil tree-lined street, upscale clubs, makgeolli/wine bars, COEX 3D media facade; Han River parks (Ttareungi bike ride, convenience-store ramyeon by the water, Banpo Moonlight Rainbow Fountain, fireworks festival, night cruise).

**Seasonal/temporal events (togglable):** cherry blossoms (spring), Seoul International Fireworks (autumn), Seoul Lantern Festival (winter).

### Vocabulary (in-context via NPC lines + cards)
daebak, makgeolli, soju, chimaek, hanok, hanbok, dancheong, jjimjilbang, noraebang, pojangmacha, bulgeum, mukbang, samgyeopsal, gim-tteok-sun (gimbap+tteokbokki+sundae), T-money, Ttareungi, ondol.

### "Living like a local" tips (gentle pop-cards)
free public WiFi, Oasis tumbler refill, Ansimi safe-return, transit transfer discounts, Culture Day = free palace entry, last-train times.

### `seoul.json` schema (shape; documented in README)
```jsonc
{
  "districts": [{
    "id": "hongdae",
    "name": "Hongdae",
    "subwayLine": "#...",          // colored line
    "bounds": { "...": "zone size / origin" },
    "palette": { "day": {...}, "night": {...} },
    "spots": [{
      "id": "busking-street",
      "name": "Busking Street",
      "anchor": [x, y, z],
      "prompt": "...",
      "situation": "busking",       // -> situations registry, or null for dialogue-only
      "dialogue": "tree-id",
      "card": "card-id"
    }],
    "npcs": [{ "id", "palette", "spawn", "wander", "dialogue" }]
  }],
  "dialogue": { "tree-id": { "nodes": [...], "choices": [...] } },
  "cards": { "card-id": { "spot", "why", "term", "romanization", "tip" } },
  "vocab": [{ "term", "romanization", "meaning" }]
}
```

---

## 8. Audio
- Bundled CC0: one lo-fi loop, per-district ambience, situation SFX (stamp, chime, footsteps, fountain spray, clap). WebAudio manager with crossfade between district ambiences + global mute.
- CC0 clips sourced during the audio phase; provenance + licenses listed in README.

---

## 9. Build phases (plan covers all 7; ship runnable each phase; check in at boundaries)

1. **Scaffold** — `index.html` + vendored Three, scene, toon ground/lighting, controllable third-person avatar, follow camera, mobile joystick. *Verify: walk a test plaza.*
2. **Day/night** — single `timeOfDay` uniform (sky/sun/fog/emissive/bloom) + dusk neon-wave + Han-River liquid-neon crossfade. *Verify: the transition + the wave.*
3. **Core loop** — Gwanghwamun hub + full **Hongdae** district (spots, dialogue, proximity prompts) + **noraebang** situation + passport/stamp/one culture card. *Verify: loop end-to-end.*
4. **Data-drive the rest** — remaining districts from `seoul.json`; subway fast-travel + Han River + bridges. *Verify: travel + all districts load from data.*
5. **Signature situations** — pojangmacha, hanbok palace, Banpo photo, river bike, jjimjilbang, busking (+ T-money tutorial). *Verify: each awards stamp + card.*
6. **Meta** — passport screen + photo gallery + save/load + settings (audio, reduce-motion, quality, Sobel toggle, day/night). *Verify: persistence across reload.*
7. **Polish** — bundled audio, particles (blossoms/fireworks/spray/lanterns), webtoon↔neon UI skin, title screen, onboarding. *Verify: cohesive cozy feel on desktop + phone.*

---

## 10. Deliverables
- Runnable static web app (`index.html` + `/src` + `/vendor` + `/audio` + `/data/seoul.json`), deployable by dragging the folder to Netlify or pushing to GitHub Pages.
- README: run locally, deploy, and how to add a new spot/situation by editing `seoul.json`.
- `/data/seoul.json` pre-filled with the districts, spots, situations, and vocabulary above.

## 11. Out of scope / non-goals
- No backend, login, external API, API keys, or any build step that breaks static hosting.
- No live/free-talking NPCs (would need a backend) — dialogue is authored trees.
- No generic AI-slop look (no gray boxes, no Inter UI, no purple-on-white). No downloaded 3D models or 3D-artist pipeline. No lecturing. No difficulty gating.

## 12. Open questions
None blocking. Deferred-by-design (decide on real geometry, not now): whether the desktop Sobel city-ink ships on by default (toggle exists either way); exact CC0 audio track selection (sourced in Phase 7).
