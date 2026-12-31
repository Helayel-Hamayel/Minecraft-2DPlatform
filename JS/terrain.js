// What the world looks like before you touch it (game.html). Loaded before world.js
//
// Every column is worked out from its position and one random number for the whole world.
// That is why the land can go on forever in both directions, and still fits together.

const urlParams = new URLSearchParams(window.location.search);
const SELECTED_BIOME = urlParams.get("biome") || "Meadow";

const SURFACE_ROW = 40; // average ground level, everything above is sky
const SEA_ROW = 46; // valleys deeper than this are lakes
const GRID_HEIGHT = SURFACE_ROW + 128;

const BIOMES = {
  Meadow: { surface: BLOCKS.GRASS, filler: BLOCKS.DIRT, shore: BLOCKS.SAND, isFrozen: false },
  Desert: { surface: BLOCKS.SAND, filler: BLOCKS.SAND, shore: BLOCKS.SAND, isFrozen: false },
  Snow: { surface: BLOCKS.SNOW, filler: BLOCKS.DIRT, shore: BLOCKS.SNOW, isFrozen: true },
};
const biome = BIOMES[SELECTED_BIOME] || BIOMES.Meadow;

//--------------------------------------------
// Random numbers that can be worked out again
// One random number for the whole world, picked when the game starts
const SEED = Math.floor(Math.random() * 2 ** 32);

// Looks random, but the same numbers always give the same result. From 0 up to 1.
// salt keeps things apart, so trees don't follow the same pattern as ores
function seededRandom(x, y, salt) {
  let hash = SEED ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 1274126177);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822519);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489917);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

// A smooth line through random points, from -1 to 1. period is how far apart the points are
function smoothNoise(x, period, salt) {
  const point = Math.floor(x / period);
  const t = x / period - point;
  const blend = t * t * (3 - 2 * t);
  const start = seededRandom(point, 0, salt);
  const end = seededRandom(point + 1, 0, salt);
  return (start + (end - start) * blend) * 2 - 1;
}

//--------------------------------------------
// Ground
// First row of ground in a column: big hills, with smaller ones on top
function getFloorRow(col) {
  const height = smoothNoise(col, 64, 1) * 9 + smoothNoise(col, 22, 2) * 4 + smoothNoise(col, 8, 3);
  return Math.round(SURFACE_ROW - height);
}

function isLake(col) {
  return getFloorRow(col) > SEA_ROW;
}

function isShore(col) {
  return getFloorRow(col) >= SEA_ROW - 1;
}

// Ores come in small groups. The world is split in squares, and each square can have one.
// size is that square, chance goes from 0 to 1 and depends on how deep it is (0 to 1)
const ORES = [
  { block: BLOCKS.DIAMOND, size: 10, radius: 1.6, chance: (depth) => (depth > 0.75 ? 0.45 : 0) },
  { block: BLOCKS.REDSTONE, size: 10, radius: 1.8, chance: (depth) => (depth > 0.7 ? 0.45 : 0) },
  { block: BLOCKS.IRON, size: 8, radius: 1.6, chance: () => 0.4 },
  { block: BLOCKS.COAL, size: 9, radius: 2.1, chance: (depth) => 0.6 - depth * 0.35 },
];

function isInVein(ore, col, row, salt) {
  const { size, radius } = ore;
  const depth = (row - SURFACE_ROW) / (GRID_HEIGHT - SURFACE_ROW);
  const chance = ore.chance(depth);
  if (chance === 0) return false;
  const roughness = seededRandom(col, row, salt + 3) * 0.9;

  // A group in the next square can reach into this one, so look at those too when close enough
  for (let x = Math.floor((col - radius) / size); x <= Math.floor((col + radius) / size); x++) {
    for (let y = Math.floor((row - radius) / size); y <= Math.floor((row + radius) / size); y++) {
      if (seededRandom(x, y, salt) >= chance) continue;
      const middleX = (x + seededRandom(x, y, salt + 1)) * size;
      const middleY = (y + seededRandom(x, y, salt + 2)) * size;
      if (Math.hypot(col - middleX, row - middleY) + roughness < radius) return true;
    }
  }
  return false;
}

function pickUndergroundBlock(col, row) {
  // Uneven bedrock at the bottom
  const rowsLeft = GRID_HEIGHT - 1 - row;
  if (rowsLeft === 0 || (rowsLeft < 4 && seededRandom(col, row, 10) > rowsLeft / 4)) return BLOCKS.BEDROCK;

  const ore = ORES.find((type, i) => isInVein(type, col, row, 20 + i * 10));
  return ore ? ore.block : BLOCKS.STONE;
}

