import { useEffect, useId, useState } from 'react';

const STYLES = `
.tile-shard { transition: transform 1.2s cubic-bezier(.3,1.2,.4,1); }
.tile-gold { transition: stroke-dashoffset 1.6s ease-in-out .3s; }
.tile-whole { animation: tile-shine 3.6s ease-in-out infinite; }
@keyframes tile-shine { 0%, 55% { transform: translateX(-170px); } 100% { transform: translateX(300px); } }
@media (prefers-reduced-motion: reduce) { .tile-svg * { animation: none !important; transition: none !important; } .tile-whole { display: none; } }
`;

// How the tile broke: each piece's outline, and which way it slid when it did.
const HUB = '104 92';
const SHARDS = [
  { d: `M0 0H88L96 44 ${HUB}L46 78 0 60Z`, push: [-13, -11, -5] },
  { d: `M88 0H200V38L150 62 ${HUB}L96 44Z`, push: [11, -13, 6] },
  { d: `M200 38V128L150 108 ${HUB}L150 62Z`, push: [17, 1, -4] },
  { d: `M200 128V200H128L122 146 ${HUB}L150 108Z`, push: [13, 13, 6] },
  { d: `M128 200H36L70 136 ${HUB}L122 146Z`, push: [1, 17, -5] },
  { d: `M36 200H0V60L46 78 ${HUB}L70 136Z`, push: [-15, 8, 5] },
];
// The seams, from the middle out, in the order they get repaired.
const SEAMS = [
  'M104 92L46 78 0 60', 'M104 92L150 108 200 128', 'M104 92L96 44 88 0', 'M104 92L70 136 36 200', 'M104 92L150 62 200 38', 'M104 92L122 146 128 200',
];

// A painted talavera tile that starts in pieces and is put back together with
// gold. Needs a <TileWall /> on the page, which holds the painting itself. `joined`: the pieces have been gathered (their cracks still show).
// `mendedNow` (0-1): how much of the cracks the gold has filled. Give
// `mendedBefore` too and the new gold flows in when the tile appears.
export default function GoldTile({ joined = false, mendedNow = 0, mendedBefore = mendedNow, size = 200, className = '' }) {
  const id = useId();
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setArrived(true), 350);
    return () => clearTimeout(timer);
  }, []);
  const mended = arrived ? mendedNow : mendedBefore;
  const whole = mended >= 1;
  return (
    <svg aria-hidden="true" className={`tile-svg block shrink-0 ${className}`} width={size} height={size} viewBox="-26 -26 252 252">
      <style>{STYLES}</style>
      <defs>
        <linearGradient id={`${id}gold`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="200">
          <stop offset="0" stopColor="#fff3b0" /><stop offset=".35" stopColor="#f5b301" /><stop offset=".6" stopColor="#ffe27a" /><stop offset="1" stopColor="#d18b00" />
        </linearGradient>
        <linearGradient id={`${id}shine`}><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".65" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <clipPath id={`${id}tile`}><rect width="200" height="200" rx="6" /></clipPath>
        {SHARDS.map((shard, i) => <clipPath key={i} id={`${id}s${i}`}><path d={shard.d} /></clipPath>)}
      </defs>
      {SHARDS.map((shard, i) => (
        <g key={i} className="tile-shard" style={{ transformOrigin: '100px 100px', transform: joined ? 'none' : `translate(${shard.push[0]}px, ${shard.push[1]}px) rotate(${shard.push[2]}deg)` }}>
          <path d={shard.d} fill="#8a5a3c" transform="translate(2.500 4)" />
          <g clipPath={`url(#${id}s${i})`}><use href="#tile-face" /></g>
        </g>
      ))}
      {joined && (
        <g clipPath={`url(#${id}tile)`} fill="none" strokeLinejoin="round">
          {SEAMS.map((seam) => <path key={seam} d={seam} stroke="#4a3426" strokeWidth="3" />)}
          {SEAMS.map((seam, i) => {
            const filled = Math.min(1, Math.max(0, mended * SEAMS.length - i));
            return <path key={seam} className="tile-gold" d={seam} pathLength="1" stroke={`url(#${id}gold)`} strokeWidth="6.500" strokeDasharray="1 2" strokeDashoffset={1 - filled} opacity={filled > 0 ? 1 : 0} />;
          })}
          {whole && <rect className="tile-whole" y="-20" width="70" height="240" fill={`url(#${id}shine)`} transform="skewX(-18)" />}
        </g>
      )}
    </svg>
  );
}
