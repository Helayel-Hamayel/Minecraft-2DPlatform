// Every block in the game. This is the only place to edit to change or add one (game.html).
//
// id       : number stored in the world grid, never change it once used
// texture  : file in assets/images/blocks
// color    : used in flat color mode (L key)
// drop     : item id from items.js that you get for breaking it
// dropCount : [least, most], if it drops more than one
// hardness : how long it takes to break, same numbers as in Minecraft
// blastResistance : how much of an explosion it holds back, if that is not its hardness
// tool     : tool that breaks it faster
// needsTool : drops nothing without that tool, and takes much longer
// minLevel : needsTool with at least this level. 1 wood, 2 stone, 3 iron, 4 diamond
// bonusDrop : something extra it sometimes drops, chance goes from 0 to 1
// noDropWith : tool that destroys it without dropping anything
// platform : you can walk through it and stand on top of it
// liquid   : you can swim in it
// seeThrough : solid, but you can look through it
// passable : you can walk through it, but not stand on it
// canStay  : for things that need support, tells if they have it at this place (attached.js)
// light    : how bright it shines, up to 15
// isSmaller : the picture doesn't fill the whole block
// falls    : drops down when there is nothing under it
// unbreakable : can't be mined
// particlesFrom : block to take the breaking particles from, if not itself
// container : "chest" or "furnace", for blocks that hold items (containers.js)
// use      : what happens on right click

const BLOCK_TYPES = {
  AIR: { id: 0, unbreakable: true },
  GRASS: { id: 1, texture: "grass_block_side.png", color: "#5cc447", hardness: 0.6, drop: "dirt", tool: "shovel", particlesFrom: "DIRT" },
  DIRT: { id: 2, texture: "dirt.png", color: "#85542a", hardness: 0.5, drop: "dirt", tool: "shovel" },
  STONE: { id: 3, texture: "stone.png", color: "#737373", hardness: 1.5, blastResistance: 6, drop: "cobblestone", tool: "pickaxe", needsTool: true },
  COAL: { id: 4, texture: "coal_ore.png", color: "#2b2b2b", hardness: 3, drop: "coal", tool: "pickaxe", needsTool: true },
  IRON: { id: 5, texture: "iron_ore.png", color: "#d49b6a", hardness: 3, drop: "iron", tool: "pickaxe", needsTool: true, minLevel: 2 },
  WOOD: { id: 6, texture: "oak_log.png", color: "#a66a38", hardness: 2, drop: "wood", tool: "axe", platform: true },
  LEAVES: { id: 7, texture: "oak_leaves.png", color: "#318521", hardness: 0.2, drop: "leaves", noDropWith: "axe", bonusDrop: { id: "apple", chance: 0.005 }, platform: true },
  BEDROCK: { id: 8, texture: "bedrock.png", color: "#404040", unbreakable: true },
  DIAMOND: { id: 10, texture: "diamond_ore.png", color: "#33e3c2", hardness: 3, drop: "diamond", tool: "pickaxe", needsTool: true, minLevel: 3 },
  WATER: { id: 11, texture: "water.png", color: "rgb(40, 100, 230)", liquid: true, unbreakable: true },
  SAND: { id: 12, texture: "sand.png", color: "#e2c690", hardness: 0.5, drop: "sand", tool: "shovel", falls: true },
  SNOW: { id: 13, texture: "snow.png", color: "#f0f8ff", hardness: 0.2, drop: "snow", tool: "shovel", needsTool: true },
  ICE: { id: 14, texture: "ice.png", color: "#a5f2f3", hardness: 0.5, drop: "ice", tool: "pickaxe", seeThrough: true },
  PLANKS: { id: 15, texture: "oak_planks.png", color: "#b8945f", hardness: 2, blastResistance: 3, drop: "planks", tool: "axe" },
  CRAFTING_TABLE: {
    id: 16,
    texture: "crafting_table_front.png",
    color: "#8a5a33",
    hardness: 2.5,
    drop: "crafting_table",
    tool: "axe",
    use: () => toggleInventory(true, "table"),
  },
  COBBLESTONE: { id: 17, texture: "cobblestone.png", color: "#7f7f7f", hardness: 2, blastResistance: 6, drop: "cobblestone", tool: "pickaxe", needsTool: true },
  FURNACE: {
    id: 18,
    texture: "furnace_front.png",
    color: "#5e5e5e",
    hardness: 3.5,
    drop: "furnace",
    tool: "pickaxe",
    needsTool: true,
    container: "furnace",
    use: (target) => useContainer(target),
  },
  // A furnace turns into this one while it's burning
  FURNACE_LIT: {
    id: 19,
    texture: "furnace_front_on.png",
    color: "#a8603a",
    hardness: 3.5,
    drop: "furnace",
    tool: "pickaxe",
    needsTool: true,
    light: 13,
    use: (target) => useContainer(target),
  },
  CHEST: {
    id: 20,
    texture: "chest.png",
    color: "#a0702a",
    hardness: 2.5,
    drop: "chest",
    tool: "axe",
    isSmaller: true,
    container: "chest",
    use: (target) => useContainer(target),
  },
  GLASS: { id: 21, texture: "glass.png", color: "#cfeff5", hardness: 0.3, seeThrough: true },
  TORCH: { id: 22, texture: "torch.png", color: "#ffd84a", hardness: 0, drop: "torch", passable: true, light: 14, canStay: (col, row) => getTorchSupport(col, row) !== null },
  MOSSY_COBBLESTONE: { id: 23, texture: "mossy_cobblestone.png", color: "#6b7a5a", hardness: 2, blastResistance: 6, drop: "mossy_cobblestone", tool: "pickaxe", needsTool: true },
  SPAWNER: { id: 26, texture: "spawner.png", color: "#24363f", hardness: 5, tool: "pickaxe", needsTool: true, seeThrough: true },
  REDSTONE: { id: 24, texture: "redstone_ore.png", color: "#a3211b", hardness: 3, drop: "redstone", dropCount: [4, 5], tool: "pickaxe", needsTool: true, minLevel: 3 },
  SUGAR_CANE: { id: 25, texture: "sugar_cane.png", color: "#8fc46a", hardness: 0, drop: "sugar_cane", passable: true, canStay: (col, row) => canCaneStay(col, row) },
};

const BLOCKS = {}; // name to id, like BLOCKS.DIRT
const blocksById = [];

for (const [name, type] of Object.entries(BLOCK_TYPES)) {
  BLOCKS[name] = type.id;
  blocksById[type.id] = type;

  if (type.texture) type.image = getPicture(`blocks/${type.texture}`);
}

function getBlockType(id) {
  return blocksById[id];
}

// Air and liquids, which other blocks can take the place of
function isReplaceable(id) {
  return id === BLOCKS.AIR || Boolean(id !== undefined && getBlockType(id).liquid);
}

// Blocks that stop you from every side. Air, liquids, platforms and torches don't
function isSolidBlock(id) {
  return !isReplaceable(id) && !getBlockType(id).platform && !getBlockType(id).passable;
}
