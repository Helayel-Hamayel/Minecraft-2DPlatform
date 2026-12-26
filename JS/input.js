// Keyboard and mouse (game.html)

//--------------------------------------------
// Mouse
const mouse = {
  x: 0,
  y: 0,
  worldX: 0,
  worldY: 0,
  isLeftClicked: false,
  isRightClicked: false,
  targetCol: -1,
  targetRow: -1,
  breakProgress: 0,
};

// No browser menu on right click
window.addEventListener("contextmenu", (e) => e.preventDefault());

// Button 0 is left, 2 is right
window.addEventListener("mousedown", (e) => {
  if (isInventoryOpen) return;
  if (e.button === 0) mouse.isLeftClicked = true;
  if (e.button === 2) mouse.isRightClicked = true;
});

window.addEventListener("mouseup", (e) => {
  if (e.button === 0) {
    // Letting go halfway through a block means starting over
    mouse.isLeftClicked = false;
    mouse.breakProgress = 0;
  }
  if (e.button === 2) mouse.isRightClicked = false;
});

// Position inside the canvas
window.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = e.clientX - rect.left;
  mouse.y = e.clientY - rect.top;
});

//--------------------------------------------
// Keyboard
// L  : Swap between textures and flat colors
// E  : Open or close the inventory
// Q  : Throw one of the selected item
// 1-9: Pick a hotbar slot
// ESC: Pause the game, or close the inventory if it is open
const keys = {};

function setPaused(paused) {
  isPaused = paused;
  const menu = document.getElementById("gameMenu");
  if (menu) menu.classList.toggle("active", paused);
}

// The world keeps running behind the inventory, but the player stops reacting
// craftingSize is 2 for the player's own grid and 3 at a crafting table
function toggleInventory(open, craftingSize = 2) {
  if (open) openCrafting(craftingSize);
  setInventoryOpen(open);
  for (const code in keys) keys[code] = false;
  mouse.isLeftClicked = false;
  mouse.isRightClicked = false;
  mouse.breakProgress = 0;
}

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyE" && !e.repeat && !isPaused) {
    toggleInventory(!isInventoryOpen);
    return;
  }

  // Uses e.code because Shift + 1 gives "!" as e.key while sprinting
  const digit = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
  const hotbarIndex = digit ? parseInt(digit[1]) - 1 : -1;

  if (isInventoryOpen) {
    if (e.code === "Escape") toggleInventory(false);
    if (hotbarIndex !== -1 && !e.repeat) swapHoveredWithHotbar(hotbarIndex);
    return;
  }

  keys[e.code] = true;
  if (e.code === "KeyQ" && !e.repeat && !isPaused) throwActiveItem();
  if (hotbarIndex !== -1) selectSlot(hotbarIndex);

  if (e.code === "KeyL") settings.lowLagMode = !settings.lowLagMode;

  if (e.code === "Escape") {
    playSfx(1);
    setPaused(!isPaused);
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

// Back to Game button in the pause menu
onClick(document.getElementById("btgButton"), (e) => {
  e.preventDefault();
  setPaused(false);
});
