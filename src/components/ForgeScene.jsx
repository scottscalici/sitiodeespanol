import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { Coal } from './forgeArt';

const STYLES = `
.forge-scene { --bed: calc(max(100vw, 1000px) * .1417); }
.forge-scene > * { position: absolute; left: 0; right: 0; bottom: 0; }
.forge-glow { height: 115%; background: linear-gradient(to top, #ff8a1e 0%, #f2560f 22%, rgba(190,42,8,.75) 52%, rgba(120,20,8,.35) 78%, rgba(90,16,8,0) 100%); transform: translateY(calc(100% - var(--forge-heat, 0) * 100%)); transition: transform 1.3s cubic-bezier(.2,.8,.3,1); }
.forge-scene > .forge-coals { left: min(0px, calc(50% - 500px)); right: auto; width: max(100%, 1000px); height: var(--bed); }
.forge-coals svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.forge-hot { position: absolute; inset: 0; opacity: min(1, calc(var(--forge-heat, 0) * 2.2)); transition: opacity 1.3s; }
.forge-flames ~ .forge-flames + .forge-coals .forge-hot svg { animation: forge-pulse 1.9s ease-in-out infinite alternate; }
.forge-flames { transform: scaleY(var(--forge-flames, 0)); transform-origin: bottom; transition: transform 1.3s cubic-bezier(.2,1.3,.4,1); }
.forge-flames > * { position: absolute; bottom: 0; }
.forge-flames svg { position: absolute; bottom: 0; left: 0; width: 100%; height: 100%; overflow: visible; transform-origin: bottom; animation: forge-lick 1.4s ease-in-out infinite; }
.forge-flames svg + svg { left: 24%; width: 52%; height: 58%; animation-name: forge-core; }
.forge-flames svg.forge-wisp { opacity: 0; animation: forge-rise 1.4s ease-out infinite; }
.forge-ember-light { height: calc(var(--bed) * 1.5); opacity: var(--forge-flames, 0); transition: opacity 1.3s; background: linear-gradient(to top, rgba(90,12,0,.4) 0%, rgba(140,30,0,.12) 30%, rgba(255,170,60,.42) 55%, rgba(255,150,40,.2) 75%, rgba(255,140,30,0) 100%); }
.forge-scene.forge-paused *, .forge-scene.forge-cold .forge-hot svg { animation-play-state: paused; }
.forge-scene.forge-no-flames .forge-flames { visibility: hidden; }
@media (max-width: 640px) { .forge-flames > :nth-child(even) { display: none; } }
@keyframes forge-lick { 0%, 100% { transform: scale(1,.84) skewX(-5deg); } 17% { transform: scale(.92,1.04) skewX(4deg); } 36% { transform: scale(1.06,.76) skewX(-3deg); } 58% { transform: scale(.95,1.1) skewX(7deg); } 79% { transform: scale(1.04,.88) skewX(-7deg); } }
@keyframes forge-core { 0%, 100% { transform: scale(1,.9) skewX(5deg); } 22% { transform: scale(.85,1.2) skewX(-6deg); } 45% { transform: scale(1.08,.7) skewX(3deg); } 70% { transform: scale(.9,1.12) skewX(8deg); } }
@keyframes forge-rise { 0% { transform: translateY(0) scale(.8,.5); opacity: 0; } 20% { opacity: .95; } 60% { opacity: .7; } 100% { transform: translateY(-190%) scale(.25,1.1) skewX(12deg); opacity: 0; } }
@keyframes forge-pulse { from { opacity: .72; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .forge-scene * { animation: none !important; transition: none !important; } }
`;

// Laid out once with a fixed seed, so nothing shuffles between renders.
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// The bed is drawn in two halves, back and front, so flames can stand between
// them. Its top edge is ragged, and nothing may crop it into a straight line.
const COAL_ROWS = (() => {
  const random = seeded(7);
  return [0, 1, 2, 3].map((row) => {
    const coals = [];
    for (let x = -30; x < 1240; x += 58) {
      const coal = {
        x: Math.round(x + random() * 30 + (row % 2) * 28),
        y: Math.round(14 + row * 31 + random() * 20 - Math.sin((x / 1200) * Math.PI) * 10),
        size: Math.round(33 + random() * 14),
      };
      if (row > 0 || random() > 0.3) coals.push(coal);
    }
    return coals;
  });
})();
const COAL_LAYERS = [COAL_ROWS.slice(0, 2).flat(), COAL_ROWS.slice(2).flat()];

const TONGUES = [
  'M50 0C46 40 78 62 82 110C88 160 72 200 50 200S12 162 20 118C24 92 40 84 38 58C37 38 44 20 50 0Z',
  'M62 0C70 36 58 56 70 80C75 68 78 58 76 42C92 78 94 120 86 156C80 186 66 200 48 200C24 200 8 170 14 130C18 100 40 84 48 56C54 36 56 18 62 0Z',
  'M36 0C28 34 44 58 30 84C24 72 22 64 24 50C8 84 6 122 14 158C20 186 34 200 52 200C76 200 92 170 86 130C82 100 60 84 52 56C46 36 42 18 36 0Z',
];

