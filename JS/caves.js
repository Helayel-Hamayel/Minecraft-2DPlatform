// Caves, their entrances and the dungeons with treasure (game.html). Loaded after terrain.js
//
// Like the rest of new land, all of it is worked out from the position alone.

const CAVE_ROOF = 9; // solid rows kept under the surface, so lakes don't leak into caves
const MIN_CAVE_HEIGHT = 4; // Steve is 3 blocks tall

// Like smoothNoise in terrain.js, but for a place instead of a line. From -1 to 1
function smoothNoise2D(x, y, periodX, periodY, salt) {
  const pointX = Math.floor(x / periodX);
  const pointY = Math.floor(y / periodY);
  const tx = x / periodX - pointX;
  const ty = y / periodY - pointY;
  const blendX = tx * tx * (3 - 2 * tx);
  const blendY = ty * ty * (3 - 2 * ty);
  const mix = (a, b, t) => a + (b - a) * t;
  const top = mix(seededRandom(pointX, pointY, salt), seededRandom(pointX + 1, pointY, salt), blendX);
  const bottom = mix(seededRandom(pointX, pointY + 1, salt), seededRandom(pointX + 1, pointY + 1, salt), blendX);
  return mix(top, bottom, blendY) * 2 - 1;
}

//--------------------------------------------
// Caves
// Long winding tunnels follow the line where the noise is close to 0, and big rooms are where
// another one is high. Both get a bit wider further down
function isCave(col, row, floorRow) {
  const depth = row - floorRow;
  if (depth < CAVE_ROOF || row > GRID_HEIGHT - 7) return false;

  const deepness = depth / (GRID_HEIGHT - SURFACE_ROW);
  const tunnel = smoothNoise2D(col, row, 38, 24, 50) + smoothNoise2D(col, row, 13, 9, 51) * 0.25;
  if (Math.abs(tunnel) < 0.08 + deepness * 0.03) return true;
  return smoothNoise2D(col, row, 32, 15, 52) > 0.72 - deepness * 0.08;
}

//--------------------------------------------
// Entrances: a slope from the surface down to the caves
const ENTRANCE_SECTION = 80; // at most one entrance every so many columns
const ENTRANCE_LENGTH = 44;
const ENTRANCE_TOP = 16; // the part that is close enough to the surface to matter there
const ENTRANCE_CHANCE = 0.85;
const ENTRANCE_TRIES = 8;
const entrances = new Map();

// No flooded caves, and the trees in the desert have to stay
function isGoodEntrancePlace(startCol, direction) {
  for (let i = -4; i <= ENTRANCE_TOP; i++) {
    const col = startCol + i * direction;
    if (isShore(col) || isOasis(col)) return false;
  }
  return true;
}

function findEntrance(section) {
  if (!entrances.has(section)) {
    let found = null;
    if (seededRandom(section, 0, 60) < ENTRANCE_CHANCE) {
      const middle = section * ENTRANCE_SECTION + ENTRANCE_SECTION / 2;
      for (let i = 0; i < ENTRANCE_TRIES && !found; i++) {
        const direction = seededRandom(section, i, 61) < 0.5 ? -1 : 1;
        const startCol = middle - direction * Math.floor(6 + seededRandom(section, i, 62) * 32);
        if (isGoodEntrancePlace(startCol, direction)) found = { startCol, direction, row: getFloorRow(startCol) };
      }
    }
    entrances.set(section, found);
  }
  return entrances.get(section);
}

// First and last open row of the entrance in this column, or null
function getEntranceRows(col) {
  const entrance = findEntrance(Math.floor(col / ENTRANCE_SECTION));
  if (!entrance) return null;
  const steps = (col - entrance.startCol) * entrance.direction;
  if (steps < 0 || steps > ENTRANCE_LENGTH) return null;

  const middle = entrance.row + steps * 0.85 + smoothNoise(col, 7, 63) * 1.2;
  return { first: Math.round(middle - 2), last: Math.round(middle + 2) };
}

