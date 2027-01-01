import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// Six animals hiding behind the leaves.
const ANIMALES = [
  { n: 'El quetzal', inicio: 'El quetzal, Guatemala.', texto: 'También es el nombre del dinero. Nadie más paga con pájaros.', Arte: () => <><path d="M-4 10q-10 30-4 40M4 10q8 26 2 40" stroke="#1f9e6f" strokeWidth="7" fill="none" strokeLinecap="round" /><path d="M-20 0q0-34 20-38 20 4 20 38-6 18-20 18T-20 0Z" fill="#1f9e6f" /><path d="M-12 4q12-10 24 0-2 14-12 14T-12 4Z" fill="#d6252e" /><path d="M-10-34q-2-14 4-12 2-8 6-2 6-6 6 2 8 0 2 12Z" fill="#37c98f" /><circle cx="-7" cy="-22" r="4" fill="#111" /><circle cx="7" cy="-22" r="4" fill="#111" /><path d="M-5-16h10L0-8Z" fill="#f7c52b" /></> },
  { n: 'El ajolote', inicio: 'El ajolote, México.', texto: 'Si pierde una pata, le crece otra. Y siempre parece contento.', Arte: () => <><path d="M-26-10l-20-14M-28-2l-20-2M-26 8l-18 10M26-10l20-14M28-2l20-2M26 8l18 10" stroke="#e5397f" strokeWidth="6" strokeLinecap="round" /><ellipse cy="0" rx="31" ry="25" fill="#ffb3cf" /><circle cx="-15" cy="-4" r="4" fill="#3a1c2c" /><circle cx="15" cy="-4" r="4" fill="#3a1c2c" /><path d="M-13 8q13 10 26 0" stroke="#c2557f" strokeWidth="3.500" fill="none" strokeLinecap="round" /><path d="M-16 22q-4 18 4 24h24q8-6 4-24Z" fill="#ffc6db" /><circle cx="-22" cy="5" r="4" fill="#ff8fb3" /><circle cx="22" cy="5" r="4" fill="#ff8fb3" /></> },
  { n: 'El oso de anteojos', inicio: 'El oso de anteojos, los Andes.', texto: 'Es el único oso de América del Sur. Paddington es uno de ellos.', Arte: () => <><circle cx="-24" cy="-26" r="11" fill="#2a1c18" /><circle cx="24" cy="-26" r="11" fill="#2a1c18" /><ellipse rx="34" ry="32" fill="#3a2822" /><circle cx="-13" cy="-6" r="11" fill="none" stroke="#f2ddb0" strokeWidth="6" /><circle cx="13" cy="-6" r="11" fill="none" stroke="#f2ddb0" strokeWidth="6" /><circle cx="-13" cy="-6" r="4" fill="#fff" /><circle cx="13" cy="-6" r="4" fill="#fff" /><circle cx="-13" cy="-6" r="2.400" fill="#111" /><circle cx="13" cy="-6" r="2.400" fill="#111" /><ellipse cy="14" rx="13" ry="10" fill="#f2ddb0" /><ellipse cy="9" rx="5.500" ry="3.500" fill="#111" /><path d="M0 12v6" stroke="#111" strokeWidth="2" /></> },
  { n: 'El carpincho', inicio: 'El carpincho, Argentina.', texto: 'Se lleva bien con todos los animales. Hay que aprender de él.', Arte: () => <><path d="M-34 46q-4-30 14-36h40q18 6 14 36Z" fill="#9c6a3c" /><circle cx="-20" cy="-30" r="7" fill="#7a4f2a" /><circle cx="20" cy="-30" r="7" fill="#7a4f2a" /><path d="M-25-16q0-16 25-16t25 16l-3 28q-4 12-22 12t-22-12Z" fill="#b5804a" /><path d="M-15 2q15-8 30 0l-2 12q-4 8-13 8t-13-8Z" fill="#8a5a30" /><path d="M-19-14h8M11-14h8" stroke="#2a1a10" strokeWidth="4.500" strokeLinecap="round" /><circle cx="-5" cy="6" r="2.600" fill="#2a1a10" /><circle cx="5" cy="6" r="2.600" fill="#2a1a10" /><circle cy="-40" r="8" fill="#f0852c" /><path d="M0-48l5-3" stroke="#3f8a3a" strokeWidth="3" strokeLinecap="round" /></> },
  { n: 'El perezoso', inicio: 'El perezoso, Costa Rica.', texto: 'Baja del árbol una vez por semana. Para ir al baño.', Arte: () => <><path d="M-50-38h100v9H-50Z" fill="#6b4a30" /><path d="M-26 20q-10-30-6-54M26 20q10-30 6-54" stroke="#9c8a6a" strokeWidth="13" fill="none" strokeLinecap="round" /><path d="M-36-40v10M-30-42v10M30-42v10M36-40v10" stroke="#f2e6c8" strokeWidth="3.500" strokeLinecap="round" /><ellipse cy="26" rx="30" ry="22" fill="#9c8a6a" /><circle cy="2" r="25" fill="#b5a382" /><ellipse cy="5" rx="19" ry="16" fill="#f2e6c8" /><path d="M-19 2q4 9 12 4M19 2q-4 9-12 4" stroke="#6b5638" strokeWidth="7" strokeLinecap="round" fill="none" /><circle cx="-8" cy="1" r="3" fill="#111" /><circle cx="8" cy="1" r="3" fill="#111" /><ellipse cy="8" rx="4" ry="2.800" fill="#3a2a1c" /><path d="M-7 13q7 6 14 0" stroke="#3a2a1c" strokeWidth="2.400" fill="none" strokeLinecap="round" /></> },
  { n: 'El jaguar', inicio: 'El jaguar, del Amazonas a México.', texto: 'Es el gato más grande de América, y nada muy bien.', Arte: () => <><circle cx="-24" cy="-26" r="10" fill="#d9902c" /><circle cx="24" cy="-26" r="10" fill="#d9902c" /><circle cx="-24" cy="-26" r="5" fill="#2a1c18" /><circle cx="24" cy="-26" r="5" fill="#2a1c18" /><path d="M0-34c26 0 34 16 34 34 0 22-16 36-34 36S-34 22-34 0c0-18 8-34 34-34Z" fill="#f0a93c" />{[[-20, -16], [20, -16], [-8, -26], [8, -26], [-27, 2], [27, 2], [-22, 17], [22, 17]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.500" fill="none" stroke="#2a1c18" strokeWidth="3" strokeDasharray="5 3" />)}<path d="M-20-4q8-8 14 2-8 6-14-2ZM20-4q-8-8-14 2 8 6 14-2Z" fill="#dff04a" /><circle cx="-13" cy="-3" r="2.600" fill="#111" /><circle cx="13" cy="-3" r="2.600" fill="#111" /><ellipse cy="17" rx="14" ry="11" fill="#fff3dc" /><path d="M-5 9h10l-5 6Z" fill="#a8433a" /><path d="M0 15v4M-7 21q7 4 7-2 0 6 7 2" stroke="#2a1c18" strokeWidth="2.400" fill="none" strokeLinecap="round" /></> },
];

const Hoja = ({ d = 0, c }) => <g transform={`rotate(${d})`}><path d="M0 50C-34 30-36-20 0-50 36-20 34 30 0 50Z" fill={c} /><path d="M0 46V-44M0 24-20 8M0 24 20 8M0 2-20-14M0 2 20-14M0-18-12-30M0-18 12-30" stroke="#fff" strokeOpacity=".3" strokeWidth="2.500" fill="none" /></g>;
const Tapa = ({ i }) => <><Hoja d={-34} c="#1f6b45" /><Hoja d={34} c="#2a7d4f" /><Hoja d={i % 2 ? 6 : -6} c={['#3a9a5c', '#4aa85a', '#2f8f62'][i % 3]} /><circle cx="-7" cy={-2 + (i % 3) * 5} r="4" fill="#fff8d0" /><circle cx="9" cy={-2 + (i % 3) * 5} r="4" fill="#fff8d0" /><circle cx="-6" cy={-2 + (i % 3) * 5} r="1.900" fill="#111" /><circle cx="10" cy={-2 + (i % 3) * 5} r="1.900" fill="#111" /></>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#0f4a44, #2f8f6a 46%, #a5cf7a 76%, #f2e6a0)" adorno={{ tipo: 'hojas', colores: ['#3a9a5c', '#7dbb4a', '#1f6b45', '#b5cf5a'] }} copos={COPOS.selva}>
      <Paisaje h={300} className="absolute inset-x-0 bottom-0 w-full h-[58vh]">
        {[40, 130, 1070, 1160].map((x, i) => <g key={x}><path d={`M${x - 14} 300q8-160-4-300h34q-10 150 4 300Z`} fill={i % 2 ? '#4a3a28' : '#3a2e22'} /><path d={`M${x + 20} 0q20 90-6 150`} stroke="#4f8a4a" strokeWidth="5" fill="none" /></g>)}
        <path d="M0 300v-56q280-40 620-10t580-20v86Z" fill="#1f6b45" />
        {Array.from({ length: 22 }, (_, i) => <g key={i} transform={`translate(${i < 11 ? i * 24 - 6 : 940 + (i - 11) * 26} ${290 - ((i * 13) % 26)}) scale(${0.9 + ((i * 7) % 5) / 10})`}><Hoja d={((i * 37) % 80) - 40} c={['#14532f', '#1f7a4a', '#2f8f4a', '#0f4a34'][i % 4]} /></g>)}
        <g transform="translate(1110 120)"><path d="M0 0q-30 10-34 40 20 16 46 2 16-20 6-40Z" fill="#111" /><path d="M-22 14q14 0 20 24-16 8-28-2Z" fill="#fff3dc" /><path d="M-2 2q36-14 62 10-30-2-54 16-14-10-8-26Z" fill="#f0852c" /><path d="M52 10q6 2 8 2-4 4-10 4Z" fill="#111" /><circle cx="6" cy="12" r="4.500" fill="#37b0cf" /><circle cx="6" cy="12" r="2" fill="#111" /></g>
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="Alguien te está mirando"
    intro="Hay seis animales detrás de las hojas. Abre con cuidado, que están descansando."
    cosas={ANIMALES}
    caja="-52 -54 104 108"
    Tapa={Tapa}
    nombre="Hojas"
    alto="h-24 sm:h-32"
    caso=""
    celebra={{ shape: 'petalo', colors: ['#3a9a5c', '#7dbb4a', '#b5cf5a'] }}
    otra="Dejarlos dormir"
    otraColor={['#f2e6a0', '#0f4a34']}
    fondo="linear-gradient(#0f4a34, #1c6b48)"
  />
);
