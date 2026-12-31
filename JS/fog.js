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
const EXPLORED_LIGHT = 0.5; // 0 is black, 1 is as bright as when you are there

const HIDDEN = 0;
const EXPLORED = 1;
const VISIBLE = 2;

// Both by column, like the world itself
const fogState = {};
const fogLight = {}; // what is drawn right now, follows fogState smoothly

function addFogColumn(col) {
  fogState[col] = new Uint8Array(GRID_HEIGHT);
  fogLight[col] = new Float32Array(GRID_HEIGHT);
}

function isInsideWorld(col, row) {
  return isLoaded(col) && row >= 0 && row < GRID_HEIGHT;
}

function isHidden(col, row) {
  return isInsideWorld(col, row) && fogState[col][row] === HIDDEN;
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
      if (isInsideWorld(c, r)) fogState[c][r] = VISIBLE;
    }
  }
}

// Everything with nothing above it is always visible
function showUnderSky({ firstCol, lastCol }) {
  for (let col = firstCol; col <= lastCol; col++) {
    for (let row = 0; row < GRID_HEIGHT && isSeeThrough(col, row); row++) showAround(col, row);
  }
}

// Spreads from the player through open space, one block further each round
function showAroundPlayer() {
  const middleCol = getPlayerCol();
  const topRow = Math.floor(player.y / BLOCK_SIZE);
  const bottomRow = Math.floor((player.y + player.height - 1) / BLOCK_SIZE);
  const middleRow = (topRow + bottomRow) / 2;
  const seen = new Set();
  let edge = [];

  const visit = (col, row, next) => {
    const key = `${col},${row}`;
    if (!isInsideWorld(col, row) || seen.has(key) || !isSeeThrough(col, row)) return;
    if (Math.hypot(col - middleCol, row - middleRow) > FOG_RADIUS) return;
    seen.add(key);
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
  const cols = getActiveCols();
  for (let col = cols.firstCol; col <= cols.lastCol; col++) {
    const states = fogState[col];
    for (let row = 0; row < GRID_HEIGHT; row++) {
      if (states[row] === VISIBLE) states[row] = EXPLORED;
    }
  }
  showUnderSky(cols);
  showAroundPlayer();
}

const FOG_LIGHTS = [0, EXPLORED_LIGHT, 1]; // by state

// What gets drawn is the fog and the light (light.js) together.
// amount is the biggest change allowed, 1 is instant
function fadeFog(amount = FOG_FADE) {
  const { firstCol, lastCol } = getActiveCols();
  for (let col = firstCol; col <= lastCol; col++) {
    const states = fogState[col];
    const lights = fogLight[col];
    if (!hasLight(col, 0)) continue; // new land, it gets light on the next world tick
    for (let row = 0; row < GRID_HEIGHT; row++) {
      const state = states[row];
      const target = state === HIDDEN ? 0 : FOG_LIGHTS[state] * light.shown[getLightIndex(col, row)];
      const difference = target - lights[row];
      if (difference !== 0) lights[row] += Math.max(-amount, Math.min(amount, difference));
    }
  }
}

// After spawning somewhere, without the fade
function startFog() {
  updateFog();
  updateLight();
  fadeFog(1);
}

//--------------------------------------------
// Drawing
// One pixel per block, drawn much bigger so the edges turn soft
const fogCanvas = document.createElement("canvas");
const fogCtx = fogCanvas.getContext("2d");
let fogPixels = null;

function drawFog({ startCol, endCol, startRow, endRow }) {
  // One block extra on every side, so the soft edges line up while the camera moves
  const firstCol = startCol - 1;
  const firstRow = startRow - 1;
  const width = endCol - startCol + 3;
  const height = endRow - startRow + 3;
  if (!fogPixels || fogCanvas.width !== width || fogCanvas.height !== height) {
    fogCanvas.width = width;
    fogCanvas.height = height;
    fogPixels = fogCtx.createImageData(width, height);
  }

  for (let x = 0; x < width; x++) {
    const lights = fogLight[firstCol + x];
    for (let y = 0; y < height; y++) {
      const row = firstRow + y;
      let brightness = lights && row < GRID_HEIGHT ? lights[row] : 0;
      if (row < 0) brightness = 1;
      const i = (y * width + x) * 4;
      const warmth = getWarmth(firstCol + x, row) * brightness;
      // Darkness is black, and lamps put an orange glow over it that is strongest up close
      const glow = warmth * 0.2;
      const alpha = 1 - brightness * (1 - glow);
      const moonlight = getMoonlight(firstCol + x, row); // makes the darkness outside a bit blue
      fogPixels.data[i] = (glow / alpha || 0) * 255 + moonlight * 8;
      fogPixels.data[i + 1] = (glow / alpha || 0) * 130 + moonlight * 14;
      fogPixels.data[i + 2] = (glow / alpha || 0) * 30 + moonlight * 48;
      fogPixels.data[i + 3] = alpha * 255;
    }
  }
  fogCtx.putImageData(fogPixels, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = !settings.lowLagMode;
  ctx.globalCompositeOperation = "source-atop"; // only over what is drawn, not over the open sky
  ctx.drawImage(fogCanvas, firstCol * BLOCK_SIZE, firstRow * BLOCK_SIZE, width * BLOCK_SIZE, height * BLOCK_SIZE);

  ctx.globalCompositeOperation = "source-over";

  // The soft edge would let ores shine through, so hidden blocks are painted over completely
  ctx.fillStyle = "#000";
  for (let row = startRow; row <= endRow; row++) {
    let first = null; // start of a row of hidden blocks, to draw them in one go
    for (let col = startCol; col <= endCol + 1; col++) {
      const hidden = col <= endCol && isHidden(col, row);
      if (hidden && first === null) first = col;
      if (hidden || first === null) continue;
      ctx.fillRect(first * BLOCK_SIZE, row * BLOCK_SIZE, (col - first) * BLOCK_SIZE, BLOCK_SIZE);
      first = null;
    }
  }
  ctx.restore();
}
