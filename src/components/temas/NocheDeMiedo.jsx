import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// A house with six windows, and somebody from a legend behind each. Drawn in a window 100
// wide and 110 tall.
const Llorona = () => <><path d="M14 110q-4-70 14-88Q50 0 72 22q18 18 14 88Z" fill="#dfe9f2" /><path d="M30 110q-6-54 6-70 14-16 28 0 12 16 6 70Z" fill="#1c1426" /><ellipse cx="50" cy="54" rx="15" ry="19" fill="#e9f1f5" /><ellipse cx="44" cy="52" rx="4" ry="5.500" fill="#1c1426" /><ellipse cx="56" cy="52" rx="4" ry="5.500" fill="#1c1426" /><path d="M44 59v13M56 59v15" stroke="#6ec1ea" strokeWidth="3.500" strokeLinecap="round" /><ellipse cx="50" cy="66" rx="4" ry="5" fill="#1c1426" /><path d="M20 110q0-20 12-26M80 110q0-20-12-26" stroke="#b9cbd9" strokeWidth="3" fill="none" /></>;
const Chupacabras = () => <><path d="M50 18l-8-16-4 18-12-10 2 20-14-2 8 16ZM50 18l8-16 4 18 12-10-2 20 14-2-8 16Z" fill="#3c6b4c" /><path d="M50 16c26 0 36 20 34 42-2 24-18 34-34 34S18 82 16 58c-2-22 8-42 34-42Z" fill="#5c9a6a" /><path d="M24 50q6-16 22-4-2 18-14 16-8-2-8-12ZM76 50q-6-16-22-4 2 18 14 16 8-2 8-12Z" fill="#e5262e" /><path d="M36 46v14M64 46v14" stroke="#2a0509" strokeWidth="4" strokeLinecap="round" /><path d="M36 74q14-8 28 0-4 10-14 10t-14-10Z" fill="#1c2a1e" /><path d="M41 73l3 14 4-13ZM59 73l-3 14-4-13Z" fill="#fff" /><path d="M24 110q2-18 12-22h28q10 4 12 22Z" fill="#4a8258" /></>;
const Silbon = () => <><path d="M6 110q2-34 26-34 18 4 16 34Z" fill="#a8895c" /><path d="M14 92l16-6M18 100l14-2" stroke="#fff3dc" strokeWidth="6" strokeLinecap="round" /><path d="M36 110q0-36 20-36t24 36Z" fill="#3a2a3c" /><ellipse cx="60" cy="48" rx="15" ry="26" fill="#d9c9b0" /><path d="M28 30q32-14 64 0-32 10-64 0Z" fill="#8a6a34" /><path d="M44 27q0-22 16-22t16 22q-16 6-32 0Z" fill="#a8843f" /><path d="M44 24q16 6 32 0v5q-16 6-32 0Z" fill="#5c1a1a" /><circle cx="54" cy="44" r="3.500" fill="#1c1426" /><circle cx="67" cy="44" r="3.500" fill="#1c1426" /><circle cx="60" cy="61" r="5" fill="#1c1426" /><path d="M72 58q8-4 8-10M82 58q6 0 8-6" stroke="#fff" strokeWidth="2.500" fill="none" strokeLinecap="round" opacity=".7" /></>;
const Cucuy = () => <><path d="M30 34Q16 24 18 4q14 6 20 22ZM70 34Q84 24 82 4 68 10 62 26Z" fill="#c9b79c" /><path d="M50 22c28 0 38 24 38 48v40H12V70c0-24 10-48 38-48Z" fill="#2a1836" /><path d="M26 52q12-10 20 4-4 10-12 8t-8-12ZM74 52q-12-10-20 4 4 10 12 8t8-12Z" fill="#ffd23c" /><circle cx="37" cy="57" r="3.500" fill="#2a1836" /><circle cx="63" cy="57" r="3.500" fill="#2a1836" /><path d="M28 78q22 14 44 0-4 16-22 16T28 78Z" fill="#6b1030" /><path d="M32 80l4 8 4-6 5 8 5-8 5 8 5-8 4 6 4-8" fill="#fff" /></>;
const Ciguapa = () => <><path d="M14 110Q2 40 30 20q20-16 40 0 28 20 16 90Z" fill="#241038" /><path d="M34 110q0-22 16-22t16 22Z" fill="#7a4a8c" /><ellipse cx="50" cy="56" rx="17" ry="20" fill="#8c7bb8" /><path d="M32 52q4-26 18-26t18 26q-8-14-18-14t-18 14Z" fill="#241038" /><ellipse cx="43" cy="56" rx="4.500" ry="3.500" fill="#fff" /><ellipse cx="57" cy="56" rx="4.500" ry="3.500" fill="#fff" /><circle cx="43" cy="56" r="2.200" fill="#241038" /><circle cx="57" cy="56" r="2.200" fill="#241038" /><path d="M45 67q5 4 10 0" stroke="#3a1c4c" strokeWidth="2.500" fill="none" strokeLinecap="round" /><path d="M22 100q8-40 4-60M78 100q-8-40-4-60" stroke="#46286a" strokeWidth="3" fill="none" /></>;
const Cadejo = () => <><path d="M24 42 16 8l22 18ZM76 42 84 8 62 26Z" fill="#17101c" /><path d="M50 22c24 0 32 16 32 32 0 18-10 24-16 38-4 10-28 10-32 0-6-14-16-20-16-38 0-16 8-32 32-32Z" fill="#211629" /><path d="M36 64q14-10 28 0 2 22-14 26-16-4-14-26Z" fill="#392a44" /><ellipse cx="50" cy="66" rx="8" ry="5.500" fill="#0c0710" /><path d="M50 72v8M40 82q10 8 20 0" stroke="#0c0710" strokeWidth="2.500" fill="none" /><path d="M42 83l3 8 3-6ZM58 83l-3 8-3-6Z" fill="#fff" /><path d="M26 48q10-6 16 4-10 6-16-4ZM74 48q-10-6-16 4 10 6 16-4Z" fill="#ff3a2a" /><circle cx="34" cy="50" r="10" fill="#ff3a2a" opacity=".22" /><circle cx="66" cy="50" r="10" fill="#ff3a2a" opacity=".22" /><path d="M18 110q2-16 20-16h24q18 0 20 16Z" fill="#17101c" /><path d="M30 98h40" stroke="#c9d3da" strokeWidth="5" strokeDasharray="7 4" /></>;