// Where it is still close to the surface it has no roof, a thin one would only fall down.
// Looks a few columns ahead too, so no thin pillars are left standing in the opening
function isEntranceOpen(col) {
  if (getEntranceRows(col) === null) return false;
  const { direction } = findEntrance(Math.floor(col / ENTRANCE_SECTION));
  for (let i = 0; i <= 6; i++) {
    const rows = getEntranceRows(col + i * direction);
    if (rows !== null && rows.first < getFloorRow(col + i * direction) + 5) return true;
  }
  return false;
}

//--------------------------------------------
// Dungeons: small cobblestone rooms with a chest and a spawner, always next to a cave
const DUNGEON_AREA_COLS = 44; // at most one for every area of this size
const DUNGEON_AREA_ROWS = 30;
const DUNGEON_CHANCE = 0.35;
const DUNGEON_WIDTH = 9; // with walls
const DUNGEON_HEIGHT = 6;
const DUNGEON_TRIES = 12;
const dungeons = new Map();

function findDungeon(areaX, areaY) {
  const key = `${areaX},${areaY}`;
  if (!dungeons.has(key)) {
    let found = null;
    if (seededRandom(areaX, areaY, 70) < DUNGEON_CHANCE) {
      for (let i = 0; i < DUNGEON_TRIES && !found; i++) {
        const col = areaX * DUNGEON_AREA_COLS + Math.floor(seededRandom(areaX * 100 + i, areaY, 71) * (DUNGEON_AREA_COLS - DUNGEON_WIDTH));
        const row = areaY * DUNGEON_AREA_ROWS + Math.floor(seededRandom(areaX * 100 + i, areaY, 72) * (DUNGEON_AREA_ROWS - DUNGEON_HEIGHT));
        if (isGoodDungeonPlace(col, row)) found = { col, row };
      }
      // The chest stands against the left or the right wall
      if (found) found.chestCol = found.col + (seededRandom(areaX, areaY, 73) < 0.5 ? 1 : DUNGEON_WIDTH - 2);
    }
    dungeons.set(key, found);
  }
  return dungeons.get(key);
}

// Deep enough, and with a cave to walk in from on exactly one side
function isGoodDungeonPlace(col, row) {
  const lastCol = col + DUNGEON_WIDTH - 1;
  const lastRow = row + DUNGEON_HEIGHT - 1;
  if (lastRow > GRID_HEIGHT - 8) return false;
  for (let c = col; c <= lastCol; c++) {
    if (row < getFloorRow(c) + CAVE_ROOF) return false;
  }
  const isOpenAt = (c) => [2, 3, 4].every((r) => isCave(c, row + r, getFloorRow(c)));
  return isOpenAt(col - 1) !== isOpenAt(lastCol + 1);
}

// The block a dungeon puts here, or null if there is none
function getDungeonBlock(col, row) {
  const dungeon = findDungeon(Math.floor(col / DUNGEON_AREA_COLS), Math.floor(row / DUNGEON_AREA_ROWS));
  if (!dungeon) return null;
  const x = col - dungeon.col;
  const y = row - dungeon.row;
  if (x < 0 || y < 0 || x >= DUNGEON_WIDTH || y >= DUNGEON_HEIGHT) return null;

  const isFloor = y === DUNGEON_HEIGHT - 1;
  const isSide = x === 0 || x === DUNGEON_WIDTH - 1;
  // The wall is open where the cave comes in
  if (isSide && y > 1 && !isFloor) {
    const outside = x === 0 ? col - 1 : col + 1;
    if ([2, 3, 4].every((r) => isCave(outside, dungeon.row + r, getFloorRow(outside)))) return BLOCKS.AIR;
  }
  if (isFloor || isSide || y === 0) {
    const isMossy = seededRandom(col, row, 74) < (isFloor ? 0.75 : 0.35);
    return isMossy ? BLOCKS.MOSSY_COBBLESTONE : BLOCKS.COBBLESTONE;
  }
  if (y !== DUNGEON_HEIGHT - 2) return BLOCKS.AIR;
  if (x === Math.floor(DUNGEON_WIDTH / 2)) return BLOCKS.SPAWNER;
  return col === dungeon.chestCol ? BLOCKS.CHEST : BLOCKS.AIR;
}

