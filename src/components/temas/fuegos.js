// Fireworks on a canvas, for a theme's sky. Knows nothing about React or about what they
// celebrate: `launch` sends one up, `write` spells something with them, `tick` draws.
export const NAME = 'tema:fuegos';
// Anything on the page can ask for some: `fuegos({ count: 3 })`, `fuegos({ text: '2027' })`.
export const fuegos = (detail) => window.dispatchEvent(new CustomEvent(NAME, { detail }));

const GOLD = ['#ffe9a8', '#f5c451', '#ffd77a'];
const COLORS = [GOLD, ['#ff8a8a', '#e5484d', '#ffd0c2'], ['#d6ec8b', '#a3c24b', '#f4ffd1'], ['#9fc5ff', '#5b8def', '#e2eeff'], ['#ffb3dd', '#e0559f', '#ffe3f3']];
const LETTERS = ['#e0a02a', '#c98218', '#efb844']; // deeper: these overlap, and light adds up to white
const GRAVITY = 70; // pixels a second, every second
const MOST = 900; // sparks at once: a slow computer has to keep up

const any = (list) => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => a + Math.random() * (b - a);

export function createShow(canvas) {
  const ctx = canvas.getContext('2d');
  let rockets = [];
  let sparks = [];
  let clean = true;

  const resize = () => {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
  };

  const spark = (x, y, angle, speed, color, more) => ({ x, y, px: x, py: y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color, age: 0, life: between(0.9, 1.5), size: 2, ...more });

  const burst = (x, y, kind = any(['bola', 'bola', 'sauce', 'anillo']), power = 1) => {
    if (sparks.length > MOST) return;
    const colors = kind === 'sauce' ? GOLD : any(COLORS);
    const count = Math.round((kind === 'anillo' ? 34 : 64) * Math.min(power, 1.3));
    const made = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + between(-0.05, 0.05);
      const speed = (kind === 'anillo' ? 150 : 190 * Math.sqrt(Math.random())) * power;
      return spark(x, y, angle, speed, any(colors), kind === 'sauce' ? { life: between(1.6, 2.4), heavy: 1.3 } : undefined);
    });
    sparks.push(...made);
  };

  // One goes up from the bottom and opens at (x, y), in parts of the screen from 0 to 1.
  const launch = ({ x = between(0.08, 0.92), y = between(0.08, 0.42), kind, power = between(0.7, 1.1) } = {}) => {
    const top = y * canvas.height;
    const from = Math.min(canvas.height, top + canvas.height * 0.55);
    rockets.push({ x: x * canvas.width, y: from, px: x * canvas.width, py: from, from, top, age: 0, time: between(0.65, 0.95), kind, power });
  };

  // Words made of sparks: they fly to their places, stay, and fall.
  const write = (text, { x = 0.5, y = 0.3, width = 0.5 } = {}) => {
    const w = Math.round(width * canvas.width);
    const pad = document.createElement('canvas');
    const size = Math.round((w / text.length) * 1.55);
    pad.width = w;
    pad.height = size;
    const pen = pad.getContext('2d', { willReadFrequently: true });
    pen.font = `900 ${size}px 'Arial Black', Arial, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(text, w / 2, size / 2, w);
    const { data } = pen.getImageData(0, 0, w, size);
    const step = Math.max(5, Math.round(w / 74));
    const left = x * canvas.width - w / 2;
    const top = y * canvas.height - size / 2;
    for (let j = 0; j < size; j += step) {
      for (let i = 0; i < w; i += step) {
        if (data[(j * w + i) * 4 + 3] < 128) continue;
        sparks.push(spark(x * canvas.width, y * canvas.height, 0, 0, any(LETTERS), { goal: [left + i, top + j], life: between(3.1, 3.7), size: Math.max(2.5, step * 0.42) }));
      }
    }
  };

  const move = (s, dt) => {
    s.px = s.x;
    s.py = s.y;
    s.age += dt;
    if (s.goal && s.age < 2.6) {
      const pull = 1 - Math.exp(-5 * dt);
      s.x += (s.goal[0] - s.x) * pull;
      s.y += (s.goal[1] - s.y) * pull;
      return;
    }
    const drag = Math.exp(-1.7 * dt);
    s.vx *= drag;
    s.vy = s.vy * drag + GRAVITY * (s.heavy || 1) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  };

  // Each frame fades the last one a little, and that is what draws the tails.
  const tick = (dt) => {
    if (!rockets.length && !sparks.length) {
      if (!clean) ctx.clearRect(0, 0, canvas.width, canvas.height);
      clean = true;
      return false;
    }
    clean = false;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,.24)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    rockets = rockets.filter((r) => {
      r.px = r.x;
      r.py = r.y;
      r.age += dt;
      const part = Math.min(1, r.age / r.time);
      r.y = r.from + (r.top - r.from) * (1 - (1 - part) ** 2);
      ctx.strokeStyle = '#ffe9a8';
      ctx.globalAlpha = 0.9 - part * 0.5;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.px, r.py);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      if (part < 1) return true;
      burst(r.x, r.y, r.kind, r.power);
      return false;
    });

    sparks = sparks.filter((s) => {
      move(s, dt);
      const left = 1 - s.age / s.life;
      if (left <= 0) return false;
      ctx.globalAlpha = Math.min(1, left * 1.6) * (s.goal || left < 0.45 ? between(0.55, 1) : 1);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.lineTo(s.x + 0.01, s.y);
      ctx.stroke();
      return true;
    });
    ctx.globalAlpha = 1;
    return true;
  };

  const clear = () => {
    rockets = [];
    sparks = [];
    tick(0);
  };

  // For someone who asked their computer for less movement: a few of them, standing still.
  const still = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    [[0.07, 0.2, 60], [0.9, 0.14, 74], [0.96, 0.52, 46], [0.04, 0.62, 50]].forEach(([x, y, r], n) => {
      for (let i = 0; i < 28; i += 1) {
        const angle = (i / 28) * Math.PI * 2;
        ctx.strokeStyle = COLORS[n][i % 3];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x * canvas.width + Math.cos(angle) * r * 0.4, y * canvas.height + Math.sin(angle) * r * 0.4);
        ctx.lineTo(x * canvas.width + Math.cos(angle) * r, y * canvas.height + Math.sin(angle) * r);
        ctx.stroke();
      }
    });
  };

  resize();
  return { resize, launch, burst, write, tick, clear, still };
}
