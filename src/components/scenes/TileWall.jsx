import { memo } from 'react';

const PETAL = 'M100 96C82 74 84 46 100 28 116 46 118 74 100 96Z';
const TilePattern = () => (
  <>
    <rect width="200" height="200" fill="#fbf6ea" />
    <rect x="7" y="7" width="186" height="186" fill="none" stroke="#1d4ed8" strokeWidth="5" />
    <rect x="15" y="15" width="170" height="170" fill="none" stroke="#f59e0b" strokeWidth="2.500" />
    {[0, 90, 180, 270].map((turn) => (
      <g key={turn} transform={`rotate(${turn} 100 100)`}>
        <path d={PETAL} fill="#1d4ed8" /><path d="M100 84C92 70 93 54 100 42 107 54 108 70 100 84Z" fill="#7dd3fc" />
        <path d="M22 22H62C62 44 44 62 22 62Z" fill="#0f766e" /><path d="M22 22H46C46 35 35 46 22 46Z" fill="#facc15" /><path d="M22 22H33C33 28 28 33 22 33Z" fill="#e11d48" />
        <path d={PETAL} fill="#e2603a" transform="rotate(45 100 100) translate(28 32) scale(.72)" />
        <circle cx="100" cy="21" r="4" fill="#0f766e" />
      </g>
    ))}
    <circle cx="100" cy="100" r="17" fill="#facc15" /><circle cx="100" cy="100" r="10" fill="#e11d48" /><circle cx="100" cy="100" r="4" fill="#fbf6ea" />
  </>
);

// A sunny plaster wall with a row of painted tiles along the bottom.
export default memo(function TileWall() {
  return (
    <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 25% 0%, #fbeed8 0%, #f1d6b0 45%, #dfb283 100%)' }}>
      <svg className="absolute inset-x-0 bottom-0 w-full h-[72px]">
        <defs>
          <g id="tile-face"><TilePattern /></g>
          <pattern id="tile-row" width="68" height="68" patternUnits="userSpaceOnUse" y="4">
            <use href="#tile-face" transform="scale(.33)" />
            <path d="M67 0V68M0 67H68" stroke="#b98f63" strokeWidth="2" />
          </pattern>
        </defs>
        <rect width="100%" height="72" fill="url(#tile-row)" />
        <rect width="100%" height="4" fill="#a87443" />
      </svg>
    </div>
  );
});
