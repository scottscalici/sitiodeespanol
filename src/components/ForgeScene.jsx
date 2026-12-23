import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { Coal, Flame } from './forgeArt';

const STYLES = `
.forge-scene > * { position: absolute; left: 0; right: 0; bottom: 0; }
.forge-glow { height: 115%; background: linear-gradient(to top, #ff8a1e 0%, #f2560f 22%, rgba(190,42,8,.75) 52%, rgba(120,20,8,.35) 78%, rgba(90,16,8,0) 100%); transform: translateY(calc(100% - var(--forge-heat, 0) * 100%)); transition: transform 1.3s cubic-bezier(.2,.8,.3,1); }
.forge-flames { height: 78%; display: flex; align-items: flex-end; transform: scaleY(var(--forge-flames, 0)); transform-origin: bottom; transition: transform 1.3s cubic-bezier(.2,1.3,.4,1); }
.forge-flames svg { flex: 1; min-width: 0; margin-inline: -4%; overflow: visible; transform-origin: bottom; animation: forge-lick 1.5s ease-in-out infinite alternate; }
.forge-coals { height: 19%; width: 100%; }
.forge-hot { height: 19%; opacity: min(1, calc(var(--forge-heat, 0) * 2.2)); transition: opacity 1.3s; }
.forge-hot svg { position: absolute; inset: 0; width: 100%; height: 100%; animation: forge-pulse 2.6s ease-in-out infinite alternate; }
.forge-hot svg + svg { animation-delay: -1.4s; }
.forge-scene.forge-paused *, .forge-scene.forge-cold .forge-hot svg, .forge-scene.forge-no-flames .forge-flames svg { animation-play-state: paused; }
@keyframes forge-lick { 0% { transform: scale(1,.82) skewX(-2deg); } 50% { transform: scale(.95,1) skewX(2deg); } 100% { transform: scale(1.04,.88) skewX(-1deg); } }
@keyframes forge-pulse { from { opacity: .82; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .forge-scene * { animation: none !important; transition: none !important; } }
`;

// Laid out once with a fixed seed, so the coals never shuffle.
const COALS = (() => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const coals = [];
  for (let row = 0; row < 4; row++) {
    for (let x = -30; x < 1240; x += 62) {
      coals.push({
        x: Math.round(x + random() * 30 + (row % 2) * 30),
        y: Math.round(34 + row * 36 + random() * 14 - Math.sin((x / 1200) * Math.PI) * 14),
        size: Math.round(38 + random() * 14),
      });
    }
  }
  return coals;
})();
const FLAME_HEIGHTS = [62, 90, 70, 100, 74, 95, 66, 88, 60];

const coalBed = (lit, half) => (
  <svg key={`${lit}${half}`} className={lit ? '' : 'forge-coals'} viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice">
    {COALS.map((coal, i) => (half === undefined || i % 2 === half) && <Coal key={i} {...coal} index={i} lit={lit} />)}
  </svg>
);

const MAX_SPARKS = 90;
const FRAME_MS = 30; // sparks don't need more than ~30 frames a second
const wantsStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const flameSize = (heat, flamesFrom) => {
  if (heat >= 1) return 1;
  if (heat <= 0 || heat < flamesFrom) return 0;
  return 0.36 + (0.45 * (heat - flamesFrom)) / (1 - flamesFrom);
};

