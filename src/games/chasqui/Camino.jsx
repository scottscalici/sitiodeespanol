import { forwardRef, useImperativeHandle, useRef } from 'react';

// The road as the runner sees it. z goes from 1 (the horizon) to 0 (at his feet).
const HORIZON = 168;
const NEAR = 430;
const scaleAt = (z) => 1 / (1 + z * 9);
const place = (z) => { const s = scaleAt(z); return { s, y: HORIZON + (NEAR - HORIZON) * ((s - 0.1) / 0.9) }; };

const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .ch-run { animation: ch-bob .32s ease-in-out infinite alternate; }
  .ch-leg { transform-box: fill-box; transform-origin: 50% 0; animation: ch-leg .32s ease-in-out infinite alternate; }
  .ch-leg-2 { animation-direction: alternate-reverse; }
  .ch-cloud { animation: ch-cloud 60s linear infinite; }
  .ch-fall { animation: ch-fall .5s ease-in both; }
}
.ch-still .ch-run, .ch-still .ch-leg { animation-play-state: paused; }
.ch-lane { transition: transform .22s cubic-bezier(.3,1.2,.5,1); }
@keyframes ch-bob { to { transform: translateY(-9px); } }
@keyframes ch-leg { from { transform: scaleY(1); } to { transform: scaleY(.55); } }
@keyframes ch-cloud { from { transform: translateX(-120px); } to { transform: translateX(920px); } }
@keyframes ch-fall { 40% { transform: translateX(-14px) rotate(-10deg); } 70% { transform: translateX(10px) rotate(8deg); } }
`;

// An Inca doorway, wider at the bottom, with its word on the lintel.
const Puerta = ({ x, word, mark }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M-112 0L-94 -214H94L112 0H66L52 -150H-52L-66 0Z" fill={mark === 'bad' ? '#8f3b2e' : mark === 'good' ? '#5f8f4e' : '#a58d6f'} stroke="#4b3a28" strokeWidth="5" />
    <path d="M-100 -60H-63M-104 -106H-58M66 -62H101M58 -108H100M-94 -158H94M-40 -214V-190M34 -214V-190" stroke="#4b3a28" strokeWidth="4" fill="none" />
    <rect x="-84" y="-206" width="168" height="54" rx="6" fill="#fff4d6" stroke="#4b3a28" strokeWidth="4" />
    <text y="-168" textAnchor="middle" fontSize="42" fontWeight="900" fill="#3b2410">{word}</text>
  </g>
);

const Chasqui = () => (
  <g>
    <ellipse cy="4" rx="38" ry="8" fill="#000" opacity=".22" />
    <g className="ch-leg"><rect x="-19" y="-38" width="14" height="40" rx="7" fill="#9c5f35" /><path d="M-22 -2h20v7h-20Z" fill="#4b2a14" /></g>
    <g className="ch-leg ch-leg-2"><rect x="5" y="-38" width="14" height="40" rx="7" fill="#9c5f35" /><path d="M2 -2h20v7H2Z" fill="#4b2a14" /></g>
    <g className="ch-run">
      <path d="M-30 -96H30L36 -30H-36Z" fill="#c1121f" /><path d="M-32 -62H32L33 -48H-33Z" fill="#f3a712" /><path d="M-24 -55l6 -6l6 6l-6 6ZM-6 -55l6 -6l6 6l-6 6ZM12 -55l6 -6l6 6l-6 6Z" fill="#1f6f63" />
      <path d="M-30 -92L-46 -58L-36 -54L-22 -80ZM30 -92L46 -58L36 -54L22 -80Z" fill="#9c5f35" />
      <path d="M40 -60v34M46 -58v26M52 -58v30" stroke="#f3a712" strokeWidth="3" /><path d="M34 -60h24" stroke="#4b2a14" strokeWidth="4" />
      <circle cy="-116" r="23" fill="#3b2410" /><path d="M-24 -122H24V-112H-24Z" fill="#f3a712" /><path d="M8 -138L22 -168L18 -134Z" fill="#fff" /><path d="M0 -138L6 -172L10 -134Z" fill="#c1121f" />
    </g>
  </g>
);

const Camino = forwardRef(function Camino({ lane, moving, marks, words, hit }, ref) {
  const gates = useRef(null);
  const sides = useRef([]);
  useImperativeHandle(ref, () => ({
    // The gates' depth, and how far has been run, for the llamas and cactus going by.
    draw: (z, run) => {
      const { s, y } = place(z);
      gates.current?.setAttribute('transform', `translate(400 ${y}) scale(${s})`);
      gates.current?.setAttribute('opacity', z > 0.94 ? (1 - z) / 0.06 : 1);
      sides.current.forEach((el, i) => {
        if (!el) return;
        const d = 1 - ((run + i / sides.current.length) % 1);
        const p = place(d);
        el.setAttribute('transform', `translate(${400 + (i % 2 ? 1 : -1) * 520 * p.s} ${p.y}) scale(${p.s})`);
      });
    },
  }));
  return (
    <svg viewBox="110 0 580 450" role="img" aria-label="Un mensajero inca corre hacia dos puertas de piedra: por a la izquierda y para a la derecha" className={`block h-full w-full ${moving ? '' : 'ch-still'}`} preserveAspectRatio="xMidYMax meet">
      <style>{CSS}</style>
      {/* Drawn wider and taller than the road, so any shape of screen is filled. */}
      <rect x="-800" y="-1200" width="2400" height="1650" fill="#8fd0e8" /><circle cx="640" cy="66" r="34" fill="#ffd95a" />
      <g className="ch-cloud" fill="#fff" opacity=".9"><path d="M0 74c4-18 28-20 36-6 12-8 30 0 28 14H-4c-6 0-4-8 4-8Z" /><path d="M-90 116c4-14 22-16 28-5 10-6 24 0 22 11h-54c-5 0-3-6 4-6Z" /></g>
      <path d="M-800 168L-690 70L-600 140L-480 58L-350 150L-230 80L-110 150L-40 120L0 168ZM800 168V88L880 150L990 60L1110 146L1230 84L1340 150L1460 70L1600 168Z" fill="#5d7f7c" /><path d="M0 168L70 92L124 140L210 40L290 150L352 104L420 168Z" fill="#6f8f8a" /><path d="M380 168L470 84L532 138L620 62L706 146L800 88V168Z" fill="#5d7f7c" /><path d="M210 40L240 81L222 74L206 86L190 66ZM620 62L646 88L624 84L606 92L600 82Z" fill="#fff" />
      <path d="M-800 166H1600V450H-800Z" fill="#7da453" /><path d="M-800 196H1600M-800 236H1600M-800 300H1600M-800 384H1600" stroke="#6a9145" strokeWidth="6" opacity=".6" />
      <path d="M374 168H426L820 450H-20Z" fill="#cdb48a" /><path d="M374 168L-20 450H22L380 168ZM426 168L820 450H778L420 168Z" fill="#9b8261" /><path d="M399 168H401L408 450H392Z" fill="#b59a70" />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} ref={(el) => { sides.current[i] = el; }} transform="translate(400 168) scale(0)">
          {i % 3 ? <g fill="#3f7d46"><rect x="-14" y="-120" width="28" height="122" rx="14" /><path d="M-14 -54h-22v-34h14v20h8ZM14 -40h24v-40H24v26H14Z" /></g>
            : <g transform={i % 2 ? 'scale(-1 1)' : undefined}><path d="M-46 -64h64v-54q0-14 14-14h24v14h-14v84q0 14-14 14v28h-12v-26h-42v26h-12v-28q-12-2-12-20v-14Z" fill="#f4ead6" /><path d="M20 -132l2 -16l8 14Z" fill="#f4ead6" /><circle cx="42" cy="-124" r="3" fill="#3b2410" /><path d="M-30 -66h36v18h-36Z" fill="#c1121f" /></g>}
        </g>
      ))}
      <g ref={gates} transform="translate(400 168) scale(.1)"><Puerta x={-200} word={words[0]} mark={marks[0]} /><Puerta x={200} word={words[1]} mark={marks[1]} /></g>
      <g className="ch-lane" style={{ transform: `translate(${400 + lane * 175}px, 432px)` }}><g className={hit ? 'ch-fall' : ''}><Chasqui /></g></g>
    </svg>
  );
});
export default Camino;
