// Main menu page (index.html). Shared helpers are in common.js

//--------------------------------------------
// ===== Background panorama in Main Menu =====
// Toggle different Panoramas
function initPanorama() {
  const panoramas = [
    "url('../assets/images/Panorama/pano_1.png')",
    "url('../assets/images/Panorama/pano_2.png')",
    "url('../assets/images/Panorama/pano_3.png')",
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
// ===== Toggle Song on/off in Main Menu =====
// The <audio> tag has "loop", so the song restarts by itself
function initMusic() {
  const menuMusic = document.getElementById("menu-music");
  if (!menuMusic) return;

  menuMusic.volume = 0.6;

  onClick(document.getElementById("audioOnOff"), (event) => {
    event.preventDefault();
    playSfx(0);

    if (menuMusic.paused) {
      menuMusic.currentTime = 0;
      playAudio(menuMusic);
      document.documentElement.style.setProperty("--x-pos", "-29px");
    } else {
      menuMusic.pause();
      document.documentElement.style.setProperty("--x-pos", "-57px");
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
