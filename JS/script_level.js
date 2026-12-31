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

// Pass the biome to game.html
function initPlayButton() {
  onClick(document.getElementById("playTheGame"), (event) => {
    const selectedLevel = document.querySelector('input[name="level_select"]:checked');

    // game.html falls back to its default if this is missing
    const params = new URLSearchParams();
    if (selectedLevel) params.set("biome", selectedLevel.value);

    delayAndPlay(event, 0, `game.html?${params}`);
  });
}

initBackButton();
initBiomeSounds();
initPlayButton();
