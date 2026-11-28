// Rimfall's art: every block face is painted into a 16x16 pixel tile on one atlas canvas at boot.
// Each block has a top, side and underside tile, and each of those has two cracked variants, so the
// crumbling rim can show damage without extra materials. Nothing is loaded from the network.

import { BLOCKS } from './config.js';
import { createRandom } from './random.js';

/** One texture tile's edge, in pixels. */
export const ATLAS_TILE = 16;
/** The atlas is this many tiles wide and tall. */
export const ATLAS_COLS = 16;

/** Where a face's tile sits in the atlas: nine tiles per block (three faces, three crack stages). */
export function tileIndex(blockId, face, crack) {
  return blockId * 9 + face * 3 + crack;
}

/** A tile's clamped UV rectangle on the atlas (flipY is on, so v grows upward). */
export function tileUv(blockId, face, crack) {
  const tile = tileIndex(blockId, face, crack);
  const col = tile % ATLAS_COLS;
  const row = Math.floor(tile / ATLAS_COLS);
  return {
    u0: (col + 0.25) / ATLAS_COLS,
    u1: (col + 0.75) / ATLAS_COLS,
    v0: 1 - (row + 0.75) / ATLAS_COLS,
    v1: 1 - (row + 0.25) / ATLAS_COLS,
  };
}

// Harlequin palettes: a few shades per face so the tiles read as material, not flat colour.
const PALETTES = {
  1: { top: ['#6da84b', '#77b352', '#5f9a42', '#82bd5c', '#548f3b'], side: ['#7e5a3a', '#8a6442', '#6f4e31', '#946c48'], bottom: ['#77522f', '#815a35', '#6c4a2a', '#8a6139'] },
  2: { top: ['#8a5f3c', '#946845', '#7d5535', '#8f6440'], side: ['#8a5f3c', '#946845', '#7d5535', '#79512f'], bottom: ['#7a5233', '#835a39', '#6f4a2c', '#8b613d'] },
  3: { top: ['#90959c', '#989da4', '#878c93', '#9aa0a6'], side: ['#8c9198', '#959aa1', '#83888f', '#9aa0a6'], bottom: ['#7d828a', '#868b93', '#747981', '#8d929a'] },
  4: { top: ['#5b5565', '#635d6d', '#524d5c', '#686272'], side: ['#575261', '#605a6a', '#4f4a58', '#655f6f'], bottom: ['#4a4553', '#534e5c', '#433f4c', '#585262'] },
  5: { top: ['#b28a58', '#a07a4a', '#bf9563', '#8f6c40'], side: ['#6d4c31', '#775336', '#5f412a', '#805a3a'], bottom: ['#b28a58', '#a07a4a', '#bf9563', '#8f6c40'] },
  6: { top: ['#57a862', '#4b9a58', '#5fb06a', '#428c4e'], side: ['#4b9a58', '#428c4e', '#57a862', '#3b7c45'], bottom: ['#3f8a4c', '#377c43', '#478f55', '#32703c'] },
  7: { top: ['#e2ca86', '#e9d394', '#d9bf79', '#efdb9d'], side: ['#dcc37e', '#e4cd8b', '#d3b96f', '#cbb066'], bottom: ['#cfb46c', '#d7bd77', '#c5a95f', '#dcc281'] },
  8: { top: ['#7e8794', '#868f9c', '#767f8c', '#8d96a2'], side: ['#7e8794', '#868f9c', '#767f8c', '#8d96a2'], bottom: ['#6f7885', '#77808d', '#68717e', '#7e8794'] },
  9: { top: ['#c6f0f5', '#b7e6ee', '#d2f5f8', '#a7dae6'], side: ['#b7e6ee', '#c6f0f5', '#a7dae6', '#d2f5f8'], bottom: ['#a4d5e1', '#aedde8', '#98c9d6', '#b7e6ee'] },
  10: { top: ['#7d8a72', '#86947b', '#71805f', '#8f9c84'], side: ['#7d8a72', '#86947b', '#71805f', '#6d7a64'], bottom: ['#6d7a64', '#76836d', '#62705a', '#7e8b76'] },
};

const grass = ['#5f9a42', '#6ba94c', '#548f3b', '#77b352'];

