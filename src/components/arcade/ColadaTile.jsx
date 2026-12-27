import { INK, Sneak } from '../colada/Line';

// El Recreo's picture for La Letra Colada: a word waiting in line, and a masked letter
// about to cut in. Phones and narrow cards only show the middle.
export default function ColadaTile() {
  return (
    <svg viewBox="0 0 290 192" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Una letra con antifaz se cuela en una palabra" className="h-full w-full">
      <rect width="290" height="192" fill="#f5b83d" />
      <rect y="118" width="290" height="74" fill="#d98f1f" />
      {[...'LETRA'].map((letter, i) => (
        <g key={i} transform={`translate(${[62, 89, 116, 178, 205][i]} 92)`}>
          <rect width="24" height="34" rx="5" fill={INK} />
          <text x="12" y="24.5" textAnchor="middle" fontSize="20" fontWeight="900" fill="#fff" fontFamily="system-ui, sans-serif">{letter}</text>
        </g>
      ))}
      <g transform="translate(133 33) rotate(-9 24 29) scale(.75)">
        <g className="motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:translate-y-6"><Sneak text="?" /></g>
      </g>
      {[0, 1, 2].map((i) => <path key={i} d={`M${i * 94 + 4} 142q47 44 94 0`} fill="none" stroke="#7a1230" strokeWidth="7" strokeLinecap="round" />)}
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${i * 94 + 4} 0)`} fill={INK}>
          <circle cy="134" r="6.5" />
          <rect x="-3" y="138" width="6" height="44" />
          <rect x="-11" y="180" width="22" height="6" rx="3" />
        </g>
      ))}
    </svg>
  );
}
