import { useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confeti } from './confeti';

// September, when seven countries have their birthday: each ring of the bell is one of them.
const PAISES = [
  ['Guatemala, 15 de septiembre.', 'Unos corredores llevan una antorcha por todo el país.', ['#4997d0', '#ffffff']],
  ['El Salvador, 15 de septiembre.', 'Las bandas de las escuelas practican durante meses para este desfile.', ['#0f47af', '#ffffff']],
  ['Honduras, 15 de septiembre.', 'Las cinco estrellas de su bandera son los cinco países de Centroamérica.', ['#18a0d8', '#ffffff']],
  ['Nicaragua, 15 de septiembre.', 'Aquí la fiesta dura dos días: el 14 también cuenta.', ['#2f6fd0', '#ffffff']],
  ['Costa Rica, 15 de septiembre.', 'La noche anterior, los niños salen con faroles hechos en casa.', ['#1c3f94', '#ffffff', '#d6252e']],
  ['México, 16 de septiembre.', 'A las once de la noche del 15, el presidente toca una campana y grita: «¡Viva México!».', ['#0f7a4a', '#ffffff', '#c8102e']],
  ['Chile, 18 de septiembre.', 'Empanadas, cueca y volantines. La semana entera es una fiesta.', ['#1c3f94', '#ffffff', '#d6252e']],
];

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#0f1f4c, #3a2a78 44%, #b0407a 76%, #f79a5a)" adorno={{ tipo: 'papel', colores: ['#18a0d8', '#ffffff', '#c8102e', '#0f7a4a', '#f7c52b'] }} copos={COPOS.independencia}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[44vh]">
        {/* a plaza: the church of Dolores on one side, the arcade on the other */}
        <g transform="translate(112 262)"><path d="M-120 0v-96h240V0Z" fill="#d98a5a" /><path d="M-112-96v-62h42v62ZM70-96v-62h42v62Z" fill="#e8a877" /><path d="M-116-158l25-40 25 40ZM66-158l25-40 25 40Z" fill="#a8503a" /><path d="M-100-146h18v30h-18ZM82-146h18v30H82Z" fill="#3a1c4c" /><path d="M-44-96q44-62 88 0Z" fill="#a8503a" /><path d="M0-142v-20M-7-155H7M-91-198v-14M91-198v-14" stroke="#fff3dc" strokeWidth="4" /><path d="M-24 0v-46a24 24 0 0 1 48 0V0Z" fill="#5c2a24" /><circle cy="-76" r="11" fill="#ffe08a" /></g>
        <g transform="translate(1080 262)"><path d="M-130 0v-88h260V0Z" fill="#c96a4a" /><path d="M-136-94h272v10h-272Z" fill="#fff3dc" />{[-106, -62, -18, 26, 70].map((x) => <path key={x} d={`M${x} 0v-34a18 18 0 0 1 36 0V0Z`} fill="#4a1c3a" />)}{[-98, -54, -10, 34, 78].map((x) => <path key={x} d={`M${x}-76h20v12h-20Z`} fill="#ffe08a" />)}{[-110, 0, 110].map((x, i) => <g key={x}><path d={`M${x}-94v-44`} stroke="#fff3dc" strokeWidth="3" /><path d={`M${x}-138h34v22h-34Z`} fill={['#18a0d8', '#0f7a4a', '#c8102e'][i]} /><path d={`M${x}-131h34v8h-34Z`} fill="#fff" /></g>)}</g>
        <path d="M0 260h1200v20H0Z" fill="#8a4a5c" /><path d="M0 260h1200v5H0Z" fill="#e8b08a" />
        {Array.from({ length: 30 }, (_, i) => <g key={i} transform={`translate(${18 + i * 40} ${280 - ((i * 7) % 8)})`} fill="#2a1038"><circle cy="-30" r="8" /><path d="M-11 4q0-28 11-28t11 28Z" />{i % 3 === 0 && <path d="M7-20 18-44" stroke="#2a1038" strokeWidth="5" strokeLinecap="round" />}</g>)}
      </Paisaje>
    </Fondo>
  );
}

