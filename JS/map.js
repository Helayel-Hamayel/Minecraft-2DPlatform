// The map and the compass (game.html). Loaded before game.js
//
// Right click with an empty map to start one. It covers one part of the world, from the sky
// to the bedrock, and fills in with what you have explored while you hold it.

const MAP_SIZE = GRID_HEIGHT; // blocks to each side, so the whole height fits
const MAP_SKY = -1; // open air, instead of a block id
const MAP_CAVE = -2;
const MAP_EMPTY = -3;
const MAP_COLORS = { [MAP_SKY]: "#a9d3e8", [MAP_CAVE]: "#4b4036" };

const maps = []; // every map that was started. A filled map item has its position in here

const mapPanel = document.getElementById("mapPanel");
const mapCanvas = document.getElementById("mapCanvas");
const mapCtx = mapCanvas.getContext("2d");
const playerMarker = getPicture("map/player.png");
const farMarker = getPicture("map/player_off_map.png");

//--------------------------------------------
// Starting a map
// Maps are laid out side by side like tiles, so two of them never overlap halfway
function createMap(col) {
  const canvas = document.createElement("canvas");
  canvas.width = MAP_SIZE;
  canvas.height = MAP_SIZE;
  const firstCol = Math.floor((col + MAP_SIZE / 2) / MAP_SIZE) * MAP_SIZE - MAP_SIZE / 2;
  maps.push({ firstCol, canvas, cells: new Int16Array(MAP_SIZE * MAP_SIZE).fill(MAP_EMPTY) });
  return maps.length - 1;
}

function paintMapCell({ canvas }, x, row, cell) {
  const canvasCtx = canvas.getContext("2d");
  canvasCtx.fillStyle = MAP_COLORS[cell] || getBlockType(cell).color;
  canvasCtx.fillRect(x, row, 1, 1);
}

// From a saved world
function restoreMap(firstCol, cells) {
  const map = maps[createMap(firstCol + MAP_SIZE / 2)];
  map.cells.set(cells);
  cells.forEach((cell, i) => {
    if (cell !== MAP_EMPTY) paintMapCell(map, Math.floor(i / MAP_SIZE), i % MAP_SIZE, cell);
  });
}

function startMap() {
  const filled = createItem("filled_map");
  filled.mapId = createMap(getPlayerCol());
  useActiveItem();

  if (!inventory[activeSlotIndex]) {
    inventory[activeSlotIndex] = filled;
  } else {
    const leftover = addItem(filled);
    if (leftover) throwItem(leftover);
  }
  renderSlots();
}

function updateMapItem() {
  const item = getActiveItem();
  if (!item || item.id !== "map" || !mouse.isRightClicked || isUsingBlock()) return;
  mouse.isRightClicked = false;
  startMap();
}

//--------------------------------------------
// Filling it in
function getMapCell(col, row) {
  const id = world[col][row];
  if (id !== BLOCKS.AIR) return id;
  return getWallBlock(col, row) === null ? MAP_SKY : MAP_CAVE;
}

// Copies everything explored close to the player that changed since last time
function recordMap(map) {
  const { firstCol, lastCol } = getActiveCols();
  const start = Math.max(firstCol, map.firstCol);
  const end = Math.min(lastCol, map.firstCol + MAP_SIZE - 1);

  for (let col = start; col <= end; col++) {
    const x = col - map.firstCol;
    for (let row = 0; row < MAP_SIZE; row++) {
      if (fogState[col][row] === HIDDEN) continue;
      const cell = getMapCell(col, row);
      if (map.cells[x * MAP_SIZE + row] === cell) continue;
      map.cells[x * MAP_SIZE + row] = cell;
      paintMapCell(map, x, row, cell);
    }
  }
}

//--------------------------------------------
// Showing it
const MAP_DETAIL = 4; // canvas pixels per block, so the marker looks sharp
mapCanvas.width = MAP_SIZE * MAP_DETAIL;
mapCanvas.height = MAP_SIZE * MAP_DETAIL;

// An arrow that points where the player looks, or a dot at the side when he left the map
function drawMapMarker(map) {
  const x = (player.x + player.width / 2) / BLOCK_SIZE - map.firstCol;
  const y = Math.max(0, (player.y + player.height / 2) / BLOCK_SIZE);
  const isOnMap = x >= 0 && x <= MAP_SIZE;
  const size = 10 * MAP_DETAIL;

  mapCtx.save();
  mapCtx.translate(Math.max(3, Math.min(MAP_SIZE - 3, x)) * MAP_DETAIL, Math.min(MAP_SIZE - 3, y) * MAP_DETAIL);
  if (isOnMap) mapCtx.rotate((pose.facing * Math.PI) / 2);
  const marker = isOnMap ? playerMarker : farMarker;
  if (isPictureReady(marker)) mapCtx.drawImage(marker, -size / 2, -size / 2, size, size);
  mapCtx.restore();
}

function updateMap() {
  const item = getActiveItem();
  const map = !health.isDead && item && item.id === "filled_map" ? maps[item.mapId] : null;
  mapPanel.classList.toggle("active", Boolean(map));
  if (!map) return;

  recordMap(map);
  mapCtx.imageSmoothingEnabled = false;
  mapCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
  mapCtx.drawImage(map.canvas, 0, 0, mapCanvas.width, mapCanvas.height);
  drawMapMarker(map);
}

//--------------------------------------------
// Compass. The needle points to where you start and respawn
const COMPASS_PICTURES = 32; // compass_00 points down, and then it goes around clockwise
let compassPicture = 0;

for (let i = 0; i < COMPASS_PICTURES; i++) getPicture(getCompassIcon(i)); // load them all before they are needed

function getCompassIcon(picture = compassPicture) {
  return `items/compass_${String(picture).padStart(2, "0")}.png`;
}

function updateCompass() {
  const dx = spawnPoint.x - player.x;
  const dy = spawnPoint.y - player.y;
  const turn = Math.atan2(-dx, dy) / (Math.PI * 2);
  const picture = (Math.round(turn * COMPASS_PICTURES) + COMPASS_PICTURES) % COMPASS_PICTURES;
  if (picture === compassPicture) return;

  compassPicture = picture;
  const isShown = [...inventory, heldItem].some((item) => item && item.id === "compass");
  if (isShown && isInventoryOpen) updateInventoryScreen();
  else if (isShown) renderSlots();
}
