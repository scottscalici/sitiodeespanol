import { useEffect, useRef } from 'react';
import { NAME, createShow } from './fuegos';

// The sky's fireworks. `every` is how many seconds pass, more or less, between two of them
// (0: only when asked). Nothing is drawn while the sky is empty or the tab is hidden.
export default function Fuegos({ every = 0, className = '', style }) {
  const canvas = useRef(null);
  const pace = useRef(every);
  useEffect(() => { pace.current = every; }, [every]);

  useEffect(() => {
    const show = createShow(canvas.current);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) {
      const again = () => { show.resize(); show.still(); };
      again();
      window.addEventListener('resize', again);
      return () => window.removeEventListener('resize', again);
    }

    let frame;
    let last = performance.now();
    let wait = 1;
    const timers = new Set();
    const later = (ms, run) => {
      const id = setTimeout(() => { timers.delete(id); run(); }, ms);
      timers.add(id);
    };
    const draw = (now) => {
      frame = requestAnimationFrame(draw);
      if (now - last < 30) return; // about 30 a second is plenty, and half the work
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      if (pace.current) {
        wait -= dt;
        if (wait <= 0) {
          show.launch();
          wait = pace.current * (0.6 + Math.random() * 0.8);
        }
      }
      show.tick(dt);
    };
    const ask = ({ detail: { count = 1, text, at, gap = 260, stop, front, ...more } }) => {
      if (stop) {
        timers.forEach(clearTimeout);
        timers.clear();
        show.clear();
        return;
      }
      if (front) {
        // In front of everything for a moment. It never takes a click.
        canvas.current.style.zIndex = 60;
        later(4200, () => { canvas.current.style.zIndex = ''; });
      }
      if (text) show.write(text, at);
      for (let i = 0; i < count; i += 1) later(i * gap, () => show.launch(more));
    };
    frame = requestAnimationFrame(draw);
    window.addEventListener('resize', show.resize);
    window.addEventListener(NAME, ask);
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', show.resize);
      window.removeEventListener(NAME, ask);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden="true" className={`pointer-events-none ${className}`} style={{ width: '100%', height: '100%', ...style }} />;
}