const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .in-campana { animation: in-campana 1.5s ease-out; transform-origin: 600px 34px; }
  .in-badajo { animation: in-badajo 1.5s ease-out; transform-origin: 600px 34px; }
}
@keyframes in-campana { 0%, 100% { transform: rotate(0); } 12% { transform: rotate(20deg); } 32% { transform: rotate(-16deg); } 52% { transform: rotate(10deg); } 74% { transform: rotate(-5deg); } }
@keyframes in-badajo { 0%, 100% { transform: rotate(0); } 18% { transform: rotate(-9deg); } 38% { transform: rotate(9deg); } 58% { transform: rotate(-5deg); } }
`;

export function Banda() {
  const [rings, setRings] = useState(0);
  const at = (rings - 1) % PAISES.length;
  const ring = () => {
    setRings(rings + 1);
    confeti({ x: window.innerWidth < 640 ? 0.5 : 0.7, y: 0.5, count: 46, colors: [...PAISES[rings % PAISES.length][2], '#f7c52b'] });
  };
  const flag = rings ? PAISES[at][2] : ['#f7c52b', '#ffffff'];
  return (
    <Tira
      titulo="¡Que suene la campana!"
      dice={rings ? { key: rings, inicio: PAISES[at][0], texto: PAISES[at][1] } : { key: 'x', texto: 'En septiembre, siete países que hablan español celebran su independencia. Toca la campana.' }}
      fondo="linear-gradient(100deg, #14265c, #4a2a78 55%, #a83a6a)"
      ancho="sm:max-w-[48%]"
      className="min-h-[31rem] sm:min-h-[21rem]"
      arte={<><style>{CSS}</style>
        <Paisaje h={270} className="absolute right-0 bottom-0 w-full h-64 sm:h-full sm:w-1/2">
          <radialGradient id="campana"><stop stopColor="#ffd25a" /><stop offset="1" stopColor="#ffd25a" stopOpacity="0" /></radialGradient><circle cx="600" cy="140" r="186" fill="url(#campana)" opacity=".4" />
          <path d="M440 270V40q0-20 20-20h280q20 0 20 20v230h-34V54H474v216Z" fill="#8a4a3a" /><path d="M440 90h34v8h-34ZM726 90h34v8h-34ZM440 170h34v8h-34ZM726 170h34v8h-34Z" fill="#c9785a" />
          <g key={rings}><g className={rings ? 'in-badajo' : ''}><path d="M600 120v92" stroke="#5c3a0c" strokeWidth="8" /><circle cx="600" cy="218" r="14" fill="#5c3a0c" /></g><g className={rings ? 'in-campana' : ''}><path d="M586 30h28v20h-28Z" fill="#8a5a14" /><path d="M600 44c42 0 54 34 56 78 2 42 12 58 30 74v10H514v-10c18-16 28-32 30-74 2-44 14-78 56-78Z" fill="#d99a1c" /><path d="M600 44c-42 0-54 34-56 78-2 42-12 58-30 74v10h40c6-60 2-130 46-162Z" fill="#f2c24a" /><path d="M542 138h116M534 172h132" stroke="#a86a0c" strokeWidth="5" /></g></g>
          <g>{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${486 + i * 26} 54h22l-11 22Z`} fill={flag[i % flag.length]} />)}</g>
        </Paisaje></>}
    >
      <Boton onClick={ring} className="relative z-10 mt-4 self-start bg-[#f7c52b] text-[#14265c] text-lg! px-8!">¡Tan, tan!</Boton>
      <p className="m-0 mt-3 text-base font-bold">{Math.min(rings, PAISES.length)} de {PAISES.length} países</p>
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={ring} className="absolute right-0 bottom-0 w-full h-64 sm:h-full sm:w-1/2 cursor-pointer" />
    </Tira>
  );
}
