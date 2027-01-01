import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// Six luggage stickers, for dreaming about going somewhere.
const sello = (color, body) => function Arte() { return <><circle r="46" fill="#fff" /><circle r="42" fill={color} /><g>{body}</g><circle r="38" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="5 4" opacity=".8" /></>; };
const LUGARES = [
  { n: 'Tulum', inicio: 'Tulum, México.', texto: 'Una ciudad maya con vista al mar Caribe. Los mayas sabían escoger.', Arte: sello('#36b5c9', <><path d="M-38 16q38-10 76 0v10q-38 20-76 0Z" fill="#f4dca0" /><path d="M-24 12h48v-8h-6v-8h-6v-10h-24v10h-6v8h-6Z" fill="#d9c9a8" /><path d="M-4 12V2h8v10Z" fill="#5c4a3a" /><path d="M26 14q-2-16 2-26M28-12q-10-6-14 0M28-12q8-8 12-2M28-12q-2-10-10-12" stroke="#2f7a45" strokeWidth="4" fill="none" strokeLinecap="round" /></>) },
  { n: 'Machu Picchu', inicio: 'Machu Picchu, Perú.', texto: 'Sube temprano: las nubes también quieren verla.', Arte: sello('#7ab5d9', <><path d="M-34 22-8-26 4-14 14-24 34 22Z" fill="#4f8a4a" /><path d="M-26 22h52v-5h-52ZM-22 12h40V7h-40ZM-16 2h28v-5h-28Z" fill="#d9c9a0" /><path d="M-36-8q8-6 16 0 8-4 12 2h-28Z" fill="#fff" /></>) },
  { n: 'Galápagos', inicio: 'Las Galápagos, Ecuador.', texto: 'Las tortugas pesan doscientos kilos y no tienen ninguna prisa.', Arte: sello('#2f9e8f', <><path d="M-26 14q0-34 28-34t26 34Z" fill="#6b5a34" /><path d="M-14 4l8-14h14l8 14-8 8H-6ZM-26 10l12-6M16 4l10 6" fill="none" stroke="#c9b06a" strokeWidth="3" /><path d="M26 8q14-10 12 2-2 8-12 6Z" fill="#9ab06a" /><path d="M-18 14h12v10h-12ZM8 14h12v10H8Z" fill="#9ab06a" /><circle cx="33" cy="5" r="1.800" fill="#22301c" /></>) },
  { n: 'Bariloche', inicio: 'Bariloche, Argentina.', texto: 'En julio, allá se esquía. Lleva abrigo, no sandalias.', Arte: sello('#3f6fb5', <><path d="M-36 22-10-22 6 4 16-10 36 22Z" fill="#fff" /><path d="M-36 22-10-22-6 22Z" fill="#cfe0f0" /><path d="M-4-4l14 14M10 10l8 2M-12 18 24 8" stroke="#d6303a" strokeWidth="4" strokeLinecap="round" /><circle cx="-8" cy="-9" r="5" fill="#d6303a" /></>) },
  { n: 'Cartagena', inicio: 'Cartagena, Colombia.', texto: 'Balcones con flores y un calor que no perdona.', Arte: sello('#f0a02c', <><path d="M-30 22v-40h22v40ZM-6 22v-50h22v50ZM18 22v-36h14v36Z" fill="#e5397f" /><path d="M-6 22v-50h22v50Z" fill="#2f7fd0" /><path d="M18 22v-36h14v36Z" fill="#fff3dc" /><path d="M-27-2h16v4h-16ZM-3-10h16v4H-3Z" fill="#fff" /><path d="M-23-14h8v12h-8ZM1-24H9v14H1ZM22-6h6v10h-6Z" fill="#5c2a24" /><circle cx="-24" cy="-3" r="3.500" fill="#3f9d57" /><circle cx="-14" cy="-3" r="3.500" fill="#3f9d57" /><circle cx="0" cy="-11" r="3.500" fill="#3f9d57" /><circle cx="10" cy="-11" r="3.500" fill="#3f9d57" /></>) },
  { n: 'San Sebastián', inicio: 'San Sebastián, España.', texto: 'Una playa en la ciudad y los mejores pinchos del norte.', Arte: sello('#8e5ab5', <><path d="M-38 6q38-14 76 0v10q-38 24-76 0Z" fill="#37a0cf" /><path d="M-36 18q36-8 72 0-10 20-36 20T-36 18Z" fill="#f4dca0" /><path d="M-30 4q6-22 16-18 8 4 10 18Z" fill="#4f8a4a" /><path d="M14 20l-4-22" stroke="#fff" strokeWidth="3" /><path d="M-4 0q12-16 28-2Z" fill="#d6303a" /></>) },
];

