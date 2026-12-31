// The wall behind the blocks that shows once you dig them out (game.html). Loaded after skin.js
//
// Only natural ground has one. It starts one block below the grass, so digging up the top
// layer still shows the sky, and it stays when the block in front of it is gone.

const WALL_DARKNESS = 0.55; // 0 is as bright as the block itself, 1 is black

// Original ground level of every column, for as long as the game runs
const wallTopRows = {};

function addWallColumn(col) {
  wallTopRows[col] = getFloorRow(col) + 1;
}

// Dirt or sand close to the surface, and stone below that
function getWallBlock(col, row) {
  const depth = row - wallTopRows[col];
  if (!(depth >= 0)) return null;
  return depth < 3 ? biome.filler : BLOCKS.STONE;
}

// Empty blocks, and the ones you can see something behind
function showsWall(id) {
  if (isReplaceable(id)) return true; // air and water
  const type = getBlockType(id);
  return Boolean(type.platform || type.passable || type.seeThrough || type.isSmaller);
}

const wallPictures = {};
for (const id of [BLOCKS.DIRT, BLOCKS.SAND, BLOCKS.STONE]) {
  wallPictures[id] = createDarkCopy(getBlockType(id).image, WALL_DARKNESS);
}

function drawWall(col, row) {
  const id = getWallBlock(col, row);
  if (id === null) return;

  const type = getBlockType(id);
  if (usesTexture(type)) {
    ctx.drawImage(wallPictures[id], col * BLOCK_SIZE, row * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    return;
  }
  drawBlock(type, col, row);
  ctx.fillStyle = `rgba(0, 0, 0, ${WALL_DARKNESS})`;
  ctx.fillRect(col * BLOCK_SIZE, row * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
}
