// The player: movement, collision and swimming (game.html)

const player = {
  x: 100,
  y: 100,
  width: 28, // a bit narrower than a block, to fit in 1 block wide holes
  height: 88, // 2.75 blocks, so there is some room left in a 3 block high tunnel. 1 block less while crouching
  vx: 0,
  vy: 0,
  push: 0, // knocked back by a hit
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

const PLAYER_PIXELS = ["#eeb692", "#00afac", "#463ba4"]; // head, shirt and pants, for flat color mode
const STAND_HEIGHT = player.height;
const CROUCH_HEIGHT = STAND_HEIGHT - BLOCK_SIZE;
const CROUCH_SPEED = 0.34; // only on the ground, in the air you keep your speed
const JUMP_COOLDOWN_MS = 450;
const HEAD_ROOM = 0.02; // he floats 0.01 above the floor, so this makes up for it under a ceiling

//--------------------------------------------
// Collision
// isFalling and isCrouching decide if platforms like wood and leaves hold the player
function checkCollision(x, y, isFalling = false, isCrouching = false) {
  const startCol = Math.floor(x / BLOCK_SIZE);
  const endCol = Math.floor((x + player.width) / BLOCK_SIZE);
  const startRow = Math.floor((y + HEAD_ROOM) / BLOCK_SIZE);
  const endRow = Math.floor((y + player.height) / BLOCK_SIZE);

  if (!isLoaded(startCol) || !isLoaded(endCol)) return true;

  const oldFeetY = player.y + player.height - player.vy;

  for (let col = startCol; col <= endCol; col++) {
    for (let row = startRow; row <= endRow; row++) {
      if (row < 0) continue; // open sky above the highest row
      const block = world[col][row];
      if (block === undefined || isSolidBlock(block)) return true; // undefined is below the bottom

      // Platforms only hold the player when landing on them from above
      const isAbove = oldFeetY <= row * BLOCK_SIZE + 4;
      if (getBlockType(block).platform && isFalling && !isCrouching && isAbove) return true;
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
      if (world[col] && world[col][row] !== undefined && getBlockType(world[col][row]).liquid) return true;
    }
  }
  return false;
}

//--------------------------------------------
// Crouching, like in Counter-Strike: Source. On the ground the head goes down, but in the air
// the feet go up. That's a crouch jump: it gets you on top of things you can't jump on
function isCrouched() {
  return player.height < STAND_HEIGHT;
}

// Where the head would be when standing up
function getStandingY() {
  return player.y + player.height - STAND_HEIGHT;
}

function crouch() {
  if (player.grounded) player.y += STAND_HEIGHT - CROUCH_HEIGHT;
  else pose.feetOffset += STAND_HEIGHT - CROUCH_HEIGHT;
  player.height = CROUCH_HEIGHT;
}

// Only if there is room for it
function standUp() {
  const y = player.grounded ? getStandingY() : player.y;
  player.height = STAND_HEIGHT;
  if (checkCollision(player.x, y)) {
    player.height = CROUCH_HEIGHT;
    return;
  }
  player.y = y;
  if (!player.grounded) pose.feetOffset -= STAND_HEIGHT - CROUCH_HEIGHT;
}

// Jumping into a gap that is just high enough doesn't have to be exact to the pixel
const GAP_HELP = 12;

function slipIntoGap(x) {
  if (player.grounded) return false;
  const floorRow = Math.round((player.y + player.height) / BLOCK_SIZE);
  const y = floorRow * BLOCK_SIZE - player.height - 0.01;
  if (Math.abs(y - player.y) > GAP_HELP || checkCollision(x, y)) return false;
  // Standing up it only helps under a ceiling, otherwise normal jumps would stop at every ledge
  const isTight = checkCollision(x, y - GAP_HELP);
  if (!isCrouched() && !isTight) return false;
  player.y = y;
  player.vy = 0;
  return true;
}

// In water the same key dives
function updateCrouching(isCrouching, inWater) {
  const wantsToCrouch = isCrouching && !inWater;
  if (wantsToCrouch && !isCrouched()) crouch();
  else if (!wantsToCrouch && isCrouched()) standUp();
}

//--------------------------------------------
// Movement, one physics step
function moveSideways(inWater) {
  let speed = isSprinting() ? player.sprintSpeed : player.speed;
  if (isEating() || isPullingBow()) speed *= 0.2;
  else if (isCrouched() && player.grounded) speed *= CROUCH_SPEED;
  if (inWater) speed *= player.waterSpeedFactor;

  player.vx = 0;
  if (keys["KeyA"] || keys["ArrowLeft"]) player.vx = -speed;
  if (keys["KeyD"] || keys["ArrowRight"]) player.vx = speed;
  player.x += player.vx;

  if (!checkCollision(player.x, player.y) || slipIntoGap(player.x)) return false;

  // Line up with the wall
  if (player.vx > 0) {
    const rightCol = Math.floor((player.x + player.width) / BLOCK_SIZE);
    player.x = rightCol * BLOCK_SIZE - player.width - 0.01;
  } else if (player.vx < 0) {
    const leftCol = Math.floor(player.x / BLOCK_SIZE);
    player.x = (leftCol + 1) * BLOCK_SIZE + 0.01;
  }
  player.vx = 0;
  return true;
}

// Slides back after a hit, and slows down
function movePush() {
  if (player.push === 0) return;
  if (!checkCollision(player.x + player.push, player.y)) player.x += player.push;
  player.push *= 0.85;
  if (Math.abs(player.push) < 0.1) player.push = 0;
}

function applyGravity() {
  player.vy += player.vy < 0 ? player.gravity : player.fallGravity;
  player.vy = Math.min(player.vy, player.maxFallSpeed);
}

// Drift toward a slow sinking, diving or swimming speed instead of falling
function applySwimming(isJumping, isCrouching, hitWall) {
  const feetY = player.y + player.height;

  let targetSpeed = player.sinkSpeed;
  // Swimming up stops just below the surface, so you can't skip across the water
  const canSwimUp = isTouchingWater(player.y, feetY - player.floatDepth);
  if (isJumping && canSwimUp) targetSpeed = player.swimSpeed;
  else if (isCrouching) targetSpeed = player.diveSpeed;
  player.vy += (targetSpeed - player.vy) * player.waterDrag;

  // Near the surface, swimming against a bank hops you onto it
  const nearSurface = !isTouchingWater(player.y, feetY - BLOCK_SIZE);
  if (isJumping && hitWall && nearSurface) player.vy = player.climbOutForce;
}

function moveVertically(isCrouching) {
  player.y += player.vy;
  player.grounded = false;

  const isFalling = player.vy > 0;
  if (!checkCollision(player.x, player.y, isFalling, isCrouching)) return;

  // Line up exactly with the block instead of stopping a few pixels away
  if (isFalling) {
    const floorRow = Math.floor((player.y + player.height) / BLOCK_SIZE);
    player.y = floorRow * BLOCK_SIZE - player.height - 0.01;
    player.grounded = true;
  } else {
    const ceilingRow = Math.floor(player.y / BLOCK_SIZE);
    player.y = (ceilingRow + 1) * BLOCK_SIZE + 0.01;
  }
  player.vy = 0;
}

function tryToJump() {
  const now = Date.now();
  if (!player.grounded || now - player.lastJumpTime < JUMP_COOLDOWN_MS) return;

  player.vy = player.jumpForce;
  player.grounded = false;
  player.lastJumpTime = now;
  addExhaustion(isSprinting() && player.vx !== 0 ? 0.2 : 0.05);
}

function updatePlayer() {
  const inWater = isTouchingWater(player.y, player.y + player.height);
  const isJumping = keys["Space"] || keys["KeyW"] || keys["ArrowUp"];
  const isCrouching = keys["ControlLeft"] || keys["ControlRight"] || keys["ArrowDown"];

  updateCrouching(isCrouching, inWater);
  const hitWall = moveSideways(inWater);
  movePush();
  if (inWater) applySwimming(isJumping, isCrouching, hitWall);
  else applyGravity();
  moveVertically(isCrouching);

  if (isJumping && !inWater) tryToJump();
}
