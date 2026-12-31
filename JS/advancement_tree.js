// The advancement tree and the pop-ups (game.html). Loaded after advancements.js
//
// It's a real tree: the trunk is about your home, the left side is night and monsters, the right
// side is day and travelling, and the roots go down into the caves. Branches are bare until you
// earn what is on them, then they grow leaves.

const TREE_WIDTH = 320; // in Minecraft pixels
const TREE_HEIGHT = 220;
const TREE_GROUND = 146; // everything below is roots
const FRAME_SIZE = 26;
const GROW_MS = 900;

// Where every branch leaves the trunk, and how it bends: [start y, bend x, bend y]
const BRANCHES = {
  not_today: [122, 138, 104], friendly_fire: [122, 96, 104], point_taken: [122, 60, 124],
  untouchable: [86, 138, 66], from_above: [86, 96, 60], return_to_sender: [86, 56, 82],
  barbecue: [122, 182, 104], florist: [122, 224, 104], off_the_map: [122, 262, 126],
  around_the_world: [86, 182, 66], leap_of_faith: [86, 226, 60],
  smash_and_grab: [150, 140, 164], deep_pockets: [150, 118, 196],
  lights_out: [150, 180, 164], rock_bottom: [150, 204, 198],
};

const treeWindow = document.getElementById("advancements");
const treeCanvas = document.getElementById("advancementTree");
const treeCtx = treeCanvas.getContext("2d");
const treeTip = document.getElementById("advancementTip");
treeCanvas.width = TREE_WIDTH;
treeCanvas.height = TREE_HEIGHT;

let treeOpenedAt = 0;
let hoveredAdvancement = null;
const freshAdvancements = new Set(); // earned since the tree was last open, those grow while you watch

//--------------------------------------------
// Icons. Some are small drawings, or need a different size to look right
const DRAWN_ICONS = {
  "sky/clock": (target) => {
    target.fillStyle = "#cfd6e6";
    target.beginPath();
    target.arc(8, 8, 7, 0, Math.PI * 2);
    target.fill();
    target.globalCompositeOperation = "destination-out";
    target.beginPath();
    target.arc(12, 6, 6, 0, Math.PI * 2);
    target.fill();
    target.globalCompositeOperation = "source-over";
  },
  "items/feather": (target) => {
    target.fillStyle = "#e6e6e6";
    target.fillRect(7, 1, 2, 9);
    target.fillStyle = "#c23b3b";
    target.fillRect(4, 8, 8, 2);
    target.fillRect(5, 10, 6, 2);
    target.fillRect(6, 12, 4, 2);
    target.fillRect(7, 14, 2, 1);
  },
  "items/house": (target) => {
    target.fillStyle = "#b8945f"; // planks
    target.fillRect(2, 7, 12, 8);
    target.fillStyle = "#8a3b2e"; // roof
    for (let row = 0; row < 6; row++) target.fillRect(7 - row, 1 + row, 2 + row * 2, 1);
    target.fillRect(0, 7, 16, 1);
    target.fillStyle = "#5b3d1e"; // door
    target.fillRect(4, 10, 3, 5);
    target.fillStyle = "#ffe08a"; // window with light on
    target.fillRect(9, 9, 3, 3);
  },
  "items/chest_icon": (target) => {
    const chest = getPicture(ITEMS.chest.icon);
    if (isPictureReady(chest)) target.drawImage(chest, 0, 0, 16, 16);
  },
};

function drawAdvancementIcon(target, icon) {
  if (DRAWN_ICONS[icon]) {
    // On its own canvas, or the moon would cut a hole in the tree
    const drawing = document.createElement("canvas");
    drawing.width = 16;
    drawing.height = 16;
    DRAWN_ICONS[icon](drawing.getContext("2d"));
    target.drawImage(drawing, 0, 0);
    return;
  }
  const picture = getPicture(icon);
  if (!isPictureReady(picture)) return;
  // Animated ones have all their frames below each other
  const width = picture.naturalWidth || picture.width;
  target.drawImage(picture, 0, 0, width, width, 0, 0, 16, 16);
}

//--------------------------------------------
// Drawing the world around the tree
const TREE_NOISE = Array.from({ length: 512 }, (_, i) => seededRandom(i, 0, 99));

function drawTiles(path, y, rows, darkness = 0) {
  const picture = getPicture(path);
  if (!isPictureReady(picture)) return;
  for (let row = 0; row < rows; row++) {
    for (let x = 0; x < TREE_WIDTH; x += 16) treeCtx.drawImage(picture, 0, 0, 16, 16, x, y + row * 16, 16, 16);
  }
  treeCtx.fillStyle = `rgba(0, 0, 0, ${darkness})`;
  treeCtx.fillRect(0, y, TREE_WIDTH, rows * 16);
}

