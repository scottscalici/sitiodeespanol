import { useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confeti } from './confeti';

// A piñata with seven points: seven hits, and with each, how December goes somewhere else.
const GOLPES = [
  ['En México', 'la gente va de casa en casa y pide entrada cantando. Son las posadas, y duran nueve noches.'],
  ['En Colombia', 'todo empieza el 7 de diciembre: la noche de las velitas. Las calles se llenan de luces.'],
  ['En España', 'unos niños cantan los números de la lotería el 22 de diciembre. Medio país la escucha.'],
  ['En Argentina', 'hace calor. La cena es afuera, y a medianoche hay fuegos artificiales.'],
  ['En Puerto Rico', 'tus amigos llegan de noche a cantar en tu puerta. Es una parranda, y nadie avisa.'],
  ['En Venezuela', 'hay hallacas, pan de jamón y gaitas, la música de la temporada.'],
  ['¡Se rompió!', 'Siete picos, siete golpes y dulces para todos.'],
];
const PICOS = ['#e5397f', '#f7c52b', '#2fa35a', '#2f7fd0', '#f0642f', '#8e44ad', '#1f9e8f'];

const Pinata = ({ hits }) => (
  <g>
    {PICOS.map((c, i) => {
      const turn = i * (360 / 7);
      if (i < hits) return <path key={c} transform={`rotate(${turn})`} d="M-16-38l5-11 5 8 6-12 5 11 5-8 6 12Z" fill={c} />;
      return <g key={c} transform={`rotate(${turn})`}><path d="M-19-36 0-112l19 76Z" fill={c} /><path d="M-15-52H15M-11-68H11M-7-84H7" stroke="#fff" strokeWidth="5" opacity=".55" /><path d="M0-112l-7-14M0-112v-17M0-112l7-14" stroke={c} strokeWidth="4" strokeLinecap="round" /></g>;
    })}
    <circle r="46" fill="#f7c52b" /><circle r="46" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="7 6" /><circle r="35" fill="none" stroke="#e5397f" strokeWidth="9" strokeDasharray="8 5" /><circle r="23" fill="none" stroke="#2fa35a" strokeWidth="9" strokeDasharray="7 4" /><circle r="12" fill="#e5397f" />
    {hits > 2 && <path d="M-34-26l16 12-8 10 18 8" fill="none" stroke="#5c1a1a" strokeWidth="4" />}{hits > 4 && <path d="M30 32 18 14l12-8-10-14" fill="none" stroke="#5c1a1a" strokeWidth="4" />}
  </g>
);
const Dulces = () => <g>{Array.from({ length: 22 }, (_, i) => <g key={i} transform={`translate(${-190 + i * 18} ${244 - ((i * 13) % 14)}) rotate(${(i * 47) % 180})`}><path d="M-9 0l-8-6v12ZM9 0l8-6v12Z" fill={PICOS[(i + 2) % 7]} opacity=".8" /><circle r="9" fill={PICOS[i % 7]} /><path d="M-6-4Q0 2 6-4" stroke="#fff" strokeWidth="2.500" fill="none" opacity=".8" /></g>)}</g>;

