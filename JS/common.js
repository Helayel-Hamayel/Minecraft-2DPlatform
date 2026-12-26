// Shared helpers used by every page. Load this before the page's own script.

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
