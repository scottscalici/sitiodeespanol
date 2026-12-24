import { memo } from 'react';

const BAY = 240;

// An old iron market hall: morning light, the roof's green ironwork and a row of
// lamps. Nothing moves.
export default memo(function MarketHall() {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'linear-gradient(#fdf3da 0%, #f6e2bb 60%, #e9cd9e 100%)' }} />
      <div aria-hidden="true" className="absolute top-0 h-32 w-screen overflow-hidden pointer-events-none" style={{ left: 'calc(50% - 50vw)' }}>
        <style>{'html { overflow-x: clip; }'}</style>
        <svg className="absolute left-1/2 top-0 -translate-x-1/2" width={BAY * 12} height="128" viewBox={`0 0 ${BAY * 12} 128`}>
          <rect width={BAY * 12} height="16" fill="#1f5b52" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`translate(${i * BAY} 0)`} fill="none" stroke="#1f5b52">
              <path d={`M0 16v112M${BAY} 16v112`} strokeWidth="9" />
              <path d={`M4 104C20 44 80 22 ${BAY / 2} 22S${BAY - 20} 44 ${BAY - 4} 104`} strokeWidth="6" />
              {[24, 62, 178, 216].map((x) => <circle key={x} cx={x} cy={x === 24 || x === 216 ? 34 : 25} r={x === 24 || x === 216 ? 12 : 5} strokeWidth="3" />)}
              <path d={`M${BAY / 2} 22v20`} strokeWidth="3" />
              <path d={`M${BAY / 2 - 14} 56l6-14h16l6 14Z`} fill="#1f5b52" stroke="none" />
              <circle cx={BAY / 2} cy="59" r="6" fill="#ffd976" stroke="none" />
            </g>
          ))}
        </svg>
      </div>
    </>
  );
});
