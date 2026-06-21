# Seoul Playlist — Architecture Contract

**BINDING.** Every module obeys this exactly so independently-written files fit together. The Phase-1 scaffold (`src/engine/*`, `src/characters/*`, `src/controls/*`, `src/postfx/outline.js`) already follows these conventions — read those files for concrete style before writing.

---

## 0. Hard conventions (never violate)
- Pure ES modules. `import * as THREE from 'three';` (importmap-resolved to vendored Three r169). Addons: `import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';` (only addons already present in `vendor/addons/`: EffectComposer, Pass, RenderPass, ShaderPass, MaskPass, UnrealBloomPass, OutputPass; shaders: CopyShader, LuminosityHighPassShader, OutputShader, FXAAShader).
- **NO** new npm packages, **NO** bundler/build step, **NO** runtime network calls, **NO** API keys, **NO** backend, **NO** git commands. The app must run by opening `index.html` via a static server.
- **NO** `alert()`, `confirm()`, `prompt()`, or any modal browser dialog — they freeze the page. Use DOM panels in `#ui`.
- One responsibility per file; small files. Use factory functions `createX(...)`/`buildX(...)`/`makeX(...)` returning plain objects of methods (match the scaffold). Avoid classes unless natural.
- **Toon look:** all world + character materials are `THREE.MeshToonMaterial` using the SHARED `gradientMap` passed in via `game.gradientMap`. Never create your own gradient.
- **Emissive/neon:** signs, lanterns, the fountain, neon use `MeshToonMaterial` (or `MeshBasicMaterial` for pure glow) with `emissive`/color set, and MUST be registered via `game.time.registerSign(mesh, material, opts)` (participates in day/night + dusk wave) or `game.time.registerEmissive(material, opts)` (day/night only).
- Units: 1 unit ≈ 1 m. Ground at y=0. Avatar ~1.7 tall. Camera offset (0,6,9).
- Coordinates: +X right, +Y up, +Z toward camera. **Forward (W / joystick-up) = −Z.**
- **A11y:** every line of dialogue/teaching text MUST also go through `game.ui.subtitle(text)`. Respect `game.settings.reduceMotion` (no bob/flicker/particles) and `game.quality` flags.
- Persistence: `localStorage` only, through `game.save`.
- Pure-logic files (collision, time math, save, passport reducers, dialogue traversal, interaction nearest, quality tier, subway graph, situation scoring) MUST export pure functions AND have a sibling test in `test/<name>.test.js` using `node:test` + `node:assert/strict`, importing only the pure functions (no `three`, no DOM).

---

## 1. The `game` context object
Built in `main.js`, passed to every system + situation:
```
game = {
  scene, renderer, camera, clock,   // THREE core; camera from createFollowCamera()
  gradientMap,                      // shared toon DataTexture
  lights,                           // { hemi, sun } from createScene()
  uiRoot,                           // the #ui DOM element
  data,                             // parsed seoul.json
  settings,                         // { reduceMotion, qualityTier, muted, sobel, autoTime } (persisted)
  modal,                            // boolean: true while a situation/menu owns input (loop skips avatar+interaction)
  quality,                          // QualitySystem
  composer,                         // ComposerSystem
  time,                             // TimeSystem
  audio,                            // AudioSystem
  ui,                               // UISystem
  save,                             // SaveSystem
  passport,                         // PassportSystem
  passportScreen,                   // { open(), close() }
  dialogue,                         // DialogueSystem
  interaction,                      // InteractionSystem
  situations,                       // SituationRegistry
  world,                            // WorldSystem
  particles,                        // ParticleSystem
  avatar,                           // from createAvatar()
  input,                            // { getMove(): {x,z}, interactPressed(): boolean }
}
```
Set `game.modal = true` before a situation opens a panel and `false` when it closes.

---

## 2. System contracts (exact signatures)

