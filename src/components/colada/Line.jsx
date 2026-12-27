// "Colarse" is to cut in line, so the week's letter is a masked tile that cuts into
// the words, and the pairs solved are the places it has taken behind the rope.
export const INK = '#1e2352';
const RED = '#c8233f';
const WALL = '#f5b83d';

const STYLES = `
  @media (prefers-reduced-motion: no-preference) {
    @keyframes colada-in { 0% { max-width: 0; opacity: 0; transform: translateY(-2.2rem) rotate(-18deg) } 45% { max-width: 2.75rem; opacity: 1; transform: translateY(-1.4rem) rotate(-10deg) } 80% { transform: translateY(.15rem) } }
    @keyframes colada-hop { from { transform: translate(-46px, -40px) rotate(-22deg); opacity: 0 } 60% { opacity: 1 } }
    @keyframes colada-look { 0%, 38%, 100% { transform: translateX(3px) } 46%, 88% { transform: translateX(-3px) } }
    .colada-in { animation: colada-in 750ms 250ms cubic-bezier(.3,.9,.4,1) both }
    .colada-hop { animation: colada-hop 600ms cubic-bezier(.3,.9,.4,1) both }
    .colada-look { animation: colada-look 5s ease-in-out infinite }
  }
`;

const WAVES = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="28"><path d="M0 28a28 28 0 0 1 56 0M14 28a14 14 0 0 1 28 0" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="2"/></svg>'
)}")`;

// Fixed, because the site's own column stops at 1126px.
export const Lobby = ({ children }) => (
  <div className="relative min-h-screen" style={{ color: INK }}>
    <style>{STYLES}</style>
    <div aria-hidden="true" className="fixed inset-0" style={{ background: `${WAVES} ${WALL}` }} />
    <div className="relative z-10">{children}</div>
  </div>
);

// 64 x 78, drawn from its top left corner.
export const Sneak = ({ text, still = false }) => (
  <g>
    <path d="M20 62v10h-7M44 62v7l-7 4" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="2" y="2" width="60" height="62" rx="11" fill={RED} />
    <path d="M2 13q30-7 60 0v11q-7 6-17 5-9-1-13-6-4 5-13 6-10 1-17-5z" fill={INK} />
    <g fill="#fff">
      <ellipse cx="19" cy="18.5" rx="8" ry="5" />
      <ellipse cx="45" cy="18.5" rx="8" ry="5" />
    </g>
    <g className={still ? undefined : 'colada-look'} fill={INK}>
      <circle cx="19" cy="18.5" r="3.3" />
      <circle cx="45" cy="18.5" r="3.3" />
    </g>
    <text x="32" y="57" textAnchor="middle" fontSize="33" fontWeight="900" fill="#fff" fontFamily="system-ui, sans-serif">{text}</text>
  </g>
);

export const Mascot = ({ letter }) => (
  <svg viewBox="0 0 64 78" aria-hidden="true" className="w-24 sm:w-32 shrink-0">
    <Sneak text={`+${letter}`} />
  </svg>
);

const POST = 100;
// `taken`: one true or false per pair, in order.
export const Rope = ({ letter, taken }) => (
  <svg viewBox={`0 0 ${taken.length * POST + 24} 92`} aria-hidden="true" className="block w-full max-w-2xl">
    {taken.map((isIn, i) => isIn && (
      <g key={i} transform={`translate(${i * POST + 30} 6)`}>
        <g className="colada-hop"><Sneak text={letter} still /></g>
      </g>
    ))}
    {taken.map((_, i) => (
      <path key={i} d={`M${i * POST + 12} 56q${POST / 2} 40 ${POST} 0`} fill="none" stroke="#7a1230" strokeWidth="7" strokeLinecap="round" />
    ))}
    {[...taken, 0].map((_, i) => (
      <g key={i} transform={`translate(${i * POST + 12} 0)`} fill={INK}>
        <circle cy="46" r="7" />
        <rect x="-3" y="50" width="6" height="34" />
        <rect x="-12" y="83" width="24" height="7" rx="3.5" />
      </g>
    ))}
  </svg>
);

// One mark per word: red once it's solved.
export const Marks = ({ total, done }) => (
  <span aria-hidden="true" className="flex gap-1.5">
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={`w-3 h-4 rounded-sm ${i % 2 && i < total - 1 ? 'mr-1.5' : ''}`} style={{ background: done.includes(i) ? RED : '#d5d7e3' }} />
    ))}
  </span>
);

const TILE = 'flex-1 min-w-0 max-w-11 aspect-[5/6] flex items-center justify-center rounded-md font-black text-xl sm:text-2xl leading-none';

// A word standing in line. `added` is the place of the letter that cut in; `blank` hides
// all the others.
export const Tiles = ({ word, added = -1, blank = false, label = word }) => (
  <span role="img" aria-label={label} className="flex gap-1 w-full">
    {[...word.normalize('NFC')].map((c, i) => (
      <span
        key={i}
        className={`${TILE} ${i === added && !blank ? 'colada-in' : ''}`}
        style={i === added ? { background: RED, color: '#fff' } : blank ? { border: `2px dashed ${INK}80` } : { background: INK, color: '#fff' }}
      >
        {i === added || !blank ? c : ''}
      </span>
    ))}
  </span>
);
