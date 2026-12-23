import { memo, useId } from 'react';
import { seeded } from './seeded';

const STYLES = `
.cave-fire { animation: cave-fire 1.1s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
.cave-torchlight { animation: cave-torchlight 2.3s ease-in-out infinite alternate; }
.cave-glint { animation: cave-glint 4.2s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.chest-lid, .chest-inside, .chest-light { transition: transform .5s cubic-bezier(.2,1.5,.4,1), opacity .5s; }
.chest-seam { animation: chest-seam 1.8s ease-in-out infinite alternate; }
.chest-shaking { animation: chest-shake .32s ease-in-out infinite; }
.chest-rays { animation: chest-turn 24s linear infinite; }
.chest-prize { animation: chest-prize .8s cubic-bezier(.2,1.4,.4,1) both; }
@keyframes cave-fire { 0% { transform: scale(1,.88) skewX(-4deg); } 50% { transform: scale(.9,1.1) skewX(3deg); } 100% { transform: scale(1.06,.94) skewX(5deg); } }
@keyframes cave-torchlight { from { opacity: .62; } to { opacity: 1; } }
@keyframes cave-glint { 0%, 78%, 100% { transform: scale(0) rotate(0); } 88% { transform: scale(1) rotate(45deg); } }
@keyframes chest-seam { from { opacity: .5; } to { opacity: 1; } }
@keyframes chest-shake { 0%, 100% { transform: rotate(-2.4deg) translateX(-2px); } 50% { transform: rotate(2.4deg) translate(2px, -4px); } }
@keyframes chest-turn { to { transform: rotate(360deg); } }
@keyframes chest-prize { from { transform: translateY(70px) scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .cave-scene *, .chest-svg *, .chest-shaking, .chest-rays, .chest-prize { animation: none !important; transition: none !important; } .cave-glint { transform: scale(.8); } }
`;

const Coin = ({ x, y, tone }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cy="2.500" rx="13" ry="7" fill="#8a5a08" /><ellipse rx="13" ry="7" fill={tone} /><ellipse rx="8" ry="4" fill="none" stroke="#b87a0c" strokeWidth="1.500" />
  </g>
);
const pile = (seed, half, tall) => {
  const random = seeded(seed);
  const coins = [];
  for (let i = 0; i < 90; i++) {
    const x = (random() + random() - 1) * half;
    coins.push({ x, y: -random() * tall * (1 - Math.abs(x) / half), tone: ['#f6c22f', '#ffd95e', '#e0a21a'][i % 3] });
  }
  return coins.sort((a, b) => a.y - b.y);
};
const LEFT_PILE = pile(13, 210, 120);
const RIGHT_PILE = pile(31, 250, 150);

