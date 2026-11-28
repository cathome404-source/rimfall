// Chunk meshing. For each 16x16 column of the world only the faces that touch air are emitted, so
// the island is a few small geometries rather than 131,072 cubes. Cracked blocks pick their cracked
// tile from the atlas, which is how the rim shows its damage.

import { AIR, BLOCKS, CHUNK, WORLD } from './config.js';
import { tileUv } from './textures.js';

const THREE = globalThis.THREE;

// Each face: its neighbour direction, the atlas face slot (0 top, 1 side, 2 underside), a baked
// shade so unlit sides still read, and four corners wound counter-clockwise from outside.
const FACES = [
  { dir: [1, 0, 0], face: 1, shade: 0.9, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { dir: [-1, 0, 0], face: 1, shade: 0.84, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { dir: [0, 1, 0], face: 0, shade: 1, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { dir: [0, -1, 0], face: 2, shade: 0.55, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], face: 1, shade: 0.78, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], face: 1, shade: 0.72, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
const CORNER_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];

/** A small deterministic brightness wobble per block, so large faces are not one flat shade. */
function blockShade(x, y, z) {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0;
  h ^= h >>> 13;
  return 0.92 + ((h >>> 0) % 100) * 0.0009;
}

/**
 * Geometry for one chunk. `crackAt(x, y, z)` returns a crack stage 0..2 (0 when stable) and may be
 * null for a plain build. Null is returned when the chunk has no visible faces.
 */
export function buildChunkGeometry(world, cx, cz, crackAt = null) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const x0 = cx * CHUNK;
  const z0 = cz * CHUNK;
  const x1 = Math.min(x0 + CHUNK, WORLD.size);
  const z1 = Math.min(z0 + CHUNK, WORLD.size);

  for (let z = z0; z < z1; z++) {
    for (let x = x0; x < x1; x++) {
      for (let y = 0; y < WORLD.height; y++) {
        const id = world.get(x, y, z);
        if (id === AIR) continue;
        const block = BLOCKS[id];
        const crack = crackAt === null ? 0 : crackAt(x, y, z) || 0;
        const tint = blockShade(x, y, z);

        for (let f = 0; f < FACES.length; f++) {
          const face = FACES[f];
          const [dx, dy, dz] = face.dir;
          if (world.solid(x + dx, y + dy, z + dz)) continue;

          const uv = tileUv(id, face.face, crack);
          const base = positions.length / 3;
          for (let c = 0; c < 4; c++) {
            const corner = face.corners[c];
            positions.push(x + corner[0], y + corner[1], z + corner[2]);
            normals.push(dx, dy, dz);
            uvs.push(CORNER_UV[c][0] === 0 ? uv.u0 : uv.u1, CORNER_UV[c][1] === 0 ? uv.v0 : uv.v1);
            const shade = face.shade * tint * (block.crystal ? 1.12 : 1);
            colors.push(shade * 0.98, shade, shade * 0.99);
          }
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
  }

  if (indices.length === 0) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
