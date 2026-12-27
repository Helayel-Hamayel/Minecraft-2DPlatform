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
  const picture = createPictureElement(item.icon);
  picture.classList.add("item-icon");
  element.appendChild(picture);
  drawDurability(element, item);

  if (item.count > 1) {
    const countBadge = document.createElement("span");
    countBadge.classList.add("item-count");
    countBadge.innerText = item.count;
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
  if (getSlot(index)) drawItem(slotDiv, getSlot(index));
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
  document.querySelectorAll("#inventoryScreen [data-first-slot]").forEach((row) => {
    renderRow(row, Number(row.dataset.firstSlot));
  });
  renderCrafting();
  renderContainer();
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
// Shift + click    : send a stack between the hotbar and the backpack, or a chest or furnace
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
    return recipe && createItem(recipe.result, recipe.count);
  }
  return getSlot(getHoveredSlot());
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
    const item = getSlot(i);
    if (item && item.canStackWith(stack) && mergeStacks(stack, item)) return null;
  }
  for (let i = firstIndex; i <= lastIndex; i++) {
    if (!getSlot(i)) {
      setSlot(i, stack);
      return null;
    }
  }
  return stack;
}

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
    setSlot(index, storeStack(item, 0, CRAFT_FIRST - 1));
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

function swapHoveredWithHotbar(hotbarIndex) {
  const index = getHoveredSlot();
  if (index === -1 || heldItem) return;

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

// The top half of the window depends on the screen: "inventory", "table", "chest" or "furnace"
function setInventoryOpen(open, screen, container) {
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
