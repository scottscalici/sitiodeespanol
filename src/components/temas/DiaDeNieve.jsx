import { useState } from 'react';
import { Boton, Tira, Paisaje } from './piezas';
import { confeti } from './confeti';

export { Cielo } from './Invierno';

// No school: a snowman, one piece at a time.
const PASOS = [
  ['¡No hay clases!', 'Entonces hay que hacer un muñeco de nieve. Empieza.'],
  ['Una bola grande.', 'La más grande que puedas empujar.'],
  ['Otra bola.', 'Más pequeña. Ya tiene barriga.'],
  ['La cabeza.', 'Por ahora no piensa mucho.'],
  ['Los ojos y la boca.', 'Ya te está juzgando.'],
  ['La nariz.', 'Una zanahoria. Cuidado con los conejos.'],
  ['Los brazos.', 'Dos ramas. Ya puede pedir la palabra.'],
  ['La bufanda y el gorro.', '¡Listo! Ahora entra y toma un chocolate caliente.'],
];
const BOTONES = ['Empezar', 'Seguir', 'La cabeza', 'Una cara', 'La nariz', 'Los brazos', 'Ropa'];

const Muneco = ({ step }) => (
  <g transform="translate(600 246)">
    <ellipse cy="2" rx="130" ry="12" fill="#a9cbe0" />
    {step > 0 && <g className="tm-dice"><ellipse cy="-44" rx="62" ry="52" fill="#fff" /><path d="M-50-20Q0 22 50-20 40 8 0 8t-50-28Z" fill="#d8ebf6" /></g>}
    {step > 5 && <g className="tm-dice" stroke="#6b4630" strokeWidth="7" strokeLinecap="round" fill="none"><path d="M-38-112-100-150M-82-139l-4-22M-82-139l-22 2M38-112l62-32M82-135l2-22M82-135l22 4" /></g>}
    {step > 1 && <g className="tm-dice"><circle cy="-112" r="44" fill="#fff" /><path d="M-34-90q34 30 68 0-10 24-34 24t-34-24Z" fill="#d8ebf6" /><circle cy="-112" r="4.500" fill="#2a3a4c" /><circle cy="-94" r="4.500" fill="#2a3a4c" /></g>}
    {step > 2 && <g className="tm-dice"><circle cy="-172" r="32" fill="#fff" /><path d="M-24-156q24 20 48 0-8 16-24 16t-24-16Z" fill="#d8ebf6" /></g>}
    {step > 3 && <g className="tm-dice" fill="#2a3a4c"><circle cx="-11" cy="-180" r="4" /><circle cx="11" cy="-180" r="4" />{[[-14, -160], [-7, -156], [0, -154], [7, -156], [14, -160]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.400" />)}</g>}
    {step > 4 && <path className="tm-dice" d="M0-174 34-167 0-164Z" fill="#f0852c" />}
    {step > 6 && <g className="tm-dice"><path d="M-30-148q30 16 60 0l4 12q-34 18-68 0Z" fill="#d6303a" /><path d="M12-136l18 46-14 6-14-46Z" fill="#b8242e" /><path d="M-30-192q0-26 30-26t30 26Z" fill="#2f7fd0" /><path d="M-33-198h66v12h-66Z" fill="#fff" /><circle cy="-222" r="9" fill="#fff" /></g>}
  </g>
);

export function Banda() {
  const [step, setStep] = useState(0);
  const over = step === PASOS.length - 1;
  const next = () => {
    if (step === PASOS.length - 2) confeti({ x: window.innerWidth < 640 ? 0.5 : 0.7, y: 0.5, count: 90, shape: 'lunar', colors: ['#ffffff', '#cfe8f7', '#9ccbe8'] });
    setStep(over ? 0 : step + 1);
  };
  return (
    <Tira
      titulo="Día de nieve"
      dice={{ key: step, inicio: PASOS[step][0], texto: PASOS[step][1] }}
      fondo="linear-gradient(#17406f, #3f86b8 70%, #8fc4e0)"
      ancho="sm:max-w-[48%]"
      className="min-h-[32rem] sm:min-h-[21rem]"
      arte={<><div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-10 bg-white" /><Paisaje h={270} className="absolute right-0 bottom-0 w-full h-72 sm:h-full sm:w-1/2">{Array.from({ length: 46 }, (_, i) => <circle key={i} cx={390 + ((i * 97) % 420)} cy={(i * 61) % 230} r={2 + (i % 3)} fill="#fff" opacity=".8" />)}<path d="M0 246q300-14 600-4t600-4v40H0Z" fill="#fff" /><Muneco step={step} /></Paisaje></>}
    >
      <Boton onClick={next} className="relative z-10 mt-4 self-start bg-[#ffe08a] text-[#17406f] text-lg! px-7!">{over ? 'Hacer otro' : BOTONES[step]}</Boton>
    </Tira>
  );
}
