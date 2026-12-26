// Items, inventory and hotbar (game.html). Loaded after common.js and before game.js

const HOTBAR_SIZE = 9;
const BACKPACK_SIZE = 27;
const CRAFT_FIRST = HOTBAR_SIZE + BACKPACK_SIZE; // first slot of the crafting grid
const CRAFT_SLOTS = 9;
const MAX_STACK = 64;

const SLOT_WIDTH = 20;
const START_OFFSET = -1;

class Item {
  constructor(id, name, iconUrl, blockId = null, isStackable = true) {
    this.id = id;
    this.name = name;
    this.iconUrl = iconUrl;
    this.blockId = blockId;
    this.isStackable = isStackable;
    this.count = 1;
  }

  canStackWith(other) {
    return this.isStackable && other.isStackable && this.id === other.id;
  }

  // Take some off this stack and return them as a new stack
  split(amount) {
    const part = new Item(this.id, this.name, this.iconUrl, this.blockId, this.isStackable);
    part.count = amount;
    this.count -= amount;
    return part;
  }
}

// One list for everything: slots 0-8 are the hotbar, 9-35 are the backpack,
// and 36-44 are the crafting grid (see crafting.js)
const inventory = Array(CRAFT_FIRST + CRAFT_SLOTS).fill(null);
let activeSlotIndex = 0;
let isInventoryOpen = false;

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

// Q key: throw one of the selected item
function throwActiveItem() {
  const item = getActiveItem();
  if (!item) return;

  throwItem(item.split(1));
  if (item.count === 0) inventory[activeSlotIndex] = null;
  renderSlots();
}

//--------------------------------------------
// Drawing the slots
// Put an item's picture and count inside an element
function drawItem(element, item) {
  const img = document.createElement("img");
  img.src = item.iconUrl;
  img.alt = item.name;
  img.draggable = false;
  img.classList.add("item-icon");
  element.appendChild(img);

  if (item.count > 1) {
    const countBadge = document.createElement("span");
    countBadge.classList.add("item-count");
    countBadge.innerText = item.count;
    element.appendChild(countBadge);
  }
}

function createSlot(index) {
  const slotDiv = document.createElement("div");
  slotDiv.classList.add("slot");
  slotDiv.dataset.index = index;
  if (inventory[index]) drawItem(slotDiv, inventory[index]);
  return slotDiv;
}

// Fill a row with 9 slots, starting from the given inventory index
function renderRow(container, firstIndex) {
  if (!container) return;
  const slots = [];
  for (let i = 0; i < HOTBAR_SIZE; i++) slots.push(createSlot(firstIndex + i));
  container.replaceChildren(...slots);
}

// Each row in game.html says which slot it starts from with data-first-slot
function renderSlots() {
  renderRow(document.getElementById("slots-container"), 0);

  if (!isInventoryOpen) return;
  document.querySelectorAll("#inventoryScreen .slots-container").forEach((row) => {
    renderRow(row, Number(row.dataset.firstSlot));
  });
  renderCrafting();
}

function selectSlot(index) {
  activeSlotIndex = index;
  const selector = document.getElementById("selector");
  if (selector) selector.style.left = `${START_OFFSET + index * SLOT_WIDTH}px`;
}

//--------------------------------------------
// Moving items around in the inventory screen
// Left click       : pick up, place, merge or swap a stack (dragging works too)
// Right click      : pick up half, or place one
// Shift + click    : send a stack between the hotbar and the backpack
// 1-9 over a slot  : swap it with that hotbar slot
// Click the result : craft once, or as many as possible with shift
// Click outside    : throw the held stack, or just one with right click
const inventoryScreen = document.getElementById("inventoryScreen");
const itemTooltip = document.getElementById("itemTooltip");
const heldItemElement = document.getElementById("heldItem");

let heldItem = null; // the stack attached to the mouse
let pickedUpFrom = -1; // slot the current mouse press picked up from, used for dragging
const cursor = { x: 0, y: 0 };

// Inventory index of the slot under the mouse, or -1
function getHoveredSlot() {
  const element = document.elementFromPoint(cursor.x, cursor.y);
  const slot = element && element.closest("#inventoryScreen .slot[data-index]");
  return slot ? Number(slot.dataset.index) : -1;
}

// Item under the mouse, including the crafting result
function getHoveredItem() {
  const element = document.elementFromPoint(cursor.x, cursor.y);
  if (element && element.closest("#craftingResult")) {
    const recipe = findRecipe();
    return recipe && createCraftedItem(recipe.result, recipe.count);
  }
  return inventory[getHoveredSlot()];
}

// Move as much as fits from one stack to another. Returns true if nothing is left.
function mergeStacks(from, into) {
  const moved = Math.min(from.count, MAX_STACK - into.count);
  into.count += moved;
  from.count -= moved;
  return from.count === 0;
}

