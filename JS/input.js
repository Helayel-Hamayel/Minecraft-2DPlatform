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
  isTargetWall: false,
  breakProgress: 0, // 0 to 1
};

// No browser menu on right click
window.addEventListener("contextmenu", (e) => e.preventDefault());

// Button 0 is left, 2 is right
window.addEventListener("mousedown", (e) => {
  if (!currentWorld || isInventoryOpen || health.isDead || isSleeping()) return;
  if (e.button === 0) {
    mouse.isLeftClicked = true;
    if (!isPaused) {
      swingArm();
      if (!isBuildingWalls()) attackWithMouse();
    }
  }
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

// Position in the view, in world pixels
window.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * camera.width;
  mouse.y = ((e.clientY - rect.top) / rect.height) * camera.height;
});

// Mouse wheel: down goes to the next hotbar slot, up to the previous one.
// Touchpads send many tiny scrolls, so those are added up first
const SCROLL_PER_SLOT = 50;
let scrolled = 0;

window.addEventListener("wheel", (e) => {
  if (!currentWorld || isPaused || isInventoryOpen || health.isDead || e.deltaY === 0) return;
  if (e.ctrlKey || e.altKey) e.preventDefault(); // not zooming the browser or going back a page

  const isWholeNotch = e.deltaMode !== 0 || Math.abs(e.deltaY) >= SCROLL_PER_SLOT;
  scrolled = isWholeNotch ? Math.sign(e.deltaY) * SCROLL_PER_SLOT : scrolled + e.deltaY;
  if (Math.abs(scrolled) < SCROLL_PER_SLOT) return;

  selectSlot((activeSlotIndex + Math.sign(scrolled) + HOTBAR_SIZE) % HOTBAR_SIZE);
  scrolled = 0;
}, { passive: false });

//--------------------------------------------
// Keyboard
// Ctrl: Crouch
// Alt: Build background walls with the mouse (walls.js)
// L  : Swap between textures and flat colors
// E  : Open or close the inventory
// Q  : Throw one of the selected item, or the whole stack with Ctrl
// 1-9: Pick a hotbar slot
// ESC: Pause the game, or close the inventory if it is open
const keys = {};

function setPaused(paused) {
  isPaused = paused;
  if (paused) saveGame();
  const menu = document.getElementById("gameMenu");
  if (menu) menu.classList.toggle("active", paused);
}

// The world keeps running behind the inventory, but the player stops reacting
// screen is "inventory", "table", "chest" or "furnace", and container is the chest or furnace
function toggleInventory(open, screen = "inventory", container = null) {
  setInventoryOpen(open, screen, container);
  for (const code in keys) keys[code] = false;
  mouse.isLeftClicked = false;
  mouse.isRightClicked = false;
  mouse.breakProgress = 0;
}

// Ctrl and Alt turn other keys into browser shortcuts, like Ctrl + D for a bookmark, and
// Alt on its own opens the menu of the browser
const GAME_KEYS = /^(Key[WASDEQL]|Digit[1-9]|Numpad[1-9]|Space|Arrow\w+)$/;

// Browsers don't let a page stop Ctrl + W, but it can make them ask before closing the tab
window.addEventListener("beforeunload", (e) => {
  if (keys["ControlLeft"] || keys["ControlRight"]) e.preventDefault();
});

// Keys let go of while another window is open are never heard, so they would get stuck
window.addEventListener("blur", () => {
  for (const code in keys) keys[code] = false;
});

window.addEventListener("keydown", (e) => {
  if (!currentWorld) return; // typing the name of a new world
  if (((e.ctrlKey || e.altKey) && GAME_KEYS.test(e.code)) || e.key === "Alt") e.preventDefault();
  if (health.isDead) return;
  if (isSleeping()) {
    if (e.code === "Escape") leaveBed();
    return;
  }

  if (e.code === "KeyE" && !e.repeat && !isPaused) {
    toggleInventory(!isInventoryOpen);
    return;
  }

  // Uses e.code because Shift + 1 gives "!" as e.key while sprinting
  const digit = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
  const hotbarIndex = digit ? parseInt(digit[1]) - 1 : -1;

  if (isInventoryOpen) {
    if (e.code === "Escape") toggleInventory(false);
    if (e.code === "KeyQ" && !e.repeat) throwHovered(e.ctrlKey);
    if (hotbarIndex !== -1 && !e.repeat) swapHoveredWithHotbar(hotbarIndex);
    return;
  }

  keys[e.code] = true;
  if (e.code === "KeyQ" && !e.repeat && !isPaused) throwFromSlot(activeSlotIndex, e.ctrlKey);
  if (hotbarIndex !== -1) selectSlot(hotbarIndex);

  if (e.code === "KeyL") settings.lowLagMode = !settings.lowLagMode;

  if (e.code === "Escape") {
    playSfx(1);
    setPaused(!isPaused);
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "Alt") e.preventDefault();
  keys[e.code] = false;
});

// Back to Game button in the pause menu
onClick(document.getElementById("btgButton"), (e) => {
  e.preventDefault();
  setPaused(false);
});
