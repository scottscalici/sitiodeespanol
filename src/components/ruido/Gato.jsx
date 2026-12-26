const CSS = `
.gt-lid, .gt-ear, .gt-tail, .gt-head { transition: transform .5s ease; transform-box: fill-box; }
.gt-lid { transform-origin: 50% 0; }
.gt-ear { transform-origin: 50% 100%; }
@media (prefers-reduced-motion: no-preference) {
  .gt-0 .gt-body { animation: gt-breathe 3.6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 100%; }
  .gt-0 .gt-z { animation: gt-z 3.6s ease-out infinite; }
  .gt-z:nth-of-type(2) { animation-delay: 1.2s !important; } .gt-z:nth-of-type(3) { animation-delay: 2.4s !important; }
  .gt-ump { animation: gt-rise .3s ease-out; }
  .gt-ball { animation: gt-pitch .45s .1s ease-in backwards; transform-box: fill-box; transform-origin: 50% 50%; }
  .gt-mitt { animation: gt-catch .25s .55s ease-out; transform-box: fill-box; transform-origin: 50% 100%; }
  .gt-arm { animation: gt-call .3s .75s cubic-bezier(.2, 1.6, .4, 1) backwards; transform-origin: 340px 288px; }
  .gt-1 .gt-tail { animation: gt-tail 1.6s ease-in-out infinite; }
}
@keyframes gt-breathe { 50% { transform: scaleY(1.05); } }
@keyframes gt-z { 0% { opacity: 0; transform: translate(0, 10px) scale(.6); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(40px, -70px) scale(1.2); } }
@keyframes gt-rise { from { transform: translateY(260px); } }
@keyframes gt-pitch { from { transform: translate(-170px, 110px) scale(8); } }
@keyframes gt-catch { 40% { transform: scale(.9); } }
@keyframes gt-call { from { transform: rotate(-78deg) scale(.7); } }
@keyframes gt-tail { 50% { transform: rotate(-9deg); } }
`;
// How far each eyelid is down, left and right.
const LIDS = [[1, 1], [1, 1], [1, 0.08], [0.4, 0.4]];

// The cat's face, in the place and mood of each stage.
function Head({ stage, cap }) {
  const ears = [[0, 0], [0, 24], [0, 8], [-14, 14]][stage];
  const [x, y] = [[0, 0], [0, -10], [0, -30], [105, -106]][stage];
  return (
    <g className="gt-head" style={{ transform: `translate(${x}px, ${y}px)` }}>
      <path className="gt-ear" d="M218 262L212 192L268 234Z" fill="#33323c" style={{ transform: `rotate(${ears[0]}deg)` }} />
      <path className="gt-ear" d="M322 234L380 192L372 262Z" fill="#33323c" style={{ transform: `rotate(${ears[1]}deg)` }} />
      <ellipse cx="295" cy="296" rx="88" ry="72" fill="#33323c" />
      {[256, 334].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy="288" r="20" fill="#ffd95a" /><ellipse cx={x} cy="288" rx={stage === 3 ? 6 : 8} ry="15" fill="#1b1b1b" />
          <rect className="gt-lid" x={x - 22} y="266" width="44" height="44" fill="#33323c" style={{ transform: `scaleY(${LIDS[stage][i]})` }} />
          {LIDS[stage][i] === 1 && <path d={stage === 0 ? `M${x - 18} 290q18 14 36 0` : `M${x - 18} 291q18 3 36 0`} fill="none" stroke="#c9c6d6" strokeWidth="5" strokeLinecap="round" />}
          {stage === 3 && <path d={`M${x - 23} 284h46`} stroke="#1b1b1b" strokeWidth="5" strokeLinecap="round" />}
        </g>
      ))}
      <path d="M286 314h18l-9 10Z" fill="#e58b9b" />
      <path d={stage === 3 ? 'M295 324v10M274 335h42' : 'M295 324v6M295 330q-12 12 -22 2M295 330q12 12 22 2'} fill="none" stroke="#c9c6d6" strokeWidth="4" strokeLinecap="round" />
      <path d="M240 318l-46 -8M240 328l-46 6M350 318l46 -8M350 328l46 6" stroke="#c9c6d6" strokeWidth="3" strokeLinecap="round" />
      {cap && <path d="M234 250C236 204 262 190 295 190C328 190 354 204 356 250Z" fill="#24456b" />}
      {cap && <path d="M224 252Q295 222 366 252Q295 270 224 252Z" fill="#16304d" />}
      {cap && <circle cx="295" cy="192" r="6" fill="#16304d" />}
    </g>
  );
}

