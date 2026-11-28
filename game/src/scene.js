// Rendering. Owns the WebGL renderer, the gradient sky, day light and shadow, the chunk meshes and
// the physical debris the crumbling rim throws off. The game never touches Three.js directly; it asks
// this module to rebuild a chunk at a block, or to throw a handful of coloured cubes into the air.

import { CHUNK, WORLD } from './config.js';
import { buildChunkGeometry } from './mesher.js';

const THREE = globalThis.THREE;
const CHUNKS_X = Math.ceil(WORLD.size / CHUNK);
const CHUNKS_Z = Math.ceil(WORLD.size / CHUNK);

/** A vertical dawn gradient for the sky: indigo overhead, peach at the horizon. */
function paintSky() {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#1e2a52');
  gradient.addColorStop(0.42, '#6a5a8c');
  gradient.addColorStop(0.72, '#c68a92');
  gradient.addColorStop(0.9, '#f6b78f');
  gradient.addColorStop(1, '#f9cda4');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 4, 256);
  return canvas;
}

export function createScene(canvas, atlasCanvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.CanvasTexture(paintSky());
  scene.fog = new THREE.Fog(0xe9b394, 58, 165);

  const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 420);
  camera.rotation.order = 'YXZ';

  const hemi = new THREE.HemisphereLight(0xd4e4ff, 0x6b4a3e, 0.72);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe3bc, 1.08);
  sun.position.set(38, 66, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -52;
  sun.shadow.camera.right = 52;
  sun.shadow.camera.top = 52;
  sun.shadow.camera.bottom = -52;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 180;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(WORLD.size / 2, 12, WORLD.size / 2);
  scene.add(sun);
  scene.add(sun.target);

  const texture = new THREE.CanvasTexture(atlasCanvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;

  const material = new THREE.MeshLambertMaterial({ map: texture, vertexColors: true });
  const chunkMeshes = new Map();
  const dirty = new Set();

  const box = new THREE.BoxGeometry(1, 1, 1);
  const chipBox = new THREE.BoxGeometry(1, 1, 1);
  const debris = [];
  const particles = [];
  const materialCache = new Map();

  function materialFor(color) {
    let mat = materialCache.get(color);
    if (mat === undefined) {
      mat = new THREE.MeshLambertMaterial({ color });
      materialCache.set(color, mat);
    }
    return mat;
  }

  function removeMesh(key) {
    const mesh = chunkMeshes.get(key);
    if (mesh === undefined) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
    chunkMeshes.delete(key);
  }

  function rebuildChunk(world, cx, cz, crackAt) {
    const key = `${cx},${cz}`;
    const geometry = buildChunkGeometry(world, cx, cz, crackAt);
    if (geometry === null) {
      removeMesh(key);
      return;
    }
    let mesh = chunkMeshes.get(key);
    if (mesh === undefined) {
      mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      chunkMeshes.set(key, mesh);
      scene.add(mesh);
    } else {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    }
  }

  function rebuildAll(world, crackAt) {
    for (let cz = 0; cz < CHUNKS_Z; cz++) {
      for (let cx = 0; cx < CHUNKS_X; cx++) rebuildChunk(world, cx, cz, crackAt);
    }
  }

  /** Rebuild the chunk holding a block, and the neighbour across a chunk seam. */
  function markBlock(x, z) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    dirty.add(`${cx},${cz}`);
    if (x % CHUNK === 0 && cx > 0) dirty.add(`${cx - 1},${cz}`);
    if (x % CHUNK === CHUNK - 1 && cx < CHUNKS_X - 1) dirty.add(`${cx + 1},${cz}`);
    if (z % CHUNK === 0 && cz > 0) dirty.add(`${cx},${cz - 1}`);
    if (z % CHUNK === CHUNK - 1 && cz < CHUNKS_Z - 1) dirty.add(`${cx},${cz + 1}`);
  }

  function flushDirty(world, crackAt) {
    if (dirty.size === 0) return;
    for (const key of dirty) {
      const [cx, cz] = key.split(',').map(Number);
      rebuildChunk(world, cx, cz, crackAt);
    }
    dirty.clear();
  }

  /** A whole block breaking loose: tumbles, spins and falls out of the world. */
  function spawnDebris(x, y, z, color, scale = 0.9, kick = 0) {
    if (debris.length > 220) return;
    const mesh = new THREE.Mesh(box, materialFor(color));
    mesh.scale.setScalar(scale);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    mesh.castShadow = true;
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    scene.add(mesh);
    debris.push({
      mesh,
      vx: (Math.random() - 0.5) * (1.2 + kick),
      vy: Math.random() * 1.4 + kick * 0.6,
      vz: (Math.random() - 0.5) * (1.2 + kick),
      spin: (Math.random() - 0.5) * 5,
    });
  }

  /** The puff of chips when a block is struck or set down. */
  function spawnChips(x, y, z, color, count = 9, scale = 0.16) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 260) return;
      const mesh = new THREE.Mesh(chipBox, materialFor(color));
      mesh.scale.setScalar(scale);
      mesh.position.set(
        x + 0.5 + (Math.random() - 0.5) * 0.9,
        y + 0.5 + (Math.random() - 0.5) * 0.9,
        z + 0.5 + (Math.random() - 0.5) * 0.9,
      );
      mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      scene.add(mesh);
      particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 3.4,
        vy: Math.random() * 2.6 + 0.8,
        vz: (Math.random() - 0.5) * 3.4,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        base: scale,
      });
    }
  }

  function updateEffects(dt) {
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.vy -= 23 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.rotation.x += d.spin * dt;
      d.mesh.rotation.z += d.spin * 0.6 * dt;
      if (d.mesh.position.y < -40) {
        scene.remove(d.mesh);
        debris.splice(i, 1);
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.vy -= 15 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 4 * dt;
      p.mesh.rotation.y += 3 * dt;
      p.mesh.scale.setScalar(p.base * Math.max(0.2, p.life / p.maxLife));
    }
  }

  function addSpireGlow(spires) {
    for (const spire of spires) {
      const glow = new THREE.PointLight(0x8ff6ff, 0.65, 20, 2);
      glow.position.set(spire.x, spire.padTop + 2, spire.z);
      scene.add(glow);
    }
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  function render() {
    renderer.render(scene, camera);
  }

  function clearEffects() {
    for (const d of debris) scene.remove(d.mesh);
    for (const p of particles) scene.remove(p.mesh);
    debris.length = 0;
    particles.length = 0;
  }

  window.addEventListener('resize', resize);

  return {
    renderer,
    scene,
    camera,
    material,
    rebuildAll,
    markBlock,
    flushDirty,
    spawnDebris,
    spawnChips,
    updateEffects,
    addSpireGlow,
    render,
    resize,
    clearEffects,
    debris,
    particles,
  };
}
