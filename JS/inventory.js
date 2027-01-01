// Inventory and hotbar (game.html). The items themselves are in items.js

const HOTBAR_SIZE = 9;
const BACKPACK_SIZE = 27;
const CRAFT_FIRST = HOTBAR_SIZE + BACKPACK_SIZE; // first slot of the crafting grid
const CRAFT_SLOTS = 9;
const CONTAINER_FIRST = CRAFT_FIRST + CRAFT_SLOTS; // first slot of the open chest or furnace

const SLOT_WIDTH = 20;
const START_OFFSET = -1;

// One list for everything: slots 0-8 are the hotbar, 9-35 are the backpack,
// and 36-44 are the crafting grid (see crafting.js)
const inventory = Array(CRAFT_FIRST + CRAFT_SLOTS).fill(null);
let activeSlotIndex = 0;
let isInventoryOpen = false;
let openContainer = null; // the chest or furnace on screen, see containers.js

// Slots from CONTAINER_FIRST on belong to the open chest or furnace instead of the player
function getSlot(index) {
  if (index < CONTAINER_FIRST) return inventory[index] || null;
  return (openContainer && openContainer.slots[index - CONTAINER_FIRST]) || null;
}

function setSlot(index, item) {
  if (index < CONTAINER_FIRST) inventory[index] = item;
  else openContainer.slots[index - CONTAINER_FIRST] = item;
}

//--------------------------------------------
// Adding and removing items
function getActiveItem() {
  return inventory[activeSlotIndex];
}

// True if at least one of this item fits
function hasRoomFor(newItem) {
  return inventory
    .slice(0, CRAFT_FIRST)
    .some((item) => !item || (item.canStackWith(newItem) && item.count < MAX_STACK));
}

// True if the whole stack fits
function canFitStack(stack) {
  let space = 0;
  for (const item of inventory.slice(0, CRAFT_FIRST)) {
    if (!item) return true;
    if (item.canStackWith(stack)) space += MAX_STACK - item.count;
  }
  return space >= stack.count;
}

// Put a stack anywhere in the inventory. Returns whatever didn't fit, or null.
function addItem(stack) {
  const leftover = storeStack(stack, 0, CRAFT_FIRST - 1);
  renderSlots();
  return leftover;
}

// Uses up one of the selected item
function useActiveItem() {
  const item = getActiveItem();
  if (!item) return;

  item.count--;
  if (item.count <= 0) inventory[activeSlotIndex] = null;
  renderSlots();
}

// Throw one item out of a slot, or the whole stack
function throwFromSlot(index, isWholeStack) {
  const item = getSlot(index);
  if (!item) return;

  throwItem(item.split(isWholeStack ? item.count : 1));
  if (item.count === 0) setSlot(index, null);
  renderSlots();
}

//--------------------------------------------
// Drawing the slots
// Put an item's picture and count inside an element
function drawItem(element, item, count = item.count) {
  const picture = createPictureElement(getItemIcon(item));
  picture.classList.add("item-icon");
  element.appendChild(picture);
  drawDurability(element, item);

  if (count > 1) {
    const countBadge = document.createElement("span");
    countBadge.classList.add("item-count");
    countBadge.innerText = count;
    element.appendChild(countBadge);
  }
}

// Durability bar under a used tool, going from green to red
function drawDurability(element, item) {
  if (item.durability === null) return; // not a tool
  const { durability } = ITEMS[item.id];
  if (item.durability >= durability) return;

  const left = item.durability / durability;
  const bar = document.createElement("section");
  bar.classList.add("durability");
  bar.style.setProperty("--left", `${Math.round(left * 13)}px`);
  bar.style.setProperty("--color", `hsl(${left * 120}, 100%, 50%)`);
  element.appendChild(bar);
}

function createSlot(index) {
  const slotDiv = document.createElement("div");
  slotDiv.classList.add("slot");
  slotDiv.dataset.index = index;
  const item = getShownItem(index);
  if (item) drawItem(slotDiv, item);
  if (isDragging() && drag.slots.includes(index)) slotDiv.classList.add("dragged");
  return slotDiv;
}

