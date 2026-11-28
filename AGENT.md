# Rimfall

A 3D voxel sandbox on a floating island whose rim crumbles. This entry is built only in Freebuff,
inside a make.fun Make Minecraft recording.

## Layout

- `game/`: the playable game, static files only. `game/index.html` loads `game/src/main.js` as a
  module and `game/vendor/three.min.js` as a classic script (global `THREE`). No network loads.
  - `src/config.js` — blocks, tuning, palette
  - `src/random.js` — seeded RNG and value noise
  - `src/world.js` — floating-island generation, rim queries
  - `src/mesher.js` — chunk geometry with hidden-face culling
  - `src/textures.js` — procedural canvas texture atlas and block icons
  - `src/scene.js` — renderer, sky, lights, chunk meshes, debris
  - `src/player.js` — AABB physics, voxel raycast
  - `src/crumble.js` — rim crack/fall scheduler (the twist)
  - `src/audio.js` — procedural WebAudio
  - `src/hud.js` — HUD, title and game-over screens
  - `src/game.js` — rules, score, break/place, state
  - `src/shots.js` — `?shot=start|play|crumble|end` staging
  - `src/main.js` — input, pointer lock, fixed-step loop
- `screenshots/`: 3–4 real renders, first by name the cover (next session).
- `shots.json`: the scene query for each screenshot.
- `main.ts`: copies `game/` and `screenshots/` to the output and writes `dossier.json`.
- `serve.ts`: `node serve.ts` serves `game/` on http://localhost:8080.
- `vendor/makefun-game.ts`: make.fun's dossier library, unchanged from the kit.

## Build and check

```
node --check game/src/main.js   # (and every other script)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node serve.ts
```

Screenshots are taken in desktop Chrome from `?shot=...` scenes; each sets `window.__shotReady`.
