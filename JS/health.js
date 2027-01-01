// Health, air, dying and respawning (game.html)

const MAX_HEALTH = 20; // two per heart
const MAX_AIR = 15 * 60; // 15 seconds under water
const HURT_STEPS = 30; // after getting hurt, nothing else can hurt you for half a second

// Minecraft allows 3 blocks, with a jump of 1.25. The jump here is higher, so this is too
const SAFE_FALL_BLOCKS = 5;

const health = {
  points: MAX_HEALTH,
  air: MAX_AIR,
  drownTimer: 0,
  hurtTimer: 0,
  isDead: false,
  deadSteps: 0, // steps since dying, for the animation
  fallStartY: 0, // highest point since the player last stood on something
};

//--------------------------------------------
// Getting hurt. Returns false if it did nothing
function hurtPlayer(amount, message) {
  if (health.isDead || health.hurtTimer > 0) return false;

  health.points = Math.max(0, health.points - amount);
  health.hurtTimer = HURT_STEPS;
  noteHurt();
  addExhaustion(0.1);
  shakeCamera(0.6);
  leaveBed();
  if (health.points === 0) {
    killPlayer(message);
    noteDeath();
  }
  return true;
}

// Falling hurts more the further it is, and water breaks the fall
function updateFalling() {
  const inWater = isTouchingWater(player.y, player.y + player.height);
  if (inWater) noteWaterLanding((getStandingY() - health.fallStartY) / BLOCK_SIZE);
  if (inWater || getStandingY() < health.fallStartY) health.fallStartY = getStandingY();
  if (!player.grounded) return;

  const blocks = (getStandingY() - health.fallStartY) / BLOCK_SIZE;
  health.fallStartY = getStandingY();
  const damage = Math.ceil(blocks - SAFE_FALL_BLOCKS);
  if (damage > 0) hurtPlayer(damage, damage > 4 ? "Steve fell from a high place" : "Steve hit the ground too hard");
}

function isHeadUnderWater() {
  const col = Math.floor((player.x + player.width / 2) / BLOCK_SIZE);
  const row = Math.floor((player.y + BLOCK_SIZE / 2) / BLOCK_SIZE);
  return world[col] !== undefined && world[col][row] === BLOCKS.WATER;
}

// Air runs out under water, then you lose a heart every second
function updateAir() {
  if (!isHeadUnderWater()) {
    health.air = Math.min(MAX_AIR, health.air + 4);
    health.drownTimer = 0;
    return;
  }

  if (health.air > 0) {
    health.air--;
    return;
  }
  health.drownTimer++;
  if (health.drownTimer >= 60) {
    health.drownTimer = 0;
    hurtPlayer(2, "Steve drowned");
  }
}

function healPlayer(amount) {
  health.points = Math.min(MAX_HEALTH, health.points + amount);
}

function updateHealth() {
  if (health.hurtTimer > 0) health.hurtTimer--;
  if (health.isDead) {
    health.deadSteps++;
  } else {
    updateFalling();
    updateAir();
    if (!health.isDead) updateHunger();
  }
  renderHealth();
}

//--------------------------------------------
// Dying and coming back
function setDeathScreen(open, message = "") {
  document.getElementById("deathScreen").classList.toggle("active", open);
  document.getElementById("deathMessage").innerText = message;
}

// Everything the player carries falls out on the spot
function dropInventory() {
  for (let i = 0; i < inventory.length; i++) {
    if (!inventory[i]) continue;
    const vx = (Math.random() - 0.5) * 6;
    const vy = -2 - Math.random() * 3;
    spawnDrop(inventory[i], player.x + player.width / 2, player.y + player.height / 2, vx, vy, THROWN_PICKUP_DELAY);
    inventory[i] = null;
  }
  renderSlots();
}

function killPlayer(message) {
  toggleInventory(false); // also lets go of every key
  health.isDead = true;
  stopEating();
  stopPulling();
  health.deadSteps = 0;
  dropInventory();
  setDeathScreen(true, message);
}

// Highest block of a column that isn't air
function getTopRow(col) {
  return world[col].findIndex((id) => id !== BLOCKS.AIR);
}

// You start without anything, so there has to be some wood close by
function isTreeNear(col) {
  for (let distance = 0; distance <= 24; distance++) {
    if (hasTree(col - distance) || hasTree(col + distance)) return true;
  }
  return false;
}

const spawnPoint = { x: 0, y: 0 }; // in pixels, the compass points here

// Stands the player on solid ground, as close to column 0 as possible
function placePlayerAtSpawn() {
  let spawnCol = 0;
  for (let i = 0; i < 1000; i++) {
    const col = i % 2 === 0 ? i / 2 : -(i + 1) / 2;
    if (!isLoaded(col)) loadColumnsAround(col);
    const ground = world[col][getTopRow(col)];
    if (isTreeNear(col) && isSolidBlock(ground) && ground !== BLOCKS.CACTUS) {
      spawnCol = col;
      break;
    }
  }
  loadColumnsAround(spawnCol);
  player.height = STAND_HEIGHT;

  player.x = spawnCol * BLOCK_SIZE + (BLOCK_SIZE - player.width) / 2;
  player.y = Math.max(0, getTopRow(spawnCol) * BLOCK_SIZE - player.height) - 0.01;
  player.vx = 0;
  player.vy = 0;
  player.push = 0;
  spawnPoint.x = player.x;
  spawnPoint.y = player.y;
  health.fallStartY = player.y;
}

function respawnPlayer() {
  health.points = MAX_HEALTH;
  health.air = MAX_AIR;
  health.hurtTimer = 0;
  health.isDead = false;
  resetHunger();
  if (!placePlayerAtBed()) placePlayerAtSpawn();
  jumpCamera();
  startFog();
  setDeathScreen(false);
}

