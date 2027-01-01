import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// Under the sea: six bubbles with somebody who lives in it.
const VIDA = [
  { n: 'La tortuga', inicio: 'La tortuga verde, Costa Rica.', texto: 'Vuelve a la misma playa donde nació para poner sus huevos.', Arte: () => <><path d="M-22-14q-16-16-20-4 2 12 16 14ZM22-14q16-16 20-4-2 12-16 14ZM-18 18q-10 14-16 8 0-10 12-16ZM18 18q10 14 16 8 0-10-12-16Z" fill="#8fc46a" /><circle cy="-32" r="10" fill="#8fc46a" /><circle cx="-4" cy="-34" r="2" fill="#111" /><circle cx="4" cy="-34" r="2" fill="#111" /><ellipse rx="25" ry="29" fill="#4f7a3a" /><path d="M0-16 13-8v15L0 16-13 7V-8ZM0-16v-12M13-8l10-7M13 7l10 8M0 16v12M-13 7l-10 8M-13-8l-10-7" stroke="#c9dc8a" strokeWidth="3" fill="none" /></> },
  { n: 'La ballena', inicio: 'La ballena jorobada, República Dominicana.', texto: 'Cada enero llega a la bahía de Samaná. También le gusta el calor.', Arte: () => <><path d="M-40 0q8-26 40-26 30 0 34 22 8-4 10-16 8 4 6 14 8-2 10 4-8 10-20 10-10 20-40 20-34 0-40-28Z" fill="#3a5f9c" transform="translate(-4 4)" /><path d="M-42 8q16 12 40 10-2 12-10 14-24-2-30-24Z" fill="#dfeaf5" transform="translate(-2 2)" /><circle cx="-26" cy="2" r="3" fill="#fff" /><circle cx="-26" cy="2" r="1.500" fill="#111" /><path d="M-10-24v-12M-10-36q-10-8-14 0M-10-36q10-8 14 0" stroke="#bfe6f5" strokeWidth="4" fill="none" strokeLinecap="round" /></> },
  { n: 'La vaquita marina', inicio: 'La vaquita marina, México.', texto: 'Solo vive en el golfo de California, y quedan unas diez. Casi nadie la ha visto.', Arte: () => <><path d="M-38 4q6-22 34-22 24 0 32 16 8 2 14-6 4 12-2 20-8 2-14-2-10 12-32 12-28 0-32-18Z" fill="#8a98a8" /><path d="M-2-18q6-14 14-12-2 8 2 14Z" fill="#6f7d8c" /><path d="M-32 10q18 10 40 6-8 8-22 7-14-2-18-13Z" fill="#dfe6ec" /><circle cx="-24" cy="1" r="7" fill="#2a3440" /><circle cx="-24" cy="1" r="2.200" fill="#fff" /><path d="M-37 9q6 4 12 1" stroke="#2a3440" strokeWidth="3.500" fill="none" strokeLinecap="round" /></> },
  { n: 'La iguana marina', inicio: 'La iguana marina, Ecuador.', texto: 'Es la única iguana que nada en el mar. Vive en las Galápagos.', Arte: () => <><path d="M-40 24q20 10 40-2t36-8q14 2 10 14" stroke="#3a3a3c" strokeWidth="9" fill="none" strokeLinecap="round" /><path d="M-36 20q-4-26 16-32 18-4 24 10 4 16-14 22Z" fill="#4a4a4c" /><path d="M-34-4l-4-10 9 4 2-11 7 8 6-10 4 11 9-7v11l10-2-6 9" fill="#c9443c" /><circle cx="-24" cy="2" r="4" fill="#fff" /><circle cx="-24" cy="2" r="2" fill="#111" /><path d="M-36 12q8 4 14 0" stroke="#222" strokeWidth="2.600" fill="none" strokeLinecap="round" /><path d="M-14 24v12M6 20v12" stroke="#3a3a3c" strokeWidth="7" strokeLinecap="round" /></> },
  { n: 'El caballito de mar', inicio: 'El caballito de mar.', texto: 'El papá lleva los bebés en la barriga. Pueden ser más de mil.', Arte: () => <><path d="M6-40q-18-4-18 12 0 8 8 10-14 8-10 26 4 16 14 18 8 6 2 14-6 4-10-2" stroke="#f0a02c" strokeWidth="13" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M4-30q-16 0-26 8" stroke="#f0a02c" strokeWidth="8" strokeLinecap="round" /><path d="M6-44l6-5-1 8 8-1-6 7" fill="#d9701c" /><path d="M8-8q14-2 14 10-8 6-14 0Z" fill="#ffd25a" /><circle cx="-2" cy="-33" r="3.200" fill="#fff" /><circle cx="-2" cy="-33" r="1.600" fill="#111" /></> },
  { n: 'El pez loro', inicio: 'El pez loro, el Caribe.', texto: 'Come coral y hace arena. Gran parte de esa playa blanca salió de él.', Arte: () => <><path d="M22 0 44-18q2 18 0 36Z" fill="#e5397f" /><path d="M-36 2q12-26 36-26 22 0 28 24-6 24-28 24T-36 2Z" fill="#1fb5a5" /><path d="M-10-23q14-12 28 2ZM-8 24q12 10 24 0Z" fill="#f7c52b" /><path d="M-36 2q4-8 10-10v20q-8-4-10-10Z" fill="#fff3dc" /><path d="M-36 2h9" stroke="#8a6a3a" strokeWidth="2" /><path d="M-8-12q8 4 8 12M4-14q8 6 8 14M-8 12q6-2 8-8M6 14q6-4 6-10" stroke="#e5397f" strokeWidth="3.500" fill="none" strokeLinecap="round" /><circle cx="-18" cy="-6" r="4.500" fill="#fff" /><circle cx="-18" cy="-6" r="2.200" fill="#111" /></> },
];
const Burbuja = ({ i }) => <><circle r="40" fill="#fff" opacity=".16" /><circle r="40" fill="none" stroke="#fff" strokeWidth="3.500" opacity=".8" /><path d="M-26-16q6-12 18-16" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" /><circle cx="18" cy="20" r="4" fill="#fff" opacity=".8" /><text y="11" textAnchor="middle" fontSize="32" fontWeight="900" fill="#fff" opacity=".9">{i % 2 ? '?' : '¿'}</text></>;

const Coral = ({ x, c, s = 1 }) => <g transform={`translate(${x} 282) scale(${s})`} fill="none" stroke={c} strokeLinecap="round"><path d="M0 0v-52" strokeWidth="15" /><path d="M0-22q-26-4-26-34M0-34q24-4 24-32M0-50q-6-20-14-26M0-50q4-16 12-22" strokeWidth="11" /></g>;
const Alga = ({ x, h, c }) => <path d={`M${x} 290q-16-${h * 0.25} 0-${h * 0.5}t0-${h * 0.5}`} stroke={c} strokeWidth="11" fill="none" strokeLinecap="round" />;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#3cc5d9, #1a93bd 34%, #125f94 70%, #0d3a66)" adorno={{ tipo: 'ninguno' }} copos={COPOS.mar}>
      <Paisaje h={300} align="xMidYMin" className="absolute inset-x-0 top-0 w-full h-[80vh]"><g opacity=".14" fill="#fff"><path d="M120-10 20 300h120L210-10ZM330-10l-30 310h90L390-10ZM820-10l60 310h110L890-10ZM1000-10l100 310h110L1090-10Z" /></g></Paisaje>
      <Paisaje h={290} className="absolute inset-x-0 bottom-0 w-full h-[50vh]">
        <path d="M0 290v-42q200-30 460-8t420-4 320-10v64Z" fill="#e0c48a" /><path d="M0 290v-20q300-22 640-4t560-8v32Z" fill="#f2dca8" />
        <Coral x={46} c="#ff7f6a" s={1.3} /><Coral x={124} c="#e5397f" s={0.9} /><Coral x={1156} c="#f0852c" s={1.3} /><Coral x={1076} c="#a95ad0" s={0.95} /><Coral x={200} c="#f7c52b" s={0.6} />
        <Alga x={84} h={140} c="#2f9e6f" /><Alga x={166} h={90} c="#3fb57f" /><Alga x={1112} h={130} c="#2f9e6f" /><Alga x={1030} h={80} c="#3fb57f" />
        {[[70, 90, 1, '#ffd25a'], [140, 130, 0.7, '#ff8f6a'], [1120, 70, 0.9, '#ffd25a'], [1060, 120, 0.7, '#ff9fc0']].map(([x, y, s, c]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M14 0 30-12v24Z" fill={c} /><ellipse rx="20" ry="13" fill={c} /><circle cx="-9" cy="-3" r="2.600" fill="#111" /></g>)}
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="Bajo el mar"
    intro="Hay alguien en cada burbuja. Tócalas."
    cosas={VIDA}
    caja="-52 -50 104 100"
    Tapa={Burbuja}
    nombre="Burbuja"
    alto="h-24 sm:h-32"
    caso=""
    celebra={{ shape: 'lunar', colors: ['#ffffff', '#bfeaf5', '#7fd6ea'] }}
    otra="Más burbujas"
    otraColor={['#ffd25a', '#0d3a66']}
    fondo="linear-gradient(#117a9c, #0d4a7c)"
  />
);
