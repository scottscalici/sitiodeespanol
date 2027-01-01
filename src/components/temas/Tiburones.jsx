import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// A pink sea with very polite sharks.
const tiburon = (lomo, extra) => function Arte() { return <><path d="M40-2 54-18q0 16-4 20 6 8 4 18L38 6Z" fill={lomo} /><path d="M-52 2q24-26 56-22 24 2 38 20-14 20-42 22-34 2-52-20Z" fill={lomo} /><path d="M-50 4q22 8 40 6 24-2 46-8-14 16-38 18-32 0-48-16Z" fill="#fff" /><path d="M-4-20Q4-42 16-42 12-28 20-17Z" fill={lomo} /><path d="M-6 12q2 18 14 22 0-14 6-22Z" fill={lomo} /><path d="M-44 7q10 7 22 4" stroke="#7a2a50" strokeWidth="2.400" fill="none" strokeLinecap="round" /><path d="M-40 9l3 5 3-4 3 5 3-5" fill="#fff" stroke="#7a2a50" strokeWidth="1" /><circle cx="-28" cy="-4" r="4" fill="#fff" /><circle cx="-28" cy="-4" r="2.200" fill="#22182c" /><path d="M-10-3q-4 6 0 12M-4-4q-4 6 0 13M2-5q-4 7 0 13" stroke="#fff" strokeOpacity=".6" strokeWidth="2.200" fill="none" strokeLinecap="round" />{extra}</>; };
const SABIOS = [
  { n: 'El abuelo', inicio: 'Son más viejos que los árboles.', texto: 'Hay tiburones desde hace más de cuatrocientos millones de años.', Arte: tiburon('#8a6ab5', <path d="M-36-12q8-8 16-4" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />) },
  { n: 'El tiburón ballena', inicio: 'El tiburón ballena, México.', texto: 'Mide como un autobús y come plancton. Cada año visita Holbox.', Arte: tiburon('#4a7fb5', <>{[[0, -12], [10, -8], [20, -10], [28, -4], [6, -16], [-16, -14]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.200" fill="#fff" />)}</>) },
  { n: 'El martillo', inicio: 'El tiburón martillo, Colombia.', texto: 'En la isla de Malpelo nadan cientos de ellos juntos.', Arte: () => <><path d="M40-2 54-18q0 16-4 20 6 8 4 18L38 6Z" fill="#f0a06a" /><path d="M-34-2Q-10-20 10-18q22 2 32 18-12 18-34 18Q-16 16-34 6Z" fill="#f0a06a" /><path d="M-30 6q30 6 68-4-12 14-32 15-22-1-36-11Z" fill="#fff" /><path d="M0-17q6-22 16-22-2 14 6 24Z" fill="#f0a06a" /><path d="M-46-28q12-2 12 8v42q0 10-12 8-6-2-4-10 4-8 4-19t-4-19q-2-8 4-10Z" fill="#d9824a" /><circle cx="-43" cy="-22" r="3.200" fill="#fff" /><circle cx="-43" cy="24" r="3.200" fill="#fff" /><circle cx="-43" cy="-22" r="1.600" fill="#111" /><circle cx="-43" cy="24" r="1.600" fill="#111" /></> },
  { n: 'Sin huesos', inicio: 'No tienen ni un hueso.', texto: 'Su esqueleto es de cartílago, como tus orejas.', Arte: tiburon('#5a8f9c') },
  { n: 'El dentista', inicio: 'Pierden miles de dientes', texto: 'durante su vida, y siempre les sale otro. Su dentista está tranquilo.', Arte: tiburon('#b56a8f', <g transform="rotate(-12 -40 24)"><path d="M-54 22h44v7h-44Z" fill="#37c9b5" /><path d="M-54 14h15v8h-15Z" fill="#fff" /><path d="M-51 14v8M-47 14v8M-43 14v8" stroke="#9fd8e8" strokeWidth="1.600" /></g>) },
];

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#ffc7d9, #ff9fc0 36%, #e0679c 70%, #a33a78)" adorno={{ tipo: 'corazones', colores: ['#ff6fa3', '#ffffff', '#e0407c', '#ffd1e0'] }} copos={COPOS.tiburones}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[48vh]">
        {[[0, 150, '#f07fae'], [30, 190, '#d9588f'], [60, 232, '#b8407c']].map(([dx, y, c]) => <path key={y} d={`M${-60 + dx} ${y}q50-26 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0v200H-60Z`} fill={c} />)}
        {[[70, 156, 1], [160, 198, 0.75], [1130, 152, 1.05], [1044, 200, 0.8]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M-30 0Q-8-50 22-52 8-26 24 0Z" fill="#6a2a5c" />)}
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="Tiburones muy educados"
    intro="No muerden. Hoy no. Toca uno y te cuenta algo."
    cosas={SABIOS}
    caja="-58 -46 116 86"
    rejilla="grid-cols-3 sm:grid-cols-5"
    alto="h-20 sm:h-28"
    caso=""
    rotulos={false}
    celebra={{ shape: 'corazon', colors: ['#ffffff', '#ff8fb3', '#ffd1e0'] }}
    otraColor={['#ffffff', '#a33a78']}
    fondo="linear-gradient(#c2447f, #8f2f70)"
  />
);
