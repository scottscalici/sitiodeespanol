const BULBS = ['#ffd77a', '#ff8a7a', '#cfe58a', '#9fc5ff', '#ffd77a', '#ffb3dd'];
const W = 720;
const SPAN = 180; // from one hook to the next
const DIP = 20;
const sag = (x) => 5 + DIP * (1 - ((((x % SPAN) / SPAN) * 2) - 1) ** 2);
const LIGHTS = Array.from({ length: 24 }, (_, i) => ({ x: 15 + i * 30, color: BULBS[i % BULBS.length] }));

// A string of party lights. It repeats to fill any width.
export default function Guirnalda({ id = 'guirnalda', className = '', style }) {
  return (
    <svg aria-hidden="true" className={`pointer-events-none ${className}`} style={style}>
      <defs>
        <pattern id={id} width={W} height="48" patternUnits="userSpaceOnUse">
          <path d={Array.from({ length: W / SPAN }, (_, i) => `M${i * SPAN} 5Q${(i + 0.5) * SPAN} ${5 + DIP * 2} ${(i + 1) * SPAN} 5`).join('')} fill="none" stroke="#0a0f2a" strokeWidth="2" />
          {LIGHTS.map(({ x, color }, i) => (
            <g key={x} transform={`translate(${x} ${sag(x)})`}>
              <circle cy="9" r="11" fill={color} opacity=".22" className={`guirnalda-${i % 3}`} />
              <rect x="-2.500" y="-1" width="5" height="5" rx="1" fill="#0a0f2a" />
              <path d="M0 3.500c4 0 5.500 3.500 5.500 6.500S3 16 0 16s-5.500-3-5.500-6S-4 3.500 0 3.500Z" fill={color} />
              <path d="M-2.500 8c0-1.500 1-2.500 2-2.800" fill="none" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="48" fill={`url(#${id})`} />
    </svg>
  );
}
