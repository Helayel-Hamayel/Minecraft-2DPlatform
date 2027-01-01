// The screens to pick, create, rename and delete a world (game.html). Loaded before game.js

const DEFAULT_WORLD_NAME = "New World";
const BIOME_NAMES = { Meadow: "Meadow", Snow: "Snowy Plains", Desert: "Desert" };

const worldScreen = document.getElementById("worldScreen");
const worldList = document.getElementById("worldList");
const worldDialog = document.getElementById("worldDialog");
const worldNameInput = document.getElementById("worldName");
const dialogButton = document.getElementById("dialogConfirm");

let selectedWorld = null;
let wantsBonusChest = false;
let confirmDialog = null; // what the first button of the open dialog does

function openWorld(id) {
  changePage(0, `game.html?${new URLSearchParams({ world: id })}`, "Loading World", "Building terrain");
}

//--------------------------------------------
// The list
function createText(className, text) {
  const element = document.createElement("span");
  element.className = className;
  element.innerText = text;
  return element;
}

function createWorldCard(saved) {
  const image = document.createElement("img");
  const place = saved.lastBiome || saved.biome; // where you left
  image.src = `assets/images/biomes/${place.toLowerCase()}.png`;
  image.alt = "";

  const details = document.createElement("section");
  const played = new Date(saved.lastPlayed).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const day = Math.floor(saved.ticks / 24000) + 1;
  details.append(
    createText("world-name", saved.name),
    createText("world-info", `Last played ${played}`),
    createText("world-info", `Survival Mode, Day ${day}, ${BIOME_NAMES[place]}`),
  );

  const card = document.createElement("section");
  card.className = "world-card";
  card.append(image, details);
  onClick(card, () => selectWorld(saved));
  card.addEventListener("dblclick", () => openWorld(saved.id));
  return card;
}

function selectWorld(saved) {
  selectedWorld = saved;
  const worlds = getWorlds();
  [...worldList.children].forEach((card, i) => {
    card.classList.toggle("selected", Boolean(saved) && worlds[i].id === saved.id);
  });
  for (const id of ["playWorld", "renameWorld", "deleteWorld"]) {
    document.getElementById(id).classList.toggle("disabled", !saved);
  }
}

// Nothing is selected until you click on a world
function renderWorldList() {
  worldList.replaceChildren(...getWorlds().map(createWorldCard));
  selectWorld(null);
}

//--------------------------------------------
// The dialog. With a name it shows the text box, otherwise the question
function openDialog({ title, text = "", name = null, hasOptions = false, button, confirm }) {
  document.getElementById("dialogTitle").innerText = title;
  document.getElementById("dialogText").innerText = text;
  dialogButton.firstElementChild.innerText = button;
  worldDialog.classList.toggle("with-name", name !== null);
  worldDialog.classList.toggle("with-options", hasOptions);
  worldDialog.classList.add("active");
  confirmDialog = confirm;
  worldNameInput.value = name || "";
  worldNameInput.blur();
}

function closeDialog() {
  worldDialog.classList.remove("active");
  confirmDialog = null;
}

function getTypedName() {
  return worldNameInput.value.trim() || DEFAULT_WORLD_NAME;
}

function setBonusChest(isOn) {
  wantsBonusChest = isOn;
  document.querySelector("#bonusChest span").innerText = `Bonus Chest: ${isOn ? "ON" : "OFF"}`;
}

function askForNewWorld() {
  setBonusChest(false);
  openDialog({
    title: "Create New World",
    text: "You start in a random biome. Walk far enough and you find the others.",
    name: getFreeName(DEFAULT_WORLD_NAME),
    hasOptions: true,
    button: "Create New World",
    confirm: () => {
      const created = createWorld(getTypedName(), wantsBonusChest);
      if (created) {
        openWorld(created.id);
        return;
      }
      openDialog({
        title: "Saving is turned off",
        text: "This browser doesn't let the game save anything. You can still play, but the world is gone when you leave.",
        button: "Play Anyway",
        confirm: () => changePage(0, `game.html?biome=${getRandomBiome()}`, "Loading World", "Building terrain"),
      });
    },
  });
}

function askForNewName() {
  openDialog({
    title: "Edit World",
    name: selectedWorld.name,
    button: "Save",
    confirm: () => {
      const name = getTypedName();
      if (name !== selectedWorld.name) updateWorldInfo(selectedWorld.id, { name: getFreeName(name) });
      closeDialog();
      renderWorldList();
    },
  });
}

function askToDelete() {
  openDialog({
    title: "Are you sure you want to delete this world?",
    text: `"${selectedWorld.name}" will be lost forever! (A long time!)`,
    button: "Delete",
    confirm: () => {
      deleteWorld(selectedWorld.id);
      closeDialog();
      renderWorldList();
    },
  });
}

//--------------------------------------------
function onButton(id, handler) {
  onClick(document.getElementById(id), (event) => {
    event.preventDefault();
    if (!event.currentTarget.classList.contains("disabled")) handler();
  });
}

function showWorldList() {
  worldScreen.classList.add("active");
  onButton("playWorld", () => openWorld(selectedWorld.id));
  onButton("createWorld", askForNewWorld);
  onButton("renameWorld", askForNewName);
  onButton("deleteWorld", askToDelete);
  onButton("dialogConfirm", () => confirmDialog());
  onButton("dialogCancel", closeDialog);
  onButton("bonusChest", () => setBonusChest(!wantsBonusChest));
  onClick(document.getElementById("leaveWorlds"), (e) => delayAndPlay(e, 1, "index.html"));

  window.addEventListener("keydown", (e) => {
    const isOpen = worldDialog.classList.contains("active");
    if (e.key === "Escape" && isOpen) closeDialog();
    else if (e.key === "Enter" && isOpen) confirmDialog();
    else if (e.key === "Enter" && selectedWorld) openWorld(selectedWorld.id);
    else return;
    e.preventDefault();
  });

  renderWorldList();
  if (getWorlds().length === 0) askForNewWorld(); // nothing to pick from yet
  pageLoaded.then(hideLoading);
}
