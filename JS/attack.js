// Hitting animals and monsters with the mouse (game.html). Loaded after mobs.js and monsters.js

const ATTACK_REACH = BLOCK_SIZE * 3;
const FRONT_MARGIN = BLOCK_SIZE / 2; // how far the hit goes over your head and under your feet
let stepsSinceAttack = 1000;

// Straight line from the player's eyes. Trees don't block it, you can walk through them too
function canSeePoint(x, y) {
  return isViewClear(player.x + player.width / 2, player.y + BLOCK_SIZE / 2, x, y);
}

//--------------------------------------------
// What gets hit
// Closest point of the mob to the player's middle
function getMobDistance(mob) {
  const playerX = player.x + player.width / 2;
  const playerY = player.y + player.height / 2;
  const dx = Math.max(mob.x, Math.min(playerX, mob.x + mob.width)) - playerX;
  const dy = Math.max(mob.y, Math.min(playerY, mob.y + mob.height)) - playerY;
  return Math.hypot(dx, dy);
}

// The one under the mouse, if the player can reach it. This works in every direction
function getMouseMob() {
  const { worldX: x, worldY: y } = mouse;
  const margin = 6; // heads stick out a bit
  const mob = mobs.find(
    (m) => !m.isDead && x >= m.x - margin && x <= m.x + m.width + margin && y >= m.y - margin && y <= m.y + m.height,
  );
  return mob && getMobDistance(mob) <= ATTACK_REACH && canSeePoint(x, y) ? mob : null;
}

// Everything in the box in front of the player, closest first. It doesn't matter where the mouse is,
// only on which side
function getFrontMobs() {
  const middle = player.x + player.width / 2;
  const left = pose.facing === 1 ? middle : middle - ATTACK_REACH;
  const top = player.y - FRONT_MARGIN;
  const bottom = player.y + player.height + FRONT_MARGIN;
  const isInside = (mob) => mob.x < left + ATTACK_REACH && mob.x + mob.width > left && mob.y < bottom && mob.y + mob.height > top;
  const canSee = (mob) => [0.15, 0.5, 0.85].some((part) => canSeePoint(mob.x + mob.width / 2, mob.y + mob.height * part));
  return mobs
    .filter((mob) => !mob.isDead && isInside(mob) && canSee(mob))
    .sort((a, b) => getMobDistance(a) - getMobDistance(b));
}

// While you mine or chop something, the animals around you are safe. Monsters never are
function findAttackedMob() {
  const block = getMouseBlock();
  const isMining = Boolean(block && block.inReach && !block.type.unbreakable);
  return getMouseMob() || getFrontMobs().find((mob) => isMonster(mob) || !isMining) || null;
}

//--------------------------------------------
// How hard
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

// Returns false if it is still red from the last hit
function hitMob(mob, damage, push) {
  if (!hurtMob(mob, damage)) return false;
  spawnDamageHearts(mob, damage);
  if (mob.isDead) noteKill(mob);

  const awayFromPlayer = mob.x + mob.width / 2 >= player.x + player.width / 2 ? 1 : -1;
  mob.push = awayFromPlayer * push;
  if (mob.grounded) mob.vy = -4;
  alertMob(mob, awayFromPlayer);
  return true;
}

// A full swing with a sword also hits everyone right next to the target, for 1 damage.
// Not while falling or sprinting, same as in Minecraft
const SWEEP_DAMAGE = 1;

function sweepAround(target) {
  const isNextTo = (mob) => (
    mob.x < target.x + target.width + BLOCK_SIZE && mob.x + mob.width > target.x - BLOCK_SIZE &&
    Math.abs(mob.y + mob.height - target.y - target.height) < BLOCK_SIZE
  );
  for (const mob of getFrontMobs()) {
    if (mob !== target && isNextTo(mob)) hitMob(mob, SWEEP_DAMAGE, 4);
  }
  startSweep();
}

// Every click counts as one hit. Clicking faster than the weapon recovers does less damage
function attackWithMouse() {
  const item = getActiveItem();
  const weapon = getWeapon(item);
  const charge = Math.min(1, stepsSinceAttack / (weapon.recovery * 60));
  stepsSinceAttack = 0;

  const mob = findAttackedMob();
  const isCritical = isCriticalHit(charge);
  const damage = weapon.damage * (0.2 + 0.8 * charge * charge) * (isCritical ? CRITICAL_HIT : 1);
  if (!mob || !hitMob(mob, damage, 5)) return;

  if (isCritical) spawnCriticalSparks(mob);
  else if (getToolType(item) === "sword" && charge > 0.9 && player.grounded && !isSprinting()) sweepAround(mob);
  addExhaustion(0.1);

  if (getToolType(item)) {
    if (!wearTool(item, weapon.wear)) inventory[activeSlotIndex] = null;
    renderSlots();
  }
}

//--------------------------------------------
// The white swoosh of a sweep, in front of the player
const SWEEP_PICTURES = Array.from({ length: 8 }, (_, i) => getPicture(`effects/sweep_${i}.png`));
const SWEEP_STEPS = 12;
const SWEEP_SIZE = 96;
const SWEEP_DISTANCE = 52;
const sweepEffect = { steps: 0, facing: 1 };

function startSweep() {
  sweepEffect.steps = SWEEP_STEPS;
  sweepEffect.facing = pose.facing;
}

function updateAttack() {
  stepsSinceAttack++;
  if (sweepEffect.steps > 0) sweepEffect.steps--;
}

function drawSweep() {
  if (sweepEffect.steps === 0 || settings.lowLagMode) return;
  const picture = SWEEP_PICTURES[Math.floor((1 - sweepEffect.steps / SWEEP_STEPS) * SWEEP_PICTURES.length)];
  if (!isPictureReady(picture)) return;
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height * 0.5);
  // In the picture you see it from behind. From the side it stands upright, and goes from top to bottom
  ctx.scale(sweepEffect.facing, -1);
  ctx.translate(SWEEP_DISTANCE, 0);
  ctx.rotate(Math.PI / 2);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(picture, -SWEEP_SIZE / 2, -SWEEP_SIZE / 2, SWEEP_SIZE, SWEEP_SIZE);
  ctx.restore();
}
