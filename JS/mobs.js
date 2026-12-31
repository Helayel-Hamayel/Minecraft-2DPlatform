// Animals and monsters: how they move, get hit and die (game.html). monsters.js has what only
// monsters do, and mob_models.js draws all of them.
//
// width, height : size of the body in pixels
// health        : same as in Minecraft, 2 per heart
// walkSpeed     : pixels per step
// fleeSpeed     : same, while running away after getting hit
// drops         : what it leaves behind, as [item id, least, most]
// rareDrop      : something extra, chance goes from 0 to 1
// isMonster     : hunts the player
// attack        : how, see ATTACKS in monsters.js. damage is per hit
// burnsInSun    : takes damage under the open sky
// sinks         : walks on the ground under water instead of swimming

const MOB_TYPES = {
  pig: { width: 40, height: 48, health: 10, walkSpeed: 0.9, fleeSpeed: 2.2, drops: [["porkchop", 1, 3]] },
  cow: { width: 44, height: 72, health: 10, walkSpeed: 0.8, fleeSpeed: 2.8, drops: [["beef", 1, 3], ["leather", 0, 2]] },
  // Shears give more wool than this, see sheep.js
  sheep: { width: 40, height: 66, health: 8, walkSpeed: 0.8, fleeSpeed: 2.4, drops: [["wool", 1, 1], ["mutton", 1, 2]] },
  zombie: {
    name: "Zombie",
    width: 28,
    height: 95, // a tiny bit less than 3 blocks, to fit in tunnels of that height
    health: 20,
    walkSpeed: 2,
    drops: [["rotten_flesh", 0, 2]],
    rareDrop: { id: "iron_ingot", chance: 0.025 },
    isMonster: true,
    attack: "hit",
    damage: 3,
    burnsInSun: true,
    sinks: true,
  },
  skeleton: {
    name: "Skeleton",
    width: 28,
    height: 95,
    health: 20,
    walkSpeed: 2,
    drops: [["bone", 0, 2], ["arrow", 0, 2]],
    rareDrop: { id: "bow", chance: 0.085 },
    isMonster: true,
    attack: "shoot",
    burnsInSun: true,
    sinks: true,
  },
  creeper: {
    name: "Creeper",
    width: 28,
    height: 77,
    health: 20,
    walkSpeed: 2,
    drops: [["gunpowder", 0, 2]],
    isMonster: true,
    attack: "explode",
    sinks: true,
  },
};

const ANIMALS = Object.keys(MOB_TYPES).filter((kind) => !MOB_TYPES[kind].isMonster);

const MOB_JUMP = -7.5; // enough for one block
const MOB_GRAVITY = 0.6;
const MOB_MAX_FALL = 14;
const MOB_SAFE_FALL = 3; // blocks
const MOB_HURT_STEPS = 30; // can't be hit again for half a second
const MOB_DEATH_STEPS = 60;
const FLEE_STEPS = 5 * 60;

const mobs = [];

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

//--------------------------------------------
// Spawning
function createMob(kind, centerX, feetY) {
  const type = MOB_TYPES[kind];
  const x = centerX - type.width / 2;
  const y = feetY - type.height - 0.01;
  return {
    kind,
    width: type.width,
    height: type.height,
    x,
    y,
    previousX: x,
    previousY: y,
    vx: 0,
    vy: 0,
    push: 0, // knocked back by a hit
    grounded: true,
    fallStartY: y,
    health: type.health,
    hurtTimer: 0,
    fleeTimer: 0,
    direction: 0, // -1 left, 1 right, 0 standing still
    restTimer: Math.random() * 200, // steps until it thinks of something else to do
    isDead: false,
    deadSteps: 0,
    facing: Math.random() < 0.5 ? -1 : 1,
    lookAngle: 0,
    lookTarget: 0,
    walkCycle: 0,
    walkAmount: 0,

    climate: getBiome(Math.floor(centerX / BLOCK_SIZE)).climate, // where it comes from decides how it looks

    // Only for sheep
    isSheared: false,
    eatSteps: 0, // left until it's done with the grass

    // Only for monsters
    huntTimer: 0, // steps left until it forgets about the player
    attackTimer: 0,
    swing: 0, // steps left in the arm swing
    isBurning: false,
    burnTimer: 0,
    pullSteps: 0, // how far the bow is pulled
    fuse: 0, // how close a creeper is to exploding
    isFuseLit: false,
  };
}