// A blacksmith's forge filling the screen behind a page, cold and gray at
// heat 0 and in full blaze at heat 1. Raising `heat` surges past the new level
// and settles. `flamesFrom` is the heat where flames first show. `paused`
// freezes it, for when something covers the page.
//
// `ref.current.burst(x, y, count)` pops sparks at a spot on the screen.
//
// Page content needs `relative z-10` to sit in front. Burst sparks fly over
// that content (z-20); the embers drifting up from the coals stay behind it, so
// nothing floats across text being read.
export default function ForgeScene({ heat = 0, flamesFrom = 0.5, paused = false, ref }) {
  const sceneRef = useRef(null);
  const backRef = useRef(null);
  const frontRef = useRef(null);
  const engineRef = useRef(null);
  const lastHeatRef = useRef(null);

  // The spark loop runs only while there's something to draw.
  useEffect(() => {
    const layers = [backRef, frontRef].map(({ current: canvas }) => ({ canvas, ctx: canvas.getContext('2d'), sparks: [], dirty: false }));
    const [back, front] = layers;
    const engine = { heat: 0, paused: false, frame: null, last: 0 };

    const resize = () => layers.forEach(({ canvas }) => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    });
    const add = (layer, x, y, power) => {
      if (layer.sparks.length >= MAX_SPARKS) return;
      layer.sparks.push({ x, y, vx: (Math.random() - 0.5) * power, vy: -Math.random() * power - 1.2, life: 1, size: 2 + Math.random() * 3 });
    };
    const draw = (layer, step) => {
      const { ctx, canvas } = layer;
      if (layer.dirty) ctx.clearRect(0, 0, canvas.width, canvas.height);
      layer.sparks = layer.sparks.filter((s) => s.life > 0);
      layer.dirty = layer.sparks.length > 0;
      layer.sparks.forEach((s) => {
        s.x += (s.vx + Math.sin(s.y / 30) * 0.4) * step;
        s.y += s.vy * step;
        s.life -= 0.008 * step;
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.life > 0.6 ? '#ffe08a' : '#ff8a1e';
        ctx.fillRect(s.x, s.y, s.size, s.size);
      });
    };
    const tick = (now) => {
      engine.frame = null;
      if (engine.paused) return;
      const elapsed = now - engine.last;
      if (elapsed >= FRAME_MS) {
        engine.last = now;
        const step = Math.min(elapsed, 60) / 16.7;
        if (Math.random() < engine.heat * 0.35 * step) add(back, Math.random() * back.canvas.width, back.canvas.height * 0.86, 1.5 + engine.heat * 2.5);
        layers.forEach((layer) => draw(layer, step));
      }
      if (engine.heat > 0 || layers.some((layer) => layer.dirty)) engine.frame = requestAnimationFrame(tick);
    };
    engine.wake = () => {
      if (!engine.frame && !engine.paused && !wantsStill()) engine.frame = requestAnimationFrame(tick);
    };
    engine.burst = (x, y, count) => {
      if (wantsStill()) return;
      for (let i = 0; i < count; i++) add(front, x, y, 7);
      front.dirty = true;
      engine.wake();
    };
    engine.surge = (level) => {
      if (wantsStill()) return;
      const { width, height } = back.canvas;
      for (let i = 0; i < 8; i++) {
        for (let n = 0; n < Math.ceil(level * 7); n++) add(back, (width * (i + 0.5)) / 8, height * 0.85, 4 + level * 6);
      }
      back.dirty = true;
    };

    resize();
    window.addEventListener('resize', resize);
    engineRef.current = engine;
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(engine.frame);
      engineRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    burst: (x, y, count = 8) => engineRef.current?.burst(x, y, count),
  }), []);

  useLayoutEffect(() => {
    const style = sceneRef.current.style;
    const flames = flameSize(heat, flamesFrom);
    const rising = lastHeatRef.current !== null && heat > lastHeatRef.current;
    lastHeatRef.current = heat;
    const settle = () => {
      style.setProperty('--forge-heat', heat);
      style.setProperty('--forge-flames', flames);
    };
    if (!rising || wantsStill()) {
      settle();
      return undefined;
    }
    style.setProperty('--forge-heat', Math.min(1.08, heat + 0.13));
    style.setProperty('--forge-flames', flames && flames + 0.12);
    engineRef.current?.surge(heat);
    const timer = setTimeout(settle, 700);
    return () => clearTimeout(timer);
  }, [heat, flamesFrom]);

  useEffect(() => {
    const engine = engineRef.current;
    engine.heat = heat;
    engine.paused = paused;
    engine.wake();
  }, [heat, paused]);

  const stillness = [paused && 'forge-paused', heat <= 0 && 'forge-cold', !flameSize(heat, flamesFrom) && 'forge-no-flames'].filter(Boolean).join(' ');

  return (
    <>
      <style>{STYLES}</style>
      <div ref={sceneRef} aria-hidden="true" className={`forge-scene fixed inset-0 z-0 overflow-hidden pointer-events-none bg-[#2b3038] ${stillness}`}>
        <svg width="100%" height="100%">
          <defs>
            <pattern id="forge-bricks" width="150" height="88" patternUnits="userSpaceOnUse">
              <rect width="150" height="88" fill="#20242a" />
              <g fill="#343a43">
                <rect x="2" y="2" width="146" height="40" rx="4" />
                <rect x="-73" y="46" width="146" height="40" rx="4" />
                <rect x="77" y="46" width="146" height="40" rx="4" />
              </g>
              <g fill="#3f4650">
                <rect x="4" y="2" width="142" height="4" rx="2" />
                <rect x="0" y="46" width="71" height="4" />
                <rect x="79" y="46" width="71" height="4" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#forge-bricks)" />
        </svg>
        <div className="forge-glow" />
        <div className="forge-flames">
          {FLAME_HEIGHTS.map((height, i) => (
            <svg
              key={i}
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              style={{ height: `${height}%`, animationDelay: `${-i * 0.37}s`, animationDuration: `${1.2 + (i % 4) * 0.25}s` }}
            >
              <Flame />
            </svg>
          ))}
        </div>
        {coalBed(false)}
        {/* Two separate pictures, so the browser only fades them instead of
            redrawing every coal each frame. */}
        <div className="forge-hot">{[0, 1].map((half) => coalBed(true, half))}</div>
        <canvas ref={backRef} />
      </div>
      <canvas ref={frontRef} aria-hidden="true" className="fixed inset-0 z-20 pointer-events-none" />
    </>
  );
}
