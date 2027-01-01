import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// Eight leaves, and under each, a way to say thank you (or to answer it).
const HOJA = 'M0 42c-2-12-2-16-2-22-10 8-22 8-28 4 4-2 6-5 7-8-12 0-20-8-22-16 5 2 9 1 12-1-9-8-10-20-6-28 3 5 7 8 11 9-1-12 6-22 14-26 0 5 3 9 6 11 2-8 5-13 8-17 3 4 6 9 8 17 3-2 6-6 6-11 8 4 15 14 14 26 4-1 8-4 11-9 4 8 3 20-6 28 3 2 7 3 12 1-2 8-10 16-22 16 1 3 3 6 7 8-6 4-18 4-28-4 0 6 0 10-2 22Z';
const COLORES = ['#d9542c', '#e8902c', '#c93a2c', '#f0b03c', '#b5432c', '#e07a2c', '#d99a2c', '#a8382c'];
const maple = (color) => function Arte() { return <><path d={HOJA} fill={color} transform="translate(0 2)" /><path d="M0 42V-34M0 14-24 0M0 14 24 0M0-6-16-22M0-6 16-22" stroke="#fff" strokeOpacity=".45" strokeWidth="2.200" fill="none" /></>; };
const MANERAS = [
  ['¡Muchísimas gracias!', 'Más que muchas. Para el que te prestó un cargador.'],
  ['¡Mil gracias!', 'Cuando una no es suficiente.'],
  ['¡Un millón de gracias!', 'Cuando mil tampoco.'],
  ['¡Qué amable!', 'Para quien te abre la puerta.'],
  ['Te lo agradezco.', 'Serio y elegante. Úsalo con tus abuelos.'],
  ['¡Te debo una!', 'Cuidado: la gente lo recuerda.'],
  ['De nada.', 'La respuesta de siempre.'],
  ['No hay de qué.', 'La respuesta de una persona muy tranquila.'],
].map(([n, texto], i) => ({ n, inicio: `«${n}»`, texto, Arte: maple(COLORES[i]) }));

const Arbol = ({ x, y, s = 1, c }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-10 0q6-50-2-84l-26-26M-2-70l26-34M-2-60q2-30 0-60" fill="none" stroke="#5c3a28" strokeWidth="14" strokeLinecap="round" />{[[-44, -120, 36], [-6, -150, 44], [40, -122, 38], [0, -112, 36]].map(([cx, cy, r], i) => <circle key={cx} cx={cx} cy={cy} r={r} fill={c[i % 2]} />)}</g>;
const Calabaza = ({ x, y, s = 1 }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-2-40q0-12 10-14" stroke="#5c7a3a" strokeWidth="6" fill="none" strokeLinecap="round" /><ellipse cx="-18" cy="-18" rx="18" ry="20" fill="#d9641c" /><ellipse cx="18" cy="-18" rx="18" ry="20" fill="#d9641c" /><ellipse cy="-19" rx="17" ry="22" fill="#f0852c" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#3a2038, #8a3a34 44%, #dd8a3c 76%, #ffd98f)" adorno={{ tipo: 'hojas' }} copos={COPOS.gracias}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[44vh]">
        <circle cx="1000" cy="140" r="56" fill="#fff0c0" opacity=".85" />
        <path d="M0 280v-84q220-50 480-14t440-8 280-20v126Z" fill="#a85a2c" opacity=".7" /><path d="M0 280v-52q300-34 620-4t580-16v72Z" fill="#8a4a24" />
        {[60, 90, 120, 150].map((y) => <path key={y} d={`M0 ${y + 120}q300-22 620-2t580-10`} stroke="#c9853c" strokeWidth="4" fill="none" opacity=".5" />)}
        <Arbol x={64} y={250} s={1.1} c={['#d9542c', '#e8902c']} /><Arbol x={190} y={246} s={0.75} c={['#e8902c', '#f0b03c']} /><Arbol x={1140} y={250} s={1.15} c={['#c93a2c', '#d9642c']} /><Arbol x={1020} y={246} s={0.7} c={['#f0b03c', '#e8902c']} />
        <Calabaza x={130} y={270} /><Calabaza x={176} y={274} s={0.7} /><Calabaza x={1072} y={270} s={0.95} />
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="Ocho hojas de gracias"
    intro="Con «gracias» ya eres una persona educada. Con estas, además, suenas muy bien. Toca las hojas."
    cosas={MANERAS}
    caja="-46 -50 92 98"
    rejilla="grid-cols-4 lg:grid-cols-8"
    alto="h-16 sm:h-24"
    caso=""
    rotulos={false}
    celebra={{ shape: 'petalo', colors: COLORES }}
    otraColor={['#ffd98f', '#3a2038']}
    fondo="linear-gradient(100deg, #4a2430, #8a3a24 60%, #b5682c)"
  />
);
