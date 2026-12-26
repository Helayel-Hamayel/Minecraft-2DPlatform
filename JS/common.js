// Shared helpers used by every page. Load this before the page's own script.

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
// Sounds

const SFX_VOLUME = 0.4;
const SFX_LENGTH_MS = 180; // enough time for the click sound to finish

// 0 : normal click
// 1 : closing / going back
const sfxSounds = [
  document.getElementById("buttonSFX"),
  document.getElementById("buttonSFX_Out"),
];

sfxSounds.forEach((sound) => {
  if (sound) sound.volume = SFX_VOLUME;
});

// Browsers can refuse to play audio, so the error is caught here
function playAudio(audio) {
  if (!audio) return;
  audio.play().catch((err) => console.log("Audio blocked:", err.message));
}

// Browsers block music until the player clicks or presses a key.
// Try right away, then again on every click and key press until it really plays.
// shouldPlay can return false to skip a try, for example when the player muted it.
function autoplayMusic(audio, shouldPlay = () => true) {
  const events = ["pointerdown", "click", "keydown"];
  const tryToPlay = (event) => {
    if (audio.paused && shouldPlay(event)) playAudio(audio);
  };

  events.forEach((name) => window.addEventListener(name, tryToPlay));
  audio.addEventListener(
    "playing",
    () => events.forEach((name) => window.removeEventListener(name, tryToPlay)),
    { once: true },
  );
  tryToPlay();
}

function playSfx(index) {
  const sound = sfxSounds[index];
  if (!sound) return;
  sound.currentTime = 0;
  playAudio(sound);
}

// Play a sound, then change page once it had time to finish
function delayAndPlay(event, sfxIndex, path) {
  event.preventDefault();
  playSfx(sfxIndex);

  setTimeout(() => {
    window.location.href = path;
  }, SFX_LENGTH_MS);
}

// Add a click listener only if the element exists on this page
function onClick(element, handler) {
  if (element) element.addEventListener("click", handler);
}
