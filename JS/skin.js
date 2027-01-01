// Draws and animates the player from a Minecraft skin (game.html).
// To change how the player looks, replace assets/images/player/skin.png with any 64x64 skin.

const SKIN_SCALE = player.height / 32; // skins are 32 pixels tall
const skinImage = new Image();
skinImage.src = "assets/images/player/skin.png";

// Darker copy for the far arms and legs, so they don't blend into the near ones
function createDarkCopy(image, darkness = 0.3) {
  const copy = document.createElement("canvas");
  const draw = () => {
    copy.width = image.naturalWidth;
    copy.height = image.naturalHeight;
    const copyCtx = copy.getContext("2d");
    copyCtx.drawImage(image, 0, 0);
    copyCtx.globalCompositeOperation = "source-atop";
    copyCtx.fillStyle = `rgba(0, 0, 0, ${darkness})`;
    copyCtx.fillRect(0, 0, copy.width, copy.height);
  };
  if (image.complete && image.naturalWidth > 0) draw();
  else image.addEventListener("load", draw);
  return copy;
}

const darkSkin = createDarkCopy(skinImage);

function isSkinReady() {
  return darkSkin.width === 64 && darkSkin.height === 64;
}

// Where each part is in the skin file, as [x, y]. right, left and front are the sides of the
// body part, and the second list has the outer layer (hat, jacket, sleeves) that goes over it.
const SKIN_PARTS = {
  head: { w: 8, h: 8, right: [[0, 8], [32, 8]], left: [[16, 8], [48, 8]], front: [[8, 8], [40, 8]] },
  body: { w: 4, h: 12, right: [[16, 20], [16, 36]], left: [[28, 20], [28, 36]], front: [[20, 20], [20, 36]] },
  rightArm: { w: 4, h: 12, right: [[40, 20], [40, 36]], left: [[48, 20], [48, 36]], front: [[44, 20], [44, 36]] },
  leftArm: { w: 4, h: 12, right: [[32, 52], [48, 52]], left: [[40, 52], [56, 52]], front: [[36, 52], [52, 52]] },
  rightLeg: { w: 4, h: 12, right: [[0, 20], [0, 36]], left: [[8, 20], [8, 36]], front: [[4, 20], [4, 36]] },
  leftLeg: { w: 4, h: 12, right: [[16, 52], [0, 52]], left: [[24, 52], [8, 52]], front: [[20, 52], [4, 52]] },
};

//--------------------------------------------
// Animation state, updated once per physics step
const SWING_STEPS = 18; // length of one arm swing
const CROUCH_CHANGE = 0.3; // how fast it goes down and up

const pose = {
  facing: 1, // 1 is right, -1 is left
  lookAngle: 0, // head tilt, positive is down
  walkCycle: 0,
  walkAmount: 0, // 0 standing still, 1 walking, more when sprinting
  swing: 0, // steps left in the arm swing
  age: 0,
  crouch: 0, // 0 standing, 1 fully crouched
  feetOffset: 0, // where the feet still are while they get pulled up in a crouch jump
};

// Called when mining, placing or throwing something
function swingArm() {
  if (pose.swing === 0) pose.swing = SWING_STEPS;
}

function updatePose() {
  pose.age++;
  if (pose.swing > 0) pose.swing--;
  pose.crouch += ((isCrouched() ? 1 : 0) - pose.crouch) * CROUCH_CHANGE;
  pose.feetOffset *= 1 - CROUCH_CHANGE;
  if (Math.abs(pose.crouch - Math.round(pose.crouch)) < 0.01) {
    pose.crouch = Math.round(pose.crouch);
    pose.feetOffset = 0;
  }

  // Legs move with the distance walked, and slow down smoothly
  const speed = Math.abs(player.vx);
  pose.walkAmount += (Math.min(speed / player.speed, 1.3) - pose.walkAmount) * 0.25;
  pose.walkCycle += speed * 0.055;

  // Look at the mouse, but not while it's busy in the inventory
  if (isInventoryOpen) return;
  const dx = mouse.worldX - (player.x + player.width / 2);
  const dy = mouse.worldY - (player.y + 8 * SKIN_SCALE);
  if (Math.abs(dx) > 4) pose.facing = Math.sign(dx);
  pose.lookAngle = Math.max(-0.9, Math.min(0.9, Math.atan2(dy, Math.abs(dx) + 20)));
}

