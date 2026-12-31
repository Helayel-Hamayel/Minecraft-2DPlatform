// Breaking, placing and using blocks with the mouse (game.html)

const REACH = BLOCK_SIZE * 4;

//--------------------------------------------
// Finding the block under the mouse
// Follows a straight line from the player's eyes, one grid cell at a time.
// Returns true if it gets to the target before running into another block
function isLineClear(endX, endY, target) {
  const startX = player.x + player.width / 2;
  const startY = player.y + BLOCK_SIZE / 2;
  const dx = endX - startX;
  const dy = endY - startY;
  let col = Math.floor(startX / BLOCK_SIZE);
  let row = Math.floor(startY / BLOCK_SIZE);

  // How far along the line (0 to 1) the next column and the next row start
  const stepCol = Math.sign(dx);
  const stepRow = Math.sign(dy);
  const colSize = dx === 0 ? Infinity : BLOCK_SIZE / Math.abs(dx);
  const rowSize = dy === 0 ? Infinity : BLOCK_SIZE / Math.abs(dy);
  let nextCol = dx === 0 ? Infinity : ((col + (dx > 0 ? 1 : 0)) * BLOCK_SIZE - startX) / dx;
  let nextRow = dy === 0 ? Infinity : ((row + (dy > 0 ? 1 : 0)) * BLOCK_SIZE - startY) / dy;

  while (col !== target.col || row !== target.row) {
    // Torches, sugar cane and trees the player is standing in don't block the view
    const id = world[col] && world[col][row];
    const isBlocked = isInsideWorld(col, row) && !isReplaceable(id) && !getBlockType(id).passable && !isTreeAroundPlayer(col, row);
    if (isBlocked || Math.min(nextCol, nextRow) > 1) return false;

    if (nextCol < nextRow) {
      col += stepCol;
      nextCol += colSize;
    } else {
      row += stepRow;
      nextRow += rowSize;
    }
  }
  return true;
}

function isTreeAroundPlayer(col, row) {
  return isPlatform(col, row) && overlapsPlayer({ col, row });
}

// The player can see a block if they can see its middle or any of its sides
function canSeeBlock(target) {
  const x = (target.col + 0.5) * BLOCK_SIZE;
  const y = (target.row + 0.5) * BLOCK_SIZE;
  const side = BLOCK_SIZE / 2 - 2;
  const points = [[x, y], [x - side, y], [x + side, y], [x, y - side], [x, y + side]];
  return points.some(([pointX, pointY]) => isLineClear(pointX, pointY, target));
}

// The block under the mouse, or null outside the map
function getMouseBlock() {
  const col = Math.floor(mouse.worldX / BLOCK_SIZE);
  const row = Math.floor(mouse.worldY / BLOCK_SIZE);
  if (!isLoaded(col) || row < 0 || row >= GRID_HEIGHT) return null;

  const distance = Math.hypot(
    (col + 0.5) * BLOCK_SIZE - (player.x + player.width / 2),
    (row + 0.5) * BLOCK_SIZE - (player.y + player.height / 2),
  );

  return {
    col,
    row,
    id: world[col][row],
    type: getBlockType(world[col][row]),
    inReach: distance <= REACH && canSeeBlock({ col, row }),
  };
}

//--------------------------------------------
// Breaking and placing
function hasRightTool(type, item) {
  return type.tool !== undefined && getToolType(item) === type.tool;
}

// Some blocks only drop something with the right tool, made of a good enough material
function canHarvest(type, item) {
  if (!type.needsTool) return true;
  return hasRightTool(type, item) && ITEMS[item.id].level >= (type.minLevel || 1);
}

// Same formula as Minecraft. Hands, blocks and the wrong tool all count as a hand
function getMiningSteps(type, item) {
  const speed = hasRightTool(type, item) ? ITEMS[item.id].speed : 1;
  const secondsPerHardness = canHarvest(type, item) ? 1.5 : 5;
  return Math.max(1, Math.ceil(((type.hardness * secondsPerHardness) / speed) * 60));
}

const NEXT_BLOCK_DELAY = 15; // short break before the next block while holding the button
let miningDelay = 0;
let miningItem = null; // what the player held when he started on this block

