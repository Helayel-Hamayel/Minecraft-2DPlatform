// Flowers, grass, dead bushes and cacti: where they can be and what cacti do (game.html).
// Loaded after sugar_cane.js. Where new land has them is in terrain.js

// Flowers and grass need earth, dead bushes also grow on sand
function canPlantStay(col, row) {
  const below = world[col][row + 1];
  return below === BLOCKS.GRASS || below === BLOCKS.DIRT;
}

function canDeadBushStay(col, row) {
  return world[col][row + 1] === BLOCKS.SAND || canPlantStay(col, row);
}

// On sand or on another cactus, and nothing solid may touch its sides
function canCactusStay(col, row) {
  const below = world[col][row + 1];
  if (below !== BLOCKS.SAND && below !== BLOCKS.CACTUS) return false;
  return [col - 1, col + 1].every((c) => !isLoaded(c) || !isSolidBlock(world[c][row]));
}

//--------------------------------------------
// Cacti sting everything that touches them
const CACTUS_REACH = 2; // pixels

function touchesCactus({ x, y, width, height }) {
  const isCactus = (col, row) => isInsideWorld(col, row) && world[col][row] === BLOCKS.CACTUS;
  return anyCell(x - CACTUS_REACH, y, width + CACTUS_REACH * 2, height + CACTUS_REACH, isCactus);
}

function updateCactusStings() {
  if (!health.isDead && touchesCactus(player)) hurtPlayer(1, "Steve was pricked to death");
  for (const mob of mobs) {
    if (mob.isDead || !isActive(mob.x) || !touchesCactus(mob)) continue;
    hurtMob(mob, 1);
    if (mob.isDead && isMonster(mob)) earnAdvancement("point_taken");
  }
}
