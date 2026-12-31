// Hunger, eating and healing (game.html). Uses the same numbers as Minecraft

const MAX_FOOD = 20; // two per drumstick
const START_SATURATION = 5;
const MIN_FOOD_TO_SPRINT = 7;
const MIN_FOOD_TO_HEAL = 18;
const EAT_STEPS = 96; // 1.6 seconds
const SICK_STEPS = 30 * 60;
const METER = player.height / 1.8; // Steve is 1.8 meters tall, in pixels

const hunger = {
  food: MAX_FOOD,
  saturation: START_SATURATION, // hidden, runs out before the drumsticks do
  exhaustion: 0, // every 4 of these cost 1 saturation or food
  timer: 0, // steps until the next bit of healing or starving
  eatSteps: 0, // how long the player has been eating
  eatingItem: null,
  sickSteps: 0, // left with food poisoning, which makes you hungrier
};

function resetHunger() {
  hunger.food = MAX_FOOD;
  hunger.saturation = START_SATURATION;
  hunger.exhaustion = 0;
  hunger.timer = 0;
  hunger.sickSteps = 0;
  stopEating();
}

//--------------------------------------------
// Getting hungry
function addExhaustion(amount) {
  hunger.exhaustion = Math.min(40, hunger.exhaustion + amount);
}

function canSprint() {
  return hunger.food >= MIN_FOOD_TO_SPRINT && !isEating() && !isPullingBow();
}

function isSprinting() {
  return Boolean(keys["ShiftLeft"] || keys["ShiftRight"]) && canSprint() && !(isCrouched() && player.grounded);
}

function updateExhaustion() {
  const meters = Math.abs(player.vx) / METER;
  if (isTouchingWater(player.y, player.y + player.height)) addExhaustion(meters * 0.01);
  else if (isSprinting()) addExhaustion(meters * 0.1);

  if (hunger.sickSteps > 0) {
    hunger.sickSteps--;
    addExhaustion(0.1 / 60);
  }

  if (hunger.exhaustion < 4) return;
  hunger.exhaustion -= 4;
  if (hunger.saturation > 0) hunger.saturation = Math.max(0, hunger.saturation - 1);
  else hunger.food = Math.max(0, hunger.food - 1);
}

//--------------------------------------------
// A full stomach heals, an empty one hurts
function isHealing() {
  return !health.isDead && health.points < MAX_HEALTH && hunger.food >= MIN_FOOD_TO_HEAL;
}

function updateHealing() {
  const isHurt = health.points < MAX_HEALTH;
  const isFull = hunger.food === MAX_FOOD && hunger.saturation > 0;
  hunger.timer++;

  if (isHurt && isFull) {
    if (hunger.timer < 30) return;
    const amount = Math.min(hunger.saturation, 6);
    healPlayer(amount / 6);
    addExhaustion(amount);
  } else if (isHurt && hunger.food >= MIN_FOOD_TO_HEAL) {
    if (hunger.timer < 240) return;
    healPlayer(1);
    addExhaustion(6);
  } else if (hunger.food === 0) {
    if (hunger.timer < 240) return;
    // Starving leaves you with half a heart
    if (health.points > 1) hurtPlayer(1, "Steve starved to death");
  }
  hunger.timer = 0;
}

//--------------------------------------------
// Eating: hold right click with food in your hand
function isEating() {
  return hunger.eatSteps > 0;
}

function stopEating() {
  hunger.eatSteps = 0;
  hunger.eatingItem = null;
}

// Chests, furnaces and crafting tables open instead, like in Minecraft
function isUsingBlock() {
  const target = getMouseBlock();
  return Boolean(target && target.inReach && target.type.use);
}

function updateEating() {
  const item = getActiveItem();
  const type = item && ITEMS[item.id];
  const food = type && type.food;
  const canEat = food && hunger.food < MAX_FOOD && mouse.isRightClicked && !mouse.isLeftClicked;
  if (!canEat || (!isEating() && isUsingBlock())) {
    stopEating();
    return;
  }

  // Switching to other food starts over
  if (hunger.eatingItem !== item) {
    hunger.eatingItem = item;
    hunger.eatSteps = 0;
  }
  hunger.eatSteps++;
  if (hunger.eatSteps % 12 === 0) spawnCrumbs(item);
  if (hunger.eatSteps < EAT_STEPS) return;

  hunger.food = Math.min(MAX_FOOD, hunger.food + food.points);
  hunger.saturation = Math.min(hunger.food, hunger.saturation + food.saturation);
  if (food.sickChance && Math.random() < food.sickChance) hunger.sickSteps = SICK_STEPS;
  noteMeal(item.id);
  useActiveItem();
  stopEating();
}

function spawnCrumbs(item) {
  const image = getPicture(item.icon);
  const x = player.x + player.width / 2 + pose.facing * 12;
  for (let i = 0; i < 4; i++) {
    spawnParticle({ image }, x, player.y + 20, pose.facing * Math.random(), -Math.random() * 2);
  }
}

function updateHunger() {
  updateExhaustion();
  updateHealing();
  updateEating();
}
