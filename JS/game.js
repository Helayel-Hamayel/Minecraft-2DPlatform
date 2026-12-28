// Main loop and start of the game (game.html). Loaded last

let isPaused = false;

const WORLD_TICK = 5; // water moves and sand starts falling once every 5 steps
let worldTickCounter = 0;

// One physics step
function update() {
  if (!health.isDead) {
    updatePlayer();
    updatePose();
  }
  updateHealth();
  stepsSinceAttack++;
  updateMobs();

  worldTickCounter++;
  if (worldTickCounter >= WORLD_TICK) {
    updateWater();
    startFalling();
    updateFog();
    worldTickCounter = 0;
  }
  updateFallingBlocks();
  fadeFog();

  updateClouds();
  updateContainers();
  updateDrops();
  updateParticles();
  updateCamera();

  mouse.worldX = mouse.x + camera.x;
  mouse.worldY = mouse.y + camera.y;
  if (!health.isDead) updateMining();
}

//--------------------------------------------
// Physics always runs 60 steps per second, whatever the monitor's refresh rate is.
// Drawing runs every frame and blends between the last two steps to stay smooth.
const STEP_MS = 1000 / 60;
const MAX_FRAME_MS = 100; // avoid a huge catch-up after switching tabs
let lastFrameTime = null;
let accumulator = 0;
let previous = null;

function snapshot() {
  return { px: player.x, py: player.y, cx: camera.x, cy: camera.y };
}

function restore(s) {
  player.x = s.px;
  player.y = s.py;
  camera.x = s.cx;
  camera.y = s.cy;
}

function loop(now) {
  if (lastFrameTime !== null && !isPaused) {
    accumulator += Math.min(now - lastFrameTime, MAX_FRAME_MS);
    while (accumulator >= STEP_MS) {
      previous = snapshot();
      update();
      accumulator -= STEP_MS;
    }
  }
  lastFrameTime = now;

  if (previous) {
    const current = snapshot();
    const t = accumulator / STEP_MS;
    const blended = {};
    for (const k in current) blended[k] = previous[k] + (current[k] - previous[k]) * t;
    restore(blended);
    render(t);
    restore(current);
  } else {
    render();
  }

  requestAnimationFrame(loop);
}

//--------------------------------------------
// Pause menu buttons. playSfx, delayAndPlay and onClick are in common.js
document.querySelectorAll('.mc-button:not(.resetPage)').forEach((item) => {
  onClick(item, () => playSfx(0));
});

onClick(document.getElementById("restartButton"), (e) => {
  delayAndPlay(e, 0, "game.html" + window.location.search); // keep biome and size
});

onClick(document.getElementById("mainMenuButton"), (e) => {
  delayAndPlay(e, 0, "index.html");
});

onClick(document.getElementById("titleScreenButton"), (e) => {
  delayAndPlay(e, 0, "index.html");
});

//--------------------------------------------
// Start
window.addEventListener("resize", resize);
resize();
generateWorld();
spawnClouds();
placePlayerAtSpawn();
spawnFirstMobs();
startFog();
requestAnimationFrame(loop);