// Three rows of flames: `root` is where in the coal bed they stand (0 = bottom
// of the screen, 1 = top of the bed), `tall` their height in % of the screen.
const flameRow = (seed, count, root, tall, wide) => {
  const random = seeded(seed);
  return {
    root,
    flames: Array.from({ length: count }, (_, i) => ({
      shape: TONGUES[i % 3],
      left: ((i + 0.15 + random() * 0.7) / count) * 100,
      height: tall * (0.55 + random() * 0.45),
      width: wide * (0.8 + random() * 0.4),
      delay: -random() * 2,
      duration: 1 + random() * 0.8,
    })),
  };
};
const BACK_FLAMES = flameRow(11, 9, 0.62, 66, 13);
const MIDDLE_FLAMES = flameRow(23, 8, 0.4, 38, 9.5);
const FRONT_FLAMES = flameRow(37, 7, 0.08, 17, 5.5);

// Every <svg> here is a separate moving layer, which is what costs time on a
// slow computer: `tall` flames get their own flickering core and wisps, the
// rest carry their core with them.
const Flames = ({ row, tall = false }) => (
  <div className="forge-flames" style={{ bottom: `calc(var(--bed) * ${row.root})`, height: '100%' }}>
    {row.flames.map((f, i) => {
      const timing = { animationDelay: `${f.delay}s`, animationDuration: `${f.duration}s` };
      return (
        <div key={i} style={{ left: `${f.left}%`, height: `${f.height}%`, width: `max(${f.width}vw, 64px)`, marginLeft: `calc(max(${f.width}vw, 64px) / -2)` }}>
          <svg viewBox="0 0 100 200" preserveAspectRatio="none" style={timing}>
            <path d={f.shape} fill="url(#forge-flame)" />
            {!tall && <path d={f.shape} fill="url(#forge-flame-core)" transform="translate(24 84) scale(.52 .58)" />}
          </svg>
          {tall && (
            <svg viewBox="0 0 100 200" preserveAspectRatio="none" style={{ ...timing, animationDuration: `${f.duration * 0.7}s` }}>
              <path d={f.shape} fill="url(#forge-flame-core)" />
            </svg>
          )}
          {tall && i % 2 === 0 && (
            <svg className="forge-wisp" viewBox="0 0 100 200" preserveAspectRatio="none" style={{ ...timing, left: '34%', width: '32%', height: '26%', bottom: '62%' }}>
              <path d={f.shape} fill="#ff8a1e" />
            </svg>
          )}
        </div>
      );
    })}
  </div>
);

const Coals = ({ coals }) => {
  const bed = (lit) => (
    <svg viewBox="0 -40 1200 170" preserveAspectRatio="none">
      {coals.map((coal, i) => <Coal key={i} {...coal} index={i} lit={lit} />)}
    </svg>
  );
  return (
    <div className="forge-coals">
      {bed(false)}
      <div className="forge-hot">{bed(true)}</div>
    </div>
  );
};

const MAX_SPARKS = 90;
const SPARK_SCALE = 0.5; // blurrier than the screen, but a quarter of the work
const FRAME_MS = 30; // sparks don't need more than ~30 frames a second
const wantsStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const flameSize = (heat, flamesFrom) => {
  if (heat >= 1) return 1;
  if (heat <= 0 || heat < flamesFrom) return 0;
  return 0.5 + (0.35 * (heat - flamesFrom)) / (1 - flamesFrom);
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
      canvas.width = window.innerWidth * SPARK_SCALE;
      canvas.height = window.innerHeight * SPARK_SCALE;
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
        ctx.fillRect(s.x * SPARK_SCALE, s.y * SPARK_SCALE, s.size * SPARK_SCALE, s.size * SPARK_SCALE);
      });
    };
    const tick = (now) => {
      engine.frame = null;
      if (engine.paused) return;
      const elapsed = now - engine.last;
      if (elapsed >= FRAME_MS) {
        engine.last = now;
        const step = Math.min(elapsed, 60) / 16.7;
        if (Math.random() < engine.heat * 0.35 * step) add(back, Math.random() * window.innerWidth, window.innerHeight * 0.86, 1.5 + engine.heat * 2.5);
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
      const { innerWidth: width, innerHeight: height } = window;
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
            {/* Both fade out at the foot, so a flame has no edge where it
                leaves the coals, and share the coals' yellows and oranges. */}
            <linearGradient id="forge-flame" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#ffc04d" stopOpacity="0" />
              <stop offset=".14" stopColor="#ffb03c" stopOpacity=".9" />
              <stop offset=".45" stopColor="#f9730f" />
              <stop offset="1" stopColor="#d8360a" stopOpacity=".85" />
            </linearGradient>
            <linearGradient id="forge-flame-core" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#fff0b0" stopOpacity="0" />
              <stop offset=".2" stopColor="#ffe791" stopOpacity=".95" />
              <stop offset="1" stopColor="#ffa52e" stopOpacity=".7" />
            </linearGradient>
          </defs>
          <rect width="100%" height="100%" fill="url(#forge-bricks)" />
        </svg>
        <div className="forge-glow" />
        <Flames row={BACK_FLAMES} tall />
        <Coals coals={COAL_LAYERS[0]} />
        <Flames row={MIDDLE_FLAMES} />
        <Coals coals={COAL_LAYERS[1]} />
        <Flames row={FRONT_FLAMES} />
        <div className="forge-ember-light" />
        <canvas ref={backRef} className="w-full h-full" />
      </div>
      <canvas ref={frontRef} aria-hidden="true" className="fixed inset-0 w-full h-full z-20 pointer-events-none" />
    </>
  );
}
