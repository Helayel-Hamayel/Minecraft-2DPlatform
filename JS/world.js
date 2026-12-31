// The world grid, water and clouds (game.html). terrain.js decides what new land looks like

const BLOCK_SIZE = 32;

// world[col][row] is a block id. Columns go on forever in both directions, also below zero.
// They are made when you get close and stay in memory, so everything you build is kept
const world = {};

const LOAD_RANGE = 80; // columns to each side of the player
const ACTIVE_RANGE = 64; // water, sand, animals and items only move this close to the player

function isLoaded(col) {
  return world[col] !== undefined;
}

function getPlayerCol() {
  return Math.floor((player.x + player.width / 2) / BLOCK_SIZE);
}

function loadColumnsAround(middleCol) {
  for (let col = middleCol - LOAD_RANGE; col <= middleCol + LOAD_RANGE; col++) {
    if (isLoaded(col)) continue;
    world[col] = createColumn(col);
    addFogColumn(col);
    addWallColumn(col);
    if (!unpackColumn(col)) addDungeonContents(col); // world_save.js
  }
}

function getActiveCols() {
  const middle = getPlayerCol();
  return { firstCol: middle - ACTIVE_RANGE, lastCol: middle + ACTIVE_RANGE };
}

// x in pixels
function isActive(x) {
  return Math.abs(x - player.x) < ACTIVE_RANGE * BLOCK_SIZE;
}

//--------------------------------------------
// Water
// Water falls straight down, or slides sideways toward the nearest drop.
// It always moves and never copies itself, so the amount of water stays the same.
const WATER_FLOW_RANGE = 7;

// Water washes away torches and sugar cane
function canWaterEnter(col, row) {
  const id = world[col][row];
  return id === BLOCKS.AIR || Boolean(id !== undefined && getBlockType(id).passable && !getBlockType(id).bedSide);
}

function moveWater(col, row, newCol, newRow) {
  if (world[newCol][newRow] !== BLOCKS.AIR) popBlock(newCol, newRow);
  world[col][row] = BLOCKS.AIR;
  world[newCol][newRow] = BLOCKS.WATER;
}

// How many blocks away the nearest drop is in one direction (Infinity if there is none)
function distanceToDrop(col, row, dir) {
  for (let i = 1; i <= WATER_FLOW_RANGE; i++) {
    const c = col + dir * i;
    if (!isLoaded(c) || !canWaterEnter(c, row)) return Infinity;
    if (canWaterEnter(c, row + 1)) return i;
  }
  return Infinity;
}

function updateWater() {
  const { firstCol, lastCol } = getActiveCols();
  for (let row = GRID_HEIGHT - 2; row >= 0; row--) {
    for (let col = firstCol; col <= lastCol; col++) {
      if (world[col][row] !== BLOCKS.WATER) continue;

      if (canWaterEnter(col, row + 1)) {
        moveWater(col, row, col, row + 1);
        continue;
      }

      const left = distanceToDrop(col, row, -1);
      const right = distanceToDrop(col, row, 1);
      if (left === Infinity && right === Infinity) continue;

      let dir = left < right ? -1 : 1;
      if (left === right) dir = Math.random() < 0.5 ? -1 : 1;

      moveWater(col, row, col + dir, row);
      if (dir === 1) col++; // already moved this tick, don't move it twice
    }
  }
}

//--------------------------------------------
// Clouds
// They drift past and come back on the other side, always around the camera
const CLOUD_SPREAD = 3000;
const CLOUD_CAMERA_Y = (SURFACE_ROW - 14) * BLOCK_SIZE; // where the camera is on flat ground
const CLOUD_DEPTH = 0.3; // how much they move when you go up or down, they are far away
const clouds = [];

function spawnClouds() {
  for (let i = 0; i < 30; i++) {
    clouds.push({
      x: player.x + (Math.random() - 0.5) * CLOUD_SPREAD,
      y: Math.random() * 120 + 20,
      width: Math.random() * 80 + 60,
      height: Math.random() * 20 + 15,
      speed: Math.random() * 0.2 + 0.1,
    });
  }
}

function updateClouds() {
  const middle = camera.x + camera.width / 2;
  for (const cloud of clouds) {
    cloud.x += cloud.speed;
    const distance = cloud.x + cloud.width / 2 - middle;
    if (Math.abs(distance) > CLOUD_SPREAD / 2) cloud.x -= Math.sign(distance) * CLOUD_SPREAD;
  }
}

function getCloudY(cloud) {
  return cloud.y + camera.y + (CLOUD_CAMERA_Y - camera.y) * CLOUD_DEPTH;
}
