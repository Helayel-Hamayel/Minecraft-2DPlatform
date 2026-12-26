//--------------------------------------------
// Global values
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
let isPaused = false;
let waterTickCounter = 0;

ctx.imageSmoothingEnabled = false;
ctx.webkitImageSmoothingEnabled = false;
ctx.mozImageSmoothingEnabled = false;

// Game configuration
//Extract/recieve the values, fallback to defaults if they are missing or corrupt
const urlParams = new URLSearchParams(window.location.search);

const BLOCK_SIZE = 32; 
const GRID_HEIGHT = parseInt(urlParams.get('height')) || 32;
const WORLD_WIDTH = parseInt(urlParams.get('width')) || 86;
const SELECTED_BIOME = urlParams.get('biome') || 'Meadow';
console.log(`Loading ${SELECTED_BIOME} with size: ${WORLD_WIDTH}x${GRID_HEIGHT}`);

// to randomize tile/chunk generation, to avoid same thing but different texture when you refresh or restart the game
const TERRAIN_OFFSET = Math.random() * 10000;

// Engine settings
const settings = {
    lowLagMode: false 
};

// Block Types Mapping
const BLOCKS = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  COAL: 4,
  IRON: 5,
  WOOD: 6,
  LEAVES: 7,
  BEDROCK: 8,
  WORLDEDGE: 9, // never placed in the world, only drawn over the border
  DIAMOND: 10,
  WATER: 11,
  SAND: 12, // New block
  SNOW: 13, // New block
  ICE: 14, // New block
  PLANKS: 15,
  CRAFTING_TABLE: 16,
};

const COLORS = {
  [BLOCKS.AIR]: "transparent",
  [BLOCKS.GRASS]: "#5cc447",
  [BLOCKS.DIRT]: "#85542a",
  [BLOCKS.STONE]: "#737373",
  [BLOCKS.COAL]: "#2b2b2b",
  [BLOCKS.IRON]: "#d49b6a",
  [BLOCKS.WOOD]: "#a66a38",
  [BLOCKS.LEAVES]: "#318521",
  [BLOCKS.BEDROCK]: "#404040",
  [BLOCKS.WORLDEDGE]: "#00bcff",
  [BLOCKS.DIAMOND]: "#33e3c2",
  [BLOCKS.WATER]: "rgb(40, 100, 230)",
  [BLOCKS.SAND]: "#e2c690",
  [BLOCKS.SNOW]: "#f0f8ff",
  [BLOCKS.ICE]: "#a5f2f3",
  [BLOCKS.PLANKS]: "#b8945f",
  [BLOCKS.CRAFTING_TABLE]: "#8a5a33",
};

const IMAGES = {
  [BLOCKS.GRASS]: new Image(),
  [BLOCKS.DIRT]: new Image(),
  [BLOCKS.STONE]: new Image(),
  [BLOCKS.COAL]: new Image(),
  [BLOCKS.IRON]: new Image(),
  [BLOCKS.WOOD]: new Image(),
  [BLOCKS.LEAVES]: new Image(),
  [BLOCKS.BEDROCK]: new Image(),
  [BLOCKS.WORLDEDGE]: new Image(),
  [BLOCKS.DIAMOND]: new Image(),
  [BLOCKS.WATER]: new Image(),
  [BLOCKS.SAND]: new Image(),
  [BLOCKS.SNOW]: new Image(),
  [BLOCKS.ICE]: new Image(),
  [BLOCKS.PLANKS]: new Image(),
  [BLOCKS.CRAFTING_TABLE]: new Image(),
};

// Set paths for every single block type
IMAGES[BLOCKS.GRASS].src = "assets/images/blocks/grass_block_side.png";
IMAGES[BLOCKS.DIRT].src = "assets/images/blocks/dirt.png";
IMAGES[BLOCKS.STONE].src = "assets/images/blocks/stone.png";
IMAGES[BLOCKS.COAL].src = "assets/images/blocks/coal_ore.png";
IMAGES[BLOCKS.IRON].src = "assets/images/blocks/iron_ore.png";
IMAGES[BLOCKS.WOOD].src = "assets/images/blocks/oak_log.png";
IMAGES[BLOCKS.LEAVES].src = "assets/images/blocks/oak_leaves.png";
IMAGES[BLOCKS.BEDROCK].src = "assets/images/blocks/bedrock.png";
IMAGES[BLOCKS.WORLDEDGE].src = "assets/images/blocks/force_field.png";
IMAGES[BLOCKS.DIAMOND].src = "assets/images/blocks/diamond_ore.png";
IMAGES[BLOCKS.WATER].src = "assets/images/blocks/water.png";
IMAGES[BLOCKS.SAND].src = "assets/images/blocks/sand.png";
IMAGES[BLOCKS.SNOW].src = "assets/images/blocks/snow.png";
IMAGES[BLOCKS.ICE].src = "assets/images/blocks/ice.png";
IMAGES[BLOCKS.PLANKS].src = "assets/images/blocks/oak_planks.png";
IMAGES[BLOCKS.CRAFTING_TABLE].src = "assets/images/blocks/crafting_table_front.png";