// Fill a row with 9 slots, starting from the given inventory index
function renderRow(container, firstIndex) {
  if (!container) return;
  const slots = [];
  for (let i = 0; i < HOTBAR_SIZE; i++) slots.push(createSlot(firstIndex + i));
  container.replaceChildren(...slots);
}

// Hotbar items jump a little when you pick one up, and the name shows for a moment when you
// switch to another one. Both like in Minecraft
const POP_MS = 250;
const ITEM_NAME_MS = 2000;
let hotbarBefore = null; // id and count of every slot the last time it was drawn
const popTimes = Array(HOTBAR_SIZE).fill(-POP_MS);
let shownItemName = "";
let itemNameTimer = null;

function popHotbar(row) {
  const now = performance.now();
  const hotbar = inventory.slice(0, HOTBAR_SIZE).map((item) => (item ? { id: item.id, count: item.count } : { id: null, count: 0 }));
  hotbar.forEach(({ id, count }, i) => {
    const before = hotbarBefore ? hotbarBefore[i] : { id, count };
    if (id && !isInventoryOpen && (id !== before.id || count > before.count)) popTimes[i] = now;
    const age = now - popTimes[i];
    const icon = row.children[i].querySelector(".item-icon");
    if (!icon || age >= POP_MS) return;
    icon.classList.add("popping");
    icon.style.animationDelay = `${-age}ms`; // the slots get redrawn all the time, so it goes on where it was
  });
  hotbarBefore = hotbar;
}

function updateItemName() {
  const item = getActiveItem();
  const name = item ? item.name : "";
  if (name === shownItemName || isInventoryOpen) return;
  shownItemName = name;
  const element = document.getElementById("itemName");
  clearTimeout(itemNameTimer);
  element.classList.toggle("active", name !== "");
  if (!name) return;
  element.innerText = name;
  document.getElementById("message").classList.remove("active"); // same place
  itemNameTimer = setTimeout(() => element.classList.remove("active"), ITEM_NAME_MS);
}

// Each row in game.html says which slot it starts from with data-first-slot
function renderSlots() {
  const hotbarRow = document.getElementById("slots-container");
  renderRow(hotbarRow, 0);
  popHotbar(hotbarRow);
  updateItemName();

  if (!isInventoryOpen) return;
  document.querySelectorAll("#inventoryScreen [data-first-slot]").forEach((row) => {
    renderRow(row, Number(row.dataset.firstSlot));
  });
  renderCrafting();
  renderContainer();
}

function selectSlot(index) {
  activeSlotIndex = index;
  updateItemName();
  const selector = document.getElementById("selector");
  if (selector) selector.style.left = `${START_OFFSET + index * SLOT_WIDTH}px`;
}

//--------------------------------------------
// Moving items around in the inventory screen
// All the same as in Minecraft:
// Left click       : pick up, place, merge or swap a stack
// Right click      : pick up half, or place one
// Left drag        : split the held stack evenly over the slots
// Right drag       : leave one in every slot
// Double click     : collect the same item from everywhere into one stack
// Shift + click    : send a stack to the other part of the screen
// Shift + drag     : send every stack you move over
// Shift + double click : send every stack of that item
// 1-9 over a slot  : swap it with that hotbar slot
// Q over a slot    : throw one, or the whole stack with Ctrl
// Click the result : craft once, or as many as possible with shift
// Click outside    : throw the held stack, or just one with right click
const inventoryScreen = document.getElementById("inventoryScreen");
const itemTooltip = document.getElementById("itemTooltip");
const heldItemElement = document.getElementById("heldItem");

let heldItem = null; // the stack attached to the mouse
const cursor = { x: 0, y: 0 };