### engine/quality.js
```
export function pickTier(caps) // PURE, tested. caps:{isMobile,deviceMemory?,cores?} -> 'low'|'mid'|'high'
  // isMobile && (deviceMemory<=4 || cores<=4) -> 'low'; else isMobile -> 'mid'; else 'high'
export function createQuality(overrideTier?) -> {
  isMobile, tier,
  pixelRatioCap,    // low:1 mid:1.5 high:2
  bloom,            // low:false else true
  reflections,      // high only
  sobel,            // false by default (desktop Settings toggle)
  particles,        // 0..1  (low:0.3 mid:0.6 high:1)
  shadowMapSize,    // low:1024 else 2048
  set(partial),     // merge, return this
}
```
Detect caps from `navigator` (guard undefined; `matchMedia('(pointer:coarse)')` for isMobile).

### postfx/composer.js  (+ postfx/sobel.js)
```
export function createComposer(game) -> {
  render(),                 // call instead of renderer.render each frame
  setSize(w,h),
  setBloom(strength),       // 0..3
  setSobel(enabled),
  bloomPass,
}
```
- Uses `EffectComposer` + `RenderPass`. Adds `UnrealBloomPass` only if `game.quality.bloom` (strength starts low; TimeSystem drives it). Adds the Sobel ShaderPass if `game.quality.sobel`. If neither active, `render()` does `renderer.render(scene,camera)`.
- `postfx/sobel.js`: `export function makeSobelPass(width, height)` -> a `ShaderPass` doing screen-space luminance Sobel edge ink over `tDiffuse` (dark lines, no extra normal buffer). Toggleable via `setSobel`.

### time/timeOfDay.js  (+ time/duskNeonWave.js)
PURE (tested) in timeOfDay.js:
```
export function sunElevation(t)   // sin((t-0.25)*2PI); t:0 midnight,0.25 sunrise,0.5 noon,0.75 sunset
export function nightFactor(t)    // clamp(0.5 - sunElevation(t)*0.7, 0, 1)  -> 0 day, 1 deep night
```
PURE (tested) in duskNeonWave.js:
```
export function staggerOrder(signs, origin)  // signs:[{x,z}], origin:{x,z} -> array of indices sorted by distance
```
System:
```
export function createTime(game) -> {
  value,                                  // current t
  set(t),                                 // ramp scene.bg+fog (lerp day/night palette by nightFactor),
                                          //   lights.sun pos/intensity/color, lights.hemi intensity,
                                          //   emissive registry intensities, composer.setBloom, ui.setSkin(nightFactor)
  registerEmissive(material, {base=1}),
  registerSign(mesh, material, {base=1}), // also stores world position for the dusk wave
  duskWave(),                             // animate registered signs 0->full in staggerOrder, then settle to night
  setAuto(on), toggle(), update(dt),      // update advances value if auto; toggle jumps day<->night smoothly
}
```
Day palette: warm pastel sky `#bfe6ff`, ground tints per district. Night palette: deep ink sky `#0b1026`, fog `#0b1026`. Use `THREE.Color.lerpColors` by `nightFactor`.

### audio/manager.js
```
export function createAudio() -> { play(id), setAmbience(districtId), toggleMute(), muted, unlock() }
```
- Lazy WebAudio. `play(id)` and `setAmbience(id)` try to load `./audio/<id>.mp3`; **if missing, fall back to a short synthesized SFX (oscillator) / soft synth pad** — NEVER throw on missing files.
- `unlock()` resumes the AudioContext on first user gesture (call from title Start + first tap).

