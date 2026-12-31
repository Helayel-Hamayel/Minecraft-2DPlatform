// The wall behind the blocks that shows once you dig them out (game.html). Loaded after skin.js
//
// Natural ground has one that starts a block below the grass, so digging up the top layer
// still shows the sky. It stays when the block in front of it is gone, because the ground
// goes on behind it. With Alt the player builds and breaks his own walls, for houses.

const WALL_DARKNESS = 0.55; // 0 is as bright as the block itself, 1 is black

// Original ground level of every column, for as long as the game runs
const wallTopRows = {};
// What the player built, by column and then by row
const builtWalls = {};

function addWallColumn(col) {
  wallTopRows[col] = getFloorRow(col) + 1;
  builtWalls[col] = {};
}

function getBuiltWall(col, row) {
  return builtWalls[col]?.[row] ?? null;
}

// The highest place in a column that has any kind of wall
function getHighestWallRow(col) {
  return Math.min(wallTopRows[col], ...Object.keys(builtWalls[col] || {}).map(Number));
}

function getWallBlock(col, row) {
  return getBuiltWall(col, row) ?? getNaturalWall(col, row);
}

// Daylight comes in from the back if there is nothing there, or just a window
function isOpenBehind(col, row) {
  if (getNaturalWall(col, row) !== null) return false;
  const id = getBuiltWall(col, row);
  return id === null || Boolean(getBlockType(id).seeThrough);
}

// Dirt or sand close to the surface, and stone or sandstone below that
function getNaturalWall(col, row) {
  const depth = row - wallTopRows[col];
  if (!(depth >= 0)) return null;
  if (depth < 3) return getBiome(col).filler;
  return depth < 6 && getBiome(col) === BIOMES.Desert ? BLOCKS.SANDSTONE : BLOCKS.STONE;
}

// Empty blocks, and the ones you can see something behind
function showsWall(id) {
  if (isReplaceable(id)) return true; // air and water
  const type = getBlockType(id);
  return Boolean(type.platform || type.passable || type.seeThrough || type.isSmaller);
}

// Every full block can be a wall, but not things you use or that need support
function canBeWall(id) {
  if (id === null || id === BLOCKS.AIR) return false;
  const type = getBlockType(id);
  return !type.use && !type.liquid && !type.passable && !type.isSmaller;
}

const wallPictures = {};
for (const { id, image } of Object.values(BLOCK_TYPES)) {
  if (image && canBeWall(id)) wallPictures[id] = createDarkCopy(image, WALL_DARKNESS);
}

function drawWall(col, row) {
  const built = getBuiltWall(col, row);
  const natural = getNaturalWall(col, row);
  const isWindow = built !== null && getBlockType(built).seeThrough;
  if (natural !== null && (built === null || isWindow)) drawWallBlock(natural, col, row);
  if (built !== null) drawWallBlock(built, col, row);
}

function drawWallBlock(id, col, row) {
  const type = getBlockType(id);
  if (type.seeThrough) {
    drawWindow(type, col, row);
    return;
  }
  if (usesTexture(type)) {
    ctx.drawImage(wallPictures[id], col * BLOCK_SIZE, row * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    return;
  }
  drawBlock(type, col, row);
  ctx.fillStyle = `rgba(0, 0, 0, ${WALL_DARKNESS})`;
  ctx.fillRect(col * BLOCK_SIZE, row * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
}

// In flat colors a window has to stay see-through as well
function drawWindow(type, col, row) {
  ctx.save();
  if (!usesTexture(type)) ctx.globalAlpha = 0.5;
  drawBlock(type, col, row);
  ctx.restore();
}

//--------------------------------------------
// Building with Alt: right click places a wall, left click breaks one
const WALL_DELAY = 10; // steps between walls while holding the button
let wallDelay = 0;

function isBuildingWalls() {
  return Boolean(keys["AltLeft"] || keys["AltRight"]);
}

// Like normal blocks, but another wall is enough to hold on to
function hasNeighborWall(col, row) {
  return [[col - 1, row], [col + 1, row], [col, row - 1], [col, row + 1]].some(([c, r]) => getWallBlock(c, r) !== null);
}

function canPlaceWall(item, target) {
  if (!item || !canBeWall(item.blockId) || !showsWall(target.id)) return false;
  if (getBuiltWall(target.col, target.row) !== null) return false;
  return getNaturalWall(target.col, target.row) !== null || hasNeighborBlock(target) || hasNeighborWall(target.col, target.row);
}

// The wall behind the block under the mouse, or null if there is none to break
function getTargetWall(target) {
  const id = getBuiltWall(target.col, target.row);
  if (id === null || !showsWall(target.id)) return null;
  return { ...target, id, type: getBlockType(id), isWall: true };
}

function removeWall(col, row) {
  delete builtWalls[col][row];
}

function updateWallBuilding(target) {
  if (wallDelay > 0) wallDelay--;
  if (!mouse.isRightClicked) wallDelay = 0;

  const wall = getTargetWall(target);
  if (mouse.isLeftClicked && wall) {
    swingArm();
    mineBlock(wall);
    return;
  }
  mouse.breakProgress = 0;

  const item = getActiveItem();
  if (!mouse.isRightClicked || wallDelay > 0 || !canPlaceWall(item, target)) return;
  builtWalls[target.col][target.row] = item.blockId;
  useActiveItem();
  swingArm();
  wallDelay = WALL_DELAY;
}

function drawTargetWall(target, x, y) {
  const item = getActiveItem();
  if (canPlaceWall(item, target)) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    drawWallBlock(item.blockId, target.col, target.row);
    ctx.restore();
  } else if (!getTargetWall(target)) {
    return;
  }
  if (mouse.breakProgress > 0) drawCracks(x, y);
  drawOutline(x, y, "rgba(120, 200, 255, 0.9)"); // blue, so you know it goes behind
}