function drawTreeSky() {
  const sky = treeCtx.createLinearGradient(0, 0, TREE_WIDTH, 0);
  sky.addColorStop(0, "#0a0d22");
  sky.addColorStop(0.32, "#2a2350");
  sky.addColorStop(0.5, "#b3586a");
  sky.addColorStop(0.62, "#e8a873");
  sky.addColorStop(1, "#87ceeb");
  treeCtx.fillStyle = sky;
  treeCtx.fillRect(0, 0, TREE_WIDTH, TREE_GROUND);

  treeCtx.fillStyle = "#fff";
  for (let i = 0; i < 45; i++) {
    const x = TREE_NOISE[i] * 125;
    treeCtx.globalAlpha = (1 - x / 130) * (0.5 + TREE_NOISE[i + 50] * 0.5);
    treeCtx.fillRect(Math.floor(x), Math.floor(TREE_NOISE[i + 100] * (TREE_GROUND - 20)), 1, 1);
  }
  treeCtx.globalAlpha = 1;
  treeCtx.globalCompositeOperation = "lighter";
  if (isPictureReady(moonPictures[0])) treeCtx.drawImage(moonPictures[0], -14, -18, 84, 84);
  if (isPictureReady(sunPicture)) treeCtx.drawImage(sunPicture, 250, -18, 84, 84);
  treeCtx.globalCompositeOperation = "source-over";
}

function drawTreeGround() {
  drawTiles("blocks/stone.png", TREE_GROUND + 16, 3, 0.5);
  drawTiles("blocks/bedrock.png", TREE_HEIGHT - 10, 1, 0.3);
  drawTiles("blocks/dirt.png", TREE_GROUND + 10, 1, 0.3);
  drawTiles("blocks/grass_block_side.png", TREE_GROUND, 1);
}

//--------------------------------------------
// The tree itself, square by square so it looks like the rest of the game
const BARK = ["#6b5130", "#5c4527", "#7a5f3a"];
const DEAD_BARK = ["#5f5a52", "#524d46", "#6b665d"];

function drawWood(points, colors) {
  treeCtx.fillStyle = "#241a0e";
  for (const [x, y, size] of points) treeCtx.fillRect(Math.round(x - size / 2) - 1, Math.round(y - size / 2) - 1, Math.round(size) + 2, Math.round(size) + 2);
  points.forEach(([x, y, size], i) => {
    treeCtx.fillStyle = colors[Math.floor(TREE_NOISE[(i * 7) % 512] * colors.length)];
    treeCtx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), Math.round(size), Math.round(size));
  });
}

function drawTrunk() {
  for (let y = 22; y < 166; y += 2) {
    const flare = Math.max(0, (y - 118) / 40) ** 2 * 15; // wider at the bottom
    const half = Math.round(3 + (y / 158) * 5 + flare);
    const left = Math.round(TREE_WIDTH / 2 + Math.sin(y * 0.06) * 1.5) - half;
    treeCtx.fillStyle = "#241a0e";
    treeCtx.fillRect(left - 1, y, half * 2 + 2, 2);
    // The bark goes up and down in stripes
    for (let x = 0; x < half * 2; x += 2) {
      const stripe = Math.floor((x + TREE_NOISE[Math.floor(y / 14)] * 6) / 2);
      treeCtx.fillStyle = BARK[Math.floor(TREE_NOISE[(stripe * 13 + Math.floor(y / 10) * 5) % 512] * BARK.length)];
      treeCtx.fillRect(left + x, y, 2, 2);
    }
  }
}

function drawBranch(id, isEarned) {
  const [startY, bendX, bendY] = BRANCHES[id];
  const { x, y } = ADVANCEMENTS[id];
  const points = [];
  for (let t = 0; t <= 1; t += 0.012) {
    const back = 1 - t;
    points.push([
      back * back * (TREE_WIDTH / 2) + 2 * back * t * bendX + t * t * x,
      back * back * startY + 2 * back * t * bendY + t * t * y,
      7 - t * 4,
    ]);
  }
  drawWood(points, isEarned ? BARK : DEAD_BARK);
}

const LEAF_COLORS = {
  night: ["#1f4d3f", "#2a6350", "#17392f", "#3a7a66"],
  day: ["#4f9a2f", "#66b53c", "#3b7a24", "#86cc55"],
  home: ["#3f7f33", "#549a40", "#2f6327", "#c9593f"],
  gold: ["#f2c94c", "#ffe08a", "#d9a520", "#fff3c4"],
};

