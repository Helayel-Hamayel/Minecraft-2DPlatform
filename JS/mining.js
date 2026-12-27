// Breaking, placing and using blocks with the mouse (game.html)

const REACH = BLOCK_SIZE * 4;
const MINING_SPEED = 2.5; // progress per step, a block breaks at 100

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
    // Trees the player is standing in don't block the view
    const isBlocked = world[col] && !isReplaceable(world[col][row]) && !overlapsPlayer({ col, row });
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
  if (col < 0 || col >= WORLD_WIDTH || row < 0 || row >= GRID_HEIGHT) return null;

  const distance = Math.hypot(
    (col + 0.5) * BLOCK_SIZE - (player.x + player.width / 2),
    (row + 0.5) * BLOCK_SIZE - (player.y + player.height / 2),
  );

  return {
    col,
    row,
    id: world[col][row],
    type: getBlockType(world[col][row]),
    inReach: distance <= REACH && !isWorldEdge(col) && canSeeBlock({ col, row }),
  };
}

//--------------------------------------------
// Breaking and placing
function mineBlock({ col, row, type }) {
  const tool = getToolType(getActiveItem());
  if (type.tool && type.tool !== tool) {
    mouse.breakProgress = 0;
    return;
  }

  // Start over when the mouse moves to another block
  if (mouse.targetCol !== col || mouse.targetRow !== row) {
    mouse.targetCol = col;
    mouse.targetRow = row;
    mouse.breakProgress = 0;
  }

  mouse.breakProgress += MINING_SPEED;
  if (mouse.breakProgress < 100) return;

  const isDestroyed = tool !== null && type.noDropWith === tool;
  if (type.drop && !isDestroyed) dropFromBlock(createItem(type.drop), col, row);

  world[col][row] = BLOCKS.AIR;
  mouse.breakProgress = 0;
}

// Blocks can't be placed inside the player
function overlapsPlayer({ col, row }) {
  return (
    col * BLOCK_SIZE < player.x + player.width &&
    (col + 1) * BLOCK_SIZE > player.x &&
    row * BLOCK_SIZE < player.y + player.height &&
    (row + 1) * BLOCK_SIZE > player.y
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

function placeBlock(target) {
  const item = getActiveItem();
  if (!item || item.blockId === null) return;
  if (!hasNeighborBlock(target) || overlapsPlayer(target)) return;

  world[target.col][target.row] = item.blockId;
  useActiveItem();
  swingArm();
  mouse.isRightClicked = false; // one block per click
}

function updateMining() {
  const target = getMouseBlock();
  if (!target || !target.inReach) {
    mouse.breakProgress = 0;
    return;
  }

  if (mouse.isLeftClicked && !isReplaceable(target.id)) swingArm();

  if (mouse.isLeftClicked && !target.type.unbreakable) mineBlock(target);
  else if (mouse.isRightClicked && target.type.use) target.type.use();
  else if (mouse.isRightClicked && isReplaceable(target.id)) placeBlock(target);
}
