// The view from the window of La Tele, drawn as pixel art on a small canvas and blown up.
// Everything here is plain drawing: `hour` (see sunHour) decides the light, `part` (0 to 1, how
// much of class has gone by) decides where the sun is.

export const W = 480; // the room, at 16:9. A wider screen gets more wall on the left; a taller one, more below
export const H = 270;
export const VIEW = { x: 212, y: 12, w: 252, h: 146 }; // the glass

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c.map((v) => Math.round(v)).join()})`;

// [hour, top of the sky, middle, near the ground, light on the land, wall of the room]
const LIGHT = [
  [0, '#070b22', '#101538', '#1d2150', '#5a64a8', '#100d26'],
  [6, '#0d1236', '#2a2560', '#6b3f78', '#6a68ae', '#151030'],
  [7.1, '#26306e', '#8a4f8c', '#ff9d6e', '#b48cb4', '#241741'],
  [8, '#4478bd', '#a9b9da', '#ffd49b', '#f0d6cc', '#22254d'],
  [9.5, '#2e86d8', '#7fc3ef', '#dcf1fa', '#ffffff', '#17304f'],
  [14, '#2c80d0', '#79bdec', '#e2f0ee', '#fffaf0', '#17304f'],
  [16.3, '#3b74bd', '#a6b8d6', '#ffd18c', '#ffe6c4', '#28294f'],
  [17.6, '#2f2f70', '#ad567f', '#ff8d50', '#c48aa0', '#2b1839'],
  [19, '#0d1236', '#2a2560', '#4c3468', '#6a68ae', '#151030'],
  [24, '#070b22', '#101538', '#1d2150', '#5a64a8', '#100d26'],
].map(([h, ...colors]) => [h, ...colors.map(rgb)]);

export const lightAt = (hour) => {
  const i = Math.max(1, LIGHT.findIndex(([h]) => h >= hour));
  const [a, b] = [LIGHT[i - 1], LIGHT[i]];
  const t = (hour - a[0]) / (b[0] - a[0] || 1);
  const [top, middle, low, land, wall] = [1, 2, 3, 4, 5].map((k) => mix(a[k], b[k], t));
  return { top, middle, low, land, wall, dark: Math.max(0, Math.min(1, (190 - land[0]) / 90)), glow: Math.max(0, Math.min(1, (225 - land[0]) / 80)) };
};

// The hour the light above understands: there the sun rises at 7.4 and sets at 17.6. This turns a
// real time into it, with Michigan's sunrise and sunset for that date (winter mornings start dark).
export const sunHour = (t) => {
  const d = new Date(t);
  const january = new Date(d.getFullYear(), 0, 1);
  const summer = (january.getTimezoneOffset() - d.getTimezoneOffset()) / 60;
  const season = Math.cos(((d - january) / 86400000 + 10) * ((2 * Math.PI) / 365));
  const [rise, set] = [6.47 + 1.55 * season + summer, 18.65 - 1.5 * season + summer];
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < rise) return (h / rise) * 7.4;
  if (h < set) return 7.4 + ((h - rise) / (set - rise)) * 10.2;
  return 17.6 + ((h - set) / (24 - set)) * 6.4;
};

// The same "random" numbers every time, so a place always looks the same.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const layer = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
const box = (g, color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const disc = (g, color, cx, cy, rx, ry = rx) => {
  for (let y = -ry; y <= ry; y += 1) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.3)) ** 2)));
    box(g, color, cx - half, cy + y, half * 2 + 1, 1);
  }
};
const shape = (g, color, rows, x, y) =>
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    const c = typeof color === 'string' ? (ch === '#' ? color : null) : color[ch];
    if (c) box(g, c, x + i, y + j, 1, 1);
  }));

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const paintSky = (light, sun) => {
  const [c, g] = layer(VIEW.w, VIEW.h);
  const image = g.createImageData(VIEW.w, VIEW.h);
  const steps = 14;
  for (let y = 0; y < VIEW.h; y += 1) {
    for (let x = 0; x < VIEW.w; x += 1) {
      const near = Math.max(0, 1 - Math.hypot(x - sun.x, (y - sun.y) * 1.2) / 90) ** 2 * 0.35;
      const at = Math.min(0.999, (y / 112) * (1 - near) + near);
      const t = Math.min(1, Math.floor(at * steps + BAYER[(y % 4) * 4 + (x % 4)]) / steps);
      const color = t < 0.5 ? mix(light.top, light.middle, t * 2) : mix(light.middle, light.low, t * 2 - 1);
      image.data.set([...color, 255], (y * VIEW.w + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  if (light.dark > 0.3) {
    const r = seeded(77);
    for (let i = 0; i < 60; i += 1) {
      const y = r() ** 1.6 * 80;
      box(g, `rgba(255,255,255,${(light.dark * (1 - y / 90) * (0.4 + r() * 0.6)).toFixed(2)})`, r() * VIEW.w, y, 1, 1);
    }
  }
  if (light.dark < 0.98) {
    g.globalAlpha = 0.25;
    disc(g, '#fff3c4', sun.x, sun.y, 15);
    g.globalAlpha = 1;
    disc(g, '#ffe48a', sun.x, sun.y, 10);
    disc(g, '#fff6cf', sun.x - 1, sun.y - 1, 7);
  } else {
    disc(g, '#f4f0d8', 200, 24, 8);
    disc(g, '#dcd6bd', 203, 22, 2);
    disc(g, '#dcd6bd', 197, 28, 1);
  }
  return c;
};

// A mountain range: [place, height, how steep] per peak. Its side facing left catches the light.
const range = (g, peaks, { lit, shade, snow, snowShade, line = -1, base = VIEW.h, rough = 3, seed = 5 }) => {
  const r = seeded(seed);
  const bumps = Array.from({ length: VIEW.w + 2 }, () => r());
  const bump = (x) => (bumps[Math.max(0, x)] + bumps[Math.max(0, x - 1)] + bumps[Math.min(VIEW.w, x + 1)]) / 3;
  for (let x = 0; x < VIEW.w; x += 1) {
    const [best, peak] = peaks.map((p) => [p[1] - Math.abs(x - p[0]) * p[2], p]).sort((a, b) => b[0] - a[0])[0];
    const top = Math.round(base - Math.max(0, best) - bump(x) * rough);
    const ridge = peak[0] + Math.sin(x * 1.7 + seed) * 2;
    for (let y = top; y < base; y += 1) {
      const edge = ridge + Math.sin(y * 0.55 + seed) * 3 + (y - top) * 0.12 * Math.sin(y * 0.21);
      const bright = x < edge;
      const white = snow && y < line + Math.sin(x * 0.9) * 3 + bump(x) * 14 - (bright ? 0 : 3);
      box(g, white ? (bright ? snow : snowShade) : bright ? lit : shade, x, y, 1, 1);
    }
  }
};
const hill = (g, color, y, bend, phase, speckle) => {
  const r = seeded(Math.round(y * 31 + phase * 100) + 3);
  for (let x = 0; x < VIEW.w; x += 1) {
    const top = Math.round(y + Math.sin(x * 0.021 + phase) * bend + Math.sin(x * 0.055 + phase * 2) * bend * 0.3);
    box(g, color, x, top, 1, VIEW.h - top);
    if (speckle) for (let k = 0; k < 3; k += 1) if (r() < 0.4) box(g, speckle, x, top + 2 + r() * 40, 1 + Math.round(r() * 2), 1);
  }
};

// A house front. `lights` collects its windows, to turn on when it's dark out.
const house = (g, lights, { x, y, w, wall, roof, trim = '#fff4dc', rows = 2, door, balcony, tile }) => {
  box(g, wall, x, y, w, VIEW.h - y);
  box(g, 'rgba(0,0,0,.14)', x + w - 3, y, 3, VIEW.h - y);
  if (tile) {
    for (let i = 0; i < 5; i += 1) box(g, i % 2 ? roof : tile, x - 2 + i * 0.8, y - i, w + 4 - i * 1.6, 1);
    for (let i = x - 1; i < x + w + 1; i += 3) box(g, 'rgba(0,0,0,.18)', i, y - 3, 1, 3);
  } else {
    box(g, trim, x - 1, y - 2, w + 2, 2);
    box(g, roof, x, y - 3, w, 1);
  }
  const across = Math.max(1, Math.floor((w - 4) / 10));
  const gap = w / across;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const wx = Math.round(x + gap * i + gap / 2 - 2);
      const wy = y + 6 + j * 17;
      box(g, trim, wx - 1, wy - 1, 6, 10);
      box(g, '#3b4a63', wx, wy, 4, 8);
      box(g, 'rgba(255,255,255,.25)', wx, wy, 1, 8);
      lights.push([wx, wy, 4, 8, (i * 7 + j * 3 + x) % 3 !== 0]);
      if (balcony && j < rows - 1 + (door ? 0 : 1)) {
        box(g, balcony, wx - 3, wy + 9, 10, 1);
        for (let k = 0; k < 10; k += 2) box(g, balcony, wx - 3 + k, wy + 5, 1, 4);
        box(g, balcony, wx - 3, wy + 5, 10, 1);
        if ((i + j + x) % 2) for (let k = 0; k < 5; k += 1) box(g, k % 2 ? '#e0447c' : '#4f8f45', wx - 3 + k * 2, wy + 7 + (k % 3), 2, 2);
      }
    }
  }
};
const palm = (g, x, y, tall) => {
  for (let i = 0; i < tall; i += 1) box(g, i % 4 ? '#7a5636' : '#5d3f28', x + Math.sin(i * 0.05) * 5, y - i, 2, 1);
  const cx = x + Math.sin(tall * 0.05) * 5;
  [[-13, 3], [-10, -5], [-3, -9], [5, -8], [12, -4], [13, 4]].forEach(([dx, dy], n) => {
    for (let t = 0; t <= 1; t += 0.05) {
      const px = cx + dx * t;
      const py = y - tall + dy * t + t * t * 7;
      box(g, n % 2 ? '#2f7a48' : '#3f9455', px, py, 2, 2);
    }
  });
};

const CARTAGENA = {
  name: 'Cartagena, Colombia',
  ground: 82,
  land(g, lights) {
    box(g, '#2f8fae', 0, 82, VIEW.w, 40);
    for (let y = 84; y < 118; y += 3) for (let x = (y * 13) % 17; x < VIEW.w; x += 17 + (y % 5)) box(g, y % 2 ? '#56b3c8' : '#227894', x, y, 5 + (y % 4), 1);
    [[8, 26, 9], [20, 34, 12], [36, 22, 9], [48, 30, 10], [62, 18, 11]].forEach(([x, h, w]) => {
      box(g, '#c9dbe4', x, 84 - h, w, h);
      box(g, '#a4bccb', x + w - 3, 84 - h, 3, h);
      for (let y = 86 - h; y < 82; y += 4) box(g, '#8fa9ba', x + 1, y, w - 5, 1);
    });
    box(g, '#6fa06a', 0, 83, 82, 2);
    // la Torre del Reloj
    box(g, '#f0b73c', 142, 44, 26, 60);
    box(g, '#d99a22', 163, 44, 5, 60);
    box(g, '#fff4dc', 139, 42, 32, 3);
    box(g, '#fff4dc', 140, 66, 30, 2);
    box(g, '#f0b73c', 146, 30, 18, 12);
    box(g, '#d99a22', 160, 30, 4, 12);
    box(g, '#fff4dc', 144, 28, 22, 2);
    for (let i = 0; i < 14; i += 1) box(g, i % 3 ? '#c8553d' : '#e0745a', 155 - Math.round(i * 0.7), 14 + i, Math.round(i * 0.7) * 2 + 1, 1);
    box(g, '#fff4dc', 155, 7, 1, 7);
    disc(g, '#fff4dc', 155, 55, 6);
    disc(g, '#fdfaf0', 155, 55, 5);
    box(g, '#33323c', 155, 51, 1, 5);
    box(g, '#33323c', 155, 55, 4, 1);
    box(g, '#4a3423', 151, 33, 8, 7);
    lights.push([152, 34, 6, 6, true]);
    [[96, 74, 24, '#e8795a'], [120, 80, 22, '#5aa9a5'], [168, 78, 26, '#f2d06b'], [194, 70, 28, '#d95d7a'], [222, 80, 32, '#6c9fd8']].forEach(([x, y, w, wall], i) =>
      house(g, lights, { x, y, w, wall, roof: '#a8472f', tile: '#c8623f', rows: 3, balcony: i % 2 ? '#f7ead0' : '#5a3a22' }));
    [[-6, 104, 34, '#f0b73c'], [28, 98, 30, '#3f8fa8'], [58, 106, 34, '#f4ede0'], [92, 100, 32, '#e25f4d'], [124, 108, 30, '#8dbb6a'], [154, 101, 34, '#f59a4a'], [188, 107, 30, '#7a6bb8'], [218, 99, 38, '#f6e2a8']].forEach(([x, y, w, wall], i) =>
      house(g, lights, { x, y, w, wall, roof: '#a8472f', tile: '#c8623f', rows: 2, balcony: i % 2 ? '#5a3a22' : '#f7ead0' }));
    palm(g, 60, 146, 58);
    palm(g, 238, 146, 74);
  },
  live(g, t) {
    for (let i = 0; i < 9; i += 1) {
      const on = Math.sin(t * 1.4 + i * 2.1);
      if (on > 0.3) box(g, 'rgba(255,255,255,.7)', 84 + ((i * 29) % 58), 85 + ((i * 7) % 15), 3, 1);
    }
    const x = 118 - ((t * 0.8) % 34);
    box(g, '#fdfaf0', x, 80, 1, 6);
    for (let i = 0; i < 6; i += 1) box(g, '#fdfaf0', x + 1, 80 + i, i + 1, 1);
    box(g, '#a8472f', x - 3, 86, 10, 2);
  },
};

const CUSCO = {
  name: 'Cusco, Perú',
  ground: 96,
  land(g, lights) {
    range(g, [[30, 92, 1.1], [82, 118, 1.25], [128, 96, 1.1], [176, 126, 1.3], [226, 104, 1.05]], { lit: '#7d89b4', shade: '#5a6596', snow: '#f7fbff', snowShade: '#b9c9e8', line: 58, base: 132, seed: 9 });
    range(g, [[0, 66, 0.55], [70, 56, 0.6], [150, 64, 0.55], [230, 70, 0.6]], { lit: '#8a9a52', shade: '#6b7d45', base: 140, rough: 2, seed: 31 });
    for (let j = 0; j < 6; j += 1) for (let x = 172; x < VIEW.w; x += 1) box(g, j % 2 ? '#a9b765' : '#5f7040', x, 88 + j * 4 + Math.sin(x * 0.06) * 3, 1, 1);
    // la Catedral
    const stone = '#c79a72';
    box(g, stone, 98, 84, 54, 50);
    box(g, '#a87a55', 146, 84, 6, 50);
    [94, 142].forEach((x) => {
      box(g, stone, x, 66, 15, 68);
      box(g, '#a87a55', x + 11, 66, 4, 68);
      box(g, '#e0b88e', x - 1, 82, 17, 2);
      box(g, '#e0b88e', x - 1, 65, 17, 2);
      box(g, '#4a3423', x + 3, 70, 3, 8);
      box(g, '#4a3423', x + 8, 70, 3, 8);
      lights.push([x + 3, 70, 3, 8, true], [x + 8, 70, 3, 8, true]);
      disc(g, '#b5603f', x + 7, 62, 6, 5);
      box(g, stone, x - 1, 65, 17, 3);
      box(g, '#e0b88e', x + 7, 53, 1, 5);
      box(g, '#e0b88e', x + 6, 54, 3, 1);
    });
    for (let i = 0; i < 9; i += 1) box(g, '#e0b88e', 109 + i, 84 - i, 33 - i * 2, 1);
    disc(g, '#6b4630', 125, 96, 5);
    disc(g, '#ffd98a', 125, 96, 3);
    box(g, '#5a3a22', 119, 112, 13, 30);
    [[-4, 104, 36, '#f4ede0'], [34, 98, 30, '#efe3cb'], [64, 106, 32, '#f7f2e6'], [150, 104, 34, '#f4ede0'], [184, 98, 32, '#efe3cb'], [216, 106, 40, '#f7f2e6']].forEach(([x, y, w, wall], i) =>
      house(g, lights, { x, y, w, wall, trim: ['#2f6fb0', '#8a5a34', '#2f7a5a'][i % 3], roof: '#a5492c', tile: '#c96a44', rows: 2, balcony: ['#2f6fb0', '#8a5a34', '#2f7a5a'][i % 3] }));
    for (let x = 0; x < VIEW.w; x += 1) box(g, (x >> 2) % 2 ? '#8c8578' : '#a39b8c', x, 134 + ((x >> 2) % 3), 1, 14);
    // una llama
    shape(g, { '#': '#fdf6e6', o: '#33323c', r: '#d23f4b', y: '#f2b632', s: '#dccfb4' }, [
      '..#.#...............', '..###...............', '..o###..............', '..####..............', '...###..............', '...###..............', '...rrr..............',
      '...###..............', '...####.......##....', '...#####rryyrr###...', '...#####yyrryy####..', '....####rryyrr####..', '....##############..', '.....############s..',
      '.....##ss.....##s...', '.....##.#.....##.#..', '.....##.#.....##.#..', '.....##.#.....##.#..', '.....oo.o.....oo.o..'], 60, 121);
  },
};

const CHOLULA = {
  name: 'Cholula, México',
  ground: 100,
  land(g, lights) {
    range(g, [[168, 104, 0.92]], { lit: '#7f86b0', shade: '#5c6392', snow: '#f7fbff', snowShade: '#bccbea', line: 52, base: 128, rough: 2, seed: 4 });
    for (let x = 162; x < 176; x += 1) box(g, '#5c6392', x, 22, 1, 4 + (x % 3));
    range(g, [[30, 56, 0.5], [58, 60, 0.6], [92, 50, 0.5]], { lit: '#7f8fae', shade: '#66779c', snow: '#eef4ff', snowShade: '#c2d0ea', line: 72, base: 128, rough: 3, seed: 12 });
    hill(g, '#6f9a5a', 108, 3, 1.2, '#5a864a');
    // la pirámide, que parece un cerro, con su iglesia
    for (let i = 0; i < 44; i += 1) box(g, i % 11 === 10 ? '#4c7a40' : '#5f9150', 78 - i * 1.25 - 16, 82 + i, 32 + i * 2.5, 1);
    for (let i = 0; i < 90; i += 1) box(g, i % 2 ? '#4c7a40' : '#79ab62', 30 + ((i * 37) % 96), 90 + ((i * 23) % 34), 3, 2);
    for (let i = 0; i < 40; i += 1) box(g, '#d8c39a', 76 + i * 0.6 * Math.sin(i * 0.32), 84 + i, 3, 1);
    box(g, '#f3b833', 62, 62, 32, 22);
    box(g, '#d39720', 89, 62, 5, 22);
    box(g, '#fff4dc', 61, 61, 34, 2);
    [[60, 48], [88, 48]].forEach(([x, y]) => {
      box(g, '#f3b833', x, y, 9, 36);
      box(g, '#d39720', x + 6, y, 3, 36);
      box(g, '#fff4dc', x - 1, y, 11, 1);
      box(g, '#fff4dc', x - 1, y + 13, 11, 1);
      box(g, '#6b4630', x + 3, y + 4, 3, 6);
      lights.push([x + 3, y + 4, 3, 6, true]);
      disc(g, '#e8722f', x + 4, y - 3, 4, 3);
      box(g, '#fff4dc', x + 4, y - 11, 1, 5);
    });
    disc(g, '#e8722f', 78, 57, 9, 7);
    box(g, '#ffa45e', 72, 52, 2, 5);
    box(g, '#f3b833', 69, 58, 19, 4);
    box(g, '#fff4dc', 78, 44, 1, 6);
    box(g, '#6b4630', 75, 73, 7, 11);
    disc(g, '#fff4dc', 78, 67, 2);
    [[-6, 118, 30, '#e25f4d'], [24, 122, 26, '#f6e2a8'], [168, 116, 28, '#6c9fd8'], [196, 121, 28, '#f59a4a'], [224, 115, 32, '#d95d7a']].forEach(([x, y, w, wall]) =>
      house(g, lights, { x, y, w, wall, roof: '#7a4a34', rows: 1 }));
    // cempasúchil
    const r = seeded(21);
    for (let x = 0; x < VIEW.w; x += 1) box(g, '#4c7a40', x, 134 + (x % 3), 1, 14);
    for (let i = 0; i < 260; i += 1) {
      const [x, y] = [r() * VIEW.w, 133 + r() * 12];
      box(g, i % 3 ? '#ff9d1f' : '#ffc53d', x, y, 3, 2);
      box(g, '#e8722f', x + 1, y + 1, 1, 1);
    }
  },
  live(g, t) {
    for (let i = 0; i < 7; i += 1) {
      const age = (t * 0.09 + i / 7) % 1;
      g.globalAlpha = (1 - age) * 0.75;
      disc(g, i % 2 ? '#f4f0f4' : '#d9d3e0', 169 + age * 34 + Math.sin(i + t * 0.3) * 2, 20 - age * 16, 2 + age * 6, 1 + age * 4);
    }
    g.globalAlpha = 1;
  },
};

const MILLS = [[46, 84, 1], [112, 74, 1.25], [186, 82, 1.05]];
const CONSUEGRA = {
  name: 'Consuegra, España',
  ground: 104,
  land(g, lights) {
    range(g, [[20, 40, 0.3], [120, 46, 0.25], [220, 42, 0.3]], { lit: '#a9a5c4', shade: '#918db4', base: 128, rough: 2, seed: 8 });
    hill(g, '#d8b45c', 106, 4, 0.4, '#c49a44');
    for (let j = 0; j < 7; j += 1) for (let x = 0; x < VIEW.w; x += 5) box(g, '#7f8a4a', x + (j % 2) * 2, 110 + j * 3 + Math.sin(x * 0.02 + 0.4) * 4, 2, 1);
    hill(g, '#c08a4a', 116, 9, 3.9, '#a87238');
    MILLS.forEach(([x, y, s]) => {
      const [w, h] = [15 * s, 34 * s];
      for (let i = 0; i < h; i += 1) {
        const half = (w / 2) * (0.86 + (0.14 * i) / h);
        box(g, '#fdfaf0', x - half, y + i, half * 2, 1);
        box(g, '#d5d3e0', x + half * 0.45, y + i, half * 0.55, 1);
      }
      for (let i = 0; i < 9 * s; i += 1) box(g, i % 3 ? '#4a4660' : '#5f5a78', x - 1 - i * 0.95, y - 9 * s + i, 2 + i * 1.9, 1);
      box(g, '#2f6fb0', x - 3, y + h - 11, 6, 11);
      box(g, '#3b4a63', x - 2, y + 11 * s, 4, 4);
      lights.push([x - 2, y + 11 * s, 4, 4, true]);
    });
    hill(g, '#e0c069', 131, 3, 2.4, '#cba24a');
    const r = seeded(14);
    for (let i = 0; i < 46; i += 1) {
      const [x, y] = [r() * VIEW.w, 134 + r() * 8];
      box(g, '#5f8f4a', x, y, 1, 5);
      box(g, i % 4 ? '#d9362e' : '#f2563f', x - 1, y - 2, 3, 2);
    }
  },
  live(g, t) {
    MILLS.forEach(([x, y, s], n) => {
      for (let k = 0; k < 4; k += 1) {
        const a = t * 0.35 + n + (k * Math.PI) / 2;
        const [dx, dy] = [Math.cos(a), Math.sin(a)];
        for (let d = 2; d < 23 * s; d += 0.5) {
          box(g, '#5a3a22', x + dx * d, y - 1 + dy * d, 1, 1);
          if (d > 6 && Math.round(d * 2) % 5) box(g, 'rgba(253,250,240,.92)', x + dx * d - dy * 2, y - 1 + dy * d + dx * 2, 2, 2);
        }
      }
      disc(g, '#5a3a22', x, y - 1, 1);
    });
  },
};

const CHALTEN = {
  name: 'El Chaltén, Argentina',
  ground: 98,
  land(g, lights) {
    range(g, [[24, 78, 1], [58, 92, 1.5], [92, 100, 2.1], [112, 132, 2.9], [132, 108, 2.2], [152, 94, 2.4], [178, 80, 1.4], [222, 72, 0.9]], { lit: '#c9a08a', shade: '#7a6b92', snow: '#fbfdff', snowShade: '#b5c6e6', line: 26, base: 124, rough: 4, seed: 17 });
    range(g, [[10, 44, 0.8], [66, 38, 0.7], [118, 42, 0.8], [170, 36, 0.7], [236, 46, 0.8]], { lit: '#f2f7ff', shade: '#a9bde0', base: 122, rough: 5, seed: 40 });
    box(g, '#2fa3a8', 0, 112, VIEW.w, 36);
    for (let y = 113; y < 134; y += 2) for (let x = (y * 19) % 23; x < VIEW.w; x += 23) box(g, y % 4 === 1 ? '#6fd0cb' : '#1f8791', x, y, 9 - (y % 5), 1);
    const r = seeded(8);
    for (let x = -4; x < VIEW.w; x += 5) {
      const far = Math.abs(x - 126) / 126;
      const y = 113 - r() * 4 - far * 9;
      const tall = 8 + r() * 5 + far * 7;
      if (far < 0.3) continue;
      for (let i = 0; i < tall; i += 1) box(g, ['#d9562e', '#ef8a34', '#b63c2c', '#f2b13c'][Math.floor(r() * 4)], x - i * 0.32 + 3, y - tall + i * 1.2 + 6, 1 + i * 0.64, 2);
    }
    hill(g, '#b9893f', 134, 4, 5.2, '#d9ab55');
    // un refugio y un guanaco
    box(g, '#a4532f', 196, 116, 26, 20);
    box(g, '#7d3c22', 217, 116, 5, 20);
    for (let i = 0; i < 9; i += 1) box(g, i % 2 ? '#33485f' : '#3f5873', 193 + i * 1.1, 116 - i, 32 - i * 2.2, 1);
    box(g, '#fff4dc', 200, 121, 7, 7);
    box(g, '#3b4a63', 201, 122, 5, 5);
    lights.push([201, 122, 5, 5, true]);
    box(g, '#5a2c18', 210, 122, 6, 14);
    shape(g, { '#': '#c98544', o: '#33323c', w: '#fdf3e0' }, ['.#.#..........', '.oo#..........', '####..........', '..##..........', '..##..........', '..w#.......#..', '..w##########.', '..w##########.', '...wwwwwwwww#.', '...ww#...ww.#.', '...#.#...#..#.', '...#.#...#..#.', '...w.w...w..w.'], 58, 122);
  },
  live(g, t) {
    for (let i = 0; i < 10; i += 1) if (Math.sin(t * 1.2 + i * 1.9) > 0.45) box(g, 'rgba(255,255,255,.75)', 70 + ((i * 41) % 116), 114 + ((i * 5) % 17), 4, 1);
  },
};

// Rows of city blocks, small and pale far away, bigger toward the window.
const city = (g, lights, { from, to, seed, colors, skip = () => false, first = 5 }) => {
  const r = seeded(seed);
  for (let y = from, h = first; y < to; y += h * 0.72, h *= 1.24) {
    for (let x = -4 - r() * 6; x < VIEW.w;) {
      const w = h * (0.9 + r() * 1.1);
      const top = y - h * (0.1 + r() * 0.45);
      if (!skip(x + w / 2, y)) {
        const color = colors[Math.floor(r() * colors.length)];
        box(g, color, x, top, w, VIEW.h - top);
        box(g, 'rgba(0,0,0,.2)', x + w - Math.max(1, w * 0.22), top, Math.max(1, w * 0.22), VIEW.h - top);
        box(g, r() > 0.45 ? '#c96a44' : '#e9ddc8', x, top, w, Math.max(1, h * 0.1));
        const [ww, wh] = h > 14 ? [2, 3] : [1, 1];
        for (let wy = top + h * 0.22; wy < y + h * 0.7; wy += wh * 2 + 1) for (let wx = x + 1.5; wx < x + w * 0.76; wx += ww * 2 + 1) {
          box(g, 'rgba(40,46,70,.55)', wx, wy, ww, wh);
          if (r() < 0.4) lights.push([Math.round(wx), Math.round(wy), ww, wh, true]);
        }
      }
      x += w + (r() > 0.8 ? h * 0.25 : 0);
    }
  }
};

const BARCELONA = {
  name: 'Barcelona, España',
  ground: 46,
  land(g, lights) {
    box(g, '#2a7fb4', 0, 44, VIEW.w, 30);
    for (let y = 46; y < 66; y += 3) for (let x = (y * 17) % 29; x < VIEW.w; x += 29) box(g, y % 2 ? '#4f9fcb' : '#216a9c', x, y, 8 + (y % 5), 1);
    // las dos torres del puerto y el hotel Vela
    [[18, '#b8b4b0'], [38, '#dfe6ea']].forEach(([x, color], n) => {
      box(g, color, x, 32, 9, 38);
      box(g, 'rgba(0,0,0,.22)', x + 6, 32, 3, 38);
      for (let y = 35; y < 66; y += 3) box(g, n ? '#8fa6b8' : '#7d7a80', x + 1, y, 7, 1);
      for (let y = 34; y < 66; y += 3) lights.push([x + 1, y, 6, 1, y % 2 === 0]);
      box(g, '#e2574c', x + 4, 30, 1, 2);
    });
    for (let i = 0; i < 28; i += 1) box(g, i % 3 ? '#9fc4d8' : '#7ba6c0', 226 + (1 - Math.sqrt(1 - ((27 - i) / 28) ** 2)) * 13, 38 + i, 13 - (1 - Math.sqrt(1 - ((27 - i) / 28) ** 2)) * 13 + 1, 1);
    city(g, lights, { from: 66, to: 142, seed: 33, first: 5, colors: ['#e8c9a0', '#d99a6c', '#c8785a', '#f0e2c8', '#b9a8a0', '#dcb98a'], skip: (x, y) => Math.abs(x - 126) < 29 && y > 70 && y < 104 });
    // la Sagrada Familia
    const spire = (x, top, base, wide, color, shade) => {
      for (let y = top; y < base; y += 1) {
        const half = Math.max(0.5, (wide / 2) * Math.min(1, 0.12 + ((y - top) / (base - top)) ** 0.75));
        box(g, color, x - half, y, half * 2, 1);
        box(g, shade, x + half * 0.3, y, half * 0.7, 1);
        if (y > top + 6 && y < base - 14 && y % 4 === 0) box(g, '#6d5138', x - half * 0.4, y, Math.max(1, half * 0.7), 2);
      }
    };
    spire(126, 18, 104, 21, '#d9bd92', '#b0905f');
    box(g, '#fff4dc', 126, 11, 1, 8);
    box(g, '#fff4dc', 124, 13, 5, 1);
    [[114, 34], [138, 34]].forEach(([x, top]) => spire(x, top, 104, 13, '#cfb184', '#a4854f'));
    [[98, 40], [105, 35], [147, 35], [154, 40]].forEach(([x, top], i) => {
      spire(x, top, 106, 9, i < 2 ? '#e6c994' : '#dcc7a4', i < 2 ? '#bd9a5c' : '#b29a72');
      box(g, ['#e8b13a', '#d9483b', '#e8b13a', '#d9483b'][i], x - 1, top - 3, 3, 3);
      lights.push([x - 1, 78, 2, 14, true]);
    });
    box(g, '#d9bd92', 93, 92, 67, 16);
    box(g, '#b0905f', 93, 106, 67, 2);
    for (let i = 0; i < 6; i += 1) {
      const x = 97 + i * 11;
      for (let k = 0; k < 6; k += 1) box(g, '#e6cfa6', x - k * 0.6 + 2, 87 + k, k * 1.2 + 1, 1);
      box(g, '#5d432c', x, 95, 4, 11);
      lights.push([x + 1, 96, 2, 8, true]);
    }
    disc(g, '#5a7fb0', 126, 87, 3);
    for (let x = 90; x < 166; x += 6) disc(g, x % 4 ? '#4f8a48' : '#3f7a40', x, 110, 4, 3);
  },
  live(g, t) {
    const x = 60 + ((t * 0.7) % 150);
    box(g, '#fdfaf0', x, 52, 9, 2);
    box(g, '#fdfaf0', x + 3, 50, 4, 2);
    box(g, 'rgba(255,255,255,.5)', x - 6, 54, 6, 1);
  },
};

// Where something on the avenue is: `side` from -1 to 1 across it, `far` from 0 (the horizon) to 1.
const onAvenue = (side, far) => [126 + side * (5 + 104 * far ** 1.6), 60 + 88 * far ** 1.6, 0.5 + 6 * far ** 1.6];
const BUENOS_AIRES = {
  name: 'Buenos Aires, Argentina',
  ground: 56,
  land(g, lights) {
    box(g, '#b9a9a6', 0, 58, VIEW.w, 90);
    [[60, 40, 9], [74, 46, 10], [88, 42, 8], [150, 44, 9], [162, 36, 11], [178, 45, 9], [104, 48, 7], [140, 49, 7]].forEach(([x, y, w], i) => {
      box(g, ['#c8b8b4', '#d8c4b4', '#b4a8b0'][i % 3], x, y, w, 30);
      for (let k = y + 2; k < 62; k += 3) {
        box(g, '#8d8794', x + 1, k, w - 3, 1);
        if (k % 2) lights.push([x + 1, k, w - 4, 1, true]);
      }
    });
    // la avenida
    for (let y = 60; y < VIEW.h; y += 1) {
      const far = ((y - 60) / 88) ** (1 / 1.6);
      const half = 5 + 104 * far ** 1.6;
      box(g, '#5c5a68', 126 - half, y, half * 2, 1);
      box(g, '#e8e0d0', 126 - half - 1 - far * 5, y, 1 + far * 5, 1);
      box(g, '#e8e0d0', 126 + half, y, 1 + far * 5, 1);
      box(g, '#6f9a52', 126 - half * 0.2, y, half * 0.4, 1);
      if (Math.floor(Math.log(y - 57) * 9) % 2) [-0.82, -0.66, 0.66, 0.82].forEach((s) => box(g, '#cfcad6', 126 + s * half, y, Math.max(1, far * 2), 1));
    }
    // los edificios a los dos lados
    [[92, 32, 10], [77, 32, 15], [57, 26, 20], [30, 20, 27], [-10, 12, 40]].forEach(([x, top, w], i) => [x, VIEW.w - x - w].forEach((bx, n) => {
      const wall = [['#efe4d2', '#e0cdb0', '#f4ece0', '#d9c7b2', '#efe4d2'], ['#e8d8bc', '#d8a888', '#efe6d8', '#cfb79c', '#f2ead9']][n][i];
      const base = 74 + i * 17 + (i === 4 ? 8 : 0);
      box(g, wall, bx, top + 8, w, base - top - 8);
      box(g, 'rgba(0,0,0,.16)', n ? bx : bx + w * 0.8, top + 8, w * 0.2, base - top - 8);
      box(g, '#5f6b78', bx, top + 3, w, 5);
      box(g, '#7b8896', bx + 1, top + 3, w - 2, 1);
      if (i > 1) { disc(g, '#4c5a68', n ? bx + 4 : bx + w - 5, top + 3, 4, 4); box(g, '#4c5a68', n ? bx + 4 : bx + w - 5, top - 5, 1, 5); }
      const [ww, wh, dx, dy] = i < 2 ? [1, 2, 3, 5] : [2, 4, 5, 8];
      for (let y = top + 11; y < base - 5; y += dy) for (let wx = bx + 2; wx < bx + w - 2; wx += dx) {
        box(g, '#46506a', wx, y, ww, wh);
        if (i > 2) box(g, '#8b8078', wx - 1, y + wh, ww + 2, 1);
        lights.push([Math.round(wx), y, ww, wh, (Math.round(wx) * 7 + y * 3) % 5 < 2]);
      }
      box(g, i % 2 ? '#a3403a' : '#3a6b5a', bx, base - 4, w, 2);
    }));
    [-1.13, 1.13].forEach((s) => [0.32, 0.45, 0.58, 0.72, 0.88].forEach((far, i) => {
      const [x, y, k] = onAvenue(s, far);
      box(g, '#5d4030', x, y - k * 1.5, Math.max(1, k * 0.4), k * 1.5);
      disc(g, i % 2 ? '#8f6bc0' : '#4f8a48', x, y - k * 2.6, k * 1.4, k * 1.2);
      disc(g, i % 2 ? '#a985d6' : '#66a35a', x - k * 0.4, y - k * 3, k * 0.8, k * 0.6);
    }));
    // la plaza y el Obelisco
    disc(g, '#d8cdbd', 126, 119, 38, 8);
    disc(g, '#7dab5c', 126, 119, 34, 6);
    disc(g, '#d8cdbd', 126, 119, 17, 4);
    for (let y = 16; y < 120; y += 1) {
      const half = y < 25 ? ((y - 15) / 10) * 4.5 : 4.5 + ((y - 25) / 95) * 4;
      box(g, '#fbf6ec', 126 - half, y, half * 2, 1);
      box(g, '#cfc6cc', 126 + half * 0.25, y, half * 0.75, 1);
    }
    [[125, 27], [125, 31]].forEach(([x, y]) => box(g, '#5a5866', x, y, 2, 2));
    box(g, '#5a5866', 124, 112, 4, 7);
  },
  live(g, t) {
    const paint = ['#f7f4ee', '#22222a', '#d2453c', '#f7f4ee', '#3d6fb0', '#22222a', '#b9bcc6'];
    const cars = Array.from({ length: 22 }, (_, i) => {
      const away = i % 2;
      const part = (t * (0.035 + (i % 3) * 0.006) + i * 0.137) % 1;
      return { i, away, far: away ? 1 - part : part, side: (away ? 1 : -1) * (0.58 + (i % 3) * 0.16) };
    }).sort((a, b) => a.far - b.far);
    cars.forEach(({ i, away, far, side }) => {
      if (far < 0.1) return;
      const [x, y, k] = onAvenue(side, far);
      const [w, h] = [Math.max(2, k * 1.7), Math.max(1, k)];
      const taxi = i % 4 === 1;
      box(g, 'rgba(20,20,34,.35)', x - w / 2 - 1, y, w + 2, Math.max(1, k * 0.25));
      box(g, taxi ? '#22222a' : paint[i % 7], x - w / 2, y - h, w, h);
      if (k > 1.6) {
        box(g, taxi ? '#ffcf2e' : 'rgba(255,255,255,.35)', x - w * 0.36, y - h * 1.5, w * 0.72, h * 0.6);
        box(g, away ? '#ff5a48' : '#fff2b0', x - w / 2, y - h * 0.65, Math.max(1, k * 0.35), Math.max(1, k * 0.25));
        box(g, away ? '#ff5a48' : '#fff2b0', x + w / 2 - k * 0.35, y - h * 0.65, Math.max(1, k * 0.35), Math.max(1, k * 0.25));
      }
    });
  },
};

const ZOCALO = {
  name: 'Ciudad de México, México',
  ground: 62,
  land(g, lights) {
    range(g, [[34, 40, 0.5], [92, 34, 0.4], [150, 38, 0.45], [214, 52, 0.62]], { lit: '#8f97b8', shade: '#7580a6', snow: '#eef4ff', snowShade: '#c2d0ea', line: 33, base: 82, rough: 2, seed: 23 });
    city(g, lights, { from: 66, to: 88, seed: 71, first: 6, colors: ['#e0c6a4', '#c8785a', '#efe2cc', '#d99a6c', '#b9aaa4', '#e6b45a'] });
    // la plaza
    box(g, '#a9a39f', 0, 100, VIEW.w, 48);
    for (let y = 104; y < VIEW.h; y += 5 + (y - 100) * 0.12) box(g, '#9a948f', 0, y, VIEW.w, 1);
    for (let i = -14; i < 15; i += 1) for (let y = 101; y < VIEW.h; y += 1) box(g, '#9a948f', 126 + i * (8 + (y - 100) * 0.35), y, 1, 1);
    // la Catedral Metropolitana
    const [stone, shade, pale] = ['#b59f88', '#8c7763', '#d8c6ac'];
    disc(g, '#c9a24a', 93, 58, 9, 8);
    disc(g, '#dcb95f', 90, 56, 4, 5);
    box(g, stone, 83, 59, 21, 12);
    box(g, pale, 82, 59, 23, 1);
    box(g, pale, 92, 45, 3, 5);
    box(g, pale, 93, 41, 1, 5);
    box(g, stone, 30, 70, 92, 34);
    for (let i = 0; i < 7; i += 1) box(g, i % 2 ? pale : stone, 30 + i * 13, 67, 6, 3);
    box(g, pale, 30, 70, 92, 1);
    [[40, 0], [94, 1]].forEach(([x]) => {
      box(g, stone, x, 46, 18, 58);
      box(g, shade, x + 13, 46, 5, 58);
      [46, 58, 70].forEach((y) => box(g, pale, x - 1, y, 20, 2));
      [[3, 49], [9, 49], [3, 61], [9, 61]].forEach(([dx, y]) => { box(g, '#4b3d38', x + dx, y, 4, 8); lights.push([x + dx, y, 4, 8, true]); });
      for (let i = 0; i < 9; i += 1) box(g, i % 3 ? pale : shade, x + 9 - 1 - Math.sin((i / 9) * 1.6) * 7, 36 + i, 2 + Math.sin((i / 9) * 1.6) * 14, 1);
      box(g, pale, x + 8, 30, 1, 6);
      box(g, pale, x + 7, 32, 3, 1);
    });
    box(g, pale, 66, 60, 21, 44);
    box(g, shade, 84, 60, 3, 44);
    for (let i = 0; i < 6; i += 1) box(g, pale, 68 + i * 1.5, 60 - i, 17 - i * 3, 1);
    disc(g, '#f7f0e0', 76, 67, 4);
    box(g, '#33323c', 76, 64, 1, 4);
    box(g, '#33323c', 76, 67, 3, 1);
    [[48, 92, 6], [72, 86, 9], [100, 92, 6]].forEach(([x, y, w]) => { box(g, '#5a3a2a', x, y, w, 104 - y); box(g, pale, x - 1, y - 2, w + 2, 2); lights.push([x + 1, y + 2, w - 2, 5, true]); });
    // el Palacio Nacional
    box(g, '#a04f3c', 148, 78, 110, 26);
    box(g, '#7f3a2e', 148, 100, 110, 4);
    for (let x = 148; x < VIEW.w; x += 5) box(g, '#c98a6c', x, 76, 3, 2);
    box(g, '#d8c6ac', 148, 78, 110, 1);
    box(g, '#d8c6ac', 148, 90, 110, 1);
    for (let x = 152; x < VIEW.w; x += 9) [81, 93].forEach((y) => { box(g, '#d8c6ac', x - 1, y - 1, 5, 8); box(g, '#3d2f36', x, y, 3, 6); lights.push([x, y, 3, 6, x % 2 === 0]); });
    box(g, '#b8624c', 206, 68, 16, 36);
    box(g, '#d8c6ac', 205, 68, 18, 2);
    box(g, '#d8c6ac', 212, 60, 4, 8);
    box(g, '#3d2f36', 210, 92, 8, 12);
    // jacarandas y gente
    [[8, 100], [20, 103], [132, 100], [142, 102]].forEach(([x, y], i) => { box(g, '#5d4030', x, y - 6, 2, 9); disc(g, i % 2 ? '#a57bd0' : '#8f66c0', x, y - 11, 8, 6); disc(g, '#c09be4', x - 2, y - 13, 4, 3); });
    // el asta de la bandera
    disc(g, '#d8cdbd', 178, 134, 12, 3);
    box(g, '#fbf6ec', 177, 22, 2, 112);
    disc(g, '#f2b632', 178, 21, 1);
  },
  live(g, t) {
    const r = seeded(6);
    for (let i = 0; i < 26; i += 1) {
      const y = 108 + r() * 34;
      const dir = r() > 0.5 ? 1 : -1;
      const x = (((r() * 270 + dir * t * (0.6 + r())) % 262) + 262) % 262;
      const s = y > 124 ? 2 : 1;
      box(g, 'rgba(30,26,40,.3)', x - 1, y, s + 2, 1);
      box(g, ['#d2453c', '#2f6fd0', '#f2b632', '#fdfaf0', '#2f7a5a', '#33323c'][i % 6], x, y - s * 2, s, s * 2);
      box(g, '#8a5a3c', x, y - s * 3, s, s);
    }
    for (let i = 0; i < 42; i += 1) {
      const lift = Math.sin(t * 2.2 - i * 0.24) * (1 + i * 0.075);
      const color = i < 14 ? '#0f8a55' : i < 28 ? '#fbf8f0' : '#cf2f3a';
      box(g, color, 179 + i, 25 + lift, 1, 27);
      if (Math.cos(t * 2.2 - i * 0.24) < -0.3) box(g, 'rgba(0,0,0,.13)', 179 + i, 25 + lift, 1, 27);
    }
    const mid = 200 - 1;
    const lift = Math.sin(t * 2.2 - 21 * 0.24) * 2.5;
    disc(g, '#8a6a3a', mid + 1, 38 + lift, 3, 3);
    box(g, '#4f8a48', mid - 2, 41 + lift, 7, 1);
  },
};

export const PLACES = [BARCELONA, CARTAGENA, BUENOS_AIRES, CUSCO, ZOCALO, CONSUEGRA, CHOLULA, CHALTEN];

const cloud = (g, x, y, s, color, under) => {
  [[0, 0, 9], [9, -3, 8], [18, -1, 9], [27, 1, 6]].forEach(([dx, dy, r]) => disc(g, color, x + dx * s, y + dy * s, r * s, r * 0.5 * s));
  box(g, under, x - 6 * s, y + 3 * s, 38 * s, 1);
};

// A black cat asleep on the windowsill: the one from La siesta del gato.
const drawCat = (g, t) => {
  const breath = Math.sin(t * 1.7) > 0 ? 1 : 0;
  const [fur, light, dark] = ['#33323c', '#5a5868', '#201f27'];
  // the tail, hanging over the sill
  for (let i = 0; i < 17; i += 1) box(g, i > 13 ? light : fur, 431 + Math.sin(i * 0.3) * 2.5, 153 + i, 5, 1);
  disc(g, fur, 410, 148 - breath, 24, 11 + breath);
  box(g, light, 402, 137 - breath, 14, 1);
  [[409, 139], [417, 139], [425, 142]].forEach(([x, y]) => [0, 1, 2, 3, 4, 5, 6].forEach((k) => box(g, light, x + k * 0.5, y - breath + k, 2, 1)));
  // the head, resting on its paws
  [[376, 0], [390, 1]].forEach(([x, right]) => {
    for (let i = 0; i < 8; i += 1) {
      box(g, dark, x + (right ? 8 - i : 0) - 1, 134 + i, i + 3, 1);
      box(g, fur, x + (right ? 8 - i : 0), 135 + i, i + 1, 1);
      if (i > 3 && i < 7) box(g, '#8a6470', x + (right ? 9 - i : 1), 135 + i, i - 2, 1);
    }
  });
  disc(g, dark, 387, 149, 14, 11);
  disc(g, fur, 387, 149, 13, 10);
  [379, 390].forEach((x) => {
    box(g, '#e6e3ef', x, 149, 1, 1);
    box(g, '#e6e3ef', x + 1, 150, 4, 1);
    box(g, '#e6e3ef', x + 5, 149, 1, 1);
  });
  box(g, '#e58b9b', 386, 152, 3, 1);
  box(g, '#e58b9b', 387, 153, 1, 1);
  box(g, light, 370, 152, 5, 1);
  box(g, light, 399, 152, 5, 1);
  disc(g, light, 382, 158, 4, 1);
  disc(g, light, 392, 158, 4, 1);
  for (let i = 0; i < 3; i += 1) {
    const age = (t * 0.28 + i / 3) % 1;
    g.globalAlpha = Math.sin(age * Math.PI) * 0.95;
    shape(g, '#ffffff', age > 0.5 ? ['#####', '...#.', '..#..', '.#...', '#####'] : ['####', '..#.', '.#..', '####'], Math.round(368 - age * 12), Math.round(134 - age * 28));
  }
  g.globalAlpha = 1;
};

// Everything that stays still for a minute, painted once: { sky, land, room, light, place }.
export const paintStill = (place, hour, part, width = W, height = H) => {
  const light = lightAt(hour);
  const up = Math.sin(Math.max(0, Math.min(1, (hour - 7.2) / 10.5)) * Math.PI);
  const sun = { x: 26 + part * 200, y: place.ground + 6 - up * (place.ground - 6) };
  const sky = paintSky(light, sun);

  const lights = [];
  const [raw, r] = layer(VIEW.w, VIEW.h);
  place.land(r, lights);
  const [land, l] = layer(VIEW.w, VIEW.h);
  l.drawImage(raw, 0, 0);
  l.globalCompositeOperation = 'multiply';
  box(l, css(light.land), 0, 0, VIEW.w, VIEW.h);
  l.globalCompositeOperation = 'destination-in';
  l.drawImage(raw, 0, 0);
  l.globalCompositeOperation = 'source-over';
  if (light.glow > 0.05) lights.filter((w) => w[4]).forEach(([x, y, w, h], i) => box(l, `rgba(${i % 4 ? '255,200,96' : '255,232,170'},${light.glow.toFixed(2)})`, x, y, w, h));

  // The room: a dark wall to read on, the frame, a curtain and the sill.
  const [room, g] = layer(width, height);
  const wall = light.wall;
  const tone = (k) => css(wall.map((v) => v * k));
  box(g, tone(1), 0, 0, width, height);
  for (let x = 0; x < width; x += 12) box(g, tone(0.93), x, 0, 1, height);
  box(g, tone(0.72), 0, 166, width, height - 166);
  for (let x = 0; x < width; x += 40) box(g, tone(0.62), x, 172, 1, height);
  g.translate(width - W, 0);
  const wood = (k) => css(mix(rgb('#7a4a2c'), light.land, 0.12).map((v) => v * k * (0.55 + 0.45 * (light.land[0] / 255))));
  const { x, y, w, h } = VIEW;
  box(g, wood(0.55), x - 7, y - 7, w + 14, h + 12);
  box(g, wood(1), x - 6, y - 6, w + 12, h + 10);
  box(g, wood(1.25), x - 6, y - 6, w + 12, 1);
  box(g, wood(0.7), x - 1, y - 1, w + 2, h + 2);
  g.clearRect(x, y, w, h);
  box(g, wood(1.15), x - 14, 158, w + 28, 3);
  box(g, wood(0.85), x - 14, 161, w + 28, 4);
  box(g, wood(0.5), x - 12, 165, w + 24, 2);
  // the curtain, tied back
  const cloth = (k) => css(rgb('#d2453c').map((v, i) => v * k * (0.5 + 0.5 * (light.land[i] / 255))));
  box(g, wood(0.7), x - 22, 3, w + 44, 2);
  for (let j = 0; j < 150; j += 1) {
    const wide = j < 88 ? 30 - (j / 88) ** 1.8 * 17 : 13 + ((j - 88) / 62) ** 0.8 * 7;
    for (let i = 0; i < wide; i += 1) {
      const fold = Math.sin((i / wide) * 15 + j * 0.012);
      box(g, cloth(fold > 0.35 ? 1.08 : fold < -0.45 ? 0.68 : 0.88), x - 20 + i, 5 + j, 1, 1);
    }
  }
  box(g, '#f2b632', x - 21, 92, 15, 3);
  // a cactus in a clay pot
  const pot = (hex) => css(rgb(hex).map((v, i) => (v * light.land[i]) / 255));
  box(g, pot('#3f8a4c'), 443, 128, 8, 20);
  box(g, pot('#5fae68'), 444, 128, 2, 20);
  box(g, pot('#3f8a4c'), 437, 134, 4, 8);
  box(g, pot('#3f8a4c'), 437, 140, 7, 3);
  box(g, pot('#3f8a4c'), 453, 130, 4, 8);
  box(g, pot('#3f8a4c'), 450, 136, 7, 3);
  box(g, '#ff7eb0', 445, 125, 4, 3);
  for (let i = 0; i < 11; i += 1) box(g, pot(i < 3 ? '#d9694a' : '#c8553d'), 438 + (i < 3 ? 0 : i * 0.25), 147 + i, 18 - (i < 3 ? 0 : i * 0.5), 1);
  // sunlight on the wall under the window
  if (light.dark < 0.6) {
    g.globalCompositeOperation = 'lighter';
    for (let j = 172; j < height; j += 2) {
      g.fillStyle = `rgba(255,206,130,${(0.1 * (1 - light.dark) * Math.max(0, 1 - (j - 172) / 95)).toFixed(3)})`;
      g.fillRect(Math.round(300 - part * 90 + (j - 172) * (0.7 - part * 1.4)), j, 96, 2);
    }
    g.globalCompositeOperation = 'source-over';
  }
  return { sky, land, room, light, place, left: width - W };
};

export const paintFrame = (g, still, t) => {
  const { sky, land, room, light, place, left } = still;
  g.save();
  g.translate(VIEW.x + left, VIEW.y);
  g.beginPath();
  g.rect(0, 0, VIEW.w, VIEW.h);
  g.clip();
  g.drawImage(sky, 0, 0);
  const white = css(mix(light.low, [255, 255, 255], 0.55 * (1 - light.dark)));
  const under = css(mix(light.middle, light.low, 0.5));
  [[20, 22, 0.9, 1.1], [120, 36, 0.6, 0.7], [210, 16, 1.1, 0.9]].forEach(([x, y, s, v]) => cloud(g, Math.round(((x + t * v) % (VIEW.w + 60)) - 40), y, s, white, under));
  g.drawImage(land, 0, 0);
  place.live?.(g, t);
  g.restore();
  g.drawImage(room, 0, 0);
  g.save();
  g.translate(left, 0);
  drawCat(g, t);
  g.restore();
};
