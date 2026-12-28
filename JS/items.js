// Every item in the game, by id (game.html). This is the place to add a new one.
//
// icon  : picture in assets/images
// block : name in BLOCK_TYPES, for items you can place
// fuel  : how many seconds it burns in a furnace
// food  : points fill the drumsticks (2 each), saturation is how long it keeps you full

const ITEMS = {
  dirt: { name: "Dirt", icon: "blocks/dirt.png", block: "DIRT" },
  stone: { name: "Stone", icon: "blocks/stone.png", block: "STONE" },
  cobblestone: { name: "Cobblestone", icon: "blocks/cobblestone.png", block: "COBBLESTONE" },
  iron: { name: "Iron Ore", icon: "blocks/iron_ore.png", block: "IRON" },
  wood: { name: "Oak Log", icon: "blocks/oak_log.png", block: "WOOD", fuel: 15 },
  leaves: { name: "Leaves", icon: "blocks/oak_leaves.png", block: "LEAVES" },
  sand: { name: "Sand", icon: "blocks/sand.png", block: "SAND" },
  snow: { name: "Snow Block", icon: "blocks/snow.png", block: "SNOW" },
  ice: { name: "Ice", icon: "blocks/ice.png", block: "ICE" },
  planks: { name: "Oak Planks", icon: "blocks/oak_planks.png", block: "PLANKS", fuel: 15 },
  crafting_table: { name: "Crafting Table", icon: "blocks/crafting_table_front.png", block: "CRAFTING_TABLE", fuel: 15 },
  furnace: { name: "Furnace", icon: "blocks/furnace_front.png", block: "FURNACE" },
  chest: { name: "Chest", icon: "blocks/chest.png", block: "CHEST", fuel: 15 },
  glass: { name: "Glass", icon: "blocks/glass.png", block: "GLASS" },

  stick: { name: "Stick", icon: "items/stick.png", fuel: 5 },
  coal: { name: "Coal", icon: "items/coal.png", fuel: 80 },
  charcoal: { name: "Charcoal", icon: "items/charcoal.png", fuel: 80 },
  iron_ingot: { name: "Iron Ingot", icon: "items/iron_ingot.png" },
  diamond: { name: "Diamond", icon: "items/diamond.png" },
  leather: { name: "Leather", icon: "items/leather.png" },

  apple: { name: "Apple", icon: "items/apple.png", food: { points: 4, saturation: 2.4 } },
  porkchop: { name: "Raw Porkchop", icon: "items/porkchop.png", food: { points: 3, saturation: 1.8 } },
  cooked_porkchop: { name: "Cooked Porkchop", icon: "items/cooked_porkchop.png", food: { points: 8, saturation: 12.8 } },
  beef: { name: "Raw Beef", icon: "items/beef.png", food: { points: 3, saturation: 1.8 } },
  cooked_beef: { name: "Steak", icon: "items/cooked_beef.png", food: { points: 8, saturation: 12.8 } },
};

//--------------------------------------------
// Tools: every material comes as every kind of tool, so they are put together here
// level      : what it can mine, see minLevel in blocks.js
// speed      : how many times faster than a hand it is on the right blocks
// durability : how many blocks it can break
const TOOL_MATERIALS = {
  wooden: { name: "Wooden", madeOf: "planks", level: 1, speed: 2, durability: 59, fuel: 10 },
  stone: { name: "Stone", madeOf: "cobblestone", level: 2, speed: 4, durability: 131 },
  iron: { name: "Iron", madeOf: "iron_ingot", level: 3, speed: 6, durability: 250 },
  diamond: { name: "Diamond", madeOf: "diamond", level: 4, speed: 8, durability: 1561 },
};

// M is the material and S a stick. wear is the durability lost per block.
// damage and recovery (seconds until the next full hit) go from wood to diamond,
// and hitWear is the durability lost per hit
const TOOL_KINDS = {
  pickaxe: { name: "Pickaxe", pattern: ["MMM", " S ", " S "], wear: 1, hitWear: 2, damage: [2, 3, 4, 5], recovery: [0.83, 0.83, 0.83, 0.83] },
  axe: { name: "Axe", pattern: ["MM", "MS", " S"], wear: 1, hitWear: 2, damage: [7, 9, 9, 9], recovery: [1.25, 1.25, 1.11, 1] },
  shovel: { name: "Shovel", pattern: ["M", "S", "S"], wear: 1, hitWear: 2, damage: [2.5, 3.5, 4.5, 5.5], recovery: [1, 1, 1, 1] },
  sword: { name: "Sword", pattern: ["M", "M", "S"], wear: 2, hitWear: 1, damage: [4, 5, 6, 7], recovery: [0.63, 0.63, 0.63, 0.63] },
};

for (const [materialId, material] of Object.entries(TOOL_MATERIALS)) {
  for (const [kindId, kind] of Object.entries(TOOL_KINDS)) {
    ITEMS[`${materialId}_${kindId}`] = {
      name: `${material.name} ${kind.name}`,
      icon: `items/${materialId}_${kindId}.png`,
      tool: kindId,
      level: material.level,
      speed: material.speed,
      durability: material.durability,
      fuel: material.fuel,
    };
  }
}

const MAX_STACK = 64;

// A stack of one kind of item
class Item {
  constructor(id, name, icon, blockId = null, isStackable = true) {
    this.id = id;
    this.name = name;
    this.icon = icon;
    this.blockId = blockId;
    this.isStackable = isStackable;
    this.count = 1;
    this.durability = null; // blocks left before it breaks, only for tools
  }

  canStackWith(other) {
    return this.isStackable && other.isStackable && this.id === other.id;
  }

  // Take some off this stack and return them as a new stack
  split(amount) {
    const part = new Item(this.id, this.name, this.icon, this.blockId, this.isStackable);
    part.count = amount;
    part.durability = this.durability;
    this.count -= amount;
    return part;
  }
}

function createItem(id, count = 1) {
  const type = ITEMS[id];
  const blockId = type.block ? BLOCKS[type.block] : null;
  const item = new Item(id, type.name, type.icon, blockId, !type.tool);
  item.count = count;
  if (type.durability) item.durability = type.durability;
  return item;
}

// Breaking a block or hitting something wears the tool down. Returns false once it's used up
function wearTool(item, amount = TOOL_KINDS[getToolType(item)].wear) {
  item.durability -= amount;
  return item.durability > 0;
}

// "pickaxe", "axe" and so on, or null for an empty hand and anything that isn't a tool
function getToolType(item) {
  const type = item && ITEMS[item.id];
  return (type && type.tool) || null;
}

// How hard the held item hits. Anything that isn't a tool counts as a fist
function getWeapon(item) {
  const toolType = getToolType(item);
  if (!toolType) return { damage: 1, recovery: 0.25, wear: 0 };
  const { damage, recovery, hitWear } = TOOL_KINDS[toolType];
  const material = ITEMS[item.id].level - 1;
  return { damage: damage[material], recovery: recovery[material], wear: hitWear };
}
