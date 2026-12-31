// Chests and furnaces: blocks that hold items (game.html). Loaded after crafting.js

const CHEST_SLOTS = 27;

// Furnace slots, as positions in its own list
const FURNACE_INPUT = 0;
const FURNACE_FUEL = 1;
const FURNACE_OUTPUT = 2;
const SMELT_STEPS = 10 * 60; // 10 seconds per item

// What each item turns into. How long fuel burns is in items.js
const SMELTING = {
  iron: "iron_ingot",
  sand: "glass",
  cobblestone: "stone",
  wood: "charcoal",
  spruce_log: "charcoal",
  porkchop: "cooked_porkchop",
  beef: "cooked_beef",
  mutton: "cooked_mutton",
};

// Contents of every placed chest and furnace, by position in the world
const containers = new Map();

function containerKey(col, row) {
  return `${col},${row}`;
}

function getContainer(col, row) {
  return containers.get(containerKey(col, row));
}

function createContainer(kind, col, row) {
  const container = { kind, col, row };
  if (kind === "chest") {
    container.slots = Array(CHEST_SLOTS).fill(null);
  } else {
    container.slots = Array(3).fill(null);
    container.burnLeft = 0; // steps of fire left
    container.burnTotal = 0; // how long the current fuel lasts
    container.cooked = 0; // steps the current item has been cooking
    container.cookingId = null;
  }
  containers.set(containerKey(col, row), container);
}

// Everything inside falls out when the block breaks
function spillContainer(col, row) {
  const container = getContainer(col, row);
  if (!container) return;
  for (const item of container.slots) {
    if (item) dropFromBlock(item, col, row);
  }
  containers.delete(containerKey(col, row));
}

function useContainer({ col, row }) {
  const container = getContainer(col, row);
  if (!container) return;
  if (container.isTreasure) noteTreasure();
  toggleInventory(true, container.kind, container);
}

//--------------------------------------------
// Which slots accept what
function isFuel(item) {
  return Boolean(ITEMS[item.id].fuel);
}

function canPlaceInSlot(index, item) {
  if (index < CONTAINER_FIRST || !openContainer || openContainer.kind !== "furnace") return true;
  const slot = index - CONTAINER_FIRST;
  if (slot === FURNACE_OUTPUT) return false;
  return slot !== FURNACE_FUEL || isFuel(item);
}

// Shift + click from the inventory into the open chest or furnace.
// Returns whatever didn't fit, or undefined if it doesn't belong in there
function storeInContainer(item) {
  if (openContainer.kind === "chest") {
    return storeStack(item, CONTAINER_FIRST, CONTAINER_FIRST + CHEST_SLOTS - 1);
  }
  const input = CONTAINER_FIRST + FURNACE_INPUT;
  const fuel = CONTAINER_FIRST + FURNACE_FUEL;
  if (SMELTING[item.id]) return storeStack(item, input, input);
  if (isFuel(item)) return storeStack(item, fuel, fuel);
  return undefined;
}

//--------------------------------------------
// Smelting. Runs for every furnace, also while its screen is closed
function getSmeltResult({ slots }) {
  const input = slots[FURNACE_INPUT];
  const output = slots[FURNACE_OUTPUT];
  const resultId = input && SMELTING[input.id];
  if (!resultId) return null;
  if (output && (output.id !== resultId || output.count >= MAX_STACK)) return null;
  return resultId;
}

function takeOneFromSlot(container, slot) {
  const item = container.slots[slot];
  item.count--;
  if (item.count === 0) container.slots[slot] = null;
}

function finishSmelting(furnace, resultId) {
  const output = furnace.slots[FURNACE_OUTPUT];
  if (output) output.count++;
  else furnace.slots[FURNACE_OUTPUT] = createItem(resultId);
  takeOneFromSlot(furnace, FURNACE_INPUT);
  furnace.cooked = 0;
}

function updateFurnace(furnace) {
  const { slots } = furnace;
  let hasChanged = false;

  // Swapping the item starts the cooking over
  const inputId = slots[FURNACE_INPUT] ? slots[FURNACE_INPUT].id : null;
  if (inputId !== furnace.cookingId) {
    furnace.cookingId = inputId;
    furnace.cooked = 0;
  }

  const resultId = getSmeltResult(furnace);
  if (furnace.burnLeft > 0) furnace.burnLeft--;

  // Only light new fuel when there is something to smelt
  if (furnace.burnLeft === 0 && resultId && slots[FURNACE_FUEL]) {
    furnace.burnTotal = ITEMS[slots[FURNACE_FUEL].id].fuel * 60;
    furnace.burnLeft = furnace.burnTotal;
    takeOneFromSlot(furnace, FURNACE_FUEL);
    hasChanged = true;
  }

  const isLit = furnace.burnLeft > 0;
  if (isLit && resultId) {
    furnace.cooked++;
    if (furnace.cooked >= SMELT_STEPS) {
      finishSmelting(furnace, resultId);
      hasChanged = true;
    }
  } else {
    furnace.cooked = isLit ? 0 : Math.max(0, furnace.cooked - 2); // cools down
  }

  world[furnace.col][furnace.row] = isLit ? BLOCKS.FURNACE_LIT : BLOCKS.FURNACE;
  return hasChanged;
}

function updateContainers() {
  for (const container of containers.values()) {
    if (container.kind !== "furnace") continue;
    const hasChanged = updateFurnace(container);
    if (container !== openContainer) continue;
    if (hasChanged) updateInventoryScreen();
    renderFurnaceProgress();
  }
}

//--------------------------------------------
// Drawing the open chest or furnace
function renderContainer() {
  if (!openContainer) return;

  if (openContainer.kind === "chest") {
    document.querySelectorAll(".chest-row").forEach((row, i) => {
      renderRow(row, CONTAINER_FIRST + i * HOTBAR_SIZE);
    });
    return;
  }

  ["furnaceInput", "furnaceFuel", "furnaceOutput"].forEach((id, slot) => {
    document.getElementById(id).replaceChildren(createSlot(CONTAINER_FIRST + slot));
  });
  renderFurnaceProgress();
}

// The flame burns down with the fuel, and the arrow fills up as the item cooks
function renderFurnaceProgress() {
  const { burnLeft, burnTotal, cooked } = openContainer;
  const flame = burnTotal > 0 ? Math.ceil((burnLeft / burnTotal) * 14) : 0;
  const arrow = Math.floor((cooked / SMELT_STEPS) * 24);
  document.getElementById("furnaceFlame").style.clipPath = `inset(${14 - flame}px 0 0 0)`;
  document.getElementById("furnaceArrow").style.clipPath = `inset(0 ${24 - arrow}px 0 0)`;
}