const LOADED_IMAGES = {};
Object.keys(IMAGES).forEach((key) => {
  LOADED_IMAGES[key] = false;
  IMAGES[key].onload = () => {
    LOADED_IMAGES[key] = true;
  };
});

// --- PLAYER SETUP ---
const player = {
  x: 100,
  y: 100,
  width: 32,
  height: 96, // 3 blocks tall
  vx: 0,
  vy: 0,
  speed: 3,
  sprintSpeed: 5.5, // while holding Shift
  gravity: 0.6, // while going up
  fallGravity: 0.85, // while coming down, stronger so it doesn't feel floaty
  maxFallSpeed: 16, // stays at half a block per step so you can't fall through the floor
  jumpForce: -11.5,

  // In water
  waterSpeedFactor: 0.5, // walking and sprinting are half as fast
  sinkSpeed: 1.5,
  diveSpeed: 4, // holding the crouch key
  swimSpeed: -3.5, // holding the jump key
  waterDrag: 0.15, // how quickly you reach those speeds, lower feels thicker
  floatDepth: 20, // how deep your feet stay when swimming at the surface
  climbOutForce: -9, // hop onto the bank when swimming against it
  grounded: false,
  lastJumpTime: 0,
};

const PLAYER_PIXELS = ["#eeb692", "#00afac", "#463ba4"];

// --- CAMERA SETUP ---
const camera = { x: 0, y: 0, width: canvas.width, height: canvas.height };

// --- CLOUD SYSTEM ---
const clouds = [];

// --- MOUSE TRACKING ---
const mouse = {
  x: 0,
  y: 0,
  worldX: 0,
  worldY: 0,
  isLeftClicked: false,
  isRightClicked: false,
  targetCol: -1,
  targetRow: -1,
  breakProgress: 0,
};

//--------------------------------------------

// this disables menu poping up when you Right click
window.addEventListener("contextmenu", (e) => e.preventDefault());

// detect which mouse button is pressed
// 0 is for Left Mouse Button.
// 2 is for Right Mouse Button.
window.addEventListener("mousedown", (e) => {
  if (isInventoryOpen) return;
  if (e.button === 0) mouse.isLeftClicked = true;
  if (e.button === 2) mouse.isRightClicked = true;
});

// detect which mouse button is released
window.addEventListener("mouseup", (e) => {
  if (e.button === 0) {
    //if you stop clicking a block halfway through breaking it,
    //the cracks vanish and you have to start over.
    mouse.isLeftClicked = false;
    mouse.breakProgress = 0;
  }
  if (e.button === 2) mouse.isRightClicked = false;
});

// Tracks the mouse position inside the game box to enforce the player's build and mine reach limits.
window.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});

//--------------------------------------------
// Clouds, spawn them and move them across the screen
function spawnClouds() {
  for (let i = 0; i < 30; i++) {
    clouds.push({
      x: Math.random() * (WORLD_WIDTH * BLOCK_SIZE),
      y: Math.random() * 120 + 20,
      width: Math.random() * 80 + 60,
      height: Math.random() * 20 + 15,
      speed: Math.random() * 0.2 + 0.1,
    });
  }
}

function updateClouds() {
  clouds.forEach((cloud) => {
    cloud.x += cloud.speed;
    if (cloud.x > WORLD_WIDTH * BLOCK_SIZE) {
      cloud.x = -cloud.width;
    }
  });
}

//--------------------------------------------
// Procedural generated world (Randomized & Biome-Aware)
const world = Array.from({ length: WORLD_WIDTH }, () => new Array(GRID_HEIGHT).fill(BLOCKS.AIR));

// The first and last columns are the world border. They have normal terrain,
// but nothing can pass through, be mined or be placed there.
function isWorldEdge(col) {
    return col <= 0 || col >= WORLD_WIDTH - 1;
}

// Surface height of a column. TERRAIN_OFFSET makes the hills change every time you load
function getFloorRow(col) {
    return Math.floor(12 + Math.sin((col + TERRAIN_OFFSET) * 0.1) * 3);
}

