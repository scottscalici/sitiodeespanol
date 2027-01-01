import { useState } from 'react';
import useClassDays from '../../hooks/useClassDays';
import { Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// The last classes: how many are left for this student's own section, and caps to throw.
const GRITOS = ['¡Lo logramos!', '¡Adiós, calentamientos!', '¡Gracias por todo!', '¡Nos vemos pronto!', '¡Hasta la próxima!', '¡Qué año!'];

const Palma = ({ x, y, s = 1, flip = 1 }) => <g transform={`translate(${x} ${y}) scale(${s * flip} ${s})`}><path d="M0 0q-16-70 18-136" fill="none" stroke="#5c2f3c" strokeWidth="13" strokeLinecap="round" />{[-150, -110, -60, -20, 20, 60].map((turn, i) => <path key={turn} transform={`translate(18 -136) rotate(${turn})`} d="M0 0q36-24 78 4-40-8-78-4Z" fill={i % 2 ? '#2c5a4a' : '#397562'} />)}</g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#3a2a78, #c24a80 40%, #ff8f5c 66%, #ffd98a)" adorno={{ tipo: 'banderines', colores: ['#ffd25a', '#ff7f5c', '#5ad1c4', '#fff4dc'] }} copos={COPOS['fin-de-curso']}>
      <Paisaje h={300} className="absolute inset-x-0 bottom-0 w-full h-[46vh]">
        <circle cx="600" cy="168" r="130" fill="#ffe9a8" opacity=".4" /><circle cx="600" cy="168" r="84" fill="#fff0b0" />
        <path d="M0 168h1200v92H0Z" fill="#3d6f9e" /><path d="M0 168h1200v26H0Z" fill="#e88a78" opacity=".6" />
        {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${600 - 84 + i * 7} ${180 + i * 8}h${168 - i * 14}`} stroke="#fff0b0" strokeWidth="4" strokeLinecap="round" opacity={0.85 - i * 0.07} />)}
        <path d="M0 256q300-22 620-4t580-8v56H0Z" fill="#f2c88a" /><path d="M0 256q300-22 620-4t580-8v8q-300-14-580 4t-620 8Z" fill="#fff6e0" opacity=".8" />
        <Palma x={90} y={276} s={1.2} /><Palma x={200} y={282} s={0.85} /><Palma x={1110} y={276} s={1.25} flip={-1} /><Palma x={1000} y={284} s={0.8} flip={-1} />
      </Paisaje>
    </Fondo>
  );
}

const Birrete = () => (
  <svg viewBox="0 0 120 90" aria-hidden="true" className="w-full h-full drop-shadow-lg">
    <path d="M30 44v24q30 18 60 0V44Z" fill="#2a1d5c" /><path d="M60 10 116 36 60 62 4 36Z" fill="#3d2c82" /><path d="M60 10 116 36 60 62 4 36Z" fill="none" stroke="#6b58c0" strokeWidth="2.500" /><path d="M60 36 98 46v20" fill="none" stroke="#f5c451" strokeWidth="3.500" /><path d="M93 64h10l3 18H90Z" fill="#f5c451" />
  </svg>
);

export function Banda() {
  const { section, dates, today, ready } = useClassDays();
  const [thrown, setThrown] = useState(0);
  const left = ready && section ? [...dates.values()].filter((d) => d >= today).length : null;
  const counted = left === null ? '' : left > 1 ? `Quedan ${left} clases.` : left === 1 ? 'Queda una clase.' : 'Ya no quedan clases.';
  return (
    <Tira
      titulo="¡Arriba los birretes!"
      dice={thrown ? { key: thrown, inicio: GRITOS[(thrown - 1) % GRITOS.length], texto: counted } : { key: 'x', inicio: counted, texto: 'En español, el sombrero cuadrado se llama birrete. Toca uno y tíralo.' }}
      fondo="linear-gradient(100deg, #3a2a78, #a83a7c 55%, #e5703c)"
      arte={<Paisaje h={260}><path d="M0 236h1200v24H0Z" fill="#2a1d5c" opacity=".5" /></Paisaje>}
    >
      <div className="mt-2 grid grid-cols-3 sm:grid-cols-6 gap-3 w-full max-w-4xl mx-auto">
        {GRITOS.map((g, i) => <button key={g} type="button" aria-label={`Birrete ${i + 1}`} onClick={(e) => { setThrown(thrown + 1); confetiDesde(e.currentTarget, { shape: 'birrete', count: 7, size: 16, force: 1.3, colors: ['#3d2c82', '#a83a7c', '#1f8f8a'] }); confetiDesde(e.currentTarget, { count: 20 }); }} className="tm-cosa h-20 sm:h-24 rounded-xl"><Birrete /></button>)}
      </div>
    </Tira>
  );
}
