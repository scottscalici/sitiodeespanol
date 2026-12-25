import { memo } from 'react';

const PANE = 400;

// The big window of an airport gate at sunset, behind Mis exámenes. Nothing moves.
export default memo(function AirportWindow() {
  return (
    <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'linear-gradient(#1d2f55 0%, #4d5586 34%, #c9768a 62%, #f6b27a 80%, #3a3550 80.200%, #262337 100%)' }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice">
        <path d="M0 800V776L160 752 300 780 470 738 640 778 860 748 1040 782 1240 744 1420 776 1600 750V800Z" fill="#7b4f73" />
        {Array.from({ length: 20 }, (_, i) => <circle key={i} cx={40 + i * 82} cy="836" r="4" fill={i % 3 ? '#ffd98a' : '#8fd3ff'} />)}
        <path d="M0 880H1600" stroke="#e9dcc4" strokeOpacity=".5" strokeWidth="5" strokeDasharray="70 50" />
        <g transform="translate(980 640)">
          <path d="M-20 178C60 128 300 122 640 130V214H60C20 214-30 206-20 178Z" fill="#eef1f6" />
          <path d="M-20 178C-30 206 20 214 60 214H640V190H60C20 190-8 188-20 178Z" fill="#b9c2d3" />
          <path d="M470 132 566-24H640V132Z" fill="#c2415a" />
          <path d="M22 160C36 146 60 142 84 140L80 160Z" fill="#33415f" />
          {Array.from({ length: 12 }, (_, i) => <rect key={i} x={126 + i * 28} y="150" width="13" height="17" rx="5" fill="#33415f" />)}
          <path d="M230 188 420 188 330 262 270 262Z" fill="#8f9bb3" />
          <path d="M150 214V240M430 214V240" stroke="#5c667c" strokeWidth="9" /><circle cx="150" cy="246" r="12" fill="#1a1c26" /><circle cx="430" cy="246" r="12" fill="#1a1c26" />
        </g>
        {[1, 2, 3].map((i) => <rect key={i} x={i * PANE - 7} width="14" height="1000" fill="#151827" />)}
        <rect y="250" width="1600" height="12" fill="#151827" />
      </svg>
    </div>
  );
});