// The pool sits level with the lowest ground around it, so the water can't run off downhill
function getPoolRow() {
    let poolRow = 0;
    for (let col = 14; col <= 21; col++) poolRow = Math.max(poolRow, getFloorRow(col));
    return poolRow;
}

function generateWorld() {
    const poolRow = getPoolRow();

    for (let col = 0; col < WORLD_WIDTH; col++) {
        const isPool = col >= 15 && col <= 20;
        const floorRow = isPool ? poolRow : getFloorRow(col);
        
        for (let row = 0; row < GRID_HEIGHT; row++) {
            if (row === GRID_HEIGHT - 1) {
                world[col][row] = BLOCKS.BEDROCK;
                continue;
            } 

            // Pick standard blocks based on what biome string was sent
            let surfaceBlock = BLOCKS.GRASS;
            let fillerBlock = BLOCKS.DIRT;
            let liquidBlock = BLOCKS.WATER;

            if (SELECTED_BIOME === 'Desert') {
                surfaceBlock = BLOCKS.SAND;
                fillerBlock = BLOCKS.SAND;
                liquidBlock = BLOCKS.WATER; 
            } else if (SELECTED_BIOME === 'Snow') {
                surfaceBlock = BLOCKS.SNOW;
                fillerBlock = BLOCKS.DIRT;
                liquidBlock = BLOCKS.ICE; // Frozen water pools
            }

            // --- GENERATE LIQUID POOLS / BASINS (Columns 15 to 20) ---
            if (isPool) {
                if (row === floorRow) {
                    world[col][row] = liquidBlock; 
                } else if (row === floorRow + 1) {
                    if (col === 15 || col === 20) {
                        world[col][row] = fillerBlock; 
                    } else {
                        world[col][row] = liquidBlock; 
                    }
                } else if (row === floorRow + 2 || (row > floorRow + 2 && row < floorRow + 5)) {
                    world[col][row] = fillerBlock; 
                } else if (row >= floorRow + 5) {
                    generateUndergroundOres(col, row);
                }
            } 
            // --- GENERATE REGULAR LAYER TERRAIN ---
            else {
                if (row === floorRow) {
                    world[col][row] = surfaceBlock;
                } else if (row > floorRow && row < floorRow + 4) {
                    world[col][row] = fillerBlock;
                } else if (row >= floorRow + 4) {
                    generateUndergroundOres(col, row);
                }
            }
        }

        // --- TREE SPAWNING ---
        // Don't grow green trees in a barren desert
        if (SELECTED_BIOME !== 'Desert') {
            if (col > 6 && col < WORLD_WIDTH - 6 && (col < 13 || col > 22)) {
                if (Math.random() < 0.15 && 
                   (world[col-1][floorRow] === BLOCKS.GRASS || world[col-1][floorRow] === BLOCKS.SNOW) && 
                    (world[col][floorRow] === BLOCKS.GRASS || world[col][floorRow] === BLOCKS.SNOW)) {
                    
                    world[col][floorRow - 1] = BLOCKS.WOOD;
                    world[col][floorRow - 2] = BLOCKS.WOOD;
                    world[col][floorRow - 3] = BLOCKS.WOOD;
                    
                    for (let lX = -1; lX <= 1; lX++) {
                        world[col + lX][floorRow - 4] = BLOCKS.LEAVES;
                        world[col + lX][floorRow - 5] = BLOCKS.LEAVES;
                    }
                    world[col][floorRow - 6] = BLOCKS.LEAVES;
                }
            }
        }
    }
}

// Helper function to handle deep raw rock uniformity
function generateUndergroundOres(col, row) {
    const rand = Math.random();
    if (row > 22 && rand < 0.02) world[col][row] = BLOCKS.DIAMOND;
    else if (rand < 0.05) world[col][row] = BLOCKS.COAL;
    else if (rand < 0.08) world[col][row] = BLOCKS.IRON;
    else world[col][row] = BLOCKS.STONE;
}

//--------------------------------------------
// Inputs
// L : Toggle to swap between textures and flat colors
// E  : Open or close the inventory
// Q  : Throw one of the selected item
// 1-9: Pick a hotbar slot
// ESC: Pause the game, or close the inventory if it is open
const keys = {};

function setPaused(paused) {
  isPaused = paused;
  const menu = document.getElementById("gameMenu");
  if (menu) menu.classList.toggle("active", paused);
}