//--------------------------------------------
// Digs everything above out of a finished column of ground
function carveColumn(column, col, floorRow) {
  let openRows = 0;
  for (let row = floorRow + CAVE_ROOF; row < GRID_HEIGHT; row++) {
    if (isCave(col, row, floorRow)) {
      column[row] = BLOCKS.AIR;
      openRows++;
      continue;
    }
    // Too low to walk through: dig a bit further down
    if (openRows > 0 && openRows < MIN_CAVE_HEIGHT && row < GRID_HEIGHT - 6) {
      column[row] = BLOCKS.AIR;
      openRows++;
    } else {
      openRows = 0;
    }
  }

  const entrance = getEntranceRows(col);
  if (entrance) {
    const first = isEntranceOpen(col) ? floorRow : entrance.first;
    for (let row = first; row <= entrance.last; row++) column[row] = BLOCKS.AIR;
  }

  for (let row = floorRow + CAVE_ROOF; row < GRID_HEIGHT; row++) {
    const block = getDungeonBlock(col, row);
    if (block !== null) column[row] = block;
  }
}

//--------------------------------------------
// Treasure. Like in Minecraft there are a few draws from every list, and the higher the
// weight the more often something comes up
const TREASURE = [
  {
    least: 1,
    most: 3,
    items: [
      { id: "iron_ingot", weight: 20, least: 1, most: 4 },
      { id: "bread", weight: 20, least: 1, most: 3 },
      { id: "apple", weight: 15, least: 1, most: 3 },
      { id: "leather", weight: 10, least: 1, most: 4 },
      { id: "iron_pickaxe", weight: 5, least: 1, most: 1 },
      { id: "iron_sword", weight: 5, least: 1, most: 1 },
      { id: "diamond", weight: 5, least: 1, most: 2 },
    ],
  },
  {
    least: 2,
    most: 4,
    items: [
      { id: "coal", weight: 15, least: 2, most: 6 },
      { id: "torch", weight: 15, least: 2, most: 8 },
      { id: "stick", weight: 10, least: 1, most: 5 },
      { id: "redstone", weight: 15, least: 1, most: 4 },
      { id: "iron_ingot", weight: 10, least: 1, most: 3 },
      { id: "cooked_beef", weight: 8, least: 1, most: 2 },
    ],
  },
  {
    least: 2,
    most: 2,
    items: [
      { id: "string", weight: 15, least: 1, most: 6 },
      { id: "arrow", weight: 10, least: 2, most: 8 },
      { id: "bone", weight: 10, least: 1, most: 6 },
      { id: "gunpowder", weight: 10, least: 1, most: 6 },
      { id: "rotten_flesh", weight: 10, least: 1, most: 6 },
    ],
  },
];

function randomCount(least, most) {
  return least + Math.floor(Math.random() * (most - least + 1));
}

function drawTreasure(items) {
  let ticket = Math.random() * items.reduce((sum, item) => sum + item.weight, 0);
  return items.find((item) => (ticket -= item.weight) < 0) || items[0];
}

// Every stack lands in a random empty slot
function fillTreasureChest({ slots }, loot = TREASURE) {
  for (const { least, most, items } of loot) {
    for (let i = randomCount(least, most); i > 0; i--) {
      const { id, least: fewest, most: highest } = drawTreasure(items);
      const empty = slots.map((_, slot) => slot).filter((slot) => !slots[slot]);
      slots[empty[Math.floor(Math.random() * empty.length)]] = createItem(id, randomCount(fewest, highest));
    }
  }
}

// Spawners have to be switched on
function addSpawners(col) {
  for (let row = 0; row < GRID_HEIGHT; row++) {
    if (world[col][row] === BLOCKS.SPAWNER) addSpawner(col, row);
  }
}

// Chests that came with new land need their contents
function addDungeonContents(col) {
  addSpawners(col);
  for (let row = 0; row < GRID_HEIGHT; row++) {
    if (world[col][row] !== BLOCKS.CHEST) continue;
    createContainer("chest", col, row);
    fillTreasureChest(getContainer(col, row));
    getContainer(col, row).isTreasure = true;
  }
}
