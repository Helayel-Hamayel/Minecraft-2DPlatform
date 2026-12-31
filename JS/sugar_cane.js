// Sugar cane: where it can stand and how it grows (game.html). Loaded after torches.js

const CANE_WATER_RANGE = 3; // blocks. Minecraft wants it right next to water, but has more sides
const MAX_CANE_HEIGHT = 3;
const CANE_GROW_TICKS = 18 * 60 * 12; // on average 18 minutes for every new piece, like in Minecraft

function isWaterNear(col, row) {
  for (let c = col - CANE_WATER_RANGE; c <= col + CANE_WATER_RANGE; c++) {
    if (!isLoaded(c)) continue;
    if ([world[c][row], world[c][row + 1]].some((id) => id === BLOCKS.WATER || id === BLOCKS.ICE)) return true;
  }
  return false;
}

// On top of more cane, or on grass, dirt or sand with water close by
function canCaneStay(col, row) {
  const below = world[col][row + 1];
  if (below === BLOCKS.SUGAR_CANE) return true;
  const isGoodGround = below === BLOCKS.GRASS || below === BLOCKS.DIRT || below === BLOCKS.SAND;
  return isGoodGround && isWaterNear(col, row + 1);
}

// Cacti grow the same way, up to the same height
function growTallPlants() {
  const { firstCol, lastCol } = getActiveCols();
  for (let col = firstCol; col <= lastCol; col++) {
    for (let row = 1; row < GRID_HEIGHT; row++) {
      // Only the top piece grows
      const id = world[col][row];
      if ((id !== BLOCKS.SUGAR_CANE && id !== BLOCKS.CACTUS) || world[col][row - 1] !== BLOCKS.AIR) continue;
      let height = 1;
      while (world[col][row + height] === id) height++;
      if (height < MAX_CANE_HEIGHT && Math.random() < 1 / CANE_GROW_TICKS) world[col][row - 1] = id;
    }
  }
}
