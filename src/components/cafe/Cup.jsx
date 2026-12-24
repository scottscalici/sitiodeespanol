import { useId } from 'react';
import { coffeeById } from '../../utils/cafe';

const STYLES = `
.cup-coffee { transition: transform 1.3s cubic-bezier(.3,.1,.3,1); }
.cup-steam { transition: opacity 3s; }
.cup-stream { transform-origin: 100px 0; opacity: 0; animation: cup-stream 1.3s ease-in both; }
@keyframes cup-stream { 0% { transform: scaleY(0); opacity: 1; } 20%, 80% { transform: scaleY(1); opacity: 1; } 100% { transform: scaleY(1); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .cup-coffee, .cup-steam { transition: none; } .cup-stream { display: none; } }
`;
const FLOOR = 168;

// A coffee in a clear cup, so its `level` (0 to 1) shows. Every new `pour` lets the
// stream fall once. `closed`: the cup is upside down on its saucer.
export default function Cup({ kind, level = 1, pour, closed = false, className = '' }) {
  const id = useId();
  const { size, color, foam, handle = true, cocoa } = coffeeById(kind) || coffeeById('espresso');
  const [top, bottom, height] = size;
  const rim = FLOOR - height;
  const surface = rim + 9;
  const glass = `M${100 - top / 2} ${rim}C${100 - top / 2} ${rim + height * 0.7} ${100 - bottom / 2} ${FLOOR} ${100 - bottom / 2 + 7} ${FLOOR}H${100 + bottom / 2 - 7}C${100 + bottom / 2} ${FLOOR} ${100 + top / 2} ${rim + height * 0.7} ${100 + top / 2} ${rim}Z`;
  return (
    <svg aria-hidden="true" viewBox="10 20 180 170" className={className}>
      <style>{STYLES}</style>
      <ellipse cx="100" cy="177" rx="76" ry="11" fill="#c7bfae" />
      <ellipse cx="100" cy="173" rx="76" ry="11" fill="#fffdf8" />
      <ellipse cx="100" cy="172" rx="46" ry="6" fill="#e9e2d3" />
      <g transform={closed ? `rotate(180 100 ${FLOOR - height / 2})` : undefined}>
        {handle && <path d={`M${100 + top / 2 - 3} ${rim + 12}c27-7 27 ${height * 0.52} -5 ${height * 0.46}`} fill="none" stroke="#cfdcdf" strokeWidth="7" />}
        <path d={glass} fill="#c6d6d5" />
        {!closed && (
          <>
            <clipPath id={`${id}glass`}><path d={glass} /></clipPath>
            <g clipPath={`url(#${id}glass)`}>
              <g className="cup-coffee" style={{ transform: `translateY(${(1 - level) * (height - 8)}px)` }}>
                <rect x="20" y={surface} width="160" height="140" fill={color} />
                {foam && <rect x="20" y={surface} width="160" height={foam[1]} fill={foam[0]} />}
                <ellipse cx="100" cy={surface} rx={top / 2} ry="4.500" fill={foam ? foam[0] : '#6b3b1e'} />
                {cocoa && <ellipse cx="100" cy={surface} rx={top / 3.4} ry="2.400" fill="#8a5227" />}
              </g>
            </g>
            {pour !== undefined && <rect key={pour} className="cup-stream" x="96" width="8" height={FLOOR - 8} rx="4" fill={color} />}
          </>
        )}
        <path d={glass} fill="none" stroke="#9fb3b8" strokeWidth="2.500" />
        <path d={`M${100 - top / 2 + 9} ${rim + 9}q1 ${height * 0.4} 7 ${height * 0.62}`} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="4" strokeLinecap="round" />
      </g>
      {!closed && (
        <g className="cup-steam" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity={level > 0.65 ? 0.75 : 0}>
          <path d={`M88 ${rim - 8}c-9-12 9-18 0-32M110 ${rim - 8}c-9-12 9-18 0-32`} />
        </g>
      )}
    </svg>
  );
}
