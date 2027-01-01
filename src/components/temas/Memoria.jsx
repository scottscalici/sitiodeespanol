import { Fondo, Paisaje } from './piezas';
import Tarjetas from './Tarjetas';
import { COPOS } from './copos';

// Memorial Day, quietly: five flowers, for Spanish-speaking people who served the country.
const flor = (color) => function Arte() { return <><path d="M0 46Q-3 20 0 0" stroke="#4f7a4a" strokeWidth="4" fill="none" /><path d="M0 34q-14 0-18-12 14 0 18 12Z" fill="#5f8f57" />{[0, 90, 180, 270].map((t) => <path key={t} transform={`translate(0 -12) rotate(${t + 20})`} d="M0 0C-24-6-22-32 0-32S24-6 0 0Z" fill={color} />)}<circle cy="-12" r="8" fill="#22182c" /><circle cy="-12" r="3" fill="#f2c84f" /></>; };
const Capullo = () => <><path d="M0 46Q-3 20 0 0" stroke="#4f7a4a" strokeWidth="4" fill="none" /><path d="M0 34q-14 0-18-12 14 0 18 12Z" fill="#5f8f57" /><path d="M-9 0q-4-22 9-28 13 6 9 28-9 6-18 0Z" fill="#6f9c62" /><path d="M0-28q5 10 0 22" stroke="#c8443c" strokeWidth="4" fill="none" strokeLinecap="round" /></>;
const PERSONAS = [
  { n: 'Gálvez', inicio: 'Bernardo de Gálvez, España.', texto: 'Ayudó a George Washington contra los ingleses. Su retrato está en el Capitolio.' },
  { n: 'Serna', inicio: 'Marcelino Serna, México.', texto: 'Llegó a Texas a trabajar y fue el soldado de Texas con más medallas de la Primera Guerra Mundial.' },
  { n: 'García', inicio: 'Macario García, México.', texto: 'En 1945 recibió la Medalla de Honor. Semanas después, no le quisieron servir café en un restaurante de Texas.' },
  { n: 'El 65', inicio: 'El Regimiento 65, Puerto Rico.', texto: 'Los «Borinqueneers» pelearon en Corea y cantaban en español.' },
  { n: 'Hoy', inicio: 'Hoy,', texto: 'muchos miles de soldados hablan español en casa. Este día es para los que no volvieron.' },
].map((p, i) => ({ ...p, Arte: flor(['#d6403a', '#e0564a', '#c93232', '#d9483c', '#e06a5a'][i]) }));

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#1f3a68, #6f8fb8 46%, #e8c9a8 78%, #f7e0b8)" adorno={{ tipo: 'banderines', colores: ['#b8323a', '#ffffff', '#2c4a86'] }} copos={COPOS.memoria}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[42vh]">
        <circle cx="160" cy="130" r="50" fill="#fff3d0" opacity=".9" />
        <path d="M0 280v-70q260-54 560-14t640-20v104Z" fill="#7a9a6a" /><path d="M0 280v-40q320-40 680-6t520-14v60Z" fill="#5c8052" />
        {Array.from({ length: 16 }, (_, i) => { const x = i < 8 ? 16 + i * 30 : 946 + (i - 8) * 32; const y = 232 + (i % 2) * 24; return <g key={i} transform={`translate(${x} ${y})`}><path d="M-9 12V-8a9 9 0 0 1 18 0v20Z" fill="#f4f1ea" /><path d="M14 12v-30" stroke="#8a7a6a" strokeWidth="2" /><path d="M14-18h16v10H14Z" fill="#b8323a" /><path d="M14-15h16M14-11h16" stroke="#fff" strokeWidth="1.600" /><path d="M14-18h7v5h-7Z" fill="#2c4a86" /></g>; })}
        {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={20 + i * 40} cy={270 - ((i * 11) % 14)} r="4" fill="#d6403a" />)}
      </Paisaje>
    </Fondo>
  );
}

export const Banda = () => (
  <Tarjetas
    titulo="Recordar"
    intro="Este día es para los que murieron en servicio. Deja una flor: cada una cuenta una historia."
    cosas={PERSONAS}
    caja="-40 -52 80 104"
    Tapa={Capullo}
    nombre="Flor"
    rejilla="grid-cols-5 max-w-3xl"
    alto="h-24 sm:h-28"
    caso=""
    rotulos={false}
    celebra={{ count: 0 }}
    otraColor={['#f2e0c0', '#1f3a68']}
    fondo="linear-gradient(#22355c, #3d5480 70%, #5c6f86)"
  />
);
