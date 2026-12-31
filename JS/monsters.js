// Monsters: where they come from, how they hunt and how they burn (game.html).
// Loaded after mobs.js, which moves everything that walks around

//--------------------------------------------
// Hunting
const SEE_RANGE = 20 * BLOCK_SIZE;
const GIVE_UP_RANGE = 35 * BLOCK_SIZE;
const REMEMBER_STEPS = 5 * 60; // keeps coming for this long after losing sight of you
const ATTACK_STEPS = 60; // one hit per second
const ATTACK_DISTANCE = 6; // pixels between the two bodies
const PLAYER_PUSH = 5; // knockback

// Straight line without solid blocks in between, from pixels to pixels
function isViewClear(startX, startY, endX, endY) {
  const checks = Math.ceil(Math.hypot(endX - startX, endY - startY) / 6);
  for (let i = 1; i <= checks; i++) {
    const col = Math.floor((startX + ((endX - startX) * i) / checks) / BLOCK_SIZE);
    const row = Math.floor((startY + ((endY - startY) * i) / checks) / BLOCK_SIZE);
    if (isSolidForDrops(col, row)) return false;
  }
  return true;
}

function getPlayerOffset(mob) {
  return {
    dx: player.x + player.width / 2 - (mob.x + mob.width / 2),
    dy: player.y - mob.y, // both are 3 blocks tall
  };
}

function canSeePlayer(mob) {
  const { dx, dy } = getPlayerOffset(mob);
  if (Math.hypot(dx, dy) > SEE_RANGE) return false;
  const eyeX = mob.x + mob.width / 2;
  const eyeY = mob.y + BLOCK_SIZE / 2;
  return isViewClear(eyeX, eyeY, eyeX + dx, eyeY + dy);
}

// Returns true while it is after the player. Otherwise it wanders around like the animals
function hunt(mob) {
  const { dx, dy } = getPlayerOffset(mob);
  const seesPlayer = !health.isDead && canSeePlayer(mob);
  if (health.isDead || Math.hypot(dx, dy) > GIVE_UP_RANGE) mob.huntTimer = 0;
  else if (seesPlayer) mob.huntTimer = REMEMBER_STEPS;
  if (mob.huntTimer === 0) return false;

  mob.huntTimer--;
  mob.direction = Math.abs(dx) < 8 ? 0 : Math.sign(dx);
  mob.lookTarget = Math.max(-0.7, Math.min(0.7, Math.atan2(dy, Math.abs(dx) + 20)));
  if (mob.direction !== 0) mob.facing = mob.direction;
  ATTACKS[MOB_TYPES[mob.kind].attack](mob, seesPlayer);
  return true;
}

const ATTACKS = { hit: hitPlayer, shoot: shootAtPlayer, explode: lightFuse };

//--------------------------------------------
// Zombies
function isTouchingPlayer(mob) {
  return (
    mob.x - ATTACK_DISTANCE < player.x + player.width &&
    mob.x + mob.width + ATTACK_DISTANCE > player.x &&
    mob.y < player.y + player.height &&
    mob.y + mob.height > player.y
  );
}

function hitPlayer(mob) {
  if (mob.attackTimer > 0 || !isTouchingPlayer(mob)) return;
  const { damage, name } = MOB_TYPES[mob.kind];
  mob.attackTimer = ATTACK_STEPS;
  mob.swing = SWING_STEPS;
  if (!hurtPlayer(damage, `Steve was slain by ${name}`)) return;

  const { dx } = getPlayerOffset(mob);
  player.push = (dx >= 0 ? 1 : -1) * PLAYER_PUSH;
  if (player.grounded) player.vy = -5;
}

//--------------------------------------------
// Skeletons: stop when you are in range, pull the bow for a second and shoot
const SHOOT_RANGE = 15 * BLOCK_SIZE;
const KEEP_AWAY_RANGE = 4 * BLOCK_SIZE; // steps back when you come closer
const PULL_STEPS = 60;
const RELOAD_STEPS = 60;
const SKELETON_ARROW_SPEED = 14;
const AIM_ERROR = 0.05; // in radians, nobody is perfect

