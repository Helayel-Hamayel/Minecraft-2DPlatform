// Items, inventory and hotbar (game.html). Loaded after common.js and before game.js

const HOTBAR_SIZE = 9;
const BACKPACK_SIZE = 27;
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
}

// One list for everything: slots 0-8 are the hotbar, 9-35 are the backpack
const inventory = Array(HOTBAR_SIZE + BACKPACK_SIZE).fill(null);
let activeSlotIndex = 0;
let isInventoryOpen = false;

//--------------------------------------------
// Adding and removing items
function getActiveItem() {
  return inventory[activeSlotIndex];
}

// A slot already holding this item that still has space, or -1
function findStackWithSpace(itemId) {
  return inventory.findIndex(
    (item) => item && item.id === itemId && item.isStackable && item.count < MAX_STACK,
  );
}

function hasRoomFor(itemId) {
  return findStackWithSpace(itemId) !== -1 || inventory.includes(null);
}

// Fills an existing stack first, then the first empty slot (hotbar before backpack).
// Returns false if there is no room.
function addItem(newItem) {
  const stackIndex = findStackWithSpace(newItem.id);

  if (newItem.isStackable && stackIndex !== -1) {
    inventory[stackIndex].count++;
  } else {
    const emptyIndex = inventory.indexOf(null);
    if (emptyIndex === -1) return false;
    inventory[emptyIndex] = newItem;
  }

  renderSlots();
  return true;
}

// Uses up one of the selected item
function useActiveItem() {
  const item = getActiveItem();
  if (!item) return;

  item.count--;
  if (item.count <= 0) inventory[activeSlotIndex] = null;
  renderSlots();
}

//--------------------------------------------
// Drawing the slots
function createSlot(index) {
  const item = inventory[index];
  const slotDiv = document.createElement("div");
  slotDiv.classList.add("slot");
  slotDiv.dataset.index = index;
  if (!item) return slotDiv;

  slotDiv.dataset.name = item.name; // shown in the inventory tooltip

  const img = document.createElement("img");
  img.src = item.iconUrl;
  img.alt = item.name;
  img.draggable = false;
  img.classList.add("item-icon");
  slotDiv.appendChild(img);

  if (item.count > 1) {
    const countBadge = document.createElement("span");
    countBadge.classList.add("item-count");
    countBadge.innerText = item.count;
    slotDiv.appendChild(countBadge);
  }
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
}

function selectSlot(index) {
  activeSlotIndex = index;
  const selector = document.getElementById("selector");
  if (selector) selector.style.left = `${START_OFFSET + index * SLOT_WIDTH}px`;
}

function setInventoryOpen(open) {
  isInventoryOpen = open;
  const screen = document.getElementById("inventoryScreen");
  if (screen) screen.classList.toggle("active", open);
  updateTooltip(null);
  renderSlots();
}

// Show the name of the item under the mouse, or hide it if there is none
const itemTooltip = document.getElementById("itemTooltip");

function updateTooltip(event) {
  if (!itemTooltip) return;
  const slot = event && event.target.closest(".slot[data-name]");
  itemTooltip.style.display = slot ? "block" : "none";
  if (!slot) return;

  itemTooltip.innerText = slot.dataset.name;
  itemTooltip.style.left = `${event.clientX + 20}px`;
  itemTooltip.style.top = `${event.clientY - 40}px`;
}

const inventoryScreen = document.getElementById("inventoryScreen");
if (inventoryScreen) inventoryScreen.addEventListener("mousemove", updateTooltip);

//--------------------------------------------
// Starting tools
addItem(new Item("pickaxe", "Pickaxe", "assets/images/texture/tools/diamond_pickaxe.png", null, false));
addItem(new Item("shovel", "Shovel", "assets/images/texture/tools/diamond_shovel.png", null, false));
addItem(new Item("axe", "Axe", "assets/images/texture/tools/diamond_axe.png", null, false));
selectSlot(0);