function pickGroundBlock(col, row, floorRow) {
  const depth = row - floorRow;
  if (depth >= 4) return pickUndergroundBlock(col, row);
  if (isShore(col) && depth < 2) return isLake(col) && biome.isFrozen ? biome.filler : biome.shore;
  if (depth > 0) return biome.filler;
  return isOasis(col) ? BLOCKS.GRASS : biome.surface;
}

//--------------------------------------------
// Trees
const FOREST_PERIOD = 70;
const TREE_DISTANCE = 2; // at least this many columns between two trunks

function getTreeRank(col) {
  return seededRandom(col, 0, 5);
}

// Some parts are forest and others are open fields
function isTreeInForest(col) {
  const chance = 0.08 + Math.max(0, smoothNoise(col, FOREST_PERIOD, 6)) * 0.3;
  if (getTreeRank(col) >= chance) return false;
  for (let i = 1; i <= TREE_DISTANCE; i++) {
    if (getTreeRank(col - i) < getTreeRank(col) || getTreeRank(col + i) <= getTreeRank(col)) return false;
  }
  return true;
}

// The desert has a small patch of grass with two trees every so often, because without wood
// you can't make anything
const OASIS_DISTANCE = 48;
const OASIS_SIZE = 4; // columns to each side of the middle
const oasisCols = new Map();

function findOasis(section) {
  if (!oasisCols.has(section)) {
    const offset = Math.floor(seededRandom(section, 0, 7) * OASIS_DISTANCE);
    let found = null;
    for (let i = 0; i < OASIS_DISTANCE && found === null; i++) {
      // Keep the whole patch inside its own section, and out of the water
      const place = (offset + i) % OASIS_DISTANCE;
      const col = section * OASIS_DISTANCE + place;
      const fits = place >= OASIS_SIZE && place < OASIS_DISTANCE - OASIS_SIZE;
      if (fits && !isShore(col - OASIS_SIZE) && !isShore(col) && !isShore(col + OASIS_SIZE)) found = col;
    }
    oasisCols.set(section, found);
  }
  return oasisCols.get(section);
}

function getOasisOffset(col) {
  const middle = findOasis(Math.floor(col / OASIS_DISTANCE));
  return middle === null ? Infinity : col - middle;
}

function isOasis(col) {
  return biome === BIOMES.Desert && Math.abs(getOasisOffset(col)) <= OASIS_SIZE;
}

function hasTree(col) {
  if (isShore(col) || isEntranceOpen(col)) return false;
  return biome === BIOMES.Desert ? Math.abs(getOasisOffset(col)) === 2 : isTreeInForest(col);
}

// A 3 block trunk with leaves on top. Adds the part of it that is in this column
function addTreeParts(column, col) {
  for (let side = -1; side <= 1; side++) {
    if (!hasTree(col + side)) continue;
    const treeRow = getFloorRow(col + side);
    const parts = side === 0
      ? [[1, BLOCKS.WOOD], [2, BLOCKS.WOOD], [3, BLOCKS.WOOD], [4, BLOCKS.LEAVES], [5, BLOCKS.LEAVES], [6, BLOCKS.LEAVES]]
      : [[4, BLOCKS.LEAVES], [5, BLOCKS.LEAVES]];
    for (const [height, block] of parts) {
      if (column[treeRow - height] === BLOCKS.AIR) column[treeRow - height] = block;
    }
  }
}

//--------------------------------------------
// Sugar cane grows on the shore, close enough to the water (sugar_cane.js)
const CANE_CHANCE = 0.55;

function addSugarCane(column, col, floorRow) {
  if (floorRow < SEA_ROW - 1 || isLake(col) || seededRandom(col, 0, 11) >= CANE_CHANCE) return;
  let isLakeNear = false;
  for (let i = 1; i <= CANE_WATER_RANGE; i++) isLakeNear = isLakeNear || isLake(col - i) || isLake(col + i);
  if (!isLakeNear) return;

  if (column[floorRow] === BLOCKS.SNOW) column[floorRow] = BLOCKS.DIRT; // it can't stand on snow
  const height = 2 + Math.floor(seededRandom(col, 0, 12) * 2);
  for (let i = 1; i <= height; i++) column[floorRow - i] = BLOCKS.SUGAR_CANE;
}

//--------------------------------------------
// All blocks of one column, from the sky down
function createColumn(col) {
  const column = new Array(GRID_HEIGHT).fill(BLOCKS.AIR);
  const floorRow = getFloorRow(col);

  for (let row = SEA_ROW; row < floorRow; row++) {
    column[row] = biome.isFrozen && row === SEA_ROW ? BLOCKS.ICE : BLOCKS.WATER;
  }
  for (let row = floorRow; row < GRID_HEIGHT; row++) column[row] = pickGroundBlock(col, row, floorRow);
  carveColumn(column, col, floorRow); // caves.js
  addTreeParts(column, col);
  addSugarCane(column, col, floorRow);
  return column;
}
