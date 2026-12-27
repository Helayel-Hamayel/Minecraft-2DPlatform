// Everything drawn on the canvas (game.html)

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const settings = {
  lowLagMode: false, // flat colors instead of textures, L key
};

//--------------------------------------------
// Camera
const camera = { x: 0, y: 0, width: canvas.width, height: canvas.height };

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = Math.min(GRID_HEIGHT * BLOCK_SIZE, window.innerHeight);
  camera.width = canvas.width;
  camera.height = canvas.height;
}

// Keep the player in the middle, without showing anything outside the world
function updateCamera() {
  camera.x = player.x - camera.width / 2 + player.width / 2;
  camera.y = player.y - camera.height / 2 + player.height / 2;

  camera.x = Math.max(
    0,
    Math.min(camera.x, WORLD_WIDTH * BLOCK_SIZE - camera.width),
  );
  camera.y = Math.max(
    0,
    Math.min(camera.y, GRID_HEIGHT * BLOCK_SIZE - camera.height),
  );
}

// Columns and rows that are on screen
function getVisibleCells() {
  return {
    startCol: Math.max(0, Math.floor(camera.x / BLOCK_SIZE)),
    endCol: Math.min(WORLD_WIDTH - 1, Math.floor((camera.x + camera.width) / BLOCK_SIZE) + 1),
    startRow: Math.max(0, Math.floor(camera.y / BLOCK_SIZE)),
    endRow: Math.min(GRID_HEIGHT - 1, Math.floor((camera.y + camera.height) / BLOCK_SIZE) + 1),
  };
}

//--------------------------------------------
// Blocks
// True if this block is drawn with its texture, false for a flat color
function usesTexture(type) {
  return !settings.lowLagMode && type.image.complete && type.image.naturalWidth > 0;
}

function drawBlock(type, col, row) {
  const x = col * BLOCK_SIZE;
  const y = row * BLOCK_SIZE;

  if (usesTexture(type)) {
    ctx.drawImage(type.image, x, y, BLOCK_SIZE, BLOCK_SIZE);
  } else {
    ctx.fillStyle = type.color;
    ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE);
  }
}

function drawWorld({ startCol, endCol, startRow, endRow }) {
  ctx.strokeStyle = "rgba(0,0,0,0.1)";

  for (let col = startCol; col <= endCol; col++) {
    for (let row = startRow; row <= endRow; row++) {
      const id = world[col][row];
      if (id === BLOCKS.AIR) continue;

      const type = getBlockType(id);
      drawBlock(type, col, row);

      // A thin outline helps to tell flat colors apart
      const hasOutline = id !== BLOCKS.LEAVES && id !== BLOCKS.WATER;
      if (hasOutline && !usesTexture(type)) {
        ctx.strokeRect(col * BLOCK_SIZE, row * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
      }
    }
  }
}

function drawFallingBlocks(blend) {
  for (const block of fallingBlocks) {
    const y = block.previousY + (block.y - block.previousY) * blend;
    drawBlock(getBlockType(block.id), block.col, y / BLOCK_SIZE);
  }
}

// The force field is see-through, so the terrain behind it stays visible
function drawWorldBorder({ startCol, endCol, startRow, endRow }) {
  const type = BLOCK_TYPES.WORLDEDGE;
  ctx.save();
  if (!usesTexture(type)) ctx.globalAlpha = 0.4;

  for (const col of [0, WORLD_WIDTH - 1]) {
    if (col < startCol || col > endCol) continue;
    for (let row = startRow; row <= endRow; row++) drawBlock(type, col, row);
  }
  ctx.restore();
}

//--------------------------------------------
// Clouds and player
function drawClouds() {
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  for (const cloud of clouds) {
    if (cloud.x + cloud.width <= camera.x || cloud.x >= camera.x + camera.width) continue;
    ctx.beginPath();
    ctx.roundRect(cloud.x, cloud.y, cloud.width, cloud.height, 6);
    ctx.fill();
  }
}

function drawPlayer() {
  PLAYER_PIXELS.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(player.x, player.y + i * BLOCK_SIZE, player.width, BLOCK_SIZE);
  });
}

