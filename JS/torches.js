// Torches: where they can be, and how they look (game.html). Loaded after light.js

const TORCH_LEAN = 0.38; // about 22 degrees, for torches on the side of a block

// What a torch at this place would hang on to: "floor", "left", "right", "wall" (the
// background wall) or null if there is nothing
function getTorchSupport(col, row) {
  const isSolid = (c, r) => isInsideWorld(c, r) && isSolidBlock(world[c][r]);
  if (isSolid(col, row + 1)) return "floor";
  if (isSolid(col - 1, row)) return "left";
  if (isSolid(col + 1, row)) return "right";
  return getWallBlock(col, row) !== null ? "wall" : null;
}

function drawTorch(type, col, row, target) {
  const support = getTorchSupport(col, row);
  const lean = { left: TORCH_LEAN, right: -TORCH_LEAN }[support] || 0;
  const side = { left: -1, right: 1 }[support] || 0;
  const height = support === "floor" ? 0 : BLOCK_SIZE * 0.2; // wall torches hang a bit higher

  target.save();
  target.translate((col + 0.5 + side * 0.42) * BLOCK_SIZE, (row + 1) * BLOCK_SIZE - height);
  target.rotate(lean);
  if (usesTexture(type)) {
    target.drawImage(type.image, -BLOCK_SIZE / 2, -BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
  } else {
    target.fillStyle = "#8a5a33";
    target.fillRect(-2, -16, 4, 16);
    target.fillStyle = type.color;
    target.fillRect(-2, -20, 4, 5);
  }
  target.restore();
}
