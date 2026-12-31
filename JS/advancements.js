// Advancements: what they are, and noticing when you earn one (game.html).
// How the tree and the pop-ups look is in advancement_tree.js

// x and y are the place on the tree, see advancement_tree.js
// kind     : task, goal or challenge. Only changes the frame and the pop-up
// isHidden : shows a hint instead of what to do, until you have it
// progress : optional text about how far you are
const ADVANCEMENTS = {
  // The trunk: making a home
  bare_hands: { name: "Who Needs an Axe?", icon: "blocks/oak_log.png", kind: "task", x: 160, y: 124, text: "Chop down a whole tree with your bare hands" },
  home: { name: "Home Sweet Home", icon: "items/house", kind: "goal", x: 160, y: 90, text: "Sleep through the night in your own house, with walls, a window and a torch" },
  night_shift: { name: "Night Shift", icon: "sky/clock", kind: "challenge", x: 160, y: 56, text: "Stay outside a whole night without sleeping, from dusk till dawn" },
  world_tree: { name: "The World Tree", icon: "items/diamond.png", kind: "challenge", x: 160, y: 20, text: "Earn every other advancement", progress: () => `${countEarned()} / ${ADVANCEMENT_COUNT - 1}` },

  // The night side: monsters
  not_today: { name: "Not Today", icon: "items/gunpowder.png", kind: "task", x: 116, y: 108, text: "Get a creeper to light up, then get away without a scratch" },
  friendly_fire: { name: "Friendly Fire", icon: "mobs/creeper.png", kind: "goal", x: 74, y: 118, text: "Get a creeper to blow up another monster", isHidden: true, hint: "Creepers don't check who else is around..." },
  point_taken: { name: "Point Taken", icon: "blocks/cactus_side.png", kind: "goal", x: 32, y: 104, text: "Let a cactus finish off a monster", isHidden: true, hint: "Some plants bite back." },
  untouchable: { name: "Untouchable", icon: "items/iron_sword.png", kind: "goal", x: 116, y: 70, text: "Kill 5 monsters in a row without getting hurt", progress: () => `${advancements.streak} / ${STREAK_GOAL}` },
  from_above: { name: "Death from Above", icon: "items/feather", kind: "goal", x: 72, y: 76, text: "Land the final blow while falling from 4 blocks or higher" },
  return_to_sender: { name: "Return to Sender", icon: "items/arrow.png", kind: "challenge", x: 34, y: 58, text: "Kill a skeleton with your own arrow from 30 blocks away", isHidden: true, hint: "Beat them at their own game, from much further away." },

  // The day side: going places
  barbecue: { name: "Barbecue", icon: "items/cooked_beef.png", kind: "task", x: 204, y: 108, text: "Eat steak, cooked pork and cooked mutton within one day", progress: () => `${countRecent(advancements.meals)} / 3` },
  florist: { name: "Florist", icon: "blocks/poppy.png", kind: "task", x: 246, y: 118, text: "Carry one of every kind of flower", progress: () => `${countFlowers()} / ${FLOWERS.length}` },
  off_the_map: { name: "Off the Map", icon: "items/map.png", kind: "goal", x: 288, y: 104, text: "Get 1000 blocks away from where you started", progress: () => `${getDistanceFromStart()} / ${FAR_AWAY}` },
  around_the_world: { name: "Around the World", icon: "items/compass_16.png", kind: "challenge", x: 204, y: 70, text: "Visit the meadow, the desert and the snow within one day", progress: () => `${countRecent(advancements.biomes)} / 3` },
  leap_of_faith: { name: "Leap of Faith", icon: "blocks/water.png", kind: "challenge", x: 248, y: 76, text: "Fall 25 blocks and live, thanks to some water", isHidden: true, hint: "It's a long way down. Hope it's deep enough." },

  // The roots: caves
  smash_and_grab: { name: "Smash and Grab", icon: "items/chest_icon", kind: "task", x: 112, y: 172, text: "Open a treasure chest while a monster is after you" },
  lights_out: { name: "Lights Out", icon: "blocks/torch.png", kind: "goal", x: 208, y: 172, text: "Kill a monster in complete darkness" },
  deep_pockets: { name: "Deep Pockets", icon: "blocks/diamond_ore.png", kind: "goal", x: 72, y: 194, text: "Carry 10 diamonds at the same time", progress: () => `${countItem("diamond")} / ${DIAMOND_GOAL}` },
  rock_bottom: { name: "Rock Bottom", icon: "blocks/bedrock.png", kind: "challenge", x: 250, y: 196, text: "Stand on bedrock, then make it back to the surface alive", isHidden: true, hint: "How low can you go? And can you come back?" },
};
const ADVANCEMENT_COUNT = Object.keys(ADVANCEMENTS).length;

