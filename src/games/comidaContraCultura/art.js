import Phaser from 'phaser';

// Every PNG/SVG in ./assets becomes a texture named after its file, so new or
// replacement art is just a file: `piragua.png` (delete piragua.svg) replaces
// the piragua. Square art looks best, since foods are drawn 50x50. The bean,
// ice, juice and lawn are still drawn in code below.
// `no-inline` matters: Vite turns small files into data URIs, which Phaser's
// loader refuses.
const ART = import.meta.glob('./assets/*.{png,svg}', { eager: true, query: '?url&no-inline', import: 'default' });

// A power-of-two size lets the GPU build mipmaps, which is what keeps art
// from going jagged when it's shrunk this much (needs `mipmapFilter` in the
// game config).
const ART_SIZE = 128;
const PNG_SOURCE = '-source';

// Art that isn't a small square: [width, height] in game pixels.
const OWN_SIZE = { house: [118, 600], yard: [752, 600] };
const sizeOf = (key) => OWN_SIZE[key] || [ART_SIZE, ART_SIZE];

export const preloadArt = (scene) => {
  Object.entries(ART).forEach(([path, url]) => {
    const [, key, type] = path.match(/([^/]+)\.(\w+)$/);
    if (scene.textures.exists(key)) return;
    const [width, height] = sizeOf(key);
    if (type === 'svg') scene.load.svg(key, url, { width, height });
    else scene.load.image(key + PNG_SOURCE, url);
  });
};

const shrinkPngs = (scene) => {
  Object.keys(ART).filter((path) => path.endsWith('.png')).forEach((path) => {
    const key = path.match(/([^/]+)\.png$/)[1];
    if (scene.textures.exists(key) || !scene.textures.exists(key + PNG_SOURCE)) return;
    const [width, height] = sizeOf(key);
    const canvas = scene.textures.createCanvas(key, width, height);
    canvas.context.imageSmoothingQuality = 'high';
    canvas.context.drawImage(scene.textures.get(key + PNG_SOURCE).getSourceImage(), 0, 0, width, height);
    canvas.refresh();
  });
};

const LAWN_LEFT = 47.5; // left edge of the first slot's column
const LAWN_COLS = 9;
const LAWN_COL_WIDTH = 65;
const LAWN_RIGHT = LAWN_LEFT + LAWN_COLS * LAWN_COL_WIDTH;
export const LAWN_WIDTH = 645; // a few pixels past LAWN_RIGHT, for ragged grass
export const LAWN_HEIGHT = 500;

const bake = (scene, key, width, height, draw) => {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
};

const drawBean = (g, base, shine) => {
  g.fillStyle(base, 1).fillCircle(7, 8, 6).fillCircle(15, 8, 6).fillRect(7, 5, 8, 9);
  g.fillStyle(shine, 1).fillEllipse(8, 5, 7, 3);
};

const drawLawn = (g) => {
  const rng = new Phaser.Math.RandomDataGenerator(['comida-lawn']);
  const rowHeight = LAWN_HEIGHT / 5;
  const shades = [[0x3f8f2f, 0x47992f], [0x367f29, 0x3d8a2c]];

  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < LAWN_COLS; col++) {
      g.fillStyle(shades[col % 2][row % 2], 1);
      g.fillRect(LAWN_LEFT + col * LAWN_COL_WIDTH, row * rowHeight, LAWN_COL_WIDTH, rowHeight);
      // Ragged grass over the seams, so cells blend instead of reading as boxes.
      for (let i = 0; i < 26; i++) {
        const y = (row + rng.frac()) * rowHeight;
        g.fillEllipse(LAWN_LEFT + col * LAWN_COL_WIDTH, y, rng.between(5, 14), 5);
      }
      for (let i = 0; i < 16; i++) {
        g.fillEllipse(LAWN_LEFT + (col + rng.frac()) * LAWN_COL_WIDTH, row * rowHeight, 5, rng.between(4, 12));
      }
    }
  }

  for (let i = 0; i < 130; i++) {
    g.fillStyle(rng.pick([0x367f29, 0x3f8f2f]), 1);
    g.fillEllipse(LAWN_RIGHT, rng.frac() * LAWN_HEIGHT, rng.between(4, 12), 5);
  }

  for (let i = 0; i < 200; i++) {
    const x = rng.between(55, LAWN_RIGHT - 5);
    const y = rng.between(5, LAWN_HEIGHT - 5);
    g.fillStyle(rng.pick([0x2f7a24, 0x57a83a]), 0.7);
    g.fillTriangle(x - 3, y, x - 1, y, x - 4, y - 6);
    g.fillTriangle(x - 1, y, x + 1, y, x, y - 8);
    g.fillTriangle(x + 1, y, x + 3, y, x + 4, y - 6);
  }
  for (let i = 0; i < 18; i++) {
    g.fillStyle(rng.pick([0xfde047, 0xf87171, 0xffffff]), 0.8);
    g.fillCircle(rng.between(55, LAWN_RIGHT - 5), rng.between(5, LAWN_HEIGHT - 5), 2);
  }
};

// Covers a row of the lawn that isn't in play yet.
const drawSoil = (g) => {
  const rng = new Phaser.Math.RandomDataGenerator(['comida-soil']);
  const height = LAWN_HEIGHT / 5;
  g.fillStyle(0x7a4a26, 1).fillRect(LAWN_LEFT - 6, 0, LAWN_RIGHT - LAWN_LEFT + 12, height);
  for (let i = 0; i < 260; i++) {
    g.fillStyle(rng.pick([0x6b3f1f, 0x8a5730, 0x643a1c]), 0.8);
    g.fillEllipse(rng.between(LAWN_LEFT, LAWN_RIGHT), rng.between(3, height - 3), rng.between(5, 16), rng.between(3, 6));
  }
  for (let i = 0; i < 22; i++) {
    g.fillStyle(0xb08a63, 0.9);
    g.fillEllipse(rng.between(LAWN_LEFT, LAWN_RIGHT), rng.between(6, height - 6), rng.between(4, 8), 4);
  }
};

export const createTextures = (scene) => {
  shrinkPngs(scene);
  bake(scene, 'bean', 22, 16, (g) => drawBean(g, 0x78350f, 0xb45309));
  bake(scene, 'bean-fire', 22, 16, (g) => drawBean(g, 0xf97316, 0xfef08a));
  // White so each scoop can be tinted its own flavor.
  bake(scene, 'ice', 18, 18, (g) => {
    g.fillStyle(0xd4d4d8, 1).fillCircle(9, 9, 9);
    g.fillStyle(0xffffff, 1).fillCircle(8, 8, 7);
  });
  bake(scene, 'juice', 18, 12, (g) => {
    g.fillStyle(0xbef264, 1).fillCircle(12, 6, 5).fillTriangle(0, 6, 11, 1, 11, 11);
    g.fillStyle(0xf7fee7, 1).fillCircle(13, 5, 2);
  });
  bake(scene, 'soil', LAWN_WIDTH, LAWN_HEIGHT / 5, drawSoil);
  bake(scene, 'lawn', LAWN_WIDTH, LAWN_HEIGHT, drawLawn);
};
