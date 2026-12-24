import { memo } from 'react';

const FLAGS = ['#f2b632', '#1f8a70', '#e2574c', '#3f7fd1', '#d94f8c'];
const W = 92;

// Cut-paper banner: one flag, with its fringe and a cut-out star, repeated.
const Flag = ({ color, x, y }) => (
  <g transform={`translate(${x} ${y})`}>
    <path fillRule="evenodd" fill={color} d="M0 0H84V52l-7 9-7-9-7 9-7-9-7 9-7-9-7 9-7-9-7 9-7-9-7 9-7-9ZM42 10l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1ZM10 10v8h8v-8ZM66 10v8h8v-8ZM10 34v8h8v-8ZM66 34v8h8v-8Z" />
  </g>
);

// The school fair behind the lotería: a warm evening wall and a string of cut
// paper across the top. Nothing moves.
export default memo(function Kermes() {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 90% 60% at 50% 0%, #a8375a 0%, #6d1f40 50%, #3b1026 100%)' }} />
      <div aria-hidden="true" className="absolute top-0 h-20 w-screen overflow-hidden pointer-events-none" style={{ left: 'calc(50% - 50vw)' }}>
        <style>{'html { overflow-x: clip; }'}</style>
        <svg className="absolute left-1/2 top-0 h-20 -translate-x-1/2" width={W * 30} viewBox={`0 0 ${W * 30} 80`}>
          <path d={`M0 6${Array.from({ length: 6 }, () => `q${W * 2.5} 14 ${W * 5} 0`).join('')}`} fill="none" stroke="#f7e3c0" strokeWidth="2" />
          {Array.from({ length: 30 }, (_, i) => {
            const t = ((i % 5) + 0.5) / 5;
            return <Flag key={i} color={FLAGS[i % 5]} x={i * W + 4} y={6 + 28 * t * (1 - t)} />;
          })}
        </svg>
      </div>
    </>
  );
});