function getLeafColors(id, x) {
  if (id === "world_tree") return LEAF_COLORS.gold;
  if (x === TREE_WIDTH / 2) return LEAF_COLORS.home;
  return x < TREE_WIDTH / 2 ? LEAF_COLORS.night : LEAF_COLORS.day;
}

// A cloud of leaves that moves a little in the wind
function drawLeaves(id, growth, time) {
  const { x, y } = ADVANCEMENTS[id];
  const colors = getLeafColors(id, x);
  const size = id === "world_tree" ? 34 : 24;
  const seed = Math.floor(x * 3 + y);
  for (let i = 0; i < 90; i++) {
    const angle = TREE_NOISE[(seed + i * 2) % 512] * Math.PI * 2;
    const distance = Math.sqrt(TREE_NOISE[(seed + i * 2 + 1) % 512]) * size * growth;
    const wind = Math.sin(time * 0.0015 + x * 0.05 + i) * 0.8;
    treeCtx.fillStyle = colors[i % colors.length];
    treeCtx.fillRect(Math.round(x + Math.cos(angle) * distance * 1.15 + wind), Math.round(y + Math.sin(angle) * distance * 0.8), 4, 4);
  }
}

// Roots don't have leaves, so those glow and get crystals
function drawRootGlow(id, growth, time) {
  const { x, y } = ADVANCEMENTS[id];
  const radius = (30 + Math.sin(time * 0.003 + x) * 2) * growth;
  if (radius <= 0) return;
  const glow = treeCtx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, "rgba(255, 190, 90, 0.75)");
  glow.addColorStop(1, "rgba(255, 140, 40, 0)");
  treeCtx.fillStyle = glow;
  treeCtx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  const colors = ["#6ff0e6", "#d9fffb", "#ff5a4a", "#ffe08a"];
  for (let i = 0; i < 12; i++) {
    const angle = TREE_NOISE[(x + i * 3) % 512] * Math.PI * 2;
    const distance = (15 + TREE_NOISE[(y + i * 5) % 512] * 11) * growth;
    treeCtx.fillStyle = colors[i % colors.length];
    treeCtx.fillRect(Math.round(x + Math.cos(angle) * distance), Math.round(y + Math.sin(angle) * distance), 2, 2);
  }
}

function drawAdvancement(id, isEarned) {
  const { x, y, icon, kind, isHidden } = ADVANCEMENTS[id];
  const frame = getPicture(`ui/${kind}_frame_${isEarned ? "obtained" : "unobtained"}.png`);
  if (isPictureReady(frame)) treeCtx.drawImage(frame, x - FRAME_SIZE / 2, y - FRAME_SIZE / 2);

  if (isHidden && !isEarned) {
    treeCtx.fillStyle = "#e0e0e0";
    for (const [dx, dy, w, h] of [[-3, -5, 6, 2], [-4, -4, 2, 2], [2, -4, 2, 3], [0, -1, 3, 2], [-1, 0, 2, 2], [-1, 4, 2, 2]]) treeCtx.fillRect(x + dx, y + dy, w, h);
  } else {
    treeCtx.save();
    treeCtx.translate(x - 8, y - 8);
    if (!isEarned) treeCtx.globalAlpha = 0.65;
    drawAdvancementIcon(treeCtx, icon);
    treeCtx.restore();
  }
  if (id !== hoveredAdvancement) return;
  treeCtx.strokeStyle = "#fff";
  treeCtx.strokeRect(x - FRAME_SIZE / 2 + 0.5, y - FRAME_SIZE / 2 + 0.5, FRAME_SIZE - 1, FRAME_SIZE - 1);
}

function drawTree(time) {
  if (!treeWindow.classList.contains("active")) return;
  requestAnimationFrame(drawTree);

  const isEarned = (id) => advancements.done[id] !== undefined;
  const getGrowth = (id) => (freshAdvancements.has(id) ? Math.max(0, Math.min(1, (time - treeOpenedAt - 300) / GROW_MS)) : 1);
  const ids = Object.keys(ADVANCEMENTS);
  const branches = Object.keys(BRANCHES).sort((a, b) => Number(isEarned(a)) - Number(isEarned(b)));

  treeCtx.imageSmoothingEnabled = false;
  drawTreeSky();
  drawTreeGround();
  const isRoot = (id) => ADVANCEMENTS[id].y > TREE_GROUND;
  for (const id of ids) if (isRoot(id) && isEarned(id)) drawRootGlow(id, getGrowth(id), time);
  for (const id of branches) drawBranch(id, isEarned(id));
  drawTrunk();
  for (const id of ids) if (!isRoot(id) && isEarned(id)) drawLeaves(id, getGrowth(id), time);
  for (const id of ids) drawAdvancement(id, isEarned(id));
}