const VECINOS = [
  { n: 'La Llorona', de: 'México.', texto: 'Busca a sus hijos cerca del río. Si la oyes lejos, está cerca.', Quien: Llorona },
  { n: 'El Chupacabras', de: 'Puerto Rico.', texto: 'Solo le interesan las cabras. Seguramente.', Quien: Chupacabras },
  { n: 'El Silbón', de: 'Venezuela y Colombia.', texto: 'Silba de noche y cuenta los huesos de su saco.', Quien: Silbon },
  { n: 'El Cucuy', de: 'muchos países.', texto: 'Viene por los que no duermen. Y por los que no entregan la tarea.', Quien: Cucuy },
  { n: 'La Ciguapa', de: 'República Dominicana.', texto: 'Tiene los pies al revés. Si sigues sus huellas, te alejas de ella.', Quien: Ciguapa },
  { n: 'El Cadejo', de: 'Centroamérica.', texto: 'Hay uno blanco que te cuida en el camino. Este es el negro.', Quien: Cadejo },
];

const Ventana = ({ open, children }) => (
  <svg viewBox="-16 -12 132 142" aria-hidden="true" className="w-full h-full">
    <path d="M-10 122V30Q-10-8 50-8t60 38v92Z" fill="#6a4a7c" /><path d="M0 112V32Q0 2 50 2t50 30v80Z" fill={open ? '#f29a2c' : '#120a1e'} />
    {open
      ? <><circle cx="50" cy="56" r="50" fill="#ffd25a" opacity=".5" /><g className="tm-dice">{children}</g><path d="M0 32Q-10 40-14 112l14 0ZM100 32q10 8 14 80h-14Z" fill="#3a2450" /></>
      : <><path d="M0 112V32Q0 2 49 2v110ZM51 2q49 0 49 30v80H51Z" fill="#3a2450" /><path d="M8 40h34M8 54h34M8 68h34M8 82h34M8 96h34M58 40h34M58 54h34M58 68h34M58 82h34M58 96h34" stroke="#24153a" strokeWidth="5" /><path d="M36 22q2-4 5 0M59 22q2-4 5 0" stroke="#ffd25a" strokeWidth="3" fill="none" strokeLinecap="round" className="nm-ojos" /></>}
    <path d="M-14 112h128v11H-14Z" fill="#8a6a9c" />
  </svg>
);

