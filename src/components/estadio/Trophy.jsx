const METAL = [
  ['#fff1b0', '#e2a81f', '#8a5a08'],
  ['#ffffff', '#b3bdc7', '#5d6873'],
  ['#ffdcb8', '#c57c43', '#6f3b16'],
];

// A cup in gold, silver or bronze (place 0, 1, 2), on its wooden base.
export default function Trophy({ place = 0, className = '' }) {
  const [light, mid, dark] = METAL[place];
  const id = `metal${place}`;
  return (
    <svg aria-hidden="true" viewBox="0 0 100 124" className={className}>
      <defs>
        <linearGradient id={id}>
          <stop stopColor={dark} />
          <stop offset=".22" stopColor={mid} />
          <stop offset=".42" stopColor={light} />
          <stop offset=".62" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${id})`} strokeWidth="5" strokeLinecap="round">
        <path d="M26 21C8 16 4 30 11 42c5 9 14 13 23 15M74 21c18-5 22 9 15 21-5 9-14 13-23 15" />
      </g>
      <path d="M23 10h54c0 30-7 52-21 58v14h-12V68C30 62 23 40 23 10Z" fill={`url(#${id})`} />
      <ellipse cx="50" cy="10" rx="27" ry="5" fill={dark} />
      <ellipse cx="50" cy="9.500" rx="24" ry="3.500" fill={light} opacity=".5" />
      <path d="M50 24l4 9 10 1-7.500 6.500 2.200 10L50 45.500 41.300 50.500l2.200-10L36 34l10-1Z" fill={light} opacity=".75" />
      <path d="M36 82h28l4 10H32Z" fill={`url(#${id})`} />
      <path d="M25 92h50v8H25Z" fill="#6b4022" />
      <path d="M20 100h60v20H20Z" fill="#4c2b15" />
      <rect x="31" y="105" width="38" height="10" rx="1.500" fill={mid} />
    </svg>
  );
}