//--------------------------------------------
// Pointing at one shows what it is
function showTreeTip(id) {
  hoveredAdvancement = id;
  treeTip.classList.toggle("active", id !== null);
  if (id === null) return;

  const { name, text, hint, isHidden, progress, x, y } = ADVANCEMENTS[id];
  const isEarned = advancements.done[id] !== undefined;
  const isSecret = isHidden && !isEarned;
  const lines = [
    ["tip-name", isSecret ? "???" : name],
    ["tip-text", isSecret ? hint : text],
  ];
  if (isEarned) lines.push(["tip-done", `Earned on day ${Math.floor(advancements.done[id] / DAY_TICKS) + 1}`]);
  else if (progress) lines.push(["tip-progress", progress()]);
  treeTip.replaceChildren(...lines.map(([className, content]) => {
    const line = document.createElement("span");
    line.className = className;
    line.innerText = content;
    return line;
  }));

  // On the side with the most room
  const isLeft = x > TREE_WIDTH / 2;
  treeTip.style.left = isLeft ? "auto" : `${x + 18}px`;
  treeTip.style.right = isLeft ? `${TREE_WIDTH - x + 18}px` : "auto";
  treeTip.style.top = y < TREE_HEIGHT / 2 ? `${y - 12}px` : "auto";
  treeTip.style.bottom = y < TREE_HEIGHT / 2 ? "auto" : `${TREE_HEIGHT - y - 12}px`;
}

function findAdvancementAt(event) {
  const area = treeCanvas.getBoundingClientRect();
  const mouseX = ((event.clientX - area.left) / area.width) * TREE_WIDTH;
  const mouseY = ((event.clientY - area.top) / area.height) * TREE_HEIGHT;
  const half = FRAME_SIZE / 2;
  const found = Object.entries(ADVANCEMENTS).find(([, { x, y }]) => Math.abs(mouseX - x) <= half && Math.abs(mouseY - y) <= half);
  return found ? found[0] : null;
}

treeCanvas.addEventListener("mousemove", (event) => {
  const id = findAdvancementAt(event);
  if (id !== hoveredAdvancement) showTreeTip(id);
});
treeCanvas.addEventListener("mouseleave", () => showTreeTip(null));

function openTree() {
  document.getElementById("advancementCount").innerText = `${Object.keys(advancements.done).length} / ${ADVANCEMENT_COUNT}`;
  treeWindow.classList.add("active");
  treeOpenedAt = performance.now();
  showTreeTip(null);
  requestAnimationFrame(drawTree);
}

function closeTree() {
  playSfx(1);
  treeWindow.classList.remove("active");
  freshAdvancements.clear();
}

onClick(document.getElementById("advancementsButton"), (e) => {
  e.preventDefault();
  openTree();
});
onClick(document.getElementById("closeAdvancements"), (e) => {
  e.preventDefault();
  closeTree();
});

// Before the game hears it, or it would also close the pause menu
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !treeWindow.classList.contains("active")) return;
  e.stopImmediatePropagation();
  closeTree();
}, true);

//--------------------------------------------
// The pop-up in the corner. If you earn more at once, they wait for each other
const TOAST_MS = 5000;
const TOAST_SLIDE_MS = 600;
const TOAST_TITLES = { task: "Advancement Made!", goal: "Goal Reached!", challenge: "Challenge Complete!" };
const toast = document.getElementById("toast");
const waitingToasts = [];
let isToastShown = false;

function showNextToast() {
  const id = waitingToasts.shift();
  isToastShown = id !== undefined;
  if (!isToastShown) return;

  const { name, icon, kind } = ADVANCEMENTS[id];
  toast.className = kind;
  document.getElementById("toastTitle").innerText = TOAST_TITLES[kind];
  document.getElementById("toastName").innerText = name;
  const iconCtx = document.getElementById("toastIcon").getContext("2d");
  iconCtx.clearRect(0, 0, 16, 16);
  drawAdvancementIcon(iconCtx, icon);

  toast.classList.add("active");
  setTimeout(() => toast.classList.remove("active"), TOAST_MS);
  setTimeout(showNextToast, TOAST_MS + TOAST_SLIDE_MS);
}

function showAdvancement(id) {
  freshAdvancements.add(id);
  waitingToasts.push(id);
  if (!isToastShown) showNextToast();
}

// Loaded now, so they are there when you need them
for (const { icon, kind } of Object.values(ADVANCEMENTS)) {
  if (!DRAWN_ICONS[icon]) getPicture(icon);
  getPicture(`ui/${kind}_frame_obtained.png`);
  getPicture(`ui/${kind}_frame_unobtained.png`);
}
