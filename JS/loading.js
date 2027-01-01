// The loading screen, and the size of the menus. Used by both pages, right at the top of the
// body instead of with the other scripts: it has to be there before anything gets drawn.
// Every page starts behind it and it also shows while leaving, so you never see a half built page

//--------------------------------------------
// GUI scale, like the one in Minecraft: the biggest size where a 320x240 screen still fits.
// Every menu, button and slot uses it through --gui and --px in styles_MC.css
const GUI_WIDTH = 320;
const GUI_HEIGHT = 240;

function updateGuiScale() {
  const fit = Math.min(window.innerWidth / GUI_WIDTH, window.innerHeight / GUI_HEIGHT);
  const scale = Math.max(1, Math.floor(fit * 2) / 2); // steps of 0.5
  document.documentElement.style.setProperty("--gui", scale);
}

window.addEventListener("resize", updateGuiScale);
updateGuiScale();

//--------------------------------------------
const LOADING_LEAST_MS = 900; // for worlds, so it doesn't just blink
const LOADING_MOST_MS = 6000; // starts anyway if a file is stuck

const loadingScreen = document.getElementById("loadingScreen");

// With a text it also has a bar, without one it is just the dirt behind the menus
function showLoading(title = "", text = "") {
  document.getElementById("loadingTitle").innerText = title;
  document.getElementById("loadingText").innerText = text;
  loadingScreen.classList.toggle("with-bar", text !== "");
  setLoadingBar(0);
  loadingScreen.classList.remove("done");
}

// From 0 to 1
function setLoadingBar(part) {
  document.getElementById("loadingBar").style.width = `${part * 100}%`;
}

function hideLoading() {
  loadingScreen.classList.add("done");
}

const pageLoaded = new Promise((resolve) => {
  window.addEventListener("load", resolve);
  setTimeout(resolve, LOADING_MOST_MS);
});

// Fills the bar with the pictures that are ready, and resolves when the page is complete
async function waitForWorld(isReadyList) {
  const start = performance.now();
  let isLoaded = false;
  pageLoaded.then(() => (isLoaded = true));

  while (true) {
    const time = (performance.now() - start) / LOADING_LEAST_MS;
    const list = isReadyList();
    const ready = list.filter(Boolean).length / Math.max(1, list.length);
    setLoadingBar(isLoaded ? Math.min(1, time) : Math.min(0.95, time, ready));
    if (isLoaded && time >= 1) return;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
}

// The back button of the browser can bring a page back the way it was left
window.addEventListener("pageshow", (event) => {
  if (event.persisted) hideLoading();
});

// A world in the address means the game is about to start
if (/[?&](world|biome|only)=/.test(window.location.search)) showLoading("Loading World", "Building terrain");
