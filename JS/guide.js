// The "How to Play" window. Used by the main menu (index.html) and the pause menu (game.html)

const GUIDE_IMAGES = "assets/images/";
const GUIDE_CHEST = "blocks/chest.png";
getPicture(GUIDE_CHEST); // put together from pieces (pictures.js), so it has to be ready before the page opens

// Keys and mouse buttons, then what they do
const GUIDE_CONTROLS = [
  [["A", "D"], "Walk left and right"],
  [["Space", "W"], "Jump, or swim up"],
  [["Shift"], "Sprint"],
  [["Ctrl"], "Crouch: fits through gaps of 2 blocks. Also drops through leaves and dives"],
  [["Space", "+", "Ctrl"], "Crouch jump: gets you on top of 4 blocks instead of 3"],
  [["E"], "Open your inventory"],
  [["1", "-", "9"], "Pick a hotbar slot, or use the mouse wheel"],
  [["Q"], "Throw an item, or the whole stack with Ctrl"],
  [["Esc"], "Pause. Your world is saved by itself"],
  [["L"], "Simple colors, for slow computers"],
];

const GUIDE_ACTIONS = [
  [["Left Click"], "Hold to break a block. Click to hit whatever is in front of you, and hit while falling for more damage"],
  [["Right Click"], "Place a block, or use a chest, furnace, crafting table or bed"],
  [["Hold Right"], "Eat, or pull a bow and let go to shoot"],
  [["Alt", "+", "Right"], "Build a background wall, for houses. Glass makes a window"],
  [["Alt", "+", "Left"], "Break a background wall"],
  [["Alt", "+", "Hold"], "Keep the button down and move the mouse to build a whole wall"],
  [["Shift", "+", "Click"], "In the inventory: move a stack to the other side. Keep the button down and move over more of them to send them all"],
];

// Tool, then what it's for
const GUIDE_TOOLS = [
  ["items/diamond_axe.png", ["blocks/oak_log.png", "blocks/oak_planks.png", "blocks/crafting_table_front.png"], "Wood"],
  ["items/diamond_shovel.png", ["blocks/dirt.png", "blocks/sand.png", "blocks/snow.png"], "Ground"],
  ["items/diamond_pickaxe.png", ["blocks/stone.png", "blocks/iron_ore.png", "blocks/diamond_ore.png"], "Stone and ores. Iron needs a stone one, diamond and redstone an iron one"],
  ["items/diamond_sword.png", ["mobs/zombie.png", "mobs/skeleton.png", "mobs/creeper.png"], "Monsters. A full swing also hits the ones next to it"],
  ["items/shears.png", ["blocks/white_wool.png", "blocks/oak_leaves.png"], "Wool, straight from the sheep"],
];

// Bigger things you can do, and how
const GUIDE_FEATURES = [
  ["blocks/oak_planks.png", "House", "Hold Alt and right click to put a wall behind you, and move the mouse to fill in more. It has to touch a block or another wall. Alt and left click takes it back."],
  [GUIDE_CHEST, "Chest", "The arrow buttons take everything out or put your backpack in, and the lines sort it. Your hotbar stays with you, unless you hold Shift."],
  ["blocks/glass.png", "Windows", "Use glass as a background wall and daylight comes in. A closed house is dark, so add a window or a torch."],
  ["blocks/white_wool.png", "Bed", "Right click it at night to sleep. It needs two free blocks next to each other. No monsters may be close."],
  ["items/shears.png", "Sheep", "Right click a sheep with shears for wool. It grows back once the sheep eats grass."],
  ["items/bow.png", "Bow", "Hold right click for a second for a full shot. You need arrows, from skeletons or treasure. Pick your own up again."],
  ["items/filled_map.png", "Map", "Right click with an empty map to start it. Hold it while you explore and it fills in."],
  ["items/compass_00.png", "Compass", "Points to where you first started."],
  ["blocks/furnace_front.png", "Furnace", "Put fuel like coal or wood at the bottom. Cooks meat, and turns iron ore into iron, sand into glass and logs into charcoal."],
  ["items/sugar_cane.png", "Sugar cane", "Plant it on grass, dirt or sand close to water. Makes paper for maps."],
  ["blocks/poppy.png", "Biomes", "Walk far enough and the land changes: meadows with flowers, snow with spruce trees, and desert with cacti. Wood is rare in the desert, look for a patch of grass."],
  ["blocks/cactus_side.png", "Cactus", "Hurts everyone who touches it, monsters too. Grows on sand, but not right next to another block."],
  ["blocks/spawner.png", "Dungeons", "Small stone rooms in caves with a treasure chest. The cage keeps making monsters until you light the room up or break it."],
];

