// Explosions: breaking blocks, hurting everyone close by, and how it looks (game.html).
// Works like in Minecraft: rays go out in every direction, and get weaker with every block

const EXPLOSION_RAYS = 90;
const RAY_STEP = 0.3; // blocks
const EXPLOSION_PICTURES = Array.from({ length: 16 }, (_, i) => getPicture(`effects/explosion_${i}.png`));
const PUFF_STEPS = 30;

const puffs = []; // the white rings

// How much a block holds back. Most are like their hardness, water stops everything
function getBlastResistance(id) {
  if (id === BLOCKS.AIR) return 0;
  const type = getBlockType(id);
  if (type.liquid) return 100;
  if (type.unbreakable) return Infinity;
  return type.blastResistance ?? type.hardness;
}

function findBlownBlocks(x, y, power) {
  const blown = new Set(); // also open places with a built wall behind them
  for (let i = 0; i < EXPLOSION_RAYS; i++) {
    const angle = (i / EXPLOSION_RAYS) * Math.PI * 2;
    let strength = power * (0.7 + Math.random() * 0.6);
    for (let distance = 0; strength > 0; distance += RAY_STEP) {
      const col = Math.floor(x / BLOCK_SIZE + Math.cos(angle) * distance);
      const row = Math.floor(y / BLOCK_SIZE + Math.sin(angle) * distance);
      if (!isInsideWorld(col, row)) break;
      const id = world[col][row];
      if (id !== BLOCKS.AIR) strength -= (getBlastResistance(id) + 0.3) * RAY_STEP;
      const hasBlock = id !== BLOCKS.AIR && !getBlockType(id).unbreakable;
      const wall = showsWall(id) ? getBuiltWall(col, row) : null;
      const breaksWall = wall !== null && strength > getBlastResistance(wall) * RAY_STEP;
      if (strength > 0 && (hasBlock || breaksWall)) blown.add(`${col},${row}`);
      strength -= 0.225;
    }
  }
  return [...blown].map((key) => key.split(",").map(Number));
}

// Only some of the blocks leave an item behind. Everything inside a chest always falls out
function dropBlownBlock(id, col, row, dropChance) {
  const type = getBlockType(id);
  if (type.isBedFoot) return; // only one item for the whole bed
  if (!type.drop || Math.random() >= dropChance) return;
  const count = randomCount(...(type.dropCount || [1, 1]));
  if (count > 0) dropFromBlock(createItem(type.drop, count), col, row);
}

function blowUpBlock(col, row, dropChance) {
  const id = world[col][row];
  const wall = getBuiltWall(col, row);
  if (wall !== null && showsWall(id)) {
    dropBlownBlock(wall, col, row, dropChance);
    removeWall(col, row);
  }
  if (getBlockType(id).unbreakable) return; // air, water
  dropBlownBlock(id, col, row, dropChance);
  spillContainer(col, row);
  world[col][row] = BLOCKS.AIR;
}

// How hard someone gets hit, from 0 to 1. Hiding behind blocks helps
function getImpact(x, y, power, body) {
  const middleX = body.x + body.width / 2;
  const middleY = body.y + body.height / 2;
  const feetY = body.y + body.height;
  const distance = Math.hypot(middleX - x, feetY - y) / BLOCK_SIZE / (power * 2);
  if (distance >= 1) return 0;
  const points = [body.y + 8, middleY, body.y + body.height - 8];
  const seen = points.filter((pointY) => isViewClear(x, y, middleX, pointY)).length / points.length;
  return (1 - distance) * seen;
}

function getExplosionDamage(impact, power) {
  return impact === 0 ? 0 : Math.floor(((impact * impact + impact) / 2) * 7 * power * 2 + 1);
}

function explode(x, y, power, name) {
  // Bodies first, while the walls are still there
  const playerImpact = getImpact(x, y, power, player);
  const damage = getExplosionDamage(playerImpact, power);
  if (damage > 0 && hurtPlayer(damage, `Steve was blown up by ${name}`)) {
    player.push = Math.sign(player.x + player.width / 2 - x || 1) * playerImpact * 14;
    player.vy = -8 * playerImpact;
  }
  for (const mob of [...mobs]) {
    const impact = getImpact(x, y, power, mob);
    if (impact === 0 || mob.isDead) continue;
    hurtMob(mob, getExplosionDamage(impact, power));
    if (mob.isDead && isMonster(mob)) earnAdvancement("friendly_fire");
    mob.push = Math.sign(mob.x + mob.width / 2 - x || 1) * impact * 14;
    mob.vy = -8 * impact;
  }

  for (const [col, row] of findBlownBlocks(x, y, power)) blowUpBlock(col, row, 1 / power);
  addPuffs(x, y, power);

  // You feel it from further away than it hurts
  const distance = Math.hypot(player.x - x, player.y - y) / BLOCK_SIZE;
  shakeCamera(1.4 - distance / (power * 6));
}

//--------------------------------------------
// Looks
function addPuffs(x, y, power) {
  for (let i = 0; i < 14; i++) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * power * BLOCK_SIZE * 0.8;
    puffs.push({
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance,
      size: BLOCK_SIZE * (1.5 + Math.random() * 2),
      gray: 160 + Math.floor(Math.random() * 95),
      steps: -Math.floor(Math.random() * 12), // they don't all start at once
    });
  }
}

function updatePuffs() {
  for (let i = puffs.length - 1; i >= 0; i--) {
    puffs[i].steps++;
    if (puffs[i].steps >= PUFF_STEPS) puffs.splice(i, 1);
  }
}

function drawPuffs() {
  for (const { x, y, size, gray, steps } of puffs) {
    if (steps < 0 || isHidden(Math.floor(x / BLOCK_SIZE), Math.floor(y / BLOCK_SIZE))) continue;
    const picture = EXPLOSION_PICTURES[Math.floor((steps / PUFF_STEPS) * EXPLOSION_PICTURES.length)];
    ctx.save();
    ctx.globalAlpha = gray / 255;
    if (!settings.lowLagMode && isPictureReady(picture)) {
      ctx.drawImage(picture, x - size / 2, y - size / 2, size, size);
    } else {
      ctx.globalAlpha *= 1 - steps / PUFF_STEPS;
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - size / 4, y - size / 4, size / 2, size / 2);
    }
    ctx.restore();
  }
}
