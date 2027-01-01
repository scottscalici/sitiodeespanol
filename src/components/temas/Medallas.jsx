import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// The Games: six athletes, each behind a medal.
const medalla = (metal, cinta, dibujo) => function Arte() { return <><path d="M-20-50h14L2-14h-10ZM20-50H6L-2-14H8Z" fill={cinta} /><circle cy="14" r="33" fill={metal[1]} /><circle cy="14" r="27" fill={metal[0]} /><g transform="translate(0 14)" stroke={metal[2]} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round">{dibujo}</g></>; };
const ORO = ['#f7cf52', '#d9a01c', '#7a5208'];
const ATLETAS = [
  { n: 'Yulimar Rojas', inicio: 'Yulimar Rojas, Venezuela.', texto: 'Su triple salto mide 15,74 metros. Es un récord mundial: más que un autobús.', Arte: medalla(ORO, '#f7c52b', <path d="M-17 11q6-14 11 0 6-20 12 0 5-26 11-20" />) },
  { n: 'Mariana Pajón', inicio: 'Mariana Pajón, Colombia.', texto: 'Dos oros en BMX. La llaman la reina del bicicross.', Arte: medalla(ORO, '#2c5fc2', <><circle cx="-10" cy="7" r="7" /><circle cx="11" cy="7" r="7" /><path d="M-10 7-4-6H8l3 13M-4-6 2 7-10 7M8-6l-2-6h5" /></>) },
  { n: 'Mijaín López', inicio: 'Mijaín López, Cuba.', texto: 'Cinco oros en lucha, en cinco Juegos seguidos. Después dejó sus zapatos en el suelo y se fue.', Arte: medalla(ORO, '#d6252e', <><path d="M-17 7h12l4 4h8q3-6-4-8l-9-3-2-9h-9Z" /><path d="M-17 13h24" /></>) },
  { n: 'Marileidy Paulino', inicio: 'Marileidy Paulino, República Dominicana.', texto: 'De niña corría descalza. En París ganó los 400 metros.', Arte: medalla(ORO, '#1c3f94', <><circle cx="5" cy="-15" r="3.500" /><path d="M2-9-3 2l7 4-3 11M-3 2l-10 7M2-9l9 5 5-5M2-9l-11 2-4 6" /></>) },
  { n: 'Jasmine Camacho-Quinn', inicio: 'Jasmine Camacho-Quinn, Puerto Rico.', texto: 'Oro en los 100 metros con vallas. En la isla, todo se paró para verla.', Arte: medalla(ORO, '#d6252e', <path d="M-16 13V-7H-2v20M-16 1H-2M4 13V-7h14v20M4 1h14" />) },
  { n: 'Saúl Craviotto', inicio: 'Saúl Craviotto, España.', texto: 'Seis medallas en piragua, y además es policía.', Arte: medalla(ORO, '#f0852c', <><path d="M-19 5Q0 15 19 5" /><path d="M-13-14 13 12M-16-11l6-6M10 15l6-6" /></>) },
];
const Tapa = () => <><path d="M-20-50h14L2-14h-10ZM20-50H6L-2-14H8Z" fill="#8aa5c9" /><circle cy="14" r="33" fill="#5c7aa5" /><circle cy="14" r="27" fill="#7f9cc4" /><path d="M0-4l5.300 11.500 12.700 1.500-9.400 8.600 2.500 12.400L0 23.800-11.100 30l2.500-12.400L-18 9l12.700-1.500Z" fill="#5c7aa5" /></>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#123a7c, #3f8fd0 46%, #f2c79a 76%, #ffe6c0)" adorno={{ tipo: 'banderines', colores: ['#f7cf52', '#d6252e', '#2c5fc2', '#1f9e5f', '#ffffff'] }} copos={COPOS.medallas}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[46vh]">
        <path d="M0 250V150q600-70 1200 0v100Z" fill="#dfe8f2" /><path d="M0 250v-76q600-66 1200 0v76Z" fill="#b5c9dd" />{Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${i * 52} 250v-64`} stroke="#8fa9c4" strokeWidth="5" />)}
        {/* the flame */}
        <g transform="translate(92 246)"><path d="M-10 0-5-120H5L10 0Z" fill="#c9a03c" /><path d="M-44-138q44 30 88 0l-10 20q-34 16-68 0Z" fill="#f7cf52" /><path d="M0-216c26 30 34 44 30 62-4 16-18 22-30 22s-28-6-30-22c-3-18 6-28 14-38 2 10 6 14 10 14-4-14 0-26 6-38Z" fill="#ff7a2c" /><path d="M2-182c12 16 16 24 14 33-2 9-8 13-15 13s-15-4-16-13c0-10 6-14 9-20 2 6 4 7 6 7-1-8 0-13 2-20Z" fill="#ffd84d" /></g>
        {/* the podium */}
        <g transform="translate(1092 262)"><path d="M-96 0v-44h64V0ZM-32 0v-72h64V0ZM32 0v-30h64V0Z" fill="#fff" /><path d="M-96-44h64v8h-64ZM-32-72h64v8h-64ZM32-30h64v8H32Z" fill="#2c5fc2" />{[[-64, -10, '2'], [0, -22, '1'], [64, -4, '3']].map(([x, y, n]) => <text key={n} x={x} y={y} textAnchor="middle" fontSize="28" fontWeight="900" fontFamily="Arial, sans-serif" fill="#2c5fc2">{n}</text>)}{[[-64, -44], [0, -72], [64, -30]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`} fill="#123a7c"><circle cy="-50" r="10" /><path d="M-13 0q-2-36 13-38t13 38Z" /><path d="M-9-30-26-58M9-30l17-28" stroke="#123a7c" strokeWidth="6" strokeLinecap="round" /></g>)}</g>
        <path d="M0 250h1200v30H0Z" fill="#c9543c" />{[256, 264, 272].map((y) => <path key={y} d={`M0 ${y}h1200`} stroke="#fff" strokeWidth="2" opacity=".8" />)}
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="¿De quién es esta medalla?"
    intro="Seis campeones que hablan español. Toca una medalla para saber quién la ganó."
    cosas={ATLETAS}
    caja="-46 -52 92 104"
    Tapa={Tapa}
    nombre="Medalla"
    alto="h-24 sm:h-32"
    caso=""
    celebra={{ colors: ['#f7cf52', '#d6252e', '#2c5fc2', '#1f9e5f'] }}
    otraColor={['#f7cf52', '#123a7c']}
    fondo="linear-gradient(100deg, #12336c, #1f5aa0 60%, #2f7fb5)"
  />
);
