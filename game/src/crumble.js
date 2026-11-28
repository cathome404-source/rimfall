// The twist. Waves of rim blocks are chosen near the player, cracked in two visible stages, then
// removed; anything left unsupported above a removed block follows it down. The scheduler knows about
// blocks and time only, and reports through callbacks so the renderer and sound stay separate.

import { AIR, CRUMBLE } from './config.js';
import { createRandom } from './random.js';

export function createCrumble({ onCrack, onRemove } = {}) {
  let world = null;
  let rng = createRandom(1);
  const pending = new Map();
  let waveTimer = CRUMBLE.firstWave;
  let interval = CRUMBLE.interval;
  let waves = 0;
  let removed = 0;
  let elapsed = 0;

  const keyOf = (x, y, z) => `${x},${y},${z}`;

  function reset(nextWorld) {
    world = nextWorld;
    rng = createRandom(nextWorld.seed ^ 0x51ed270b);
    pending.clear();
    waveTimer = CRUMBLE.firstWave;
    interval = CRUMBLE.interval;
    waves = 0;
    removed = 0;
    elapsed = 0;
  }

  /** The crack stage shown on a block: 0 stable, 1 hairline, 2 about to go. */
  function crackAt(x, y, z) {
    const entry = pending.get(keyOf(x, y, z));
    return entry === undefined ? 0 : entry.stage;
  }

  /** Stage a block by hand (used by the screenshot scenes and by unsupported-block cascades). */
  function forceCrack(x, y, z, stage = 1, delay = CRUMBLE.stageTime) {
    if (world === null || !world.solid(x, y, z)) return;
    pending.set(keyOf(x, y, z), { x, y, z, stage: Math.min(2, stage), timer: delay });
    onCrack?.(x, y, z);
  }

  /** Stop tracking a block (the player mined it first). */
  function cancel(x, y, z) {
    if (pending.delete(keyOf(x, y, z))) onCrack?.(x, y, z);
  }

  /** Pick a wave: mostly rim blocks close to the player, the rest anywhere on the edge. */
  function spawnWave(playerPos) {
    const open = world
      .rimBlocks()
      .filter((b) => !pending.has(keyOf(b.x, b.y, b.z)));
    if (open.length === 0) return;

    const distance = (b) =>
      playerPos === undefined ? 0 : Math.hypot(b.x + 0.5 - playerPos.x, b.z + 0.5 - playerPos.z);
    open.sort((a, b) => distance(a) - distance(b));

    const pool = playerPos !== undefined && rng.next() < 0.75 ? open.slice(0, 26) : open;
    const size = Math.min(open.length, CRUMBLE.batchMax, CRUMBLE.batch + Math.floor(waves / 4));
    const chosen = new Set();
    let attempts = 0;
    while (chosen.size < size && attempts < size * 12) {
      attempts++;
      chosen.add(pool[Math.floor(rng.next() * pool.length)]);
    }

    for (const b of chosen) {
      pending.set(keyOf(b.x, b.y, b.z), {
        x: b.x,
        y: b.y,
        z: b.z,
        stage: 1,
        timer: CRUMBLE.stageTime * (0.85 + rng.next() * 0.45),
      });
      onCrack?.(b.x, b.y, b.z);
    }
    waves++;
  }

  /** Step the crumble clock; call once per fixed step while the run is live. */
  function update(dt, playerPos) {
    if (world === null) return;
    elapsed += dt;
    waveTimer -= dt;
    if (waveTimer <= 0) {
      spawnWave(playerPos);
      interval = Math.max(CRUMBLE.intervalMin, interval - CRUMBLE.intervalStep);
      waveTimer = interval;
    }

    const doomed = [];
    for (const entry of pending.values()) {
      entry.timer -= dt;
      if (entry.timer > 0) continue;
      if (entry.stage === 1) {
        entry.stage = 2;
        entry.timer = CRUMBLE.stageTime * 0.62;
        onCrack?.(entry.x, entry.y, entry.z);
      } else {
        doomed.push(entry);
      }
    }

    for (const entry of doomed) {
      const key = keyOf(entry.x, entry.y, entry.z);
      if (!pending.delete(key)) continue;
      const id = world.get(entry.x, entry.y, entry.z);
      if (id === AIR) continue;
      world.set(entry.x, entry.y, entry.z, AIR);
      removed++;
      onRemove?.(entry.x, entry.y, entry.z, id);

      // Anything that was resting on it loses its support and follows a moment later.
      for (let dy = 1; dy <= 4; dy++) {
        const y = entry.y + dy;
        if (world.get(entry.x, y, entry.z) === AIR) break;
        const aboveKey = keyOf(entry.x, y, entry.z);
        if (pending.has(aboveKey)) continue;
        pending.set(aboveKey, { x: entry.x, y, z: entry.z, stage: 2, timer: 0.16 + dy * 0.08 });
        onCrack?.(entry.x, y, entry.z);
      }
    }
  }

  return {
    reset,
    update,
    crackAt,
    forceCrack,
    cancel,
    pendingCount: () => pending.size,
    removedCount: () => removed,
    waveCount: () => waves,
    elapsed: () => elapsed,
  };
}
