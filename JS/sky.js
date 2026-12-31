// Day and night, and the sky behind the world (game.html). Loaded before light.js
//
// Same clock as Minecraft: a day is 24000 ticks, which takes 20 minutes.
// 0 is sunrise, 6000 noon, 12000 sunset and 18000 midnight

const DAY_TICKS = 24000;
const TICKS_PER_STEP = 20 / 60;
const NIGHT_DARKNESS = 11; // levels of skylight that are gone at midnight

const worldTime = { ticks: 1000 }; // keeps counting up, so it also knows which day it is

function updateTime() {
  worldTime.ticks += TICKS_PER_STEP;
}

// Where the sun is, as an angle. 0 is straight up, a quarter of a circle later it sets.
// Days are a bit longer than nights, because the sun moves slower around noon
function getSunAngle() {
  const part = (((worldTime.ticks / DAY_TICKS - 0.25) % 1) + 1) % 1;
  const eased = 0.5 - Math.cos(part * Math.PI) / 2;
  return (part + (eased - part) / 3) * Math.PI * 2;
}

// 1 during the day, 0 at night, and in between around sunrise and sunset
function getDaylight() {
  return Math.max(0, Math.min(1, Math.cos(getSunAngle()) * 2 + 0.5));
}

function getSkyDarkness() {
  return (1 - getDaylight()) * NIGHT_DARKNESS;
}

// Bright enough for zombies and skeletons to burn
function isDaytime() {
  return getSkyDarkness() < 4;
}

//--------------------------------------------
// Drawing
// It's painted on its own canvas first, because the sun and moon pictures get added as light
const DAY_COLOR = [135, 206, 235];
const NIGHT_COLOR = [9, 11, 28];
const SKY_BODY_SIZE = 230; // with the glow around it
const STAR_COUNT = 220;
const MOON_PHASES = [
  "full_moon", "waning_gibbous", "third_quarter", "waning_crescent",
  "new_moon", "waxing_crescent", "first_quarter", "waxing_gibbous",
];

const sunPicture = getPicture("sky/sun.png");
const moonPictures = MOON_PHASES.map((phase) => getPicture(`sky/${phase}.png`));

const skyCanvas = document.createElement("canvas");
const skyCtx = skyCanvas.getContext("2d");

// Places go from 0 to 1 across a circle that turns with the night
const stars = Array.from({ length: STAR_COUNT }, () => ({
  angle: Math.random() * Math.PI * 2,
  distance: Math.sqrt(Math.random()),
  size: Math.random() < 0.2 ? 3 : 2,
  brightness: 0.4 + Math.random() * 0.6,
}));

function mixColors(from, to, amount) {
  return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * amount)).join()})`;
}

// Everything in the sky turns around a point on the horizon, which moves a little with the camera
function getHorizonY() {
  return camera.height * 0.62 + (CLOUD_CAMERA_Y - camera.y) * CLOUD_DEPTH;
}

function drawStars(horizonY, daylight) {
  const brightness = 1 - daylight * 2;
  if (brightness <= 0) return;
  const radius = Math.hypot(camera.width / 2, Math.max(horizonY, camera.height - horizonY));
  const turned = getSunAngle();
  skyCtx.fillStyle = "#fff";
  for (const star of stars) {
    const x = camera.width / 2 + Math.cos(star.angle + turned) * star.distance * radius;
    const y = horizonY + Math.sin(star.angle + turned) * star.distance * radius;
    skyCtx.globalAlpha = star.brightness * brightness;
    skyCtx.fillRect(x, y, star.size, star.size);
  }
  skyCtx.globalAlpha = 1;
}

// The orange glow, strongest where the sun touches the horizon
function drawSunGlow(horizonY) {
  const height = Math.cos(getSunAngle());
  if (Math.abs(height) > 0.4) return;
  const strength = Math.sin(((height / 0.4) * 0.5 + 0.5) * Math.PI);
  const x = camera.width / 2 + Math.sign(Math.sin(getSunAngle())) * camera.width * 0.42;

  const glow = skyCtx.createRadialGradient(x, horizonY, 0, x, horizonY, camera.width * 0.75);
  glow.addColorStop(0, `rgba(255, 140, 50, ${0.85 * strength})`);
  glow.addColorStop(0.45, `rgba(235, 95, 70, ${0.45 * strength})`);
  glow.addColorStop(1, "rgba(200, 80, 90, 0)");
  skyCtx.fillStyle = glow;
  skyCtx.fillRect(0, 0, camera.width, camera.height);
}

function drawSkyBody(picture, angle, horizonY, color) {
  const x = camera.width / 2 + Math.sin(angle) * camera.width * 0.42;
  const y = horizonY - Math.cos(angle) * camera.height * 0.5;
  if (settings.lowLagMode || !isPictureReady(picture)) {
    const size = SKY_BODY_SIZE / 4; // the picture without its glow
    skyCtx.fillStyle = color;
    skyCtx.fillRect(x - size / 2, y - size / 2, size, size);
    return;
  }
  skyCtx.globalCompositeOperation = "lighter";
  skyCtx.drawImage(picture, x - SKY_BODY_SIZE / 2, y - SKY_BODY_SIZE / 2, SKY_BODY_SIZE, SKY_BODY_SIZE);
  skyCtx.globalCompositeOperation = "source-over";
}

function drawClouds(daylight) {
  skyCtx.fillStyle = `rgba(${mixColors([38, 42, 66], [255, 255, 255], daylight).slice(4, -1)}, 0.7)`;
  for (const cloud of clouds) {
    if (cloud.x + cloud.width <= camera.x || cloud.x >= camera.x + camera.width) continue;
    skyCtx.beginPath();
    skyCtx.roundRect(cloud.x - camera.x, getCloudY(cloud) - camera.y, cloud.width, cloud.height, 6);
    skyCtx.fill();
  }
}

// Goes behind everything that is already on the canvas
function drawSky() {
  if (skyCanvas.width !== canvas.width || skyCanvas.height !== canvas.height) {
    skyCanvas.width = canvas.width;
    skyCanvas.height = canvas.height;
  }
  const daylight = getDaylight();
  const horizonY = getHorizonY();
  const angle = getSunAngle();
  const moon = Math.floor(worldTime.ticks / DAY_TICKS) % MOON_PHASES.length;

  skyCtx.setTransform(zoom, 0, 0, zoom, 0, 0);
  skyCtx.imageSmoothingEnabled = false;
  skyCtx.fillStyle = mixColors(NIGHT_COLOR, DAY_COLOR, daylight);
  skyCtx.fillRect(0, 0, camera.width, camera.height);
  drawStars(horizonY, daylight);
  drawSunGlow(horizonY);
  drawSkyBody(sunPicture, angle, horizonY, "#ffe97a");
  drawSkyBody(moonPictures[moon], angle + Math.PI, horizonY, "#cfd6e6");
  drawClouds(daylight);

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-over";
  ctx.drawImage(skyCanvas, 0, 0);
  ctx.restore();
}
