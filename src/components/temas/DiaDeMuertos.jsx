import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// An ofrenda to set up, one thing at a time. Each says why it's there.
const Flor = ({ x = 0, y = 0, s = 1 }) => <g transform={`translate(${x} ${y}) scale(${s})`}>{Array.from({ length: 10 }, (_, i) => <ellipse key={i} cy="-11" rx="6" ry="9" fill={i % 2 ? '#f58a1f' : '#ffa62e'} transform={`rotate(${i * 36})`} />)}{Array.from({ length: 7 }, (_, i) => <ellipse key={i} cy="-6" rx="4" ry="6" fill="#ffc24a" transform={`rotate(${i * 51 + 20})`} />)}<circle r="3.500" fill="#d96a10" /></g>;
const Vela = ({ x = 0, y = 0, h = 34 }) => <g transform={`translate(${x} ${y})`}><circle cy={-h - 10} r="24" fill="#ffc35a" opacity=".25" /><path d={`M-7 0v${-h}H7V0Z`} fill="#fff3dc" /><path d={`M-7 ${-h}q3 9 6 1t8 4v-5Z`} fill="#e7cfa0" /><path d={`M0 ${-h - 21}c6 7 7 10 7 14a7 7 0 0 1-14 0c0-4 1-7 7-14Z`} fill="#ffb43c" /><path d={`M0 ${-h - 12}c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7Z`} fill="#fff3bf" /></g>;
// Each is drawn around 0, 0, standing on it, about 60 wide.
const COSAS = [
  { n: 'La foto', texto: 'es de la persona que recordamos. Va arriba, en el centro.', Arte: () => <><path d="M-27-70h54V0h-54Z" fill="#c98b2a" /><path d="M-21-64h42v58h-42Z" fill="#f3dfc0" /><path d="M-17-6q0-20 17-20t17 20Z" fill="#8e44ad" /><circle cy="-37" r="12" fill="#c98a62" /><path d="M-14-36q-2-18 14-18t14 18q-4-9-14-9t-14 9Z" fill="#ddd7d2" /><circle cy="-56" r="6" fill="#ddd7d2" /><path d="M-6-38q2-2 4 0M2-38q2-2 4 0M-4-31q4 4 8 0" fill="none" stroke="#5c3320" strokeWidth="1.800" strokeLinecap="round" /></>, pone: [[0, 86, 1]] },
  { n: 'Las velas', texto: 'son la luz que les enseña el camino.', Arte: () => <><Vela x={-16} h={26} /><Vela x={16} h={26} /><Vela h={42} /></>, pone: [[-58, 138, 0.8], [58, 138, 0.8]] },
  { n: 'El cempasúchil', texto: 'es la flor de los muertos. Su color y su olor los llevan a casa.', Arte: () => <><Flor x={-15} y={-16} /><Flor x={15} y={-16} /><Flor y={-40} /></>, pone: [[-100, 138, 0.8], [100, 138, 0.8], [-146, 246, 1], [146, 246, 1]] },
  { n: 'El pan de muerto', texto: 'lleva azúcar, y encima, unos «huesos» de masa.', Arte: () => <><ellipse cy="-4" rx="32" ry="6" fill="#fff" /><path d="M-28-6q0-34 28-34t28 34Z" fill="#c9782e" /><path d="M-22-16Q0-34 22-16M0-38v30" stroke="#e8a658" strokeWidth="8" strokeLinecap="round" fill="none" /><circle cy="-38" r="6.500" fill="#e8a658" />{[[-12, -14], [10, -26], [14, -10], [-8, -28]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.600" fill="#fff" />)}</>, pone: [[-62, 192, 0.9]] },
  { n: 'El vaso de agua', texto: 'es porque el viaje es largo y llegan con sed.', Arte: () => <><path d="M-16-50h32l-4 50h-24Z" fill="#dff3ff" opacity=".55" /><path d="M-14.500-34h29l-2.500 32h-24Z" fill="#6ec1ea" opacity=".85" /><path d="M-16-50h32l-4 50h-24Z" fill="none" stroke="#fff" strokeWidth="2.500" /><path d="M-9-28v20" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" /></>, pone: [[0, 192, 0.8]] },
  { n: 'La calavera de azúcar', texto: 'puede llevar un nombre en la frente: el de un muerto o el de un amigo.', Arte: () => <><path d="M0-58c20 0 29 14 29 29 0 10-6 15-10 17v12h-38v-12c-4-2-10-7-10-17 0-15 9-29 29-29Z" fill="#fff" /><circle cx="-12" cy="-28" r="8.500" fill="#e5397f" /><circle cx="12" cy="-28" r="8.500" fill="#1f9e8f" /><circle cx="-12" cy="-28" r="4" fill="#2a0d2c" /><circle cx="12" cy="-28" r="4" fill="#2a0d2c" /><path d="M0-20l4 7h-8Z" fill="#2a0d2c" /><path d="M-13-7h26M-8-10v6M0-10v6M8-10v6" stroke="#2a0d2c" strokeWidth="2" /><path d="M0-54q7 5 0 11-7-6 0-11Z" fill="#f7a823" /><path d="M-20-44q6-7 12-5M20-44q-6-7-12-5" stroke="#8e44ad" strokeWidth="2.500" fill="none" strokeLinecap="round" /></>, pone: [[62, 192, 0.9]] },
  { n: 'El papel picado', texto: 'se mueve con el aire. Dicen que así sabes que ya llegaron.', Arte: () => <><path d="M-32-62H32" stroke="#fff" strokeWidth="2" /><path fillRule="evenodd" d="M-29-62h58v48q-5 8-9.600 0-5 8-9.600 0-5 8-9.800 0-5 8-9.600 0-5 8-9.600 0-5 8-9.800 0ZM0-54a11 11 0 0 0-11 11c0 5 4 7 4 11H7c0-4 4-6 4-11A11 11 0 0 0 0-54ZM-22-50l4 5-4 5-4-5ZM22-50l4 5-4 5-4-5ZM-20-26h6v5h-6ZM14-26h6v5h-6Z" fill="#e5397f" /></>, pone: [] },
  { n: 'Su comida favorita', texto: 'puede ser mole, tamales o una pizza. Esta mesa es para ellos.', Arte: () => <><path d="M-33-24h66q-3 24-22 24h-22q-19 0-22-24Z" fill="#2f7fd0" /><path d="M-26-16l6 6 6-6 6 6 6-6 6 6 6-6 6 6 6-6" stroke="#fff" strokeWidth="2.500" fill="none" /><ellipse cy="-24" rx="33" ry="8" fill="#5c2413" /><path d="M-18-27q8-10 20-6 8-6 16 4-16 8-36 2Z" fill="#8a3a1c" />{[[-12, -29], [2, -31], [12, -28]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.800" fill="#fff3d6" />)}<path d="M-10-40c-4-6 4-8 0-14M8-40c-4-6 4-8 0-14" stroke="#fff" strokeWidth="2.600" fill="none" strokeLinecap="round" opacity=".6" /></>, pone: [[-86, 246, 0.95], [86, 246, 0.95]] },
];

const Altar = ({ seen }) => (
  <g transform="translate(600 0)">
    <radialGradient id="ofrenda"><stop stopColor="#ffb040" /><stop offset="1" stopColor="#ffb040" stopOpacity="0" /></radialGradient>
    <ellipse cy="150" rx="196" ry="170" fill="url(#ofrenda)" opacity={0.12 + seen.length * 0.07} />
    {/* the arch: green until the flowers come */}
    <path d="M-142 246V130Q-142 12 0 12t142 118v116" fill="none" stroke="#3f7a3a" strokeWidth="12" />
    {seen.includes(2) && Array.from({ length: 23 }, (_, i) => { const t = (i / 22) * Math.PI; return <Flor key={i} x={-Math.cos(t) * 142} y={134 - Math.sin(t) * 122} s={0.78} />; })}
    {seen.includes(6) && [-90, -45, 0, 45, 90].map((x, i) => <g key={x} transform={`translate(${x} ${66 - (90 - Math.abs(x)) * 0.34}) scale(.5)`}><path fillRule="evenodd" d="M-36-30h72V34q-9 11-18 0-9 11-18 0-9 11-18 0-9 11-18 0ZM0-18a13 13 0 0 0-13 13c0 6 5 8 5 13H8c0-5 5-7 5-13A13 13 0 0 0 0-18ZM-24 14h9v8h-9ZM15 14h9v8h-9Z" fill={['#e5397f', '#f7a823', '#8e44ad', '#1f9e8f', '#e8502f'][i]} /></g>)}
    {[[62, 86, 42, '#8e2a78'], [106, 138, 44, '#a8336a'], [150, 190, 46, '#c2455a']].map(([w, y, h, c]) => <g key={w}><path d={`M${-w} ${y}H${w}v${h + 10}H${-w}Z`} fill={c} /><path d={`M${-w - 4} ${y}H${w + 4}v8H${-w - 4}Z`} fill="#fff3dc" /><path d={`M${-w - 4} ${y + 8}${Array.from({ length: Math.round((w * 2 + 8) / 14) }, () => `q${(w * 2 + 8) / Math.round((w * 2 + 8) / 14) / 2} 9 ${(w * 2 + 8) / Math.round((w * 2 + 8) / 14)} 0`).join('')}Z`} fill="#fff3dc" /></g>)}
    {COSAS.flatMap(({ n, Arte, pone }, i) => (seen.includes(i) ? pone.map(([x, y, s]) => <g key={`${n}${x}`} transform={`translate(${x} ${y}) scale(${s})`}><g className="tm-dice"><Arte /></g></g>) : []))}
  </g>
);

const Mariposa = ({ x, y, s = 1, turn = 0 }) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>{[-1, 1].map((side) => <g key={side} transform={`scale(${side} 1)`}><path d="M1 0C10-22 30-24 34-14 36-4 18 4 1 2ZM1 2c12 0 22 8 18 16-6 8-16-4-18-14Z" fill="#f58a1f" stroke="#22101c" strokeWidth="3.500" /><path d="M4-2 26-14M4 3l11 9" stroke="#22101c" strokeWidth="2" /></g>)}<path d="M0-8V14" stroke="#22101c" strokeWidth="4.500" strokeLinecap="round" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#170a33, #471556 44%, #a3305f 76%, #f08a3c)" adorno={{ tipo: 'papel', colores: ['#f58a1f', '#e5397f', '#8e44ad', '#1f9e8f', '#f2c230'] }} copos={COPOS.muertos}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[44vh]">
        <circle cx="1090" cy="60" r="42" fill="#ffe9b8" /><circle cx="1078" cy="50" r="7" fill="#f0cf8e" /><circle cx="1102" cy="72" r="10" fill="#f0cf8e" />
        <path d="M0 280v-80q160-60 330-20t400 6 470-24v118Z" fill="#3a0f46" />
        {/* the cemetery, lit for the night */}
        {[[34, 206, 1], [110, 222, 0.8], [176, 208, 0.9], [1016, 212, 0.9], [1092, 206, 1.1], [1166, 222, 0.8]].map(([x, y, s], i) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>{i % 2 ? <path d="M-5-64H5v16h16v10H5V0H-5v-38h-16v-10h16Z" fill="#6c3a78" /> : <path d="M-22 0v-36a22 22 0 0 1 44 0V0Z" fill="#6c3a78" />}<Vela x={-30} h={12} /><Vela x={30} h={18} /></g>)}
        <Mariposa x={70} y={90} s={0.8} turn={-20} /><Mariposa x={1150} y={140} s={0.65} turn={24} /><Mariposa x={150} y={130} s={0.5} turn={12} />
        <path d="M0 280v-44q300-24 620-4t580-10v58Z" fill="#234a2c" />
        {Array.from({ length: 46 }, (_, i) => <Flor key={i} x={12 + i * 26.200} y={250 + ((i * 17) % 26)} s={0.75 + ((i * 7) % 4) / 10} />)}
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  const all = seen.length === COSAS.length;
  return (
    <Tira
      titulo="Pon la ofrenda"
      dice={now === null ? { key: 'x', texto: 'Una vez al año, los que ya no están vienen de visita. Prepara la mesa.' } : { key: now, inicio: COSAS[now].n, texto: COSAS[now].texto }}
      fondo="linear-gradient(#200d40, #551a5c 64%, #96345a)"
      ancho="sm:max-w-[48%]"
      className="min-h-[36rem] sm:min-h-[25rem]"
      arte={<Paisaje h={270} className="absolute right-0 bottom-0 w-full h-64 sm:h-[96%] sm:w-1/2"><Altar seen={seen} /></Paisaje>}
    >
      <div className="mt-2 grid grid-cols-4 gap-2 w-full sm:w-[48%] max-w-md">
        {COSAS.map(({ n, Arte }, i) => (
          <button key={n} type="button" aria-label={n} aria-pressed={seen.includes(i)} onClick={(e) => { if (!seen.includes(i)) confetiDesde(e.currentTarget, { shape: 'petalo', count: seen.length === COSAS.length - 1 ? 90 : 14, force: seen.length === COSAS.length - 1 ? 1.3 : 0.8, colors: ['#f58a1f', '#ffc24a', '#ffa62e'] }); open(i); }} className={`tm-cosa h-[4.750rem] sm:h-24 rounded-xl border-2 ${seen.includes(i) ? 'border-dashed border-white/40' : 'border-transparent bg-white/10'}`}>
            <svg viewBox="-42 -80 84 88" aria-hidden="true" className="w-full h-full" opacity={seen.includes(i) ? 0.3 : 1}><Arte /></svg>
          </button>
        ))}
      </div>
      {all && <Boton onClick={clear} className="mt-3 self-start bg-[#ffc24a] text-[#200d40]">Empezar otra vez</Boton>}
    </Tira>
  );
}
