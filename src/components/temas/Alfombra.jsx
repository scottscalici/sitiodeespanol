import { useRef, useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';

// A carpet of colored sawdust, like the ones in the streets of Antigua, Guatemala. What is
// painted in one corner appears in all four.
const COLS = 14;
const ROWS = 4; // of one corner; the whole carpet is twice as wide and twice as tall
const C = 20;
const COLORES = [['morado', '#8e44ad'], ['amarillo', '#f4c430'], ['rojo', '#d6303a'], ['verde', '#2f9e52'], ['azul', '#2f7fd0'], ['blanco', '#fffaf0']];
const TIERRA = '#6e4a2f';

// Diamonds inside diamonds, with a border: each start has its own colors and its own slant.
const ORDEN = [[1, 2, 2, 5, 0, 0, 1, 3, 3, 5, 4, 4], [5, 4, 4, 1, 3, 3, 5, 2, 2, 1, 0, 0], [2, 1, 1, 0, 5, 5, 4, 4, 1, 1, 3, 3]];
const pattern = (seed) => Array.from({ length: COLS * ROWS }, (_, i) => {
  const x = i % COLS;
  const y = Math.floor(i / COLS);
  if (x === 0 || y === 0) return (x + y) % 2 ? 1 : 0;
  const across = COLS - 1 - x;
  const up = ROWS - 1 - y;
  const ring = [across + up, across + up * 2, Math.abs((across % 8) - 4) + up][seed % 3];
  return ORDEN[seed % 3][ring % 12];
});

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#3d2a73, #8a5a9e 44%, #e6a87c 76%, #f8dca6)" adorno={{ tipo: 'papel', colores: ['#7a3fb0', '#f4ecff', '#a565cc', '#f2c230'] }} copos={COPOS.alfombra}>
      <Paisaje h={260} className="absolute inset-x-0 bottom-0 w-full h-[38vh]">
        {/* the volcano, the yellow arch and the low houses of Antigua */}
        <path d="M260 260 560 60q40-14 80 0l300 200Z" fill="#5f5482" /><path d="M560 60q40-14 80 0l44 30q-26 10-42-4-20 16-40 0-22 16-52 2Z" fill="#8b80ad" /><path d="M600 50q-16-16 4-26t-2-24" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity=".5" />
        <path d="M0 260v-84h250v84ZM950 260v-84h250v84Z" fill="#c9643f" /><path d="M0 176h250v-14H0ZM950 176h250v-14H950Z" fill="#8a3a26" /><path d="M250 260v-96h110v96ZM840 260v-96h110v96Z" fill="#e0a13a" />
        <g transform="translate(788 104) scale(.6)"><path d="M360 260V120h480v140h-86v-62a154 60 0 0 0-308 0v62Z" fill="#f0c04a" /><path d="M350 112h500v12H350Z" fill="#fff6dc" /><path d="M564 112V74h72v38Z" fill="#f0c04a" /><path d="M558 70q42-30 84 0v6h-84Z" fill="#c9643f" /><circle cx="600" cy="94" r="12" fill="#fffaf0" stroke="#8a3a26" strokeWidth="3" /><path d="M600 94v-8M600 94h5" stroke="#8a3a26" strokeWidth="2.500" /></g>
        {[40, 110, 180].map((x) => <path key={x} d={`M${x} 206h28v54h-28Z`} fill="#4f2a2a" />)}
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const [cells, setCells] = useState(() => pattern(0));
  const [seed, setSeed] = useState(0);
  const [color, setColor] = useState(1);
  const [touched, setTouched] = useState(false);
  const painting = useRef(false);

  const paint = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * COLS * 2);
    const y = Math.floor(((e.clientY - box.top) / box.height) * ROWS * 2);
    if (x < 0 || y < 0 || x >= COLS * 2 || y >= ROWS * 2) return;
    const i = Math.min(y, ROWS * 2 - 1 - y) * COLS + Math.min(x, COLS * 2 - 1 - x);
    setTouched(true);
    setCells((list) => (list[i] === color ? list : list.map((c, j) => (j === i ? color : c))));
  };
  const surprise = () => {
    setSeed(seed + 1);
    setCells(pattern(seed + 1));
  };

  return (
    <Tira
      titulo="Una alfombra para la calle"
      dice={touched ? { key: 'b', texto: 'Horas y horas de trabajo… y después la procesión camina por encima.' } : { key: 'a', texto: 'En Antigua, Guatemala, la gente las hace en la calle con aserrín de colores. Escoge un color y pinta.' }}
      fondo="linear-gradient(100deg, #4a2172, #7d3486 60%, #a85a3a)"
    >
      <div className="mt-3 flex flex-col lg:flex-row lg:items-center gap-4">
        <svg
          viewBox={`-6 -6 ${COLS * 2 * C + 12} ${ROWS * 2 * C + 12}`}
          role="img"
          aria-label="La alfombra"
          className="w-full lg:max-w-3xl cursor-crosshair rounded-lg shadow-lg"
          style={{ touchAction: 'pan-y', background: '#3d281b' }}
          onPointerDown={(e) => { painting.current = true; paint(e); }}
          onPointerMove={(e) => { if (painting.current && e.buttons) paint(e); }}
          onPointerUp={() => { painting.current = false; }}
        >
          {Array.from({ length: COLS * ROWS * 4 }, (_, i) => {
            const x = i % (COLS * 2);
            const y = Math.floor(i / (COLS * 2));
            const c = cells[Math.min(y, ROWS * 2 - 1 - y) * COLS + Math.min(x, COLS * 2 - 1 - x)];
            const fill = c === null ? TIERRA : COLORES[c][1];
            return <g key={i} transform={`translate(${x * C} ${y * C})`}><rect x=".8" y=".8" width={C - 1.6} height={C - 1.6} rx="2.500" fill={fill} />{(x + y) % 2 === 0 && <path d="M10 4l6 6-6 6-6-6Z" fill="#fff" opacity=".22" />}</g>;
          })}
        </svg>
        <div className="flex flex-wrap lg:flex-col items-center lg:items-start gap-3">
          <div role="radiogroup" aria-label="Color" className="grid grid-cols-6 lg:grid-cols-3 gap-2">
            {COLORES.map(([name, hex], i) => <button key={name} type="button" role="radio" aria-checked={color === i} aria-label={name} onClick={() => setColor(i)} className="tm-cosa w-11 h-11 rounded-full border-4" style={{ background: hex, borderColor: color === i ? '#fff' : 'rgba(0,0,0,.35)', transform: color === i ? 'scale(1.12)' : undefined }} />)}
          </div>
          <Boton onClick={surprise} className="bg-[#f4c430] text-[#3a1a5c]">Otro dibujo</Boton>
        </div>
      </div>
    </Tira>
  );
}
