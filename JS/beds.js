// Beds: placing, sleeping through the night, and waking up there after dying (game.html).
// Loaded after health.js

const SLEEP_STEPS = 5 * 60;
const MONSTER_COLS_NEAR_BED = 8;
const MONSTER_ROWS_NEAR_BED = 5;

const sleep = { steps: 0, bed: null }; // bed is where its head is, as { col, row, side }
let homeBed = null; // same, the last bed you used

//--------------------------------------------
// A bed is two blocks. side goes from the head to the foot: 1 right, -1 left
function getBedIds(side) {
  return side > 0 ? [BLOCKS.BED_HEAD_LEFT, BLOCKS.BED_FOOT_LEFT] : [BLOCKS.BED_HEAD_RIGHT, BLOCKS.BED_FOOT_RIGHT];
}

// Both halves need each other
function isBedWhole(col, row) {
  const { bedSide, isBedFoot } = getBlockType(world[col][row]);
  const [head, foot] = getBedIds(bedSide);
  const other = world[col + (isBedFoot ? -bedSide : bedSide)];
  return other !== undefined && other[row] === (isBedFoot ? head : foot);
}

function canHoldBed(col, row) {
  if (!isInsideWorld(col, row + 1) || !canPlaceInto(world[col][row]) || world[col][row] === BLOCKS.WATER) return false;
  const below = getBlockType(world[col][row + 1]);
  return isSolidBlock(below.id) || Boolean(below.platform);
}

// The foot goes under the mouse and the head behind it, or the other way if there is no room.
// Returns [col, row, block id] for both halves, or null
function getBedCells({ col, row }) {
  if (!canHoldBed(col, row)) return null;
  const distance = (col + 0.5) * BLOCK_SIZE - (player.x + player.width / 2);
  const away = Math.abs(distance) < BLOCK_SIZE / 2 ? pose.facing : Math.sign(distance);
  const direction = [away, -away].find((dir) => canHoldBed(col + dir, row));
  if (!direction) return null;
  const [head, foot] = getBedIds(-direction);
  return [[col, row, foot], [col + direction, row, head]];
}

//--------------------------------------------
// Sleeping
function isSleeping() {
  return sleep.bed !== null;
}

function isMonsterNearBed({ col, row }) {
  return mobs.some((mob) => {
    const cols = Math.abs((mob.x + mob.width / 2) / BLOCK_SIZE - (col + 0.5));
    const rows = Math.abs((mob.y + mob.height) / BLOCK_SIZE - (row + 1));
    return isMonster(mob) && !mob.isDead && cols <= MONSTER_COLS_NEAR_BED && rows <= MONSTER_ROWS_NEAR_BED;
  });
}

function useBed({ col, row, type }) {
  mouse.isRightClicked = false;
  const bed = { col: type.isBedFoot ? col - type.bedSide : col, row, side: type.bedSide };
  const isNewHome = !homeBed || homeBed.col !== bed.col || homeBed.row !== bed.row;
  homeBed = bed;

  const news = isNewHome ? "Respawn point set. " : "";
  if (isDaytime()) {
    showMessage(`${news}You can sleep only at night`);
  } else if (isMonsterNearBed(bed)) {
    showMessage(`${news}You may not rest now; there are monsters nearby`);
  } else {
    if (isNewHome) showMessage("Respawn point set");
    toggleInventory(false); // also lets go of every key
    sleep.bed = bed;
    sleep.steps = 0;
    document.getElementById("sleepScreen").classList.add("active");
  }
}

function leaveBed() {
  if (!isSleeping()) return;
  sleep.bed = null;
  document.getElementById("sleepScreen").classList.remove("active");
}

function updateSleep() {
  if (!isSleeping()) return;
  sleep.steps++;
  document.getElementById("sleepScreen").style.setProperty("--dark", Math.min(1, sleep.steps / SLEEP_STEPS));
  if (!isBedWholeAt(sleep.bed)) {
    leaveBed();
  } else if (sleep.steps >= SLEEP_STEPS) {
    noteSlept(sleep.bed);
    worldTime.ticks = (Math.floor(worldTime.ticks / DAY_TICKS) + 1) * DAY_TICKS;
    leaveBed();
  }
}

function isBedWholeAt({ col, row, side }) {
  return isLoaded(col) && world[col][row] === getBedIds(side)[0] && isBedWhole(col, row);
}

onClick(document.getElementById("leaveBedButton"), (e) => {
  e.preventDefault();
  leaveBed();
});

//--------------------------------------------
// Waking up at home after dying
// Next to the bed, or in front of it if there is no other place. Returns false without a bed
function placePlayerAtBed() {
  if (!homeBed) return false;
  loadColumnsAround(homeBed.col);
  if (!isBedWholeAt(homeBed)) {
    homeBed = null;
    return false;
  }

  const { col, row, side } = homeBed;
  const y = (row + 1) * BLOCK_SIZE - STAND_HEIGHT - 0.01;
  const hasFloor = (c) => isInsideWorld(c, row + 1) && (isSolidBlock(world[c][row + 1]) || isPlatform(c, row + 1));
  player.height = STAND_HEIGHT;
  for (const c of [col + side * 2, col - side, col + side, col]) {
    const x = c * BLOCK_SIZE + (BLOCK_SIZE - player.width) / 2;
    if (!hasFloor(c) || checkCollision(x, y)) continue;
    player.x = x;
    player.y = y;
    player.vx = 0;
    player.vy = 0;
    player.push = 0;
    health.fallStartY = y;
    return true;
  }
  return false;
}

//--------------------------------------------
// Lying in bed: only the head sticks out, the rest is a bump under the blanket
function drawSleepingPlayer() {
  const { col, row, side } = sleep.bed;
  const isTextured = !settings.lowLagMode && isSkinReady();
  const mattress = 14; // pixels from the top of the block
  const breath = Math.sin(pose.age * 0.04);

  ctx.save();
  ctx.translate((side > 0 ? col : col + 1) * BLOCK_SIZE, row * BLOCK_SIZE + mattress);
  ctx.scale(side, 1); // now the head is always on the left

  ctx.save();
  ctx.translate(27, -8);
  ctx.rotate(-Math.PI / 2);
  if (isTextured) {
    drawSkinPart(ctx, "head", "right", 0, -8);
  } else {
    ctx.fillStyle = PLAYER_PIXELS[0];
    ctx.fillRect(-12, -24, 24, 24);
  }
  ctx.restore();

  const blanket = BLOCK_TYPES.BED_FOOT_LEFT.image;
  const height = 10 + breath;
  if (usesTexture(BLOCK_TYPES.BED_FOOT_LEFT)) {
    ctx.drawImage(blanket, 0, 7, 16, 4, 25, -height, 37, height + 2);
  } else {
    ctx.fillStyle = BLOCK_TYPES.BED_FOOT_LEFT.color;
    ctx.fillRect(25, -height, 37, height + 2);
  }
  ctx.restore();
}
