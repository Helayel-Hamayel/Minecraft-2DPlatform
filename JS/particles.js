// Small bits that fly off blocks while you break them (game.html).
// Not used in flat color mode, to keep it fast.

const MAX_PARTICLES = 300;
const PARTICLE_GRAVITY = 0.25;
const particles = [];

function spawnParticle(type, x, y, vx, vy) {
  if (settings.lowLagMode || particles.length >= MAX_PARTICLES) return;

  particles.push({
    image: BLOCK_TYPES[type.particlesFrom] ? BLOCK_TYPES[type.particlesFrom].image : type.image,
    // Each one is a random 4x4 piece of the texture
    textureX: Math.floor(Math.random() * 13),
    textureY: Math.floor(Math.random() * 13),
    x,
    y,
    previousX: x,
    previousY: y,
    vx,
    vy,
    size: 4 + Math.random() * 4,
    life: 20 + Math.random() * 30,
  });
}

// Small glowing squares in one color, also bright in the dark
function spawnSpark(color, x, y, vx, vy, gravity) {
  if (settings.lowLagMode || particles.length >= MAX_PARTICLES) return;
  const life = 15 + Math.random() * 20;
  particles.push({ color, gravity, x, y, previousX: x, previousY: y, vx, vy, size: 3 + Math.random() * 3, life });
}

const FLAME_COLORS = ["#ffd84a", "#ff9a2e", "#f2561d"];

// Rises instead of falling
function spawnFlame(x, y) {
  const color = FLAME_COLORS[Math.floor(Math.random() * FLAME_COLORS.length)];
  spawnSpark(color, x, y, Math.random() * 0.6 - 0.3, -0.5 - Math.random() * 0.6, -0.01);
}

function spawnCriticalSparks(mob) {
  for (let i = 0; i < 12; i++) {
    const x = mob.x + Math.random() * mob.width;
    const y = mob.y + mob.height * Math.random() * 0.6;
    spawnSpark("#f5e6b8", x, y, Math.random() * 4 - 2, -Math.random() * 3, PARTICLE_GRAVITY);
  }
}

// Dark hearts that jump out of whoever you hit: one for every heart of damage, and at least one
const HEART_PICTURE = getPicture("effects/damage.png");
const MOST_HEARTS = 10;

function spawnDamageHearts(mob, damage) {
  if (settings.lowLagMode) return;
  const count = Math.max(1, Math.min(MOST_HEARTS, Math.floor(damage / 2)));
  for (let i = 0; i < count && particles.length < MAX_PARTICLES; i++) {
    const x = mob.x + mob.width / 2 + (Math.random() - 0.5) * mob.width;
    const y = mob.y + mob.height * (0.15 + Math.random() * 0.35);
    particles.push({
      image: HEART_PICTURE, isWhole: true, gravity: 0.12, x, y, previousX: x, previousY: y,
      vx: Math.random() * 3 - 1.5, vy: -2 - Math.random() * 1.2, size: 14, life: 32 + Math.random() * 14,
    });
  }
}

// While mining: single bits from a side of the block that is open
function spawnMiningParticle({ col, row, type }) {
  const openSides = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([sideCol, sideRow]) => {
    const neighbor = world[col + sideCol] && world[col + sideCol][row + sideRow];
    return isReplaceable(neighbor);
  });
  if (openSides.length === 0) return;

  const [sideCol, sideRow] = openSides[Math.floor(Math.random() * openSides.length)];
  const along = Math.random() - 0.5; // random spot along that side
  const x = (col + 0.5 + sideCol * 0.55 + (sideCol ? 0 : along)) * BLOCK_SIZE;
  const y = (row + 0.5 + sideRow * 0.55 + (sideRow ? 0 : along)) * BLOCK_SIZE;
  spawnParticle(type, x, y, sideCol * 0.8 + (Math.random() - 0.5), sideRow * 0.8 - Math.random());
}

// When it breaks: a burst from the whole block
function spawnBreakParticles({ col, row, type }) {
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const x = (col + (i + 0.5) / 5) * BLOCK_SIZE;
      const y = (row + (j + 0.5) / 5) * BLOCK_SIZE;
      spawnParticle(type, x, y, (i - 2) * 0.5 + Math.random() - 0.5, (j - 2) * 0.5 - Math.random() * 1.5);
    }
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.previousX = particle.x;
    particle.previousY = particle.y;
    particle.life--;
    if (particle.life <= 0) {
      particles.splice(i, 1);
      continue;
    }

    particle.vy += particle.gravity ?? PARTICLE_GRAVITY;
    const nextX = particle.x + particle.vx;
    const nextY = particle.y + particle.vy;
    const isBlocked = (x, y) => isSolidForDrops(Math.floor(x / BLOCK_SIZE), Math.floor(y / BLOCK_SIZE));

    if (isBlocked(nextX, particle.y)) particle.vx = 0;
    else particle.x = nextX;

    if (isBlocked(particle.x, nextY)) {
      particle.vy = 0;
      particle.vx *= 0.6;
    } else {
      particle.y = nextY;
    }
  }
}

// The glowing ones are drawn on their own, after the darkness
function drawParticles(blend, isGlowing = false) {
  for (const particle of particles) {
    const { image, isWhole, color, textureX, textureY, size } = particle;
    // The hearts go with the glowing ones, or you would miss them in a cave
    if (Boolean(color || isWhole) !== isGlowing || (image && !isPictureReady(image))) continue;
    const x = particle.previousX + (particle.x - particle.previousX) * blend - size / 2;
    const y = particle.previousY + (particle.y - particle.previousY) * blend - size;
    if (isWhole) {
      ctx.drawImage(image, x, y, size, size);
    } else if (image) {
      ctx.drawImage(image, textureX, textureY, 4, 4, x, y, size, size);
    } else if (!isHidden(Math.floor(particle.x / BLOCK_SIZE), Math.floor(particle.y / BLOCK_SIZE))) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, size, size);
    }
  }
}