// Inventory index of the slot under the mouse, or -1
function getHoveredSlot() {
  const element = document.elementFromPoint(cursor.x, cursor.y);
  const slot = element && element.closest("#inventoryScreen .slot[data-index]");
  return slot ? Number(slot.dataset.index) : -1;
}

// Item under the mouse, including the crafting result
function getHoveredItem() {
  if (isOverCraftingResult()) {
    const recipe = findRecipe();
    return recipe && createItem(recipe.result, recipe.count);
  }
  return getSlot(getHoveredSlot());
}

// Name of the item under the mouse, or what the button does
function getHoveredText() {
  const element = document.elementFromPoint(cursor.x, cursor.y);
  const button = element && element.closest("[data-tip]");
  if (button) return button.dataset.tip;
  const item = getHoveredItem();
  return item ? item.name : "";
}

// Move as much as fits from one stack to another. Returns true if nothing is left.
function mergeStacks(from, into) {
  const moved = Math.min(from.count, MAX_STACK - into.count);
  into.count += moved;
  from.count -= moved;
  return from.count === 0;
}

// Put a whole stack into the given slots, in that order: matching stacks first, then an
// empty slot. Returns whatever didn't fit, or null.
function storeInSlots(stack, slots) {
  for (const index of slots) {
    const item = getSlot(index);
    if (item && item.canStackWith(stack) && mergeStacks(stack, item)) return null;
  }
  for (const index of slots) {
    if (!getSlot(index)) {
      setSlot(index, stack);
      return null;
    }
  }
  return stack;
}

function slotRange(firstIndex, lastIndex) {
  return Array.from({ length: lastIndex - firstIndex + 1 }, (_, i) => firstIndex + i);
}

function storeStack(stack, firstIndex, lastIndex) {
  return storeInSlots(stack, slotRange(firstIndex, lastIndex));
}

const HOTBAR_SLOTS = slotRange(0, HOTBAR_SIZE - 1);
const BACKPACK_SLOTS = slotRange(HOTBAR_SIZE, CRAFT_FIRST - 1);
// Finished items and chests fill the hotbar first, starting on the right
const RIGHT_TO_LEFT = [...BACKPACK_SLOTS, ...HOTBAR_SLOTS].reverse();

// Slots you can only take from, like the furnace result: add it to the held stack if it all fits
function takeIntoHeld(index) {
  const item = getSlot(index);
  if (!item || !item.canStackWith(heldItem) || heldItem.count + item.count > MAX_STACK) return;
  heldItem.count += item.count;
  setSlot(index, null);
}

function leftClickSlot(index) {
  const item = getSlot(index);

  if (heldItem && !canPlaceInSlot(index, heldItem)) {
    takeIntoHeld(index);
  } else if (heldItem && item && heldItem.canStackWith(item)) {
    if (mergeStacks(heldItem, item)) heldItem = null;
  } else {
    // Covers picking up, placing and swapping
    setSlot(index, heldItem);
    heldItem = item;
  }
}

function rightClickSlot(index) {
  const item = getSlot(index);

  if (!heldItem) {
    if (!item) return;
    if (item.count === 1) leftClickSlot(index);
    else heldItem = item.split(Math.ceil(item.count / 2));
    return;
  }

  if (!canPlaceInSlot(index, heldItem)) {
    takeIntoHeld(index);
    return;
  }

  const canPlaceOne = !item || (item.canStackWith(heldItem) && item.count < MAX_STACK);
  if (!canPlaceOne) return;

  if (item) {
    item.count++;
    heldItem.count--;
  } else {
    setSlot(index, heldItem.split(1));
  }
  if (heldItem.count === 0) heldItem = null;
}

