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
  healTimer: 0,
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
  health.healTimer = 0;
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

// Half a heart every 4 seconds
function updateHealing() {
  if (health.points >= MAX_HEALTH) return;
  health.healTimer++;
  if (health.healTimer >= 240) {
    health.healTimer = 0;
    health.points++;
  }
}

function updateHealth() {
  if (health.hurtTimer > 0) health.hurtTimer--;
  if (health.isDead) {
    health.deadSteps++;
  } else {
    updateFalling();
    updateAir();
    updateHealing();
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
  placePlayerAtSpawn();
  setDeathScreen(false);
}

onClick(document.getElementById("respawnButton"), (e) => {
  e.preventDefault();
  if (health.isDead) respawnPlayer();
});

//--------------------------------------------
// Hearts and bubbles above the hotbar
const heartsRow = document.getElementById("hearts");
const bubblesRow = document.getElementById("bubbles");
let shownHealth = "";

for (const row of [heartsRow, bubblesRow]) {
  for (let i = 0; i < 10; i++) row.appendChild(document.createElement("section"));
}

function renderHealth() {
  const { points, air, hurtTimer } = health;
  const bubbles = air < MAX_AIR ? Math.ceil((air / MAX_AIR) * 10) : 0;
  const isPopping = bubbles > 0 && air % 90 > 0 && air % 90 <= 8; // the last one, right before it's gone
  const isBlinking = Math.floor(hurtTimer / 8) % 2 === 1;

  // Only touch the page when something looks different
  const current = [points, bubbles, isPopping, isBlinking].join();
  if (current === shownHealth) return;
  shownHealth = current;

  heartsRow.classList.toggle("blinking", isBlinking);
  heartsRow.classList.toggle("shaking", points <= 4);
  [...heartsRow.children].forEach((heart, i) => {
    heart.className = points >= i * 2 + 2 ? "full" : points === i * 2 + 1 ? "half" : "";
  });
  [...bubblesRow.children].forEach((bubble, i) => {
    // Filled from the right, so the leftmost one pops first
    const isShown = i >= 10 - bubbles;
    bubble.className = isShown ? (isPopping && i === 10 - bubbles ? "popping" : "bubble") : "";
  });
}
