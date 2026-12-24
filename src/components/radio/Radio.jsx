import { stationOf } from '../../utils/radio';

const LEFT = 44;
const WIDTH = 332;
const NUMBERS = [54, 60, 70, 80, 100, 120, 140, 160];
const STYLES = `
.radio-needle { transition: transform .8s cubic-bezier(.3,1.25,.5,1); }
.radio-knob { transform-box: fill-box; transform-origin: center; transition: transform .8s cubic-bezier(.3,1.25,.5,1); }
.radio-light { transition: fill .5s .35s, opacity .5s .35s; }
@media (prefers-reduced-motion: reduce) { .radio-needle, .radio-knob, .radio-light { transition: none; } }
`;

// A wooden table radio. `share` (0 to 1) is how much of the clip's work has been
// answered, right or wrong: it is how close the needle is to the station.
export default function Radio({ clip, share = 0, off = false, className = '' }) {
  const { name, spot } = stationOf(clip);
  const tuned = !off && share >= 1;
  const on = tuned || (!off && share > 0);
  const at = off ? 0.03 : 0.03 + (spot - 0.03) * Math.min(1, share);
  return (
    <svg aria-hidden="true" viewBox="0 0 420 256" className={className}>
      <style>{STYLES}</style>
      <defs>
        <pattern id="radio-cloth" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#b08a55" /><path d="M0 0h3v3H0ZM3 3h3v3H3Z" fill="#94703f" />
        </pattern>
      </defs>
      <path d="M42 242h40v14H50ZM338 242h40l-8 14h-32Z" fill="#33190c" />
      <path d="M12 74C12 28 44 10 90 10h240c46 0 78 18 78 64v150c0 14-8 22-22 22H34c-14 0-22-8-22-22Z" fill="#7a4120" />
      <path d="M24 78c0-38 26-56 66-56h240c40 0 66 18 66 56v142c0 10-5 15-15 15H39c-10 0-15-5-15-15Z" fill="#995729" />
      <path d="M30 120c60-14 120 8 180-2s120-8 180 2M34 230c80-10 140 4 352-6" fill="none" stroke="#7a4120" strokeOpacity=".45" strokeWidth="2" />

      <rect x="30" y="36" width="360" height="78" rx="12" fill="#c9a24a" />
      <rect x="36" y="42" width="348" height="66" rx="8" className="radio-light" fill={tuned ? '#ffedb5' : on ? '#e2b96a' : '#4a3825'} />
      <g className="radio-light" fill={on ? '#3a2413' : '#b99f77'} fontFamily="Georgia, serif">
        {NUMBERS.map((n, i) => (
          <text key={n} x={LEFT + 14 + (i * (WIDTH - 28)) / (NUMBERS.length - 1)} y="59" textAnchor="middle" fontSize="13">{n}</text>
        ))}
        {Array.from({ length: 34 }, (_, i) => <rect key={i} x={LEFT + (i * WIDTH) / 33 - 0.75} y="65" width="1.500" height={i % 4 ? 5 : 9} />)}
      </g>
      {!off && (
        <g className="radio-light" fill={tuned ? '#a3231b' : on ? '#3a2413' : '#e6cfa3'}>
          <path d={`M${LEFT + spot * WIDTH} 76l5 8h-10Z`} />
          <text x={LEFT + spot * WIDTH} y="100" textAnchor="middle" fontSize="17" fontWeight="700" fontFamily="Georgia, serif">{name}</text>
        </g>
      )}
      <g className="radio-needle" style={{ transform: `translateX(${at * WIDTH}px)` }}>
        <rect x={LEFT - 1.5} y="44" width="3" height="32" fill="#d5281e" />
      </g>

      <rect x="108" y="126" width="204" height="100" rx="14" fill="#5b2f16" />
      <rect x="114" y="132" width="192" height="88" rx="10" fill="url(#radio-cloth)" />
      {[146, 178, 210, 242, 274].map((x) => <rect key={x} x={x - 3} y="130" width="6" height="92" fill="#7a4120" />)}
      {[[66, 0], [354, at * 280]].map(([x, turn]) => (
        <g key={x}>
          <circle cx={x} cy="184" r="27" fill="#5b2f16" />
          <g className="radio-knob" style={{ transform: `rotate(${turn}deg)` }}>
            <circle cx={x} cy="184" r="22" fill="#e8d3a4" /><circle cx={x} cy="184" r="15" fill="#d3b87f" />
            <rect x={x - 1.5} y="164" width="3" height="13" fill="#5b2f16" />
          </g>
        </g>
      ))}
      <circle cx="354" cy="138" r="8" fill="#33190c" />
      <circle cx="354" cy="138" r="5.500" className="radio-light" fill={tuned ? '#7ef08a' : '#46573f'} />
      {tuned && <circle cx="354" cy="138" r="12" fill="#7ef08a" opacity=".3" />}
    </svg>
  );
}
