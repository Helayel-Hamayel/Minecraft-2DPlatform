// Draws the animals and monsters from their Minecraft textures (game.html). Loaded after mobs.js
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

// The wool is a second texture around it, and the face looks out
const SHEEP_BODY = { from: [28, 14], size: [6, 16], at: [-8, 4], turned: true };
const SHEEP_LEGS = { y: 10, back: -7, front: 5, from: [0, 20], size: [4, 12] };
const SHEEP_WOOL = {
  body: { ...SHEEP_BODY, grow: 1.75 },
  head: { from: [0, 6], size: [6, 6], at: [-2, -4], grow: 0.6 },
  legs: { ...SHEEP_LEGS, size: [4, 6], grow: 0.5 },
};

const MOB_MODELS = {
  sheep: { body: [SHEEP_BODY], neck: [8, 4], head: [{ from: [0, 8], size: [8, 6], at: [-2, -4] }], legs: SHEEP_LEGS, wool: SHEEP_WOOL },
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
const MOB_CLIMATES = ["temperate", "warm", "cold"];

// Monsters and sheep look the same everywhere
function getMobLook({ kind, climate }) {
  return MOB_TYPES[kind].isMonster || MOB_MODELS[kind] ? kind : `${kind}_${climate}`;
}

const mobImages = {};
for (const kind of Object.keys(MOB_TYPES)) {
  for (const look of new Set(MOB_CLIMATES.map((climate) => getMobLook({ kind, climate })))) {
    const image = getPicture(`${MOB_TYPES[kind].isMonster ? "monsters" : "mobs"}/${look}.png`);
    mobImages[look] = { image, dark: createDarkCopy(image) };
  }
}
const woolImage = getPicture("mobs/sheep_wool.png");
const woolImages = { image: woolImage, dark: createDarkCopy(woolImage) };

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

function drawMobLeg(target, image, { y, from, size, grow }, x, angle) {
  target.save();
  target.translate(x, y);
  target.rotate(angle);
  drawMobPart(target, image, { from, size, at: [-size[0] / 2, 0], grow });
  target.restore();
}

// The far legs swing against the near ones
function drawMobModel(target, mob, { image, dark }) {
  const { body, neck, head, legs, wool } = MOB_MODELS[getMobLook(mob)];
  const hasWool = wool && !mob.isSheared && isPictureReady(woolImages.image);
  const swing = Math.cos(mob.walkCycle) * mob.walkAmount * 0.45;

  const drawLeg = (picture, woolPicture, x, angle) => {
    drawMobLeg(target, picture, legs, x, angle);
    if (hasWool) drawMobLeg(target, woolPicture, wool.legs, x, angle);
  };
  drawLeg(dark, woolImages.dark, legs.back, -swing);
  drawLeg(dark, woolImages.dark, legs.front, swing);
  drawLeg(image, woolImages.image, legs.back, swing);
  drawLeg(image, woolImages.image, legs.front, -swing);
  for (const part of body) drawMobPart(target, image, part);
  if (hasWool) drawMobPart(target, woolImages.image, wool.body);

  target.save();
  target.translate(neck[0], neck[1] + getGrazing(mob) * 8);
  target.rotate(mob.lookAngle);
  for (const part of head) drawMobPart(target, image, part);
  if (hasWool) drawMobPart(target, woolImages.image, wool.head);
  target.restore();
}

// Zombies are built like the player (skin.js), with both arms stretched out.
// They lift them higher when they are after you
function drawZombie(target, mob, { image, dark }) {
  const step = Math.cos(mob.walkCycle * 0.6) * mob.walkAmount * 0.6;
  const swing = Math.sin((mob.swing / SWING_STEPS) * Math.PI) * 0.7;
  const arms = (mob.huntTimer > 0 ? 1.75 : 1.4) - swing;
  const drawLimb = (name, y, topOffset, angle, picture) => {
    target.save();
    target.translate(0, y);
    target.rotate(-angle);
    drawSkinPart(target, name, "right", 0, topOffset, 1, picture);
    target.restore();
  };

  drawLimb("rightArm", 10, -2, arms - 0.12, dark);
  drawLimb("rightLeg", 20, 0, -step, dark);
  drawLimb("rightLeg", 20, 0, step, image);
  drawLimb("body", 8, 0, 0, image);
  drawLimb("head", 8, -8, -mob.lookAngle, image);
  drawLimb("rightArm", 10, -2, arms, image);
}

// Thin arms and legs, and you can look through the ribs
function drawSkeleton(target, mob, { image, dark }) {
  const step = Math.cos(mob.walkCycle * 0.6) * mob.walkAmount * 0.6;
  const isAiming = mob.pullSteps > 0;
  const arms = isAiming ? Math.PI / 2 - mob.lookAngle : 0.35 + step * 0.5;
  const drawBone = (y, angle, from, size, at, picture, extra) => {
    target.save();
    target.translate(0, y);
    target.rotate(-angle);
    if (extra) extra();
    drawMobPart(target, picture, { from, size, at });
    target.restore();
  };
  const holdBow = () => {
    target.translate(0, 9);
    target.rotate(isAiming ? Math.PI / 2 : 0.3);
    drawBow(target, isAiming ? mob.pullSteps : 0, 15);
    target.rotate(isAiming ? -Math.PI / 2 : -0.3);
    target.translate(0, -9);
  };

  drawBone(10, arms, [40, 18], [2, 12], [-1, -2], dark);
  drawBone(20, -step, [0, 18], [2, 12], [-1, 0], dark);
  drawBone(20, step, [0, 18], [2, 12], [-1, 0], image);
  drawBone(8, 0, [35, 20], [2, 12], [-2, 0], dark); // spine
  drawBone(8, 0, [16, 20], [4, 12], [-2, 0], image);
  drawBone(8, -mob.lookAngle, [0, 8], [8, 8], [-4, -8], image);
  drawBone(10, arms, [40, 18], [2, 12], [-1, -2], image, holdBow);
}

// No arms, but four short legs. Gets thicker right before it explodes
function drawCreeper(target, mob, { image, dark }) {
  const step = Math.cos(mob.walkCycle * 0.8) * mob.walkAmount * 0.6;
  const swell = 1 + (mob.fuse / FUSE_STEPS) ** 4 * 0.35;
  target.translate(0, 26);
  target.scale(swell, 1 + (swell - 1) * 0.3);
  target.translate(0, -26);

  const leg = { y: 20, from: [0, 20], size: [4, 6] };
  drawMobLeg(target, dark, leg, -4, -step);
  drawMobLeg(target, dark, leg, 4, step);
  drawMobLeg(target, image, leg, -4, step);
  drawMobLeg(target, image, leg, 4, -step);
  drawMobPart(target, image, { from: [16, 20], size: [4, 12], at: [-2, 8] });
  target.translate(0, 8);
  target.rotate(mob.lookAngle);
  drawMobPart(target, image, { from: [0, 8], size: [8, 8], at: [-4, -8] });
}

const MONSTER_DRAWERS = { zombie: drawZombie, skeleton: drawSkeleton, creeper: drawCreeper };

// The small monster inside a spawner, turning around while the player is close
function drawSpawnerMob(x, y, target) {
  const spawner = spawners.get(`${x / BLOCK_SIZE},${y / BLOCK_SIZE}`);
  const kind = spawner ? spawner.kind : "zombie";
  const pictures = mobImages[kind];
  if (settings.lowLagMode || !isPictureReady(pictures.image)) return;
  const isClose = Math.hypot(x - player.x, y - player.y) < SPAWNER_RANGE;
  const turn = isClose ? Math.cos(pose.age * 0.08) : 1;
  target.save();
  target.imageSmoothingEnabled = false;
  target.translate(x + BLOCK_SIZE / 2, y + 4);
  target.scale(turn * 0.75, 0.75);
  MONSTER_DRAWERS[kind](target, { walkCycle: 0, walkAmount: 0, swing: 0, huntTimer: 0, lookAngle: 0, pullSteps: 0, fuse: 0 }, pictures);
  target.restore();
}

// Colored boxes, for flat color mode and in case the texture is missing
const MOB_COLORS = { pig: ["#f0a5a2", "#d97f7c"], cow: ["#443626", "#b0b0b0"], sheep: ["#e9ecec", "#c49a7c"], zombie: ["#4c7a35", "#00a3a3", "#463ba4"], skeleton: ["#c9c9c9", "#a5a5a5", "#b8b8b8"], creeper: ["#4fc23f", "#3f9e33", "#4fc23f"] };

function drawBlockyMob(target, mob) {
  if (isMonster(mob)) {
    const part = mob.height / MOB_SCALE / 3;
    MOB_COLORS[mob.kind].forEach((partColor, i) => {
      target.fillStyle = partColor;
      target.fillRect(-4, i * part, 8, part);
    });
    if (mob.kind === "creeper") return; // no arms
    target.fillStyle = MOB_COLORS[mob.kind][0];
    target.fillRect(0, 9, 12, 3);
    return;
  }

  const [color, detail] = MOB_COLORS[mob.kind];
  const height = mob.height / MOB_SCALE;
  target.fillStyle = mob.isSheared ? detail : color;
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
mobCanvas.height = 96 + MOB_MARGIN * 2;

function drawMob(mob, blend) {
  const centerX = Math.floor(mob.previousX + (mob.x - mob.previousX) * blend + mob.width / 2);
  const top = Math.floor(mob.previousY + (mob.y - mob.previousY) * blend);
  if (centerX + mobCanvas.width < camera.x || centerX - mobCanvas.width > camera.x + camera.width) return;

  mobCtx.clearRect(0, 0, mobCanvas.width, mobCanvas.height);
  mobCtx.save();
  mobCtx.imageSmoothingEnabled = false;
  mobCtx.translate(mobCanvas.width / 2, MOB_MARGIN);
  mobCtx.scale(mob.facing * MOB_SCALE, MOB_SCALE);
  const pictures = mobImages[getMobLook(mob)];
  if (settings.lowLagMode || !isPictureReady(pictures.image)) drawBlockyMob(mobCtx, mob);
  else if (isMonster(mob)) MONSTER_DRAWERS[mob.kind](mobCtx, mob, pictures);
  else drawMobModel(mobCtx, mob, pictures);
  mobCtx.restore();

  const left = centerX - mobCanvas.width / 2;
  drawWaterOver(mobCtx, left, top - MOB_MARGIN);
  if (mob.hurtTimer > 0 || mob.isDead) drawTint(mobCtx, HURT_COLOR);
  else if (Math.floor((mob.fuse / FUSE_STEPS) * 10) % 2 === 1) drawTint(mobCtx, "rgba(255, 255, 255, 0.55)");

  if (!mob.isDead) {
    ctx.drawImage(mobCanvas, left, top - MOB_MARGIN);
    return;
  }
  drawTippedOver(mobCanvas, centerX, top + mob.height, mob.height + MOB_MARGIN, mob.deadSteps);
}

// In places you have left, monsters are out of sight
function isMonsterVisible(mob) {
  const col = Math.floor((mob.x + mob.width / 2) / BLOCK_SIZE);
  const row = Math.floor((mob.y + mob.height / 2) / BLOCK_SIZE);
  return isInsideWorld(col, row) && fogState[col][row] === VISIBLE;
}

function drawMobs(blend) {
  for (const mob of mobs) {
    if (!isMonster(mob) || isMonsterVisible(mob)) drawMob(mob, blend);
  }
}
