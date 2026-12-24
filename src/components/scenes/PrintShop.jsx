import { memo } from 'react';

const DRAWER = 148;

// The print shop: ink-dark walls and, closing the page, the cabinet of drawers
// where the letters are kept. Nothing moves.
export default memo(function PrintShop() {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 55% at 50% 0%, #4b5358 0%, #2c3236 55%, #1c2023 100%)' }} />
      <div aria-hidden="true" className="absolute bottom-0 h-20 w-screen overflow-hidden pointer-events-none" style={{ left: 'calc(50% - 50vw)' }}>
        <style>{'html { overflow-x: clip; }'}</style>
        <svg className="block h-full w-full" viewBox={`0 0 ${DRAWER * 18} 80`} preserveAspectRatio="xMidYMax slice">
          <rect width={DRAWER * 18} height="80" fill="#4c2f1b" />
          {Array.from({ length: 36 }, (_, i) => (
            <g key={i} transform={`translate(${(i % 18) * DRAWER} ${i < 18 ? 6 : 43})`}>
              <rect x="4" width={DRAWER - 8} height="33" rx="2" fill="#7a5030" />
              <path d={`M4 0h${DRAWER - 8}v4H4Z`} fill="#98683f" />
              <rect x={DRAWER / 2 - 22} y="9" width="44" height="15" rx="2" fill="#efe4c8" stroke="#c39a4a" strokeWidth="2" />
              <text x={DRAWER / 2} y="21" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="Georgia, serif" fill="#3a2414">{'ABCDEFGHIJKLMNÑOPQRSTUVWXYZÁÉÍÓÚ¿?¡!'[i]}</text>
            </g>
          ))}
        </svg>
      </div>
    </>
  );
});
