// Everything drawn on the canvas (game.html)

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const settings = {
  lowLagMode: false, // flat colors instead of textures, L key
};

//--------------------------------------------
// Camera size. Where it goes is in camera.js
// You never see more blocks than this, so zooming out in the browser or using a huge
// window only makes everything bigger instead of showing more of the world
const MAX_VIEW_COLS = 48;
const MAX_VIEW_ROWS = 24;

const camera = { x: 0, y: 0, width: 0, height: 0 }; // in world pixels
let zoom = 1; // screen pixels per world pixel

function resize() {
  canvas.width = Math.round(window.innerWidth * window.devicePixelRatio);
  canvas.height = Math.round(window.innerHeight * window.devicePixelRatio);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.imageSmoothingEnabled = false; // sharp pixels, resizing the canvas turns it back on

  // A block is always a whole number of screen pixels, so there are no gaps between them
  const blockPixels = Math.ceil(Math.max(canvas.width / MAX_VIEW_COLS, canvas.height / MAX_VIEW_ROWS));
  zoom = blockPixels / BLOCK_SIZE;
  camera.width = canvas.width / zoom;
  camera.height = canvas.height / zoom;
}

// Columns and rows that are on screen
function getVisibleCells() {
  return {
    startCol: Math.floor(camera.x / BLOCK_SIZE),
    endCol: Math.floor((camera.x + camera.width) / BLOCK_SIZE) + 1,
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
  if (type === BLOCK_TYPES.TORCH) {
    drawTorch(type, col, row, target);
    return;
  }

  const x = col * BLOCK_SIZE;
  const y = row * BLOCK_SIZE;
  if (type === BLOCK_TYPES.SPAWNER) drawSpawnerMob(x, y, target);

  if (usesTexture(type)) {
    target.drawImage(type.image, x, y, BLOCK_SIZE, BLOCK_SIZE);
  } else if (type.bedSide) {
    target.fillStyle = "#8a5a33";
    target.fillRect(x, y + 22, BLOCK_SIZE, 5);
    target.fillStyle = type.color;
    target.fillRect(x, y + 14, BLOCK_SIZE, 8);
  } else if (type.passable && type !== BLOCK_TYPES.SUGAR_CANE) {
    // Plants: a stem with the color on top
    target.fillStyle = "#4f8a2f";
    target.fillRect(x + 14, y + 16, 4, 16);
    target.fillStyle = type.color;
    target.fillRect(x + 10, y + 12, 12, 10);
  } else if (type === BLOCK_TYPES.SUGAR_CANE) {
    // Stalks, so it doesn't look like a solid block
    target.fillStyle = type.color;
    for (const stalk of [4, 14, 24]) target.fillRect(x + stalk, y, 4, BLOCK_SIZE);
  } else {
    target.fillStyle = type.color;
    target.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE);
  }
}

