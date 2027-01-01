import { useEffect, useRef, useState } from 'react';
import Fuegos from './Fuegos';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { fuegos } from './fuegos';

// The last night in Valencia: a monument, a string of firecrackers, and what is left.
// quieta -> mecha (the crackers go off, one by one) -> fuego -> ceniza
const PETARDOS = 12;
const DICE = {
  quieta: 'En Valencia, España, trabajan un año en estas figuras. La noche del 19 de marzo, las queman. Te toca a ti.',
  mecha: '¡Pum, pum, pum! Eso es una traca.',
  fuego: 'Los bomberos están cerca, por si acaso.',
  ceniza: 'Y mañana empiezan a pensar en las del próximo año.',
};

const Llama = ({ x, y = 236, s = 1, i }) => <g transform={`translate(${x} ${y}) scale(${s})`}><g className={`fa-llama fa-l${i % 3}`}><path d="M0 0c-34-6-34-46-14-70 2 16 8 18 12 14C-8-84 4-104 14-118c0 30 26 44 24 82C37-14 22 0 0 0Z" fill="#ff6a1a" /><path d="M2 0c-20-4-20-28-8-44 2 10 6 10 8 6 0-18 6-26 10-34 2 20 14 28 12 48C23-8 14 0 2 0Z" fill="#ffb52e" /><path d="M6 0C-4-2-4-14 2-24c4 6 6 6 6 2 8 8 8 20-2 22Z" fill="#fff2b0" /></g></g>;

// This year's monument: a phone, asleep on a mountain of homework.
const Falla = () => (
  <g>
    <path d="M-120 236h240v-22h-240Z" fill="#8a5a2b" /><path d="M-120 214h240v8h-240Z" fill="#f2c230" />
    <path d="M-92 184h184v30H-92Z" fill="#2f7fd0" /><path d="M-86 190H92v18H-86Z" fill="#fffdf4" /><path d="M-86 196H92M-86 202H92" stroke="#cfc6ad" strokeWidth="1.500" />
    <path d="M-76 156H84v28H-76Z" fill="#d6252e" /><path d="M-76 162h154v16H-76Z" fill="#fffdf4" /><path d="M-76 167h154M-76 172h154" stroke="#cfc6ad" strokeWidth="1.500" />
    <path d="M-82 130H62v26H-82Z" fill="#1f9e8f" /><path d="M-76 136H62v14H-76Z" fill="#fffdf4" /><path d="M-76 143H62" stroke="#cfc6ad" strokeWidth="1.500" />
    {/* the phone, in a nightcap */}
    <g transform="translate(-6 76) rotate(-9)"><rect x="-40" y="-60" width="80" height="116" rx="13" fill="#2a1a4a" /><rect x="-33" y="-50" width="66" height="94" rx="5" fill="#ffd25a" /><path d="M-20-12q8 8 16 0M6-12q8 8 16 0" stroke="#2a1a4a" strokeWidth="4.500" fill="none" strokeLinecap="round" /><ellipse cx="2" cy="16" rx="8" ry="10" fill="#8f1426" /><circle cx="-22" cy="6" r="6" fill="#ff8f6a" /><circle cx="24" cy="6" r="6" fill="#ff8f6a" /><path d="M-44-54Q0-92 44-54q-12-44 34-46-6-16-34-10-60 6-88 56Z" fill="#7a3fb0" /><path d="M-46-58q46-22 92 0l-3 11q-43-20-86 0Z" fill="#fff" /><circle cx="80" cy="-96" r="10" fill="#fff" /></g>
    <path d="M52 66h18L52 88h18M78 40h24L78 68h24" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
    <path d="M-40 92c-28 0-40 12-44 34M38 94c20 4 30 16 34 36" stroke="#2a1a4a" strokeWidth="9" fill="none" strokeLinecap="round" />
  </g>
);

const CSS = `
.fa-todo { transform-box: fill-box; transform-origin: 50% 100%; }
@media (prefers-reduced-motion: no-preference) {
  .fa-llama { animation: fa-llama .5s ease-in-out infinite alternate; transform-origin: 0 0; }
  .fa-l1 { animation-duration: .38s; } .fa-l2 { animation-duration: .62s; }
  .fa-todo { transition: transform 4.4s ease-in, opacity 4.4s ease-in, filter 2s; }
  .fa-fuego { transition: opacity 1s; }
}
@keyframes fa-llama { from { transform: scale(1, .86) skewX(-4deg); } to { transform: scale(.92, 1.08) skewX(5deg); } }
`;

