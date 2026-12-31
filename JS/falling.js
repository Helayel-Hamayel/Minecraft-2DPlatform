// Blocks that fall when nothing holds them up, like sand (game.html)

const FALL_GRAVITY = 0.6;
const MAX_FALL_SPEED = 14; // under one block per step, so it can't skip a floor

// Blocks that are in the air right now. They are not in the world grid until they land
const fallingBlocks = [];

// Turn every unsupported block into a falling one. Goes from the bottom up,
// so a whole column starts falling together
function startFalling() {
  const { firstCol, lastCol } = getActiveCols();
  for (let col = firstCol; col <= lastCol; col++) {
    for (let row = GRID_HEIGHT - 2; row >= 0; row--) {
      const id = world[col][row];
      if (!getBlockType(id).falls || !isReplaceable(world[col][row + 1])) continue;

      const y = row * BLOCK_SIZE;
      world[col][row] = BLOCKS.AIR;
      fallingBlocks.push({ id, col, y, previousY: y, vy: 0 });
    }
  }
}

// Sand landing on the player pushes him up on top of it, if there is room above him
function pushPlayerOnTop(row) {
  const newY = row * BLOCK_SIZE - player.height - 0.01;
  if (checkCollision(player.x, newY)) return false;
  player.y = newY;
  player.vy = 0;
  return true;
}

// Becomes a normal block again, or an item if something is in the way
function landBlock({ id, col }, row) {
  const isFree = row >= 0 && canPlaceInto(world[col][row]);
  const isPlayerInWay = !health.isDead && overlapsPlayer({ col, row });

  if (isFree && (!isPlayerInWay || pushPlayerOnTop(row))) world[col][row] = id;
  else dropFromBlock(createItem(getBlockType(id).drop), col, row);
}

function updateFallingBlocks() {
  for (let i = 0; i < fallingBlocks.length; i++) {
    const block = fallingBlocks[i];
    block.previousY = block.y;
    block.vy = Math.min(block.vy + FALL_GRAVITY, MAX_FALL_SPEED);
    block.y += block.vy;

    const rowBelow = Math.floor((block.y + BLOCK_SIZE) / BLOCK_SIZE);
    // It falls through torches and flowers too, but can't land in one and turns into an item
    const idBelow = world[block.col][rowBelow];
    if (isReplaceable(idBelow) || (idBelow !== undefined && getBlockType(idBelow).passable)) continue;

    landBlock(block, rowBelow - 1);
    fallingBlocks.splice(i, 1);
    i--;
  }
}
