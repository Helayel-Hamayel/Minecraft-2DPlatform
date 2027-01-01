// Main loop and start of the game (game.html). Loaded last

let isPaused = false;

const WORLD_TICK = 5; // water moves and sand starts falling once every 5 steps
let worldTickCounter = 0;

// One physics step
function update() {
  loadColumnsAround(getPlayerCol());
  updateTime();
  if (!health.isDead) {
    updatePlayer();
    updatePose();
    updateSleep();
  }
  updateHealth();
  updateAttack();
  updateMobs();
  updateArrows();
  updateCactusStings();
  updatePuffs();

  worldTickCounter++;
  if (worldTickCounter >= WORLD_TICK) {
    updateWater();
    startFalling();
    updateAttachedBlocks();
    growTallPlants();
    updateGrass();
    updateFog();
    updateLight();
    updateCompass();
    updateMap();
    worldTickCounter = 0;
  }
  updateFallingBlocks();
  fadeFog();

  updateClouds();
  updateContainers();
  updateDrops();
  updateParticles();
  updateCamera();
  updateAdvancements();
  updateAutosave();

  mouse.worldX = mouse.x + follow.x;
  mouse.worldY = mouse.y + follow.y;
  if (!health.isDead) {
    updateMapItem();
    updateBow();
    updateMining();
  }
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
  // The feet, because the head moves when crouching
  return { px: player.x, feetY: player.y + player.height, cx: camera.x, cy: camera.y };
}

// Show the player's new place right away, instead of gliding there from the old one
function jumpCamera() {
  centerCamera();
  updateCamera();
  previous = null;
}

function restore(s) {
  player.x = s.px;
  player.y = s.feetY - player.height;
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

// Leaving the page saves the world, see world_save.js
onClick(document.getElementById("mainMenuButton"), (e) => {
  delayAndPlay(e, 0, "index.html", "Saving World");
});

onClick(document.getElementById("titleScreenButton"), (e) => {
  delayAndPlay(e, 0, "index.html", "Saving World");
});

//--------------------------------------------
// Start
window.addEventListener("resize", resize);
resize();

async function startGame() {
  if (!loadGame()) {
    placePlayerAtSpawn();
    spawnFirstMobs();
    if (currentWorld.hasBonusChest) placeBonusChest();
  }
  jumpCamera();
  spawnClouds();
  startFog();

  // Nothing moves until you can see it
  await waitForWorld(() => Object.values(pictures).map(isPictureReady));
  render();
  hideLoading();
  requestAnimationFrame(loop);
}

if (currentWorld) startGame();
else showWorldList();