// The world keeps running behind the inventory, but the player stops reacting
// craftingSize is 2 for the player's own grid and 3 at a crafting table
function toggleInventory(open, craftingSize = 2) {
  if (open) openCrafting(craftingSize);
  setInventoryOpen(open);
  for (const code in keys) keys[code] = false;
  mouse.isLeftClicked = false;
  mouse.isRightClicked = false;
  mouse.breakProgress = 0;
}

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyE" && !e.repeat && !isPaused) {
    toggleInventory(!isInventoryOpen);
    return;
  }

  // Uses e.code because Shift + 1 gives "!" as e.key while sprinting
  const digit = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
  const hotbarIndex = digit ? parseInt(digit[1]) - 1 : -1;

  if (isInventoryOpen) {
    if (e.code === "Escape") toggleInventory(false);
    if (hotbarIndex !== -1 && !e.repeat) swapHoveredWithHotbar(hotbarIndex);
    return;
  }

  keys[e.code] = true;
  if (e.code === "KeyQ" && !e.repeat && !isPaused) throwActiveItem();
  if (hotbarIndex !== -1) selectSlot(hotbarIndex);

  if (e.code === "KeyL") settings.lowLagMode = !settings.lowLagMode;

  if (e.code === "Escape") {
    playSfx(1);
    setPaused(!isPaused);
  }
});

// --- ADD THIS RIGHT BELOW YOUR KEYDOWN LISTENER ---
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

//When Esc is pressed, and user picks Return to game.
onClick(document.getElementById("btgButton"), (e) => {
  e.preventDefault();
  setPaused(false);
});

//--------------------------------------------
// Collison detection
function checkCollision(x, y, isFalling = false, isCrouching = false) {
  const startCol = Math.floor(x / BLOCK_SIZE);
  const endCol = Math.floor((x + player.width) / BLOCK_SIZE);
  const startRow = Math.floor(y / BLOCK_SIZE);
  const endRow = Math.floor((y + player.height) / BLOCK_SIZE);

  if (isWorldEdge(startCol) || isWorldEdge(endCol)) return true;

  for (let col = startCol; col <= endCol; col++) {
    for (let row = startRow; row <= endRow; row++) {
      if (world[col] && world[col][row] !== BLOCKS.AIR) {
        const block = world[col][row];

        if (
          block === BLOCKS.WOOD ||
          block === BLOCKS.LEAVES ||
          block === BLOCKS.WATER
        ) {
          if (block === BLOCKS.WATER) continue;
          if (!isFalling || isCrouching) continue;

          const blockTopY = row * BLOCK_SIZE;
          if (player.y + player.height - player.vy > blockTopY + 4) continue;
        }
        return true;
      }
    }
  }
  return false;
}

// True if any part of the player's body, between these two heights, touches water
function isTouchingWater(topY, bottomY) {
  const startCol = Math.floor(player.x / BLOCK_SIZE);
  const endCol = Math.floor((player.x + player.width) / BLOCK_SIZE);
  const startRow = Math.floor(topY / BLOCK_SIZE);
  const endRow = Math.floor(bottomY / BLOCK_SIZE);

  for (let col = startCol; col <= endCol; col++) {
    for (let row = startRow; row <= endRow; row++) {
      if (world[col] && world[col][row] === BLOCKS.WATER) return true;
    }
  }
  return false;
}

//--------------------------------------------
// Water
// Water falls straight down, or slides sideways toward the nearest drop.
// It always moves and never copies itself, so the amount of water stays the same.
const WATER_FLOW_RANGE = 7;

// How many blocks away the nearest drop is in one direction (Infinity if there is none)
function distanceToDrop(col, row, dir) {
  for (let i = 1; i <= WATER_FLOW_RANGE; i++) {
    const c = col + dir * i;
    if (c < 1 || c > WORLD_WIDTH - 2 || world[c][row] !== BLOCKS.AIR) return Infinity;
    if (world[c][row + 1] === BLOCKS.AIR) return i;
  }
  return Infinity;
}

function updateWater() {
  for (let row = GRID_HEIGHT - 2; row >= 0; row--) {
    for (let col = 1; col < WORLD_WIDTH - 1; col++) {
      if (world[col][row] !== BLOCKS.WATER) continue;

      if (world[col][row + 1] === BLOCKS.AIR) {
        world[col][row + 1] = BLOCKS.WATER;
        world[col][row] = BLOCKS.AIR;
        continue;
      }

      const left = distanceToDrop(col, row, -1);
      const right = distanceToDrop(col, row, 1);
      if (left === Infinity && right === Infinity) continue;

      let dir = left < right ? -1 : 1;
      if (left === right) dir = Math.random() < 0.5 ? -1 : 1;

      world[col][row] = BLOCKS.AIR;
      world[col + dir][row] = BLOCKS.WATER;
      if (dir === 1) col++; // already moved this tick, don't move it twice
    }
  }
}