function quickMoveSlot(index) {
  const item = getSlot(index);
  if (!item) return;
  setSlot(index, null);

  // Out of the crafting grid, chest or furnace
  if (index >= CRAFT_FIRST) {
    const isIngredient = index < CONTAINER_FIRST || (openContainer.kind === "furnace" && index !== CONTAINER_FIRST + FURNACE_OUTPUT);
    setSlot(index, storeInSlots(item, isIngredient ? [...BACKPACK_SLOTS, ...HOTBAR_SLOTS] : RIGHT_TO_LEFT));
    return;
  }

  // Into the crafting table, as far as there is room
  if (!openContainer && craftingSize === 3) {
    const rest = storeStack(item, CRAFT_FIRST, CONTAINER_FIRST - 1);
    if (!rest) return;
    setSlot(index, storeInSlots(rest, index < HOTBAR_SIZE ? BACKPACK_SLOTS : HOTBAR_SLOTS));
    return;
  }

  // Into the open chest or furnace, or between the hotbar and the backpack
  let leftover = openContainer ? storeInContainer(item) : undefined;
  if (leftover === undefined) {
    const isHotbar = index < HOTBAR_SIZE;
    leftover = isHotbar
      ? storeStack(item, HOTBAR_SIZE, CRAFT_FIRST - 1)
      : storeStack(item, 0, HOTBAR_SIZE - 1);
  }
  setSlot(index, leftover);
}

function throwHeldItem(amount) {
  throwItem(heldItem.split(amount));
  if (heldItem.count === 0) heldItem = null;
  updateInventoryScreen();
}

function isOverCraftingResult() {
  const element = document.elementFromPoint(cursor.x, cursor.y);
  return Boolean(element && element.closest("#craftingResult"));
}

// Q in the inventory. Over the crafting result it crafts once and throws that
function throwHovered(isWholeStack) {
  if (heldItem) return;
  if (isOverCraftingResult()) {
    craftOnce();
    if (heldItem) throwHeldItem(heldItem.count);
  } else {
    throwFromSlot(getHoveredSlot(), isWholeStack);
  }
  updateInventoryScreen();
}

function swapHoveredWithHotbar(hotbarIndex) {
  if (heldItem) return;
  if (isOverCraftingResult() && !inventory[hotbarIndex]) {
    craftOnce();
    inventory[hotbarIndex] = heldItem;
    heldItem = null;
    updateInventoryScreen();
    return;
  }

  const index = getHoveredSlot();
  if (index === -1) return;

  const item = getSlot(index);
  const hotbarItem = inventory[hotbarIndex];
  if (hotbarItem && !canPlaceInSlot(index, hotbarItem)) return;
  setSlot(index, hotbarItem);
  inventory[hotbarIndex] = item;
  updateInventoryScreen();
}

// Redraw the slots, the held item and the tooltip
function updateInventoryScreen() {
  renderSlots();
  updateCursor();
}

function updateCursor() {
  if (heldItemElement) {
    heldItemElement.replaceChildren();
    const count = heldItem ? getShownHeldCount() : 0;
    if (count > 0) drawItem(heldItemElement, heldItem, count);
    heldItemElement.style.left = `${cursor.x}px`;
    heldItemElement.style.top = `${cursor.y}px`;
  }

  if (itemTooltip) {
    const text = isInventoryOpen && !heldItem ? getHoveredText() : "";
    itemTooltip.style.display = text ? "block" : "none";
    itemTooltip.innerText = text;
    // Keep it on screen when the mouse is near the right edge
    const maxLeft = window.innerWidth - itemTooltip.offsetWidth - 8;
    itemTooltip.style.left = `${Math.min(cursor.x + 20, maxLeft)}px`;
    itemTooltip.style.top = `${cursor.y - 40}px`;
  }
}

//--------------------------------------------
// Dragging a held stack over slots: left button splits it evenly, right button leaves one in each
let drag = null; // { button, slots } while a mouse button is down with a stack in hand

function canDragInto(index) {
  const item = getSlot(index);
  const hasRoom = !item || (item.canStackWith(heldItem) && item.count < MAX_STACK);
  return hasRoom && canPlaceInSlot(index, heldItem);
}

function addSlotToDrag(index) {
  if (index === -1 || drag.slots.includes(index) || heldItem.count <= drag.slots.length) return false;
  if (!canDragInto(index)) return false;
  drag.slots.push(index);
  return true;
}

