import { GAJOS } from './rules';

const COLORS = ['#e4572e', '#f3a712', '#2a9d8f', '#577590', '#c8553d', '#8ab17d', '#6d597a', '#e9c46a'];
const N = GAJOS.length;
const point = (a, r) => [Math.sin((a * Math.PI) / 180) * r, -Math.cos((a * Math.PI) / 180) * r].map((n) => n.toFixed(2)).join(' ');

// `turn` is how many degrees it has gone round in total; wedge i is on top when turn = -i * (360 / N).
export default function Rueda({ turn, className = '' }) {
  const step = 360 / N;
  return (
    <svg viewBox="-110 -118 220 228" aria-hidden="true" className={className}>
      <style>{`.rueda { transition: transform 3.4s cubic-bezier(.12,.7,.14,1); } @media (prefers-reduced-motion: reduce) { .rueda { transition-duration: .3s; } }`}</style>
      <circle r="108" fill="#5b3a1e" /><circle r="103" fill="#f8e7c1" />
      <g className="rueda" style={{ transform: `rotate(${turn}deg)` }}>
        {GAJOS.map((g, i) => (
          <g key={i} transform={`rotate(${i * step})`}>
            <path d={`M0 0L${point(-step / 2, 100)}A100 100 0 0 1 ${point(step / 2, 100)}Z`} fill={g.que === 'quiebra' ? '#1b1b1b' : g.que ? '#f8f4e9' : COLORS[i % COLORS.length]} stroke="#5b3a1e" strokeWidth="1.500" />
            <text transform="rotate(-90) translate(96 0)" textAnchor="end" dominantBaseline="central" fontSize={g.que ? 8.5 : 15} fontWeight="800" fill={g.que === 'quiebra' ? '#fff' : g.que ? '#1b1b1b' : '#fff'} stroke={g.que ? 'none' : '#3b2410'} strokeWidth={g.que ? 0 : 0.6} paintOrder="stroke">{g.texto || g.v}</text>
          </g>
        ))}
        {GAJOS.map((_, i) => <circle key={i} r="3" transform={`rotate(${(i + 0.5) * step}) translate(0 -104)`} fill="#f3a712" />)}
      </g>
      <circle r="17" fill="#5b3a1e" /><circle r="12" fill="#f3a712" />
      <path d="M-9 -118H9L0 -92Z" fill="#c1121f" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
