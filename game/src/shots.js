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
    // The title panel docks left, so the island is framed to its right: look a little left of the
    // middle from closer in, and the whole island (with its spires) sits clear of the panel.
    const offset = 20 / Math.SQRT2;
    camera.position.set(cx + 40, 38, cx + 40);
    camera.lookAt(cx - offset, 15, cx + offset);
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
    const near = world
      .rimBlocks()
      .sort(
        (a, b) =>
          Math.hypot(a.x - spawn.x, a.z - spawn.z) - Math.hypot(b.x - spawn.x, b.z - spawn.z),
      );
    const edge = near[0];
    if (edge) {
      const cx = middle(world);
      let dx = edge.x + 0.5 - cx;
      let dz = edge.z + 0.5 - cx;
      const length = Math.hypot(dx, dz) || 1;
      dx /= length;
      dz /= length;
      const ex = edge.x + 0.5;
      const ez = edge.z + 0.5;
      // The player stands just inside the rim (the HUD is theirs); the shot looks at their edge from
      // a step outside it, so the cracked top faces, the bite and the drop are all in frame.
      const px = ex - dx * 3.2;
      const pz = ez - dz * 3.2;
      const top = world.topAt(Math.floor(px), Math.floor(pz));
      game.player.state.x = px;
      game.player.state.z = pz;
      game.player.state.y = Math.max(edge.y, top) + 1.02;
      game.player.state.yaw = Math.atan2(-(ex - px), -(ez - pz));
      game.player.state.pitch = -0.4;

      // The bite the cracks are widening: the nearest blocks of the rim are already gone.
      for (const block of near.slice(0, 7)) world.set(block.x, block.y, block.z, AIR);
      distress(world, crumble, scene, { x: edge.x, z: edge.z }, 20);

      // Chunks falling off the broken edge, caught in the air a moment after they let go.
      for (let i = 0; i < 8; i++) {
        scene.spawnDebris(
          ex - dx * (0.4 + (i % 3) * 0.7) + dz * ((i % 2) - 0.5),
          edge.y - 1.4 - i * 0.8,
          ez - dz * (0.4 + (i % 3) * 0.7) - dx * ((i % 2) - 0.5),
          BLOCKS[i % 2 === 0 ? LOAM : SLATE].chip,
          0.85,
          1.6,
        );
      }
      for (let i = 0; i < 12; i++) scene.updateEffects(0.05);

      camera.position.set(ex + dx * 8 - dz * 3.5, edge.y + 7.5, ez + dz * 8 + dx * 3.5);
      camera.lookAt(ex - dx * 2.5, edge.y - 2.5, ez - dz * 2.5);
    }
    setRun(game, { crystals: 4, placed: 26, broken: 30, score: 30, time: 118, selected: 1 });
    return 'fixed';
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