//--------------------------------------------
// Drawing
// Draws one side of a part with its top middle at x, y
function drawSkinPart(target, name, side, x, y, scale = SKIN_SCALE, image = skinImage) {
  const part = SKIN_PARTS[name];
  const width = side === "front" && name === "body" ? 8 : part.w;

  part[side].forEach(([skinX, skinY], layer) => {
    const grow = layer * 0.5; // the outer layer is slightly bigger
    // On whole pixels, so the sides don't get blurry
    const left = Math.round((x - width / 2 - grow) * scale);
    const right = Math.round((x + width / 2 + grow) * scale);
    target.drawImage(
      image, skinX, skinY, width, part.h,
      left, (y - grow) * scale,
      right - left, (part.h + grow * 2) * scale,
    );
  });
}

// Runs draw() rotated around a point. A positive angle swings a limb forward
function drawRotated(target, x, y, angle, draw) {
  target.save();
  target.translate(x * SKIN_SCALE, y * SKIN_SCALE);
  target.rotate(-angle * pose.facing);
  draw();
  target.restore();
}

// Blocks are held as// Everything is held in the fist and points forward, at a right angle to the arm.
// Tools by the end of the handle, and blocks as a small cube. Sizes are in skin pixels
const HAND_Y = 8.5;
const TOOL_SIZE = 14;
const PLANT_SIZE = 14; // torches and flowers, mostly empty pictures
const ITEM_SIZE = 9;
const CUBE_SIZE = 6;

function isHeldLikeTool(item) {
  return getToolType(item) in TOOL_KINDS || item.id === "stick" || item.id === "bone";
}

function isHeldAsCube(item) {
  return item.blockId !== null && !getBlockType(item.blockId).passable;
}

function drawHeldItem(target) {
  const item = getActiveItem();
  if (!item) return;
  const icon = getPicture(getItemIcon(item));
  if (!isPictureReady(icon)) return;

  target.save();
  target.scale(pose.facing * SKIN_SCALE, SKIN_SCALE);
  target.translate(0, HAND_Y);
  if (item.id === "bow") {
    target.rotate(Math.PI / 2); // arrows fly in the direction of the arm
    drawBow(target, bow.pullSteps, 15);
  } else if (isHeldAsCube(item)) {
    target.drawImage(icon, 0, -CUBE_SIZE / 2, CUBE_SIZE, CUBE_SIZE);
  } else if (isHeldLikeTool(item)) {
    // The handle goes from corner to corner in the picture. Mirrored, so an axe has its blade down
    target.rotate(Math.PI / 4);
    target.transform(0, -1, -1, 0, 0, 0);
    target.drawImage(icon, -2.5, 2.5 - TOOL_SIZE, TOOL_SIZE, TOOL_SIZE);
  } else if (item.id === "bed") {
    target.drawImage(icon, 0, -ITEM_SIZE / 2, ITEM_SIZE, ITEM_SIZE);
  } else {
    const size = item.blockId === null ? ITEM_SIZE : PLANT_SIZE;
    target.rotate(Math.PI / 2); // the top of the picture points forward
    target.drawImage(icon, -size / 2, 1 - size, size, size);
  }
  target.restore();
}

// Legs are two halves with a knee, so they can bend. In skin pixels, angles from straight down
const HALF_LEG = 6;
const CROUCHED_LEGS = { near: { thigh: 1.6, shin: -0.75 }, far: { thigh: 0.95, shin: -1.4 } };
const CROUCH_LEAN = 0.7; // of the back

function drawLegHalf(target, name, side, half, image) {
  SKIN_PARTS[name][side].forEach(([skinX, skinY], layer) => {
    const grow = layer * 0.5;
    const overlap = half === 1 ? 1 : 0; // no gap at the knee
    target.drawImage(
      image, skinX, skinY + half * HALF_LEG - overlap, 4, HALF_LEG + overlap,
      (-2 - grow) * SKIN_SCALE, -overlap * SKIN_SCALE,
      (4 + grow * 2) * SKIN_SCALE, (HALF_LEG + overlap) * SKIN_SCALE,
    );
  });
}

