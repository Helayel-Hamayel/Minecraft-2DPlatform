// Draws and animates the player from a Minecraft skin (game.html).
// To change how the player looks, replace assets/images/player/skin.png with any 64x64 skin.

const SKIN_SCALE = 3; // 32 skin pixels tall = 96, the height of the player
const skinImage = new Image();
skinImage.src = "assets/images/player/skin.png";

// Darker copy for the far arm and leg, so they don't blend into the near ones
const darkSkin = document.createElement("canvas");
skinImage.addEventListener("load", () => {
  darkSkin.width = skinImage.naturalWidth;
  darkSkin.height = skinImage.naturalHeight;
  const darkCtx = darkSkin.getContext("2d");
  darkCtx.drawImage(skinImage, 0, 0);
  darkCtx.globalCompositeOperation = "source-atop";
  darkCtx.fillStyle = "rgba(0, 0, 0, 0.3)";
  darkCtx.fillRect(0, 0, darkSkin.width, darkSkin.height);
});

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

const pose = {
  facing: 1, // 1 is right, -1 is left
  lookAngle: 0, // head tilt, positive is down
  walkCycle: 0,
  walkAmount: 0, // 0 standing still, 1 walking, more when sprinting
  swing: 0, // steps left in the arm swing
  isSneaking: false,
  age: 0,
};

// Called when mining, placing or throwing something
function swingArm() {
  if (pose.swing === 0) pose.swing = SWING_STEPS;
}

function updatePose() {
  pose.age++;
  if (pose.swing > 0) pose.swing--;

  // Legs move with the distance walked, and slow down smoothly
  const speed = Math.abs(player.vx);
  pose.walkAmount += (Math.min(speed / player.speed, 1.3) - pose.walkAmount) * 0.25;
  pose.walkCycle += speed * 0.055;
  pose.isSneaking = Boolean(player.grounded && (keys["KeyS"] || keys["ArrowDown"]));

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
    target.drawImage(
      image, skinX, skinY, width, part.h,
      (x - width / 2 - grow) * scale, (y - grow) * scale,
      (width + grow * 2) * scale, (part.h + grow * 2) * scale,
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

// Blocks are held as a small cube, everything else like a tool pointing forward and up
function drawHeldItem(target) {
  const item = getActiveItem();
  if (!item) return;
  const icon = getDropIcon(item.iconUrl);
  if (!icon.complete || icon.naturalWidth === 0) return;

  target.save();
  target.translate(0, 9 * SKIN_SCALE); // the hand
  target.scale(pose.facing, 1);
  if (item.blockId !== null) {
    target.drawImage(icon, -3, -6, 18, 18);
  } else {
    // Mirrored along the handle, because icons have the blade on the player's side
    target.translate(-7, -29);
    target.transform(0, -1, -1, 0, 36, 36);
    target.drawImage(icon, 0, 0, 36, 36);
  }
  target.restore();
}

// Side view. x and y are the top middle of the player
function drawSkin(target, x, y) {
  const side = pose.facing === 1 ? "right" : "left";
  const near = side; // the side you see is also the one closest to you
  const far = side === "right" ? "left" : "right";

  const step = Math.cos(pose.walkCycle) * pose.walkAmount * 0.62;
  const breathing = Math.cos(pose.age * 0.05) * 0.04;
  const swingProgress = pose.swing > 0 ? 1 - pose.swing / SWING_STEPS : 0;
  const swing = Math.sin(swingProgress * Math.PI) * 0.95;
  const holding = getActiveItem() ? 0.3 : 0;

  // Sneaking leans the body forward and lowers it, with the legs further back
  const lean = pose.isSneaking ? 0.5 : 0;
  const drop = pose.isSneaking ? 3 : 0;
  const hipX = pose.isSneaking ? -4 * pose.facing : 0;

  target.save();
  target.imageSmoothingEnabled = false;
  target.translate(Math.floor(x), Math.floor(y));

  const drawLimb = (name, pivotX, pivotY, topOffset, angle, image, extra) =>
    drawRotated(target, pivotX, pivotY, angle, () => {
      if (extra) extra();
      drawSkinPart(target, name, side, 0, topOffset, SKIN_SCALE, image);
    });

  drawLimb(`${far}Arm`, 0, 10 + drop, -2, step + breathing + lean * 0.8, darkSkin);
  drawLimb(`${far}Leg`, hipX, 20, 0, -step, darkSkin);
  drawLimb(`${near}Leg`, hipX, 20, 0, step);
  drawLimb("body", 0, 8 + drop, 0, -lean);
  drawLimb("head", 0, 8 + drop, -8, -pose.lookAngle);

  const armAngle = -step * 0.8 - breathing + holding + swing + lean * 0.8;
  drawLimb(`${near}Arm`, 0, 10 + drop, -2, armAngle, skinImage, () => drawHeldItem(target));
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