### ui/hud.js  (+ ui/skin.js, ui/title.js, ui/settings.js)
```
export function createUI(game) -> {
  showPrompt(text), hidePrompt(),
  toast(text, ms=1800),
  subtitle(text), clearSubtitle(),
  banner(text),               // district-name banner on entry (2s)
  showCard(card), hideCard(), // culture card modal {spot,why,term,romanization,tip}; sets game.modal while open
  vocabPop(term),             // small pop-card; looks up game.data.vocab by term
  tip(tipObj),                // living-like-a-local pop-card {title,text}
  setSkin(nightFactor),       // 0..1 -> webtoon(0) <-> neon(1) theme via applySkin
  openPassport(), closePassport(),  // delegate to game.passportScreen (wired in main)
  root,
}
```
- `ui/skin.js`: `export function applySkin(root, nightFactor)` toggles CSS custom props / classes for the two themes. Day = warm webtoon (cream panels, ink text, rounded). Night = neon (dark glass panels, cyan/magenta glow, same shapes).
- `ui/title.js`: `export function showTitle(game)` -> Promise resolved when the player presses Start (also calls `game.audio.unlock()`).
- `ui/settings.js`: `export function createSettings(game)` -> `{ open(), close(), button }`. Toggles bound to `game.settings`: reduce-motion, quality tier, mute, **Sobel city-ink (desktop only)**, day/night. Each toggle applies immediately (quality.set / composer.setSobel / time.toggle / audio.toggleMute) and calls `game.save.save()`.
All UI panels live in `game.uiRoot` (`#ui`), `pointer-events:auto` on interactive children. NO browser modals.

### save/store.js
PURE (tested with injected storage):
```
export const SAVE_VERSION = 1
export function serialize(state)  // -> plain JSON-safe object
export function migrate(raw)      // -> normalized state, tolerant of missing/old fields
```
System:
```
export function createSave(storage = globalThis.localStorage) -> { data, load(), save(), reset() }
```
`data` shape: `{ version, stamps:[spotId], cards:[cardId], photos:[dataURL], unlockedDistricts:[id], cosmetics:[id], settings:{...}, time:number }`.

### passport/state.js  (+ passport/cards.js, passport/screen.js, passport/gallery.js)
PURE (tested):
```
export function applyCompletion(state, spot)  // returns NEW state with spot.id stamp + spot.card added (idempotent)
export function unlocksFor(state, data)       // returns [districtId] newly unlocked (rule: every 3 stamps unlocks next locked district in data order; hub + first district always unlocked)
```
System:
```
export function createPassport(game) -> {
  stamps:Set, cards:[], photos:[], unlockedDistricts:Set,
  has(spotId), isDistrictUnlocked(id), count(),
  complete(spot),     // applyCompletion -> mirror into game.save.data; if spot.card: ui.showCard(game.data.cards[spot.card]);
                      //   apply unlocksFor (toast unlocks); audio.play('stamp'); save()
  addPhoto(dataURL),  // push + save
}
```
- `passport/cards.js`: `export function renderCard(card)` -> DOM element for a culture card.
- `passport/screen.js`: `export function createPassportScreen(game)` -> `{ open(), close() }` — a book UI listing stamps/cards + a gallery tab; sets `game.modal` while open.
- `passport/gallery.js`: `export function renderGallery(photos)` -> DOM element (grid of saved photos).

### dialogue/runner.js  (+ dialogue/subtitles.js)
PURE (tested):
```
export function startNode(tree)                     // -> tree.start
export function resolveNext(tree, nodeId, choiceIndex?) // -> next nodeId | null (null = end)
```
System:
```
export function createDialogue(game) -> { run(treeId): Promise<void> }
```
`run` walks the tree from `game.data.dialogue[treeId]`: for each node show `node.text` via `game.ui.subtitle` + a speaker label, render `node.choices` as buttons in `uiRoot` (or tap-to-advance if no choices), follow `to`/choice, resolve at an `end` node or null. Sets `game.modal` while running.
- `dialogue/subtitles.js`: `export function createSubtitles(uiRoot)` -> `{ show(text), clear() }` (a bottom caption bar). `createUI` uses this for `subtitle`.

