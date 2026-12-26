// Crafting grid and recipes (game.html). Loaded after inventory.js and before game.js

// The grid is the last 9 slots of the inventory array, laid out as 3x3.
// The player's own 2x2 grid is the top left corner of it.
const GRID_SIZE = 3;
let craftingSize = 2; // 2 in the inventory, 3 at a crafting table

//--------------------------------------------
// Items that can be crafted. block is the name in BLOCKS, for items you can place
const CRAFTED_ITEMS = {
  planks: { name: "Oak Planks", icon: "assets/images/blocks/oak_planks.png", block: "PLANKS" },
  stick: { name: "Stick", icon: "assets/images/items/stick.png" },
  crafting_table: {
    name: "Crafting Table",
    icon: "assets/images/blocks/crafting_table_front.png",
    block: "CRAFTING_TABLE",
  },
};

// Each letter in the pattern is an item id from the key, and a space is an empty slot.
// A recipe works anywhere in the grid, and mirrored too.
const RECIPES = [
  { pattern: ["W"], key: { W: "wood" }, result: "planks", count: 4 },
  { pattern: ["P", "P"], key: { P: "planks" }, result: "stick", count: 4 },
  { pattern: ["PP", "PP"], key: { P: "planks" }, result: "crafting_table", count: 1 },
];

function createCraftedItem(id, count) {
  const type = CRAFTED_ITEMS[id];
  const item = new Item(id, type.name, type.icon, type.block ? BLOCKS[type.block] : null);
  item.count = count;
  return item;
}

//--------------------------------------------
// Matching recipes
// Item ids in the grid as rows, without the empty rows and columns around them
function getGridShape() {
  const rows = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    const items = inventory.slice(CRAFT_FIRST + row * GRID_SIZE, CRAFT_FIRST + (row + 1) * GRID_SIZE);
    rows.push(items.map((item) => (item ? item.id : null)));
  }

  const usedRows = [0, 1, 2].filter((row) => rows[row].some(Boolean));
  const usedCols = [0, 1, 2].filter((col) => rows.some((row) => row[col]));
  if (usedRows.length === 0) return [];

  return rows
    .slice(usedRows[0], usedRows[usedRows.length - 1] + 1)
    .map((row) => row.slice(usedCols[0], usedCols[usedCols.length - 1] + 1));
}

function matchesRecipe(shape, recipe) {
  const wanted = recipe.pattern.map((row) => [...row].map((letter) => recipe.key[letter] || null));
  const mirrored = wanted.map((row) => [...row].reverse());
  const current = JSON.stringify(shape);
  return current === JSON.stringify(wanted) || current === JSON.stringify(mirrored);
}

function findRecipe() {
  const shape = getGridShape();
  return RECIPES.find((recipe) => matchesRecipe(shape, recipe)) || null;
}

//--------------------------------------------
// Taking the result
function useIngredients() {
  for (let i = CRAFT_FIRST; i < inventory.length; i++) {
    if (!inventory[i]) continue;
    inventory[i].count--;
    if (inventory[i].count === 0) inventory[i] = null;
  }
}

function craftOnce() {
  const recipe = findRecipe();
  if (!recipe) return;

  const result = createCraftedItem(recipe.result, recipe.count);
  if (!heldItem) {
    heldItem = result;
  } else if (heldItem.canStackWith(result) && heldItem.count + result.count <= MAX_STACK) {
    heldItem.count += result.count;
  } else {
    return;
  }
  useIngredients();
}

// Keep crafting the same thing until the ingredients or the space run out
function craftAll() {
  const recipe = findRecipe();
  while (recipe && findRecipe() === recipe) {
    const result = createCraftedItem(recipe.result, recipe.count);
    if (!canFitStack(result)) return;
    addItem(result);
    useIngredients();
  }
}

//--------------------------------------------
// Opening, closing and drawing
function openCrafting(size) {
  craftingSize = size;
  const inventoryWindow = document.querySelector(".inventory-window");
  if (inventoryWindow) inventoryWindow.classList.toggle("table", size === 3);
}

// Give the ingredients back when the screen closes, or throw what doesn't fit
function emptyCraftingGrid() {
  for (let i = CRAFT_FIRST; i < inventory.length; i++) {
    const item = inventory[i];
    if (!item) continue;
    inventory[i] = null;
    const leftover = addItem(item);
    if (leftover) throwItem(leftover);
  }
}

function renderCrafting() {
  const grid = document.getElementById("craftingGrid");
  const resultSlot = document.getElementById("craftingResult");
  if (!grid || !resultSlot) return;

  const slots = [];
  for (let row = 0; row < craftingSize; row++) {
    for (let col = 0; col < craftingSize; col++) {
      slots.push(createSlot(CRAFT_FIRST + row * GRID_SIZE + col));
    }
  }
  grid.style.setProperty("--size", craftingSize);
  grid.replaceChildren(...slots);

  const recipe = findRecipe();
  resultSlot.replaceChildren();
  if (recipe) drawItem(resultSlot, createCraftedItem(recipe.result, recipe.count));
}
