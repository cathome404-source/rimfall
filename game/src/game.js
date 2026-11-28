// The rules of Rimfall: what a run is, how breaking and placing change the island and the score,
// when the aim is met and when the fall ends the run. Rendering, sound and DOM are passed in, so the
// same rules drive the live game and the staged screenshot scenes.

import { AIR, BLOCKS, CRUMBLE, CRYSTAL_GOAL, HOTBAR, START_STOCK } from './config.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_LOST = 'lost';
export const MODE_WON = 'won';

export function createGame({ world, scene, audio, hud, crumble }) {
  const player = createPlayer(world);

  const run = {
    mode: MODE_TITLE,
    score: 0,
    crystals: 0,
    placed: 0,
    broken: 0,
    time: 0,
    reason: '',
    selected: 1,
  };

  let inventory = { ...START_STOCK };
  let collapseClock = 0;

  function objectiveLine() {
    const left = Math.max(0, CRYSTAL_GOAL - run.crystals);
    if (run.crystals >= CRYSTAL_GOAL) return 'All six sky-crystals are yours — the island can go.';
    if (run.crystals === 0) return 'Bridge out to a sky-crystal spire — the rim is already cracking.';
    if (run.crystals < 3) return `${left} sky-crystals to go. Keep your bridge ahead of the cracks.`;
    return `${left} left. The rim is going faster now — do not look down.`;
  }

  function syncHud() {
    hud.update(run, inventory, run.selected, objectiveLine());
  }

  function resetRun() {
    inventory = { ...START_STOCK };
    run.score = 0;
    run.crystals = 0;
    run.placed = 0;
    run.broken = 0;
    run.time = 0;
    run.reason = '';
    run.selected = 1;
    run.mode = MODE_PLAY;
    collapseClock = 0;
    player.setSpawn(world.spawnPoint());
    hud.select(run.selected);
    syncHud();
  }

  /** Leave the title screen and begin a run on the island already generated. */
  function start() {
    hud.showTitle(false);
    hud.hideOver();
    hud.setLockHint(false);
    hud.setHudVisible(true);
    resetRun();
  }

  /** Regenerate the island from the same seed and go again. */
  function restart() {
    world.generate();
    scene.clearEffects();
    crumble.reset(world);
    scene.rebuildAll(world, crumble.crackAt);
    hud.showTitle(false);
    hud.hideOver();
    hud.setLockHint(false);
    hud.setHudVisible(true);
    resetRun();
  }

  function select(index) {
    if (!Number.isInteger(index) || index < 0 || index >= HOTBAR.length) return;
    run.selected = index;
    hud.select(index);
  }

  function cycle(direction) {
    select((run.selected + (direction > 0 ? 1 : -1) + HOTBAR.length) % HOTBAR.length);
  }

  function breakBlock() {
    if (run.mode !== MODE_PLAY) return;
    const hit = player.raycast();
    if (hit === null) return;
    const id = world.get(hit.x, hit.y, hit.z);
    if (id === AIR) return;

    world.set(hit.x, hit.y, hit.z, AIR);
    crumble.cancel(hit.x, hit.y, hit.z);
    scene.markBlock(hit.x, hit.z);
    run.broken++;
    inventory[id] = (inventory[id] ?? 0) + 1;

    if (BLOCKS[id].crystal) {
      run.crystals++;
      audio.pickup();
      scene.spawnChips(hit.x, hit.y, hit.z, BLOCKS[id].chip, 16, 0.2);
    } else {
      audio.breakBlock();
      scene.spawnChips(hit.x, hit.y, hit.z, BLOCKS[id].chip, 10, 0.16);
    }
    run.score = run.crystals + run.placed;
    syncHud();
    checkEnd();
  }

  function placeBlock() {
    if (run.mode !== MODE_PLAY) return;
    const id = HOTBAR[run.selected];
    if ((inventory[id] ?? 0) <= 0) return;
    const hit = player.raycast();
    if (hit === null) return;
    const { placeX: x, placeY: y, placeZ: z } = hit;
    if (y < 0 || y >= world.height) return;
    if (world.get(x, y, z) !== AIR) return;
    if (player.overlapsBlock(x, y, z)) return;

    world.set(x, y, z, id);
    inventory[id]--;
    run.placed++;
    run.score = run.crystals + run.placed;
    audio.place();
    scene.spawnChips(x, y, z, BLOCKS[id].chip, 5, 0.12);
    scene.markBlock(x, z);
    syncHud();
  }

  function end(won, reason) {
    if (run.mode !== MODE_PLAY) return;
    run.mode = won ? MODE_WON : MODE_LOST;
    run.reason = reason;
    if (won) audio.win();
    else audio.fall();
    hud.setHudVisible(false);
    hud.setLockHint(false);
    hud.showOver({
      won,
      reason,
      score: run.score,
      crystals: run.crystals,
      placed: run.placed,
      time: run.time,
    });
  }

  function checkEnd() {
    if (run.mode !== MODE_PLAY) return;
    if (player.state.y < -18) {
      end(false, 'You stepped past the last block and the island did not follow.');
    } else if (run.crystals >= CRYSTAL_GOAL) {
      end(true, 'Six sky-crystals in hand before the ground gave out. The island can fall now.');
    } else if (world.columnCount() < CRUMBLE.collapseFloor) {
      end(false, 'The last of the island fell away beneath you.');
    }
  }

  /** One fixed step of the live game. */
  function update(dt, input) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    player.update(dt, input, input.jump ?? false);
    crumble.update(dt, player.state);

    collapseClock += dt;
    if (collapseClock > 1.2) {
      collapseClock = 0;
      checkEnd();
    }
  }

  function applyCamera(camera) {
    const eye = player.eye();
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(player.state.pitch, player.state.yaw, 0);
  }

  return {
    run,
    player,
    inventory: () => inventory,
    start,
    restart,
    update,
    breakBlock,
    placeBlock,
    select,
    cycle,
    syncHud,
    applyCamera,
    objectiveLine,
    checkEnd,
  };
}