### interaction/proximity.js  (+ interaction/raycast.js)
PURE (tested):
```
export function nearestInRange(anchors, pos)  // anchors:[{id,x,z,radius}], pos:{x,z} -> anchor|null (closest within its radius)
```
System:
```
export function createInteraction(game) -> {
  register({ id, x, z, radius=3, prompt, onInteract }),  // onInteract: async () => {}
  clear(),                                                // remove all + their highlight rings (on district change)
  update(avatarPos),                                      // nearest in range -> show glow ring + ui.showPrompt(prompt); else hide
  tryInteract(),                                          // if a nearest-in-range exists, call its onInteract
}
```
Highlight = a soft emissive ring mesh at the anchor (built in proximity.js), visible only for the active nearest spot; pulse unless reduceMotion.

### situations/index.js  (+ situations/_shared.js + one file per situation)
```
// index.js
export function createSituations() -> { run(id, game, spot): Promise<{completed:boolean}> }
```
index.js imports every situation module and maps `id -> run`. If an unknown id is requested, log a warning and resolve `{completed:false}`.
```
// _shared.js
export function panel(game, {title, neon=true}) -> { el, body, setTitle(t), close() }  // centered DOM panel in uiRoot; sets game.modal=true on open, false on close
export function say(game, text) -> Promise<void>     // ui.subtitle(text) + resolves on tap/Enter
export function waitTap(game) -> Promise<void>
export function finish(game, spot, ok=true) -> {completed:boolean}  // if ok && spot: game.passport.complete(spot)
export function button(label, onClick) -> HTMLButtonElement
```
Each `situations/<name>.js`:
```
export const id = '<name>'
export async function run(game, spot)   // open panel, teach via say(), run mini-interaction, finish(game,spot,true) on success; ALWAYS close panel + set game.modal=false; return {completed}
```
PURE scoring helpers (where a situation has scoring) live in the same file and are tested, e.g. `export function hitQuality(deltaMs)` for noraebang, tested in `test/noraebang.test.js`.
Situations to implement (ids): `tmoney`, `noraebang`, `pojangmacha`, `hanbok`, `banphoto`, `riverbike`, `jjimjilbang`, `busking`. Behaviors:
- `tmoney`: convenience-store buy flow → teaches T-money; on success `game.world.unlockSubway()` if present + toast; card `tmoney`.
- `noraebang`: a marker sweeps a bar; tap when inside the target zone; 4 rounds; success → "Daebak!"; card `noraebang`.
- `pojangmacha`: choose among tteokbokki/eomuk/sundae buttons; ajumma banter; teach gim-tteok-sun; card `pojangmacha`.
- `hanbok`: pick a hanbok color → palace gate opens (free entry) → yangban "Come and serve!" gag → teach dancheong; card `hanbok`.
- `banphoto`: a short timed rainbow-fountain build-up; tap to snap → `game.passport.addPhoto(game.renderer.domElement.toDataURL('image/png'))`; card `banpo`. (renderer created with `preserveDrawingBuffer:true` — see main wiring note.)
- `riverbike`: hold to pedal a relaxed sunset ride (progress bar fills); lo-fi `audio.play('lofi')`; card `riverbike`.
- `jjimjilbang`: relax sequence + a 2-question spa-etiquette pick; towel-sheep-hat flavor; card `jjimjilbang`.
- `busking`: tap on the beat (4 beats); crowd cheers; card `busking`.