function drawBentLeg(target, name, side, hipX, hipY, thigh, shin, image) {
  const kneeX = hipX + Math.sin(thigh) * HALF_LEG;
  const kneeY = hipY + Math.cos(thigh) * HALF_LEG;
  drawRotated(target, kneeX * pose.facing, kneeY, shin, () => drawLegHalf(target, name, side, 1, image));
  drawRotated(target, hipX * pose.facing, hipY, thigh, () => drawLegHalf(target, name, side, 0, image));
}

// Side view. x and y are the top middle of the player when standing
function drawSkin(target, x, y) {
  const side = pose.facing === 1 ? "right" : "left";
  const near = side; // the side you see is also the one closest to you
  const far = side === "right" ? "left" : "right";

  const step = Math.cos(pose.walkCycle) * pose.walkAmount * 0.62;
  const breathing = Math.cos(pose.age * 0.05) * 0.04;
  const swingProgress = pose.swing > 0 ? 1 - pose.swing / SWING_STEPS : 0;
  const swing = Math.sin(swingProgress * Math.PI) * 0.95;
  const holding = getActiveItem() ? 0.3 : 0;

  target.save();
  target.imageSmoothingEnabled = false;
  target.translate(Math.floor(x), Math.floor(y));

  // Crouching bends the knees, and everything above them follows
  const { near: nearBend, far: farBend } = CROUCHED_LEGS;
  const legHeight = (Math.cos(nearBend.thigh * pose.crouch) + Math.cos(nearBend.shin * pose.crouch)) * HALF_LEG;
  const lean = CROUCH_LEAN * pose.crouch;
  const hipX = -3 * pose.crouch;
  const hipY = 32 - legHeight - 1.5 * pose.crouch; // tilted feet reach lower
  const neckX = (hipX + Math.sin(lean) * 12) * pose.facing;
  const neckY = hipY - Math.cos(lean) * 12;
  const shoulderX = neckX - Math.sin(lean) * 2 * pose.facing;
  const shoulderY = neckY + Math.cos(lean) * 2;

  const drawLimb = (name, pivotX, pivotY, topOffset, angle, image, extra) =>
    drawRotated(target, pivotX, pivotY, angle, () => {
      if (extra) extra();
      drawSkinPart(target, name, side, 0, topOffset, SKIN_SCALE, image);
    });

  const aiming = isPullingBow() ? Math.PI / 2 - pose.lookAngle : 0; // both arms
  drawLimb(`${far}Arm`, shoulderX, shoulderY, -2, aiming || step + breathing, darkSkin);
  if (pose.crouch === 0) {
    drawLimb(`${far}Leg`, 0, 20, 0, -step, darkSkin);
    drawLimb(`${near}Leg`, 0, 20, 0, step);
  } else {
    const farThigh = farBend.thigh * pose.crouch - step;
    const nearThigh = nearBend.thigh * pose.crouch + step;
    drawBentLeg(target, `${far}Leg`, side, hipX, hipY, farThigh, farBend.shin * pose.crouch - step, darkSkin);
    drawBentLeg(target, `${near}Leg`, side, hipX, hipY, nearThigh, nearBend.shin * pose.crouch + step, skinImage);
  }
  drawLimb("body", neckX, neckY, 0, -lean);
  drawLimb("head", neckX, neckY + pose.crouch * 1.5, -8, -pose.lookAngle);

  // Eating brings the food up to the mouth
  const eating = isEating() ? 1.5 + Math.sin(hunger.eatSteps * 0.6) * 0.12 : 0;
  const armAngle = eating || aiming || -step * 0.8 - breathing + holding + swing;
  drawLimb(`${near}Arm`, shoulderX, shoulderY, -2, armAngle, skinImage, () => drawHeldItem(target));
  target.restore();
}

// Front view for the inventory
function drawPlayerPreview() {
  const preview = document.getElementById("playerPreview");
  if (!preview) return;
  const target = preview.getContext("2d");
  target.imageSmoothingEnabled = false;
  target.clearRect(0, 0, preview.width, preview.height);

  if (settings.lowLagMode || !isSkinReady()) {
    drawBlockyPlayer(target, 16, 6, 20, 60);
    return;
  }

  target.save();
  target.translate(preview.width / 2, 4);
  const parts = [["rightLeg", -2, 20], ["leftLeg", 2, 20], ["body", 0, 8], ["rightArm", -6, 8], ["leftArm", 6, 8], ["head", 0, 0]];
  for (const [name, x, y] of parts) drawSkinPart(target, name, "front", x, y, 2);
  target.restore();
}
