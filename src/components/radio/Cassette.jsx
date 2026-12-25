// A tape with the test's name written on its label.
export default function Cassette({ title, level, color, turning, className = '' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 240 150" className={className}>
      <style>{`.tape-on { animation: tape 3s linear infinite; transform-box: fill-box; transform-origin: center; } @keyframes tape { to { transform: rotate(360deg); } } @media (prefers-reduced-motion: reduce) { .tape-on { animation: none; } }`}</style>
      <rect x="2" y="2" width="236" height="146" rx="12" fill="#292524" /><rect x="8" y="8" width="224" height="134" rx="8" fill="#3f3a36" />
      <rect x="20" y="16" width="200" height="92" rx="6" fill="#f8efdc" /><rect x="20" y="70" width="200" height="38" fill={color} />
      <path d="M32 52h176M32 62h176" stroke="#d6c6a4" />
      <text x="32" y="43" fontSize="18" fontWeight="700" fontFamily="Georgia, serif" fill="#292524">{title}</text>
      <text x="208" y="44" textAnchor="end" fontSize="20" fontWeight="700" fontFamily="Georgia, serif" fill={color}>{level}</text>
      <rect x="58" y="64" width="124" height="36" rx="18" fill="#292524" /><rect x="96" y="70" width="48" height="24" rx="3" fill="#57504a" />
      {[78, 162].map((x) => (
        <g key={x} className={turning ? 'tape-on' : ''}><circle cx={x} cy="82" r="13" fill="#f8efdc" /><path d={`M${x} 71v22M${x - 9.500} 76.500l19 11M${x - 9.500} 87.500l19-11`} stroke="#292524" strokeWidth="3" /><circle cx={x} cy="82" r="5" fill="#292524" /></g>
      ))}
      <path d="M62 142l8-26h100l8 26Z" fill="#292524" /><circle cx="92" cy="130" r="4" fill="#57504a" /><circle cx="148" cy="130" r="4" fill="#57504a" />
      {[[15, 15], [225, 15], [15, 135], [225, 135]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3" fill="#a8a29e" />)}
    </svg>
  );
}
