// The small buttons in the inventory: take everything out of a chest, put everything in, and
// sort (game.html). Not in Minecraft itself, but almost everyone has a mod for it.
// Loaded after inventory.js and containers.js

const SORT_ORDER = Object.keys(ITEMS); // blocks, materials, food and then tools, like in items.js

// Full stacks first, in the order above
function sortSlots(slots) {
  const stacks = [];
  for (const index of slots) {
    const item = getSlot(index);
    if (!item) continue;
    setSlot(index, null);
    const isMerged = stacks.some((stack) => stack.canStackWith(item) && mergeStacks(item, stack));
    if (!isMerged) stacks.push(item);
  }
  const getPlace = (item) => SORT_ORDER.indexOf(item.id);
  stacks.sort((a, b) => getPlace(a) - getPlace(b) || b.count - a.count || b.durability - a.durability);
  stacks.forEach((stack, i) => setSlot(slots[i], stack));
}

// What doesn't fit stays where it was
function moveAll(from, to) {
  for (const index of from) {
    const item = getSlot(index);
    if (!item) continue;
    setSlot(index, null);
    setSlot(index, storeInSlots(item, to));
  }
}

const CHEST_INDEXES = slotRange(CONTAINER_FIRST, CONTAINER_FIRST + CHEST_SLOTS - 1);

// The hotbar is left alone, so you keep your tools. Only with shift it goes in the chest too
const INVENTORY_BUTTONS = {
  takeAll: () => moveAll(CHEST_INDEXES, [...BACKPACK_SLOTS, ...HOTBAR_SLOTS]),
  storeAll: (isShift) => moveAll(isShift ? [...BACKPACK_SLOTS, ...HOTBAR_SLOTS] : BACKPACK_SLOTS, CHEST_INDEXES),
  sortChest: () => sortSlots(CHEST_INDEXES),
  sortInventory: () => sortSlots(BACKPACK_SLOTS),
};

document.querySelectorAll(".inventory-button").forEach((button) => {
  button.addEventListener("mousedown", (event) => {
    if (event.button !== 0) return;
    playSfx(0);
    INVENTORY_BUTTONS[button.dataset.action](event.shiftKey);
    updateInventoryScreen();
  });
});