const STREAK_GOAL = 5;
const DIAMOND_GOAL = 10;
const FAR_AWAY = 1000; // blocks
const ARROW_GOAL = 30;
const LEAP_GOAL = 25;
const DROP_ATTACK_GOAL = 4;
const COOKED_MEATS = ["cooked_beef", "cooked_porkchop", "cooked_mutton"];
const SHELTER_STEPS = 10 * 60; // how long you can be inside in total and still earn Night Shift
const CREEPER_SCARE = 45; // steps of the fuse, half way

// Everything in here gets saved with the world. done is the time you earned it, by id
const advancements = {
  done: {},
  streak: 0, // monsters killed since the last time you got hurt
  meals: {}, // when you last ate each cooked meat
  biomes: {}, // when you were last in each biome
  hasTouchedBedrock: false,
  night: { isWatching: false, shelterSteps: 0 },
};
let hurtCount = 0;
let bareHandsTree = null; // the tree you are chopping: { col, logs }
let wasDaytime = null;

function countEarned() {
  return Object.keys(advancements.done).filter((id) => id !== "world_tree").length;
}

function earnAdvancement(id) {
  if (advancements.done[id] !== undefined) return;
  advancements.done[id] = Math.floor(worldTime.ticks);
  showAdvancement(id);
  if (countEarned() === ADVANCEMENT_COUNT - 1) earnAdvancement("world_tree");
}

//--------------------------------------------
// Small helpers
function countItem(id) {
  return inventory.reduce((sum, item) => sum + (item && item.id === id ? item.count : 0), 0);
}

function countFlowers() {
  return FLOWERS.filter((blockId) => inventory.some((item) => item && item.blockId === blockId)).length;
}

function getDistanceFromStart() {
  return Math.floor(Math.abs(player.x - spawnPoint.x) / BLOCK_SIZE);
}

// How many of these happened in the last 24 hours of the game
function countRecent(times) {
  return Object.values(times).filter((ticks) => worldTime.ticks - ticks <= DAY_TICKS).length;
}

function isPlayerOutside() {
  const row = Math.floor(player.y / BLOCK_SIZE);
  if (row < 0) return true;
  return hasLight(getPlayerCol(), row) && light.sky[getLightIndex(getPlayerCol(), row)] >= MAX_LIGHT - 2; // a tree is fine
}

//--------------------------------------------
// Told by the rest of the game when something happens
function noteHurt() {
  hurtCount++;
  advancements.streak = 0;
}

function noteDeath() {
  advancements.hasTouchedBedrock = false;
  advancements.night.isWatching = false;
}

// All kills by the player, with a weapon or an arrow
function noteKill(mob, arrow = null) {
  if (!isMonster(mob)) return;
  advancements.streak++;
  if (advancements.streak >= STREAK_GOAL) earnAdvancement("untouchable");

  const col = Math.floor((mob.x + mob.width / 2) / BLOCK_SIZE);
  const isDark = (c, y) => getShownLevel(c, Math.floor(y / BLOCK_SIZE)) === 0;
  if (hasLight(col, 0) && isDark(col, mob.y + mob.height / 2) && isDark(getPlayerCol(), player.y + BLOCK_SIZE)) earnAdvancement("lights_out");

  if (arrow) {
    if (mob.kind === "skeleton" && Math.abs(arrow.x - arrow.startX) >= ARROW_GOAL * BLOCK_SIZE) earnAdvancement("return_to_sender");
    return;
  }
  const fallen = (getStandingY() - health.fallStartY) / BLOCK_SIZE;
  if (!player.grounded && player.vy > 0 && fallen >= DROP_ATTACK_GOAL) earnAdvancement("from_above");
}

// Every log of the same tree has to be broken without a tool
function noteBlockMined({ col, id }, tool) {
  if (id !== BLOCKS.WOOD && id !== BLOCKS.SPRUCE_LOG) return;
  if (tool !== null) {
    bareHandsTree = null;
    return;
  }
  if (!bareHandsTree || bareHandsTree.col !== col) bareHandsTree = { col, logs: 0, hasLeaves: false };
  bareHandsTree.logs++;

  const isOf = (check) => [col - 1, col, col + 1].some((c) => isLoaded(c) && world[c].some(check));
  bareHandsTree.hasLeaves = bareHandsTree.hasLeaves || isOf((block) => Boolean(getBlockType(block).isLeaves));
  const isGone = !world[col].includes(id);
  if (!isGone) return;
  if (bareHandsTree.hasLeaves && bareHandsTree.logs >= 3) earnAdvancement("bare_hands");
  bareHandsTree = null;
}