### world/* 
```
// world/buildings.js
export function buildBuildings(scene, gradientMap, district) -> { colliders:[{minX,maxX,minZ,maxZ}], group }
  // instanced/merged low-poly box-stack buildings within district.bounds, kept clear of spot anchors (>=6u)
// world/props.js
export function scatterProps(game, district, group) -> { colliders }
  // benches/trees/lanterns/food carts; lanterns registered via game.time.registerSign(...)
// world/landmarks.js
export function buildLandmark(key, gradientMap) -> THREE.Object3D
  // group; attach userData.signs = [{mesh,material}] for emissive registration by districtBuilder.
  // keys: 'nTower','ddp','banpoFountain','hanok','sejongStatue','yiStatue','hongdaeStage',
  //       'mosque','jazzClub','coexFacade','cheonggyecheon','deoksugung','beautyStore','kiosk'(default)
// world/districtBuilder.js
export function buildDistrict(game, district) -> {
  group, colliders, bounds, anchors:[{id,x,z,radius,prompt,spot}], npcs:[npc], dispose()
}
  // ground color from district.palette.day.ground; buildBuildings; scatterProps; for each spot with a
  //   landmark key place buildLandmark at spot.anchor and register its signs; build a glow anchor per spot;
  //   spawn npcs via createNPC. dispose() removes group + clears registries it added.
// world/subway.js
export function createSubway(game) -> { travelTo(districtId):Promise<void>, update(dt), stations:[] }
  // fade out via ui, world.loadDistrict(id), fade in
export function travelCost(graph, from, to)  // PURE (tested) tiny helper: returns hops in line graph or Infinity
// world/hanRiver.js
export function createHanRiver(game, opts) -> { mesh, update(dt) }
  // water plane ShaderMaterial; day soft blue ripple; night emissive neon ripple driven by game.time.value;
  //   planar reflection ONLY if game.quality.reflections
// world/index.js  (orchestrator)
export function createWorld(game) -> {
  loadDistrict(id),   // dispose current; buildDistrict; interaction.clear()+register anchors;
                      //   avatar.setColliders + setPosition(spawn); audio.setAmbience(id); ui.banner(name); particles.setSeason(...)
  travelTo(id),       // subway fade
  unlockSubway(),
  current,            // current district id
  update(dt),         // npcs + river + subway
}
```

### characters/npc.js
```
export function createNPC(scene, gradientMap, { palette, spawn:[x,z], wander=4, dialogue }) -> { group, update(dt), id }
```
Ambient wander within `wander` radius around spawn; faces movement; idle when paused; reuses `makeCharacter` + `animateCharacter`.

### world/particles.js
```
export function createParticles(game) -> { setSeason(name), update(dt) }
```
Instanced points/sprites: `cherryBlossom`, `fireworks`, `fountainSpray`, `lanternMotes`. Count scaled by `game.quality.particles`; fully off if `game.settings.reduceMotion`.

---

## 3. data/seoul.json schema
```
{
  "hub": "gwanghwamun",
  "districts": [ {
    "id":"hongdae", "name":"Hongdae",
    "line":"#2db400",                       // subway line color
    "palette": { "day":{ "sky":"#bfe6ff","fog":"#cfe9ff","ground":"#9ccf7e" },
                 "night":{ "sky":"#0b1026","fog":"#0b1026","ground":"#243018" } },
    "spawn":[0,8],
    "bounds":{ "minX":-40,"maxX":40,"minZ":-40,"maxZ":40 },
    "spots":[ {
      "id":"hongdae-busking", "name":"Busking Street", "anchor":[6,-10],
      "landmark":"hongdaeStage", "prompt":"Join the crowd",
      "dialogue":"hongdae-busk", "situation":"busking", "card":"busking",
      "vocab":["daebak"]
    } ],
    "npcs":[ { "id":"hd-busker","palette":{"body":"#ff5d8f","hair":"#22223b"},"spawn":[5,-8],"wander":3,"dialogue":"hongdae-busk" } ]
  } ],
  "dialogue": { "hongdae-busk": { "start":"n1", "nodes":{
      "n1":{ "speaker":"Busker","text":"Yo! Feel the beat?","choices":[{"label":"Let's go!","to":"n2"},{"label":"Maybe later","to":null}] },
      "n2":{ "speaker":"Busker","text":"Daebak! Clap with me.","end":true }
  } } },
  "cards": { "busking": { "spot":"Hongdae Busking", "why":"Hongdae's streets turn into free nightly stages for indie bands and B-boys.", "term":"daebak", "romanization":"dae-bak", "tip":"Crowds peak Fri–Sat after 9pm." } },
  "vocab": [ { "term":"daebak","romanization":"dae-bak","meaning":"awesome / jackpot" } ],
  "tips": [ { "title":"Free WiFi","text":"Look for free public WiFi across Seoul transit + streets." } ]
}
```
A spot may have `situation` and/or `dialogue`. If both, dialogue runs first, then situation. `anchor` is `[x,z]` (y=0). Every `card` referenced by a spot MUST exist in `cards`; every `dialogue`/`situation` referenced must exist.