const Palma = ({ x, y, s = 1, flip = 1 }) => <g transform={`translate(${x} ${y}) scale(${s * flip} ${s})`}><path d="M0 0q-16-70 18-136" fill="none" stroke="#8a5a3a" strokeWidth="13" strokeLinecap="round" />{[-150, -110, -60, -20, 20, 60].map((turn, i) => <path key={turn} transform={`translate(18 -136) rotate(${turn})`} d="M0 0q36-24 78 4-40-8-78-4Z" fill={i % 2 ? '#2f8a5a' : '#45a56c'} />)}</g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#1f8fd0, #6cc8ec 50%, #c5ecf5 78%, #fff2c8)" adorno={{ tipo: 'banderines', colores: ['#ffd84d', '#ff7f5c', '#36c9b5', '#ffffff'] }} copos={COPOS.maleta}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[44vh]">
        <circle cx="1060" cy="56" r="60" fill="#fff2b0" opacity=".5" /><circle cx="1060" cy="56" r="40" fill="#ffd84d" />
        <path d="M0 156h1200v80H0Z" fill="#1a8fb8" /><path d="M0 190q50-10 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0v30H0Z" fill="#37b0cf" />
        <path d="m240 160 34-44 6 44ZM286 160l-4-54 40 54Z" fill="#fff" /><path d="M230 162h100l-14 14h-72Z" fill="#d6303a" />
        <path d="M0 226q300-22 620-4t580-8v66H0Z" fill="#f4d9a0" /><path d="M0 226q300-22 620-4t580-8v8q-300-14-580 4t-620 8Z" fill="#fff" />
        <Palma x={62} y={272} s={1.15} /><Palma x={1140} y={272} s={1.2} flip={-1} />
        <g transform="translate(170 262)"><path d="M0 12-8-62" stroke="#8a5a3a" strokeWidth="5" strokeLinecap="round" /><path d="M-58-42q40-46 98-14l-98 14Z" fill="#ff7f5c" /><path d="M-26-50q16-12 34-4L-9-72Z" fill="#fff" opacity=".8" /></g>
        <g transform="translate(1030 268)"><circle r="20" cy="-16" fill="#fff" /><path d="M0-36a20 20 0 0 1 17 10L0-16ZM17-6A20 20 0 0 1 0 4v-20ZM-20-16a20 20 0 0 1 7-15L0-16Z" fill="#36c9b5" /></g>
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="¿Adónde vas?"
    intro="Seis lugares para soñar mientras haces la maleta. Toca un sello."
    cosas={LUGARES}
    alto="h-24 sm:h-32"
    caso=""
    celebra={{ shape: 'lunar', colors: ['#ffd84d', '#ff7f5c', '#36c9b5', '#ffffff'] }}
    otraColor={['#ffd84d', '#5c2f1c']}
    fondo="linear-gradient(#a8623a, #8a4a2c)"
    arte={<svg aria-hidden="true" className="absolute inset-0 w-full h-full"><path d="M0 0h9999v10H0Z" fill="#5c2f1c" /><rect x="6%" width="3.500%" height="100%" fill="#5c2f1c" opacity=".45" /><rect x="90.500%" width="3.500%" height="100%" fill="#5c2f1c" opacity=".45" /></svg>}
  />
);
