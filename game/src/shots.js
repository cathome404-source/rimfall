// Screenshot scenes. `?shot=start|play|crumble|end&seed=N` builds that moment once, then the page
// paints it and sets window.__shotReady. These are the same world, blocks and HUD as the live game;
// nothing is drawn on afterwards.

import {
  AIR,
  BLOCKS,
  BRIARWOOD,
  FROND,
  LOAM,
  MOSSTONE,
  RIME,
  SKYSHARD,
  SLATE,
  SPRIG,
  SUNSAND,
} from './config.js';

const middle = (world) => (world.size - 1) / 2;

/** The last main-island column on the line from the middle toward a point (the rim facing it). */
function rimTowards(world, target) {
  const cx = middle(world);
  const cz = middle(world);
  const dx = target.x - cx;
  const dz = target.z - cz;
  const length = Math.hypot(dx, dz) || 1;
  let last = null;
  for (let r = 4; r < 44; r += 0.4) {
    const x = Math.floor(cx + (dx / length) * r);
    const z = Math.floor(cz + (dz / length) * r);
    const top = world.surfaceAt(x, z);
    if (top >= 0) last = { x, z, top, r };
    else if (last !== null && r > last.r + 1.2) break;
  }
  return last;
}

/** Force a ring of edge blocks into visible crack stages and knock a few chips loose. */
function distress(world, crumble, scene, centre, count) {
  const near = world
    .rimBlocks()
    .sort((a, b) => Math.hypot(a.x - centre.x, a.z - centre.z) - Math.hypot(b.x - centre.x, b.z - centre.z))
    .slice(0, count);
  near.forEach((block, index) => {
    crumble.forceCrack(block.x, block.y, block.z, index % 3 === 0 ? 2 : 1);
    if (index % 3 === 0) {
      scene.spawnDebris(block.x, block.y - 1.5, block.z, BLOCKS[LOAM].chip, 0.8, 1.2);
    }
  });
}

/** Build a one-wide loam bridge from the rim out to the spire's pad. */
function bridgeTo(world, spire, rim) {
  const y = spire.padTop - 1;
  const sx = rim.x + 0.5;
  const sz = rim.z + 0.5;
  const dx = spire.x - sx;
  const dz = spire.z - sz;
  const dist = Math.hypot(dx, dz);
  for (let r = 1; r <= dist - 1.6; r += 0.7) {
    const t = r / dist;
    const x = Math.round(sx + dx * t);
    const z = Math.round(sz + dz * t);
    if (Math.hypot(x + 0.5 - spire.x, z + 0.5 - spire.z) < 2.2) continue;
    if (world.get(x, y, z) !== AIR) continue;
    let id = LOAM;
    if (r % 4 < 1) id = MOSSTONE;
    if (r > dist - 4.5) id = RIME;
    world.set(x, y, z, id);
  }
  return { x: sx, z: sz, y, dist };
}

function setRun(game, values) {
  Object.assign(game.run, values);
  const inventory = game.inventory();
  inventory[LOAM] = 9;
  inventory[SLATE] = 12;
  inventory[MOSSTONE] = 4;
  inventory[BRIARWOOD] = 3;
  inventory[FROND] = 7;
  inventory[SUNSAND] = 5;
  inventory[RIME] = 3;
  inventory[SPRIG] = 6;
  inventory[SKYSHARD] = values.crystals;
  game.syncHud();
}

