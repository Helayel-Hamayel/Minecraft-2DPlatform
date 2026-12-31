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
// canCover : other blocks can be placed right over it
// isLeaves : takes away a bit of the light that falls through
// isSmaller : the picture doesn't fill the whole block
// falls    : drops down when there is nothing under it
// unbreakable : can't be mined
// particlesFrom : block to take the breaking particles from, if not itself
// container : "chest" or "furnace", for blocks that hold items (containers.js)
// use      : what happens on right click
// bedSide  : for beds, where the foot is from the head. 1 right, -1 left (beds.js)

const BLOCK_TYPES = {
  AIR: { id: 0, unbreakable: true },
  GRASS: { id: 1, texture: "grass_block_side.png", color: "#5cc447", hardness: 0.6, drop: "dirt", tool: "shovel", particlesFrom: "DIRT" },
  DIRT: { id: 2, texture: "dirt.png", color: "#85542a", hardness: 0.5, drop: "dirt", tool: "shovel" },
  STONE: { id: 3, texture: "stone.png", color: "#737373", hardness: 1.5, blastResistance: 6, drop: "cobblestone", tool: "pickaxe", needsTool: true },
  COAL: { id: 4, texture: "coal_ore.png", color: "#2b2b2b", hardness: 3, drop: "coal", tool: "pickaxe", needsTool: true },
  IRON: { id: 5, texture: "iron_ore.png", color: "#d49b6a", hardness: 3, drop: "iron", tool: "pickaxe", needsTool: true, minLevel: 2 },
  WOOD: { id: 6, texture: "oak_log.png", color: "#a66a38", hardness: 2, drop: "wood", tool: "axe", platform: true },
  LEAVES: { id: 7, texture: "oak_leaves.png", color: "#318521", hardness: 0.2, drop: "leaves", tool: "shears", noDropWith: "axe", bonusDrop: { id: "apple", chance: 0.005 }, platform: true, isLeaves: true },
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
  WOOL: { id: 27, texture: "white_wool.png", color: "#e9ecec", hardness: 0.8, drop: "wool", tool: "shears" },
  SANDSTONE: { id: 32, texture: "sandstone.png", color: "#d8cb9b", hardness: 0.8, drop: "sandstone", tool: "pickaxe", needsTool: true },
  SPRUCE_LOG: { id: 33, texture: "spruce_log.png", color: "#3b2912", hardness: 2, drop: "spruce_log", tool: "axe", platform: true },
  SPRUCE_LEAVES: { id: 34, texture: "spruce_leaves.png", color: "#3d6b45", hardness: 0.2, drop: "spruce_leaves", tool: "shears", noDropWith: "axe", platform: true, isLeaves: true },
  SPRUCE_PLANKS: { id: 35, texture: "spruce_planks.png", color: "#735530", hardness: 2, blastResistance: 3, drop: "spruce_planks", tool: "axe" },
  DANDELION: { id: 36, texture: "dandelion.png", color: "#ffec4f", drop: "dandelion", hardness: 0, passable: true, canStay: (col, row) => canPlantStay(col, row) },
  POPPY: { id: 37, texture: "poppy.png", color: "#ed302c", drop: "poppy", hardness: 0, passable: true, canStay: (col, row) => canPlantStay(col, row) },
  CORNFLOWER: { id: 38, texture: "cornflower.png", color: "#466aeb", drop: "cornflower", hardness: 0, passable: true, canStay: (col, row) => canPlantStay(col, row) },
  OXEYE_DAISY: { id: 39, texture: "oxeye_daisy.png", color: "#f5f5f0", drop: "oxeye_daisy", hardness: 0, passable: true, canStay: (col, row) => canPlantStay(col, row) },
  SHORT_GRASS: { id: 40, texture: "short_grass.png", color: "#6fa045", canCover: true, hardness: 0, passable: true, canStay: (col, row) => canPlantStay(col, row) },
  DEAD_BUSH: { id: 41, texture: "dead_bush.png", color: "#946428", drop: "stick", dropCount: [0, 2], canCover: true, hardness: 0, passable: true, canStay: (col, row) => canDeadBushStay(col, row) },
  CACTUS: { id: 42, texture: "cactus_side.png", color: "#5a8f2d", hardness: 0.4, drop: "cactus", seeThrough: true, isSmaller: true, canStay: (col, row) => canCactusStay(col, row) },
  SUGAR_CANE: { id: 25, texture: "sugar_cane.png", color: "#8fc46a", hardness: 0, drop: "sugar_cane", passable: true, canStay: (col, row) => canCaneStay(col, row) },
};

// Beds are two blocks wide, and can have the head on the left or on the right
const BED_HALVES = [
  ["BED_HEAD_LEFT", 28, "white_bed_head_west.png", 1, false],
  ["BED_FOOT_LEFT", 29, "white_bed_foot_west.png", 1, true],
  ["BED_HEAD_RIGHT", 30, "white_bed_head_east.png", -1, false],
  ["BED_FOOT_RIGHT", 31, "white_bed_foot_east.png", -1, true],
];
for (const [name, id, texture, bedSide, isBedFoot] of BED_HALVES) {
  BLOCK_TYPES[name] = {
    id, texture, bedSide, isBedFoot, color: "#dfe3e3", hardness: 0.2, drop: "bed", particlesFrom: "PLANKS",
    passable: true, isSmaller: true, canStay: (col, row) => isBedWhole(col, row), use: (target) => useBed(target),
  };
}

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

// Also plants that are in the way of building something
function canPlaceInto(id) {
  return isReplaceable(id) || Boolean(id !== undefined && getBlockType(id).canCover);
}

// Blocks that stop you from every side. Air, liquids, platforms and torches don't
function isSolidBlock(id) {
  return !isReplaceable(id) && !getBlockType(id).platform && !getBlockType(id).passable;
}