const Gem = ({ x, y, color, light, size = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-14-6L-7-15H7L14-6 0 14Z" fill={color} /><path d="M-7-15H7L4-6H-4Z" fill={light} /><path d="M-14-6H-4L0 14Z" fill={light} opacity=".45" />
  </g>
);
const Glint = ({ x, y, delay }) => (
  <g transform={`translate(${x} ${y})`}><path className="cave-glint" style={{ animationDelay: `${delay}s` }} d="M0-15L3-3 15 0 3 3 0 15-3 3-15 0-3-3Z" fill="#fff8d6" /></g>
);

const Torch = ({ side }) => (
  <div className="absolute top-[24%] w-24 h-40 sm:w-28" style={{ [side]: 'max(0px, calc(50% - 660px))' }}>
    <div className="cave-torchlight absolute -inset-56 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,160,60,.42) 0%, rgba(255,120,30,.16) 38%, rgba(255,110,20,0) 68%)' }} />
    <svg viewBox="0 0 100 150" className="absolute inset-0 w-full h-full">
      <path d="M43 78H57L53 140H47Z" fill="#5b3a20" /><path d="M36 66H64L58 84H42Z" fill="#3b3f4a" /><path d="M38 104H62V111H38Z" fill="#3b3f4a" />
      <path className="cave-fire" fill="#ff8a1e" d="M50 6C54 24 74 36 72 56 71 68 62 72 50 72S29 68 28 56C27 42 40 34 38 20 44 26 48 18 50 6Z" />
      <path className="cave-fire" style={{ animationDuration: '.8s' }} fill="#ffe08a" d="M50 32C53 42 62 48 61 60 60 68 56 72 50 72S40 68 39 60C39 52 46 48 50 32Z" />
    </svg>
  </div>
);

// A torchlit cave full of treasure, behind the chests.
export const TreasureCave = memo(function TreasureCave() {
  return (
    <>
      <style>{STYLES}</style>
      <div aria-hidden="true" className="cave-scene fixed inset-0 z-0 overflow-hidden pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 42%, #3a2c3f 0%, #221a2c 46%, #100c18 100%)' }}>
        <Torch side="left" />
        <Torch side="right" />
        <svg className="absolute inset-x-0 top-0 w-full h-[24%] min-h-32" viewBox="0 0 1600 220" preserveAspectRatio="none">
          <path fill="#1a1422" d="M0 0H1600V90L1560 140 1530 84 1480 170 1440 78 1390 112 1340 60 1290 150 1250 66 1180 96 1130 48 1070 126 1030 52 950 80 900 40 850 104 810 44 730 74 680 38 630 118 590 50 520 88 470 46 410 146 370 62 310 104 260 56 210 176 160 74 110 120 70 66 30 130 0 96Z" />
          <path fill="#0c0912" d="M0 0H1600V40L1550 86 1500 34 1430 104 1380 36 1300 66 1240 26 1160 76 1100 24 1010 52 940 20 860 60 790 22 700 48 640 20 560 72 500 26 420 60 350 28 280 98 220 34 150 74 90 30 40 88 0 50Z" />
        </svg>
        <svg className="absolute bottom-0 h-[230px] w-[1600px] max-w-none" style={{ left: 'calc(50% - 800px)' }} viewBox="0 0 1600 230">
          <path fill="#1a1422" d="M-400 230V150L-60 120 60 60 110 130 220 96 300 160 460 176 640 188 900 190 1120 178 1290 160 1370 82 1430 132 1520 50 1600 130 2000 150V230Z" />
        </svg>
        <svg className="absolute bottom-0 left-0 h-[150px] sm:h-[210px]" viewBox="0 0 440 210">
          <g transform="translate(150 214)">{LEFT_PILE.map((c, i) => <Coin key={i} {...c} />)}</g>
          <Gem x={92} y={150} color="#be123c" light="#fb7185" size={1.2} /><Gem x={206} y={138} color="#0369a1" light="#7dd3fc" /><Gem x={150} y={106} color="#047857" light="#6ee7b7" size={1.1} />
          <Glint x={104} y={126} delay={0} /><Glint x={238} y={168} delay={-2.1} />
        </svg>
        <svg className="absolute bottom-0 right-0 h-[150px] sm:h-[230px]" viewBox="0 0 500 230">
          <g transform="translate(320 234)">{RIGHT_PILE.map((c, i) => <Coin key={i} {...c} />)}</g>
          <Gem x={262} y={148} color="#7e22ce" light="#d8b4fe" size={1.2} /><Gem x={382} y={156} color="#be123c" light="#fb7185" /><Gem x={322} y={98} color="#0369a1" light="#7dd3fc" size={1.2} />
          <Glint x={350} y={120} delay={-1} /><Glint x={236} y={186} delay={-3.200} />
        </svg>
      </div>
    </>
  );
});

// A treasure chest. `light` is the color shining out of it and `power` (0-1)
// how strongly, so a rarer chest gives itself away before it's opened.
export function Chest({ light, power = 0.4, open = false, size = 110 }) {
  const id = useId();
  return (
    <svg aria-hidden="true" className="chest-svg block overflow-visible" width={size} height={size * 0.92} viewBox="0 0 160 147">
      <defs>
        <linearGradient id={`${id}beam`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={light} stopOpacity=".95" /><stop offset="1" stopColor={light} stopOpacity="0" /></linearGradient>
        <radialGradient id={`${id}halo`}><stop offset="0" stopColor={light} stopOpacity=".75" /><stop offset="1" stopColor={light} stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="80" cy="82" rx="98" ry="70" fill={`url(#${id}halo)`} opacity={open ? 1 : power * 0.75} />
      <ellipse cx="80" cy="140" rx="68" ry="7" fill="#000" opacity=".35" />
      <path className="chest-light" d="M26 76L-34-70H194L134 76Z" fill={`url(#${id}beam)`} style={{ opacity: open ? 1 : 0 }} />
      <g className="chest-inside" style={{ opacity: open ? 1 : 0 }}>
        <path d="M20 78V44H140V78Z" fill="#2a170c" />
        <ellipse cx="80" cy="74" rx="56" ry="16" fill={light} />
        <g fill="#ffd95e" stroke="#b87a0c"><ellipse cx="50" cy="70" rx="12" ry="7" /><ellipse cx="78" cy="64" rx="12" ry="7" /><ellipse cx="106" cy="69" rx="12" ry="7" /><ellipse cx="64" cy="75" rx="12" ry="7" /><ellipse cx="94" cy="76" rx="12" ry="7" /></g>
      </g>
      <path d="M16 74H144V132C144 137 141 140 136 140H24C19 140 16 137 16 132Z" fill="#8a4f24" />
      <path d="M16 90H144M16 107H144M16 124H144" stroke="#643616" strokeWidth="3" />
      <path d="M16 74H144V82H16Z" fill="#f0b429" /><path d="M16 74H30V140H24C19 140 16 137 16 132ZM130 74H144V132C144 137 141 140 136 140H130Z" fill="#d99a1c" />
      <g className="chest-lid" style={{ transformOrigin: '80px 74px', transform: open ? 'translateY(-34px) scaleY(.42)' : 'none' }}>
        <path d="M16 74V58C16 30 34 16 58 16H102C126 16 144 30 144 58V74Z" fill="#a4602d" />
        <path d="M18 48H142M24 33H136" stroke="#7a431c" strokeWidth="3" />
        <path d="M16 74V58C16 40 23 27 34 21V74ZM144 74V58C144 40 137 27 126 21V74Z" fill="#e0a21a" /><path d="M16 66H144V74H16Z" fill="#ffd04d" />
      </g>
      {!open && <path className="chest-seam" d="M18 74.500H142" stroke={light} strokeWidth={2 + power * 5} strokeLinecap="round" />}
      <g transform={open ? 'translate(0 8)' : undefined}>
        <path d="M67 64H93V88C93 95 87 99 80 99S67 95 67 88Z" fill="#ffd95e" stroke="#a86c0a" strokeWidth="2.500" />
        <circle cx="80" cy="79" r="4.500" fill="#4a2a0c" /><path d="M78 80H82L83.500 91H76.500Z" fill="#4a2a0c" />
      </g>
    </svg>
  );
}

// Slow beams of light turning behind a prize.
export const Rays = ({ light, power }) => (
  <div
    aria-hidden="true"
    className="chest-rays absolute left-1/2 top-1/2 w-[130vmax] h-[130vmax] -ml-[65vmax] -mt-[65vmax] pointer-events-none"
    style={{
      opacity: 0.12 + power * 0.4,
      background: `repeating-conic-gradient(${light} 0deg 7deg, transparent 7deg 24deg)`,
      WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 62%)',
      maskImage: 'radial-gradient(circle, #000 0%, transparent 62%)',
    }}
  />
);