//--------------------------------------------
// Short messages above the hotbar
const MESSAGE_MS = 3000;
let messageTimer = null;

function showMessage(text) {
  const element = document.getElementById("message");
  element.innerText = text;
  element.classList.add("active");
  document.getElementById("itemName").classList.remove("active"); // same place
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => element.classList.remove("active"), MESSAGE_MS);
}

onClick(document.getElementById("respawnButton"), (e) => {
  e.preventDefault();
  if (health.isDead) respawnPlayer();
});

//--------------------------------------------
// Hearts, drumsticks and bubbles above the hotbar
const heartsRow = document.getElementById("hearts");
const foodRow = document.getElementById("food");
const bubblesRow = document.getElementById("bubbles");
let shownHealth = "";

const HUD_PICTURES = 10; // in every row

for (const row of [heartsRow, foodRow, bubblesRow]) {
  for (let i = 0; i < HUD_PICTURES; i++) row.appendChild(document.createElement("section"));
}

// Minecraft's bars move 20 times per second, which is every 3 steps here
const STEPS_PER_TICK = 3;
const BLINK_STEPS = 60;

const bars = {
  steps: 0,
  lastPoints: MAX_HEALTH,
  blinkSteps: 0, // left after getting hurt
  joltTicks: 0,
  lostPoints: 0, // health before the hit, those hearts flash for a moment
};

// Two points per picture. The drumsticks fill from the right, that is done in the CSS
function getHalf(points, i) {
  return points >= i * 2 + 2 ? "full" : points === i * 2 + 1 ? "half" : "";
}

const HEAL_WAVE_TICKS = MAX_HEALTH + 5; // from the start of one wave to the next
const IDLE_WAVE_TICKS = 50; // 2.5 seconds
const JOLT_TICKS = 8; // the hearts shake this long after a hit

// getOffset gives the pixels to move each picture by
function moveRow(row, getOffset) {
  [...row.children].forEach((picture, i) => {
    const transform = `translateY(${getOffset(i)}px)`;
    if (picture.style.transform !== transform) picture.style.transform = transform;
  });
}

// A small hill that runs over a row, one picture per tick: the one at the top is 2 pixels up
function getWaveOffset(position, top) {
  return -Math.max(0, 2 - Math.abs(position - top));
}

// While you are fine, a wave runs over the hearts and then over the drumsticks, so the bars never
// stand still. That one is ours, the rest is like in Minecraft: the hearts tremble once only two are
// left and wave faster while healing, and the drumsticks shake when saturation is used up, more
// often the hungrier you are
function jiggleBars(points) {
  if (bars.steps % STEPS_PER_TICK !== 0) return;
  const tick = bars.steps / STEPS_PER_TICK;
  const shake = (most) => Math.floor(Math.random() * (most * 2 + 1)) - most;
  if (bars.joltTicks > 0) bars.joltTicks--;

  const isHungry = hunger.saturation === 0 && tick % (hunger.food * 3 + 1) === 0;
  const idleTop = (tick % IDLE_WAVE_TICKS) - 2;
  const heartTop = isHealing() ? (tick % HEAL_WAVE_TICKS) - 2 : idleTop;
  moveRow(heartsRow, (i) => {
    if (bars.joltTicks > 0) return shake(2);
    return points <= 4 ? Math.floor(Math.random() * 2) : getWaveOffset(i, heartTop);
  });
  // The first drumstick is the one on the right
  moveRow(foodRow, (i) => (isHungry ? shake(1) : getWaveOffset(HUD_PICTURES + 2 + (HUD_PICTURES - 1 - i), idleTop)));
}

// Getting hurt makes the hearts flash, together with the ones you just lost
function updateBlinking(points) {
  if (points < bars.lastPoints) {
    if (bars.blinkSteps === 0) bars.lostPoints = bars.lastPoints;
    bars.blinkSteps = BLINK_STEPS;
    bars.joltTicks = JOLT_TICKS;
  } else if (bars.blinkSteps > 0) {
    bars.blinkSteps--;
  }
  bars.lastPoints = points;
}

function renderHealth() {
  const { air } = health;
  const points = Math.ceil(health.points); // healing can add less than half a heart
  const { food } = hunger;
  bars.steps++;
  updateBlinking(points);
  jiggleBars(points);

  const bubbles = air < MAX_AIR ? Math.ceil((air / MAX_AIR) * 10) : 0;
  const isPopping = bubbles > 0 && air % 90 > 0 && air % 90 <= 8; // the last one, right before it's gone
  const isBlinking = Math.floor(bars.blinkSteps / (STEPS_PER_TICK * 3)) % 2 === 1;

  // Only touch the page when something looks different
  const isSick = hunger.sickSteps > 0;
  const current = [points, food, isSick, bubbles, isPopping, isBlinking, bars.lostPoints].join();
  if (current === shownHealth) return;
  shownHealth = current;

  heartsRow.classList.toggle("blinking", isBlinking);
  [...heartsRow.children].forEach((heart, i) => {
    const lost = isBlinking ? getHalf(bars.lostPoints, i) : "";
    heart.className = [getHalf(points, i), lost && `lost-${lost}`].join(" ").trim();
  });
  foodRow.classList.toggle("sick", isSick);
  [...foodRow.children].forEach((drumstick, i) => {
    drumstick.className = getHalf(food, i);
  });
  [...bubblesRow.children].forEach((bubble, i) => {
    // Filled from the right, so the leftmost one pops first
    const isShown = i >= 10 - bubbles;
    bubble.className = isShown ? (isPopping && i === 10 - bubbles ? "popping" : "bubble") : "";
  });
}