function noteMeal(id) {
  if (!COOKED_MEATS.includes(id)) return;
  advancements.meals[id] = worldTime.ticks;
  if (countRecent(advancements.meals) === COOKED_MEATS.length) earnAdvancement("barbecue");
}

function noteTreasure() {
  if (mobs.some((mob) => isMonster(mob) && !mob.isDead && mob.huntTimer > 0)) earnAdvancement("smash_and_grab");
}

function noteWaterLanding(blocks) {
  if (blocks >= LEAP_GOAL && !health.isDead) earnAdvancement("leap_of_faith");
}

//--------------------------------------------
// Is the bed in a real house? Fills the room from the bed on, up to the walls.
// It has to be closed, apart from a door
const MAX_ROOM = 200; // blocks
const MAX_DOOR = 4;
const MIN_BUILT_WALLS = 6;

function isInHouse({ col, row }) {
  const seen = new Set([`${col},${row}`]);
  const queue = [[col, row]];
  let walls = 0;
  let windows = 0;
  let openings = 0;
  let hasTorch = false;

  for (const [c, r] of queue) {
    if (getWallBlock(c, r) === null) {
      openings++; // outside, so don't go any further here
      if (openings > MAX_DOOR) return false;
      continue;
    }
    const built = getBuiltWall(c, r);
    if (built !== null) walls++;
    if (built !== null && isOpenBehind(c, r)) windows++;
    if (world[c][r] === BLOCKS.TORCH) hasTorch = true;

    for (const [nextCol, nextRow] of [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]]) {
      const key = `${nextCol},${nextRow}`;
      if (seen.has(key) || !isInsideWorld(nextCol, nextRow)) continue;
      if (isSolidBlock(world[nextCol][nextRow]) || isPlatform(nextCol, nextRow)) continue;
      seen.add(key);
      queue.push([nextCol, nextRow]);
    }
    if (queue.length > MAX_ROOM) return false;
  }
  return walls >= MIN_BUILT_WALLS && windows > 0 && hasTorch;
}

function noteSlept(bed) {
  if (isInHouse(bed)) earnAdvancement("home");
}

//--------------------------------------------
// Things to keep an eye on, every step
function watchCreepers() {
  for (const mob of mobs) {
    if (mob.kind !== "creeper") continue;
    if (mob.fuse > 0) {
      if (!mob.scare) mob.scare = { fuse: 0, hurtCount };
      mob.scare.fuse = Math.max(mob.scare.fuse, mob.fuse);
    } else if (mob.scare) {
      const isSafe = !mob.isDead && !health.isDead && mob.scare.hurtCount === hurtCount;
      if (isSafe && mob.scare.fuse >= CREEPER_SCARE) earnAdvancement("not_today");
      mob.scare = null;
    }
  }
}

// Starts when it gets dark, so half a night doesn't count
function watchNight() {
  const isDay = isDaytime();
  const { night } = advancements;
  if (wasDaytime === true && !isDay) Object.assign(night, { isWatching: true, shelterSteps: 0 });
  if (night.isWatching && isDay) {
    night.isWatching = false;
    if (!health.isDead) earnAdvancement("night_shift");
  } else if (night.isWatching) {
    if (!isPlayerOutside()) night.shelterSteps++;
    if (isSleeping() || night.shelterSteps > SHELTER_STEPS) night.isWatching = false;
  }
  wasDaytime = isDay;
}

function watchPlaces() {
  if (health.isDead) return;
  const feetRow = Math.floor((player.y + player.height + 2) / BLOCK_SIZE);
  const isOnBedrock = [player.x, player.x + player.width].some((x) => {
    const col = Math.floor(x / BLOCK_SIZE);
    return isInsideWorld(col, feetRow) && world[col][feetRow] === BLOCKS.BEDROCK;
  });
  if (player.grounded && isOnBedrock) advancements.hasTouchedBedrock = true;
  if (advancements.hasTouchedBedrock && player.grounded && isPlayerOutside() && feetRow <= SEA_ROW + 2) earnAdvancement("rock_bottom");

  advancements.biomes[getBiome(getPlayerCol()).name] = worldTime.ticks;
  if (countRecent(advancements.biomes) === Object.keys(BIOMES).length) earnAdvancement("around_the_world");
  if (getDistanceFromStart() >= FAR_AWAY) earnAdvancement("off_the_map");
  if (countFlowers() === FLOWERS.length) earnAdvancement("florist");
  if (countItem("diamond") >= DIAMOND_GOAL) earnAdvancement("deep_pockets");
}

function updateAdvancements() {
  watchCreepers();
  watchNight();
  if (worldTickCounter === 0) watchPlaces();
}
