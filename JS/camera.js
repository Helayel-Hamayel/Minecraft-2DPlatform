// Moves the camera (game.html): it follows the player a bit late, looks ahead while walking,
// and reacts to steps, landings, hits and explosions. Its size is set in render.js

const CAMERA = {
  followX: 0.1, // part of the way it moves every step, lower feels heavier
  followY: 0.09,
  followFall: 0.2, // keeps up when you fall
  lead: 25, // steps it looks ahead while walking
  leadChange: 0.04, // how fast it turns around
  jumpRoom: 3.5 * BLOCK_SIZE, // jumps that stay in here don't move it
  aim: 0.35, // how far it leans to the mouse with a pulled bow
  bob: 2, // pixels, on every step
  shake: 9, // pixels, for the strongest shake
  snapRange: 12 * BLOCK_SIZE, // further than this and it jumps to the player
};

// Where it is without the shaking, so aiming at blocks stays steady
const follow = { x: 0, y: 0, lead: 0, groundY: 0, dip: 0, dipSpeed: 0, fallSpeed: 0, shake: 0, steps: 0 };

function limitCameraY(y) {
  return Math.max(0, Math.min(y, GRID_HEIGHT * BLOCK_SIZE - camera.height));
}

// From 0 to 1, stronger shakes win
function shakeCamera(strength) {
  follow.shake = Math.max(follow.shake, Math.min(1, strength));
}

// Straight to the player, without gliding
function centerCamera() {
  follow.lead = follow.dip = follow.dipSpeed = follow.shake = 0;
  follow.groundY = getStandingY();
  follow.x = player.x + player.width / 2 - camera.width / 2;
  follow.y = limitCameraY(follow.groundY + STAND_HEIGHT / 2 - camera.height / 2);
}

function followPlayer() {
  follow.lead += (player.vx * CAMERA.lead - follow.lead) * CAMERA.leadChange;

  // Up and down it only follows the ground you stand on, unless you go far
  const standingY = getStandingY();
  const isSwimming = isTouchingWater(player.y, player.y + player.height);
  const isFalling = !player.grounded && !isSwimming && standingY > follow.groundY;
  if (player.grounded || isSwimming || isFalling) follow.groundY = standingY;
  follow.groundY = Math.min(follow.groundY, standingY + CAMERA.jumpRoom);

  let goalX = player.x + player.width / 2 + follow.lead - camera.width / 2;
  let goalY = follow.groundY + STAND_HEIGHT / 2 - camera.height / 2;
  if (isPullingBow()) {
    const pull = Math.min(1, bow.pullSteps / BOW_FULL_STEPS) * CAMERA.aim;
    goalX += (mouse.x - camera.width / 2) * pull;
    goalY += (mouse.y - camera.height / 2) * pull;
  }

  goalY = limitCameraY(goalY);
  if (Math.hypot(goalX - follow.x, goalY - follow.y) > CAMERA.snapRange) {
    centerCamera();
    return;
  }
  follow.x += (goalX - follow.x) * CAMERA.followX;
  follow.y += (goalY - follow.y) * (isFalling ? CAMERA.followFall : CAMERA.followY);
}

// Pushed down by a landing, then springs back
function updateDip() {
  if (player.grounded && follow.fallSpeed > 8) follow.dipSpeed += follow.fallSpeed * 0.12;
  follow.fallSpeed = player.grounded ? 0 : player.vy;
  follow.dipSpeed = (follow.dipSpeed - follow.dip * 0.08) * 0.8;
  follow.dip += follow.dipSpeed;
}

function updateCamera() {
  followPlayer();
  updateDip();
  follow.steps++;
  follow.shake = Math.max(0, follow.shake - 0.03);

  // Walking, like View Bobbing in Minecraft
  const bob = player.grounded ? CAMERA.bob * Math.min(1, pose.walkAmount) : 0;
  const shake = CAMERA.shake * follow.shake ** 2;
  const offsetX = Math.sin(pose.walkCycle) * bob * 0.5 + Math.sin(follow.steps * 1.9) * shake;
  const offsetY = Math.abs(Math.cos(pose.walkCycle)) * bob + Math.sin(follow.steps * 2.6 + 1) * shake + follow.dip;

  camera.x = follow.x + offsetX;
  camera.y = limitCameraY(follow.y + offsetY);
}
