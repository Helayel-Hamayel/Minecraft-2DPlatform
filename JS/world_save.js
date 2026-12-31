// Packs the world into something small enough to save, and back (game.html).
// Loaded right before game.js. The list of worlds is in saves.js

const SAVE_VERSION = 1;
const AUTOSAVE_STEPS = 30 * 60; // every 30 seconds, and also when pausing or leaving

// Columns that were saved before. The ones you haven't come close to since then stay packed
let savedColumns = {};
let autosaveTimer = 0;

//--------------------------------------------
// Long lists with many of the same in a row: [0, 0, 0, 5] turns into "0.3,5"
function packRuns(list) {
  const runs = [];
  for (let start = 0, i = 1; i <= list.length; i++) {
    if (i < list.length && list[i] === list[start]) continue;
    runs.push(i - start === 1 ? `${list[start]}` : `${list[start]}.${i - start}`);
    start = i;
  }
  return runs.join();
}

function unpackRuns(text) {
  const list = [];
  for (const run of text.split(",")) {
    const [value, count = "1"] = run.split(".");
    for (let i = 0; i < Number(count); i++) list.push(Number(value));
  }
  return list;
}

//--------------------------------------------
// Items
function packItem(item) {
  if (!item) return 0;
  const { id, count, durability, mapId } = item;
  return { id, count, ...(durability !== null && { durability }), ...(mapId !== null && { mapId }) };
}

function unpackItem(packed) {
  if (!packed || !ITEMS[packed.id]) return null;
  const item = createItem(packed.id, packed.count);
  if (packed.durability !== undefined) item.durability = packed.durability;
  if (packed.mapId !== undefined) item.mapId = packed.mapId;
  return item;
}

//--------------------------------------------
// Columns: the blocks, what you have seen, where the ground started, and built walls
function packColumn(col) {
  const seen = Array.from(fogState[col], (state) => (state === HIDDEN ? 0 : 1));
  return [packRuns(world[col]), packRuns(seen), wallTopRows[col], builtWalls[col]];
}

// For a column that was just made. Returns false if it's new land
function unpackColumn(col) {
  const saved = savedColumns[col];
  if (!saved) return false;
  const [blocks, seen, wallTop, walls] = saved;
  world[col] = unpackRuns(blocks);
  unpackRuns(seen).forEach((isSeen, row) => {
    if (isSeen) fogState[col][row] = EXPLORED;
  });
  wallTopRows[col] = wallTop;
  builtWalls[col] = { ...walls };
  addSpawners(col);
  return true;
}

//--------------------------------------------
// Everything together
function packWorld() {
  for (const col of Object.keys(world)) savedColumns[col] = packColumn(col);

  const { x, y, height } = player;
  const { points, air, isDead } = health;
  const { food, saturation, exhaustion, sickSteps } = hunger;
  return {
    version: SAVE_VERSION,
    ticks: worldTime.ticks,
    columns: savedColumns,
    sections: [...spawnedSections],
    player: { x, y: y + height - STAND_HEIGHT, points, air, isDead, food, saturation, exhaustion, sickSteps, slot: activeSlotIndex },
    spawnPoint: { ...spawnPoint },
    homeBed,
    inventory: [...inventory, heldItem].map(packItem),
    containers: [...containers.values()].map((container) => ({ ...container, slots: container.slots.map(packItem) })),
    mobs: mobs.filter((mob) => !mob.isDead).map(({ kind, x: mobX, y: mobY, width, height: mobHeight, health: mobHealth, facing, isSheared, climate }) => (
      { kind, x: Math.round(mobX + width / 2), y: Math.round(mobY + mobHeight), health: mobHealth, facing, isSheared, climate }
    )),
    drops: drops.map((drop) => ({ item: packItem(drop.item), x: Math.round(drop.x), y: Math.round(drop.y), age: drop.age })),
    falling: fallingBlocks.map(({ id, col, y: blockY }) => ({ id, col, y: blockY })),
    advancements,
    maps: maps.map(({ firstCol, cells }) => ({ firstCol, cells: packRuns(cells) })),
  };
}

function unpackPlayer(saved) {
  player.x = saved.player.x;
  player.y = saved.player.y;
  health.fallStartY = player.y;
  const { points, air, food, saturation, exhaustion, sickSteps, slot } = saved.player;
  Object.assign(health, { points, air });
  Object.assign(hunger, { food, saturation, exhaustion, sickSteps });
  Object.assign(spawnPoint, saved.spawnPoint);
  homeBed = saved.homeBed;

  const items = saved.inventory.map(unpackItem);
  for (let i = 0; i < inventory.length; i++) inventory[i] = items[i];
  selectSlot(slot);
}

function unpackThings(saved) {
  for (const section of saved.sections) spawnedSections.add(section);
  for (const container of saved.containers) {
    containers.set(containerKey(container.col, container.row), { ...container, slots: container.slots.map(unpackItem) });
  }
  for (const { kind, x, y, ...rest } of saved.mobs) {
    if (MOB_TYPES[kind]) mobs.push(Object.assign(createMob(kind, x, y), rest));
  }
  for (const { item, x, y, age } of saved.drops) {
    const unpacked = unpackItem(item);
    if (!unpacked) continue;
    spawnDrop(unpacked, x + DROP_SIZE / 2, y + DROP_SIZE / 2, 0, 0, 0);
    drops[drops.length - 1].age = age;
  }
  for (const { id, col, y } of saved.falling) fallingBlocks.push({ id, col, y, previousY: y, vy: 0 });
  for (const { firstCol, cells } of saved.maps) restoreMap(firstCol, unpackRuns(cells));
}

//--------------------------------------------
// Returns false for a new world
function loadGame() {
  const saved = currentWorld.id && readStorage(WORLD_KEY + currentWorld.id);
  if (!saved) return false;

  worldTime.ticks = saved.ticks;
  Object.assign(advancements, saved.advancements);
  savedColumns = saved.columns;
  unpackPlayer(saved);
  unpackThings(saved);
  loadColumnsAround(getPlayerCol());
  // Saved while crouching in a small gap
  if (checkCollision(player.x, player.y)) {
    player.height = CROUCH_HEIGHT;
    player.y += STAND_HEIGHT - CROUCH_HEIGHT;
  }

  // The item that was on the mouse, and what was left in the crafting grid
  const loose = [unpackItem(saved.inventory[inventory.length]), ...inventory.splice(CRAFT_FIRST, CRAFT_SLOTS, ...Array(CRAFT_SLOTS).fill(null))];
  for (const item of loose) {
    const leftover = item && addItem(item);
    if (leftover) spawnDrop(leftover, player.x, player.y, 0, 0, 0);
  }
  if (saved.player.isDead) respawnPlayer();
  renderSlots();
  return true;
}

function saveGame() {
  if (!currentWorld || !currentWorld.id) return;
  autosaveTimer = 0;
  const isSaved = writeStorage(WORLD_KEY + currentWorld.id, packWorld());
  updateWorldInfo(currentWorld.id, { lastPlayed: Date.now(), ticks: worldTime.ticks, lastBiome: getBiome(getPlayerCol()).name });
  if (!isSaved) showMessage("This world could not be saved, the browser is out of space");
}

function updateAutosave() {
  autosaveTimer++;
  if (autosaveTimer >= AUTOSAVE_STEPS) saveGame();
}

// Closing the tab, going to another page, or switching apps on a phone
window.addEventListener("pagehide", saveGame);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveGame();
});
