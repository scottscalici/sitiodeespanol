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

// The forge's own "Completado" mark — echoes Curiosidad.jsx's rotated ink
// stamp (same idea: a rotated, bordered badge that appears once something is
// done, pointer-events-none so it never blocks the card underneath it), but
// reskinned as hot-branded iron instead of red ink: a scorched, dark medallion
// with a glowing orange rim rather than a flat stamped rectangle. `className`
// positions it (the caller places it outside any overflow-hidden ancestor so
// it can overlap the card's edge the way Curiosidad's stamp overlaps its photo).
export function ForgeStamp({ className = '' }) {
  return (
    <div className={`pointer-events-none select-none ${className}`} style={{ transform: 'rotate(-11deg)' }}>
      <div
        className="rounded-full flex flex-col items-center justify-center gap-0.5"
        style={{
          width: 92,
          height: 92,
          background: 'radial-gradient(circle at 50% 42%, #78350f 0%, #451a03 65%, #1c0a01 100%)',
          border: '3px solid #c2410c',
          boxShadow: '0 0 0 3px #1c0a01, 0 0 18px rgba(249,115,22,0.55)',
        }}
      >
        <ForgeFlameIcon lit size={16} />
        <span className="text-[10px] font-black uppercase tracking-widest text-amber-200 leading-none">Forjado</span>
      </div>
    </div>
  );
}
