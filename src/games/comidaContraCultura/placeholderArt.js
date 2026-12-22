import Phaser from 'phaser';

// Code-drawn stand-ins, baked once into textures. To swap in real art, load
// an image under the same key in MainScene's preload() — bake() skips any
// key that already exists.
const FOOD_SIZE = 56;
export const LAWN_WIDTH = 800;
export const LAWN_HEIGHT = 500;

const rad = Phaser.Math.DegToRad;

const bake = (scene, key, width, height, draw) => {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
};

const wedge = (g, color, x, y, radius, fromDeg, toDeg) => {
  g.fillStyle(color, 1);
  g.slice(x, y, radius, rad(fromDeg), rad(toDeg), false);
  g.fillPath();
};

const face = (g, x, y) => {
  [-6, 6].forEach((dx) => {
    g.fillStyle(0xffffff, 1).fillCircle(x + dx, y, 4);
    g.fillStyle(0x111827, 1).fillCircle(x + dx + 1, y, 2);
  });
  g.lineStyle(2, 0x111827, 1);
  g.lineBetween(x - 11, y - 7, x - 3, y - 4);
  g.lineBetween(x + 11, y - 7, x + 3, y - 4);
};

const tacoShell = (g, x, y, radius) => {
  [-0.7, -0.25, 0.25, 0.7].forEach((t) => {
    g.fillStyle(0x65a30d, 1).fillCircle(x + t * radius, y - radius * Math.sqrt(1 - t * t), 5);
  });
  g.fillStyle(0xdc2626, 1).fillCircle(x, y - radius - 1, 4);
  wedge(g, 0xb45309, x, y, radius, 180, 360);
  wedge(g, 0xf59e0b, x, y - 1, radius - 2, 180, 360);
};

const FOODS = {
  doubletaco: (g) => {
    tacoShell(g, 28, 32, 21);
    tacoShell(g, 28, 52, 24);
    face(g, 28, 43);
  },
  piragua: (g) => {
    g.fillStyle(0xf8fafc, 1).fillTriangle(12, 28, 44, 28, 28, 55);
    g.lineStyle(1, 0x94a3b8, 1).strokeTriangle(12, 28, 44, 28, 28, 55);
    wedge(g, 0xef4444, 28, 29, 18, 180, 240);
    wedge(g, 0xfacc15, 28, 29, 18, 240, 300);
    wedge(g, 0x38bdf8, 28, 29, 18, 300, 360);
    g.fillStyle(0xffffff, 0.6).fillCircle(21, 18, 3);
    face(g, 28, 36);
  },
  hotsauce: (g) => {
    g.fillStyle(0x92400e, 1).fillRoundedRect(21, 1, 14, 11, 4);
    g.fillStyle(0xb91c1c, 1).fillRect(24, 11, 8, 9);
    g.fillStyle(0xdc2626, 1).fillRoundedRect(14, 18, 28, 37, 6);
    g.fillStyle(0xfde047, 1).fillRect(14, 26, 28, 20);
    face(g, 28, 36);
  },
  nopal: (g) => {
    g.fillStyle(0x15803d, 1).fillEllipse(28, 42, 26, 26);
    g.fillStyle(0x16a34a, 1).fillEllipse(14, 28, 18, 24).fillEllipse(42, 28, 18, 24);
    g.lineStyle(2, 0xfef9c3, 1);
    [[14, 20], [10, 29], [18, 33], [42, 20], [46, 29], [38, 33], [22, 40], [34, 40], [28, 49]].forEach(([x, y]) => {
      g.lineBetween(x - 3, y - 3, x + 3, y + 3);
      g.lineBetween(x + 3, y - 3, x - 3, y + 3);
    });
    g.fillStyle(0xdb2777, 1).fillCircle(14, 15, 4).fillCircle(42, 15, 4);
  },
  fajita: (g) => {
    [[14, 24], [28, 32], [42, 24]].forEach(([x, h]) => {
      g.fillStyle(0xf97316, 1).fillTriangle(x - 8, 36, x + 8, 36, x, 36 - h);
      g.fillStyle(0xfde047, 1).fillTriangle(x - 4, 36, x + 4, 36, x, 36 - h * 0.55);
    });
    g.fillStyle(0x78350f, 1).fillEllipse(28, 45, 54, 20);
    g.fillStyle(0x1f2937, 1).fillEllipse(28, 42, 48, 16);
    g.lineStyle(4, 0xdc2626, 1).lineBetween(14, 40, 24, 44);
    g.lineStyle(4, 0x16a34a, 1).lineBetween(24, 38, 34, 42);
    g.lineStyle(4, 0xb45309, 1).lineBetween(32, 44, 44, 40);
  },
  lime: (g) => {
    g.fillStyle(0x15803d, 1).fillCircle(28, 28, 25);
    g.fillStyle(0xecfccb, 1).fillCircle(28, 28, 22);
    // One juicy segment aimed along each of the 5 squirt directions.
    [180, 270, 90, -30, 30].forEach((deg) => wedge(g, 0x84cc16, 28, 28, 20, deg - 24, deg + 24));
    face(g, 28, 29);
  },
  'quesadilla-open': (g) => {
    wedge(g, 0xb45309, 26, 32, 24, 35, 325);
    wedge(g, 0xfcd34d, 26, 32, 21, 38, 322);
    g.lineStyle(5, 0xf97316, 1);
    g.lineBetween(26, 32, 43, 19);
    g.lineBetween(26, 32, 43, 45);
    g.lineStyle(2, 0xfef08a, 1);
    g.lineBetween(38, 22, 38, 42);
    g.lineBetween(33, 27, 33, 37);
    face(g, 20, 20);
  },
  'quesadilla-full': (g) => {
    g.fillStyle(0xb45309, 1).fillEllipse(28, 34, 54, 42);
    g.fillStyle(0xfcd34d, 1).fillEllipse(28, 34, 48, 36);
    g.fillStyle(0xf59e0b, 1).fillCircle(38, 32, 9);
    g.lineStyle(4, 0x92400e, 1).lineBetween(8, 41, 50, 41);
    g.fillStyle(0xdc2626, 1).fillTriangle(44, 41, 52, 41, 50, 51);
    g.lineStyle(3, 0x111827, 1);
    g.lineBetween(11, 26, 18, 26);
    g.lineBetween(24, 26, 31, 26);
  },
};