// First solid block of a column. Trees don't count, animals walk through them
function getGroundRow(col) {
  return world[col].findIndex((id) => isSolidBlock(id));
}

// Animals live on grass, and on snow in the snowy biome
function canSpawnMob(kind, col) {
  const groundRow = getGroundRow(col);
  const ground = world[col][groundRow];
  if (ground !== BLOCKS.GRASS && ground !== BLOCKS.SNOW) return false;
  if (world[col][groundRow - 1] === BLOCKS.WATER) return false;

  const mob = createMob(kind, (col + 0.5) * BLOCK_SIZE, groundRow * BLOCK_SIZE);
  return !isMobInWall(mob.x, mob.y, mob);
}

// A few of the same kind close together
function spawnHerd(kind, cols) {
  if (cols.length === 0) return;
  const middle = cols[Math.floor(Math.random() * cols.length)];
  const near = cols.filter((col) => Math.abs(col - middle) <= 4);
  const size = 3 + Math.floor(Math.random() * 2);
  for (let i = 0; i < size; i++) {
    const col = near[Math.floor(Math.random() * near.length)];
    mobs.push(createMob(kind, (col + 0.5) * BLOCK_SIZE, getGroundRow(col) * BLOCK_SIZE));
  }
}

function getSpawnCols(kind, firstCol, lastCol) {
  const cols = [];
  for (let col = firstCol; col <= lastCol; col++) {
    if (canSpawnMob(kind, col)) cols.push(col);
  }
  return cols;
}

function getLoadedSpawnCols(kind) {
  const { firstCol, lastCol } = getActiveCols();
  return getSpawnCols(kind, firstCol, lastCol);
}

function countNearbyMobs(kind) {
  return mobs.filter((mob) => mob.kind === kind && isActive(mob.x)).length;
}

// The world is split in sections, and some of them get a herd the first time you come close
const HERD_SECTION = 32;
const HERD_CHANCE = 0.6;
const spawnedSections = new Set();

function spawnHerdsInNewLand() {
  const middle = getPlayerCol();
  const firstSection = Math.ceil((middle - LOAD_RANGE + 2) / HERD_SECTION);
  const lastSection = Math.floor((middle + LOAD_RANGE - 2) / HERD_SECTION) - 1;
  for (let section = firstSection; section <= lastSection; section++) {
    if (spawnedSections.has(section)) continue;
    spawnedSections.add(section);
    if (seededRandom(section, 0, 8) >= HERD_CHANCE) continue;
    const kind = ANIMALS[Math.floor(seededRandom(section, 0, 9) * ANIMALS.length)];
    spawnHerd(kind, getSpawnCols(kind, section * HERD_SECTION, (section + 1) * HERD_SECTION - 1));
  }
}

// There is always one herd of each close to where you start
function spawnFirstMobs() {
  spawnHerdsInNewLand();
  for (const kind of ANIMALS) {
    if (countNearbyMobs(kind) === 0) spawnHerd(kind, getLoadedSpawnCols(kind));
  }
}

// New ones show up off screen once there are only a few left, so you never run out of food
const RESPAWN_STEPS = 60 * 60;
let respawnTimer = 0;

function respawnMobs() {
  respawnTimer++;
  if (respawnTimer < RESPAWN_STEPS) return;
  respawnTimer = 0;

  for (const kind of ANIMALS) {
    if (countNearbyMobs(kind) >= 2) continue;
    const isOffScreen = (col) => Math.abs(col - getPlayerCol()) > MAX_VIEW_COLS / 2 + 3;
    spawnHerd(kind, getLoadedSpawnCols(kind).filter(isOffScreen));
    return;
  }
}