function shootAtPlayer(mob, seesPlayer) {
  const { dx, dy } = getPlayerOffset(mob);
  const distance = Math.hypot(dx, dy);
  if (!seesPlayer || distance > SHOOT_RANGE) {
    mob.pullSteps = 0; // walk closer
    return;
  }

  mob.direction = distance < KEEP_AWAY_RANGE ? -Math.sign(dx) : 0;
  mob.facing = dx >= 0 ? 1 : -1;
  if (mob.attackTimer > 0) return;
  mob.pullSteps++;
  if (mob.pullSteps < PULL_STEPS) return;

  // Aim a bit higher the further it is, because arrows drop on the way
  const startX = mob.x + mob.width / 2;
  const startY = mob.y + BLOCK_SIZE * 0.8;
  const targetY = player.y + player.height * 0.4;
  const steps = distance / SKELETON_ARROW_SPEED;
  const drop = (ARROW_GRAVITY * steps * steps) / 2;
  const angle = Math.atan2(targetY - drop - startY, dx) + randomBetween(-AIM_ERROR, AIM_ERROR);
  shootArrow(startX, startY, Math.cos(angle) * SKELETON_ARROW_SPEED, Math.sin(angle) * SKELETON_ARROW_SPEED, randomCount(2, 4), mob);
  mob.pullSteps = 0;
  mob.attackTimer = RELOAD_STEPS;
}

//--------------------------------------------
// Creepers: light up when they are close, and calm down again if you get away
const FUSE_STEPS = 90;
const FUSE_RANGE = 3 * BLOCK_SIZE;
const CALM_DOWN_RANGE = 7 * BLOCK_SIZE;
const CREEPER_POWER = 3;

function lightFuse(mob, seesPlayer) {
  const { dx, dy } = getPlayerOffset(mob);
  const distance = Math.hypot(dx, dy);
  const range = mob.fuse > 0 ? CALM_DOWN_RANGE : FUSE_RANGE;
  if (!seesPlayer || distance > range) return;

  mob.isFuseLit = true;
  mob.direction = 0;
  mob.fuse++;
  if (mob.fuse < FUSE_STEPS) return;

  // Gone without a trace, and without dropping anything
  mob.isDead = true;
  mob.deadSteps = MOB_DEATH_STEPS;
  explode(mob.x + mob.width / 2, mob.y + mob.height - 1, CREEPER_POWER, MOB_TYPES[mob.kind].name);
}

//--------------------------------------------
// Burning in the sun
const BURN_STEPS = 60; // half a heart per second

// Any roof helps, also the leaves of a tree. Glass doesn't
function isInSunlight(mob) {
  if (!isDaytime()) return false;
  const col = Math.floor((mob.x + mob.width / 2) / BLOCK_SIZE);
  for (let row = Math.floor(mob.y / BLOCK_SIZE); row >= 0; row--) {
    const id = world[col][row];
    const type = getBlockType(id);
    if (id !== BLOCKS.AIR && !type.passable && !type.seeThrough) return false;
  }
  return true;
}

function updateBurning(mob) {
  mob.isBurning = MOB_TYPES[mob.kind].burnsInSun && isInSunlight(mob) && !isMobInWater(mob);
  if (!mob.isBurning) return;

  mob.burnTimer++;
  if (mob.burnTimer % 3 === 0) {
    const x = mob.x + Math.random() * mob.width;
    const y = mob.y + Math.random() * mob.height;
    spawnFlame(x, y);
  }
  if (mob.burnTimer >= BURN_STEPS) {
    mob.burnTimer = 0;
    hurtMob(mob, 1);
  }
}

