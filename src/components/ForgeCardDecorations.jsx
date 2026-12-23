import { Coal, Flame } from './forgeArt';

// Shared flame glyph for the Calentamiento ("Forge") card — replaces the
// stock 🔥 emoji fallback with a real vector icon. `lit` swaps it from a
// banked-ember tone (not yet completed) to a bright, glowing one (today's/
// viewed day's warmup is done) — same two-state language as ForgeHeatGauge
// and ForgeStamp below, so all three always agree on what "hot" looks like.
export function ForgeFlameIcon({ lit = false, size = 26, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      style={{
        color: lit ? '#fde68a' : '#9f1d1d',
        filter: lit ? 'drop-shadow(0 0 4px rgba(253,230,138,0.85))' : 'none',
        transition: 'color 0.3s ease, filter 0.3s ease',
      }}
    >
      <path
        fill="currentColor"
        d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
      />
    </svg>
  );
}

// A forge thermometer: a slim vertical gauge, nearly empty and dark before
// the warm-up is done, filled bright and glowing once it is. `tall` sets the
// gauge's height so it can match whatever badge it sits beside.
export function ForgeHeatGauge({ hot = false, tall = 64 }) {
  return (
    <div
      className="shrink-0 rounded-full relative overflow-hidden"
      style={{
        width: 12,
        height: tall,
        background: 'rgba(0,0,0,0.3)',
        border: '1px solid rgba(255,255,255,0.25)',
        boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.35)',
      }}
      role="img"
      aria-label={hot ? 'Forja caliente: calentamiento de hoy completado' : 'Forja fría: calentamiento de hoy sin empezar'}
    >
      <div
        className="absolute bottom-0 left-0 right-0 rounded-full transition-all duration-700 ease-out"
        style={{
          height: hot ? '100%' : '16%',
          background: hot
            ? 'linear-gradient(to top, #c2410c, #f97316 55%, #fde68a)'
            : 'linear-gradient(to top, #450a0a, #7f1d1d)',
          boxShadow: hot ? '0 0 10px rgba(251,191,36,0.75)' : 'none',
        }}
      />
    </div>
  );
}

// The daily plan card's forge: cold and gray until the warm-up is done, then
// lit. The "Forjado" stamp is separate (ForgeStamp).
export function ForgePicture({ lit = false, className = '' }) {
  return (
    <svg
      viewBox="0 0 240 170"
      role="img"
      aria-label={lit ? 'Forja encendida: calentamiento completado' : 'Forja fría: calentamiento sin completar'}
      className={className}
    >
      <rect width="240" height="170" fill={lit ? '#5a1d10' : '#3a414b'} />
      <path d="M36 170V84a84 74 0 0 1 168 0v86Z" fill={lit ? '#8a3216' : '#59616d'} />
      <path d="M58 170V90a62 56 0 0 1 124 0v80Z" fill={lit ? '#2a0d08' : '#1a1d22'} />
      {lit && [[62, 60, 72], [96, 44, 88], [128, 66, 66]].map(([x, y, height]) => (
        <svg key={x} x={x} y={y} width="50" height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
          <Flame />
        </svg>
      ))}
      {[72, 98, 124, 150, 168].map((x, i) => <Coal key={x} x={x} y={142 + (i % 2) * 5} size={17} index={i} lit={lit} />)}
      <rect x="26" y="154" width="188" height="16" fill={lit ? '#b5451c' : '#747d8a'} />
    </svg>
  );
}

// The forge's own "Completado" mark — echoes Curiosidad.jsx's rotated ink
// stamp (same idea: a rotated, bordered badge that appears once something is
// done, pointer-events-none so it never blocks the card underneath it), but
// reskinned as hot-branded iron instead of red ink: a scorched, dark medallion
// with a glowing orange rim rather than a flat stamped rectangle. `className`
// positions it (the caller places it outside any overflow-hidden ancestor so
// it can overlap the card's edge the way Curiosidad's stamp overlaps its photo).
// `landing` slams it down when it appears, for the end of the warm-up.
export function ForgeStamp({ className = '', size = 92, landing = false }) {
  return (
    <div className={`pointer-events-none select-none ${landing ? 'forge-stamp-landing' : ''} ${className}`} style={{ transform: 'rotate(-11deg)' }}>
      {landing && (
        <style>{`
          .forge-stamp-landing { animation: forge-thunk .5s cubic-bezier(.5,0,.9,.4) .6s both; }
          @keyframes forge-thunk { from { transform: rotate(-20deg) scale(3); opacity: 0; } 80% { transform: rotate(-11deg) scale(.94); opacity: 1; } to { transform: rotate(-11deg) scale(1); } }
          @media (prefers-reduced-motion: reduce) { .forge-stamp-landing { animation: none; } }
        `}</style>
      )}
      <div
        className="rounded-full flex flex-col items-center justify-center gap-0.5"
        style={{
          width: size,
          height: size,
          background: 'radial-gradient(circle at 50% 42%, #78350f 0%, #451a03 65%, #1c0a01 100%)',
          border: '3px solid #c2410c',
          boxShadow: '0 0 0 3px #1c0a01, 0 0 18px rgba(249,115,22,0.55)',
        }}
      >
        <ForgeFlameIcon lit size={size * 0.17} />
        <span className="font-black uppercase tracking-widest text-amber-200 leading-none" style={{ fontSize: size * 0.109 }}>Forjado</span>
      </div>
    </div>
  );
}
