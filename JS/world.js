// The world grid: size, terrain, trees, clouds and water (game.html)

// Size and biome come from the biome page through the URL, with defaults if they are missing
const urlParams = new URLSearchParams(window.location.search);
const BLOCK_SIZE = 32;
const GRID_HEIGHT = parseInt(urlParams.get("height")) || 32;
const WORLD_WIDTH = parseInt(urlParams.get("width")) || 86;
const SELECTED_BIOME = urlParams.get("biome") || "Meadow";

// Makes the hills different every time the game loads
const TERRAIN_OFFSET = Math.random() * 10000;

// The pool is always in these columns
const POOL_FIRST_COL = 15;
const POOL_LAST_COL = 20;

const BIOMES = {
  Meadow: { surface: BLOCKS.GRASS, filler: BLOCKS.DIRT, liquid: BLOCKS.WATER, trees: true },
  Desert: { surface: BLOCKS.SAND, filler: BLOCKS.SAND, liquid: BLOCKS.WATER, trees: false },
  Snow: { surface: BLOCKS.SNOW, filler: BLOCKS.DIRT, liquid: BLOCKS.ICE, trees: true },
};

// world[col][row] is a block id
const world = Array.from({ length: WORLD_WIDTH }, () => new Array(GRID_HEIGHT).fill(BLOCKS.AIR));

// The first and last columns are the world border. They have normal terrain,
// but nothing can pass through, be mined or be placed there.
function isWorldEdge(col) {
  return col <= 0 || col >= WORLD_WIDTH - 1;
}

//--------------------------------------------
// Terrain
// Surface height of a column
function getFloorRow(col) {
  return Math.floor(12 + Math.sin((col + TERRAIN_OFFSET) * 0.1) * 3);
}

// The pool sits level with the lowest ground around it, so the water can't run off downhill
function getPoolRow() {
  let poolRow = 0;
  for (let col = POOL_FIRST_COL - 1; col <= POOL_LAST_COL + 1; col++) {
    poolRow = Math.max(poolRow, getFloorRow(col));
  }
  return poolRow;
}

// Stone with some ores in it. Diamonds are only deep down
function pickUndergroundBlock(row) {
  const rand = Math.random();
  if (row > 22 && rand < 0.02) return BLOCKS.DIAMOND;
  if (rand < 0.05) return BLOCKS.COAL;
  if (rand < 0.08) return BLOCKS.IRON;
  return BLOCKS.STONE;
}

// depth is how far below the surface the block is, 0 being the surface itself
function pickGroundBlock(biome, depth, row) {
  if (depth === 0) return biome.surface;
  if (depth < 4) return biome.filler;
  return pickUndergroundBlock(row);
}

// Two blocks deep, with a step on both sides
function pickPoolBlock(biome, depth, row, col) {
  const isSide = col === POOL_FIRST_COL || col === POOL_LAST_COL;
  if (depth === 0 || (depth === 1 && !isSide)) return biome.liquid;
  if (depth < 5) return biome.filler;
  return pickUndergroundBlock(row);
}

// A 3 block trunk with leaves on top
function growTree(col, floorRow) {
  for (let i = 1; i <= 3; i++) world[col][floorRow - i] = BLOCKS.WOOD;

  for (let side = -1; side <= 1; side++) {
    world[col + side][floorRow - 4] = BLOCKS.LEAVES;
    world[col + side][floorRow - 5] = BLOCKS.LEAVES;
  }
  world[col][floorRow - 6] = BLOCKS.LEAVES;
}

// You start without tools, so every world needs some wood, even the desert and tiny worlds.
// These are the spots next to the pool, in the order they get used
const MIN_TREES = 2;
const EXTRA_TREE_COLS = [12, 23, 8, 27, 4];

