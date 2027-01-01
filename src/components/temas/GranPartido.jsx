import { useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confeti } from './confeti';

// One drive down the field, told the way they do it on the radio in Spanish.
const JUGADAS = [
  [15, 'Estamos en la yarda quince.', 'Queda un minuto y pierden por cinco puntos. Te toca.'],
  [26, '¡Pase corto!', 'El mariscal de campo encuentra a su receptor. Once yardas.'],
  [34, 'Corre por el centro…', 'y lo tumban cuatro defensas. Pero avanza ocho.'],
  [34, '¡Pase incompleto!', 'La pelota se va a las gradas. Un señor está muy contento.'],
  [61, '¡Qué pase tan largo!', 'Veintisiete yardas. En la casa de tu tío, todos gritan.'],
  [78, 'Sale por la banda', 'y para el reloj. Quedan nueve segundos.'],
  [100, '¡Anotación, anotación, anotación!', 'Seis puntos. Tu tío llora sobre los nachos.'],
];
const X = (yard) => 110 + yard * 9.8; // the field goes from 110 to 1090

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#08122c, #17346a 48%, #2f6f9c 78%, #7fc4a8)" adorno={{ tipo: 'banderines', colores: ['#f7c52b', '#1f8a4b', '#ffffff', '#1c3f94'] }} copos={COPOS.partido}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[46vh]">
        <path d="M0 250V120q600-60 1200 0v130Z" fill="#1c2a52" />
        {Array.from({ length: 170 }, (_, i) => { const x = (i * 71) % 1200; const t = (x - 600) / 600; return <circle key={i} cx={x} cy={112 + t * t * 28 + ((i * 37) % 7) * 18} r="5" fill={['#f7c52b', '#fff', '#5aa9e6', '#c98a62', '#3fae6a'][i % 5]} opacity=".7" />; })}
        {[70, 1130].map((x) => <g key={x}><path d={`M${x} 262v-92M${x - 44} 170h88M${x - 44} 170V30M${x + 44} 170V30`} stroke="#f7d14a" strokeWidth="9" fill="none" strokeLinecap="round" /></g>)}
        <path d="M0 246h1200v34H0Z" fill="#1f8a4b" />{Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${i * 52} 252v${i % 2 ? 10 : 26}`} stroke="#fff" strokeWidth="4" opacity=".8" />)}
      </Paisaje>
    </Fondo>
  );
}

const Balon = () => <><path d="M-26 0q26-28 52 0-26 28-52 0Z" fill="#8a4a24" /><path d="M-10-12q-4 12 0 24M10-12q4 12 0 24" stroke="#fff" strokeWidth="3" fill="none" /><path d="M-8 0H8M-5-4v8M0-4v8M5-4v8" stroke="#fff" strokeWidth="2.400" /></>;

export function Banda() {
  const [play, setPlay] = useState(0);
  const [yard, inicio, texto] = JUGADAS[play];
  const over = play === JUGADAS.length - 1;
  const next = () => {
    if (play === JUGADAS.length - 2) confeti({ x: 0.72, y: 0.5, count: 140, force: 1.2, colors: ['#f7c52b', '#1f8a4b', '#ffffff', '#1c3f94'] });
    setPlay(over ? 0 : play + 1);
  };
  return (
    <Tira
      titulo="El último minuto"
      dice={{ key: play, inicio, texto }}
      fondo="linear-gradient(#0d1c40, #17346a)"
      className="min-h-[24rem] sm:min-h-[22rem]"
      arte={<><svg viewBox="0 0 1200 170" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 w-full h-36 sm:h-40">
        <path d="M60 10h1080l60 160H0Z" fill="#1f8a4b" />{Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${X(i * 20)} 10h98v160h-98Z`} fill="#27995a" />)}
        <path d="M60 10h50v160H0Z" fill="#1c3f94" /><path d="M1090 10h50l60 160h-110Z" fill="#c8202e" />
        {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${X(i * 10)} 10v160`} stroke="#fff" strokeWidth={i % 10 ? 3 : 6} opacity=".85" vectorEffect="non-scaling-stroke" />)}
      </svg>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-36 sm:h-40">
        {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((y) => <span key={y} className="absolute bottom-2 -translate-x-1/2 text-base sm:text-xl font-black text-white/90 max-sm:[&:nth-child(even)]:hidden" style={{ left: `${X(y) / 12}%` }}>{y > 50 ? 100 - y : y}</span>)}
        <span className="absolute top-[38%] w-12 sm:w-16 -ml-6 sm:-ml-8 motion-safe:transition-[left] motion-safe:duration-700 ease-out" style={{ left: `${Math.min(X(yard) + (over ? 40 : 0), 1136) / 12}%` }}><svg key={play} viewBox="-30 -22 60 44" className="tm-salta w-full drop-shadow-md"><Balon /></svg></span>
      </div>
      </>}
    >
      <div className="mt-2"><Boton onClick={next} className="bg-[#f7c52b] text-[#0d1c40] text-lg! px-7!">{over ? 'Otra vez' : 'Siguiente jugada'}</Boton></div>
    </Tira>
  );
}
