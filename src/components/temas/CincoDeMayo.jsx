import { useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confeti } from './confeti';

// Six things people say about the fifth of May, one on each paper of the string.
const FRASES = [
  ['Es el día de la independencia de México.', false, 'La independencia se celebra el 16 de septiembre.'],
  ['México ganó una batalla contra Francia.', true, 'Fue el 5 de mayo de 1862.'],
  ['México tenía más soldados que Francia.', false, 'Tenía menos, y ganó.'],
  ['Hoy hay más fiestas en Estados Unidos que en México.', true, 'En la mayor parte de México es un día normal.'],
  ['Todos los mexicanos tienen el día libre.', false, 'Las escuelas cierran, pero mucha gente trabaja.'],
  ['La guerra terminó ese día.', false, 'Francia volvió un año después con muchos más soldados.'],
];
const COLORES = ['#e5397f', '#f7a823', '#1f9e8f', '#7a3fb0', '#e8502f', '#2f7fd0'];

const Papel = ({ color, state }) => (
  <svg viewBox="0 0 100 108" aria-hidden="true" className="w-full h-auto drop-shadow">
    <path fillRule="evenodd" fill={color} d="M2 0h96v90q-8 14-16 0-8 14-16 0-8 14-16 0-8 14-16 0-8 14-16 0-8 14-16 0ZM12 12l6 8-6 8-5-8ZM88 12l6 8-6 8-5-8ZM26 74h10v8H26ZM45 74h10v8H45ZM64 74h10v8H64ZM10 50l5 8-5 8-5-8ZM90 50l5 8-5 8-5-8Z" />
    {state === undefined ? <path d="M50 20c16 0 26 11 26 24S66 68 50 68 24 57 24 44s10-24 26-24Zm-9 16c1-9 20-9 18 2-1 7-9 6-9 12M50 57v2" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" /> : <><circle cx="50" cy="44" r="25" fill="#fff" />{state ? <path d="m38 45 9 9 16-19" fill="none" stroke="#1d8a4e" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /> : <path d="m40 34 20 20M60 34 40 54" stroke="#d6252e" strokeWidth="7" strokeLinecap="round" />}</>}
  </svg>
);

const Cacto = ({ x, s = 1 }) => <g transform={`translate(${x} 262) scale(${s})`}><path d="M-13 0v-92a13 13 0 0 1 26 0V0Z" fill="#2f8a4b" /><path d="M-13-34h-12a11 11 0 0 1-11-11v-18M13-50h12a11 11 0 0 0 11-11v-14" fill="none" stroke="#2f8a4b" strokeWidth="15" strokeLinecap="round" /><path d="M-4-88v84M5-88v84" stroke="#8bd67f" strokeWidth="2" opacity=".6" /><circle cy="-106" r="8" fill="#e5397f" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#1f8fa8, #7fd0c4 42%, #ffe0a0 76%, #f7a86a)" adorno={{ tipo: 'papel' }} copos={COPOS['cinco-mayo']}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[42vh]">
        <path d="M120 260 400 70q26-12 52 0l280 190Z" fill="#8a6f9c" /><path d="M400 70q26-12 52 0l46 32q-24 10-40-6-16 18-34 2-20 16-52 2Z" fill="#fff" /><path d="M620 260 830 120l60-10 40 24 190 126Z" fill="#9f83ac" /><path d="m830 120 60-10 40 24-30 2-20-8-24 12Z" fill="#fff" />
        <path d="M0 260v-26q300-40 620-14t580-16v56Z" fill="#d99a4e" /><path d="M0 280v-26q340-26 700-6t500-10v42Z" fill="#b8703a" />
        {[[60, 1], [190, 0.65], [330, 0.5], [900, 0.55], [1020, 0.75], [1140, 1.05]].map(([x, s]) => <Cacto key={x} x={x} s={s} />)}
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const [answers, setAnswers] = useState([]); // what was said, in order
  const [told, setTold] = useState(false); // the last one has been explained
  const at = answers.length - (told ? 1 : 0);
  const over = at >= FRASES.length;
  const right = answers.filter((a, i) => a === FRASES[i][1]).length;
  const [frase, truth, why] = FRASES[Math.min(at, FRASES.length - 1)];

  const say = (answer) => {
    setAnswers([...answers, answer]);
    setTold(true);
    if (answer === truth) confeti({ x: 0.5, y: 0.45, count: 30, force: 0.8 });
  };
  const dice = over
    ? { key: 'fin', inicio: `${right} de ${FRASES.length}.`, texto: right === FRASES.length ? 'Ahora explícaselo a tu familia.' : 'Ahora ya sabes más que mucha gente.' }
    : told
      ? { key: `r${at}`, inicio: `${answers[at] === truth ? '¡Exacto!' : 'Casi.'} ${truth ? 'Es verdad.' : 'Es un mito.'}`, texto: why }
      : { key: `p${at}`, inicio: `${at + 1}.`, texto: frase };

  return (
    <Tira titulo="¿Verdad o mito?" dice={dice} fondo="linear-gradient(100deg, #0e5c40, #1a7a55 50%, #a3283a)">
      <div className="relative mt-3 grid grid-cols-6 gap-1 sm:gap-3 w-full max-w-3xl">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-white/80" />
        {FRASES.map((f, i) => <div key={f[0]} style={{ opacity: !over && i > at ? 0.5 : 1, transform: !over && i === at ? 'scale(1.06)' : undefined, transformOrigin: 'top' }}><Papel color={COLORES[i]} state={i < answers.length ? answers[i] === f[1] : undefined} /></div>)}
      </div>
      <div className="mt-4 flex gap-3 min-h-11">
        {over
          ? <Boton onClick={() => { setAnswers([]); setTold(false); }} className="bg-white text-[#0e5c40]">Otra vez</Boton>
          : told
            ? <Boton onClick={() => setTold(false)} className="bg-white text-[#0e5c40]">{at === FRASES.length - 1 ? 'Terminar' : 'Siguiente'}</Boton>
            : <><Boton onClick={() => say(true)} className="bg-white text-[#0e5c40]">Es verdad</Boton><Boton onClick={() => say(false)} className="bg-[#ffe08a] text-[#7a1526]">Es un mito</Boton></>}
      </div>
    </Tira>
  );
}
