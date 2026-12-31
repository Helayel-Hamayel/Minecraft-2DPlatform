// In-game songs (game.html). The pause menu button switches between them

let indexSong = 0; // tracking current song playing
// While you are still picking a world, the song of the main menu goes on
const menuSong = "assets/audio/music/menu.mp3";
const songs = ["Sweden", "Alpha", "[Muted]"];
const songsPaths = ["assets/audio/music/sweden.mp3", "assets/audio/music/alpha.mp3", null];
const songPlayer = document.getElementById("game-music");
const songButton = document.getElementById("songButton");

function playCurrentSong() {
    if (songButton) songButton.innerHTML = `<span>Song Playing: ${songs[indexSong]}</span>`;

    if (songsPaths[indexSong]) {
        songPlayer.src = songsPaths[indexSong];
        playAudio(songPlayer);
    } else {
        songPlayer.pause();
    }
}

function initMusic() {
    if (!songPlayer) return;

    songPlayer.volume = 0.6; // same as the main menu
    if (!currentWorld) {
        songPlayer.src = menuSong;
        autoplayMusic(songPlayer);
        return;
    }
    playCurrentSong();

    autoplayMusic(songPlayer, () => songsPaths[indexSong] !== null);

    onClick(songButton, (e) => {
        e.preventDefault();
        indexSong = (indexSong + 1) % songs.length;
        playCurrentSong();
    });
}

initMusic();
