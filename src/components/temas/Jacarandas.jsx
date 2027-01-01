import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// Mexico City in purple, and six pots to water: each grows a country's national flower.
const ring = (count, draw, from = 0) => Array.from({ length: count }, (_, i) => <g key={i} transform={`rotate(${from + (360 / count) * i})`}>{draw(i)}</g>);
const FLORES = [
  { n: 'La orquídea', de: 'Colombia.', texto: 'Hay más de cuatro mil tipos en el país.', maceta: '#e5397f', Flor: () => <>{ring(3, () => <path d="M0 0c-9-12-8-26 0-34 8 8 9 22 0 34Z" fill="#d9a6ee" />)}<path d="M0 0c-26 4-36-12-30-22C-16-28-4-18 0 0ZM0 0c26 4 36-12 30-22C16-28 4-18 0 0Z" fill="#c07fe0" /><path d="M-10 2q10-8 20 0 6 16-10 24-16-8-10-24Z" fill="#8e2f9e" /><path d="M-4 6q4-4 8 0 2 6-4 9-6-3-4-9Z" fill="#f7d14a" /></> },
  { n: 'La cantuta', de: 'Perú y Bolivia.', texto: 'Dos países, una sola flor.', maceta: '#f0a91f', Flor: () => <>{[[-16, 14], [0, -2], [16, 12]].map(([x, turn], i) => <g key={x} transform={`translate(${x} -10) rotate(${-turn})`}><path d="M-5-18h10l5 34H-10Z" fill={i === 1 ? '#f7c52b' : '#d6252e'} /><path d="M-10 16-16 26l10-4 6 8 6-8 10 4-6-10Z" fill={i === 1 ? '#d6252e' : '#e84f5a'} /></g>)}<path d="M-24-30q24-14 48 0" stroke="#3f9d57" strokeWidth="5" fill="none" strokeLinecap="round" /></> },
  { n: 'El copihue', de: 'Chile.', texto: 'Parece una campana y crece en los bosques del sur.', maceta: '#2f7fd0', Flor: () => <><path d="M-2-36q20 2 22 16" stroke="#3f9d57" strokeWidth="4" fill="none" /><path d="M-16-22Q0-38 16-22l8 42-12-6-12 14-12-14-12 6Z" fill="#c8163a" /><path d="M-5-28q5-4 10 0l5 44-10 10-10-10Z" fill="#e8385a" /><path d="M0 20v10" stroke="#f7d14a" strokeWidth="5" strokeLinecap="round" /></> },
  { n: 'La dalia', de: 'México.', texto: 'Los aztecas ya la cultivaban.', maceta: '#1f9e8f', Flor: () => <>{ring(14, () => <path d="M0 0c-7-12-6-26 0-34 6 8 7 22 0 34Z" fill="#e5397f" />)}{ring(11, () => <path d="M0 0c-6-9-5-18 0-25 5 7 6 16 0 25Z" fill="#ff7fb0" />, 12)}{ring(8, () => <path d="M0 0c-4-6-4-12 0-16 4 4 4 10 0 16Z" fill="#ffb3d1" />, 4)}<circle r="6" fill="#f7c52b" /></> },
  { n: 'El ceibo', de: 'Argentina y Uruguay.', texto: 'Es la flor de un árbol, roja como un semáforo.', maceta: '#7a3fb0', Flor: () => <>{[[-18, 8, -30], [18, 6, 30], [0, -16, 0], [-8, 20, -14], [12, 22, 16]].map(([x, y, turn]) => <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}><path d="M0 6c-16 0-18-18-8-28C4-26 14-12 0 6Z" fill="#d6252e" /><path d="M0 6c-6-6-6-16-2-24" stroke="#ff8a7a" strokeWidth="2.500" fill="none" /></g>)}</> },
  { n: 'La flor de maga', de: 'Puerto Rico.', texto: 'Es prima del hibisco, pero la maga es un árbol.', maceta: '#e8502f', Flor: () => <>{ring(5, () => <><path d="M0 0c-20-10-20-32-4-35 8-1 24 10 4 35Z" fill="#e0264f" /><path d="M0-4-3-26" stroke="#8f0f30" strokeWidth="2" /></>)}<path d="M0 0 14-20" stroke="#f7d14a" strokeWidth="5" strokeLinecap="round" /><circle cx="14" cy="-20" r="5" fill="#f7c52b" /></> },
];

