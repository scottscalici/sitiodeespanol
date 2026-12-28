import { useEffect, useRef } from 'react';
import { paintFrame, paintStill } from './paisajes';

const FRAME_MS = 125; // eight drawings a second: enough for pixel art, easy on an old computer

// The window behind everything, `width` by `height` big pixels. `hour` and `part` move the light and the sun.
export default function Ventana({ place, hour, part, width, height }) {
  const canvas = useRef(null);
  const still = useRef(null);
  const [h, p] = [Math.round(hour * 30) / 30, Math.round(part * 100) / 100]; // a new painting every two minutes, at most

  useEffect(() => {
    still.current = paintStill(place, h, p, width, height);
    paintFrame(canvas.current.getContext('2d'), still.current, performance.now() / 1000);
  }, [place, h, p, width, height]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame;
    let last = 0;
    const draw = (now) => {
      frame = requestAnimationFrame(draw);
      if (now - last < FRAME_MS) return;
      last = now;
      paintFrame(canvas.current.getContext('2d'), still.current, now / 1000);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvas} width={width} height={height} aria-hidden="true" className="absolute top-0 right-0" style={{ imageRendering: 'pixelated', width: `calc(var(--u) * ${width})`, height: `calc(var(--u) * ${height})` }} />;
}
