import { useId } from 'react';

// One tool of the workshop wall, on a 100x100 square. `body` is its outline (holes
// included), `lines` the details drawn over it once it's made.
const TOOLS = {
  presente: {
    body: 'M20 88 17 58C8 6 92 6 83 58L80 88H61L66 58C72 28 28 28 34 58L39 88Z',
    lines: 'M27 76v.1M25 60v.1M28 43v.1M39 30v.1M61 30v.1M72 43v.1M75 60v.1M73 76v.1',
    dots: true,
  },
  preterito: {
    body: 'M50 6a20 20 0 0 1 6 39v45a6 6 0 0 1-12 0V45A20 20 0 0 1 50 6ZM50 16a10 10 0 1 0 0 20a10 10 0 0 0 0-20ZM56 66h16v7H56ZM56 79h20v8H56Z',
    lines: 'M44 51h12M44 57h12',
  },
  imperfecto: {
    body: 'M43 17a7 7 0 0 1 14 0c15 5 18 19 19 34 1 12 4 17 10 23H14c6-6 9-11 10-23 1-15 4-29 19-34ZM41 78h18a9 9 0 0 1-18 0Z',
    lines: 'M24 62h52M27 40h46',
  },
  ambos: {
    body: 'M28 6 56 52 70 64a14 14 0 1 1-13 9L46 58ZM72 6 44 52 30 64a14 14 0 1 0 13 9L54 58ZM74 71a7 7 0 1 0 0 14a7 7 0 0 0 0-14ZM26 71a7 7 0 1 1 0 14a7 7 0 0 1 0-14Z',
    lines: 'M50 53v.1',
    dots: true,
    solid: true,
  },
  mandatos: {
    body: 'M13 88V43a6 6 0 1 1 6-3L33 55 46 27a7 7 0 1 1 8 0L67 55 81 40a6 6 0 1 1 6 3V88Z',
    lines: 'M13 76h74M30 82v.1M50 82v.1M70 82v.1',
  },
  subjuntivo: {
    body: 'M50 4a8 8 0 0 1 3 15L76 35v6H70V79h7v10H23V79h7V41H24V35L47 19A8 8 0 0 1 50 4ZM37 43V77H63V43Z',
    lines: 'M30 37h40M28 84h44',
    flame: true,
  },
  perfectos: {
    body: 'M28 44V31a22 22 0 0 1 44 0V44h6a4 4 0 0 1 4 4V88a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V48a4 4 0 0 1 4-4ZM38 44H62V31a12 12 0 0 0-24 0ZM50 56a7 7 0 0 0-4 13l-3 12H57l-3-12a7 7 0 0 0-4-13Z',
    lines: 'M24 50v36M76 50v36',
  },
  futuro: {
    body: 'M50 4a6 6 0 0 1 3 11V28H68V18L94 33 68 48V38H53V58H74v7H53V86H66v7H34V86H47V65H26V58H47V38H28L18 48H6L16 33 6 18H18L28 28H47V15A6 6 0 0 1 50 4Z',
    lines: 'M28 33h40',
  },
};

const FILL = {
  done: { body: 'url(#tool-iron)', edge: '#12151a', lines: '#1b1f26' },
  started: { body: 'url(#tool-hot)', edge: '#5b1606', lines: '#8a2508' },
  rusty: { body: 'url(#tool-rust)', edge: '#3a170a', lines: '#5a2611' },
};