const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .nv-vaiven { animation: nv-vaiven 4.5s ease-in-out infinite; transform-origin: 600px -10px; }
  .nv-golpe { animation: nv-golpe .9s ease-out; transform-origin: 600px -10px; }
}
@keyframes nv-vaiven { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
@keyframes nv-golpe { 0% { transform: rotate(0); } 18% { transform: rotate(17deg); } 50% { transform: rotate(-10deg); } 76% { transform: rotate(5deg); } 100% { transform: rotate(0); } }
`;

const Nochebuena = ({ x, y, s = 1 }) => <g transform={`translate(${x} ${y}) scale(${s})`}>{[0, 72, 144, 216, 288].map((t) => <path key={t} transform={`rotate(${t + 36})`} d="M0 0C-16-14-13-40 0-52 13-40 16-14 0 0Z" fill="#1f6b3a" />)}{[0, 60, 120, 180, 240, 300].map((t) => <path key={t} transform={`rotate(${t})`} d="M0 0C-13-12-11-32 0-42 11-32 13-12 0 0Z" fill="#d6252e" />)}{[30, 102, 174, 246, 318].map((t) => <path key={t} transform={`rotate(${t}) scale(.6)`} d="M0 0C-13-12-11-32 0-42 11-32 13-12 0 0Z" fill="#f04a4a" />)}<circle cx="-4" r="3.500" fill="#f7c52b" /><circle cx="4" cy="-2" r="3.500" fill="#f7c52b" /><circle cy="4" r="3.500" fill="#f7c52b" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#071f33, #0e4a4c 46%, #1f6b4c 74%, #c98b3c)" adorno={{ tipo: 'luces' }} copos={COPOS.navidad}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[44vh]">
        <g transform="translate(108 34)"><circle r="40" fill="#ffe9a8" opacity=".22" /><path d="M0-28 6-7 28 0 6 7 0 28-6 7-28 0-6-7Z" fill="#fff3c4" /></g>
        {/* a street of adobe houses, with paper lanterns along every roof */}
        {[[0, 120, 96, '#a8573a'], [120, 96, 130, '#c9784a'], [216, 130, 84, '#8f4a3a'], [346, 110, 116, '#b8653f'], [456, 140, 90, '#a8573a'], [596, 110, 124, '#c9784a'], [706, 150, 86, '#8f4a3a'], [856, 120, 112, '#b8653f'], [976, 104, 88, '#a8573a'], [1080, 120, 126, '#c9784a']].map(([x, w, h, c], i) => (
          <g key={x}><path d={`M${x} 262v${-h}h${w}v${h}Z`} fill={c} /><path d={`M${x - 3} ${262 - h}h${w + 6}v9h${-w - 6}Z`} fill="#fff3dc" opacity=".8" />{[0.25, 0.68].map((t) => <path key={t} d={`M${x + w * t - 9} ${262 - h + 28}h18v26h-18Z`} fill="#ffdf8f" />)}<path d={`M${x + w * 0.47 - 10} 262v-34a10 10 0 0 1 20 0v34Z`} fill={i % 2 ? '#2f7fd0' : '#1f6b3a'} />
            {Array.from({ length: Math.floor(w / 20) }, (_, n) => <g key={n} transform={`translate(${x + 11 + n * 20} ${262 - h})`}><circle cy="-6" r="11" fill="#ffc35a" opacity=".25" /><path d="M-5 0v-12H5V0Z" fill="#ffcf73" /></g>)}</g>
        ))}
        <path d="M0 260q300-12 620-3t580-5v28H0Z" fill="#f4fbff" />
        <Nochebuena x={46} y={262} s={0.9} /><Nochebuena x={112} y={272} s={0.65} /><Nochebuena x={1156} y={262} s={0.95} /><Nochebuena x={1086} y={274} s={0.62} />
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const [hits, setHits] = useState(0);
  const over = hits === GOLPES.length;
  const hit = () => {
    if (over) return;
    const last = hits === GOLPES.length - 1;
    confeti({ x: window.innerWidth < 640 ? 0.5 : 0.7, y: 0.5, count: last ? 150 : 16, shape: last ? 'lunar' : 'papel', size: last ? 15 : 10, force: last ? 1.2 : 0.8, colors: PICOS });
    setHits(hits + 1);
  };
  return (
    <Tira
      titulo="Dale, dale, dale"
      dice={hits ? { key: hits, inicio: GOLPES[hits - 1][0], texto: GOLPES[hits - 1][1] } : { key: 'x', texto: 'En México, diciembre suena así: «Dale, dale, dale, no pierdas el tino». La piñata te espera.' }}
      fondo="linear-gradient(100deg, #7a1420, #a3222a 50%, #12553c)"
      ancho="sm:max-w-[48%]"
      className="min-h-[33rem] sm:min-h-[23rem]"
      arte={<><style>{CSS}</style>
        <Paisaje h={270} className="absolute right-0 bottom-0 w-full h-72 sm:h-full sm:w-1/2">
          <radialGradient id="pinata"><stop stopColor="#ffd25a" /><stop offset="1" stopColor="#ffd25a" stopOpacity="0" /></radialGradient><circle cx="600" cy="140" r="186" fill="url(#pinata)" opacity=".35" />
          {over ? <g transform="translate(600 0)"><path d="M0-10v60" stroke="#f2d9a8" strokeWidth="4" /><path d="M0 50l-9 12M0 50l9 12M0 50v14" stroke="#e5397f" strokeWidth="5" strokeLinecap="round" /><Dulces /></g> : <g key={hits} className={hits ? 'nv-golpe' : 'nv-vaiven'}><path d="M600-20v120" stroke="#f2d9a8" strokeWidth="4" /><g transform="translate(600 140) scale(.94)"><Pinata hits={hits} /></g></g>}
        </Paisaje></>}
    >
      {over
        ? <Boton onClick={() => setHits(0)} className="relative z-10 mt-4 self-start bg-[#f7c52b] text-[#5c1018]">Colgar otra</Boton>
        : <Boton onClick={hit} className="relative z-10 mt-4 self-start bg-[#f7c52b] text-[#5c1018] text-lg! px-8!">¡Dale!</Boton>}
      {!over && <button type="button" tabIndex={-1} aria-hidden="true" onClick={hit} className="absolute right-0 bottom-0 w-full h-72 sm:h-full sm:w-1/2 cursor-pointer" />}
    </Tira>
  );
}