function mineBlock(target) {
  const { col, row, type } = target;
  const item = getActiveItem();
  if (miningDelay > 0) {
    miningDelay--;
    return;
  }

  // Start over when the mouse moves to another block or the held item changes
  const isWall = Boolean(target.isWall); // the background instead of the block
  if (mouse.targetCol !== col || mouse.targetRow !== row || mouse.isTargetWall !== isWall || miningItem !== item) {
    mouse.targetCol = col;
    mouse.targetRow = row;
    mouse.isTargetWall = isWall;
    miningItem = item;
    mouse.breakProgress = 0;
  }

  const steps = getMiningSteps(type, item);
  mouse.breakProgress += 1 / steps;
  if (worldTickCounter === 0) spawnMiningParticle(target);
  if (mouse.breakProgress < 0.9999) return;

  const tool = getToolType(item);
  const isDestroyed = tool !== null && type.noDropWith === tool;
  if (type.drop && canHarvest(type, item) && !isDestroyed) {
    const count = randomCount(...(type.dropCount || [1, 1]));
    if (count > 0) dropFromBlock(createItem(type.drop, count), col, row);
  }

  if (type.bonusDrop && !isDestroyed && Math.random() < type.bonusDrop.chance) dropFromBlock(createItem(type.bonusDrop.id), col, row);

  spawnBreakParticles(target);
  if (isWall) {
    removeWall(col, row);
  } else {
    spillContainer(col, row);
    world[col][row] = BLOCKS.AIR;
    noteBlockMined(target, tool);
  }
  mouse.breakProgress = 0;
  miningDelay = NEXT_BLOCK_DELAY;
  addExhaustion(0.005);

  // Blocks that break right away don't wear tools down
  if (tool !== null && type.hardness > 0) {
    if (!wearTool(item)) inventory[activeSlotIndex] = null;
    renderSlots();
  }
}

// Blocks can't be placed inside the player or an animal
function overlapsMob({ col, row }) {
  const x = col * BLOCK_SIZE;
  const y = row * BLOCK_SIZE;
  return mobs.some((mob) => !mob.isDead && x < mob.x + mob.width && x + BLOCK_SIZE > mob.x && y < mob.y + mob.height && y + BLOCK_SIZE > mob.y);
}

function overlapsPlayer({ col, row }) {
  return (
    col * BLOCK_SIZE < player.x + player.width &&
    (col + 1) * BLOCK_SIZE > player.x &&
    row * BLOCK_SIZE < player.y + player.height &&
    (row + 1) * BLOCK_SIZE > player.y + HEAD_ROOM
  );
}

// A block has to touch another one on any side. Air and water don't count
function hasNeighborBlock({ col, row }) {
  const neighbors = [[col - 1, row], [col + 1, row], [col, row - 1], [col, row + 1]];
  return neighbors.some(([c, r]) => {
    const id = world[c] && world[c][r];
    return id !== undefined && !isReplaceable(id);
  });
}

// Is there something to attach this block to?
function hasSupport(item, target) {
  const { canStay, bedSide } = getBlockType(item.blockId);
  if (bedSide) return getBedCells(target) !== null;
  if (canStay) return (target.id === BLOCKS.AIR || canPlaceInto(target.id)) && target.id !== BLOCKS.WATER && canStay(target.col, target.row);
  return hasNeighborBlock(target);
}

// Torches and sugar cane are thin enough to stand in the same place
function isInTheWay(item, target) {
  return !getBlockType(item.blockId).passable && (overlapsPlayer(target) || overlapsMob(target));
}

// Where the blocks of an item go, as [col, row, block id]. Only a bed is more than one
function getPlacedCells(item, target) {
  if (getBlockType(item.blockId).bedSide) return getBedCells(target);
  return [[target.col, target.row, item.blockId]];
}

// Can the item in the hand go here?
function canPlaceHeld(target) {
  const item = getActiveItem();
  return Boolean(item) && item.blockId !== null && item.blockId !== target.id && hasSupport(item, target);
}

function placeBlock(target) {
  const item = getActiveItem();
  if (!item || item.blockId === null) return;
  if (!hasSupport(item, target) || isInTheWay(item, target)) return;

  for (const [col, row, id] of getPlacedCells(item, target)) world[col][row] = id;
  const { container } = getBlockType(item.blockId);
  if (container) createContainer(container, target.col, target.row);
  useActiveItem();
  swingArm();
  mouse.isRightClicked = false; // one block per click
}

function updateMining() {
  if (!mouse.isLeftClicked) miningDelay = 0;

  const target = getMouseBlock();
  // An animal in front of the block gets hit instead, or sheared
  const mob = getMouseMob();
  if (mob && mouse.isRightClicked && !isBuildingWalls() && shearSheep(mob)) mouse.isRightClicked = false;
  if (!target || !target.inReach || isEating() || isPullingBow() || (mob && !isBuildingWalls())) {
    mouse.breakProgress = 0;
    return;
  }
  if (isBuildingWalls()) {
    updateWallBuilding(target);
    return;
  }

  if (mouse.isLeftClicked && !isReplaceable(target.id)) swingArm();

  if (mouse.isLeftClicked && !target.type.unbreakable) mineBlock(target);
  else if (mouse.isRightClicked && target.type.use) target.type.use(target);
  else if (mouse.isRightClicked && canPlaceInto(target.id)) placeBlock(target);
}