/** Paints one tile: base speckle, then the material's markings, then any cracks. */
function paintTile(ctx, ox, oy, blockId, face, crack) {
  const rnd = createRandom(blockId * 10007 + face * 131 + crack * 17 + 5);
  const palette = (PALETTES[blockId] ?? PALETTES[2])[face === 0 ? 'top' : face === 2 ? 'bottom' : 'side'];

  for (let py = 0; py < 16; py++) {
    for (let px = 0; px < 16; px++) {
      let color = palette[Math.floor(rnd.next() * palette.length)];

      if (blockId === 5 && face === 1 && px % 5 === 2 && py % 7 !== 6) color = '#523721';
      if (blockId === 5 && face !== 1) {
        const d = Math.hypot(px - 7.5, py - 7.5);
        if (Math.floor(d) % 3 === 0) color = '#8f6c40';
      }
      if (blockId === 3 && face === 1 && (py === 6 || py === 12)) color = '#747980';
      if (blockId === 4 && (px + py) % 7 === 0) color = '#6b6474';
      if (blockId === 10 && py > 9 && px < 11 && rnd.next() < 0.45) color = '#6d845f';
      if (blockId === 7 && face !== 0 && (py === 5 || py === 11) && px % 8 < 5) color = '#c7aa5f';
      if (blockId === 9 && (px - py + 32) % 9 === 0) color = '#e2fbfd';

      ctx.fillStyle = color;
      ctx.fillRect(ox + px, oy + py, 1, 1);
    }
  }

  // Sprig's side is loam with a jagged band of grass along the top.
  if (blockId === 1 && face === 1) {
    for (let px = 0; px < 16; px++) {
      const depth = 3 + (rnd.next() < 0.5 ? 0 : 1);
      for (let py = 0; py < depth; py++) {
        ctx.fillStyle = grass[Math.floor(rnd.next() * grass.length)];
        ctx.fillRect(ox + px, oy + py, 1, 1);
      }
    }
  }

  if (blockId === 1 && face === 0) {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = '#4a7d33';
      ctx.fillRect(ox + rnd.int(0, 15), oy + rnd.int(0, 15), 1, rnd.next() < 0.4 ? 2 : 1);
    }
  }

  if (blockId === 2) {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#5f412a';
      ctx.fillRect(ox + rnd.int(0, 15), oy + rnd.int(0, 15), 1, 1);
    }
  }

  if (blockId === 6) {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = '#2f6138';
      ctx.fillRect(ox + rnd.int(0, 15), oy + rnd.int(0, 15), 1, 1);
    }
  }

  if (blockId === 8) {
    // Three bright crystal shards caught in the slate.
    for (let i = 0; i < 3; i++) {
      const bx = 2 + i * 5 + rnd.int(0, 1);
      const by = 3 + rnd.int(0, 7);
      ctx.fillStyle = i === 1 ? '#a9fbff' : '#6fe6f2';
      ctx.fillRect(ox + bx, oy + by, 2, 4);
      ctx.fillStyle = '#37c6dd';
      ctx.fillRect(ox + bx, oy + by + 4, 2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + bx, oy + by, 1, 1);
    }
  }

  if (crack > 0) drawCracks(ctx, ox, oy, crack, rnd);
}

/** Two dark jagged faults at stage one, more plus a warm glow at stage two. */
function drawCracks(ctx, ox, oy, stage, rnd) {
  const faults = stage === 1 ? 2 : 4;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < faults; i++) {
    let x = stage === 1 ? rnd.int(3, 12) : rnd.int(0, 15);
    let y = stage === 1 ? (i % 2 === 0 ? 0 : 15) : rnd.int(0, 15);
    ctx.moveTo(ox + x + 0.5, oy + y + 0.5);
    const steps = 3 + rnd.int(0, 2);
    for (let s = 0; s < steps; s++) {
      x = Math.max(0, Math.min(15, x + rnd.int(-3, 3)));
      y = Math.max(0, Math.min(15, y + rnd.int(-4, 4)));
      ctx.lineTo(ox + x + 0.5, oy + y + 0.5);
    }
  }
  ctx.strokeStyle = 'rgba(18, 12, 8, 0.82)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (stage === 2) {
    ctx.fillStyle = 'rgba(12, 7, 4, 0.13)';
    ctx.fillRect(ox, oy, 16, 16);
    ctx.beginPath();
    ctx.moveTo(ox + 2.5, oy + 3.5);
    ctx.lineTo(ox + 7.5, oy + 7.5);
    ctx.lineTo(ox + 5.5, oy + 12.5);
    ctx.strokeStyle = 'rgba(255, 214, 150, 0.55)';
    ctx.stroke();
  }
  ctx.restore();
}

/** Paint the whole atlas; call once the document exists. */
export function paintAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * ATLAS_TILE;
  canvas.height = ATLAS_COLS * ATLAS_TILE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let id = 1; id < BLOCKS.length; id++) {
    for (let face = 0; face < 3; face++) {
      for (let crack = 0; crack < 3; crack++) {
        const tile = tileIndex(id, face, crack);
        const ox = (tile % ATLAS_COLS) * ATLAS_TILE;
        const oy = Math.floor(tile / ATLAS_COLS) * ATLAS_TILE;
        paintTile(ctx, ox, oy, id, face, crack);
      }
    }
  }
  return canvas;
}

/** Draw one block's side tile into a small canvas for the hotbar. */
export function drawBlockIcon(canvas, atlas, blockId) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);
  const tile = tileIndex(blockId, 1, 0);
  const sx = (tile % ATLAS_COLS) * ATLAS_TILE;
  const sy = Math.floor(tile / ATLAS_COLS) * ATLAS_TILE;
  ctx.drawImage(atlas, sx, sy, ATLAS_TILE, ATLAS_TILE, 2, 2, size - 4, size - 4);
  // A sliver of the top face, so the icon reads as a block rather than a swatch.
  const top = tileIndex(blockId, 0, 0);
  ctx.drawImage(
    atlas,
    (top % ATLAS_COLS) * ATLAS_TILE,
    Math.floor(top / ATLAS_COLS) * ATLAS_TILE,
    ATLAS_TILE,
    Math.ceil(ATLAS_TILE * 0.45),
    2,
    2,
    size - 4,
    Math.ceil((size - 4) * 0.28),
  );
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
}