const Arbol = ({ x, y, s = 1, flip = 1 }) => <g transform={`translate(${x} ${y}) scale(${s * flip} ${s})`} fill="none" stroke="#150a22" strokeLinecap="round"><path d="M0 0q10-60-4-120" strokeWidth="18" /><path d="M-2-70q-32-10-44-46M0-92q26-10 40-40M-4-118q-22-16-24-44M-3-118q16-16 14-42M-30-90q-18 2-30-6M26-112q16 4 26-4" strokeWidth="8" /></g>;
const Calabaza = ({ x, y, s = 1 }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-3-44q0-12 9-14" stroke="#3f7a3a" strokeWidth="6" fill="none" strokeLinecap="round" /><ellipse cx="-17" cy="-20" rx="18" ry="22" fill="#e0641a" /><ellipse cx="17" cy="-20" rx="18" ry="22" fill="#e0641a" /><ellipse cy="-21" rx="18" ry="24" fill="#f58a1f" /><path d="M-18-26l9-9 5 10ZM18-26l-9-9-5 10ZM-22-14q22 10 44 0-4 13-22 13T-22-14Z" fill="#ffe08a" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#0c0518, #2b0d4a 46%, #6a1f5c 78%, #c9541f)" adorno={{ tipo: 'calabazas' }} copos={COPOS.halloween}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[46vh]">
        <circle cx="1080" cy="72" r="62" fill="#fff0c0" /><circle cx="1060" cy="56" r="10" fill="#eed59a" /><circle cx="1098" cy="90" r="14" fill="#eed59a" /><circle cx="1094" cy="48" r="6" fill="#eed59a" />
        <path d="M1046 78q10-14 20-2 4-8 8 0 10-12 20 2-10-4-14 4-5-6-10 2-5-8-10-2-4-8-14-4Z" fill="#150a22" />
        <path d="M0 280v-62q200-46 460-14t420-10 320-14v100Z" fill="#250f3c" />
        {[[60, 224, 1], [146, 232, 0.8], [1060, 222, 1], [1160, 230, 0.85]].map(([x, y, s], i) => <g key={x} transform={`translate(${x} ${y}) scale(${s}) rotate(${i % 2 ? 6 : -5})`}><path d="M-22 6v-44a22 22 0 0 1 44 0V6Z" fill="#5a4468" /><path d="M-10-34h20M-8-24h16" stroke="#3a2450" strokeWidth="4" strokeLinecap="round" /></g>)}
        <Arbol x={104} y={238} s={1.05} /><Arbol x={1146} y={240} s={0.95} flip={-1} />
        <path d="M0 280v-36q320-26 680-4t520-12v52Z" fill="#150a22" />
        <Calabaza x={40} y={268} /><Calabaza x={176} y={272} s={0.7} /><Calabaza x={1040} y={272} s={0.8} /><Calabaza x={1100} y={268} s={1.05} />
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  const v = VECINOS[now];
  return (
    <Tira
      titulo="¿Quién vive aquí?"
      dice={v ? { key: now, inicio: `${v.n}, de ${v.de}`, texto: v.texto } : { key: 'x', texto: 'Una casa, seis ventanas y seis leyendas. Toca una ventana. Con cuidado.' }}
      fondo="linear-gradient(#180a2c, #3c1a52)"
      arte={<><style>{'@media (prefers-reduced-motion: no-preference) { .nm-ojos { animation: nm-ojos 5s step-end infinite; } button:nth-child(2n) .nm-ojos { animation-delay: -2.2s; } button:nth-child(3n) .nm-ojos { animation-delay: -3.7s; } } @keyframes nm-ojos { 0%, 100% { opacity: 1; } 42% { opacity: 0; } 62% { opacity: 1; } 66% { opacity: 0; } 70% { opacity: 1; } }'}</style>
        <svg aria-hidden="true" className="absolute inset-0 w-full h-full"><defs><pattern id="tablas" width="200" height="26" patternUnits="userSpaceOnUse"><path d="M0 25h200M70 0v25" stroke="#0c0518" strokeWidth="2" opacity=".5" /></pattern></defs><rect width="100%" height="100%" fill="url(#tablas)" /></svg></>}
    >
      <div className="mt-2 grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-4 w-full">
        {VECINOS.map(({ n, Quien }, i) => (
          <button key={n} type="button" aria-label={seen.includes(i) ? n : `Ventana ${i + 1}`} onClick={(e) => { if (!seen.includes(i)) confetiDesde(e.currentTarget, { shape: 'murcielago', count: 9, size: 16, force: 1.1, colors: ['#0c0518', '#2b0d4a', '#f58a1f'] }); open(i); }} className={`tm-cosa rounded-xl ${now === i ? 'tm-salta' : ''}`}><Ventana open={seen.includes(i)}><Quien /></Ventana></button>
        ))}
      </div>
      {seen.length === VECINOS.length && <Boton onClick={clear} className="mt-3 self-start bg-[#f58a1f] text-[#180a2c]">Cerrar las ventanas</Boton>}
    </Tira>
  );
}
