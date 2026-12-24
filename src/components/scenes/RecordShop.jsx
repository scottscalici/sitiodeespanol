import { memo } from 'react';
import { seeded } from './seeded';

// Crates of records seen edge on, as if you were about to flip through them.
const CRATE = 200;
const CRATES = (() => {
  const random = seeded(23);
  const colors = ['#b4502f', '#d99a3d', '#e8d9b5', '#2f6f6a', '#7c2f3e', '#3c4a78', '#d6c6a0', '#e9e4d8'];
  return Array.from({ length: 13 }, (_, crate) =>
    Array.from({ length: 34 }, (_, i) => ({
      x: crate * CRATE + 16 + i * 5,
      top: 26 + random() * 5,
      lean: (random() - 0.5) * 3,
      color: colors[Math.floor(random() * colors.length)],
    }))
  );
})();

// The shop behind the Música page: a dark green wall and one warm lamp. Nothing
// in it moves; the only thing that does is the record on the turntable.
export const RecordShop = memo(function RecordShop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
      style={{ background: 'radial-gradient(ellipse 75% 60% at 30% 0%, #3a5b4c 0%, #213f35 42%, #132822 100%)' }}
    />
  );
});

// Closes the page, so nothing to read ever ends up on top of it.
export const RecordCrates = memo(function RecordCrates() {
  return (
    <div aria-hidden="true" className="absolute bottom-0 h-32 w-screen overflow-hidden pointer-events-none" style={{ left: 'calc(50% - 50vw)' }}>
      <style>{'html { overflow-x: clip; }'}</style>
      <svg className="block w-full h-full" viewBox={`0 0 ${CRATE * 13} 128`} preserveAspectRatio="xMidYMax slice">
        {CRATES.map((records, crate) => (
          <g key={crate}>
            <rect x={crate * CRATE + 8} y="22" width={CRATE - 16} height="60" fill="#0b1512" />
            {records.map((r) => (
              <path key={r.x} d={`M${r.x + r.lean} ${r.top}h3.600L${r.x + 3.6} 90H${r.x}Z`} fill={r.color} opacity=".8" />
            ))}
            <rect x={crate * CRATE + 4} y="16" width="12" height="112" fill="#8a5a34" />
            <rect x={crate * CRATE + CRATE - 16} y="16" width="12" height="112" fill="#6d4325" />
            <rect x={crate * CRATE + 4} y="62" width={CRATE - 8} height="28" fill="#8a5a34" />
            <rect x={crate * CRATE + 4} y="94" width={CRATE - 8} height="34" fill="#7a4e2c" />
            <rect x={crate * CRATE + 78} y="70" width="44" height="11" rx="5.500" fill="#2a170c" />
          </g>
        ))}
      </svg>
    </div>
  );
});