### Content scope (fill ALL, grounded in docs spec §7)
Hub `gwanghwamun` (Palace Quarter anchor) + 6 districts. Each district 3–6 spots with the real Seoul content from the spec:
1. `citycenter` — Myeongdong/Euljiro/Namdaemun: K-beauty street, Myeongdong Gyoja, Nanta, Deoksugung, N Seoul Tower (landmark `nTower`), Euljiro Nogari Alley.
2. `palace` (incl. hub spots) — Gyeongbokgung (`hanok`/hanbok situation), Cheonggyecheon (`cheonggyecheon`), Bukchon, Insadong makgeolli, King Sejong (`sejongStatue`), Admiral Yi (`yiStatue`).
3. `hongdae` — busking (`hongdaeStage`, busking), noraebang (situation), dance clubs, Seonyudo, café street.
4. `itaewon` — multicultural food street, Seoul Central Mosque (`mosque`), All That Jazz (`jazzClub`), Dragon Hill jjimjilbang (jjimjilbang situation).
5. `dongdaemun` — DDP (`ddp`), all-night fashion malls, pojangmacha (situation), dakhanmari.
6. `gangnam` — Garosu-gil, COEX facade (`coexFacade`), Han River parks: Ttareungi bike (riverbike), convenience-store ramyeon, Banpo fountain (`banpoFountain`, banphoto), night cruise.
Vocab to teach across cards/NPCs: daebak, makgeolli, soju, chimaek, hanok, hanbok, dancheong, jjimjilbang, noraebang, pojangmacha, bulgeum, mukbang, samgyeopsal, gim-tteok-sun, T-money, Ttareungi, ondol. Tips: free WiFi, Oasis tumbler refill, Ansimi safe-return, transit transfer discounts, Culture Day free palace entry, last-train times. The T-money situation lives at a convenience store in the hub/citycenter (movement tutorial → unlocks subway).

---

## 4. main.js wiring (integration)
Build order: DOM roots → `renderer` (createRenderer; **also set `renderer.preserveDrawingBuffer = true`** so banphoto can snap) → scene+lights → gradientMap → followCamera → `fetch('./data/seoul.json')` → save.load()+settings → quality → ui → audio → time(createTime) → composer(createComposer) → passport → passportScreen (wire `ui.openPassport = passportScreen.open`) → dialogue → interaction → situations → world → particles → avatar → input (combine keyboard+joystick `getMove`, and `interactPressed` = edge-trigger on key E/Space OR an on-screen Interact button created in ui) → settings → `await showTitle(game)` → `audio.unlock()` → `world.loadDistrict(data.hub)`.
Loop (one `THREE.Clock`): `const move = game.modal ? {x:0,z:0} : input.getMove();` then if `!game.modal` { avatar.update(move,dt,el); interaction.update(avatar.position); } ; world.update(dt); time.update(dt); particles.update(dt); follow camera update; `composer.render()`. Keep sun following avatar for shadow framing.
Interact: when `input.interactPressed()` and `!game.modal` → run the nearest spot: if it has `dialogue` run it, then if it has `situation` run `situations.run(...)`, awarding via the situation's `finish`. (A spot with only dialogue + a `card` should award via `passport.complete(spot)` at dialogue end.)
Resize: camera aspect + renderer.setSize + renderer.setPixelRatio(min(devicePixelRatio, quality.pixelRatioCap)) + composer.setSize.
Autosave on completion/setting change (handled inside passport/settings).

---

## 5. Ownership rule for the build
Each agent writes ONLY the files explicitly assigned to it. NEVER write a file owned by another agent. NEVER edit `main.js`, `situations/index.js`, `world/index.js`, or `data/seoul.json` unless you are the integration agent. Leaf agents return the list of files they wrote + their exported symbols. NO git. NO running the dev server.
