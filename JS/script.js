// Main menu page (index.html). Shared helpers are in common.js

//--------------------------------------------
// ===== Background panorama in Main Menu =====
// The button goes to the next one, and the browser remembers which one you picked
const PANORAMA_KEY = "minecraft2d.panorama";

function readPanorama() {
  try {
    return Number(localStorage.getItem(PANORAMA_KEY)) || 0;
  } catch {
    return 0;
  }
}

function savePanorama(index) {
  try {
    localStorage.setItem(PANORAMA_KEY, index);
  } catch {
    // Then it just starts with the first one again
  }
}

function initPanorama() {
  const panoramas = [...document.querySelectorAll(".panorama")];
  let current = readPanorama() % panoramas.length;
  let isLoading = false;
  panoramas[current].classList.add("active");

  // Loaded before it is shown, otherwise there is nothing to see for a moment
  const load = (index) => {
    const image = new Image();
    image.src = `assets/images/panoramas/pano_${index + 1}.webp`;
    return image.decode().catch(() => {});
  };
  // The menu shows once its background does
  Promise.all([load(current), pageLoaded]).then(hideLoading);
  window.addEventListener("load", () => panoramas.forEach((_, i) => load(i)));

  onClick(document.getElementById("bg-toggle"), async (event) => {
    event.preventDefault();
    playSfx(0);
    if (isLoading) return;

    isLoading = true;
    const next = (current + 1) % panoramas.length;
    await load(next);
    panoramas.forEach((panorama, i) => {
      panorama.classList.toggle("previous", i === current);
      panorama.classList.toggle("active", i === next);
    });
    current = next;
    savePanorama(current);
    isLoading = false;
  });
}

//--------------------------------------------
// ===== Song in Main Menu =====
// Plays by itself, and the button turns it on or off.
// The <audio> tag has "loop", so the song restarts when it ends
function initMusic() {
  const menuMusic = document.getElementById("menu-music");
  const musicButton = document.getElementById("audioOnOff");
  if (!menuMusic) return;

  menuMusic.volume = 0.6;

  // The button shows if music is turned on. It can be on and still silent for a moment,
  // because Firefox and Chrome wait for the first click or key press before playing sound.
  let isMusicOn = true;
  const updateIcon = () =>
    document.documentElement.style.setProperty("--x-pos", isMusicOn ? "-29px" : "-57px");
  updateIcon();

  // Clicks on the music button are left to its own listener below
  autoplayMusic(menuMusic, (event) => {
    const usedMusicButton = event && musicButton && musicButton.contains(event.target);
    return isMusicOn && !usedMusicButton;
  });

  onClick(musicButton, (event) => {
    event.preventDefault();
    playSfx(0);

    // Turned on but still blocked by the browser: this click is what starts it
    const wasBlocked = isMusicOn && menuMusic.paused;
    isMusicOn = wasBlocked || !isMusicOn;
    updateIcon();

    if (isMusicOn) {
      menuMusic.currentTime = 0;
      playAudio(menuMusic);
    } else {
      menuMusic.pause();
    }
  });
}

//--------------------------------------------
// ===== Start game button =====
function initStartButton() {
  const startGameButton = document.getElementById("startGameButton");
  onClick(startGameButton, (event) => {
    delayAndPlay(event, 0, startGameButton.href);
  });
}

// The "How to Play" window is in guide.js
initPanorama();
initMusic();
initStartButton();
