// El Recreo's picture for the weekly mystery word: a neon sign over a dark street,
// with only some of its letters lit.
const LETTERS = ['?', 'I', '?', 'T', '?'];
const TOP = 16;
const PANE = 31;

const Window = ({ x, y, lit }) => (
  <g>
    <rect x={x} y={y} width="26" height="36" fill={lit ? '#fcd34d' : '#100c1b'} stroke="#3d3350" strokeWidth="3" />
    <path d={`M${x + 13} ${y}v36M${x} ${y + 18}h26`} stroke="#3d3350" strokeWidth="2" />
    {lit && <path d={`M${x + 13} ${y + 34}c-7 0-8-7-8-11h16c0 4-1 11-8 11M${x + 13} ${y + 11}a5.5 5.5 0 1 0 .1 0`} fill="#1a1426" />}
  </g>
);

export default function MisterioTile() {
  return (
    <svg viewBox="0 0 290 192" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Un letrero de neón con algunas letras encendidas" className="h-full w-full">
      <defs>
        <pattern id="mt-brick" width="24" height="12" patternUnits="userSpaceOnUse">
          <rect width="24" height="12" fill="#2b2338" />
          <path d="M0 .5h24M0 6.5h24M6 0v6M18 6v6" stroke="#1d1728" />
        </pattern>
        <radialGradient id="mt-glow">
          <stop offset="0" stopColor="#f43f5e" stopOpacity=".55" />
          <stop offset="1" stopColor="#f43f5e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="290" height="192" fill="url(#mt-brick)" />
      {/* Phones and narrow cards only show the middle of the picture. */}
      <Window x={26} y={34} />
      <Window x={26} y={104} />
      <Window x={152} y={50} />
      <Window x={194} y={50} />
      <Window x={152} y={114} lit />
      <Window x={194} y={114} />
      <Window x={250} y={50} />
      <Window x={250} y={114} />
      <rect y="176" width="290" height="16" fill="#14101f" />
      <ellipse cx="106" cy="96" rx="110" ry="110" fill="url(#mt-glow)" className="motion-safe:transition-opacity motion-safe:duration-500 opacity-70 group-hover:opacity-100" />
      <rect x="81" y={TOP - 10} width="50" height={PANE * LETTERS.length + 20} rx="17" fill="#7c1d3b" stroke="#d97706" strokeWidth="3" />
      {LETTERS.map((letter, i) => (
        <g key={i} transform={`translate(82.5 ${TOP + i * PANE})`}>
          <rect width="47" height={PANE - 1} fill="#2a0d1c" />
          {[6, 15, 24].flatMap((y) => [5, 42].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.7" fill={letter === '?' ? '#7a5a2c' : '#fde68a'} />))}
          <text
            x="23.5"
            y="23.5"
            textAnchor="middle"
            fontSize="23"
            fontWeight="900"
            fill={letter === '?' ? '#7d3552' : '#fff7d6'}
            style={letter === '?' ? undefined : { filter: 'drop-shadow(0 0 3px #fbbf24) drop-shadow(0 0 7px #f43f5e)' }}
          >
            {letter}
          </text>
        </g>
      ))}
    </svg>
  );
}
