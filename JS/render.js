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
  ctx.imageSmoothingEnabled = false; // sharp pixels, resizing the canvas turns it back on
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
  return !settings.lowLagMode && isPictureReady(type.image);
}

function drawBlock(type, col, row, target = ctx) {
  const x = col * BLOCK_SIZE;
  const y = row * BLOCK_SIZE;

  if (usesTexture(type)) {
    target.drawImage(type.image, x, y, BLOCK_SIZE, BLOCK_SIZE);
  } else {
    target.fillStyle = type.color;
    target.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE);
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

// Three colored boxes, for flat color mode and in case the skin is missing
function drawBlockyPlayer(target, x, y, width, height) {
  PLAYER_PIXELS.forEach((color, i) => {
    target.fillStyle = color;
    target.fillRect(x, y + (i * height) / 3, width, height / 3);
  });
}

// The player is drawn on its own small canvas first, so water can cover just his pixels
const playerCanvas = document.createElement("canvas");
const playerCtx = playerCanvas.getContext("2d");
const PLAYER_MARGIN = 48; // room for swinging arms and held items
playerCanvas.width = player.width + PLAYER_MARGIN * 2;
playerCanvas.height = player.height + PLAYER_MARGIN * 2;

function drawPlayer() {
  const left = Math.floor(player.x) - PLAYER_MARGIN;
  const top = Math.floor(player.y) - PLAYER_MARGIN;
  playerCtx.clearRect(0, 0, playerCanvas.width, playerCanvas.height);

  if (settings.lowLagMode || !isSkinReady()) {
    drawBlockyPlayer(playerCtx, PLAYER_MARGIN, PLAYER_MARGIN, player.width, player.height);
  } else {
    drawSkin(playerCtx, playerCanvas.width / 2, PLAYER_MARGIN);
  }

  playerCtx.save();
  playerCtx.translate(-left, -top);
  drawWaterOverPlayer(left, top);
  playerCtx.restore();

  if (health.hurtTimer > 0) {
    playerCtx.save();
    playerCtx.globalCompositeOperation = "source-atop";
    playerCtx.fillStyle = "rgba(255, 0, 0, 0.35)";
    playerCtx.fillRect(0, 0, playerCanvas.width, playerCanvas.height);
    playerCtx.restore();
  }

  if (!health.isDead) {
    ctx.drawImage(playerCanvas, left, top);
    return;
  }

  // Tips over, then disappears after a second
  if (health.deadSteps > 60) return;
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height);
  ctx.rotate((Math.min(1, health.deadSteps / 20) * Math.PI) / 2);
  ctx.drawImage(playerCanvas, -playerCanvas.width / 2, -player.height - PLAYER_MARGIN);
  ctx.restore();
}

// See-through water on the parts that are under water, so they look submerged
function drawWaterOverPlayer(left, top) {
  playerCtx.globalCompositeOperation = "source-atop"; // only where the player already is
  playerCtx.globalAlpha = 0.6;

  const endCol = Math.floor((left + playerCanvas.width) / BLOCK_SIZE);
  const endRow = Math.floor((top + playerCanvas.height) / BLOCK_SIZE);
  for (let col = Math.floor(left / BLOCK_SIZE); col <= endCol; col++) {
    for (let row = Math.floor(top / BLOCK_SIZE); row <= endRow; row++) {
      const isWater = world[col] && world[col][row] === BLOCKS.WATER;
      if (isWater) drawBlock(BLOCK_TYPES.WATER, col, row, playerCtx);
    }
  }
}

//--------------------------------------------
// Marker on the block under the mouse
// Minecraft's 10 crack pictures, from barely scratched to almost broken
const CRACK_IMAGES = Array.from({ length: 10 }, (_, stage) => getPicture(`cracks/destroy_stage_${stage}.png`));

function drawCracks(x, y) {
  const stage = Math.min(9, Math.floor(mouse.breakProgress * 10));
  const image = CRACK_IMAGES[stage];
  if (settings.lowLagMode || !isPictureReady(image)) {
    drawCrackLines(x, y);
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = "hard-light"; // darkens and lightens the block like in Minecraft
  ctx.drawImage(image, x, y, BLOCK_SIZE, BLOCK_SIZE);
  ctx.restore();
}

// Simple version for flat color mode
function drawCrackLines(x, y) {
  ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();

  if (mouse.breakProgress > 0.15) {
    ctx.moveTo(x + 10, y + 16);
    ctx.lineTo(x + 22, y + 16);
    ctx.moveTo(x + 16, y + 10);
    ctx.lineTo(x + 16, y + 22);
  }
  if (mouse.breakProgress > 0.45) {
    ctx.moveTo(x + 10, y + 16);
    ctx.lineTo(x + 4, y + 8);
    ctx.moveTo(x + 22, y + 16);
    ctx.lineTo(x + 28, y + 24);
  }
  if (mouse.breakProgress > 0.75) {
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
    if (mouse.breakProgress > 0) drawCracks(x, y);
    drawOutline(x, y, "rgba(255, 255, 255, 0.8)");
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
  drawParticles(blend);
  drawWorldBorder(cells);
  drawTargetBlock();
  ctx.restore();

  drawModeLabel();
}
