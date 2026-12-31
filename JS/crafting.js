// Crafting grid and recipes (game.html). Loaded after inventory.js and before game.js

// The grid is the last 9 slots of the inventory array, laid out as 3x3.
// The player's own 2x2 grid is the top left corner of it.
const GRID_SIZE = 3;
let craftingSize = 2; // 2 in the inventory, 3 at a crafting table

//--------------------------------------------
// Recipes
// Each letter in the pattern is an item id from the key, and a space is an empty slot.
// A recipe works anywhere in the grid, and mirrored too.
const RECIPES = [
  { pattern: ["W"], key: { W: "spruce_log" }, result: "spruce_planks", count: 4 }, // before the one for any log
  { pattern: ["SS", "SS"], key: { S: "sand" }, result: "sandstone", count: 1 },
  { pattern: ["W"], key: { W: "wood" }, result: "planks", count: 4 },
  { pattern: ["P", "P"], key: { P: "planks" }, result: "stick", count: 4 },
  { pattern: ["PP", "PP"], key: { P: "planks" }, result: "crafting_table", count: 1 },
  { pattern: ["CCC", "C C", "CCC"], key: { C: "cobblestone" }, result: "furnace", count: 1 },
  { pattern: ["PPP", "P P", "PPP"], key: { P: "planks" }, result: "chest", count: 1 },
  { pattern: ["C", "S"], key: { C: "coal", S: "stick" }, result: "torch", count: 4 },
  { pattern: ["C", "S"], key: { C: "charcoal", S: "stick" }, result: "torch", count: 4 },
  { pattern: [" ST", "S T", " ST"], key: { S: "stick", T: "string" }, result: "bow", count: 1 },
  { pattern: [" I", "I "], key: { I: "iron_ingot" }, result: "shears", count: 1 },
  { pattern: ["SS", "SS"], key: { S: "string" }, result: "wool", count: 1 },
  { pattern: ["WWW", "PPP"], key: { W: "wool", P: "planks" }, result: "bed", count: 1 },
  { pattern: ["SSS"], key: { S: "sugar_cane" }, result: "paper", count: 3 },
  { pattern: [" I ", "IRI", " I "], key: { I: "iron_ingot", R: "redstone" }, result: "compass", count: 1 },
  { pattern: ["PPP", "PCP", "PPP"], key: { P: "paper", C: "compass" }, result: "map", count: 1 },
];

// Every tool, from the lists in items.js
for (const [materialId, { madeOf }] of Object.entries(TOOL_MATERIALS)) {
  for (const [kindId, { pattern }] of Object.entries(TOOL_KINDS)) {
    RECIPES.push({ pattern, key: { M: madeOf, S: "stick" }, result: `${materialId}_${kindId}`, count: 1 });
  }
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

// The exact item, or another one from the same group
function isWantedItem(id, wantedId) {
  return id === wantedId || (id !== null && ITEMS[id].group === wantedId);
}

function fitsPattern(shape, wanted) {
  if (shape.length !== wanted.length || shape.length === 0 || shape[0].length !== wanted[0].length) return false;
  return shape.every((row, y) => row.every((id, x) => isWantedItem(id, wanted[y][x])));
}

function matchesRecipe(shape, recipe) {
  const wanted = recipe.pattern.map((row) => [...row].map((letter) => recipe.key[letter] || null));
  const mirrored = wanted.map((row) => [...row].reverse());
  return fitsPattern(shape, wanted) || fitsPattern(shape, mirrored);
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

  const result = createItem(recipe.result, recipe.count);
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
    const result = createItem(recipe.result, recipe.count);
    if (!canFitStack(result)) return;
    storeInSlots(result, RIGHT_TO_LEFT);
    useIngredients();
  }
}

//--------------------------------------------
// Closing and drawing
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
  if (recipe) drawItem(resultSlot, createItem(recipe.result, recipe.count));
}