//--------------------------------------------
// Engine setup and update
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = Math.min(GRID_HEIGHT * BLOCK_SIZE, window.innerHeight);
  camera.width = canvas.width;
  camera.height = canvas.height;
}

function update() {
  const feetY = player.y + player.height;
  const inWater = isTouchingWater(player.y, feetY);
  const jumping = keys["Space"] || keys["KeyW"] || keys["ArrowUp"];
  const crouching = keys["KeyS"] || keys["ArrowDown"];

  player.vx = 0;
  const sprinting = keys["ShiftLeft"] || keys["ShiftRight"];
  let moveSpeed = sprinting ? player.sprintSpeed : player.speed;
  if (inWater) moveSpeed *= player.waterSpeedFactor;
  if (keys["KeyA"] || keys["ArrowLeft"]) player.vx = -moveSpeed;
  if (keys["KeyD"] || keys["ArrowRight"]) player.vx = moveSpeed;

  player.x += player.vx;

  let hitWall = false;
  if (checkCollision(player.x, player.y, false, false)) {
    hitWall = true;
    if (player.vx > 0) {
      const rightCol = Math.floor((player.x + player.width) / BLOCK_SIZE);
      player.x = rightCol * BLOCK_SIZE - player.width - 0.01;
    } else if (player.vx < 0) {
      const leftCol = Math.floor(player.x / BLOCK_SIZE);
      player.x = (leftCol + 1) * BLOCK_SIZE + 0.01;
    }
    player.vx = 0;
  }

  if (inWater) {
    // Drift toward a slow sinking, diving or swimming speed instead of falling
    let targetSpeed = player.sinkSpeed;
    // Swimming up stops just below the surface, so you can't skip across the water
    const canSwimUp = isTouchingWater(player.y, feetY - player.floatDepth);
    if (jumping && canSwimUp) targetSpeed = player.swimSpeed;
    else if (crouching) targetSpeed = player.diveSpeed;
    player.vy += (targetSpeed - player.vy) * player.waterDrag;

    // Near the surface, swimming against a bank hops you onto it
    const nearSurface = !isTouchingWater(player.y, feetY - BLOCK_SIZE);
    if (jumping && hitWall && nearSurface) player.vy = player.climbOutForce;
  } else {
    player.vy += player.vy < 0 ? player.gravity : player.fallGravity;
    player.vy = Math.min(player.vy, player.maxFallSpeed);
  }
  player.y += player.vy;
  player.grounded = false;

  const falling = player.vy > 0;
  if (checkCollision(player.x, player.y, falling, crouching)) {
    // Line up exactly with the block instead of stopping a few pixels away
    if (falling) {
      const floorRow = Math.floor((player.y + player.height) / BLOCK_SIZE);
      player.y = floorRow * BLOCK_SIZE - player.height - 0.01;
      player.grounded = true;
    } else {
      const ceilingRow = Math.floor(player.y / BLOCK_SIZE);
      player.y = (ceilingRow + 1) * BLOCK_SIZE + 0.01;
    }
    player.vy = 0;
  }

  if (jumping && player.grounded && !inWater) {
    const currentTime = Date.now();
    if (currentTime - player.lastJumpTime >= 450) {
      player.vy = player.jumpForce;
      player.grounded = false;
      player.lastJumpTime = currentTime;
    }
  }

  waterTickCounter++;
  if (waterTickCounter >= 5) {
    updateWater();
    waterTickCounter = 0;
  }

  updateClouds();
  updateDrops();

  camera.x = player.x - camera.width / 2 + player.width / 2;
  camera.y = player.y - camera.height / 2 + player.height / 2;

  camera.x = Math.max(
    0,
    Math.min(camera.x, WORLD_WIDTH * BLOCK_SIZE - camera.width),
  );
  camera.y = Math.max(
    0,
    Math.min(camera.y, GRID_HEIGHT * BLOCK_SIZE - camera.height),
  );

  mouse.worldX = mouse.x + camera.x;
  mouse.worldY = mouse.y + camera.y;

  const mouseCol = Math.floor(mouse.worldX / BLOCK_SIZE);
  const mouseRow = Math.floor(mouse.worldY / BLOCK_SIZE);

  if (
    mouseCol >= 0 &&
    mouseCol < WORLD_WIDTH &&
    mouseRow >= 0 &&
    mouseRow < GRID_HEIGHT
  ) {
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    const blockCenterX = mouseCol * BLOCK_SIZE + BLOCK_SIZE / 2;
    const blockCenterY = mouseRow * BLOCK_SIZE + BLOCK_SIZE / 2;

    const distance = Math.hypot(
      blockCenterX - playerCenterX,
      blockCenterY - playerCenterY,
    );
    const reachLimit = BLOCK_SIZE * 4;

    if (distance <= reachLimit && !isWorldEdge(mouseCol)) {
      const targetBlock = world[mouseCol][mouseRow];
      const activeItem = getActiveItem();

      // --- LEFT CLICK: MINING & SIMPLE COLLECTION ---
      if (
        mouse.isLeftClicked &&
        targetBlock !== BLOCKS.AIR &&
        targetBlock !== BLOCKS.BEDROCK &&
        targetBlock !== BLOCKS.WATER
      ) {
        const activeId = activeItem ? activeItem.id : null;

        let dropId = null;
        let dropName = null;
        let requiredTool = null;
        let isDestroyedCompletely = false;

        // Determine what drop and tool are needed
        if (targetBlock === BLOCKS.STONE) {
          dropId = "stone";
          dropName = "Cobblestone";
          requiredTool = "pickaxe";
        } else if (targetBlock === BLOCKS.SAND) {
          dropId = "sand";
          dropName = "Sand";
          requiredTool = "shovel"; // Shovel works best for sand
        } else if (targetBlock === BLOCKS.SNOW) {
          dropId = "snow";
          dropName = "Snow Block";
          requiredTool = "shovel"; // Shovel for snow
        } else if (targetBlock === BLOCKS.ICE) {
          dropId = "ice";
          dropName = "Ice";
          requiredTool = "pickaxe"; // Pickaxe to shatter ice
        } else if (
          targetBlock === BLOCKS.COAL ||
          targetBlock === BLOCKS.IRON ||
          targetBlock === BLOCKS.DIAMOND
        ) {
          let oreName = Object.keys(BLOCKS).find(
            (key) => BLOCKS[key] === targetBlock,
          );
          dropId = oreName.toLowerCase();
          dropName =
            oreName.charAt(0) + oreName.slice(1).toLowerCase() + " Ore";
          requiredTool = "pickaxe";
        } else if (
          targetBlock === BLOCKS.GRASS ||
          targetBlock === BLOCKS.DIRT
        ) {
          dropId = "dirt";
          dropName = "Dirt";
          requiredTool = "shovel";
        } else if (targetBlock === BLOCKS.WOOD) {
          dropId = "wood";
          dropName = "Oak Log";
          requiredTool = "axe";
        } else if (targetBlock === BLOCKS.PLANKS) {
          dropId = "planks";
          dropName = "Oak Planks";
          requiredTool = "axe";
        } else if (targetBlock === BLOCKS.CRAFTING_TABLE) {
          dropId = "crafting_table";
          dropName = "Crafting Table";
          requiredTool = "axe";
        } else if (targetBlock === BLOCKS.LEAVES) {
          dropId = "leaves";
          dropName = "Leaves";
          // If using an axe on leaves, destroy it completely with zero drops
          if (activeId === "axe") {
            isDestroyedCompletely = true;
          }
        }

        // If tool mismatch (and block requires a tool), freeze everything
        if (requiredTool && requiredTool !== activeId) {
          mouse.breakProgress = 0;
        } else {
          if (mouse.targetCol !== mouseCol || mouse.targetRow !== mouseRow) {
            mouse.targetCol = mouseCol;
            mouse.targetRow = mouseRow;
            mouse.breakProgress = 0;
          }

          mouse.breakProgress += 2.5;

          if (mouse.breakProgress >= 100) {
            // Only drop an item if it wasn't destroyed completely
            if (!isDestroyedCompletely) {
              let correspondingBlockId = targetBlock;
              if (targetBlock === BLOCKS.GRASS)
                correspondingBlockId = BLOCKS.DIRT;

              const blockImgSrc =
                targetBlock === BLOCKS.STONE
                  ? "assets/images/blocks/cobblestone.png"
                  : IMAGES[correspondingBlockId].src;
              const drop = new Item(dropId, dropName, blockImgSrc, correspondingBlockId);
              dropFromBlock(drop, mouseCol, mouseRow);
            }

            world[mouseCol][mouseRow] = BLOCKS.AIR;
            mouse.breakProgress = 0;
          }
        }
      }

      // --- RIGHT CLICK: OPEN A CRAFTING TABLE ---
      else if (mouse.isRightClicked && targetBlock === BLOCKS.CRAFTING_TABLE) {
        toggleInventory(true, 3);
      }

      // --- RIGHT CLICK: SIMPLE ITEM PLACEMENT ---
      else if (mouse.isRightClicked && targetBlock === BLOCKS.AIR) {
        if (activeItem && activeItem.blockId !== null) {
          const overlapsPlayerX =
            mouseCol * BLOCK_SIZE < player.x + player.width &&
            (mouseCol + 1) * BLOCK_SIZE > player.x;
          const overlapsPlayerY =
            mouseRow * BLOCK_SIZE < player.y + player.height &&
            (mouseRow + 1) * BLOCK_SIZE > player.y;

          if (!(overlapsPlayerX && overlapsPlayerY)) {
            world[mouseCol][mouseRow] = activeItem.blockId;
            useActiveItem();
            mouse.isRightClicked = false;
          }
        }
      }
    } else {
      mouse.breakProgress = 0;
    }
  } else {
    mouse.breakProgress = 0;
  }
}