function updateMonster(mob) {
  if (mob.attackTimer > 0) mob.attackTimer--;
  if (mob.swing > 0) mob.swing--;
  if (mob.fuse > 0 && !mob.isFuseLit) mob.fuse--;
  mob.isFuseLit = false;
  if (mob.huntTimer === 0) mob.pullSteps = 0;
  updateBurning(mob);
}

//--------------------------------------------
// Spawning in the dark: in caves all day, and at night also outside.
// Only out of sight, and not too far away
const MONSTER_SPAWN_STEPS = 3 * 60;
const MONSTER_SPAWN_TRIES = 40;
const MAX_MONSTERS = 5; // in caves, and as many again outside at night
const DARK_MONSTERS = ["zombie", "skeleton", "creeper"]; // all of them are just as common
const MONSTER_COLS = 48; // how far from the player they show up
const MONSTER_ROWS = 34;
const MONSTER_REMOVE_COLS = 62; // and from where on they are taken away again
const MONSTER_REMOVE_ROWS = 50;
let monsterTimer = 0;

function getPlayerRow() {
  return Math.floor((player.y + player.height - 1) / BLOCK_SIZE);
}

function isMonster(mob) {
  return Boolean(MOB_TYPES[mob.kind].isMonster);
}

// Same rules as in Minecraft. Any lamp keeps them away, and the brighter the sky, the fewer show up
function isDarkEnough(col, row) {
  if (!hasLight(col, row)) return false;
  const i = getLightIndex(col, row);
  if (light.block[i] > 0 || light.sky[i] > Math.random() * 32) return false;
  return getSkyLevel(i) <= Math.floor(Math.random() * 8);
}

// row is where the feet go
function canSpawnMonster(kind, col, row) {
  if (!isInsideWorld(col, row + 1) || !isSolidBlock(world[col][row + 1]) || world[col][row + 1] === BLOCKS.CACTUS) return false;
  const mob = createMob(kind, (col + 0.5) * BLOCK_SIZE, (row + 1) * BLOCK_SIZE);
  return isDarkEnough(col, row) && !isMobInWater(mob) && !isMobInWall(mob.x, mob.y, mob);
}

function isOnScreen(col, row) {
  const cols = Math.abs(col - getPlayerCol());
  const rows = Math.abs(row - getPlayerRow());
  return cols <= MAX_VIEW_COLS / 2 + 1 && rows <= MAX_VIEW_ROWS / 2 + 2;
}

function spawnMonster(kind, col, row) {
  const mob = createMob(kind, (col + 0.5) * BLOCK_SIZE, (row + 1) * BLOCK_SIZE);
  mobs.push(mob);
  return mob;
}

function isOutside(mob) {
  const col = Math.floor((mob.x + mob.width / 2) / BLOCK_SIZE);
  const row = Math.floor(mob.y / BLOCK_SIZE);
  return hasLight(col, row) && light.sky[getLightIndex(col, row)] === MAX_LIGHT;
}

// Down to the first solid ground, through leaves and trunks
function getOutsideRow(col) {
  let row = 0;
  while (row < GRID_HEIGHT - 1 && !isSolidBlock(world[col][row + 1])) row++;
  return row;
}

function spawnOutside() {
  if (mobs.filter((mob) => isMonster(mob) && isOutside(mob)).length >= MAX_MONSTERS) return;
  const kind = DARK_MONSTERS[Math.floor(Math.random() * DARK_MONSTERS.length)];
  for (let i = 0; i < MONSTER_SPAWN_TRIES; i++) {
    const col = getPlayerCol() + Math.round(randomBetween(-MONSTER_COLS, MONSTER_COLS));
    const row = getOutsideRow(col);
    if (isOnScreen(col, row) || !canSpawnMonster(kind, col, row)) continue;
    spawnMonster(kind, col, row);
    return;
  }
}

