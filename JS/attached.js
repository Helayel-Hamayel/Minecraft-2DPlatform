// Things that need something to hold on to, like torches and sugar cane (game.html).
// Which ones and where they can be is canStay in blocks.js

// Turns into an item
function popBlock(col, row) {
  const { drop, dropCount = [1, 1] } = getBlockType(world[col][row]);
  world[col][row] = BLOCKS.AIR;
  const count = randomCount(...dropCount);
  if (drop && count > 0) dropFromBlock(createItem(drop, count), col, row);
}

// They fall off when what holds them is gone. Goes from the bottom up, so all of a tall
// sugar cane breaks at once
function updateAttachedBlocks() {
  const { firstCol, lastCol } = getActiveCols();
  for (let col = firstCol; col <= lastCol; col++) {
    for (let row = GRID_HEIGHT - 1; row >= 0; row--) {
      const { canStay } = getBlockType(world[col][row]);
      if (!canStay || canStay(col, row)) continue;
      // Half a bed just disappears, the other half was the item already
      if (getBlockType(world[col][row]).bedSide) world[col][row] = BLOCKS.AIR;
      else popBlock(col, row);
    }
  }
}
