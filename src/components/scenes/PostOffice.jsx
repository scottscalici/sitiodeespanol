import { memo } from 'react';
import { seeded } from './seeded';

const HOLE = 120;
const HOLES = (() => {
  const random = seeded(61);
  const papers = ['#f4ecd8', '#e7dcc0', '#fbf7ec', '#cfdbe6', '#ead0c4'];
  return Array.from({ length: 22 }, () =>
    Array.from({ length: Math.floor(random() * 6) }, (_, i) => ({ y: 84 - i * 9 - random() * 4, color: papers[Math.floor(random() * papers.length)], indent: random() * 16, edge: random() > 0.6 }))
  );
})();

// The back room of a post office, behind the postcards: a dusty blue wall and,
// closing the page, the pigeonholes where the mail waits. Nothing moves.
export const PostOfficeWall = memo(function PostOfficeWall() {
  return <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 60% at 60% 0%, #4d6d8c 0%, #2d4660 48%, #1b2c3f 100%)' }} />;
});

export const Pigeonholes = memo(function Pigeonholes() {
  return (
    <div aria-hidden="true" className="absolute bottom-0 h-28 w-screen overflow-hidden pointer-events-none" style={{ left: 'calc(50% - 50vw)' }}>
      <style>{'html { overflow-x: clip; }'}</style>
      <svg className="block w-full h-full" viewBox={`0 0 ${HOLE * 22} 112`} preserveAspectRatio="xMidYMax slice">
        <rect width={HOLE * 22} height="112" fill="#7a5232" />
        <rect width={HOLE * 22} height="6" fill="#a87a50" />
        {HOLES.map((letters, i) => (
          <g key={i} transform={`translate(${i * HOLE} 0)`}>
            <rect x="6" y="14" width={HOLE - 12} height="84" fill="#1f1209" />
            {letters.map((l, k) => (
              <g key={k}>
                <rect x={12 + l.indent} y={l.y} width={HOLE - 40} height="8" fill={l.color} />
                {l.edge && <path d={`M${12 + l.indent} ${l.y + 7}h${HOLE - 40}`} stroke="#b4402f" strokeWidth="2" strokeDasharray="6 5" />}
              </g>
            ))}
            <rect x={HOLE / 2 - 17} y="101" width="34" height="8" rx="1.500" fill="#d9b36a" />
          </g>
        ))}
      </svg>
    </div>
  );
});
