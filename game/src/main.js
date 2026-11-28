// Boot and the one loop. The page builds the atlas, renderer and a seeded island; the title screen
// orbits it until Start. In play, input is sampled every frame, the game advances in fixed 1/60 s
// steps and the renderer paints what is there. Pointer lock drives the mouse look; Esc releases it.
//
// ?seed=N fixes the island. ?shot=start|play|crumble|end (with &seed=N) stages that scene, paints it
// and sets window.__shotReady for a screenshot instead of running the loop.

import { BLOCKS, PLAYER, STEP, WORLD } from './config.js';
import { paintAtlas } from './textures.js';
import { createScene } from './scene.js';
import { createWorld } from './world.js';
import { createAudio } from './audio.js';
import { createCrumble } from './crumble.js';
import { createHud } from './hud.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.1;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('view');
const atlas = paintAtlas();
const scene = createScene(canvas, atlas);
const world = createWorld(seed);
const audio = createAudio();
const hud = createHud(atlas);

let lastRumble = 0;
let lastCrack = 0;

const crumble = createCrumble({
  onCrack: (x, y, z) => {
    scene.markBlock(x, z);
    const now = performance.now();
    if (now - lastCrack > 150) {
      lastCrack = now;
      audio.crack();
    }
  },
  onRemove: (x, y, z, id) => {
    scene.markBlock(x, z);
    scene.spawnDebris(x, y, z, BLOCKS[id].chip, 0.86, 1.1);
    const now = performance.now();
    if (now - lastRumble > 200) {
      lastRumble = now;
      audio.rumble();
    }
  },
});

world.generate();
crumble.reset(world);
scene.rebuildAll(world, crumble.crackAt);
scene.addSpireGlow(world.spires);

const game = createGame({ world, scene, audio, hud, crumble });
game.player.setSpawn(world.spawnPoint());
game.syncHud();
hud.setHudVisible(false);
hud.setLockHint(false);

// ---------------------------------------------------------------- pointer lock

function lockPointer() {
  if (document.pointerLockElement === canvas) return;
  try {
    const request = canvas.requestPointerLock();
    if (request && typeof request.catch === 'function') request.catch(() => {});
  } catch {
    // Some browsers refuse without a gesture; the next click tries again.
  }
}

function resume() {
  if (game.run.mode !== MODE_PAUSED) return;
  game.run.mode = MODE_PLAY;
  hud.setLockHint(false);
  lockPointer();
}

function beginRun() {
  audio.resume();
  if (game.run.mode === MODE_TITLE) game.start();
  else game.restart();
  hud.setLockHint(false);
  lockPointer();
}

hud.elements.startBtn.addEventListener('click', beginRun);
hud.elements.againBtn.addEventListener('click', beginRun);
hud.elements.lockhint.addEventListener('click', resume);

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== canvas && game.run.mode === MODE_PLAY) {
    game.run.mode = MODE_PAUSED;
    hud.setLockHint(true);
  }
});

// ---------------------------------------------------------------- input

const keys = new Set();
let pendingBreak = false;
let pendingPlace = false;

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;

  if (event.code.startsWith('Digit')) {
    const slot = Number(event.code.slice(5)) - 1;
    if (slot >= 0 && slot < 9) game.select(slot);
  } else if (event.code === 'KeyR') {
    if (game.run.mode !== MODE_TITLE) beginRun();
  } else if (event.code === 'Enter') {
    if (game.run.mode === MODE_TITLE || game.run.mode === MODE_LOST || game.run.mode === MODE_WON) beginRun();
  }
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});

canvas.addEventListener('mousedown', (event) => {
  if (game.run.mode === MODE_TITLE) return;
  if (game.run.mode === MODE_PAUSED) {
    resume();
    return;
  }
  if (game.run.mode !== MODE_PLAY) return;
  if (document.pointerLockElement !== canvas) {
    lockPointer();
    return;
  }
  if (event.button === 0) pendingBreak = true;
  else if (event.button === 2) pendingPlace = true;
});

window.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener(
  'wheel',
  (event) => {
    if (game.run.mode === MODE_PLAY) {
      event.preventDefault();
      game.cycle(event.deltaY > 0 ? 1 : -1);
    }
  },
  { passive: false },
);

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== canvas || game.run.mode !== MODE_PLAY) return;
  game.player.state.yaw -= event.movementX * PLAYER.sensitivity;
  game.player.state.pitch -= event.movementY * PLAYER.sensitivity;
  const limit = Math.PI / 2 - 0.02;
  game.player.state.pitch = Math.max(-limit, Math.min(limit, game.player.state.pitch));
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.run.mode === MODE_PLAY) {
    game.run.mode = MODE_PAUSED;
    hud.setLockHint(true);
  }
});

// ---------------------------------------------------------------- the loop

const center = WORLD.size / 2;
let last = performance.now();
let accumulator = 0;

function orbitTitle(now) {
  const angle = now * 0.00005 + 0.55;
  scene.camera.position.set(center + Math.cos(angle) * 58, 43, center + Math.sin(angle) * 58);
  scene.camera.lookAt(center, 14, center);
}

function stepGame() {
  if (pendingBreak) {
    pendingBreak = false;
    game.breakBlock();
  }
  if (pendingPlace) {
    pendingPlace = false;
    game.placeBlock();
  }
  game.update(STEP, {
    forward: (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0),
    right: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0),
    jump: keys.has('Space'),
  });
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;

  if (game.run.mode === MODE_TITLE) {
    orbitTitle(now);
  } else if (game.run.mode === MODE_PLAY) {
    accumulator += dt;
    while (accumulator >= STEP) {
      stepGame();
      accumulator -= STEP;
      if (game.run.mode !== MODE_PLAY) break;
    }
    game.applyCamera(scene.camera);
    game.syncHud();
  }

  if ((game.run.mode === MODE_LOST || game.run.mode === MODE_WON) && document.pointerLockElement === canvas) {
    document.exitPointerLock();
  }

  scene.flushDirty(world, crumble.crackAt);
  scene.updateEffects(dt);
  scene.render();
}

// ---------------------------------------------------------------- boot

if (shot !== null && shot !== undefined) {
  const kind = stageShot(shot, { world, game, scene, crumble, hud, camera: scene.camera });
  if (kind === 'player') game.applyCamera(scene.camera);
  scene.rebuildAll(world, crumble.crackAt);
  scene.flushDirty(world, crumble.crackAt);

  let painted = 0;
  function paintShot() {
    scene.updateEffects(0.016);
    scene.render();
    painted++;
    if (painted < 3) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  hud.showTitle(true);
  hud.setHudVisible(false);
  game.syncHud();
  requestAnimationFrame(frame);
}

// A little context for the curious, and for a play test in the console.
console.info(`Rimfall — seed ${seed}`);