export function Cielo() {
  return (
    <>
      <Fondo sky="linear-gradient(#150a24, #3a1136 46%, #8a2a2a 80%, #d9691f)" adorno={{ tipo: 'banderines', colores: ['#f7b52b', '#d6252e', '#f4f0e4'] }}>
        <Paisaje h={240} className="absolute inset-x-0 bottom-0 w-full h-[34vh]">
          <path d="M0 240V130h60V90h60v40h70v-22h90v60h80V80l30-26 30 26v88h70v-30h110v-36h70v66h60V60q30-40 60 0v100h100v-40h80v24h70V96h80v34h80v110Z" fill="#22091f" opacity=".85" />
          {Array.from({ length: 34 }, (_, i) => <path key={i} d={`M${24 + i * 35} ${178 + ((i * 29) % 44)}h8v12h-8Z`} fill="#ffc35a" opacity={i % 3 ? 0.75 : 0.35} />)}
        </Paisaje>
      </Fondo>
      <Fuegos every={7} className="fixed inset-0 z-[2]" />
    </>
  );
}

export function Banda() {
  const [phase, setPhase] = useState('quieta');
  const [lit, setLit] = useState(0);
  const string = useRef(null);

  useEffect(() => {
    if (phase === 'mecha') {
      const timer = setTimeout(() => {
        if (lit === PETARDOS) { setPhase('fuego'); return; }
        const box = string.current?.getBoundingClientRect();
        if (box) fuegos({ x: (box.left + (box.width * (PETARDOS - lit)) / (PETARDOS + 1)) / window.innerWidth, y: Math.max(0.05, 0.12 + (lit % 3) * 0.07), power: 0.5 });
        setLit(lit + 1);
      }, 170);
      return () => clearTimeout(timer);
    }
    if (phase === 'fuego') {
      fuegos({ count: 10, gap: 420, front: true });
      const timer = setTimeout(() => setPhase('ceniza'), 4600);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [phase, lit]);

  const burning = phase === 'fuego';
  const gone = phase === 'ceniza';
  return (
    <Tira
      titulo="La noche del fuego"
      dice={{ key: phase, texto: DICE[phase] }}
      fondo="linear-gradient(#22102f, #5e1a30 62%, #a8461c)"
      ancho="sm:max-w-[46%]"
      className="min-h-[30rem] sm:min-h-[21rem]"
      arte={<><style>{CSS}</style>
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-8 bg-[#2c1020]" />
        <Paisaje h={260} align="xMidYMax" className="absolute right-0 bottom-0 h-52 w-full sm:h-full sm:w-1/2">
          <defs><radialGradient id="brasa"><stop stopColor="#ff8a2a" /><stop offset="1" stopColor="#ff8a2a" stopOpacity="0" /></radialGradient></defs>
          <g transform="translate(600 0)">
            <circle cy="150" r="250" fill="url(#brasa)" className="fa-fuego" opacity={burning ? 0.8 : 0.22} />
            <g className="fa-todo" style={burning || gone ? { transform: 'scale(1, .06)', opacity: 0, filter: 'brightness(.25)' } : undefined}><g transform="translate(0 40) scale(.83)"><Falla /></g></g>
            {gone && <g><path d="M-120 238q30-22 62-14 30-20 64-4 34-16 62 4 30-4 52 14Z" fill="#4a3a40" /><path d="M-70 228l24-16M30 226l-20-14M70 230l12-16" stroke="#2a1d22" strokeWidth="7" strokeLinecap="round" /><path d="M-30 206c-12-16 12-24 0-42M26 202c-12-16 12-24 0-42" stroke="#cbbcc0" strokeWidth="6" fill="none" strokeLinecap="round" opacity=".45" /></g>}
            <g className="fa-fuego" opacity={burning ? 1 : 0}>{[[-96, 1], [-50, 1.35], [0, 1.7], [48, 1.4], [94, 1.05], [-24, 1.1], [26, 1]].map(([x, s], i) => <Llama key={x} x={x} s={s} i={i} />)}</g>
          </g>
        </Paisaje></>}
    >
      <div className="sm:w-1/2 mt-3">
        <svg ref={string} viewBox="0 0 390 44" aria-hidden="true" className="w-full max-w-md">
          <path d="M6 12q190 26 378 0" fill="none" stroke="#f2d9a8" strokeWidth="3" />
          {Array.from({ length: PETARDOS }, (_, i) => {
            const spent = i >= PETARDOS - lit;
            return <g key={i} transform={`translate(${30 + i * 30} ${16 + Math.sin(((i + 0.5) / PETARDOS) * Math.PI) * 9})`}>{spent ? <path d="M-4 0l-5 9M0 0v11M4 0l5 9" stroke="#8a6a70" strokeWidth="2" /> : <><path d="M-5 0H5v22H-5Z" fill={i % 2 ? '#d6252e' : '#f7b52b'} /><path d="M-5 5H5M-5 17H5" stroke="#fff" strokeWidth="2" opacity=".7" /></>}</g>;
          })}
        </svg>
        <div className="min-h-11 mt-1">
          {phase === 'quieta' && <Boton onClick={() => setPhase('mecha')} className="bg-[#f7b52b] text-[#2c1020]">Encender la mecha</Boton>}
          {gone && <Boton onClick={() => { setLit(0); setPhase('quieta'); }} className="bg-[#f7b52b] text-[#2c1020]">Construir otra</Boton>}
        </div>
      </div>
    </Tira>
  );
}
