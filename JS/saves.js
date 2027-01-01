// The list of saved worlds (game.html). Loaded before terrain.js, which needs the seed and biome.
// What is inside a world gets packed and unpacked in world_save.js
//
// Everything is kept in the browser. The list of worlds and the game are the same page on
// purpose: opened straight from a folder, every page has its own storage in Firefox.

const WORLDS_KEY = "minecraft2d.worlds";
const WORLD_KEY = "minecraft2d.world."; // and then the id
const WORLD_BIOMES = ["Meadow", "Snow", "Desert"]; // you start in a random one, and find the others

// Browsers can refuse or run out of space, so these never throw
function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch (err) {
    console.log("Could not read:", err.message);
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.log("Could not save:", err.message);
    return false;
  }
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch (err) {
    console.log("Could not delete:", err.message);
  }
}

//--------------------------------------------
// { id, name, seed, biome, hasBonusChest, lastPlayed, ticks, lastBiome }, the last played one comes first
function getWorlds() {
  return (readStorage(WORLDS_KEY) || []).sort((a, b) => b.lastPlayed - a.lastPlayed);
}

// "New World", "New World (1)" and so on
function getFreeName(name) {
  const names = getWorlds().map((saved) => saved.name);
  let free = name;
  for (let i = 1; names.includes(free); i++) free = `${name} (${i})`;
  return free;
}

function getRandomBiome() {
  return WORLD_BIOMES[Math.floor(Math.random() * WORLD_BIOMES.length)];
}

// Returns null if the browser doesn't allow saving
function createWorld(name, hasBonusChest = false) {
  const created = {
    id: Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36),
    name: getFreeName(name),
    seed: Math.floor(Math.random() * 2 ** 32),
    biome: getRandomBiome(),
    hasBonusChest,
    lastPlayed: Date.now(),
    ticks: 0,
  };
  return writeStorage(WORLDS_KEY, [...getWorlds(), created]) ? created : null;
}

function updateWorldInfo(id, changes) {
  const worlds = getWorlds().map((saved) => (saved.id === id ? { ...saved, ...changes } : saved));
  return writeStorage(WORLDS_KEY, worlds);
}

function deleteWorld(id) {
  removeStorage(WORLD_KEY + id);
  writeStorage(WORLDS_KEY, getWorlds().filter((saved) => saved.id !== id));
}

//--------------------------------------------
// The world in the address: game.html?world=id. Without one the page shows the list.
// game.html?biome=Desert is for trying something out, that world is never saved.
// With ?only=Desert the whole world is desert
function findCurrentWorld() {
  const params = new URLSearchParams(window.location.search);
  const saved = getWorlds().find(({ id }) => id === params.get("world"));
  if (saved) return saved;
  const only = params.get("only");
  if (!only && !params.has("biome")) return null;
  return { id: null, seed: Math.floor(Math.random() * 2 ** 32), biome: only || params.get("biome"), isSingleBiome: Boolean(only) };
}

const currentWorld = findCurrentWorld();
