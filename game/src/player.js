// The player's body and reach. Movement is a small AABB swept axis by axis against the voxel grid;
// looking is yaw and pitch; breaking and placing use a short ray through the block grid. No Three.js
// here, so the physics is easy to reason about on its own.

import { PLAYER } from './config.js';

const HALF = PLAYER.radius;
const HEIGHT = PLAYER.height;

export function createPlayer(world) {
  const state = {
    x: 32,
    y: 20,
    z: 32,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: -0.08,
    onGround: false,
  };

  /** Whether a body standing with its feet at (x, y, z) overlaps a solid block. */
  function collides(x, y, z) {
    const x0 = Math.floor(x - HALF);
    const x1 = Math.floor(x + HALF);
    const y0 = Math.floor(y + 0.0001);
    const y1 = Math.floor(y + HEIGHT - 0.0001);
    const z0 = Math.floor(z - HALF);
    const z1 = Math.floor(z + HALF);
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) {
          if (world.solid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Whether placing a block at (x, y, z) would push it into the player's body. */
  function overlapsBlock(x, y, z) {
    return (
      x + 1 > state.x - HALF &&
      x < state.x + HALF &&
      y + 1 > state.y &&
      y < state.y + HEIGHT &&
      z + 1 > state.z - HALF &&
      z < state.z + HALF
    );
  }

  function setSpawn(spawn) {
    state.x = spawn.x;
    state.y = spawn.y;
    state.z = spawn.z;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.yaw = spawn.yaw ?? 0;
    state.pitch = spawn.pitch ?? -0.06;
    state.onGround = false;
  }

  /**
   * Advance one step. `move` is {forward, right} in -1..1 (strafe and walk), jump is a boolean held
   * this step. Returns whether the player left the ground this step.
   */
  function update(dt, move, jump) {
    const sin = Math.sin(state.yaw);
    const cos = Math.cos(state.yaw);
    let wx = -sin * move.forward + cos * move.right;
    let wz = -cos * move.forward - sin * move.right;
    const length = Math.hypot(wx, wz);
    if (length > 1e-5) {
      wx /= length;
      wz /= length;
    }
    const blend = 1 - Math.exp(-16 * dt);
    state.vx += (wx * PLAYER.speed - state.vx) * blend;
    state.vz += (wz * PLAYER.speed - state.vz) * blend;

    let jumped = false;
    if (jump && state.onGround) {
      state.vy = PLAYER.jump;
      state.onGround = false;
      jumped = true;
    }
    state.vy = Math.max(-42, state.vy - PLAYER.gravity * dt);

    state.y += state.vy * dt;
    if (collides(state.x, state.y, state.z)) {
      state.y -= state.vy * dt;
      if (state.vy <= 0) state.onGround = true;
      state.vy = 0;
    } else if (state.vy < -0.001) {
      state.onGround = false;
    }

    state.x += state.vx * dt;
    if (collides(state.x, state.y, state.z)) {
      state.x -= state.vx * dt;
      state.vx = 0;
    }

    state.z += state.vz * dt;
    if (collides(state.x, state.y, state.z)) {
      state.z -= state.vz * dt;
      state.vz = 0;
    }

    return jumped;
  }

  /** The eye's position, where the camera sits and the block ray starts. */
  function eye() {
    return { x: state.x, y: state.y + PLAYER.eye, z: state.z };
  }

  /** The view direction for the current yaw and pitch. */
  function look() {
    const cosPitch = Math.cos(state.pitch);
    return {
      x: -Math.sin(state.yaw) * cosPitch,
      y: Math.sin(state.pitch),
      z: -Math.cos(state.yaw) * cosPitch,
    };
  }

  /**
   * March a ray through the block grid. Returns the first solid block, the face normal it was hit
   * on (the direction back toward the ray's origin), and the adjacent empty cell for placement.
   */
  function raycast(maxDist = PLAYER.reach) {
    const origin = eye();
    const dir = look();
    let lastX = Math.floor(origin.x);
    let lastY = Math.floor(origin.y);
    let lastZ = Math.floor(origin.z);
    const step = 0.02;
    for (let t = 0; t <= maxDist; t += step) {
      const x = Math.floor(origin.x + dir.x * t);
      const y = Math.floor(origin.y + dir.y * t);
      const z = Math.floor(origin.z + dir.z * t);
      if (x === lastX && y === lastY && z === lastZ) continue;
      if (world.solid(x, y, z)) {
        if (y < 0 || y >= world.height) return null;
        return {
          x,
          y,
          z,
          nx: lastX - x,
          ny: lastY - y,
          nz: lastZ - z,
          placeX: lastX,
          placeY: lastY,
          placeZ: lastZ,
        };
      }
      lastX = x;
      lastY = y;
      lastZ = z;
    }
    return null;
  }

  return { state, setSpawn, update, eye, look, raycast, collides, overlapsBlock };
}