function Made({ kind, paint }) {
  const { body, lines, dots, flame, solid } = TOOLS[kind];
  const color = FILL[paint];
  const rule = solid ? 'nonzero' : 'evenodd';
  return (
    <>
      <path d={body} fillRule={rule} transform="translate(3 4)" fill="#000" fillOpacity=".45" />
      {flame && paint === 'done' && (
        <>
          <path d="M37 43h26v34H37z" fill="#5a3408" />
          <path d="M50 46c2 8 10 11 10 20a10 10 0 0 1-20 0c0-6 4-8 5-12 2 2 3 3 4 5 2-4 2-8 1-13z" fill="#ffc53d" />
          <path d="M50 60c1 4 5 5 5 9a5 5 0 0 1-10 0c0-4 4-5 5-9z" fill="#fff3bf" />
        </>
      )}
      <path d={body} fillRule={rule} fill={color.body} stroke={color.edge} strokeWidth="1.500" strokeLinejoin="round" />
      <path d={lines} fill="none" stroke={color.lines} strokeWidth={dots ? 5 : 2} strokeLinecap="round" />
    </>
  );
}

// The colors, drawn once on the page that shows tools.
export const ToolColors = () => (
  <svg width="0" height="0" aria-hidden="true" className="absolute">
    <defs>
      <linearGradient id="tool-iron" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#dfe5ec" />
        <stop offset=".45" stopColor="#8d98a6" />
        <stop offset="1" stopColor="#4c5663" />
      </linearGradient>
      <linearGradient id="tool-hot" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d9480f" />
        <stop offset=".55" stopColor="#ff922b" />
        <stop offset="1" stopColor="#ffe066" />
      </linearGradient>
      <linearGradient id="tool-rust" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#d08a5c" />
        <stop offset=".5" stopColor="#a4552d" />
        <stop offset="1" stopColor="#74361a" />
      </linearGradient>
    </defs>
  </svg>
);

// 'done' is finished iron, 'started' is still red-hot, and 'todo' is only the chalk
// outline that marks its place on the wall.
export default function Tool({ kind, status, className = '' }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      {FILL[status] ? <Made kind={kind} paint={status} /> : <path d={TOOLS[kind].body} fill="none" stroke="#e7dccb" strokeOpacity=".75" strokeWidth="2.500" strokeDasharray="5 4" strokeLinejoin="round" />}
    </svg>
  );
}

const CRACK = '0 47 16 55 32 45 50 57 67 44 83 54 100 46';
const CRACK_BACK = '100 46 83 54 67 44 50 57 32 45 16 55 0 47';

// A tool snapped in two and gone rusty. `fixed` (0 to 1) brings the halves together; at 1
// it's iron again, with a gold line where it was joined.
export function BrokenTool({ kind, fixed = 0, className = '' }) {
  const id = useId();
  const whole = fixed >= 1;
  const gap = whole ? 0 : 1 - fixed * 0.85;
  const half = { transition: 'transform .5s cubic-bezier(.3,1.500,.5,1)', transformOrigin: '50px 50px' };
  const paint = whole ? 'done' : 'rusty';
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`overflow-visible ${className}`}>
      <clipPath id={`${id}t`}><polygon points={`-20 -20 120 -20 120 46 ${CRACK_BACK} -20 47`} /></clipPath>
      <clipPath id={`${id}b`}><polygon points={`-20 47 ${CRACK} 120 46 120 120 -20 120`} /></clipPath>
      <g className="motion-reduce:transition-none!" style={{ ...half, transform: `translate(${-3 * gap}px, ${-4 * gap}px) rotate(${-10 * gap}deg)` }}>
        <g clipPath={`url(#${id}t)`}><Made kind={kind} paint={paint} /></g>
      </g>
      <g className="motion-reduce:transition-none!" style={{ ...half, transform: `translate(${5 * gap}px, ${5 * gap}px) rotate(${15 * gap}deg)` }}>
        <g clipPath={`url(#${id}b)`}><Made kind={kind} paint={paint} /></g>
      </g>
      {whole && (
        <>
          <clipPath id={`${id}s`}><path d={TOOLS[kind].body} clipRule={TOOLS[kind].solid ? 'nonzero' : 'evenodd'} /></clipPath>
          <polyline points={CRACK} fill="none" stroke="#ffc53d" strokeWidth="3.500" clipPath={`url(#${id}s)`} />
        </>
      )}
    </svg>
  );
}
