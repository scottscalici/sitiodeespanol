import { memo } from 'react';

// The wallpaper of the room where the radio stands. Nothing moves.
export default memo(function RadioRoom() {
  return (
    <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none bg-[#24464b]">
      <svg className="h-full w-full">
        <defs>
          <pattern id="papel" width="72" height="96" patternUnits="userSpaceOnUse">
            <rect width="72" height="96" fill="#24464b" />
            {[[36, 26], [0, 74], [72, 74]].map(([x, y]) => (
              <g key={x} transform={`translate(${x} ${y})`} fill="#2e565b">
                <path d="M0-18C8-8 8 2 0 12-8 2-8-8 0-18Z" /><path d="M-4 10C-18 8-20-4-18-8-8-6-4 0-4 10ZM4 10C18 8 20-4 18-8 8-6 4 0 4 10Z" /><path d="M-1 10h2v12h-2Z" />
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#papel)" />
      </svg>
    </div>
  );
});
