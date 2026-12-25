import { useId } from 'react';

const COLORS = ['#d6246e', '#0b7a75', '#e0791a', '#5b3fa0', '#1c6fb5', '#b8321f'];
const diamond = (x, y, r = 4) => `M${x} ${y - r * 1.4}l${r} ${r * 1.4}l${-r} ${r * 1.4}l${-r} ${-r * 1.4}z`;
const drop = (x, y, turn) => ({ d: 'M0 -9c5 4 5 11 0 13c-5 -2 -5 -9 0 -13z', transform: `translate(${x} ${y}) rotate(${turn})` });
const petals = (n, d) => Array.from({ length: n }, (_, i) => ({ d, transform: `translate(50 54) rotate(${(360 / n) * i})` }));
const CENTERS = [
  petals(8, 'M0 -4c4 -4 4 -10 0 -13c-4 3 -4 9 0 13z'),
  [{ d: 'M50 68c-20 -13 -18 -27 -8 -27c5 0 8 5 8 7c0 -2 3 -7 8 -7c10 0 12 14 -8 27z' }],
  petals(5, 'M-4.500 -5L0 -17L4.500 -5L0 -2z'),
  [{ d: 'M34 50c7 -2 10 1 13 4c2 -9 9 -14 17 -13c-3 3 -4 6 -4 9l6 2l-6 3c-1 8 -8 13 -17 12l-8 5l2 -9c-2 -4 -3 -8 -3 -13z' }],
];
// The cuts in the order the scissors make them; the middle comes last.
const EDGE = [
  ...[18, 34, 50, 66, 82].map((x) => ({ d: diamond(x, 24) })),
  drop(24, 42, 40), drop(76, 42, -40), { d: diamond(17, 56, 3.5) }, { d: diamond(83, 56, 3.5) }, drop(24, 71, 140), drop(76, 71, -140),
  ...[34, 50, 66].map((x) => ({ d: diamond(x, 84) })),
];
const SHAPE = 'M8 10H92V94l-7 8l-7 -8l-7 8l-7 -8l-7 8l-7 -8l-7 8l-7 -8l-7 8l-7 -8l-7 8l-7 -8z';

// One práctica as a sheet of papel picado on its string: every right answer cuts a bit
// more. `from` is how many cuts it had last time, so only new ones are seen being made.
export default function PapelPicado({ n = 0, cuts = null, from, className = '' }) {
  const id = useId();
  const color = COLORS[n % COLORS.length];
  const all = [...EDGE.map((c) => [c]), CENTERS[n % CENTERS.length]];
  const made = cuts ?? 0;
  const paper = cuts === null ? '#fffdf8' : color;
  return (
    <svg viewBox="0 0 100 106" aria-hidden="true" className={className}>
      <style>{`@keyframes recorte{from{opacity:0;transform:scale(.2)}to{opacity:1}}.recorte{animation:recorte .45s ease-out both;transform-box:fill-box;transform-origin:center}@media (prefers-reduced-motion:reduce){.recorte{animation:none}}`}</style>
      <mask id={id}>
        <path d={SHAPE} fill="#fff" />
        {all.slice(0, made).map((group, i) => (
          <g key={i} className={from != null && i >= from ? 'recorte' : undefined} style={{ animationDelay: `${0.4 + (i - (from || 0)) * 0.18}s` }}>
            {group.map((c, j) => <path key={j} {...c} fill="#000" />)}
          </g>
        ))}
      </mask>
      <path d="M0 6Q50 13 100 6" fill="none" stroke="#7a6a58" strokeWidth="1.500" />
      <g mask={`url(#${id})`}>
        <path d={SHAPE} fill={paper} stroke={cuts === null ? '#9a8a76' : 'none'} strokeWidth="2.500" strokeDasharray="5 4" />
        <path d="M8 10H92V16H8z" fill="#000" fillOpacity={cuts === null ? 0.05 : 0.18} />
      </g>
      {cuts !== null && all.slice(made).map((group, i) => (
        <g key={i} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.100" strokeDasharray="2 1.800">
          {group.map((c, j) => <path key={j} {...c} />)}
        </g>
      ))}
    </svg>
  );
}
