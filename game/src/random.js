// Rimfall's randomness: one small seeded PRNG (mulberry32) and two-dimensional value noise built on
// an integer hash. Every world is reproducible from its seed; nothing here touches the page.

/** A seeded generator: next() is 0..1, plus the range, int and pick shortcuts the generators use. */
export function createRandom(seed) {
  let a = (Number.isFinite(seed) ? seed : 1) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}

/** A stable 0..1 hash of two integers and a seed. */
function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ (seed | 0);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smoothstep, for interpolating noise without grid lines. */
const smooth = (t) => t * t * (3 - 2 * t);

/** A seeded value-noise field: noise(x, y) is 0..1 and repeats no coarser than the seed allows. */
export function createNoise2(seed) {
  const s = seed >>> 0;
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a = hash2(x0, y0, s);
    const b = hash2(x0 + 1, y0, s);
    const c = hash2(x0, y0 + 1, s);
    const d = hash2(x0 + 1, y0 + 1, s);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
  };
}

/** Summed octaves of a noise field, normalized to 0..1: broad hills with fine grain on top. */
export function fbm(noise, x, y, octaves = 4) {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    value += noise(x * frequency, y * frequency) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return value / total;
}