// A strike: the class throws the noise, it lands in the mitt, and the cat calls it.
function Umpire() {
  return (
    <g className="gt-ump">
      <path d="M308 390C304 296 328 246 400 246C472 246 496 296 492 390Z" fill="#9fb0c4" />
      <path d="M470 288Q540 318 492 372" fill="none" stroke="#33323c" strokeWidth="34" strokeLinecap="round" />
      <path d="M464 284L500 306" fill="none" stroke="#9fb0c4" strokeWidth="44" strokeLinecap="round" />
      <path d="M342 258H458Q474 330 468 390H332Q326 330 342 258Z" fill="#24456b" />
      <path d="M338 296H462M334 330H466M333 364H467" stroke="#3b6694" strokeWidth="6" />
      <g className="gt-arm">
        <path d="M338 288L214 252" stroke="#33323c" strokeWidth="36" strokeLinecap="round" />
        <path d="M340 288L284 272" stroke="#9fb0c4" strokeWidth="48" strokeLinecap="round" />
        <circle cx="206" cy="249" r="27" fill="#33323c" />
        <path d="M184 240h20M181 250h22M185 260h19" stroke="#c9c6d6" strokeWidth="4" strokeLinecap="round" />
      </g>
      <Head stage={3} cap />
    </g>
  );
}

// In front of the windowsill, so the ball flies past it.
function Mitt() {
  return (
    <g className="gt-mitt">
      <path d="M352 372C338 330 344 296 366 292C372 280 392 276 402 286C414 276 434 282 438 296C462 298 464 336 448 372Z" fill="#a5562a" />
      <path d="M374 296l6 22M402 290v24M430 298l-6 20" stroke="#6f3517" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="400" cy="344" rx="34" ry="26" fill="#8a4420" />
      <g className="gt-ball"><circle cx="400" cy="340" r="20" fill="#fff" /><path d="M388 325q10 15 0 30M412 325q-10 15 0 30" fill="none" stroke="#c1121f" strokeWidth="3" /></g>
    </g>
  );
}

// The cat's nap on a sunny windowsill. stage: 0 asleep, 1 stirring, 2 one eye open, 3 calling a strike.
// `face`: only the cat, for a small space.
export default function Gato({ stage, face, className = '' }) {
  return (
    <svg viewBox={face ? '168 72 336 290' : '0 0 800 424'} role="img" aria-label={['El gato duerme', 'El gato mueve una oreja', 'El gato abrió un ojo', 'El gato, de árbitro, canta un strike'][stage]} className={`gt-${stage} ${className}`} preserveAspectRatio={face ? 'xMidYMid slice' : 'xMidYMax meet'}>
      <style>{CSS}</style>
      <rect width="800" height="460" fill="#f2c879" />
      <path d="M150 24H650V372H150Z" fill="#8fd0e8" /><path d="M150 372V292L250 222L340 286L440 206L560 296L650 240V372Z" fill="#7da453" /><path d="M452 372V270H560V372ZM574 372V300H650V372ZM440 272L506 226L572 272ZM566 302L612 268L650 292V302Z" fill="#fff4d6" /><path d="M440 272L506 226L572 272ZM566 302L612 268L650 292V302Z" fill="#c8553d" /><circle cx="236" cy="92" r="34" fill="#ffd95a" />
      <path d="M138 12H662V384H138ZM162 36V360H638V36Z" fill="#6b4a2b" fillRule="evenodd" /><path d="M394 30H406V362H394Z" fill="#6b4a2b" />
      <path d="M40 0H176Q168 170 92 330Q60 300 40 330ZM760 0H624Q632 170 708 330Q740 300 760 330Z" fill="#c1121f" /><path d="M74 0Q80 150 62 300M118 0Q120 130 86 290M726 0Q720 150 738 300M682 0Q680 130 714 290" stroke="#970d18" strokeWidth="6" fill="none" />
      {stage === 3 && <Umpire />}
      <path d="M60 372H740V404H60Z" fill="#8a6239" /><path d="M60 398H740V412H60Z" fill="#6b4a2b" />
      <g transform="translate(652 372)"><path d="M-30 -52H34L26 0H-22Z" fill="#c8553d" /><rect x="-10" y="-116" width="24" height="68" rx="12" fill="#3f8a4c" /><path d="M-10 -72H-26V-94H-17V-81H-10ZM14 -84H30V-108H21V-93H14Z" fill="#3f8a4c" /></g>
      {stage === 3 && <Mitt />}
      {stage < 3 && (
        <g className="gt-all">
          <path className="gt-tail" d="M528 356q82 4 72 -52q-6 -30 -34 -18" fill="none" stroke="#33323c" strokeWidth="26" strokeLinecap="round" style={{ transform: `rotate(${stage === 2 ? -8 : 0}deg)`, transformOrigin: '0% 100%' }} />
          <g className="gt-body"><path d="M264 372C262 286 332 240 420 240C520 240 560 306 556 372Z" fill="#33323c" /><path d="M430 258l16 34M462 262l12 34M494 276l6 30" stroke="#4d4b59" strokeWidth="9" strokeLinecap="round" /></g>
          <Head stage={stage} />
          {stage < 2 && <path d="M252 372q-4 -24 26 -24h54q26 0 24 24Z" fill="#3e3c49" />}
        </g>
      )}
      {stage === 0 && <g fill="#fff" fontWeight="900" fontSize="46">{[0, 1, 2].map((k) => <text key={k} className="gt-z" x={372 + k * 24} y={196 - k * 34} opacity={1 - k * 0.2} fontSize={34 + k * 10}>Z</text>)}</g>}
    </svg>
  );
}
