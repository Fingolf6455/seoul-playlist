# Seoul Playlist

A cozy anime-3D walkable pocket Seoul — explore on foot, bump into short situations that teach Seoul's nightlife, food, and culture. 100% static: no build step, no backend, no API keys.

## Run locally
Any static server works (ES modules need http, not `file://`):

```
npx --yes serve -l 5173 .
```

Then open <http://localhost:5173>. (Alternatively `python3 -m http.server 5173`.)

## Deploy
Drag the whole folder to Netlify, or push to GitHub Pages. No build, no env vars.

## Dev checks (not shipped)
```
node --test                  # pure-logic unit tests
node scripts/check-imports.mjs   # static import-graph check
```

## Add a spot (no code)
Edit `data/seoul.json`. Add an entry to a district's `spots` array:
```json
{ "id": "my-spot", "name": "My Spot", "anchor": [4, -8],
  "prompt": "Check it out", "dialogue": "my-tree", "card": "my-card" }
```
Add a matching `cards["my-card"]` and (optionally) a `dialogue["my-tree"]`. Reload — it appears.

## Layout
- `index.html` — importmap → vendored Three.js, mounts canvas + UI overlay
- `vendor/` — Three.js r169 (vendored; no CDN)
- `src/` — ES modules (engine, world, characters, controls, interaction, dialogue, situations, passport, ui, audio, time, postfx)
- `data/seoul.json` — all game content
- `audio/` — drop CC0 audio clips here (the game runs without them via a synthesized fallback)
- `docs/` — design spec, plan, architecture contract

## Three.js version
Vendored from `three@0.169.0`. To update, replace `vendor/three.module.js` (and addons under `vendor/addons/`).
