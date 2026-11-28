// The world: one seeded floating island, generated into a flat Uint8Array of blocks, plus the three
// detached sky-crystal spires the player bridges toward. This module is pure data and geometry-free
// math, so the generators can also be exercised outside a browser.
//
// Coordinates: x and z run 0..63, y runs 0..31 and grows upward. A block at (x, y, z) occupies the
// unit cube from (x, y, z) to (x + 1, y + 1, z + 1).

import {
  AIR,
  ASHROCK,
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
  WORLD,
} from './config.js';
import { createNoise2, createRandom, fbm } from './random.js';

const SIZE = WORLD.size;
const HEIGHT = WORLD.height;
const CENTER = (SIZE - 1) / 2;

/** The blocks that may crack and fall: island soil and stone, never leaves, trunks or the spires. */
const CRUMBLING = new Set([SPRIG, LOAM, SLATE, ASHROCK, SUNSAND, MOSSTONE, SKYSHARD, RIME]);

export function createWorld(seed) {
  const raw = new Uint8Array(SIZE * SIZE * HEIGHT);
  /** The ground height of the main island's columns, or -1 for open sky; set once per generation. */
  const ground = new Int16Array(SIZE * SIZE).fill(-1);
  const spires = [];

  const index = (x, y, z) => (y * SIZE + z) * SIZE + x;
  const inside = (x, y, z) => x >= 0 && x < SIZE && y >= 0 && y < HEIGHT && z >= 0 && z < SIZE;

  function get(x, y, z) {
    return inside(x, y, z) ? raw[index(x, y, z)] : AIR;
  }

  function set(x, y, z, id) {
    if (inside(x, y, z)) raw[index(x, y, z)] = id;
  }

  function solid(x, y, z) {
    return BLOCKS[get(x, y, z)].solid;
  }

  /** The highest solid block in a column, or -1 for an empty column. */
  function topAt(x, z) {
    if (x < 0 || x >= SIZE || z < 0 || z >= SIZE) return -1;
    for (let y = HEIGHT - 1; y >= 0; y--) if (raw[index(x, y, z)] !== AIR) return y;
    return -1;
  }

  /** The height of the walkable main-island ground in a column, or -1 when there is none. */
  function surfaceAt(x, z) {
    if (x < 0 || x >= SIZE || z < 0 || z >= SIZE) return -1;
    return ground[z * SIZE + x];
  }

  // ---------------------------------------------------------------- generation

  function generate() {
    raw.fill(AIR);
    ground.fill(-1);
    spires.length = 0;

    const rnd = createRandom(seed);
    const nShore = createNoise2(seed ^ 0x9e3779b9);
    const nHill = createNoise2(seed ^ 0x51ab2f19);
    const nDetail = createNoise2(seed ^ 0x2c6f9a11);
    const nTint = createNoise2(seed ^ 0x7f01c3d5);

    const shoreAt = (x, z) =>
      20.5 +
      6.8 * fbm(nShore, x * 0.052, z * 0.052, 3) +
      2.4 * (nDetail(x * 0.16, z * 0.16) - 0.5);

    for (let z = 0; z < SIZE; z++) {
      for (let x = 0; x < SIZE; x++) {
        const dx = x - CENTER;
        const dz = z - CENTER;
        const dist = Math.hypot(dx, dz);
        const shore = shoreAt(x, z);
        if (dist > shore) continue;

        const inland = 1 - Math.min(1, dist / Math.max(1, shore));
        let top = 13 + Math.round(7 * fbm(nHill, x * 0.058, z * 0.058, 3));
        top -= Math.round(5 * (1 - inland) ** 2.2);
        top = Math.max(8, Math.min(HEIGHT - 10, top));
        const depth = 3 + Math.round(12 * inland) + Math.round(2 * nDetail(x * 0.2, z * 0.2));
        const bottom = Math.max(1, top - depth);

        const beach = inland < 0.16 || (inland < 0.4 && fbm(nTint, x * 0.09, z * 0.09, 2) > 0.74);
        ground[z * SIZE + x] = top;

        for (let y = bottom; y <= top; y++) {
          const belowTop = top - y;
          let id;
          if (belowTop === 0) id = beach ? SUNSAND : SPRIG;
          else if (belowTop <= 2) id = beach ? SUNSAND : LOAM;
          else if (y < 8) id = ASHROCK;
          else id = SLATE;

          if (id === SLATE && belowTop > 3 && y > 10 && nDetail(x * 0.21, z * 0.21) > 0.72) id = MOSSTONE;
          if (belowTop >= 3 && y < top - 2 && rnd.next() < (y < 10 ? 0.02 : 0.004)) id = SKYSHARD;
          if (y <= bottom + 1 && rnd.next() < 0.4) id = RIME;
          set(x, y, z, id);
        }
      }
    }

    // Trees: a trunk of briarwood with a rounded frond canopy, kept clear of the middle and of each other.
    const trees = [];
    let attempts = 0;
    while (trees.length < 10 && attempts < 500) {
      attempts++;
      const x = rnd.int(4, SIZE - 5);
      const z = rnd.int(4, SIZE - 5);
      const top = ground[z * SIZE + x];
      if (top < 0 || get(x, top, z) !== SPRIG) continue;
      if (Math.hypot(x - CENTER, z - CENTER) < 5) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) continue;
      trees.push({ x, z });

      const trunk = rnd.int(3, 5);
      for (let i = 1; i <= trunk; i++) set(x, top + i, z, BRIARWOOD);
      const crown = top + trunk;
      for (let dy = -1; dy <= 2; dy++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dx = -2; dx <= 2; dx++) {
            const radius = Math.hypot(dx, dz);
            if (radius > 2.05) continue;
            if (dy === 2 && radius > 1.6) continue;
            if (dy === -1 && radius > 1.5) continue;
            if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
            if (get(x + dx, crown + dy, z + dz) !== AIR) continue;
            set(x + dx, crown + dy, z + dz, FROND);
          }
        }
      }
    }

    // Three detached spires of rime and sky-crystal, each a short bridge-run beyond the island's edge.
    const angles = [rnd.range(-0.2, 0.1), rnd.range(1.9, 2.3), rnd.range(4.2, 4.7)];
    for (let i = 0; i < angles.length; i++) {
      const angle = angles[i];
      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);

      let lastR = 8;
      let rimTop = 14;
      for (let r = 9; r <= 31; r += 0.5) {
        const sx = Math.floor(CENTER + dirX * r);
        const sz = Math.floor(CENTER + dirZ * r);
        if (sx < 0 || sx >= SIZE || sz < 0 || sz >= SIZE) break;
        const top = ground[sz * SIZE + sx];
        if (top >= 0) {
          lastR = r;
          rimTop = top;
        }
      }

      const gap = 4.5 + i * 1.5;
      const sx = Math.max(3, Math.min(SIZE - 4, Math.round(CENTER + dirX * (lastR + gap))));
      const sz = Math.max(3, Math.min(SIZE - 4, Math.round(CENTER + dirZ * (lastR + gap))));
      const padTop = Math.max(10, Math.min(21, rimTop));

      // Two layers of rime pad, ragged at the corners, with a stone shoulder beneath.
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const r = Math.hypot(dx, dz);
          if (r > 1.85) continue;
          set(sx + dx, padTop - 1, sz + dz, RIME);
          if (r <= 1.15) set(sx + dx, padTop - 2, sz + dz, SLATE);
          if (r <= 0.8) set(sx + dx, padTop - 3, sz + dz, ASHROCK);
        }
      }

      // The crystal column: three sky-shards, ringed by rime teeth and a floating halo.
      const column = 2 + (i === 1 ? 1 : 0);
      for (let y = padTop; y < padTop + column; y++) set(sx, y, sz, SKYSHARD);
      set(sx + 1, padTop, sz, RIME);
      set(sx - 1, padTop, sz, RIME);
      set(sx, padTop, sz + 1, RIME);
      set(sx, padTop, sz - 1, RIME);
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
        set(sx + dx, padTop + (i === 2 ? 1 : 0), sz + dz, RIME);
      }
      // A taut ring of rime floating a little above the spire.
      const haloY = padTop + column + 2;
      for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1]]) {
        set(sx + dx, haloY + (Math.abs(dx) + Math.abs(dz) > 2 ? 1 : 0), sz + dz, RIME);
      }

      spires.push({ x: sx + 0.5, z: sz + 0.5, padTop, angle, rimR: lastR });
    }

    return api;
  }

  // ---------------------------------------------------------------- queries

  /** True when a column is off the main island (or outside the world): the rim's other side. */
  function offIsland(x, z) {
    if (x < 0 || x >= SIZE || z < 0 || z >= SIZE) return true;
    return ground[z * SIZE + x] < 0;
  }

  /**
   * Every solid block on the island's outer edge that can crack: within eight storeys of its
   * column's top, with open sky on at least one side that faces off the island. Holes inland, trees
   * and the detached spires are left out, so the crumble only ever eats the rim.
   */
  function rimBlocks() {
    const out = [];
    for (let z = 0; z < SIZE; z++) {
      for (let x = 0; x < SIZE; x++) {
        if (ground[z * SIZE + x] < 0) continue;
        const top = topAt(x, z);
        if (top < 0) continue;
        const low = Math.max(0, top - 7);
        for (let y = top; y >= low; y--) {
          const id = raw[index(x, y, z)];
          if (id === AIR || !CRUMBLING.has(id)) continue;
          const open =
            (offIsland(x + 1, z) && get(x + 1, y, z) === AIR) ||
            (offIsland(x - 1, z) && get(x - 1, y, z) === AIR) ||
            (offIsland(x, z + 1) && get(x, y, z + 1) === AIR) ||
            (offIsland(x, z - 1) && get(x, y, z - 1) === AIR);
          if (open) out.push({ x, y, z });
        }
      }
    }
    return out;
  }

  /** How many main-island columns still hold a block (the island's living area). */
  function columnCount() {
    let n = 0;
    for (let i = 0; i < ground.length; i++) if (ground[i] >= 0 && topAt(i % SIZE, (i / SIZE) | 0) >= 0) n++;
    return n;
  }

  /** A safe spawn: the open ground column nearest the island's middle, facing the first spire. */
  function spawnPoint() {
    let best = null;
    for (let z = 0; z < SIZE; z++) {
      for (let x = 0; x < SIZE; x++) {
        if (ground[z * SIZE + x] < 0) continue;
        const top = topAt(x, z);
        if (top < 0 || get(x, top + 1, z) !== AIR || get(x, top + 2, z) !== AIR) continue;
        const d = Math.hypot(x - CENTER, z - CENTER);
        if (best === null || d < best.d) best = { x, z, top, d };
      }
    }
    if (best === null) return { x: CENTER + 0.5, y: 18, z: CENTER + 0.5, yaw: 0 };
    const spire = spires[0];
    const yaw = spire ? Math.atan2(-(spire.x - (best.x + 0.5)), -(spire.z - (best.z + 0.5))) : 0;
    return { x: best.x + 0.5, y: best.top + 1.02, z: best.z + 0.5, yaw };
  }

  const api = {
    seed,
    size: SIZE,
    height: HEIGHT,
    spires,
    get,
    set,
    solid,
    topAt,
    surfaceAt,
    rimBlocks,
    columnCount,
    spawnPoint,
    generate,
  };

  return api;
}
