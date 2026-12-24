import { memo } from 'react';
import { seeded } from './seeded';

const W = 1600;
const CROWD = (() => {
  const random = seeded(1930);
  const coats = ['#e8d9b8', '#b8533a', '#5b7fa6', '#d9a441', '#6f8f5f', '#c9c2b4'];
  return Array.from({ length: 5 }, (_, row) => Array.from({ length: 80 }, (_, i) => (random() > 0.18 ? { x: i * 20 + random() * 7 + (row % 2) * 9, y: 196 + row * 21 + random() * 4, color: coats[Math.floor(random() * coats.length)] } : null)).filter(Boolean)).flat();
})();

const Light = ({ x }) => (
  <g transform={`translate(${x} 20)`}>
    <path d="M-7 270 -2 30h4l5 240" fill="#22384a" />
    <rect x="-34" y="0" width="68" height="34" rx="4" fill="#22384a" />
    {[0, 1].map((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={-24 + c * 16} cy={10 + r * 14} r="5" fill="#fff3c4" />))}
    <circle cy="17" r="95" fill="url(#stadium-glow)" />
  </g>
);

// An old football ground at dusk: floodlights, a full stand and the pitch the
// scoreboard is planted in. Nothing moves.
export default memo(function OldStadium() {
  return (
    <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[34rem] w-screen overflow-hidden pointer-events-none" style={{ left: 'calc(50% - 50vw)', background: 'linear-gradient(#27496b 0%, #6d86a0 34%, #e8b98a 56%, #2f6b3c 56%)' }}>
      <style>{'html { overflow-x: clip; }'}</style>
      <svg className="absolute bottom-0 left-1/2 h-full min-w-full -translate-x-1/2" viewBox={`0 0 ${W} 544`} preserveAspectRatio="xMidYMax slice">
        <defs>
          <radialGradient id="stadium-glow"><stop stopColor="#fff3c4" stopOpacity=".55" /><stop offset="1" stopColor="#fff3c4" stopOpacity="0" /></radialGradient>
        </defs>
        {[130, 560, 1040, 1470].map((x) => <Light key={x} x={x} />)}
        <path d={`M0 176H${W}V306H0Z`} fill="#4a3a36" />
        {[0, 1, 2, 3, 4].map((r) => <path key={r} d={`M0 ${205 + r * 21}H${W}`} stroke="#3a2c29" strokeWidth="5" />)}
        {CROWD.map((p, i) => <path key={i} d={`M${p.x} ${p.y + 12}v-6a5 5 0 0 1 10 0v6ZM${p.x + 1.5} ${p.y - 3}a3.500 3.500 0 1 1 7 0 3.500 3.500 0 1 1-7 0`} fill={p.color} opacity=".8" />)}
        <path d={`M0 160H${W}v18H0Z`} fill="#22384a" />
        <path d={`M0 300H${W}v22H0Z`} fill="#efe3c6" />
        <path d={`M0 305H${W}`} stroke="#7cb0d8" strokeWidth="6" />
        <rect y="322" width={W} height="222" fill="#3a7d47" />
        {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${i * 220 - 60} 322h110l-40 222h-140Z`} fill="#438c51" />)}
        <path d={`M0 336H${W}M800 336V544`} stroke="#f4efdf" strokeWidth="4" opacity=".7" />
        <ellipse cx="800" cy="440" rx="190" ry="60" fill="none" stroke="#f4efdf" strokeWidth="4" opacity=".7" />
      </svg>
    </div>
  );
});
