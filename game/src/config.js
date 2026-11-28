// Every tuning number and every block of Rimfall in one place: world size, block kinds and their
// colours, the player's body, the crumble clock and the score goal. Blocks are the unit of length,
// seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;

/** The world is a cube of blocks: size x size columns, `height` storeys. */
export const WORLD = { size: 64, height: 32 };

/** Chunked meshes are this many blocks along x and z, full height. */
export const CHUNK = 16;

/** The player's body and how far their hand reaches. */
export const PLAYER = {
  radius: 0.3,
  height: 1.75,
  eye: 1.62,
  speed: 5.4,
  jump: 8.6,
  gravity: 26,
  reach: 6,
  sensitivity: 0.0023,
};

/** When the rim starts to go, and how fast it takes blocks once it does. */
export const CRUMBLE = {
  firstWave: 5.5,
  interval: 5.8,
  intervalMin: 1.7,
  intervalStep: 0.32,
  batch: 3,
  batchMax: 6,
  stageTime: 3.6,
  collapseFloor: 260,
};

/** How many sky-crystals win the run. */
export const CRYSTAL_GOAL = 6;

export const AIR = 0;
export const SPRIG = 1;
export const LOAM = 2;
export const SLATE = 3;
export const ASHROCK = 4;
export const BRIARWOOD = 5;
export const FROND = 6;
export const SUNSAND = 7;
export const SKYSHARD = 8;
export const RIME = 9;
export const MOSSTONE = 10;

/** Each block: its own name, its palette (top / side / underside), its chip colour and its flags. */
export const BLOCKS = [
  { name: 'Air', solid: false, crystal: false, top: '#000000', side: '#000000', bottom: '#000000', chip: '#000000' },
  { name: 'Sprig', solid: true, crystal: false, top: '#79b054', side: '#7f5b3b', bottom: '#77522f', chip: '#6aa348' },
  { name: 'Loam', solid: true, crystal: false, top: '#8a5f3c', side: '#8a5f3c', bottom: '#7a5233', chip: '#8a5f3c' },
  { name: 'Slate', solid: true, crystal: false, top: '#90959c', side: '#8c9198', bottom: '#7d828a', chip: '#8c9198' },
  { name: 'Ashrock', solid: true, crystal: false, top: '#5b5565', side: '#575261', bottom: '#4a4553', chip: '#575261' },
  { name: 'Briarwood', solid: true, crystal: false, top: '#b28a58', side: '#6d4c31', bottom: '#b28a58', chip: '#6d4c31' },
  { name: 'Frond', solid: true, crystal: false, top: '#57a862', side: '#4b9a58', bottom: '#3f8a4c', chip: '#4b9a58' },
  { name: 'Sunsand', solid: true, crystal: false, top: '#e2ca86', side: '#dcc37e', bottom: '#cfb46c', chip: '#dcc37e' },
  { name: 'Skyshard', solid: true, crystal: true, top: '#7e8794', side: '#7e8794', bottom: '#6f7885', chip: '#7df6ff' },
  { name: 'Rime', solid: true, crystal: false, top: '#c6f0f5', side: '#b7e6ee', bottom: '#a4d5e1', chip: '#b7e6ee' },
  { name: 'Mossstone', solid: true, crystal: false, top: '#7d8a72', side: '#7d8a72', bottom: '#6d7a64', chip: '#7d8a72' },
];

/** The nine blocks on the hotbar, in key order 1 to 9. */
export const HOTBAR = [SPRIG, LOAM, SLATE, MOSSTONE, SUNSAND, BRIARWOOD, FROND, RIME, SKYSHARD];

/** Blocks the player starts holding; sky-crystals must be earned. */
export const START_STOCK = {
  [SPRIG]: 12,
  [LOAM]: 28,
  [SLATE]: 20,
  [MOSSTONE]: 6,
  [SUNSAND]: 10,
  [BRIARWOOD]: 6,
  [FROND]: 10,
  [RIME]: 6,
  [SKYSHARD]: 0,
};

