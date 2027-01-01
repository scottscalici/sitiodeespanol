import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// The first days: a backpack to fill, and with each thing, a sentence that will be needed.
// Drawn around 0, 0, about 70 wide.
const COSAS = [
  { n: 'El lápiz', frase: '¿Me prestas un lápiz?', Arte: () => <g transform="rotate(35)"><path d="M-7-34h14v54H-7Z" fill="#f7b52b" /><path d="M-2.500-34h5v54h-5Z" fill="#ffd25a" /><path d="M-7 20h14L0 38Z" fill="#f3dfc0" /><path d="M-3 30h6l-3 8Z" fill="#2a1d3c" /><path d="M-7-42h14v9H-7Z" fill="#c9d3da" /><path d="M-7-52q7-5 14 0v10H-7Z" fill="#ff8fa8" /></g> },
  { n: 'El cuaderno', frase: '¿En qué página estamos?', Arte: () => <><path d="M-26-36h54v72h-54Z" fill="#2f7fd0" /><path d="M-14-22h32v16h-32Z" fill="#fff" /><path d="M-10-17h24M-10-11h16" stroke="#9fb3c4" strokeWidth="2.500" />{[-28, -14, 0, 14, 28].map((y) => <path key={y} d={`M-32 ${y}h12`} stroke="#c9d3da" strokeWidth="4" strokeLinecap="round" />)}</> },
  { n: 'La botella de agua', frase: '¿Puedo ir a beber agua?', Arte: () => <><path d="M-9-42H9v10H-9Z" fill="#2a1d3c" /><path d="M-15-22q0-10 9-10H6q9 0 9 10v50q0 9-9 9H-6q-9 0-9-9Z" fill="#36c9b5" /><path d="M-15-4h30v20h-30Z" fill="#fff" opacity=".85" /><path d="M0-1c5 6 6 8 6 11a6 6 0 0 1-12 0c0-3 1-5 6-11Z" fill="#2f7fd0" /></> },
  { n: 'La computadora', frase: 'No tengo batería. ¿Me presta un cargador?', Arte: () => <><path d="M-32-30h64v44h-64Z" fill="#39424e" /><path d="M-27-25h54v34h-54Z" fill="#a7e0f3" /><path d="M-14-14h26v14h-26ZM12-10h4v6h-4Z" fill="none" stroke="#d6252e" strokeWidth="3" /><path d="M-11-11h5v8h-5Z" fill="#d6252e" /><path d="M-40 14h80l-6 10h-68Z" fill="#c9d3da" /></> },
  { n: 'El diccionario', frase: '¿Cómo se dice «homework» en español?', Arte: () => <><path d="M-28-34h50q7 0 7 7v60h-52q-5 0-5-5Z" fill="#a3261c" /><path d="M-23 24h52v9h-52q-4 0-4-4.500t4-4.500Z" fill="#fff8e6" /><path d="M-16-18h34v18h-34Z" fill="#f7c52b" /><text y="-4" x="1" textAnchor="middle" fontSize="14" fontWeight="800" fontFamily="Georgia, serif" fill="#5c1018">A–Z</text></> },
  { n: 'El reloj', frase: '¿A qué hora termina la clase?', Arte: () => <><path d="M-22-26l-8-10M22-26l8-10" stroke="#8e44ad" strokeWidth="12" strokeLinecap="round" /><circle cy="2" r="31" fill="#8e44ad" /><circle cy="2" r="23" fill="#fff" /><path d="M0 2v-15M0 2l11 6" stroke="#2a1d3c" strokeWidth="4" strokeLinecap="round" /><path d="M-18 28l-7 9M18 28l7 9" stroke="#8e44ad" strokeWidth="6" strokeLinecap="round" /></> },
  { n: 'Los audífonos', frase: '¿Puede repetir, por favor?', Arte: () => <><path d="M-28 12v-10a28 30 0 0 1 56 0v10" fill="none" stroke="#2a1d3c" strokeWidth="8" /><rect x="-38" y="4" width="20" height="32" rx="9" fill="#e5397f" /><rect x="18" y="4" width="20" height="32" rx="9" fill="#e5397f" /></> },
  { n: 'El pase', frase: '¿Puedo ir al baño?', Arte: () => <g transform="rotate(-8)"><path d="M-34-22h68v44h-68Z" fill="#ffe08a" /><path d="M-34-22h68v12h-68Z" fill="#2fa35a" /><circle cx="-18" cy="2" r="5" fill="#2a1d3c" /><path d="M-26 16q0-8 8-8t8 8Z" fill="#2a1d3c" /><path d="M-2 0h28M-2 7h28M-2 14h16" stroke="#8a6a1c" strokeWidth="2.600" /></g> },
];
// Where each one sticks out of the backpack.
const LUGAR = [[-62, 62, -14], [-30, 70, -4], [62, 66, 8], [8, 62, 3], [34, 76, 6], [-48, 92, -8], [-4, 92, 0], [46, 98, 10]];