function drawWorld({ startCol, endCol, startRow, endRow }) {
  ctx.strokeStyle = "rgba(0,0,0,0.1)";

  for (let col = startCol; col <= endCol; col++) {
    if (!isLoaded(col)) continue;
    for (let row = startRow; row <= endRow; row++) {
      const id = world[col][row];
      if (isHidden(col, row)) continue;
      if (showsWall(id)) drawWall(col, row);
      if (id === BLOCKS.AIR) continue;

      const type = getBlockType(id);
      drawBlock(type, col, row);

      // A thin outline helps to tell flat colors apart
      const hasOutline = id !== BLOCKS.WATER && !getBlockType(id).isLeaves && !getBlockType(id).passable && id !== BLOCKS.CACTUS;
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

//--------------------------------------------
// Clouds and player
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
const PLAYER_MARGIN = 56; // room for swinging arms and held items
playerCanvas.width = player.width + PLAYER_MARGIN * 2;
playerCanvas.height = player.height + PLAYER_MARGIN * 2;

function drawPlayer() {
  if (isSleeping()) {
    drawSleepingPlayer();
    return;
  }
  const left = Math.floor(player.x) - PLAYER_MARGIN;
  const top = Math.floor(getStandingY() + pose.feetOffset) - PLAYER_MARGIN;
  playerCtx.clearRect(0, 0, playerCanvas.width, playerCanvas.height);

  if (settings.lowLagMode || !isSkinReady()) {
    const lower = pose.crouch * (STAND_HEIGHT - CROUCH_HEIGHT);
    drawBlockyPlayer(playerCtx, PLAYER_MARGIN, PLAYER_MARGIN + lower, player.width, STAND_HEIGHT - lower);
  } else {
    drawSkin(playerCtx, playerCanvas.width / 2, PLAYER_MARGIN);
  }

  drawWaterOver(playerCtx, left, top);
  if (health.hurtTimer > 0) drawTint(playerCtx, HURT_COLOR);

  if (!health.isDead) {
    ctx.drawImage(playerCanvas, left, top);
    return;
  }

  const feetY = player.y + player.height;
  drawTippedOver(playerCanvas, player.x + player.width / 2, feetY, STAND_HEIGHT + PLAYER_MARGIN, health.deadSteps);
}

// Dying: tips over around the feet, then disappears after a second.
// feetInCanvas is how far down the feet are in the small canvas
function drawTippedOver(source, feetX, feetY, feetInCanvas, deadSteps) {
  if (deadSteps > 60) return;
  ctx.save();
  ctx.translate(feetX, feetY);
  ctx.rotate((Math.min(1, deadSteps / 20) * Math.PI) / 2);
  ctx.drawImage(source, -source.width / 2, -feetInCanvas);
  ctx.restore();
}

const HURT_COLOR = "rgba(255, 0, 0, 0.35)";

// Flash over whatever is already on this small canvas
function drawTint(target, color) {
  target.save();
  target.globalCompositeOperation = "source-atop";
  target.fillStyle = color;
  target.fillRect(0, 0, target.canvas.width, target.canvas.height);
  target.restore();
}

// See-through water on the parts that are under water, so they look submerged
// target is the small canvas of the player or an animal, left and top are where it goes
function drawWaterOver(target, left, top) {
  target.save();
  target.translate(-left, -top);
  target.globalCompositeOperation = "source-atop"; // only where something is drawn already
  target.globalAlpha = 0.6;

  const endCol = Math.floor((left + target.canvas.width) / BLOCK_SIZE);
  const endRow = Math.floor((top + target.canvas.height) / BLOCK_SIZE);
  for (let col = Math.floor(left / BLOCK_SIZE); col <= endCol; col++) {
    for (let row = Math.floor(top / BLOCK_SIZE); row <= endRow; row++) {
      const isWater = world[col] && world[col][row] === BLOCKS.WATER;
      if (isWater) drawBlock(BLOCK_TYPES.WATER, col, row, target);
    }
  }
  target.restore();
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

// See-through preview of the block you are holding, red if something is in the way
function drawPlacePreview(target, x, y) {
  const item = getActiveItem();
  if (!item || item.blockId === null || !hasSupport(item, target)) return;

  if (isInTheWay(item, target)) {
    drawOutline(x, y, "rgba(255, 70, 70, 0.9)");
    return;
  }

  ctx.save();
  ctx.globalAlpha = 0.5;
  const cells = getPlacedCells(item, target);
  for (const [col, row, id] of cells) drawBlock(getBlockType(id), col, row);
  ctx.restore();
  for (const [col, row] of cells) drawOutline(col * BLOCK_SIZE, row * BLOCK_SIZE, "rgba(255, 255, 255, 0.8)");
}

function drawTargetBlock() {
  const target = getMouseBlock();
  if (!target || !target.inReach || (getMouseMob() && !isBuildingWalls())) return;

  const x = target.col * BLOCK_SIZE;
  const y = target.row * BLOCK_SIZE;
  if (isBuildingWalls()) {
    drawTargetWall(target, x, y);
  } else if (isReplaceable(target.id) || (canPlaceInto(target.id) && canPlaceHeld(target))) {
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
  ctx.setTransform(zoom, 0, 0, zoom, 0, 0);
  ctx.clearRect(0, 0, camera.width, camera.height);

  ctx.save();
  ctx.translate(-Math.round(camera.x * zoom) / zoom, -Math.round(camera.y * zoom) / zoom);
  drawWorld(cells);
  drawFallingBlocks(blend);
  drawMobs(blend);
  drawArrows(blend);
  drawDrops(blend);
  drawPlayer();
  drawParticles(blend);
  drawFog(cells); // and the darkness, over everything
  drawSky(); // last, because the darkness is not for the sky
  drawParticles(blend, true);
  drawSweep();
  drawPuffs();
  drawTargetBlock();
  ctx.restore();

  drawModeLabel();
}
