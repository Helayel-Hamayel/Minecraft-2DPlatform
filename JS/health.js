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
// Getting hurt
function hurtPlayer(amount, message) {
  if (health.isDead || health.hurtTimer > 0) return;

  health.points = Math.max(0, health.points - amount);
  health.hurtTimer = HURT_STEPS;
  addExhaustion(0.1);
  if (health.points === 0) killPlayer(message);
}

// Falling hurts more the further it is, and water breaks the fall
function updateFalling() {
  const inWater = isTouchingWater(player.y, player.y + player.height);
  if (inWater || player.y < health.fallStartY) health.fallStartY = player.y;
  if (!player.grounded) return;

  const blocks = (player.y - health.fallStartY) / BLOCK_SIZE;
  health.fallStartY = player.y;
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
  health.deadSteps = 0;
  dropInventory();
  setDeathScreen(true, message);
}

// Highest block of a column that isn't air
function getTopRow(col) {
  return world[col].findIndex((id) => id !== BLOCKS.AIR);
}

// Stands the player on the ground in the middle of the world, or as close to it as possible
function placePlayerAtSpawn() {
  const middle = Math.floor(WORLD_WIDTH / 2);
  let spawnCol = middle;
  for (let i = 0; i < WORLD_WIDTH; i++) {
    const col = middle + (i % 2 === 0 ? i / 2 : -(i + 1) / 2);
    if (col < 1 || col > WORLD_WIDTH - 2) continue;
    if (isSolidBlock(world[col][getTopRow(col)])) {
      spawnCol = col;
      break;
    }
  }

  player.x = spawnCol * BLOCK_SIZE + (BLOCK_SIZE - player.width) / 2;
  player.y = Math.max(0, getTopRow(spawnCol) * BLOCK_SIZE - player.height) - 0.01;
  player.vx = 0;
  player.vy = 0;
  health.fallStartY = player.y;
}

function respawnPlayer() {
  health.points = MAX_HEALTH;
  health.air = MAX_AIR;
  health.hurtTimer = 0;
  health.isDead = false;
  resetHunger();
  placePlayerAtSpawn();
  setDeathScreen(false);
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

for (const row of [heartsRow, foodRow, bubblesRow]) {
  for (let i = 0; i < 10; i++) row.appendChild(document.createElement("section"));
}

// Minecraft's bars move 20 times per second, which is every 3 steps here
const STEPS_PER_TICK = 3;
const BLINK_STEPS = 60;

const bars = {
  steps: 0,
  lastPoints: MAX_HEALTH,
  blinkSteps: 0, // left after getting hurt
  lostPoints: 0, // health before the hit, those hearts flash for a moment
};

// Two points per picture. The drumsticks fill from the right, that is done in the CSS
function getHalf(points, i) {
  return points >= i * 2 + 2 ? "full" : points === i * 2 + 1 ? "half" : "";
}

const WAVE_TICKS = MAX_HEALTH + 5; // from the start of one wave to the next

// getOffset gives the pixels to move each picture by
function moveRow(row, getOffset) {
  [...row.children].forEach((picture, i) => {
    picture.style.transform = `translateY(${getOffset(i)}px)`;
  });
}

// The hearts tremble all the time once only two are left, and jump up one after another
// while healing. The drumsticks jump when saturation is used up, more often the hungrier
// you are. Same as in Minecraft, but there the wave needs the Regeneration effect
function jiggleBars(points) {
  if (bars.steps % STEPS_PER_TICK !== 0) return;
  const tick = bars.steps / STEPS_PER_TICK;
  const isHungry = hunger.saturation === 0 && tick % (hunger.food * 3 + 1) === 0;
  const waveHeart = isHealing() ? tick % WAVE_TICKS : -1;
  moveRow(heartsRow, (i) => (points <= 4 ? Math.floor(Math.random() * 2) : 0) - (i === waveHeart ? 2 : 0));
  moveRow(foodRow, () => (isHungry ? Math.floor(Math.random() * 3) - 1 : 0));
}

// Getting hurt makes the hearts flash, together with the ones you just lost
function updateBlinking(points) {
  if (points < bars.lastPoints) {
    if (bars.blinkSteps === 0) bars.lostPoints = bars.lastPoints;
    bars.blinkSteps = BLINK_STEPS;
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
  const current = [points, food, bubbles, isPopping, isBlinking, bars.lostPoints].join();
  if (current === shownHealth) return;
  shownHealth = current;

  heartsRow.classList.toggle("blinking", isBlinking);
  [...heartsRow.children].forEach((heart, i) => {
    const lost = isBlinking ? getHalf(bars.lostPoints, i) : "";
    heart.className = [getHalf(points, i), lost && `lost-${lost}`].join(" ").trim();
  });
  [...foodRow.children].forEach((drumstick, i) => {
    drumstick.className = getHalf(food, i);
  });
  [...bubblesRow.children].forEach((bubble, i) => {
    // Filled from the right, so the leftmost one pops first
    const isShown = i >= 10 - bubbles;
    bubble.className = isShown ? (isPopping && i === 10 - bubbles ? "popping" : "bubble") : "";
  });
}
