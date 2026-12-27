// Every item in the game, by id (game.html). This is the place to add a new one.
//
// icon  : picture in assets/images
// block : name in BLOCK_TYPES, for items you can place
// fuel  : how many seconds it burns in a furnace
// tool  : what kind of tool it is. Tools don't stack
// speed : how many times faster than a hand it is on the right blocks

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

  pickaxe: { name: "Pickaxe", icon: "items/diamond_pickaxe.png", tool: "pickaxe", speed: 8 },
  shovel: { name: "Shovel", icon: "items/diamond_shovel.png", tool: "shovel", speed: 8 },
  axe: { name: "Axe", icon: "items/diamond_axe.png", tool: "axe", speed: 8 },
};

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
  }

  canStackWith(other) {
    return this.isStackable && other.isStackable && this.id === other.id;
  }

  // Take some off this stack and return them as a new stack
  split(amount) {
    const part = new Item(this.id, this.name, this.icon, this.blockId, this.isStackable);
    part.count = amount;
    this.count -= amount;
    return part;
  }
}

function createItem(id, count = 1) {
  const type = ITEMS[id];
  const blockId = type.block ? BLOCKS[type.block] : null;
  const item = new Item(id, type.name, type.icon, blockId, !type.tool);
  item.count = count;
  return item;
}

// "pickaxe", "axe" and so on, or null for an empty hand and anything that isn't a tool
function getToolType(item) {
  const type = item && ITEMS[item.id];
  return (type && type.tool) || null;
}
