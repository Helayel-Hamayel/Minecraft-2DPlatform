// The bonus chest: some basics next to where you start, if you asked for it when creating the
// world (game.html). Same contents as in Minecraft. Loaded after caves.js and health.js

const BONUS_LOOT = [
  { least: 1, most: 1, items: [{ id: "stone_axe", weight: 1, least: 1, most: 1 }, { id: "wooden_axe", weight: 3, least: 1, most: 1 }] },
  { least: 1, most: 1, items: [{ id: "stone_pickaxe", weight: 1, least: 1, most: 1 }, { id: "wooden_pickaxe", weight: 3, least: 1, most: 1 }] },
  { least: 3, most: 3, items: [{ id: "apple", weight: 5, least: 1, most: 2 }, { id: "bread", weight: 3, least: 1, most: 2 }] },
  {
    least: 4,
    most: 4,
    items: [
      { id: "stick", weight: 10, least: 1, most: 12 },
      { id: "planks", weight: 10, least: 1, most: 12 },
      { id: "wood", weight: 10, least: 1, most: 3 },
      { id: "spruce_log", weight: 10, least: 1, most: 3 },
    ],
  },
];
const BONUS_RANGE = 40; // columns to look for a good place

// The free cell on top of solid ground, or null for water, trees and cacti
function getGroundSpot(col) {
  if (!isLoaded(col)) loadColumnsAround(col);
  const column = world[col];
  const row = column.findIndex((id) => id !== BLOCKS.AIR && !getBlockType(id).passable) - 1;
  const isFree = row >= 0 && !getBlockType(column[row + 1]).liquid;
  return isFree && isSolidBlock(column[row + 1]) && column[row + 1] !== BLOCKS.CACTUS ? row : null;
}

// A few steps away from the player, with a torch on each side
function placeBonusChest() {
  const playerCol = getPlayerCol();
  for (let distance = 3; distance <= BONUS_RANGE; distance++) {
    for (const col of [playerCol + distance, playerCol - distance]) {
      const row = getGroundSpot(col);
      if (row === null) continue;
      world[col][row] = BLOCKS.CHEST;
      createContainer("chest", col, row);
      fillTreasureChest(getContainer(col, row), BONUS_LOOT);
      for (const side of [col - 1, col + 1]) {
        const sideRow = getGroundSpot(side);
        if (sideRow !== null && Math.abs(sideRow - row) <= 1) world[side][sideRow] = BLOCKS.TORCH;
      }
      loadColumnsAround(playerCol);
      return;
    }
  }
}