const Arbol = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-7 0q5-50-4-78l-28-32M-8-60q20-20 32-48M0-76q0-20-2-40" fill="none" stroke="#5a4038" strokeWidth="11" strokeLinecap="round" />
    {[[-44, -122, 34], [-8, -146, 44], [36, -124, 36], [-66, -98, 24], [62, -100, 24], [6, -108, 34]].map(([cx, cy, r], i) => <circle key={cx} cx={cx} cy={cy} r={r} fill={['#8f6fd6', '#a98be8', '#9a7ce0'][i % 3]} />)}
    {Array.from({ length: 18 }, (_, i) => <circle key={i} cx={-62 + ((i * 41) % 126)} cy={-164 + ((i * 29) % 78)} r="6" fill="#cdb9fa" opacity=".8" />)}
    <ellipse cy="4" rx="66" ry="9" fill="#a98be8" opacity=".7" />
  </g>
);

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#5a6fc4, #98b6ee 44%, #dccdf6 78%, #f7e3ee)" adorno={{ tipo: 'papel', colores: ['#a98be8', '#ffffff', '#f2a7c8', '#8fd0c0'] }} copos={COPOS.jacarandas}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[42vh]">
        <path d="M0 250V150h60v-34h50v34h60v-60h46v60h70v-26h60v26h500v-50h56v50h60v-28h66v28h60V96h44v54h68v100Z" fill="#8a93cf" opacity=".5" />
        <g transform="translate(-462 0)"><path d="M588 250V96h24v154Z" fill="#e9dfc8" /><path d="M576 250v-34h48v34Z" fill="#d6c7a8" /><path d="M600 96c-20-4-22-12-8-20-4-8 2-18 8-22 6 6 10 14 8 22 14 8 12 16-8 20Z" fill="#f0c04a" /></g>
        <path d="M0 246h1200v34H0Z" fill="#b7a5c9" /><path d="M0 246h1200v7H0Z" fill="#e8dcf0" />
        {[[40, 254, 1], [250, 250, 0.8], [960, 250, 0.85], [1110, 256, 1.15], [420, 248, 0.6], [780, 248, 0.6]].map(([x, y, s]) => <Arbol key={x} x={x} y={y} s={s} />)}
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  const f = FLORES[now];
  return (
    <Tira
      titulo="Un jardín de seis países"
      dice={f ? { key: now, inicio: `${f.n}, de ${f.de}`, texto: f.texto } : { key: 'x', texto: 'Ahora la Ciudad de México está morada: florecen las jacarandas. Riega las macetas. ¿Qué flor crece en cada una?' }}
      fondo="linear-gradient(#4b3a94, #7a5fc0 60%, #a87fc8)"
    >
      <div className="mt-1 grid grid-cols-3 sm:grid-cols-6 gap-y-4 w-full">
        {FLORES.map(({ n, maceta, Flor }, i) => {
          const grown = seen.includes(i);
          return (
            <div key={n} className="border-b-8 border-[#8a5f46] px-1 flex justify-center"><button type="button" aria-label={grown ? n : `Maceta ${i + 1}`} onClick={(e) => { if (!grown) confetiDesde(e.currentTarget, { shape: 'petalo', count: 16, colors: ['#cdb9fa', '#a98be8', '#ffffff'] }); open(i); }} className="tm-cosa block min-h-11 w-full max-w-28 rounded-xl">
              <svg viewBox="-50 -44 100 142" aria-hidden="true" className="w-full h-auto max-h-36">
                {grown ? <><path d="M0 62Q-4 36 0 6" stroke="#3f9d57" strokeWidth="6" fill="none" /><path d="M-2 44c-18 2-26-8-28-16 14-2 26 2 28 16ZM0 52c18 0 26-10 27-18-14-1-26 4-27 18Z" fill="#57b36a" /><g className={now === i ? 'tm-salta' : ''}><Flor /></g></> : <path d="M0 62V48M0 52c-10 0-12-6-12-11 8 0 12 4 12 11ZM0 50c9-1 11-6 11-11-7 0-11 4-11 11Z" stroke="#3f9d57" strokeWidth="3" fill="#8bd67f" />}
                <path d="M-26 62h52l-7 34h-38Z" fill={maceta} /><path d="M-30 56h60v12h-60Z" fill={maceta} /><path d="M-30 56h60v12h-60Z" fill="#fff" opacity=".25" /><path d="M-22 80l7-6 7 6 7-6 7 6 7-6 7 6" fill="none" stroke="#fff" strokeWidth="3" opacity=".75" />
              </svg>
            </button></div>
          );
        })}
      </div>
      {seen.length === FLORES.length && <Boton onClick={clear} className="mt-5 self-start bg-white text-[#4b3a94]">Plantar otra vez</Boton>}
    </Tira>
  );
}