// One slot is just a click, it only becomes a drag from the second one on
function isDragging() {
  return drag !== null && heldItem !== null && drag.slots.length > 1;
}

// How many items this slot gets when the button is released
function getDragShare(index) {
  const share = drag.button === 0 ? Math.floor(heldItem.count / drag.slots.length) : 1;
  const item = getSlot(index);
  return Math.min(share, MAX_STACK - (item ? item.count : 0));
}

function finishDrag() {
  const shares = drag.slots.map((index) => [index, getDragShare(index)]);
  for (const [index, share] of shares) {
    const item = getSlot(index);
    const part = heldItem.split(share);
    if (item) item.count += part.count;
    else setSlot(index, part);
  }
  if (heldItem.count === 0) heldItem = null;
}

// What a slot shows. While dragging, that is what it is about to have
function getShownItem(index) {
  const item = getSlot(index);
  if (!isDragging() || !drag.slots.includes(index)) return item;
  const shown = new Item(heldItem.id, heldItem.name, heldItem.icon, heldItem.blockId, heldItem.isStackable);
  shown.count = (item ? item.count : 0) + getDragShare(index);
  return shown;
}

function getShownHeldCount() {
  if (!isDragging()) return heldItem.count;
  return heldItem.count - drag.slots.reduce((sum, index) => sum + getDragShare(index), 0);
}

//--------------------------------------------
// Double click
const DOUBLE_CLICK_MS = 250;
const lastClick = { index: -1, time: 0, movedId: null };

// Two quick left clicks on the same slot
function isDoubleClick(index, time) {
  const isDouble = lastClick.index === index && time - lastClick.time < DOUBLE_CLICK_MS;
  lastClick.index = isDouble ? -1 : index; // a third click starts over
  lastClick.time = time;
  return isDouble;
}

// Every slot on screen that holds items
function getOpenSlots() {
  const count = CONTAINER_FIRST + (openContainer ? openContainer.slots.length : 0);
  return Array.from({ length: count }, (_, index) => index);
}

// Fill the held stack with the same item from everywhere, small stacks first
function collectIntoHeld() {
  if (!heldItem || !heldItem.isStackable) return;
  for (const takeFullStacks of [false, true]) {
    for (const index of getOpenSlots()) {
      const item = getSlot(index);
      if (!item || !item.canStackWith(heldItem)) continue;
      if (item.count === MAX_STACK && !takeFullStacks) continue;
      if (mergeStacks(item, heldItem)) setSlot(index, null);
      if (heldItem.count === MAX_STACK) return;
    }
  }
}

// Which part of the screen a slot belongs to
function getSlotArea(index) {
  if (index >= CONTAINER_FIRST) return "container";
  if (index >= CRAFT_FIRST) return "crafting";
  return openContainer || craftingSize === 3 || index >= HOTBAR_SIZE ? "backpack" : "hotbar";
}

// Shift + double click: send every stack of the item you just moved the same way
function quickMoveAll(index, id) {
  const area = getSlotArea(index);
  const matching = getOpenSlots().filter((i) => getSlotArea(i) === area && getSlot(i) && getSlot(i).id === id);
  matching.forEach(quickMoveSlot);
}

//--------------------------------------------
// Shift + drag: every slot you move over goes to the other side, like shift + clicking them all
let sweep = null; // { area, slots } while it is going on

function sweepSlot(index) {
  if (index === -1 || sweep.slots.includes(index) || getSlotArea(index) !== sweep.area) return false;
  sweep.slots.push(index);
  quickMoveSlot(index);
  return true;
}

// A fast mouse jumps over slots, so this checks the whole way from the last place
function sweepTo(x, y) {
  const start = { ...cursor };
  const steps = Math.max(1, Math.ceil(Math.hypot(x - start.x, y - start.y) / 8));
  let hasMoved = false;
  for (let i = 1; i <= steps; i++) {
    cursor.x = start.x + ((x - start.x) * i) / steps;
    cursor.y = start.y + ((y - start.y) * i) / steps;
    hasMoved = sweepSlot(getHoveredSlot()) || hasMoved;
  }
  return hasMoved;
}

