// Shared helpers used by every page. Load this before the page's own script.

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

// Play a sound, then change page once it had time to finish. loadingText is what the loading
// screen says in between
function changePage(sfxIndex, path, ...loadingText) {
  playSfx(sfxIndex);
  showLoading(...loadingText);
  setTimeout(() => {
    window.location.href = path;
  }, SFX_LENGTH_MS);
}

function delayAndPlay(event, sfxIndex, path, ...loadingText) {
  event.preventDefault();
  changePage(sfxIndex, path, ...loadingText);
}

// Add a click listener only if the element exists on this page
function onClick(element, handler) {
  if (element) element.addEventListener("click", handler);
}