const drawBean = (g, base, shine) => {
  g.fillStyle(base, 1).fillCircle(7, 8, 6).fillCircle(15, 8, 6).fillRect(7, 5, 8, 9);
  g.fillStyle(shine, 1).fillEllipse(8, 5, 7, 3);
};

const drawLawn = (g) => {
  const rng = new Phaser.Math.RandomDataGenerator(['comida-lawn']);
  const colLeft = 47.5; // left edge of the first slot's column
  const colWidth = 65;
  const rowHeight = LAWN_HEIGHT / 5;
  const shades = [[0x3f8f2f, 0x47992f], [0x367f29, 0x3d8a2c]];

  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 12; col++) {
      g.fillStyle(shades[col % 2][row % 2], 1);
      g.fillRect(colLeft + col * colWidth, row * rowHeight, colWidth, rowHeight);
      // Ragged grass over the seams, so cells blend instead of reading as boxes.
      for (let i = 0; i < 26; i++) {
        const y = (row + rng.frac()) * rowHeight;
        g.fillEllipse(colLeft + col * colWidth, y, rng.between(5, 14), 5);
      }
      for (let i = 0; i < 16; i++) {
        g.fillEllipse(colLeft + (col + rng.frac()) * colWidth, row * rowHeight, 5, rng.between(4, 12));
      }
    }
  }

  for (let i = 0; i < 260; i++) {
    const x = rng.between(55, LAWN_WIDTH - 5);
    const y = rng.between(5, LAWN_HEIGHT - 5);
    g.fillStyle(rng.pick([0x2f7a24, 0x57a83a]), 0.7);
    g.fillTriangle(x - 3, y, x - 1, y, x - 4, y - 6);
    g.fillTriangle(x - 1, y, x + 1, y, x, y - 8);
    g.fillTriangle(x + 1, y, x + 3, y, x + 4, y - 6);
  }
  for (let i = 0; i < 24; i++) {
    g.fillStyle(rng.pick([0xfde047, 0xf87171, 0xffffff]), 0.8);
    g.fillCircle(rng.between(55, LAWN_WIDTH - 5), rng.between(5, LAWN_HEIGHT - 5), 2);
  }

  // Abuela's tiled patio.
  g.fillStyle(0xa8653a, 1).fillRect(0, 0, 47, LAWN_HEIGHT);
  g.fillStyle(0xc2794a, 1);
  for (let y = 0; y < LAWN_HEIGHT; y += 25) {
    g.fillRect(1, y + 1, 21, 22);
    g.fillRect(24, y + 1, 21, 22);
  }
};

export const createPlaceholderTextures = (scene) => {
  Object.entries(FOODS).forEach(([key, draw]) => bake(scene, key, FOOD_SIZE, FOOD_SIZE, draw));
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
  bake(scene, 'lawn', LAWN_WIDTH, LAWN_HEIGHT, drawLawn);
};
