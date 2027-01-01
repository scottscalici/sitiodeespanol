import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// Six sports from Latin America and Spain that aren't the usual ones.
const DEPORTES = [
  { n: 'El pádel', inicio: 'El pádel, México.', texto: 'Nació en una casa de Acapulco en 1969. Hoy lo juegan millones.', Arte: () => <><g transform="rotate(28)"><path d="M0-40c20 0 26 14 24 30-2 14-12 20-18 24H-6c-6-4-16-10-18-24-2-16 4-30 24-30Z" fill="#2f7fd0" /><path d="M0-34c15 0 20 11 18 24-1 9-8 14-13 17h-10c-5-3-12-8-13-17-2-13 3-24 18-24Z" fill="#123a6b" />{[[-8, -22], [0, -22], [8, -22], [-10, -13], [0, -13], [10, -13], [-6, -4], [6, -4]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.400" fill="#fff" />)}<path d="M-5 14H5v28H-5Z" fill="#1b1330" /></g><circle cx="26" cy="22" r="11" fill="#d8f04a" /><path d="M17 16q9 4 8 15" stroke="#fff" strokeWidth="2" fill="none" /></> },
  { n: 'La cesta punta', inicio: 'La cesta punta, País Vasco.', texto: 'La pelota va a trescientos kilómetros por hora. Todos llevan casco.', Arte: () => <><path d="M-30 34Q-34-10 4-30q24-10 34 2-10-4-22 2Q-8 4-14 36Z" fill="#d9a05b" /><path d="M-26 24q10-4 16 0M-26 10q12-4 20 2M-20-4q12-2 20 6M-10-16q12 0 16 8M4-26q10 2 12 8" stroke="#8a5a2b" strokeWidth="2.500" fill="none" /><path d="M-32 30h20v14h-20Z" fill="#d6303a" /><circle cx="24" cy="-4" r="9" fill="#fff" /><path d="M34 2l10 6M32 10l8 8" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" /></> },
  { n: 'El pato', inicio: 'El pato, Argentina.', texto: 'Baloncesto a caballo, con una pelota que tiene seis asas. Hace siglos era un pato de verdad.', Arte: () => <><circle r="25" fill="#c9783c" /><path d="M-25 0h50M0-25v50M-17-18q17 14 34 0M-17 18q17-14 34 0" stroke="#7a3f1c" strokeWidth="2.500" fill="none" />{[0, 60, 120, 180, 240, 300].map((t) => <path key={t} transform={`rotate(${t})`} d="M-9-24q-3-17 9-17t9 17" fill="none" stroke="#8a4a24" strokeWidth="5.500" />)}</> },
  { n: 'El tejo', inicio: 'El tejo, Colombia.', texto: 'Tiras un disco de metal a un círculo con pólvora. Si explota, ganas puntos.', Arte: () => <><path d="M-38 36-26-34h52L38 36Z" fill="#8a5a3a" /><path d="M-31 30-21-28h42L31 30Z" fill="#a8764e" /><ellipse cy="2" rx="14" ry="12" fill="none" stroke="#c9d3da" strokeWidth="4" />{[[-14, 2], [14, 2], [0, -10]].map(([x, y]) => <path key={x} d={`M${x} ${y - 7}l6 11h-12Z`} fill="#e5397f" />)}<path d="M4 2l10-22M4 2l22-12M4 2l-12-20" stroke="#ffd25a" strokeWidth="4" strokeLinecap="round" /><ellipse cx="5" cy="5" rx="12" ry="7" fill="#5c6670" /></> },
  { n: 'La charrería', inicio: 'La charrería, México.', texto: 'Caballos, lazos y mucha elegancia. Es el deporte nacional.', Arte: () => <><path d="M-44 14Q0 38 44 14 40 34 0 36T-44 14Z" fill="#8a2338" /><path d="M-44 14Q-20 2-16 2q2-36 16-36T16 2q4 0 28 12Q0 34-44 14Z" fill="#a83048" /><path d="M-17 2q17 9 34 0v7q-17 9-34 0Z" fill="#f2c84f" /><path d="M-34 15Q0 32 34 15" stroke="#f2c84f" strokeWidth="3" strokeDasharray="5 4" fill="none" /><path d="M-6-20l6-7 6 7-6 7Z" fill="#f2c84f" /></> },
  { n: 'El ulama', inicio: 'El ulama, México.', texto: 'Tiene más de tres mil años. La pelota pesa cuatro kilos y se golpea con la cadera.', Arte: () => <><path d="M-40 40v-74h16v74Z" fill="#b59a72" /><path d="M-40-20h16M-40-4h16M-40 12h16M-40 28h16" stroke="#8a6f4a" strokeWidth="2.500" /><circle cx="-6" cy="-12" r="22" fill="none" stroke="#d9c49a" strokeWidth="11" /><circle cx="-6" cy="-12" r="22" fill="none" stroke="#a8895c" strokeWidth="2.500" strokeDasharray="6 6" /><circle cx="26" cy="22" r="15" fill="#2c2430" /><path d="M17 16q3-6 9-7" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".6" /></> },
];

const Foco = ({ x, flip = 1 }) => <g transform={`translate(${x} 250) scale(${flip} 1)`}><path d="M-5 0v-170H5V0Z" fill="#8a98a8" /><path d="M-30-206h60v40h-60Z" fill="#39424e" />{[-20, 0, 20].flatMap((cx) => [-196, -177].map((cy) => <circle key={`${cx}${cy}`} cx={cx} cy={cy} r="7.500" fill="#fff8d0" />))}<path d="M-30-206h60L190 60H-30Z" fill="#fff8d0" opacity=".1" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#0a1c3c, #1c4a7c 48%, #2f7f9c 76%, #8fd0b0)" adorno={{ tipo: 'banderines', colores: ['#e63946', '#ffffff', '#2f7fd0', '#f7c52b'] }} copos={COPOS.cancha}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[46vh]">
        <path d="M0 250V150q600-74 1200 0v100Z" fill="#26345c" /><path d="M0 176q600-74 1200 0M0 202q600-60 1200 0M0 226q600-44 1200 0" stroke="#3c4c7c" strokeWidth="3" fill="none" />
        {Array.from({ length: 150 }, (_, i) => { const x = (i * 83) % 1200; const t = (x - 600) / 600; return <circle key={i} cx={x} cy={138 + t * t * 34 + ((i * 29) % 5) * 20} r="5.500" fill={['#e63946', '#fff', '#f7c52b', '#5aa9e6', '#c98a62'][i % 5]} opacity=".75" />; })}
        <Foco x={56} /><Foco x={1144} flip={-1} />
        <path d="M0 240h1200v40H0Z" fill="#2f8a4b" />{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${i * 150} 240h75v40h-75Z`} fill="#3a9c58" />)}<path d="M0 248h1200M600 248v32" stroke="#fff" strokeWidth="4" opacity=".85" />
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="Más allá del fútbol"
    intro="Uno usa pólvora, otro usa caballos y otro tiene tres mil años. ¿Cuál jugarías tú?"
    cosas={DEPORTES}
    caja="-50 -48 100 96"
    otraColor={['#f7c52b', '#0a1c3c']}
    fondo="linear-gradient(100deg, #12264c, #1f4a80 55%, #a82a3a)"
  />
);