// Water over the player, so the part of the body under water looks submerged
function drawWaterOverPlayer() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(player.x, player.y, player.width, player.height);
  ctx.clip();
  ctx.globalAlpha = 0.6;

  const endCol = Math.floor((player.x + player.width) / BLOCK_SIZE);
  const endRow = Math.floor((player.y + player.height) / BLOCK_SIZE);
  for (let col = Math.floor(player.x / BLOCK_SIZE); col <= endCol; col++) {
    for (let row = Math.floor(player.y / BLOCK_SIZE); row <= endRow; row++) {
      if (world[col] && world[col][row] === BLOCKS.WATER) drawBlock(BLOCK_TYPES.WATER, col, row);
    }
  }
  ctx.restore();
}

//--------------------------------------------
// Marker on the block under the mouse
function drawCracks(x, y) {
  ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();

  if (mouse.breakProgress > 15) {
    ctx.moveTo(x + 10, y + 16);
    ctx.lineTo(x + 22, y + 16);
    ctx.moveTo(x + 16, y + 10);
    ctx.lineTo(x + 16, y + 22);
  }
  if (mouse.breakProgress > 45) {
    ctx.moveTo(x + 10, y + 16);
    ctx.lineTo(x + 4, y + 8);
    ctx.moveTo(x + 22, y + 16);
    ctx.lineTo(x + 28, y + 24);
  }
  if (mouse.breakProgress > 75) {
    ctx.moveTo(x + 16, y + 10);
    ctx.lineTo(x + 26, y + 4);
    ctx.moveTo(x + 16, y + 22);
    ctx.lineTo(x + 6, y + 28);
  }
  ctx.stroke();
}

function drawOutline(x, y, color) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.strokeRect(x, y, BLOCK_SIZE, BLOCK_SIZE);
}

// See-through preview of the block you are holding, red if the player is in the way
function drawPlacePreview(target, x, y) {
  const item = getActiveItem();
  if (!item || item.blockId === null || !hasNeighborBlock(target)) return;

  if (overlapsPlayer(target)) {
    drawOutline(x, y, "rgba(255, 70, 70, 0.9)");
    return;
  }

  ctx.save();
  ctx.globalAlpha = 0.5;
  drawBlock(getBlockType(item.blockId), target.col, target.row);
  ctx.restore();
  drawOutline(x, y, "rgba(255, 255, 255, 0.8)");
}

function drawTargetBlock() {
  const target = getMouseBlock();
  if (!target || !target.inReach) return;

  const x = target.col * BLOCK_SIZE;
  const y = target.row * BLOCK_SIZE;
  if (isReplaceable(target.id)) {
    drawPlacePreview(target, x, y);
  } else {
    drawOutline(x, y, "rgba(255, 255, 255, 0.8)");
    if (mouse.breakProgress > 0) drawCracks(x, y);
  }
  ctx.lineWidth = 1;
}

function drawModeLabel() {
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(10, 10, 190, 26);
  ctx.fillStyle = "#FFF";
  ctx.font = "12px sans-serif";
  ctx.fillText(`Mode: ${settings.lowLagMode ? "SOLID BOXES" : "TEXTURED"} (Press L)`, 18, 27);
}

//--------------------------------------------
// One frame, from back to front. blend goes from 0 to 1 between the last two physics steps
function render(blend = 1) {
  const cells = getVisibleCells();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-Math.floor(camera.x), -Math.floor(camera.y));
  drawClouds();
  drawWorld(cells);
  drawFallingBlocks(blend);
  drawDrops(blend);
  drawPlayer();
  drawWaterOverPlayer();
  drawWorldBorder(cells);
  drawTargetBlock();
  ctx.restore();

  drawModeLabel();
}