//--------------------------------------------
// Mouse buttons
function pressSlot(index, event) {
  const isLeft = event.button === 0;
  const isDouble = isLeft && isDoubleClick(index, event.timeStamp);

  if (heldItem && !isDouble) {
    // Wait for the button to come up, this can still turn into a drag
    drag = { button: event.button, slots: [] };
    addSlotToDrag(index);
    return;
  }

  if (event.shiftKey && !heldItem) {
    if (isLeft) sweep = { area: getSlotArea(index), slots: [index] };
    if (isDouble && lastClick.movedId) {
      quickMoveAll(index, lastClick.movedId);
    } else {
      const item = getSlot(index);
      lastClick.movedId = item && item.id;
      quickMoveSlot(index);
    }
    return;
  }

  lastClick.movedId = null;
  if (!heldItem && isLeft) leftClickSlot(index);
  else if (!heldItem) rightClickSlot(index);
  if (isDouble) collectIntoHeld();
}

function releaseMouse(event) {
  if (event.button === 0) sweep = null;
  if (!drag || event.button !== drag.button) return;
  const index = getHoveredSlot();

  if (isDragging()) finishDrag();
  else if (heldItem && index !== -1 && drag.button === 0) leftClickSlot(index);
  else if (heldItem && index !== -1) rightClickSlot(index);
  drag = null;
  updateInventoryScreen();
}

function initInventoryScreen() {
  if (!inventoryScreen) return;

  window.addEventListener("mousemove", (event) => {
    const isSweeping = isInventoryOpen && sweep && event.shiftKey && !heldItem;
    const hasSwept = isSweeping && sweepTo(event.clientX, event.clientY);
    cursor.x = event.clientX;
    cursor.y = event.clientY;
    if (!isInventoryOpen) return;
    if (hasSwept) {
      updateInventoryScreen();
      return;
    }
    if (drag && heldItem && addSlotToDrag(getHoveredSlot())) updateInventoryScreen();
    else updateCursor();
  });

  inventoryScreen.addEventListener("mousedown", (event) => {
    event.preventDefault();
    if (event.button !== 0 && event.button !== 2) return;

    // Pressing the other button in the middle of a drag cancels it
    if (drag) {
      drag = null;
      updateInventoryScreen();
      return;
    }

    if (!event.target.closest(".inventory-window")) {
      if (heldItem) throwHeldItem(event.button === 0 ? heldItem.count : 1);
      return;
    }

    if (event.target.closest("#craftingResult")) {
      if (event.shiftKey && !heldItem) craftAll();
      else craftOnce();
      updateInventoryScreen();
      return;
    }

    const index = getHoveredSlot();
    if (index === -1) return;
    pressSlot(index, event);
    updateInventoryScreen();
  });

  window.addEventListener("mouseup", releaseMouse);
}

// The top half of the window depends on the screen: "inventory", "table", "chest" or "furnace"
function setInventoryOpen(open, screen, container) {
  drag = null;
  sweep = null;
  // Put the held item back before closing, or throw it if there is no room
  if (!open && heldItem) {
    const leftover = addItem(heldItem);
    if (leftover) throwItem(leftover);
    heldItem = null;
  }
  if (!open) emptyCraftingGrid();

  isInventoryOpen = open;
  openContainer = open ? container : null;
  if (open) {
    craftingSize = screen === "table" ? 3 : 2;
    document.querySelector(".inventory-window").className = `inventory-window ${screen}`;
  }
  if (inventoryScreen) inventoryScreen.classList.toggle("active", open);
  if (open) drawPlayerPreview();
  updateInventoryScreen();
}

initInventoryScreen();

selectSlot(0);
renderSlots();