function addMissingTrees(biome, treeCols) {
  for (const col of EXTRA_TREE_COLS) {
    if (treeCols.length >= MIN_TREES) return;
    const isFree = col < WORLD_WIDTH - 3 && treeCols.every((other) => Math.abs(other - col) > 2);
    if (!isFree) continue;

    // Trees don't grow on sand, so the desert gets a small patch of grass
    if (!biome.trees) {
      for (let side = -1; side <= 1; side++) world[col + side][getFloorRow(col + side)] = BLOCKS.GRASS;
    }
    growTree(col, getFloorRow(col));
    treeCols.push(col);
  }
}

// Away from the borders and the pool, and only where the ground is level
function canGrowTree(biome, col, floorRow) {
  const isFreeSpot = col > 6 && col < WORLD_WIDTH - 6 && (col < 13 || col > 22);
  return (
    biome.trees &&
    isFreeSpot &&
    Math.random() < 0.15 &&
    world[col - 1][floorRow] === biome.surface &&
    world[col][floorRow] === biome.surface
  );
}

function generateWorld() {
  const biome = BIOMES[SELECTED_BIOME] || BIOMES.Meadow;
  const poolRow = getPoolRow();
  const treeCols = [];

  for (let col = 0; col < WORLD_WIDTH; col++) {
    const isPool = col >= POOL_FIRST_COL && col <= POOL_LAST_COL;
    const floorRow = isPool ? poolRow : getFloorRow(col);

    for (let row = 0; row < GRID_HEIGHT - 1; row++) {
      // Leaves of the tree next to this column may already be here
      if (row < floorRow) continue;

      world[col][row] = isPool
        ? pickPoolBlock(biome, row - floorRow, row, col)
        : pickGroundBlock(biome, row - floorRow, row);
    }
    world[col][GRID_HEIGHT - 1] = BLOCKS.BEDROCK;

    if (canGrowTree(biome, col, floorRow)) {
      growTree(col, floorRow);
      treeCols.push(col);
    }
  }
  addMissingTrees(biome, treeCols);
}

//--------------------------------------------
// Water
// Water falls straight down, or slides sideways toward the nearest drop.
// It always moves and never copies itself, so the amount of water stays the same.
const WATER_FLOW_RANGE = 7;

// How many blocks away the nearest drop is in one direction (Infinity if there is none)
function distanceToDrop(col, row, dir) {
  for (let i = 1; i <= WATER_FLOW_RANGE; i++) {
    const c = col + dir * i;
    if (c < 1 || c > WORLD_WIDTH - 2 || world[c][row] !== BLOCKS.AIR) return Infinity;
    if (world[c][row + 1] === BLOCKS.AIR) return i;
  }
  return Infinity;
}

function updateWater() {
  for (let row = GRID_HEIGHT - 2; row >= 0; row--) {
    for (let col = 1; col < WORLD_WIDTH - 1; col++) {
      if (world[col][row] !== BLOCKS.WATER) continue;

      if (world[col][row + 1] === BLOCKS.AIR) {
        world[col][row + 1] = BLOCKS.WATER;
        world[col][row] = BLOCKS.AIR;
        continue;
      }

      const left = distanceToDrop(col, row, -1);
      const right = distanceToDrop(col, row, 1);
      if (left === Infinity && right === Infinity) continue;

      let dir = left < right ? -1 : 1;
      if (left === right) dir = Math.random() < 0.5 ? -1 : 1;

      world[col][row] = BLOCKS.AIR;
      world[col + dir][row] = BLOCKS.WATER;
      if (dir === 1) col++; // already moved this tick, don't move it twice
    }
  }
}

//--------------------------------------------
// Clouds
const clouds = [];

function spawnClouds() {
  for (let i = 0; i < 30; i++) {
    clouds.push({
      x: Math.random() * (WORLD_WIDTH * BLOCK_SIZE),
      y: Math.random() * 120 + 20,
      width: Math.random() * 80 + 60,
      height: Math.random() * 20 + 15,
      speed: Math.random() * 0.2 + 0.1,
    });
  }
}

function updateClouds() {
  clouds.forEach((cloud) => {
    cloud.x += cloud.speed;
    if (cloud.x > WORLD_WIDTH * BLOCK_SIZE) {
      cloud.x = -cloud.width;
    }
  });
}