const GUIDE_TIPS = [
  ["blocks/oak_log.png", "Start with a tree. Logs make planks, and planks make a crafting table and sticks."],
  ["blocks/oak_planks.png", "Turn on the bonus chest when you create a world to start with an axe, a pickaxe, food and some wood."],
  ["blocks/torch.png", "Monsters come out in the dark. Torches keep them away, in caves and around your house."],
  ["mobs/zombie.png", "Zombies and skeletons burn in the morning. Creepers don't!"],
  ["mobs/creeper.png", "Creepers blow up when they are close. Step back in time and they calm down."],
  ["blocks/white_wool.png", "Three wool and three planks make a bed. Sleep in it to skip the night and wake up there if you die."],
  ["items/cooked_beef.png", "Cook meat in a furnace. You heal while you are not hungry."],
  ["blocks/iron_ore.png", "Caves have ores and dungeons with treasure. Bring torches and a sword."],
  ["items/diamond.png", "The pause menu has a tree of advancements. It grows when you earn them, and some are secret."],
  ["blocks/bedrock.png", "Bedrock can't be broken."],
];

//--------------------------------------------
// Building the pages
function guideImage(path) {
  if (path === GUIDE_CHEST) return `<span data-picture="${path}"></span>`;
  return `<img src="${GUIDE_IMAGES}${path}" alt="">`;
}

function guideRow(left, right) {
  return `<section class="guide-row"><span class="guide-left">${left}</span><span>${right}</span></section>`;
}

function guideKeys(keyNames) {
  return keyNames.map((key) => (key === "+" || key === "-" ? key : `<kbd>${key}</kbd>`)).join(" ");
}

// Only the game knows the recipes, so the main menu doesn't have that page
function guideRecipes() {
  return RECIPES.map(({ pattern, key, result, count }) => {
    const cells = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => {
      const id = key[(pattern[row] || "")[col]];
      return `<span class="guide-cell" title="${id ? ITEMS[id].name : ""}" data-item="${id || ""}"></span>`;
    }));
    const amount = count > 1 ? ` x${count}` : "";
    return `<section class="guide-recipe"><span class="guide-grid">${cells.join("")}</span>
      <span class="guide-cell" data-item="${result}"></span><span>${ITEMS[result].name}${amount}</span></section>`;
  }).join("");
}

const GUIDE_PAGES = [
  ["Controls", () => GUIDE_CONTROLS.map(([names, text]) => guideRow(guideKeys(names), text)).join("")],
  ["Actions", () => GUIDE_ACTIONS.map(([names, text]) => guideRow(guideKeys(names), text)).join("")],
  ["Features", () => GUIDE_FEATURES.map(([image, name, text]) => `<section class="guide-tip">${guideImage(image)}<span><b>${name}:</b> ${text}</span></section>`).join("")],
  ["Tools", () => GUIDE_TOOLS.map(([tool, uses, text]) => guideRow(guideImage(tool) + uses.map(guideImage).join(""), text)).join("")],
  ["Recipes", () => guideRecipes()],
  ["Tips", () => GUIDE_TIPS.map(([image, text]) => `<section class="guide-tip">${guideImage(image)}<span>${text}</span></section>`).join("")],
].filter(([name]) => name !== "Recipes" || typeof RECIPES !== "undefined");

//--------------------------------------------
// The window
const guide = document.createElement("section");
guide.id = "guide";
guide.innerHTML = `
  <section class="guide-window">
    <span class="guide-title">How to Play</span>
    <a class="guide-close" href="#">x</a>
    <section class="guide-tabs"></section>
    <section class="guide-page"></section>
  </section>`;
document.body.appendChild(guide);

function showGuidePage(index) {
  const page = guide.querySelector(".guide-page");
  page.innerHTML = GUIDE_PAGES[index][1]();
  page.scrollTop = 0;
  // Some item pictures are put together by the game, so those can't be a normal image
  page.querySelectorAll("[data-picture]").forEach((place) => place.replaceWith(createPictureElement(place.dataset.picture)));
  page.querySelectorAll("[data-item]").forEach((cell) => {
    if (cell.dataset.item) cell.appendChild(createPictureElement(ITEMS[cell.dataset.item].icon));
  });
  guide.querySelectorAll(".guide-tabs a").forEach((tab, i) => tab.classList.toggle("active", i === index));
}

GUIDE_PAGES.forEach(([name], i) => {
  const tab = document.createElement("a");
  tab.href = "#";
  tab.innerText = name;
  onClick(tab, (e) => {
    e.preventDefault();
    playSfx(0);
    showGuidePage(i);
  });
  guide.querySelector(".guide-tabs").appendChild(tab);
});

function openGuide() {
  showGuidePage(0);
  guide.classList.add("active");
}

function closeGuide() {
  playSfx(1);
  guide.classList.remove("active");
}

onClick(guide.querySelector(".guide-close"), (e) => {
  e.preventDefault();
  closeGuide();
});

// Before the game hears it, or it would also close the pause menu
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !guide.classList.contains("active")) return;
  e.stopImmediatePropagation();
  closeGuide();
}, true);

onClick(document.getElementById("guideButton"), (e) => {
  e.preventDefault();
  openGuide();
});