// Put a whole stack into the given slots: matching stacks first, then an empty slot.
// Returns whatever didn't fit, or null.
function storeStack(stack, firstIndex, lastIndex) {
  for (let i = firstIndex; i <= lastIndex; i++) {
    if (inventory[i] && inventory[i].canStackWith(stack) && mergeStacks(stack, inventory[i])) {
      return null;
    }
  }
  for (let i = firstIndex; i <= lastIndex; i++) {
    if (!inventory[i]) {
      inventory[i] = stack;
      return null;
    }
  }
  return stack;
}

function leftClickSlot(index) {
  const item = inventory[index];

  if (heldItem && item && heldItem.canStackWith(item)) {
    if (mergeStacks(heldItem, item)) heldItem = null;
  } else {
    // Covers picking up, placing and swapping
    inventory[index] = heldItem;
    heldItem = item;
  }
}

function rightClickSlot(index) {
  const item = inventory[index];

  if (!heldItem) {
    if (!item) return;
    if (item.count === 1) leftClickSlot(index);
    else heldItem = item.split(Math.ceil(item.count / 2));
    return;
  }

  const canPlaceOne = !item || (item.canStackWith(heldItem) && item.count < MAX_STACK);
  if (!canPlaceOne) return;

  if (item) {
    item.count++;
    heldItem.count--;
  } else {
    inventory[index] = heldItem.split(1);
  }
  if (heldItem.count === 0) heldItem = null;
}

function quickMoveSlot(index) {
  const item = inventory[index];
  if (!item) return;

  inventory[index] = null;
  if (index < HOTBAR_SIZE) inventory[index] = storeStack(item, HOTBAR_SIZE, CRAFT_FIRST - 1);
  else if (index < CRAFT_FIRST) inventory[index] = storeStack(item, 0, HOTBAR_SIZE - 1);
  else inventory[index] = storeStack(item, 0, CRAFT_FIRST - 1); // out of the crafting grid
}

function throwHeldItem(amount) {
  throwItem(heldItem.split(amount));
  if (heldItem.count === 0) heldItem = null;
  updateInventoryScreen();
}

function swapHoveredWithHotbar(hotbarIndex) {
  const index = getHoveredSlot();
  if (index === -1 || heldItem) return;

  [inventory[index], inventory[hotbarIndex]] = [inventory[hotbarIndex], inventory[index]];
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
    if (heldItem) drawItem(heldItemElement, heldItem);
    heldItemElement.style.left = `${cursor.x}px`;
    heldItemElement.style.top = `${cursor.y}px`;
  }

  if (itemTooltip) {
    const item = isInventoryOpen && !heldItem ? getHoveredItem() : null;
    itemTooltip.style.display = item ? "block" : "none";
    if (item) itemTooltip.innerText = item.name;
    // Keep it on screen when the mouse is near the right edge
    const maxLeft = window.innerWidth - itemTooltip.offsetWidth - 8;
    itemTooltip.style.left = `${Math.min(cursor.x + 20, maxLeft)}px`;
    itemTooltip.style.top = `${cursor.y - 40}px`;
  }
}

function initInventoryScreen() {
  if (!inventoryScreen) return;

  window.addEventListener("mousemove", (event) => {
    cursor.x = event.clientX;
    cursor.y = event.clientY;
    if (isInventoryOpen) updateCursor();
  });

  inventoryScreen.addEventListener("mousedown", (event) => {
    event.preventDefault();
    if (event.button !== 0 && event.button !== 2) return;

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

    const wasHolding = heldItem !== null;
    if (event.shiftKey && !wasHolding) quickMoveSlot(index);
    else if (event.button === 0) leftClickSlot(index);
    else rightClickSlot(index);

    pickedUpFrom = !wasHolding && heldItem ? index : -1;
    updateInventoryScreen();
  });

  // Dragging: letting go over a different slot than the one picked up from
  window.addEventListener("mouseup", () => {
    const index = getHoveredSlot();
    if (heldItem && pickedUpFrom !== -1 && index !== -1 && index !== pickedUpFrom) {
      leftClickSlot(index);
      updateInventoryScreen();
    }
    pickedUpFrom = -1;
  });
}

function setInventoryOpen(open) {
  // Put the held item back before closing, or throw it if there is no room
  if (!open && heldItem) {
    const leftover = addItem(heldItem);
    if (leftover) throwItem(leftover);
    heldItem = null;
  }
  if (!open) emptyCraftingGrid();

  isInventoryOpen = open;
  if (inventoryScreen) inventoryScreen.classList.toggle("active", open);
  updateInventoryScreen();
}

initInventoryScreen();

//--------------------------------------------
// Starting tools
addItem(new Item("pickaxe", "Pickaxe", "assets/images/items/diamond_pickaxe.png", null, false));
addItem(new Item("shovel", "Shovel", "assets/images/items/diamond_shovel.png", null, false));
addItem(new Item("axe", "Axe", "assets/images/items/diamond_axe.png", null, false));
selectSlot(0);
