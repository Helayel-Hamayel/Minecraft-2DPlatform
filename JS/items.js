// Every item in the game, by id (game.html). This is the place to add a new one.
//
// icon  : picture in assets/images
// block : name in BLOCK_TYPES, for items you can place
// fuel  : how many seconds it burns in a furnace
// isSingle : doesn't stack
// group : recipes that need the item with this id take this one as well
// food  : points fill the drumsticks (2 each), saturation is how long it keeps you full,
//         and sickChance is how often it gives you food poisoning

const ITEMS = {
  dirt: { name: "Dirt", icon: "blocks/dirt.png", block: "DIRT" },
  stone: { name: "Stone", icon: "blocks/stone.png", block: "STONE" },
  cobblestone: { name: "Cobblestone", icon: "blocks/cobblestone.png", block: "COBBLESTONE" },
  mossy_cobblestone: { name: "Mossy Cobblestone", icon: "blocks/mossy_cobblestone.png", block: "MOSSY_COBBLESTONE" },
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
  torch: { name: "Torch", icon: "blocks/torch.png", block: "TORCH" },
  wool: { name: "White Wool", icon: "blocks/white_wool.png", block: "WOOL", fuel: 5 },
  bed: { name: "White Bed", icon: "items/white_bed.png", block: "BED_FOOT_LEFT", isSingle: true, fuel: 15 },
  sandstone: { name: "Sandstone", icon: "blocks/sandstone.png", block: "SANDSTONE" },
  spruce_log: { name: "Spruce Log", icon: "blocks/spruce_log.png", block: "SPRUCE_LOG", fuel: 15, group: "wood" },
  spruce_leaves: { name: "Spruce Leaves", icon: "blocks/spruce_leaves.png", block: "SPRUCE_LEAVES" },
  spruce_planks: { name: "Spruce Planks", icon: "blocks/spruce_planks.png", block: "SPRUCE_PLANKS", fuel: 15, group: "planks" },
  dandelion: { name: "Dandelion", icon: "blocks/dandelion.png", block: "DANDELION" },
  poppy: { name: "Poppy", icon: "blocks/poppy.png", block: "POPPY" },
  cornflower: { name: "Cornflower", icon: "blocks/cornflower.png", block: "CORNFLOWER" },
  oxeye_daisy: { name: "Oxeye Daisy", icon: "blocks/oxeye_daisy.png", block: "OXEYE_DAISY" },
  cactus: { name: "Cactus", icon: "blocks/cactus_side.png", block: "CACTUS" },
  sugar_cane: { name: "Sugar Cane", icon: "items/sugar_cane.png", block: "SUGAR_CANE" },

  stick: { name: "Stick", icon: "items/stick.png", fuel: 5 },
  coal: { name: "Coal", icon: "items/coal.png", fuel: 80 },
  charcoal: { name: "Charcoal", icon: "items/charcoal.png", fuel: 80 },
  iron_ingot: { name: "Iron Ingot", icon: "items/iron_ingot.png" },
  diamond: { name: "Diamond", icon: "items/diamond.png" },
  leather: { name: "Leather", icon: "items/leather.png" },
  redstone: { name: "Redstone Dust", icon: "items/redstone.png" },
  arrow: { name: "Arrow", icon: "items/arrow.png" },
  bow: { name: "Bow", icon: "items/bow.png", isSingle: true, durability: 384, fuel: 15 },
  shears: { name: "Shears", icon: "items/shears.png", tool: "shears", level: 1, speed: 5, durability: 238 },
  string: { name: "String", icon: "items/string.png" },
  bone: { name: "Bone", icon: "items/bone.png" },
  gunpowder: { name: "Gunpowder", icon: "items/gunpowder.png" },
  paper: { name: "Paper", icon: "items/paper.png" },
  compass: { name: "Compass", icon: "items/compass_00.png" }, // map.js turns the needle
  map: { name: "Empty Map", icon: "items/map.png" },
  filled_map: { name: "Map", icon: "items/filled_map.png", isSingle: true },

  rotten_flesh: { name: "Rotten Flesh", icon: "items/rotten_flesh.png", food: { points: 4, saturation: 0.8, sickChance: 0.8 } },
  apple: { name: "Apple", icon: "items/apple.png", food: { points: 4, saturation: 2.4 } },
  bread: { name: "Bread", icon: "items/bread.png", food: { points: 5, saturation: 6 } },
  porkchop: { name: "Raw Porkchop", icon: "items/porkchop.png", food: { points: 3, saturation: 1.8 } },
  cooked_porkchop: { name: "Cooked Porkchop", icon: "items/cooked_porkchop.png", food: { points: 8, saturation: 12.8 } },
  beef: { name: "Raw Beef", icon: "items/beef.png", food: { points: 3, saturation: 1.8 } },
  mutton: { name: "Raw Mutton", icon: "items/mutton.png", food: { points: 2, saturation: 1.2 } },
  cooked_mutton: { name: "Cooked Mutton", icon: "items/cooked_mutton.png", food: { points: 6, saturation: 9.6 } },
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

// Only comes in one material, and hits like a fist
const SHEARS = { wear: 1 };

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
    this.mapId = null; // which map it shows, only for filled maps
  }

  canStackWith(other) {
    return this.isStackable && other.isStackable && this.id === other.id;
  }

  // Take some off this stack and return them as a new stack
  split(amount) {
    const part = new Item(this.id, this.name, this.icon, this.blockId, this.isStackable);
    part.count = amount;
    part.durability = this.durability;
    part.mapId = this.mapId;
    this.count -= amount;
    return part;
  }
}

function createItem(id, count = 1) {
  const type = ITEMS[id];
  const blockId = type.block ? BLOCKS[type.block] : null;
  const item = new Item(id, type.name, type.icon, blockId, !type.tool && !type.isSingle);
  item.count = count;
  if (type.durability) item.durability = type.durability;
  return item;
}

// Breaking a block or hitting something wears the tool down. Returns false once it's used up
function wearTool(item, amount = (TOOL_KINDS[getToolType(item)] || SHEARS).wear) {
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
  if (!TOOL_KINDS[toolType]) return { damage: 1, recovery: 0.25, wear: 0 };
  const { damage, recovery, hitWear } = TOOL_KINDS[toolType];
  const material = ITEMS[item.id].level - 1;
  return { damage: damage[material], recovery: recovery[material], wear: hitWear };
}

// The picture to show right now. Only the compass changes
function getItemIcon(item) {
  return item.id === "compass" ? getCompassIcon() : item.icon;
}
