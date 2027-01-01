// Loads block and item pictures (game.html), and the chest in the guide. Loaded before blocks.js

const PICTURE_FOLDER = "assets/images/";

// Most pictures are used as they are. These come as a sheet of loose pieces, because in
// Minecraft they are 3D models, so their front view is put together from the pieces.
// Each piece is [x, y, width, height] in the sheet, then [x, y] in the 16x16 result.
// The pieces are upside down in the sheet.
const PICTURE_PIECES = {
  "blocks/chest.png": [
    [42, 33, 14, 10, 1, 6], // body
    [42, 14, 14, 5, 1, 2], // lid
    [1, 1, 2, 4, 7, 5], // lock
  ],
};

// Made of two pictures next to each other, for the icon of something that is two blocks wide
const PICTURE_PAIRS = {
  "items/white_bed.png": ["blocks/white_bed_head_west.png", "blocks/white_bed_foot_west.png"],
};

// These are gray in the files, the game gives them their color. Same shades as in Minecraft
const PICTURE_TINTS = {
  "blocks/spruce_leaves.png": "#619961",
  "blocks/short_grass.png": "#91bd59",
};

const pictures = {};

// Same picture every time, so each file is only loaded once
function getPicture(path) {
  if (!pictures[path]) {
    if (PICTURE_PIECES[path]) pictures[path] = buildPicture(path);
    else if (PICTURE_TINTS[path]) pictures[path] = buildTinted(path);
    else pictures[path] = PICTURE_PAIRS[path] ? buildPair(path) : loadImage(path);
  }
  return pictures[path];
}

function loadImage(path) {
  const image = new Image();
  image.src = PICTURE_FOLDER + path;
  return image;
}

// A canvas that can be drawn like an image
function buildPicture(path) {
  const picture = document.createElement("canvas");
  picture.width = 16;
  picture.height = 16;

  const sheet = loadImage(path);
  sheet.addEventListener("load", () => {
    const pictureCtx = picture.getContext("2d");
    for (const [sheetX, sheetY, width, height, x, y] of PICTURE_PIECES[path]) {
      pictureCtx.save();
      pictureCtx.translate(x, y + height);
      pictureCtx.scale(1, -1);
      pictureCtx.drawImage(sheet, sheetX, sheetY, width, height, 0, 0, width, height);
      pictureCtx.restore();
    }
    picture.isBuilt = true;
  });
  return picture;
}

function buildTinted(path) {
  const picture = document.createElement("canvas");
  picture.width = 16;
  picture.height = 16;
  const image = loadImage(path);
  image.addEventListener("load", () => {
    const pictureCtx = picture.getContext("2d");
    pictureCtx.drawImage(image, 0, 0);
    pictureCtx.globalCompositeOperation = "multiply";
    pictureCtx.fillStyle = PICTURE_TINTS[path];
    pictureCtx.fillRect(0, 0, 16, 16);
    pictureCtx.globalCompositeOperation = "destination-in"; // the empty parts stay empty
    pictureCtx.drawImage(image, 0, 0);
    picture.isBuilt = true;
  });
  return picture;
}

function buildPair(path) {
  const picture = document.createElement("canvas");
  picture.width = 32;
  picture.height = 32;
  const pictureCtx = picture.getContext("2d");
  let loaded = 0;
  PICTURE_PAIRS[path].forEach((half, i) => {
    const image = loadImage(half);
    image.addEventListener("load", () => {
      pictureCtx.drawImage(image, i * 16, 5);
      loaded++;
      picture.isBuilt = loaded === 2;
    });
  });
  return picture;
}

function isPictureReady(picture) {
  if (picture instanceof HTMLCanvasElement) return Boolean(picture.isBuilt);
  return picture.complete && picture.naturalWidth > 0;
}

// An element to put in a slot. A canvas can only be in one place, so those are copied
function createPictureElement(path) {
  const picture = getPicture(path);
  if (picture instanceof HTMLCanvasElement) {
    const copy = document.createElement("canvas");
    copy.width = picture.width;
    copy.height = picture.height;
    copy.getContext("2d").drawImage(picture, 0, 0);
    return copy;
  }

  const image = document.createElement("img");
  image.src = PICTURE_FOLDER + path;
  image.draggable = false;
  return image;
}
