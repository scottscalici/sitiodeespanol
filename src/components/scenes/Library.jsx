import { memo } from 'react';
import { seeded } from './seeded';

const STYLES = `
.lib-warmth { transition: opacity 1.6s; }
.lib-swing { animation: lib-swing 5s ease-in-out infinite alternate; transform-origin: 50% 0; }
.lib-swing:nth-child(even) { animation-delay: -2.3s; animation-duration: 6.2s; }
.lib-flame { transition: opacity .8s; }
.lib-flame path { animation: lib-flicker 1.3s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes lib-swing { from { transform: rotate(-2.6deg); } to { transform: rotate(2.6deg); } }
@keyframes lib-flicker { from { transform: scale(1, .9); } to { transform: scale(.92, 1.08); } }
@media (prefers-reduced-motion: reduce) { .lib-swing, .lib-flame path { animation: none; } .lib-warmth, .lib-flame { transition: none; } }
`;

const COVERS = ['#7c2d2d', '#2f4f6f', '#3f5d3a', '#8a5a24', '#5b3a6b', '#2c5f5d', '#94423a', '#4a4038'];
const SHELF_W = 800;
const SHELF_H = 170;
// Four shelves of books, drawn once and repeated across the wall.
const SHELVES = (() => {
  const random = seeded(77);
  return Array.from({ length: 4 }, (_, row) => {
    const books = [];
    let x = 14;
    while (x < SHELF_W - 40) {
      const width = 15 + random() * 20;
      const height = 92 + random() * 48;
      const leans = random() > 0.93;
      if (random() > 0.94) x += 34; // a gap where a book was taken out
      else books.push({ x, width, height, leans, color: COVERS[Math.floor(random() * COVERS.length)], bands: random() > 0.45 });
      x += width + (leans ? 16 : 1.5);
    }
    return { y: (row + 1) * SHELF_H, books };
  });
})();

// Library shelves behind a reading. `warmth` (0-1) is how brightly the room is
// lit, which grows as the lanterns are lit.
export const Library = memo(function Library({ warmth = 0 }) {
  return (
    <>
      <style>{STYLES}</style>
      <div aria-hidden="true" className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-[#1a110b]">
        <svg className="absolute inset-0 w-full h-full">
          <defs>
            <pattern id="lib-shelves" width={SHELF_W} height={SHELF_H * 4} patternUnits="userSpaceOnUse">
              <rect width={SHELF_W} height={SHELF_H * 4} fill="#22160d" />
              {SHELVES.map(({ y, books }) => (
                <g key={y}>
                  {books.map((b) => (
                    <g key={b.x} transform={`translate(${b.x} ${y - 16 - b.height})${b.leans ? ` rotate(7 0 ${b.height})` : ''}`}>
                      <rect width={b.width} height={b.height} rx="2" fill={b.color} />
                      <rect width="3" height={b.height} fill="#fff" opacity=".1" />
                      {b.bands && <path d={`M0 14H${b.width}M0 ${b.height - 18}H${b.width}`} stroke="#d9b45b" strokeWidth="3" opacity=".7" />}
                    </g>
                  ))}
                  <rect y={y - 16} width={SHELF_W} height="16" fill="#5a3a20" /><rect y={y - 16} width={SHELF_W} height="3" fill="#7d5532" />
                </g>
              ))}
              <rect width="14" height={SHELF_H * 4} fill="#4a2f1a" /><rect x="14" width="4" height={SHELF_H * 4} fill="#000" opacity=".3" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#lib-shelves)" />
        </svg>
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(10,7,16,.55), rgba(8,5,12,.86) 80%)' }} />
        <div className="lib-warmth absolute inset-0" style={{ opacity: warmth, background: 'radial-gradient(ellipse at 50% 0%, rgba(255,186,84,.5), rgba(255,140,40,.16) 60%, rgba(255,120,20,.05))' }} />
      </div>
    </>
  );
});

// A row of lanterns, one per part of the reading. A lantern lights once there's
// an answer in its part, whether that answer is right or wrong.
export function Lanterns({ lit, label }) {
  if (!lit.length) return null;
  return (
    <div className="sticky top-0 z-30 pointer-events-none rounded-b-2xl bg-[#1c120a] shadow-xl shadow-black/40" role="img" aria-label={`${label}: ${lit.filter(Boolean).length} de ${lit.length}`}>
      <div className="h-2 bg-gradient-to-b from-[#8a5f38] to-[#4a2f1a] shadow-lg" />
      <div className="flex justify-evenly px-1">
        {lit.map((on, i) => (
          <svg key={i} className="lib-swing min-w-0 flex-1 max-w-14 h-16 overflow-visible" viewBox="0 0 50 72" aria-hidden="true">
            <g className="lib-flame" style={{ opacity: on ? 1 : 0 }}><circle cx="25" cy="42" r="34" fill="#ffb648" opacity=".16" /><circle cx="25" cy="42" r="22" fill="#ffc766" opacity=".28" /></g>
            <path d="M25 0V16" stroke="#2b1a0e" strokeWidth="2.500" />
            <path d="M17 22Q25 10 33 22Z" fill="#6b4a2a" />
            <rect x="13" y="22" width="24" height="34" rx="4" fill="#3a2c24" />
            <g className="lib-flame" style={{ opacity: on ? 1 : 0 }}><rect x="13" y="22" width="24" height="34" rx="4" fill="#ffcf70" /><path d="M25 27C27 34 32 37 31 44 30 49 28 51 25 51S20 49 19 44C18 38 23 34 25 27Z" fill="#ff8a1e" /></g>
            <path d="M13 22H37V56H13ZM25 22V56" fill="none" stroke="#8a6236" strokeWidth="2.500" strokeLinejoin="round" />
            <path d="M10 56H40V61H10Z" fill="#6b4a2a" />
          </svg>
        ))}
      </div>
    </div>
  );
}
