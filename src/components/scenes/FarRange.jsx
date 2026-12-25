import { memo } from 'react';

// Early morning over far-off mountains, behind Mis rutas. Nothing moves.
export default memo(function FarRange() {
  return (
    <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none" style={{ background: 'linear-gradient(#2b5480 0%, #5f94bd 38%, #a9cbdc 66%, #f2dcb8 100%)' }}>
      <svg className="absolute bottom-0 h-[46vh] w-full" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice">
        <circle cx="1240" cy="150" r="54" fill="#fff3cf" />
        <path d="M0 420V230L120 150 210 214 330 90 450 220 560 160 700 250 850 110 980 226 1090 170 1210 262 1340 130 1460 232 1600 160V420Z" fill="#8fb0c9" />
        <path d="M330 90 296 125 318 120 334 134 352 122 366 129ZM850 110 816 142 840 136 856 150 872 138 888 144ZM1340 130 1306 162 1330 156 1346 170 1362 158 1378 164Z" fill="#fff" />
        <path d="M0 420V310L150 236 300 318 440 226 620 330 800 250 960 336 1130 240 1300 330 1440 262 1600 330V420Z" fill="#5d8aa6" />
        <path d="M0 420V372Q200 296 420 364T860 352T1260 366T1600 346V420Z" fill="#376a72" />
      </svg>
    </div>
  );
});