//--------------------------------------------
// Moving
function isMobInWall(x, y, mob) {
  return anyCell(x, y, mob.width, mob.height, isSolidForDrops);
}

function isMobInWater(mob) {
  const isWater = (col, row) => Boolean(world[col]) && world[col][row] === BLOCKS.WATER;
  return anyCell(mob.x, mob.y + mob.height * 0.5, mob.width, mob.height * 0.5, isWater);
}

// Don't walk off cliffs or into water
function isSafeAhead(mob) {
  const frontX = mob.direction > 0 ? mob.x + mob.width + 4 : mob.x - 4;
  const col = Math.floor(frontX / BLOCK_SIZE);
  const feetRow = Math.floor((mob.y + mob.height + 1) / BLOCK_SIZE);
  if (!isLoaded(col)) return false;

  for (let row = feetRow; row <= feetRow + MOB_SAFE_FALL; row++) {
    if (row < 0) continue;
    if (row >= GRID_HEIGHT) return true;
    if (world[col][row] === BLOCKS.WATER && !MOB_TYPES[mob.kind].sinks) return false;
    if (isSolidForDrops(col, row) || isPlatform(col, row)) return true;
  }
  return false;
}

function chooseWhatToDo(mob) {
  mob.restTimer--;
  if (mob.fleeTimer > 0) {
    mob.fleeTimer--;
    if (mob.fleeTimer === 0) mob.restTimer = 0;
    return;
  }
  if (mob.restTimer > 0) return;

  const isWalking = mob.direction !== 0;
  mob.direction = isWalking || Math.random() < 0.3 ? 0 : Math.random() < 0.5 ? -1 : 1;
  mob.restTimer = mob.direction === 0 ? randomBetween(120, 480) : randomBetween(60, 240);
  mob.lookTarget = mob.direction === 0 ? randomBetween(-0.5, 0.5) : 0;
}

function moveMobSideways(mob, inWater) {
  const type = MOB_TYPES[mob.kind];
  if (mob.grounded && !inWater && mob.direction !== 0 && !isSafeAhead(mob)) {
    mob.direction = mob.fleeTimer > 0 ? -mob.direction : 0;
  }

  let speed = mob.fleeTimer > 0 ? type.fleeSpeed : type.walkSpeed;
  if (inWater) speed *= 0.6;
  mob.vx = mob.isDead ? 0 : mob.direction * speed;
  // Skeletons keep looking at you while they step back
  if (mob.direction !== 0 && !mob.isDead && mob.pullSteps === 0) mob.facing = mob.direction;

  const step = mob.vx + mob.push;
  mob.push *= 0.85;
  if (Math.abs(mob.push) < 0.05) mob.push = 0;
  if (step === 0 || !isMobInWall(mob.x + step, mob.y, mob)) {
    mob.x += step;
    return;
  }

  // Jump up if it's only one block high, turn around if not
  mob.vx = 0;
  if (!mob.grounded && !inWater) return;
  const canJumpUp = !isMobInWall(mob.x + step, mob.y - BLOCK_SIZE - 1, mob) && !isMobInWall(mob.x, mob.y - BLOCK_SIZE - 1, mob);
  if (mob.direction === 0) return;
  if (canJumpUp) mob.vy = MOB_JUMP;
  else mob.direction = -mob.direction;
}

