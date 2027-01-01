import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';

// The second of February: whoever found the little figure in January's bread brings tamales.
// Each leaf opens on how another place makes them.
const TAMALES = [
  { pais: 'México', texto: 'En hoja de maíz, con pollo y salsa verde.', hoja: '#ecd9a0', borde: '#c9ab62', dentro: '#f7edd0', relleno: '#6b9b3c' },
  { pais: 'Oaxaca, México', texto: 'En hoja de plátano, con mole negro.', hoja: '#4f8f45', borde: '#2f6530', dentro: '#f3e3bb', relleno: '#4a2418' },
  { pais: 'Nicaragua', texto: 'Se llama nacatamal. Uno solo es un desayuno completo.', hoja: '#5fa34f', borde: '#37723a', dentro: '#f6e6b4', relleno: '#d6572f' },
  { pais: 'Venezuela', texto: 'Se llama hallaca y toda la familia ayuda a hacerla.', hoja: '#3f8447', borde: '#27592f', dentro: '#f2c84f', relleno: '#8f3a22' },
  { pais: 'Puerto Rico', texto: 'Se llaman pasteles, y la masa es de plátano y yautía.', hoja: '#6aa84f', borde: '#3f7a33', dentro: '#d99a3e', relleno: '#a8432a' },
  { pais: 'Ecuador', texto: 'Se llama humita: maíz tierno con queso.', hoja: '#dcd98c', borde: '#a9a54c', dentro: '#fbe58a', relleno: '#fff8dc' },
];

function Tamal({ tamal: { hoja, borde, dentro, relleno }, open }) {
  return (
    <svg viewBox="0 0 120 84" aria-hidden="true" className="w-full h-full">
      <ellipse cx="60" cy="74" rx="50" ry="8" fill="#000" opacity=".25" />
      {open ? (
        <>
          <path d="M8 60 24 26l38-10 38 12 14 30-28 16H34Z" fill={hoja} /><path d="M24 26 34 74M62 16v10M100 28 86 74" stroke={borde} strokeWidth="2.500" fill="none" />
          <rect x="28" y="32" width="64" height="32" rx="14" fill={dentro} /><path d="M40 46c6-9 32-10 40 0 3 8-36 11-40 0Z" fill={relleno} /><path d="M36 39c8-4 14-4 20-4" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" fill="none" />
          <path d="M44 20c-5-7 5-9 0-16M62 16c-5-7 5-9 0-16M80 20c-5-7 5-9 0-16" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".6" className="tm-vapor" />
        </>
      ) : (
        <>
          <path d="M14 46c0-16 20-24 46-24s46 8 46 24-20 26-46 26S14 62 14 46Z" fill={hoja} /><path d="M18 40c24 8 60 8 84 0M17 54c24 8 62 8 86 0M34 26l-8 40M86 26l8 40" stroke={borde} strokeWidth="2.200" fill="none" opacity=".8" />
          <path d="M44 21q6 25 0 50M76 21q-6 25 0 50" stroke="#f6eed8" strokeWidth="4" fill="none" /><path d="M44 30c-9-12-18-8-15-2s10 4 15 2c9-10 18-8 15-2s-10 4-15 2Z" fill="none" stroke="#f6eed8" strokeWidth="3" />
        </>
      )}
    </svg>
  );
}

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#17163d, #40254f 48%, #8c3f3a 80%, #cf7a33)" adorno={{ tipo: 'papel', colores: ['#f2b53c', '#fff3d6', '#e0702f', '#9fc5e8'] }} copos={COPOS.candelaria}>
      <Paisaje h={240} className="absolute inset-x-0 bottom-0 w-full h-[34vh]">
        <path d="M0 240V150h90v-40h70v40h110v-24h80v24h520v-30h86v30h104v-44h70v44h70v90Z" fill="#2b1636" opacity=".8" />
        {/* the church, and its square full of candles */}
        <g transform="translate(486 0)"><path d="M500 240V110h200v130Z" fill="#3a1c42" /><path d="M492 110V56l24-26 24 26v54ZM660 110V56l24-26 24 26v54ZM552 110q48-62 96 0Z" fill="#3a1c42" /><path d="M600 48V26M590 34h20M516 30V16M684 30V16" stroke="#3a1c42" strokeWidth="5" /><path d="M508 66a8 10 0 0 1 16 0v18h-16ZM676 66a8 10 0 0 1 16 0v18h-16ZM578 240v-52a22 24 0 0 1 44 0v52Z" fill="#ffc35a" /></g>
        {Array.from({ length: 30 }, (_, i) => <g key={i}><circle cx={20 + i * 40} cy={222 - (i % 3) * 9} r="12" fill="#ffc35a" opacity=".2" /><circle cx={20 + i * 40} cy={222 - (i % 3) * 9} r="3.500" fill="#ffe3a0" /></g>)}
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  const t = TAMALES[now];
  return (
    <Tira
      titulo="¿Quién trae los tamales?"
      dice={t ? { key: now, inicio: `${t.pais}.`, texto: t.texto } : { key: 'x', texto: 'En México, quien encuentra la figurita en la rosca de enero trae tamales el 2 de febrero. Abre uno.' }}
      fondo="linear-gradient(#2a1a4a, #6b2c3c 60%, #a35426)"
      arte={<><style>{'@media (prefers-reduced-motion: no-preference) { .tm-vapor { animation: tm-vapor 2.4s ease-in-out infinite; } } @keyframes tm-vapor { 50% { transform: translateY(-4px); opacity: .25; } }'}</style>
        <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 w-full h-48 sm:h-20"><defs><pattern id="mantel" width="60" height="40" patternUnits="userSpaceOnUse"><path d="M0 0h60v40H0Z" fill="#c2402f" /><path d="M0 20 15 8l15 12-15 12Z" fill="#f2b53c" /><path d="M30 20 45 8l15 12-15 12Z" fill="#2f8f82" /></pattern></defs><path d="M0 0h4000v300H0Z" fill="url(#mantel)" /><path d="M0 0h4000v9H0Z" fill="#fff3d6" /></svg></>}
    >
      <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2 max-w-4xl mx-auto w-full">
        {TAMALES.map((tamal, i) => (
          <button key={tamal.pais} type="button" onClick={() => open(i)} aria-label={seen.includes(i) ? tamal.pais : `Tamal ${i + 1}`} className={`tm-cosa rounded-xl p-1 ${now === i ? 'tm-salta bg-white/20' : ''}`}><Tamal tamal={tamal} open={seen.includes(i)} /></button>
        ))}
      </div>
      {seen.length === TAMALES.length && <Boton onClick={clear} className="mt-3 self-start bg-[#f2b53c] text-[#2a1a4a]">Otra vez</Boton>}
    </Tira>
  );
}