export function stageShot(name, { world, game, scene, crumble, hud, camera }) {
  hud.setLockHint(false);

  if (name === 'start') {
    hud.setHudVisible(false);
    hud.hideOver();
    hud.showTitle(true);
    const cx = middle(world);
    camera.position.set(cx + 46, 41, cx + 46);
    camera.lookAt(cx, 14, cx);
    return 'fixed';
  }

  hud.showTitle(false);
  hud.hideOver();

  if (name === 'play') {
    hud.setHudVisible(true);
    const spire = world.spires[0];
    const rim = spire ? rimTowards(world, spire) : null;
    if (spire && rim) {
      bridgeTo(world, spire, rim);
      const dirX = (spire.x - rim.x - 0.5) / Math.max(1e-5, Math.hypot(spire.x - rim.x - 0.5, spire.z - rim.z - 0.5));
      const dirZ = (spire.z - rim.z - 0.5) / Math.max(1e-5, Math.hypot(spire.x - rim.x - 0.5, spire.z - rim.z - 0.5));
      const px = rim.x + 0.5 - dirX * 2.4;
      const pz = rim.z + 0.5 - dirZ * 2.4;
      const top = world.topAt(Math.floor(px), Math.floor(pz));
      game.player.state.x = px;
      game.player.state.z = pz;
      game.player.state.y = Math.max(rim.top, top) + 1.02;
      game.player.state.yaw = Math.atan2(-(spire.x - px), -(spire.z - pz)) + 0.24;
      game.player.state.pitch = -0.2;
      distress(world, crumble, scene, { x: rim.x, z: rim.z }, 12);
    }
    setRun(game, { crystals: 2, placed: 18, broken: 21, score: 20, time: 74, selected: 1 });
    return 'player';
  }

  if (name === 'crumble') {
    hud.setHudVisible(true);
    const spawn = world.spawnPoint();
    const edge = world
      .rimBlocks()
      .sort(
        (a, b) =>
          Math.hypot(a.x - spawn.x, a.z - spawn.z) - Math.hypot(b.x - spawn.x, b.z - spawn.z),
      )[0];
    if (edge) {
      const cx = middle(world);
      let dx = edge.x + 0.5 - cx;
      let dz = edge.z + 0.5 - cx;
      const length = Math.hypot(dx, dz) || 1;
      dx /= length;
      dz /= length;
      const px = edge.x + 0.5 - dx * 4.6;
      const pz = edge.z + 0.5 - dz * 4.6;
      const top = world.topAt(Math.floor(px), Math.floor(pz));
      game.player.state.x = px;
      game.player.state.z = pz;
      game.player.state.y = Math.max(edge.y, top) + 1.02;
      game.player.state.yaw = Math.atan2(-(edge.x + 0.5 - px), -(edge.z + 0.5 - pz));
      game.player.state.pitch = -0.34;
      distress(world, crumble, scene, { x: edge.x, z: edge.z }, 18);
      // A few blocks already gone: the bite the cracks are widening.
      for (const block of world.rimBlocks().slice(0, 6)) world.set(block.x, block.y, block.z, AIR);
      for (let i = 0; i < 4; i++) {
        scene.spawnDebris(edge.x + (i % 2 === 0 ? 1 : -1), edge.y - 2 - i, edge.z, BLOCKS[LOAM].chip, 0.85, 1.6);
      }
    }
    setRun(game, { crystals: 4, placed: 26, broken: 30, score: 30, time: 118, selected: 1 });
    return 'player';
  }

  if (name === 'end') {
    hud.setHudVisible(false);
    const spawn = world.spawnPoint();
    const edge = world
      .rimBlocks()
      .sort(
        (a, b) =>
          Math.hypot(a.x - spawn.x, a.z - spawn.z) - Math.hypot(b.x - spawn.x, b.z - spawn.z),
      )[0];
    if (edge) {
      distress(world, crumble, scene, { x: edge.x, z: edge.z }, 20);
      for (let dx = -5; dx <= 5; dx++) {
        for (let dz = -5; dz <= 5; dz++) {
          if (Math.hypot(dx, dz) > 4.5) continue;
          const top = world.topAt(edge.x + dx, edge.z + dz);
          for (let y = top; y > top - 3; y--) world.set(edge.x + dx, y, edge.z + dz, AIR);
        }
      }
      for (let i = 0; i < 8; i++) {
        scene.spawnDebris(edge.x + (i - 4) * 0.9, edge.y - 1 - i * 0.6, edge.z + (i % 3) - 1, BLOCKS[i % 2 === 0 ? LOAM : RIME].chip, 0.9, 1.8);
      }
    }
    hud.showOver({
      won: false,
      reason: 'The rim under your last bridge gave way and the island let you go.',
      score: 31,
      crystals: 4,
      placed: 27,
      time: 141,
    });
    const cx = middle(world);
    camera.position.set(cx + 34, 33, cx + 36);
    camera.lookAt(cx, 11, cx);
    return 'fixed';
  }

  // Unknown scene: show the title rather than a broken page.
  hud.setHudVisible(false);
  hud.showTitle(true);
  const cx = middle(world);
  camera.position.set(cx + 46, 41, cx + 46);
  camera.lookAt(cx, 14, cx);
  return 'fixed';
}
