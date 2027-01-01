// A handful of something thrown in the air, over the whole page: confetti, petals, clovers.
// It draws on a canvas of its own, never takes a click, and takes the canvas away when the
// last piece has landed. Nothing at all for someone who asked for less movement.
const SHAPES = {
  papel: (c, s) => c.fillRect(-s / 2, -s / 3, s, s / 1.6),
  petalo: (c, s) => { c.beginPath(); c.ellipse(0, 0, s * 0.65, s * 0.36, 0, 0, 7); c.fill(); },
  lunar: (c, s) => { c.beginPath(); c.arc(0, 0, s * 0.45, 0, 7); c.fill(); },
  corazon: (c, s) => { c.beginPath(); c.moveTo(0, s * 0.6); c.bezierCurveTo(-s, -s * 0.1, -s * 0.5, -s * 0.8, 0, -s * 0.25); c.bezierCurveTo(s * 0.5, -s * 0.8, s, -s * 0.1, 0, s * 0.6); c.fill(); },
  trebol: (c, s) => { for (let i = 0; i < 4; i += 1) { c.beginPath(); c.arc(Math.cos(i * 1.571 + 0.785) * s * 0.33, Math.sin(i * 1.571 + 0.785) * s * 0.33, s * 0.32, 0, 7); c.fill(); } },
  murcielago: (c, s) => { const z = s * 1.3; c.beginPath(); c.moveTo(0, -z * 0.2); c.lineTo(z * 0.15, -z * 0.45); c.quadraticCurveTo(z * 0.5, -z * 0.5, z, -z * 0.1); c.quadraticCurveTo(z * 0.6, -z * 0.05, z * 0.5, z * 0.25); c.quadraticCurveTo(z * 0.25, 0, 0, z * 0.45); c.quadraticCurveTo(-z * 0.25, 0, -z * 0.5, z * 0.25); c.quadraticCurveTo(-z * 0.6, -z * 0.05, -z, -z * 0.1); c.quadraticCurveTo(-z * 0.5, -z * 0.5, -z * 0.15, -z * 0.45); c.fill(); },
  birrete: (c, s) => { const z = s * 1.7; c.beginPath(); c.moveTo(0, -z * 0.45); c.lineTo(z, 0); c.lineTo(0, z * 0.45); c.lineTo(-z, 0); c.fill(); c.fillRect(-z * 0.45, z * 0.1, z * 0.9, z * 0.45); c.fillStyle = '#f5c451'; c.fillRect(z * 0.62, 0, z * 0.12, z * 0.7); },
};

export function confeti({ x = 0.5, y = 0.45, count = 70, colors = ['#f7b52b', '#e5397f', '#22a699', '#7a3fb0', '#3b82d6'], shape = 'papel', size = 11, force = 1 } = {}) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.confeti = '';
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const pieces = Array.from({ length: count }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
    const speed = (260 + Math.random() * 420) * force;
    return { x: x * width, y: y * height, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 9, size: size * (0.7 + Math.random() * 0.7), color: colors[Math.floor(Math.random() * colors.length)], sway: Math.random() * 6 };
  });
  let last = performance.now();
  let age = 0;
  const draw = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    age += dt;
    ctx.clearRect(0, 0, width, height);
    let alive = false;
    pieces.forEach((p) => {
      const drag = Math.exp(-1.9 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag + 420 * dt;
      p.x += (p.vx + Math.sin(age * 3 + p.sway) * 34) * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      if (p.y > height + 30) return;
      alive = true;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.turn);
      ctx.globalAlpha = Math.min(1, Math.max(0, 5 - age));
      ctx.fillStyle = p.color;
      SHAPES[shape](ctx, p.size);
      ctx.restore();
    });
    if (alive && age < 5) requestAnimationFrame(draw);
    else canvas.remove();
  };
  requestAnimationFrame(draw);
}

// The same, out of the thing that was just tapped.
export const confetiDesde = (element, more) => {
  const box = element.getBoundingClientRect();
  confeti({ x: (box.left + box.width / 2) / window.innerWidth, y: (box.top + box.height / 3) / window.innerHeight, count: 26, force: 0.8, ...more });
};