function spawnInTheDark() {
  if (mobs.filter((mob) => isMonster(mob) && !isOutside(mob)).length >= MAX_MONSTERS) return;
  const kind = DARK_MONSTERS[Math.floor(Math.random() * DARK_MONSTERS.length)];
  for (let i = 0; i < MONSTER_SPAWN_TRIES; i++) {
    const col = getPlayerCol() + Math.round(randomBetween(-MONSTER_COLS, MONSTER_COLS));
    let row = getPlayerRow() + Math.round(randomBetween(-MONSTER_ROWS, MONSTER_ROWS));
    // Down to the floor of the cave
    while (isInsideWorld(col, row + 1) && isReplaceable(world[col][row]) && isReplaceable(world[col][row + 1])) row++;
    if (isOnScreen(col, row) || !canSpawnMonster(kind, col, row)) continue;
    spawnMonster(kind, col, row);
    return;
  }
}

function removeFarMonsters() {
  for (let i = mobs.length - 1; i >= 0; i--) {
    if (!isMonster(mobs[i])) continue;
    const cols = Math.abs(mobs[i].x - player.x) / BLOCK_SIZE;
    const rows = Math.abs(mobs[i].y - player.y) / BLOCK_SIZE;
    if (cols > MONSTER_REMOVE_COLS || rows > MONSTER_REMOVE_ROWS) mobs.splice(i, 1);
  }
}

function updateMonsterSpawning() {
  monsterTimer++;
  if (monsterTimer < MONSTER_SPAWN_STEPS) return;
  monsterTimer = 0;
  removeFarMonsters();
  if (health.isDead) return;
  spawnInTheDark();
  if (!isDaytime()) spawnOutside();
}

//--------------------------------------------
// Spawners in dungeons. They only work with the player close by, and light stops them
const SPAWNER_RANGE = 16 * BLOCK_SIZE;
const SPAWNER_LIMIT = 6; // no more than this many around one spawner
const SKELETON_SPAWNERS = 0.35; // the rest makes zombies
const spawners = new Map(); // "col,row" to what it makes and when

function addSpawner(col, row) {
  const kind = seededRandom(col, row, 75) < SKELETON_SPAWNERS ? "skeleton" : "zombie";
  spawners.set(`${col},${row}`, { col, row, kind, timer: 60 });
}

function isSpawnerActive({ col, row }) {
  const x = (col + 0.5) * BLOCK_SIZE - (player.x + player.width / 2);
  const y = (row + 0.5) * BLOCK_SIZE - (player.y + player.height / 2);
  return !health.isDead && Math.hypot(x, y) < SPAWNER_RANGE;
}

function useSpawner({ col, row, kind }) {
  const isClose = (mob) => Math.abs(mob.x / BLOCK_SIZE - col) < 9 && Math.abs(mob.y / BLOCK_SIZE - row) < 9;
  for (let i = 0; i < 4; i++) {
    if (mobs.filter((mob) => isMonster(mob) && isClose(mob)).length >= SPAWNER_LIMIT) return;
    const spawnCol = col + Math.round(randomBetween(-4, 4));
    const spawnRow = row + Math.round(randomBetween(-1, 1));
    if (canSpawnMonster(kind, spawnCol, spawnRow)) spawnPuff(spawnMonster(kind, spawnCol, spawnRow));
  }
}

function updateSpawners() {
  for (const [key, spawner] of spawners) {
    if (world[spawner.col][spawner.row] !== BLOCKS.SPAWNER) {
      spawners.delete(key);
      continue;
    }
    if (!isSpawnerActive(spawner)) continue;

    if (Math.random() < 0.15) {
      spawnFlame((spawner.col + Math.random()) * BLOCK_SIZE, (spawner.row + Math.random()) * BLOCK_SIZE);
    }
    spawner.timer--;
    if (spawner.timer > 0) continue;
    spawner.timer = randomBetween(10, 40) * 60;
    useSpawner(spawner);
  }
}

function updateMonsters() {
  updateMonsterSpawning();
  updateSpawners();
}
