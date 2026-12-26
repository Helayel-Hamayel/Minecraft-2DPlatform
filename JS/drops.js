// Items lying in the world (game.html). Loaded after inventory.js and before game.js

const DROP_SIZE = 16;
const DROP_LIFETIME = 5 * 60 * 60; // 5 minutes at 60 steps per second
const DROP_GRAVITY = 0.4;
const DROP_MAX_FALL = 8;

const PULL_RANGE = 48; // drops this close (in pixels) fly toward the player
const PULL_SPEED = 5;
const MERGE_RANGE = 24;

const MINED_PICKUP_DELAY = 15; // steps before a mined block can be picked up
const THROWN_PICKUP_DELAY = 60; // longer, so you don't instantly grab what you threw

const drops = [];

//--------------------------------------------
// Creating drops
function spawnDrop(item, centerX, centerY, vx, vy, pickupDelay) {
  const x = centerX - DROP_SIZE / 2;
  const y = centerY - DROP_SIZE / 2;
  drops.push({ item, x, y, previousX: x, previousY: y, vx, vy, age: 0, pickupDelay, grounded: false });
}

// A mined block pops out of the hole it left
function dropFromBlock(item, col, row) {
  const centerX = (col + 0.5) * BLOCK_SIZE;
  const centerY = (row + 0.5) * BLOCK_SIZE;
  spawnDrop(item, centerX, centerY, Math.random() * 2 - 1, -2.5, MINED_PICKUP_DELAY);
}

// The player throws an item toward the mouse
function throwItem(item) {
  const centerX = player.x + player.width / 2;
  const direction = mouse.worldX < centerX ? -1 : 1;
  spawnDrop(item, centerX, player.y + BLOCK_SIZE * 1.25, direction * 4, -2, THROWN_PICKUP_DELAY);
}

//--------------------------------------------
// Collision
function isSolidForDrops(col, row) {
  if (isWorldEdge(col) || row >= GRID_HEIGHT) return true;
  if (row < 0) return false;
  const block = world[col][row];
  return (
    block !== BLOCKS.AIR &&
    block !== BLOCKS.WATER &&
    block !== BLOCKS.WOOD &&
    block !== BLOCKS.LEAVES
  );
}

// Wood and leaves only hold a drop that lands on them from above, same as the player
function isPlatform(col, row) {
  if (row < 0 || row >= GRID_HEIGHT || isWorldEdge(col)) return false;
  return world[col][row] === BLOCKS.WOOD || world[col][row] === BLOCKS.LEAVES;
}

// Check every cell the drop would cover at this position
function dropCells(x, y, test) {
  const endCol = Math.floor((x + DROP_SIZE) / BLOCK_SIZE);
  const endRow = Math.floor((y + DROP_SIZE) / BLOCK_SIZE);
  for (let col = Math.floor(x / BLOCK_SIZE); col <= endCol; col++) {
    for (let row = Math.floor(y / BLOCK_SIZE); row <= endRow; row++) {
      if (test(col, row)) return true;
    }
  }
  return false;
}

function moveDrop(drop) {
  // A block was placed on top of it: push it up until it's free
  if (dropCells(drop.x, drop.y, isSolidForDrops)) {
    drop.y -= 4;
    drop.vx = 0;
    drop.vy = 0;
    return;
  }

  drop.x += drop.vx;
  if (dropCells(drop.x, drop.y, isSolidForDrops)) {
    drop.x -= drop.vx;
    drop.vx = 0;
  }

  const oldBottom = drop.y + DROP_SIZE;
  drop.y += drop.vy;
  drop.grounded = false;

  const landsOnPlatform = (col, row) =>
    drop.vy > 0 && oldBottom <= row * BLOCK_SIZE && isPlatform(col, row);

  if (dropCells(drop.x, drop.y, (col, row) => isSolidForDrops(col, row) || landsOnPlatform(col, row))) {
    if (drop.vy > 0) {
      const floorRow = Math.floor((drop.y + DROP_SIZE) / BLOCK_SIZE);
      drop.y = floorRow * BLOCK_SIZE - DROP_SIZE - 0.01;
      drop.grounded = true;
    } else {
      drop.y -= drop.vy;
    }
    drop.vy = 0;
  }
}

