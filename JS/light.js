// Light, from 0 (dark) to 15 (full daylight), same numbers as in Minecraft (game.html).
// Loaded after walls.js
//
// Skylight falls straight down without getting weaker. Everywhere else light loses 1 with
// every block it travels, and it can't get through solid ones.

const MAX_LIGHT = 15;
const DARKEST = 0.07; // brightness at light level 0, so you can still see a tiny bit

// Light of every block close to the player, in one long list. Made new every world tick
const light = { firstCol: 0, width: 0, sky: null, block: null, held: null, shown: null, darkness: 0 };

function getLightIndex(col, row) {
  return (col - light.firstCol) * GRID_HEIGHT + row;
}

function hasLight(col, row) {
  return col >= light.firstCol && col < light.firstCol + light.width && row >= 0 && row < GRID_HEIGHT;
}

// How bright the sky makes this block right now. light.sky is always for daytime
function getSkyLevel(i) {
  return Math.max(0, light.sky[i] - light.darkness);
}

// The brightest of daylight and lamps. For blocks far away it's 0
function getLightLevel(col, row) {
  if (!hasLight(col, row)) return 0;
  const i = getLightIndex(col, row);
  return Math.max(getSkyLevel(i), light.block[i]);
}

// What you see. A torch in the hand counts here, but it doesn't keep monsters away
function getShownLevel(col, row) {
  return hasLight(col, row) ? Math.max(getLightLevel(col, row), light.held[getLightIndex(col, row)]) : 0;
}

// Same as Minecraft with its brightness setting on Bright
function calculateBrightness(level) {
  const part = level / MAX_LIGHT;
  const moody = part / (4 - 3 * part);
  return DARKEST + (1 - DARKEST) * (1 - (1 - moody) ** 4);
}

const BRIGHTNESS = Array.from({ length: MAX_LIGHT + 1 }, (_, level) => calculateBrightness(level));

// Daylight fades slowly, so there are levels in between
function getBrightness(level) {
  const lower = Math.floor(level);
  if (lower === level) return BRIGHTNESS[level];
  return BRIGHTNESS[lower] + (BRIGHTNESS[lower + 1] - BRIGHTNESS[lower]) * (level - lower);
}

// How much of the light comes from torches and furnaces, from 0 to 1. They have a warm color
function getWarmth(col, row) {
  if (!hasLight(col, row)) return 0;
  const i = getLightIndex(col, row);
  return Math.max(0, light.block[i] - getSkyLevel(i), light.held[i] - getSkyLevel(i)) / MAX_LIGHT;
}

// From 0 to 1, for places under the night sky that no lamp reaches
function getMoonlight(col, row) {
  if (light.darkness === 0 || !hasLight(col, row)) return 0;
  const i = getLightIndex(col, row);
  const lamp = Math.max(light.block[i], light.held[i]) / MAX_LIGHT;
  return (light.sky[i] / MAX_LIGHT) * (light.darkness / NIGHT_DARKNESS) * (1 - lamp);
}

//--------------------------------------------
// Spreading
// Leaves, water and ice take away 1 of the skylight that falls through them
function dimsSkylight(id) {
  return Boolean(getBlockType(id).isLeaves) || id === BLOCKS.WATER || id === BLOCKS.ICE;
}

// Goes on from every cell in the queue, for as long as it makes the next one brighter
function spreadLight(levels, queue) {
  const spreadTo = (col, row, level) => {
    if (!hasLight(col, row) || !isSeeThrough(col, row)) return;
    const i = getLightIndex(col, row);
    if (levels[i] >= level) return;
    levels[i] = level;
    if (level > 1) queue.push([col, row]);
  };

  for (let i = 0; i < queue.length; i++) {
    const [col, row] = queue[i];
    const level = levels[getLightIndex(col, row)] - 1;
    spreadTo(col - 1, row, level);
    spreadTo(col + 1, row, level);
    spreadTo(col, row - 1, level);
    spreadTo(col, row + 1, level);
  }
}

function addSkylight() {
  const queue = [];
  for (let col = light.firstCol; col < light.firstCol + light.width; col++) {
    let level = MAX_LIGHT;
    // Light only has to spread from where the ground starts, everything above is bright already
    const groundRow = Math.min(getHighestWallRow(col - 1), getHighestWallRow(col), getHighestWallRow(col + 1)) - 1;
    for (let row = 0; row < GRID_HEIGHT; row++) {
      if (!isSeeThrough(col, row)) {
        level = 0;
        continue;
      }
      // Without a wall behind it, the sky shines in from the back
      if (isOpenBehind(col, row)) level = MAX_LIGHT;
      else if (level > 0 && dimsSkylight(world[col][row])) level--;
      if (level === 0) continue;
      light.sky[getLightIndex(col, row)] = level;
      if (row >= groundRow) queue.push([col, row]);
    }
  }
  spreadLight(light.sky, queue);
}

function addBlockLight() {
  const queue = [];
  for (let col = light.firstCol; col < light.firstCol + light.width; col++) {
    for (let row = 0; row < GRID_HEIGHT; row++) {
      const level = getBlockType(world[col][row]).light;
      if (!level) continue;
      light.block[getLightIndex(col, row)] = level;
      queue.push([col, row]);
    }
  }
  spreadLight(light.block, queue);
}

// Holding something that gives light. Water puts it out
function addHeldLight() {
  const item = getActiveItem();
  const level = item && item.blockId !== null ? getBlockType(item.blockId).light : 0;
  if (!level || health.isDead) return;

  const col = getPlayerCol();
  const row = Math.floor((player.y + BLOCK_SIZE) / BLOCK_SIZE); // the hand
  if (!hasLight(col, row) || world[col][row] === BLOCKS.WATER) return;
  light.held[getLightIndex(col, row)] = level;
  spreadLight(light.held, [[col, row]]);
}

// Solid blocks are as bright as the brightest open block that touches them
function getBlockBrightness(col, row) {
  if (isSeeThrough(col, row)) return getBrightness(getShownLevel(col, row));
  let level = getShownLevel(col, row);
  for (let c = col - 1; c <= col + 1; c++) {
    for (let r = row - 1; r <= row + 1; r++) {
      if (hasLight(c, r) && isSeeThrough(c, r)) level = Math.max(level, getShownLevel(c, r));
    }
  }
  return getBrightness(level);
}

function updateLight() {
  light.darkness = getSkyDarkness();
  const { firstCol, lastCol } = getActiveCols();
  const width = lastCol - firstCol + 1;
  light.firstCol = firstCol;
  light.width = width;
  if (!light.sky) {
    light.sky = new Uint8Array(width * GRID_HEIGHT);
    light.block = new Uint8Array(width * GRID_HEIGHT);
    light.held = new Uint8Array(width * GRID_HEIGHT);
    light.shown = new Float32Array(width * GRID_HEIGHT);
  }
  light.sky.fill(0);
  light.block.fill(0);
  light.held.fill(0);
  addSkylight();
  addBlockLight();
  addHeldLight();

  // Only for what you have already seen, the rest is black anyway
  for (let col = firstCol; col <= lastCol; col++) {
    for (let row = 0; row < GRID_HEIGHT; row++) {
      if (fogState[col][row] !== HIDDEN) light.shown[getLightIndex(col, row)] = getBlockBrightness(col, row);
    }
  }
}
