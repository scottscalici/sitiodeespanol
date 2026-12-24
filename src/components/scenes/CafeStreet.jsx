import { memo } from 'react';

const TILE = 44;

// A corner café in Buenos Aires: its green shopfront over the city's yellow
// "vainilla" paving stones. Nothing moves.
export default memo(function CafeStreet() {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none bg-[#ecdcae]">
        <svg className="h-full w-full">
          <defs>
            <pattern id="vainilla" width={TILE} height={TILE} patternUnits="userSpaceOnUse">
              <rect width={TILE} height={TILE} fill="#ecdcae" />
              {[8, 15, 22, 29, 36].map((x) => <path key={x} d={`M${x} 6v32`} stroke="#e4d39f" strokeWidth="3" strokeLinecap="round" />)}
              <path d={`M0 0H${TILE}M0 0V${TILE}`} stroke="#dac893" strokeWidth="2" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#vainilla)" />
        </svg>
      </div>
      <div aria-hidden="true" className="absolute top-0 h-36 w-screen overflow-hidden pointer-events-none" style={{ left: 'calc(50% - 50vw)' }}>
        <style>{'html { overflow-x: clip; }'}</style>
        <svg className="absolute left-1/2 top-0 -translate-x-1/2" width="2560" height="144" viewBox="0 0 2560 144">
          <rect width="2560" height="144" fill="#1d4a3a" />
          <rect width="2560" height="8" fill="#c99b3f" /><rect y="54" width="2560" height="4" fill="#c99b3f" />
          <text x="1280" y="43" textAnchor="middle" fontSize="34" fontWeight="700" fontFamily="Georgia, serif" fill="#f3d58a" letterSpacing="1">Café de la Esquina</text>
          {Array.from({ length: 16 }, (_, i) => (
            <g key={i} transform={`translate(${i * 160} 0)`}>
              <rect x="10" y="68" width="140" height="70" fill="#f6cf85" />
              <path d="M10 68h140v20c-20 12-30-4-46 4s-32-8-48 2-30 2-46-4Z" fill="#fff" opacity=".7" />
              <path d="M80 68v70" stroke="#1d4a3a" strokeWidth="6" />
            </g>
          ))}
          <rect y="136" width="2560" height="8" fill="#12332a" />
        </svg>
      </div>
    </>
  );
});
