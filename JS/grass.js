// Grass spreads to dirt next to it, and dies under solid blocks (game.html).
// Loaded after sugar_cane.js

const GRASS_TICKS = 68 * 12; // every block gets a turn about once in 68 seconds, like in Minecraft
const GRASS_LIGHT = 9;

function isCovered(col, row) {
  const above = world[col][row - 1];
  return above === BLOCKS.WATER || (above !== undefined && isSolidBlock(above) && !getBlockType(above).seeThrough);
}

// Tries four random places around it, up to one block higher or three lower
function spreadGrass(col, row) {
  if (getLightLevel(col, row - 1) < GRASS_LIGHT) return;
  for (let i = 0; i < 4; i++) {
    const c = col + randomCount(-1, 1);
    const r = row + randomCount(-1, 3);
    if (isInsideWorld(c, r) && world[c][r] === BLOCKS.DIRT && !isCovered(c, r)) world[c][r] = BLOCKS.GRASS;
  }
}

function updateGrass() {
  const { firstCol, lastCol } = getActiveCols();
  for (let col = firstCol; col <= lastCol; col++) {
    if (Math.random() >= 1 / GRASS_TICKS) continue;
    for (let row = 1; row < GRID_HEIGHT; row++) {
      if (world[col][row] !== BLOCKS.GRASS) continue;
      if (world[col][row - 1] !== BLOCKS.WATER && isCovered(col, row)) world[col][row] = BLOCKS.DIRT;
      else spreadGrass(col, row);
    }
  }
}
