// Biome selection page (levels.html). Shared helpers are in common.js

function initBackButton() {
  onClick(document.getElementById("rtbToMain"), (event) => {
    delayAndPlay(event, 0, "index.html");
  });
}

function initBiomeSounds() {
  document.querySelectorAll(".level-item").forEach((item) => {
    onClick(item, () => playSfx(0));
  });
}

// Pass the biome, width and height to game.html
function initPlayButton() {
  onClick(document.getElementById("playTheGame"), (event) => {
    const selectedLevel = document.querySelector('input[name="level_select"]:checked');
    const width = document.getElementById("worldWidth");
    const height = document.getElementById("worldHeight");

    // game.html falls back to its defaults for anything missing
    const params = new URLSearchParams();
    if (selectedLevel) params.set("biome", selectedLevel.value);
    if (width) params.set("width", width.value);
    if (height) params.set("height", height.value);

    delayAndPlay(event, 0, `game.html?${params}`);
  });
}

initBackButton();
initBiomeSounds();
initPlayButton();