function moveMobVertically(mob, inWater) {
  if (inWater) mob.vy += ((MOB_TYPES[mob.kind].sinks ? 1.5 : -1.2) - mob.vy) * 0.1;
  else mob.vy = Math.min(mob.vy + MOB_GRAVITY, MOB_MAX_FALL);

  const oldBottom = mob.y + mob.height;
  mob.y += mob.vy;
  mob.grounded = false;

  const landsOnPlatform = (col, row) => mob.vy > 0 && oldBottom <= row * BLOCK_SIZE && isPlatform(col, row);
  const isBlocked = anyCell(mob.x, mob.y, mob.width, mob.height, (col, row) => isSolidForDrops(col, row) || landsOnPlatform(col, row));

  if (isBlocked && mob.vy > 0) {
    mob.y = Math.floor((mob.y + mob.height) / BLOCK_SIZE) * BLOCK_SIZE - mob.height - 0.01;
    mob.grounded = true;
  } else if (isBlocked) {
    mob.y -= mob.vy;
  }
  if (isBlocked) mob.vy = 0;

  // Falling hurts them too
  if (inWater || mob.y < mob.fallStartY) mob.fallStartY = mob.y;
  if (!mob.grounded) return;
  const damage = Math.ceil((mob.y - mob.fallStartY) / BLOCK_SIZE - MOB_SAFE_FALL);
  mob.fallStartY = mob.y;
  if (damage > 0) hurtMob(mob, damage);
}

// Animals standing inside each other slowly move apart
function separateMobs(nearby) {
  for (let i = 0; i < nearby.length; i++) {
    for (let j = i + 1; j < nearby.length; j++) {
      const a = nearby[i];
      const b = nearby[j];
      if (a.isDead || b.isDead || Math.abs(a.y - b.y) > BLOCK_SIZE) continue;
      const distance = a.x + a.width / 2 - (b.x + b.width / 2);
      if (Math.abs(distance) >= (a.width + b.width) / 2) continue;

      const nudge = distance >= 0 ? 0.3 : -0.3;
      if (!isMobInWall(a.x + nudge, a.y, a)) a.x += nudge;
      if (!isMobInWall(b.x - nudge, b.y, b)) b.x -= nudge;
    }
  }
}

function updateMob(mob) {
  mob.previousX = mob.x;
  mob.previousY = mob.y;
  if (mob.hurtTimer > 0) mob.hurtTimer--;
  if (mob.isDead) mob.deadSteps++;
  else if (!isMonster(mob) || !hunt(mob)) chooseWhatToDo(mob);
  if (isMonster(mob) && !mob.isDead) updateMonster(mob);
  if (mob.kind === "sheep" && !mob.isDead) updateSheep(mob);

  // A block ended up on top of it: push it up until it's free
  if (isMobInWall(mob.x, mob.y, mob)) {
    mob.y -= 4;
    mob.vy = 0;
    mob.fallStartY = mob.y;
  } else {
    const inWater = isMobInWater(mob);
    moveMobSideways(mob, inWater);
    moveMobVertically(mob, inWater);
  }

  const speed = Math.abs(mob.vx);
  mob.walkAmount += (Math.min(speed / 1.5, 1) - mob.walkAmount) * 0.2;
  mob.walkCycle += speed * 0.11;
  mob.lookAngle += (mob.lookTarget - mob.lookAngle) * 0.08;
}

function updateMobs() {
  spawnHerdsInNewLand();
  const nearby = mobs.filter((mob) => isActive(mob.x));
  nearby.forEach(updateMob);
  separateMobs(nearby);

  for (let i = mobs.length - 1; i >= 0; i--) {
    if (mobs[i].deadSteps < MOB_DEATH_STEPS) continue;
    spawnPuff(mobs[i]);
    mobs.splice(i, 1);
  }
  respawnMobs();
  updateMonsters();
}

//--------------------------------------------
// Getting hit
function hurtMob(mob, damage) {
  if (mob.isDead || mob.hurtTimer > 0) return false;
  mob.health -= damage;
  mob.hurtTimer = MOB_HURT_STEPS;
  if (mob.health <= 0) killMob(mob);
  return true;
}

