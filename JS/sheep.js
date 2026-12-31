// What only sheep do: getting sheared, and eating grass to grow the wool back (game.html).
// Loaded after mobs.js

const EAT_GRASS_CHANCE = 1 / (1000 * 3); // for every step, about once in 50 seconds
const EAT_GRASS_STEPS = 120;
const EAT_GRASS_BITE = 12; // steps before the end, that's when the grass is gone

function getBlockBelow(mob) {
  const col = Math.floor((mob.x + mob.width / 2) / BLOCK_SIZE);
  const row = Math.floor((mob.y + mob.height + 2) / BLOCK_SIZE);
  return { col, row, id: isInsideWorld(col, row) ? world[col][row] : null };
}

function updateSheep(mob) {
  const ground = getBlockBelow(mob);
  if (mob.eatSteps === 0) {
    const isCalm = mob.grounded && mob.fleeTimer === 0 && ground.id === BLOCKS.GRASS;
    if (isCalm && Math.random() < EAT_GRASS_CHANCE) mob.eatSteps = EAT_GRASS_STEPS;
    return;
  }

  // Running away is more important
  mob.eatSteps = mob.fleeTimer > 0 ? 0 : mob.eatSteps - 1;
  if (mob.eatSteps === 0) {
    mob.lookTarget = 0;
    return;
  }
  mob.direction = 0;
  mob.lookTarget = 0.7 + Math.sin(mob.eatSteps * 0.5) * 0.12;
  if (mob.eatSteps !== EAT_GRASS_BITE || ground.id !== BLOCKS.GRASS) return;
  world[ground.col][ground.row] = BLOCKS.DIRT;
  mob.isSheared = false;
}

// How far the head is down in the grass, from 0 to 1
function getGrazing(mob) {
  return mob.eatSteps > 0 ? Math.min(1, mob.eatSteps / 15, (EAT_GRASS_STEPS - mob.eatSteps) / 15) : 0;
}

// Right click with shears. Returns false if there was nothing to shear
function shearSheep(mob) {
  const item = getActiveItem();
  if (mob.kind !== "sheep" || mob.isSheared || getToolType(item) !== "shears") return false;

  mob.isSheared = true;
  const count = randomCount(1, 3);
  for (let i = 0; i < count; i++) {
    spawnDrop(createItem("wool"), mob.x + mob.width / 2, mob.y + mob.height / 3, Math.random() * 3 - 1.5, -3, MINED_PICKUP_DELAY);
  }
  swingArm();
  if (!wearTool(item)) inventory[activeSlotIndex] = null;
  renderSlots();
  return true;
}