const Mochila = ({ seen }) => (
  <g transform="translate(600 0)">
    <ellipse cy="252" rx="150" ry="12" fill="#000" opacity=".2" />
    <path d="M-34 66q0-44 34-44t34 44" fill="none" stroke="#7a1a24" strokeWidth="12" /><path d="M-102 248q-22-110-2-170q8-20 40-20h128q32 0 40 20q20 60-2 170Z" fill="#7a1a24" />
    {seen.map((i) => { const { Arte } = COSAS[i]; const [x, y, turn] = LUGAR[i]; return <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}><g className="tm-dice"><Arte /></g></g>; })}
    <path d="M-106 110q106 26 212 0 14 62-2 130-2 10-14 10H-90q-12 0-14-10-16-68-2-130Z" fill="#d6303a" /><path d="M-106 110q106 26 212 0l2 12q-108 26-216 0Z" fill="#a81f2a" />
    <path d="M-64 168q64 14 128 0v58q0 10-10 10H-54q-10 0-10-10Z" fill="#b9242f" /><path d="M-64 168q64 14 128 0v9q-64 14-128 0Z" fill="#f7c52b" /><path d="M30 178v14" stroke="#fff3dc" strokeWidth="5" strokeLinecap="round" />
    <circle cx="-40" cy="150" r="12" fill="#f7c52b" /><path d="M-45 149q2-3 4 0M-39 149q2-3 4 0M-46 153q6 6 12 0" stroke="#5c3a0c" strokeWidth="2" fill="none" strokeLinecap="round" />
  </g>
);

const Arce = ({ x, y, s = 1, c }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-7 0v-62H7V0Z" fill="#6b4630" /><circle cx="-24" cy="-78" r="32" fill={c[0]} /><circle cx="24" cy="-82" r="34" fill={c[1]} /><circle cy="-112" r="34" fill={c[0]} /><circle cx="6" cy="-76" r="24" fill={c[1]} /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#2a78c2, #78bce8 46%, #cfeaf6 78%, #fff0cc)" adorno={{ tipo: 'banderines', colores: ['#f7c52b', '#d6303a', '#2f7fd0', '#2fa35a'] }} copos={COPOS.regreso}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[42vh]">
        <path d="M0 280v-70q240-40 560-16t640-14v100Z" fill="#8fc46a" />
        {/* the school on one side, and the bus that is always on time on the other */}
        <g transform="translate(118 226)"><path d="M-130 0v-92h260V0Z" fill="#c9674a" /><path d="M-136-98h272v10h-272Z" fill="#fff3dc" /><path d="M-32 0v-116L0-142l32 26V0Z" fill="#b5573c" /><path d="M-40-112 0-146l40 34-5 6L0-136l-35 30Z" fill="#fff3dc" /><circle cy="-104" r="12" fill="#fff" /><path d="M0-104v-8M0-104h6" stroke="#2a1d3c" strokeWidth="2.500" /><path d="M-14 0v-40a14 14 0 0 1 28 0V0Z" fill="#3a5a78" />{[-112, -78, 52, 86].map((x) => <g key={x}><path d={`M${x}-76h26v26h-26ZM${x}-38h26v26h-26Z`} fill="#cfeaf6" /></g>)}</g>
        <path d="M0 236h1200v44H0Z" fill="#59636e" /><path d="M0 256h1200" stroke="#fff" strokeWidth="5" strokeDasharray="34 26" opacity=".8" />
        <g transform="translate(1086 262)"><path d="M-104-78h180q24 0 24 24v40h-204Z" fill="#f7b52b" /><path d="M-104-42h204v7h-204Z" fill="#2a1d3c" />{[-92, -58, -24, 10].map((x) => <path key={x} d={`M${x}-68h26v20h-26Z`} fill="#cfeaf6" />)}<path d="M52-68h26q12 2 14 20H52Z" fill="#cfeaf6" />{[-60, 54].map((x) => <g key={x}><circle cx={x} cy="-10" r="18" fill="#2a1d3c" /><circle cx={x} cy="-10" r="7" fill="#c9d3da" /></g>)}</g>
        <Arce x={270} y={238} s={0.8} c={['#e8742c', '#f0a02c']} /><Arce x={930} y={236} s={0.75} c={['#d6442c', '#e8742c']} />
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  return (
    <Tira
      titulo="¿Qué llevas en la mochila?"
      dice={now === null ? { key: 'x', texto: 'Cada cosa viene con una frase que vas a necesitar este año. Mete todo.' } : { key: now, inicio: `${COSAS[now].n}:`, texto: `«${COSAS[now].frase}»` }}
      fondo="linear-gradient(100deg, #12406e, #1f6aa8 55%, #2f8f8a)"
      ancho="sm:max-w-[48%]"
      className="min-h-[35rem] sm:min-h-[24rem]"
      arte={<><div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-7 bg-[#8a5a36] border-t-4 border-[#c08a58]" /><Paisaje h={270} className="absolute right-0 bottom-0 w-full h-64 sm:h-[94%] sm:w-1/2"><Mochila seen={seen} /></Paisaje></>}
    >
      <div className="mt-2 grid grid-cols-4 gap-2 w-full sm:w-[48%] max-w-md">
        {COSAS.map(({ n, Arte }, i) => (
          <button key={n} type="button" aria-label={n} aria-pressed={seen.includes(i)} onClick={(e) => { if (!seen.includes(i) && seen.length === COSAS.length - 1) confetiDesde(e.currentTarget, { count: 90, force: 1.3 }); open(i); }} className={`tm-cosa h-[4.750rem] sm:h-24 rounded-xl border-2 ${seen.includes(i) ? 'border-dashed border-white/40' : 'border-transparent bg-white/15'}`}>
            <svg viewBox="-46 -58 92 102" aria-hidden="true" className="w-full h-full" opacity={seen.includes(i) ? 0.3 : 1}><Arte /></svg>
          </button>
        ))}
      </div>
      {seen.length === COSAS.length && <Boton onClick={clear} className="mt-3 self-start bg-[#f7c52b] text-[#12406e]">Vaciar la mochila</Boton>}
    </Tira>
  );
}
