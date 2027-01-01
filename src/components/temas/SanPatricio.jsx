import { useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// A field of clovers with one of four leaves. Each one found tells a bit more about the Irish
// soldiers who fought for Mexico.
const HISTORIA = [
  ['¡Lo encontraste!', 'En 1846, muchos soldados irlandeses dejaron el ejército de Estados Unidos y pelearon por México.'],
  ['¡Otro!', 'Se llamaban el Batallón de San Patricio, y su bandera era verde.'],
  ['¡Tres de tres!', 'México todavía los recuerda con una ceremonia en San Ángel, en la capital.'],
];
const HOW_MANY = 30;
const any = (not) => {
  const i = Math.floor(Math.random() * HOW_MANY);
  return i === not ? (i + 7) % HOW_MANY : i;
};
const LEAF = 'M0 0C-20-7-23-30-11-31-4-32 0-25 0-22 0-25 4-32 11-31 23-30 20-7 0 0Z';

function Trebol({ leaves, n, found }) {
  const color = ['#2f9e52', '#3bad5f', '#278a47'][n % 3];
  return (
    <svg viewBox="-36 -36 72 80" aria-hidden="true" className="w-full h-full" style={{ transform: `rotate(${((n * 47) % 50) - 25}deg)` }}>
      {found && <circle r="35" fill="#ffe08a" opacity=".55" />}
      <path d="M0 0q2 24 10 40" fill="none" stroke="#1c6b38" strokeWidth="4" strokeLinecap="round" />
      {Array.from({ length: leaves }, (_, i) => <g key={i} transform={`rotate(${(360 / leaves) * i + (leaves === 4 ? 45 : 0)}) scale(${leaves === 4 ? 0.86 : 1})`}><path d={LEAF} fill={color} /><path d="M-10-19q10 8 20 0" fill="none" stroke="#a9e59a" strokeWidth="2.500" strokeLinecap="round" opacity=".8" /></g>)}
    </svg>
  );
}

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#2c7f8f, #7cc6b4 46%, #d3eec2 78%, #f6f8d8)" adorno={{ tipo: 'treboles' }} copos={COPOS['san-patricio']}>
      <Paisaje h={260} className="absolute inset-x-0 bottom-0 w-full h-[38vh]">
        <g fill="none" strokeWidth="15" opacity=".55">{['#e5534b', '#f2933a', '#f6d04d', '#57b36a', '#4a90d9', '#8a63c9'].map((c, i) => <path key={c} d={`M${180 + i * 15} 260a${420 - i * 15} ${250 - i * 15} 0 0 1 ${840 - i * 30} 0`} stroke={c} />)}</g>
        <path d="M0 260v-70q240-76 480-20t420-20 300 20v90Z" fill="#4fae63" /><path d="M0 260v-40q300-56 640-14t560-22v76Z" fill="#2f8a4b" /><path d="M0 260v-14q340-34 700-6t500-10v30Z" fill="#1c6b38" />
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const [where, setWhere] = useState(any);
  const [found, setFound] = useState(0); // how many so far
  const [here, setHere] = useState(false); // the one on screen is already found
  const [tries, setTries] = useState(0);
  const dice = here
    ? { key: `s${found}`, inicio: HISTORIA[found - 1][0], texto: HISTORIA[found - 1][1] }
    : { key: `b${found}-${Math.min(tries, 1)}`, texto: tries ? 'Ese tiene tres. Sigue buscando.' : found ? 'Hay otro. ¿Dónde está?' : 'Uno de estos tréboles tiene cuatro hojas. ¿Dónde está?' };

  const look = (i, e) => {
    if (here) return;
    if (i !== where) { setTries(tries + 1); return; }
    confetiDesde(e.currentTarget, { shape: 'trebol', count: 30, colors: ['#8bd67f', '#ffe08a', '#d8f5a8', '#3fae5c'] });
    setHere(true);
    setFound(found + 1);
  };
  const next = () => {
    if (found === HISTORIA.length) setFound(0);
    setHere(false);
    setTries(0);
    setWhere(any(where));
  };

  return (
    <Tira titulo="El trébol de la suerte" dice={dice} fondo="linear-gradient(#0f4a2e, #17693f)" className="min-h-[20rem]">
      <div className="mt-2 grid grid-cols-6 sm:grid-cols-10 lg:grid-cols-15 gap-x-1 gap-y-0.5 w-full">
        {Array.from({ length: HOW_MANY }, (_, i) => <button key={i} type="button" onClick={(e) => look(i, e)} aria-label={`Trébol ${i + 1}`} className="tm-cosa h-12 sm:h-14 min-w-11 rounded-xl"><Trebol n={i + found * 11} leaves={i === where ? 4 : 3} found={here && i === where} /></button>)}
      </div>
      <div className="min-h-11 mt-2">{here && <Boton onClick={next} className="bg-[#ffe08a] text-[#0f4a2e]">{found === HISTORIA.length ? 'Otra vez' : 'Buscar otro'}</Boton>}</div>
    </Tira>
  );
}