function killMob(mob) {
  mob.isDead = true;
  mob.direction = 0;
  const { drops: list, rareDrop } = MOB_TYPES[mob.kind];
  const found = list.filter(([id]) => id !== "wool" || !mob.isSheared).map(([id, least, most]) => [id, randomCount(least, most)]);
  if (rareDrop && Math.random() < rareDrop.chance) found.push([rareDrop.id, 1]);

  for (const [id, count] of found) {
    if (count === 0) continue;
    const vx = Math.random() * 2 - 1;
    spawnDrop(createItem(id, count), mob.x + mob.width / 2, mob.y + mob.height / 2, vx, -2.5, MINED_PICKUP_DELAY);
  }
}

// Small white cloud where it disappeared
function spawnPuff(mob) {
  for (let i = 0; i < 14; i++) {
    const x = mob.x + Math.random() * mob.width;
    const y = mob.y + mob.height * (0.4 + Math.random() * 0.6);
    spawnParticle(BLOCK_TYPES.SNOW, x, y, Math.random() * 2 - 1, -1 - Math.random() * 1.5);
  }
}

//--------------------------------------------
// Attacking with the mouse
const ATTACK_REACH = BLOCK_SIZE * 3;
let stepsSinceAttack = 1000;

// Straight line from the player's eyes. Trees don't block it, you can walk through them too
function canSeePoint(x, y) {
  return isViewClear(player.x + player.width / 2, player.y + BLOCK_SIZE / 2, x, y);
}

// The animal under the mouse, if the player can reach it
function getMouseMob() {
  const { worldX: x, worldY: y } = mouse;
  const margin = 6; // heads stick out a bit
  const mob = mobs.find(
    (m) => !m.isDead && x >= m.x - margin && x <= m.x + m.width + margin && y >= m.y - margin && y <= m.y + m.height,
  );
  if (!mob) return null;

  // Closest point of the animal to the player's middle
  const playerX = player.x + player.width / 2;
  const playerY = player.y + player.height / 2;
  const dx = Math.max(mob.x, Math.min(playerX, mob.x + mob.width)) - playerX;
  const dy = Math.max(mob.y, Math.min(playerY, mob.y + mob.height)) - playerY;
  return Math.hypot(dx, dy) <= ATTACK_REACH && canSeePoint(x, y) ? mob : null;
}

// Hitting something while falling does half more damage, but not when sprinting or swimming
const CRITICAL_HIT = 1.5;

function isCriticalHit(charge) {
  const inWater = isTouchingWater(player.y, player.y + player.height);
  return charge > 0.9 && player.vy > 0 && !player.grounded && !inWater && !isSprinting();
}

// Animals run away, and monsters now know where you are
function alertMob(mob, awayFromPlayer) {
  mob.lookTarget = 0;
  if (isMonster(mob)) {
    mob.huntTimer = REMEMBER_STEPS;
    return;
  }
  mob.direction = mob.isDead ? 0 : awayFromPlayer;
  mob.fleeTimer = FLEE_STEPS;
}

// Every click counts as one hit. Clicking faster than the weapon recovers does less damage
function attackWithMouse() {
  const item = getActiveItem();
  const weapon = getWeapon(item);
  const charge = Math.min(1, stepsSinceAttack / (weapon.recovery * 60));
  stepsSinceAttack = 0;

  const mob = getMouseMob();
  const isCritical = isCriticalHit(charge);
  const damage = weapon.damage * (0.2 + 0.8 * charge * charge) * (isCritical ? CRITICAL_HIT : 1);
  if (!mob || !hurtMob(mob, damage)) return;
  if (isCritical) spawnCriticalSparks(mob);
  if (mob.isDead) noteKill(mob);

  const awayFromPlayer = mob.x + mob.width / 2 >= player.x + player.width / 2 ? 1 : -1;
  mob.push = awayFromPlayer * 5;
  if (mob.grounded) mob.vy = -4;
  alertMob(mob, awayFromPlayer);
  addExhaustion(0.1);

  if (getToolType(item)) {
    if (!wearTool(item, weapon.wear)) inventory[activeSlotIndex] = null;
    renderSlots();
  }
}
