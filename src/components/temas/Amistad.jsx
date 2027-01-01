import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// Notes hung out on a line, each with something good to tell a friend.
const NOTAS = ['Qué bueno verte hoy.', 'Me caes muy bien.', 'Gracias por ayudarme.', 'Siempre me haces reír.', 'Me gusta trabajar contigo.', 'Cuenta conmigo.', 'Te guardé un lugar.', 'Eres muy buena onda.'];
const COLORES = ['#ffe3ea', '#ffd0dc', '#fff4e0', '#ffdfe0'];

function Sobre({ open, color }) {
  return (
    <svg viewBox="0 0 100 96" aria-hidden="true" className="w-full h-full">
      <path d="M46 0h8v20h-8Z" fill="#d9a05b" /><path d="M46 8h8" stroke="#8a5a2b" strokeWidth="2.500" />
      <ellipse cx="50" cy="90" rx="38" ry="4" fill="#000" opacity=".15" />
      {open ? (
        <><path d="M8 46 50 14l42 32v40H8Z" fill="#c9405f" /><path d="M18 22h64v44H18Z" fill="#fffdf8" /><path d="M50 56c-16-10-15-22-7-23 4 0 6 2 7 4 1-2 3-4 7-4 8 1 9 13-7 23Z" fill="#e5395f" /><path d="M8 46l42 26 42-26v40H8Z" fill={color} /><path d="m8 86 34-24M92 86 58 62" stroke="#e79aae" strokeWidth="2" /></>
      ) : (
        <><path d="M8 20h84v66H8Z" fill={color} /><path d="m8 86 34-30M92 86 58 56" stroke="#e79aae" strokeWidth="2" /><path d="m8 20 42 38 42-38Z" fill="#fff" stroke="#e79aae" strokeWidth="2" /><path d="M50 68c-13-8-12-18-6-19 3 0 5 2 6 3 1-1 3-3 6-3 6 1 7 11-6 19Z" fill="#e5395f" /></>
      )}
    </svg>
  );
}

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#8d2450, #d3587a 42%, #f7a79b 76%, #ffdcb8)" adorno={{ tipo: 'corazones' }} copos={COPOS.amistad}>
      <Paisaje h={220} className="absolute inset-x-0 bottom-0 w-full h-[30vh]">
        <circle cx="600" cy="150" r="90" fill="#fff0cf" opacity=".7" />
        <path d="M0 220v-60q200-70 420-24t420-16 360 24v76Z" fill="#c24a6c" opacity=".55" /><path d="M0 220v-30q300-50 620-12t580-20v62Z" fill="#8d2450" opacity=".6" />
        {/* two friends on a bench */}
        <g transform="translate(1036 118)" fill="#5c1436"><path d="M-10 46h104v7H-10ZM-10 62h104v7H-10ZM-4 53h7v36h-7ZM81 53h7v36h-7Z" /><circle cx="24" cy="10" r="11" /><path d="M10 50q0-28 14-28t14 28Z" /><circle cx="60" cy="8" r="11" /><path d="M46 50q0-30 14-30t14 30ZM36 30q12-8 20 0l-2 6q-8-6-16 0Z" /></g>
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  return (
    <Tira
      titulo="Dile algo a un amigo"
      dice={now === null ? { key: 'x', texto: 'En muchos países, este día también es de la amistad. Abre una nota y dísela a alguien hoy.' } : { key: now, inicio: `«${NOTAS[now]}»`, texto: 'Ahora díselo a alguien.' }}
      fondo="linear-gradient(100deg, #9c1f4c, #cf4468 60%, #e77b73)"
    >
      <div className="relative mt-4 grid grid-cols-4 md:grid-cols-8 gap-x-2 gap-y-4 w-full">
        <span aria-hidden="true" className="absolute inset-x-0 top-1.5 h-0.5 bg-white/80" />
        {NOTAS.map((nota, i) => (
          <button key={nota} type="button" aria-label={seen.includes(i) ? nota : `Nota ${i + 1}`} onClick={(e) => { if (!seen.includes(i)) confetiDesde(e.currentTarget, { shape: 'corazon', count: 12, colors: ['#ffffff', '#ffc2d1', '#ff8fab', '#ffd25a'] }); open(i); }} className={`tm-cosa relative min-h-11 rounded-xl ${now === i ? 'tm-salta' : ''}`}><Sobre open={seen.includes(i)} color={COLORES[i % 4]} /></button>
        ))}
      </div>
      {seen.length === NOTAS.length && <Boton onClick={clear} className="mt-3 self-start bg-white text-[#9c1f4c]">Otra vez</Boton>}
    </Tira>
  );
}