//--------------------------------------------
// Updating
function isInWater(drop) {
  const col = Math.floor((drop.x + DROP_SIZE / 2) / BLOCK_SIZE);
  const row = Math.floor((drop.y + DROP_SIZE / 2) / BLOCK_SIZE);
  return world[col] !== undefined && world[col][row] === BLOCKS.WATER;
}

// Pull the drop toward the player and collect it on contact.
// Returns true if the player is pulling it.
function pullToPlayer(drop) {
  if (drop.age < drop.pickupDelay || !hasRoomFor(drop.item)) return false;

  // Closest point of the player's body to the drop
  const centerX = drop.x + DROP_SIZE / 2;
  const centerY = drop.y + DROP_SIZE / 2;
  const dx = Math.max(player.x, Math.min(centerX, player.x + player.width)) - centerX;
  const dy = Math.max(player.y, Math.min(centerY, player.y + player.height)) - centerY;
  const distance = Math.hypot(dx, dy);

  if (distance > PULL_RANGE) return false;
  if (distance <= DROP_SIZE / 2) {
    drop.item = addItem(drop.item); // whatever didn't fit stays on the ground
    return true;
  }

  drop.vx = (dx / distance) * PULL_SPEED;
  drop.vy = (dy / distance) * PULL_SPEED;
  return true;
}

function applyDropForces(drop) {
  if (isInWater(drop)) {
    drop.vy += (-1.2 - drop.vy) * 0.1; // float up
    drop.vx *= 0.9;
  } else {
    drop.vy = Math.min(drop.vy + DROP_GRAVITY, DROP_MAX_FALL);
    drop.vx *= drop.grounded ? 0.7 : 0.98;
  }
}

// Join drops of the same item that lie close together
function mergeDrops() {
  for (let i = 0; i < drops.length; i++) {
    for (let j = i + 1; j < drops.length; j++) {
      const a = drops[i];
      const b = drops[j];
      if (!a.item || !b.item || !a.item.canStackWith(b.item)) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > MERGE_RANGE) continue;

      if (mergeStacks(b.item, a.item)) b.item = null;
      a.age = Math.min(a.age, b.age);
      a.pickupDelay = Math.max(a.pickupDelay, b.pickupDelay);
    }
  }
}

function updateDrops() {
  for (const drop of drops) {
    drop.previousX = drop.x;
    drop.previousY = drop.y;
    drop.age++;
    if (!pullToPlayer(drop)) applyDropForces(drop);
    if (drop.item) moveDrop(drop);
  }

  mergeDrops();

  // Remove the ones that were collected, merged or are too old
  for (let i = drops.length - 1; i >= 0; i--) {
    if (!drops[i].item || drops[i].age > DROP_LIFETIME) drops.splice(i, 1);
  }
}

//--------------------------------------------
// Drawing. blend goes from 0 to 1 between the last two physics steps
const dropIcons = {};

function getDropIcon(url) {
  if (!dropIcons[url]) {
    dropIcons[url] = new Image();
    dropIcons[url].src = url;
  }
  return dropIcons[url];
}

function drawDrops(blend) {
  for (const drop of drops) {
    const x = drop.previousX + (drop.x - drop.previousX) * blend;
    const y = drop.previousY + (drop.y - drop.previousY) * blend;
    if (x + DROP_SIZE < camera.x || x > camera.x + camera.width) continue;

    const bob = drop.grounded ? Math.sin(drop.age * 0.08) * 2 - 3 : 0;
    const icon = getDropIcon(drop.item.iconUrl);
    if (!icon.complete || icon.naturalWidth === 0) continue;

    // A second copy behind it shows there is more than one
    if (drop.item.count > 1) ctx.drawImage(icon, x + 4, y + bob - 4, DROP_SIZE, DROP_SIZE);
    ctx.drawImage(icon, x, y + bob, DROP_SIZE, DROP_SIZE);
  }
}