function render(blend = 1) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(-Math.floor(camera.x), -Math.floor(camera.y));
  ctx.strokeStyle = "rgba(0,0,0,0.1)";

  // --- DRAW BACKGROUND CLOUDS ---
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  clouds.forEach((cloud) => {
    if (cloud.x + cloud.width > camera.x && cloud.x < camera.x + camera.width) {
      ctx.beginPath();
      ctx.roundRect(cloud.x, cloud.y, cloud.width, cloud.height, 6);
      ctx.fill();
    }
  });

  // --- EFFICIENT CULLING RENDER ---
  const startCol = Math.max(0, Math.floor(camera.x / BLOCK_SIZE));
  const endCol = Math.min(
    WORLD_WIDTH - 1,
    Math.floor((camera.x + camera.width) / BLOCK_SIZE) + 1,
  );
  const startRow = Math.max(0, Math.floor(camera.y / BLOCK_SIZE));
  const endRow = Math.min(
    GRID_HEIGHT - 1,
    Math.floor((camera.y + camera.height) / BLOCK_SIZE) + 1,
  );

  for (let col = startCol; col <= endCol; col++) {
    for (let row = startRow; row <= endRow; row++) {
      const blockType = world[col][row];
      if (blockType !== BLOCKS.AIR) {
        const blockImg = IMAGES[blockType];
        const drawX = Math.floor(col * BLOCK_SIZE);
        const drawY = Math.floor(row * BLOCK_SIZE);

        if (!settings.lowLagMode && LOADED_IMAGES[blockType]) {
          ctx.drawImage(blockImg, drawX, drawY, BLOCK_SIZE, BLOCK_SIZE);
        } else {
          ctx.fillStyle = COLORS[blockType];
          ctx.fillRect(drawX, drawY, BLOCK_SIZE, BLOCK_SIZE);

          if (blockType !== BLOCKS.LEAVES && blockType !== BLOCKS.WATER) {
            ctx.strokeRect(drawX, drawY, BLOCK_SIZE, BLOCK_SIZE);
          }
        }
      }
    }
  }

  drawDrops(blend);

  // --- DRAW PLAYER ---
  const pixelSize = 32;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = PLAYER_PIXELS[i];
    ctx.fillRect(player.x, player.y + i * pixelSize, player.width, pixelSize);
  }

  // --- DRAW WATER OVER THE PLAYER ---
  // See-through, so the part of the body under water looks submerged
  ctx.save();
  ctx.beginPath();
  ctx.rect(player.x, player.y, player.width, player.height);
  ctx.clip();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = COLORS[BLOCKS.WATER];
  const bodyEndCol = Math.floor((player.x + player.width) / BLOCK_SIZE);
  const bodyEndRow = Math.floor((player.y + player.height) / BLOCK_SIZE);
  for (let col = Math.floor(player.x / BLOCK_SIZE); col <= bodyEndCol; col++) {
    for (let row = Math.floor(player.y / BLOCK_SIZE); row <= bodyEndRow; row++) {
      if (!world[col] || world[col][row] !== BLOCKS.WATER) continue;
      const x = col * BLOCK_SIZE;
      const y = row * BLOCK_SIZE;
      if (!settings.lowLagMode && LOADED_IMAGES[BLOCKS.WATER]) {
        ctx.drawImage(IMAGES[BLOCKS.WATER], x, y, BLOCK_SIZE, BLOCK_SIZE);
      } else {
        ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE);
      }
    }
  }
  ctx.restore();

  // --- DRAW WORLD BORDER OVER THE TERRAIN ---
  for (const col of [0, WORLD_WIDTH - 1]) {
    if (col < startCol || col > endCol) continue;
    for (let row = startRow; row <= endRow; row++) {
      const x = col * BLOCK_SIZE;
      const y = row * BLOCK_SIZE;
      if (!settings.lowLagMode && LOADED_IMAGES[BLOCKS.WORLDEDGE]) {
        ctx.drawImage(IMAGES[BLOCKS.WORLDEDGE], x, y, BLOCK_SIZE, BLOCK_SIZE);
      } else {
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = COLORS[BLOCKS.WORLDEDGE];
        ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE);
        ctx.restore();
      }
    }
  }

  // --- DRAW HOVER HIGHLIGHT BOX & CRACKS ---
  const mouseCol = Math.floor(mouse.worldX / BLOCK_SIZE);
  const mouseRow = Math.floor(mouse.worldY / BLOCK_SIZE);

  if (
    mouseCol >= 0 &&
    mouseCol < WORLD_WIDTH &&
    mouseRow >= 0 &&
    mouseRow < GRID_HEIGHT
  ) {
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    const blockCenterX = mouseCol * BLOCK_SIZE + BLOCK_SIZE / 2;
    const blockCenterY = mouseRow * BLOCK_SIZE + BLOCK_SIZE / 2;

    const distance = Math.hypot(
      blockCenterX - playerCenterX,
      blockCenterY - playerCenterY,
    );

    if (
      distance <= BLOCK_SIZE * 4 &&
      !isWorldEdge(mouseCol) &&
      world[mouseCol][mouseRow] !== BLOCKS.AIR
    ) {
      const hX = mouseCol * BLOCK_SIZE;
      const hY = mouseRow * BLOCK_SIZE;

      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
      ctx.strokeRect(hX, hY, BLOCK_SIZE, BLOCK_SIZE);

      if (mouse.breakProgress > 0) {
        ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();

        if (mouse.breakProgress > 15) {
          ctx.moveTo(hX + 10, hY + 16);
          ctx.lineTo(hX + 22, hY + 16);
          ctx.moveTo(hX + 16, hY + 10);
          ctx.lineTo(hX + 16, hY + 22);
        }
        if (mouse.breakProgress > 45) {
          ctx.moveTo(hX + 10, hY + 16);
          ctx.lineTo(hX + 4, hY + 8);
          ctx.moveTo(hX + 22, hY + 16);
          ctx.lineTo(hX + 28, hY + 24);
        }
        if (mouse.breakProgress > 75) {
          ctx.moveTo(hX + 16, hY + 10);
          ctx.lineTo(hX + 26, hY + 4);
          ctx.moveTo(hX + 16, hY + 22);
          ctx.lineTo(hX + 6, hY + 28);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
  }

  ctx.restore();

  // --- HUD INDICATOR OVERLAY ---
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(10, 10, 190, 26);
  ctx.fillStyle = "#FFF";
  ctx.font = "12px sans-serif";
  ctx.fillText(
    `Mode: ${settings.lowLagMode ? "SOLID BOXES" : "TEXTURED"} (Press L)`,
    18,
    27,
  );
}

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

// Start Engine
window.addEventListener("resize", resize);
resize();
generateWorld();
spawnClouds();
player.x = (WORLD_WIDTH / 2) * BLOCK_SIZE;
player.y = 3 * BLOCK_SIZE;
requestAnimationFrame(loop);

//--------------------------------------------
//--------------------------------------------
// Songs. The game starts with the first one, and the pause menu button switches between them
let indexSong = 0; // tracking current song playing
const songs = ["Sweden", "Alpha", "[Muted]"];
const songsPaths = ["assets/audio/music/sweden.mp3", "assets/audio/music/alpha.mp3", null];
const songPlayer = document.getElementById("game-music");
const songButton = document.getElementById("songButton");

function playCurrentSong() {
    if (songButton) songButton.innerHTML = `<span>Song Playing: ${songs[indexSong]}</span>`;

    if (songsPaths[indexSong]) {
        songPlayer.src = songsPaths[indexSong];
        playAudio(songPlayer);
    } else {
        songPlayer.pause();
    }
}

function initMusic() {
    if (!songPlayer) return;

    songPlayer.volume = 0.6; // same as the main menu
    playCurrentSong();

    autoplayMusic(songPlayer, () => songsPaths[indexSong] !== null);

    onClick(songButton, (e) => {
        e.preventDefault();
        indexSong = (indexSong + 1) % songs.length;
        playCurrentSong();
    });
}

initMusic();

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
