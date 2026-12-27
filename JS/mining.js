// Breaking, placing and using blocks with the mouse (game.html)

const REACH = BLOCK_SIZE * 4;
const MINING_SPEED = 2.5; // progress per step, a block breaks at 100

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
    inReach: distance <= REACH && !isWorldEdge(col),
  };
}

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
    return id !== undefined && id !== BLOCKS.AIR && !getBlockType(id).liquid;
  });
}

function placeBlock(target) {
  const item = getActiveItem();
  if (!item || item.blockId === null) return;
  if (!hasNeighborBlock(target) || overlapsPlayer(target)) return;

  world[target.col][target.row] = item.blockId;
  useActiveItem();
  mouse.isRightClicked = false; // one block per click
}

function updateMining() {
  const target = getMouseBlock();
  if (!target || !target.inReach) {
    mouse.breakProgress = 0;
    return;
  }

  if (mouse.isLeftClicked && !target.type.unbreakable) mineBlock(target);
  else if (mouse.isRightClicked && target.type.use) target.type.use();
  else if (mouse.isRightClicked && target.id === BLOCKS.AIR) placeBlock(target);
}
