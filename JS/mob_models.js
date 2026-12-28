// Draws the animals from their Minecraft textures (game.html). Loaded after mobs.js
//
// In Minecraft they are 3D models, so each one is put together from the side of every part.
// Everything is in texture pixels, for an animal that looks to the right.
//
// from   : [x, y] in the texture
// size   : [width, height] in the texture
// at     : [x, y] of the top left corner. x is from the middle of the animal, or from
//          where the part turns. y is from the top of its back or from where the part turns
// turned : lies on its side in the texture
// grow   : fur, slightly bigger than what is under it

const MOB_SCALE = 3; // same as the player

const PIG_BODY = { from: [28, 16], size: [8, 16], at: [-8, 2], turned: true };
const PIG_HEAD = [
  { from: [0, 8], size: [8, 8], at: [0, -4] },
  { from: [16, 17], size: [1, 3], at: [8, 0] }, // snout
];
const PIG_LEGS = { y: 10, back: -7, front: 5, from: [0, 20], size: [4, 6] };

const COW_BODY = { from: [18, 14], size: [10, 18], at: [-10, 2], turned: true };
const COW_UDDER = { from: [52, 1], size: [1, 6], at: [-10, 12], turned: true };
const COW_FACE = { from: [0, 6], size: [6, 8], at: [0, -4] };
const COW_LEGS = { y: 12, back: -7, front: 6, from: [0, 20], size: [4, 12] };

const MOB_MODELS = {
  pig_temperate: { body: [PIG_BODY], neck: [6, 4], head: PIG_HEAD, legs: PIG_LEGS },
  pig_warm: { body: [PIG_BODY], neck: [6, 4], head: PIG_HEAD, legs: PIG_LEGS },
  pig_cold: { body: [PIG_BODY, { ...PIG_BODY, from: [28, 40], grow: 0.5 }], neck: [6, 4], head: PIG_HEAD, legs: PIG_LEGS },
  cow_temperate: {
    body: [COW_BODY, COW_UDDER],
    neck: [8, 4],
    head: [
      COW_FACE,
      { from: [1, 34], size: [1, 3], at: [6, 1] }, // nose
      { from: [22, 1], size: [1, 3], at: [3, -5] }, // horn
    ],
    legs: COW_LEGS,
  },
  cow_warm: {
    body: [COW_BODY, COW_UDDER],
    neck: [8, 4],
    head: [
      COW_FACE,
      { from: [1, 34], size: [1, 3], at: [6, 1] },
      { from: [27, 2], size: [2, 2], at: [3, -3] },
      { from: [39, 2], size: [2, 2], at: [3, -5] },
    ],
    legs: COW_LEGS,
  },
  cow_cold: {
    body: [COW_BODY, COW_UDDER, { ...COW_BODY, from: [20, 42], grow: 0.5 }],
    neck: [8, 4],
    head: [
      COW_FACE,
      { from: [9, 34], size: [1, 3], at: [6, 1] },
      { from: [0, 42], size: [2, 6], at: [2, -4], turned: true },
    ],
    legs: COW_LEGS,
  },
};

// Like in Minecraft, the biome decides how they look
const MOB_CLIMATES = { Meadow: "temperate", Desert: "warm", Snow: "cold" };
const MOB_CLIMATE = MOB_CLIMATES[SELECTED_BIOME] || "temperate";

const mobImages = {};
for (const kind of Object.keys(MOB_TYPES)) {
  const image = getPicture(`mobs/${kind}_${MOB_CLIMATE}.png`);
  mobImages[kind] = { image, dark: createDarkCopy(image) };
}

//--------------------------------------------
// Parts
function drawMobPart(target, image, { from, size, at, turned, grow = 0 }) {
  const [width, height] = size;
  target.save();
  target.translate(at[0], at[1]);
  if (turned) {
    // A quarter turn, so the top of the part in the texture ends up in front
    target.translate(height, 0);
    target.rotate(Math.PI / 2);
  }
  target.drawImage(image, ...from, width, height, -grow, -grow, width + grow * 2, height + grow * 2);
  target.restore();
}

function drawMobLeg(target, image, { y, from, size }, x, angle) {
  target.save();
  target.translate(x, y);
  target.rotate(angle);
  drawMobPart(target, image, { from, size, at: [-size[0] / 2, 0] });
  target.restore();
}

// The far legs swing against the near ones
function drawMobModel(target, mob, { image, dark }) {
  const { body, neck, head, legs } = MOB_MODELS[`${mob.kind}_${MOB_CLIMATE}`];
  const swing = Math.cos(mob.walkCycle) * mob.walkAmount * 0.45;

  drawMobLeg(target, dark, legs, legs.back, -swing);
  drawMobLeg(target, dark, legs, legs.front, swing);
  drawMobLeg(target, image, legs, legs.back, swing);
  drawMobLeg(target, image, legs, legs.front, -swing);
  for (const part of body) drawMobPart(target, image, part);

  target.save();
  target.translate(...neck);
  target.rotate(mob.lookAngle);
  for (const part of head) drawMobPart(target, image, part);
  target.restore();
}

// Colored boxes, for flat color mode and in case the texture is missing
const MOB_COLORS = { pig: ["#f0a5a2", "#d97f7c"], cow: ["#443626", "#b0b0b0"] };

function drawBlockyMob(target, mob) {
  const [color, detail] = MOB_COLORS[mob.kind];
  const height = mob.height / MOB_SCALE;
  target.fillStyle = color;
  target.fillRect(-8, 2, 16, height - 8);
  target.fillRect(-8, height - 6, 4, 6);
  target.fillRect(4, height - 6, 4, 6);
  target.fillRect(6, 0, 8, 8);
  target.fillStyle = detail;
  target.fillRect(12, 3, 3, 3);
}

//--------------------------------------------
// Drawn on a small canvas first, so water and the red flash only cover the animal itself
const MOB_MARGIN = 40;
const mobCanvas = document.createElement("canvas");
const mobCtx = mobCanvas.getContext("2d");
mobCanvas.width = 160;
mobCanvas.height = 72 + MOB_MARGIN * 2;

function drawMob(mob, blend) {
  const centerX = Math.floor(mob.previousX + (mob.x - mob.previousX) * blend + mob.width / 2);
  const top = Math.floor(mob.previousY + (mob.y - mob.previousY) * blend);
  if (centerX + mobCanvas.width < camera.x || centerX - mobCanvas.width > camera.x + camera.width) return;

  mobCtx.clearRect(0, 0, mobCanvas.width, mobCanvas.height);
  mobCtx.save();
  mobCtx.imageSmoothingEnabled = false;
  mobCtx.translate(mobCanvas.width / 2, MOB_MARGIN);
  mobCtx.scale(mob.facing * MOB_SCALE, MOB_SCALE);
  const pictures = mobImages[mob.kind];
  if (settings.lowLagMode || !isPictureReady(pictures.image)) drawBlockyMob(mobCtx, mob);
  else drawMobModel(mobCtx, mob, pictures);
  mobCtx.restore();

  const left = centerX - mobCanvas.width / 2;
  drawWaterOver(mobCtx, left, top - MOB_MARGIN);
  if (mob.hurtTimer > 0 || mob.isDead) drawHurtTint(mobCtx);

  if (!mob.isDead) {
    ctx.drawImage(mobCanvas, left, top - MOB_MARGIN);
    return;
  }
  drawTippedOver(mobCanvas, centerX, top + mob.height, mob.height + MOB_MARGIN, mob.deadSteps);
}

function drawMobs(blend) {
  for (const mob of mobs) drawMob(mob, blend);
}
