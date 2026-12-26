// Main menu page (index.html). Shared helpers are in common.js

//--------------------------------------------
// ===== Background panorama in Main Menu =====
// Toggle different Panoramas
function initPanorama() {
  const panoramas = [
    "url('../assets/images/panoramas/pano_1.webp')",
    "url('../assets/images/panoramas/pano_2.webp')",
    "url('../assets/images/panoramas/pano_3.webp')",
  ];
  let currentIndex = 0;

  onClick(document.getElementById("bg-toggle"), (event) => {
    event.preventDefault();
    playSfx(0);

    currentIndex = (currentIndex + 1) % panoramas.length;
    document.documentElement.style.setProperty(
      "--current-panorama",
      panoramas[currentIndex],
    );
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

//--------------------------------------------
// ===== Tutorial window =====
// Hide the menu elements that would block the Tutorial window,
// and show them again when the user closes it
function initTutorial() {
  const tutorialWindow = document.querySelector(".TutorialWindow");
  const showTutorialButton = document.getElementById("showTutorialButton");
  if (!tutorialWindow) return;

  // element -> display value when it is visible
  const menuElements = [
    [showTutorialButton, "flex"],
    [document.getElementById("startGameButton"), "flex"],
    [document.querySelector(".SplashText"), "block"],
    [document.getElementById("mainTitle"), "flex"],
  ];

  function setTutorialOpen(isOpen) {
    tutorialWindow.style.display = isOpen ? "block" : "none";
    menuElements.forEach(([element, display]) => {
      if (element) element.style.display = isOpen ? "none" : display;
    });
  }

  onClick(showTutorialButton, (event) => {
    event.preventDefault();
    playSfx(0);
    setTutorialOpen(true);
  });

  onClick(document.getElementById("closeTutWind"), (event) => {
    event.preventDefault();
    playSfx(1);
    setTutorialOpen(false);
  });
}

initPanorama();
initMusic();
initStartButton();
initTutorial();
