// Arrows in the air, and the player's bow (game.html). Loaded after mobs.js

const ARROW_GRAVITY = 0.18;
const ARROW_DRAG = 0.997;
const ARROW_LIFE = 60 * 60; // stuck in a block, it's gone after a minute
const ARROW_PICTURE = getPicture("effects/arrow.png");
const ARROW_SIZE = [16, 5]; // in the picture
const ARROW_SCALE = 2;

const arrows = [];

// shooter is a mob, or null for the player
function shootArrow(x, y, vx, vy, damage, shooter) {
  arrows.push({ x, y, startX: x, previousX: x, previousY: y, vx, vy, damage, shooter, isStuck: false, life: ARROW_LIFE });
}

//--------------------------------------------
// Flying
function isInsideBody(x, y, body) {
  return x >= body.x && x <= body.x + body.width && y >= body.y && y <= body.y + body.height;
}

// Returns true if it hit someone
function hitWithArrow(arrow, x, y) {
  const pushTo = Math.sign(arrow.vx);
  if (arrow.shooter && !health.isDead && isInsideBody(x, y, player)) {
    const { name } = MOB_TYPES[arrow.shooter.kind];
    if (hurtPlayer(arrow.damage, `Steve was shot by ${name}`)) player.push = pushTo * 3;
    return true;
  }

  const mob = mobs.find((other) => other !== arrow.shooter && !other.isDead && isInsideBody(x, y, other));
  if (!mob) return false;
  if (hurtMob(mob, arrow.damage)) {
    mob.push = pushTo * 3;
    if (!arrow.shooter) alertMob(mob, pushTo);
    if (!arrow.shooter) spawnDamageHearts(mob, arrow.damage);
    if (!arrow.shooter && mob.isDead) noteKill(mob, arrow);
  }
  return true;
}

// In small steps, so a fast arrow can't skip over anything
function moveArrow(arrow) {
  const steps = Math.ceil(Math.hypot(arrow.vx, arrow.vy) / 6);
  for (let i = 0; i < steps; i++) {
    const x = arrow.x + arrow.vx / steps;
    const y = arrow.y + arrow.vy / steps;
    if (hitWithArrow(arrow, x, y)) return false;
    arrow.x = x;
    arrow.y = y;
    if (isSolidForDrops(Math.floor(x / BLOCK_SIZE), Math.floor(y / BLOCK_SIZE))) {
      arrow.isStuck = true;
      return true;
    }
  }
  arrow.vx *= ARROW_DRAG;
  arrow.vy = arrow.vy * ARROW_DRAG + ARROW_GRAVITY;
  return true;
}

// Your own arrows can be picked up again
function pickUpArrow(arrow) {
  const reach = 12;
  const area = { x: player.x - reach, y: player.y - reach, width: player.width + reach * 2, height: player.height + reach * 2 };
  if (arrow.shooter || health.isDead || !isInsideBody(arrow.x, arrow.y, area)) return false;
  const leftover = addItem(createItem("arrow"));
  renderSlots();
  return !leftover;
}

// Returns false when it's gone
function updateArrow(arrow) {
  arrow.previousX = arrow.x;
  arrow.previousY = arrow.y;
  if (!isActive(arrow.x)) return false;
  if (!arrow.isStuck) return moveArrow(arrow);

  // Falls on if the block is gone
  if (!isSolidForDrops(Math.floor(arrow.x / BLOCK_SIZE), Math.floor(arrow.y / BLOCK_SIZE))) {
    arrow.isStuck = false;
    arrow.vx *= 0.1;
    arrow.vy = 0;
  }
  arrow.life--;
  return arrow.life > 0 && !pickUpArrow(arrow);
}

function updateArrows() {
  for (let i = arrows.length - 1; i >= 0; i--) {
    if (!updateArrow(arrows[i])) arrows.splice(i, 1);
  }
}

function drawArrows(blend) {
  const [width, height] = ARROW_SIZE;
  for (const arrow of arrows) {
    ctx.save();
    ctx.translate(arrow.previousX + (arrow.x - arrow.previousX) * blend, arrow.previousY + (arrow.y - arrow.previousY) * blend);
    ctx.rotate(Math.atan2(arrow.vy, arrow.vx));
    ctx.scale(ARROW_SCALE, ARROW_SCALE);
    // The tip is where the arrow is
    if (!settings.lowLagMode && isPictureReady(ARROW_PICTURE)) {
      ctx.drawImage(ARROW_PICTURE, 0, 0, width, height, -width + 2, -height / 2, width, height);
    } else {
      ctx.fillStyle = "#7a5a34";
      ctx.fillRect(-width + 2, -0.5, width, 1);
    }
    ctx.restore();
  }
}

//--------------------------------------------
// The player's bow: hold right click to pull it, let go to shoot
const BOW_FULL_STEPS = 60;
const BOW_SPEED = 32; // pixels per step when fully pulled
const BOW_DAMAGE = 6;
[0, 1, 2].forEach((i) => getPicture(`items/bow_pulling_${i}.png`)); // load them before the first shot

const bow = { pullSteps: 0, item: null };

function isPullingBow() {
  return bow.pullSteps > 0;
}

function findArrows() {
  return inventory.findIndex((item) => item && item.id === "arrow");
}

function stopPulling() {
  bow.pullSteps = 0;
  bow.item = null;
}

function updateBow() {
  const item = getActiveItem();
  const isReady = item && item.id === "bow" && findArrows() !== -1;
  if (!isReady || (isPullingBow() && bow.item !== item)) {
    stopPulling();
    return;
  }

  if (mouse.isRightClicked && (isPullingBow() || !isUsingBlock())) {
    bow.item = item;
    bow.pullSteps++;
  } else if (isPullingBow()) {
    shootBow(item);
    stopPulling();
  }
}

// Same numbers as in Minecraft: the longer you pull, the faster it goes and the more it hurts
function shootBow(item) {
  const seconds = Math.min(1, bow.pullSteps / BOW_FULL_STEPS);
  const power = Math.min(1, (seconds * seconds + seconds * 2) / 3);
  if (power < 0.1) return;

  const startX = player.x + player.width / 2;
  const startY = player.y + BLOCK_SIZE * 0.8;
  const angle = Math.atan2(mouse.worldY - startY, mouse.worldX - startX);
  const speed = BOW_SPEED * power;
  const bonus = power === 1 ? randomCount(0, 4) : 0; // a full pull is a critical hit
  shootArrow(startX, startY, Math.cos(angle) * speed, Math.sin(angle) * speed, Math.ceil(BOW_DAMAGE * power) + bonus, null);

  const index = findArrows();
  inventory[index].count--;
  if (inventory[index].count === 0) inventory[index] = null;
  if (!wearTool(item, 1)) inventory[activeSlotIndex] = null;
  renderSlots();
}

// The string moves back while pulling
function getBowIcon(pullSteps) {
  if (pullSteps === 0) return "items/bow.png";
  const part = pullSteps / BOW_FULL_STEPS;
  return `items/bow_pulling_${part >= 0.9 ? 2 : part >= 0.65 ? 1 : 0}.png`;
}

// Draws a bow with its middle in the hand, pointing to the right
function drawBow(target, pullSteps, size) {
  const icon = getPicture(getBowIcon(pullSteps));
  if (!isPictureReady(icon)) return;
  target.save();
  target.rotate(Math.PI * 0.75); // in the picture it points to the top left
  target.drawImage(icon, -size * 0.3, -size * 0.3, size, size);
  target.restore();
}
