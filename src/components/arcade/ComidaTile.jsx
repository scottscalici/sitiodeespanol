import abuela from '../../games/comidaContraCultura/assets/abuela-toss.svg';
import cadejo from '../../games/comidaContraCultura/assets/cadejo.svg';
import chancla from '../../games/comidaContraCultura/assets/chancla.svg';
import chupacabras from '../../games/comidaContraCultura/assets/chupacabras.svg';
import cucuy from '../../games/comidaContraCultura/assets/cucuy.svg';
import elote from '../../games/comidaContraCultura/assets/elote.svg';
import nopal from '../../games/comidaContraCultura/assets/nopal.svg';
import pow from '../../games/comidaContraCultura/assets/pow.svg';
import taco from '../../assets/arcade/taco.svg';

const INK = '#2b1608';
const FLAGS = ['#ec4899', '#facc15', '#22d3ee', '#84cc16', '#fb923c'];

// Point at the tile: Abuela lets go of La Chancla, and it lands.
const CSS = `
.comida-tile * { transform-box: fill-box; transform-origin: center; }
.comida-pow { opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  .group:hover .comida-chancla { animation: comida-throw .55s .15s ease-in both; }
  .group:hover .comida-pow { animation: comida-pow .7s .68s ease-out both; }
  .group:hover .comida-monster { transform-origin: 70% 100%; animation: comida-hit .8s .68s ease-out both; }
}
@keyframes comida-throw { 45% { transform: translate(52px, -22px) rotate(420deg); } 96% { opacity: 1; } 100% { transform: translate(104px, 32px) rotate(860deg); opacity: 0; } }
@keyframes comida-pow { from { transform: scale(.2); opacity: 1; } 35% { transform: scale(1.15); } 75% { transform: scale(1); opacity: 1; } to { opacity: 0; } }
@keyframes comida-hit { 25% { transform: translate(9px, 0) rotate(16deg); } 60% { transform: translate(9px, 0) rotate(12deg); } }
`;

// El Recreo's picture for Comida con Cultura, with the game's own characters.
// The viewBox is the story itself and always fits; the street and sky around it
// are drawn past its edges, for whatever shape the tile has.
export default function ComidaTile() {
  return (
    <svg role="img" aria-label="Un taco con capa y Abuela con su chancla defienden la casa del chupacabras" viewBox="206 0 296 200" className="comida-tile h-full w-full overflow-visible">
      <style>{CSS}</style>
      <defs>
        <linearGradient id="comida-sky" x2="0" y2="1">
          <stop stopColor="#1e1b4b" />
          <stop offset=".55" stopColor="#6b21a8" />
          <stop offset=".85" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <rect x="-60" y="-140" width="860" height="142" fill="#1e1b4b" />
      <rect x="-60" width="860" height="200" fill="url(#comida-sky)" />
      <circle cx="446" cy="84" r="50" fill="#fff3c4" />
      <circle cx="430" cy="66" r="7" fill="#f3dc9a" />
      <circle cx="464" cy="58" r="5" fill="#f3dc9a" />
      <path d="M330 168Q400 130 470 150T600 138T800 150V200H330Z" fill="#3b1552" />
      <image href={cucuy} x="506" y="66" width="92" height="92" />
      <image href={cadejo} x="608" y="76" width="92" height="92" />

      {/* Abuela, behind her patio wall */}
      <image href={abuela} x="232" y="32" width="88" height="88" />
      <image className="comida-chancla" href={chancla} x="284" y="28" width="50" height="50" />
      <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <path d="M-70 116H338V175H-70Z" fill="#ea7a3b" />
        <path d="M-70 104H344V120H-70Z" fill="#b8421f" />
        {Array.from({ length: 23 }, (_, i) => <path key={i} d={`M${i * 18 - 60} 104V120`} />)}
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={`M${26 + i * 40} 134l9 9l-9 9l-9 -9Z`} fill={i % 2 ? '#22d3ee' : '#fde047'} strokeWidth="2" />
        ))}
      </g>

      <path d="M-70 166H800V340H-70Z" fill="#8a4b2a" stroke={INK} strokeWidth="3" />
      <path d="M20 184h26M120 192h30M210 186h18M350 190h30M500 186h24M590 193h30M668 184h22M230 214h34M330 226h28M440 212h30" stroke="#5c2f18" strokeWidth="4" strokeLinecap="round" />
      <image href={nopal} x="18" y="92" width="92" height="92" />
      <image href={elote} x="110" y="96" width="84" height="84" />

      <image className="comida-monster" href={chupacabras} x="382" y="72" width="118" height="118" />
      <image href={taco} x="186.500" y="82" width="157.500" height="112" />
      {[[350, 128, -12], [368, 122, 14]].map(([x, y, turn]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <path d="M-7 1C-7 -6 7 -6 7 1C7 6 2 5 0 3C-2 5 -7 6 -7 1Z" fill="#7c3f1d" stroke={INK} strokeWidth="2.500" />
        </g>
      ))}
      <image className="comida-pow" href={pow} x="374" y="60" width="78" height="78" />

      {/* Papel picado */}
      <path d="M-70 -4Q180 10 360 0T800 -4" fill="none" stroke={INK} strokeWidth="2.500" />
      {Array.from({ length: 25 }, (_, i) => (
        <g key={i} transform={`translate(${i * 35 - 58} ${i % 2 ? 1 : 2})`}>
          <path fillRule="evenodd" d="M0 0H30V20l-5 5l-5 -5l-5 5l-5 -5l-5 5l-5 -5ZM15 5l6 6l-6 6l-6 -6ZM4 4h4v4h-4ZM22 4h4v4h-4Z" fill={FLAGS[i % 5]} />
        </g>
      ))}
    </svg>
  );
}
