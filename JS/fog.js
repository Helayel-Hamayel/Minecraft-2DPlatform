// Fog: underground is black until you get there (game.html). Loaded after player.js
//
// There are three states, like in old strategy games:
// hidden   : black, never seen
// explored : seen before, but you are not there now. Drawn darker
// visible  : around you, and everything under the open sky
//
// You see through open space only, plus the first block of every wall around it.

const FOG_RADIUS = 10; // blocks
const FOG_MAX_PATH = 16; // how far around corners you can see
const FOG_FADE = 0.08; // how quickly it appears, per step
const EXPLORED_LIGHT = 0.4; // 0 is black, 1 is normal

const HIDDEN = 0;
const EXPLORED = 1;
const VISIBLE = 2;

const fogSize = WORLD_WIDTH * GRID_HEIGHT;
const fogState = new Uint8Array(fogSize);
const fogLight = new Float32Array(fogSize); // what is drawn right now, follows fogState smoothly

function fogIndex(col, row) {
  return row * WORLD_WIDTH + col;
}

function isInsideWorld(col, row) {
  return col >= 0 && col < WORLD_WIDTH && row >= 0 && row < GRID_HEIGHT;
}

function isHidden(col, row) {
  return isInsideWorld(col, row) && fogState[fogIndex(col, row)] === HIDDEN;
}

// Air, water, trees and glass don't block the view
function isSeeThrough(col, row) {
  const id = world[col][row];
  return !isSolidBlock(id) || Boolean(getBlockType(id).seeThrough);
}

//--------------------------------------------
// Finding out what is visible
// Shows an open cell and the blocks right around it
function showAround(col, row) {
  for (let c = col - 1; c <= col + 1; c++) {
    for (let r = row - 1; r <= row + 1; r++) {
      if (isInsideWorld(c, r)) fogState[fogIndex(c, r)] = VISIBLE;
    }
  }
}

// Everything with nothing above it is always visible
function showUnderSky() {
  for (let col = 0; col < WORLD_WIDTH; col++) {
    for (let row = 0; row < GRID_HEIGHT && isSeeThrough(col, row); row++) showAround(col, row);
  }
}

// Spreads from the player through open space, one block further each round
function showAroundPlayer() {
  const middleCol = Math.floor((player.x + player.width / 2) / BLOCK_SIZE);
  const topRow = Math.floor(player.y / BLOCK_SIZE);
  const bottomRow = Math.floor((player.y + player.height - 1) / BLOCK_SIZE);
  const middleRow = (topRow + bottomRow) / 2;
  const seen = new Set();
  let edge = [];

  const visit = (col, row, next) => {
    if (!isInsideWorld(col, row) || seen.has(fogIndex(col, row)) || !isSeeThrough(col, row)) return;
    if (Math.hypot(col - middleCol, row - middleRow) > FOG_RADIUS) return;
    seen.add(fogIndex(col, row));
    next.push([col, row]);
    showAround(col, row);
  };

  for (let row = topRow; row <= bottomRow; row++) visit(middleCol, row, edge);
  for (let i = 0; i < FOG_MAX_PATH && edge.length > 0; i++) {
    const next = [];
    for (const [col, row] of edge) {
      visit(col - 1, row, next);
      visit(col + 1, row, next);
      visit(col, row - 1, next);
      visit(col, row + 1, next);
    }
    edge = next;
  }
}

function updateFog() {
  for (let i = 0; i < fogSize; i++) {
    if (fogState[i] === VISIBLE) fogState[i] = EXPLORED;
  }
  showUnderSky();
  showAroundPlayer();
}

const FOG_LIGHTS = [0, EXPLORED_LIGHT, 1]; // by state

function fadeFog() {
  for (let i = 0; i < fogSize; i++) {
    const difference = FOG_LIGHTS[fogState[i]] - fogLight[i];
    if (difference !== 0) fogLight[i] += Math.max(-FOG_FADE, Math.min(FOG_FADE, difference));
  }
}

// Start of the game, without the fade
function startFog() {
  updateFog();
  for (let i = 0; i < fogSize; i++) fogLight[i] = FOG_LIGHTS[fogState[i]];
}

//--------------------------------------------
// Drawing
// One pixel per block, drawn much bigger so the edges turn soft
const fogCanvas = document.createElement("canvas");
const fogCtx = fogCanvas.getContext("2d");
fogCanvas.width = WORLD_WIDTH;
fogCanvas.height = GRID_HEIGHT;
const fogPixels = fogCtx.createImageData(WORLD_WIDTH, GRID_HEIGHT);

function drawFog({ startCol, endCol, startRow, endRow }) {
  for (let i = 0; i < fogSize; i++) fogPixels.data[i * 4 + 3] = (1 - fogLight[i]) * 255;
  fogCtx.putImageData(fogPixels, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = !settings.lowLagMode;
  ctx.drawImage(fogCanvas, 0, 0, WORLD_WIDTH * BLOCK_SIZE, GRID_HEIGHT * BLOCK_SIZE);

  // The soft edge would let ores shine through, so hidden blocks are painted over completely
  ctx.fillStyle = "#000";
  for (let row = startRow; row <= endRow; row++) {
    let first = -1; // start of a row of hidden blocks, to draw them in one go
    for (let col = startCol; col <= endCol + 1; col++) {
      const hidden = col <= endCol && isHidden(col, row);
      if (hidden && first === -1) first = col;
      if (hidden || first === -1) continue;
      ctx.fillRect(first * BLOCK_SIZE, row * BLOCK_SIZE, (col - first) * BLOCK_SIZE, BLOCK_SIZE);
      first = -1;
    }
  }
  ctx.restore();
}
