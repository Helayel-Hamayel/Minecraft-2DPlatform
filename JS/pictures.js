// Loads block and item pictures (game.html). Loaded before blocks.js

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

const pictures = {};

// Same picture every time, so each file is only loaded once
function getPicture(path) {
  if (!pictures[path]) {
    pictures[path] = PICTURE_PIECES[path] ? buildPicture(path) : loadImage(path);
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

function isPictureReady(picture) {
  if (picture instanceof HTMLCanvasElement) return Boolean(picture.isBuilt);
  return picture.complete && picture.naturalWidth > 0;
}

// An element to put in a slot. A canvas can only be in one place, so those are copied
function createPictureElement(path) {
  const picture = getPicture(path);
  if (picture instanceof HTMLCanvasElement) {
    const copy = document.createElement("canvas");
    copy.width = 16;
    copy.height = 16;
    copy.getContext("2d").drawImage(picture, 0, 0);
    return copy;
  }

  const image = document.createElement("img");
  image.src = PICTURE_FOLDER + path;
  image.draggable = false;
  return image;
}
