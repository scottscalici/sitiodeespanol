import { useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confeti } from './confeti';

// Buñol, the last Wednesday of August: a white wall, and a truck full of tomatoes.
const MOST = 60; // splats on the wall at once
const SABES = [
  [0, 'Buñol, España.', 'El último miércoles de agosto, veinte mil personas se tiran tomates. Ahí está la pared.'],
  [1, '¡Buen tiro!', 'Regla número uno: antes de tirar el tomate, hay que aplastarlo. Así no duele.'],
  [6, 'Regla número dos:', 'ropa vieja y blanca. Después, adiós a esa ropa.'],
  [14, 'Son más de cien toneladas', 'de tomates. Llegan en camiones, muy maduros.'],
  [24, 'La batalla dura una hora.', 'Cuando suena la señal, nadie puede tirar ni uno más.'],
  [36, 'Luego llegan los bomberos', 'y lavan las calles. El ácido del tomate las deja muy limpias.'],
];

const Mancha = ({ x, y, size, turn }) => (
  <svg viewBox="-50 -50 100 120" aria-hidden="true" className="tm-salta absolute pointer-events-none" style={{ left: `${x}%`, top: `${y}%`, width: size, marginLeft: -size / 2, marginTop: -size * 0.5, rotate: `${turn}deg` }}>
    <path d="M0-26c8-14 16-10 14 2 12-8 24 0 14 10 14 0 14 14 2 14 8 12-2 20-12 10 0 14-14 16-16 2-8 10-22 4-14-8-14 2-18-12-4-14-12-8-4-20 6-14-4-14 6-16 10-2Z" fill="#d6252e" /><path d="M-8 20v22M10 18v34M0 20v14" stroke="#d6252e" strokeWidth="6" strokeLinecap="round" /><circle cx="-34" cy="-26" r="5" fill="#d6252e" /><circle cx="36" cy="-30" r="4" fill="#d6252e" /><circle cx="40" cy="22" r="5" fill="#d6252e" /><path d="M-10-12q8-8 18 0" stroke="#ff7a6a" strokeWidth="5" strokeLinecap="round" fill="none" />{[[-6, 2], [6, -2], [2, 9]].map(([cx, cy]) => <ellipse key={cx} cx={cx} cy={cy} rx="2" ry="3.200" fill="#ffd98a" />)}
  </svg>
);
const Tomate = ({ x, y, s = 1, c = '#d6302a' }) => <g transform={`translate(${x} ${y}) scale(${s})`}><circle r="17" cy="-15" fill={c} /><path d="M0-31q-9-4-13 3 8-2 13 5 5-7 13-5-4-7-13-3Z" fill="#3f8a3a" /><path d="M-10-18q1-6 6-7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".6" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#3aa0dc, #9cd6f0 46%, #ffe6b8 78%, #ffb38a)" adorno={{ tipo: 'banderines', colores: ['#d6252e', '#f7c52b', '#d6252e', '#ffffff'] }} copos={COPOS.tomatazo}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[44vh]">
        {Array.from({ length: 10 }, (_, i) => { const h = 120 + ((i * 41) % 70); return <g key={i} transform={`translate(${i * 120} 0)`}><path d={`M0 262V${262 - h}h120v${h}Z`} fill={['#fff6e6', '#ffe0b8', '#fff0d8'][i % 3]} /><path d={`M-4 ${262 - h}l64-26 64 26Z`} fill="#c9603c" />{[22, 74].map((x) => <g key={x}><path d={`M${x} ${288 - h}h26v34h-26Z`} fill="#3f6f8a" /><path d={`M${x - 5} ${322 - h}h36v5h-36Z`} fill="#8a4a2c" /></g>)}<path d="M44 262v-44h32v44Z" fill="#2f7a5a" /><circle cx={20 + ((i * 53) % 80)} cy={196 + ((i * 31) % 40)} r="9" fill="#d6252e" /><path d={`M${20 + ((i * 53) % 80)} ${196 + ((i * 31) % 40)}v20`} stroke="#d6252e" strokeWidth="5" strokeLinecap="round" /></g>; })}
        <path d="M0 250h1200v30H0Z" fill="#c8281f" /><path d="M0 250q60-12 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0v10H0Z" fill="#e0402f" />
        {Array.from({ length: 26 }, (_, i) => <Tomate key={i} x={16 + i * 46} y={276 - ((i * 5) % 12)} s={0.8 + ((i * 3) % 4) / 10} c={i % 3 ? '#d6302a' : '#e8503a'} />)}
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const [splats, setSplats] = useState([]);
  const [thrown, setThrown] = useState(0);
  const [, inicio, texto] = SABES.findLast(([from]) => thrown >= from);
  const key = SABES.findLastIndex(([from]) => thrown >= from);
  const land = (x, y, px, py) => {
    setSplats([...splats.slice(1 - MOST), { id: thrown, x, y, size: 64 + Math.random() * 54, turn: Math.random() * 50 - 25 }]);
    setThrown(thrown + 1);
    confeti({ x: px / window.innerWidth, y: py / window.innerHeight, count: 12, shape: 'lunar', size: 9, force: 0.6, colors: ['#d6252e', '#ff7a6a', '#b31c24'] });
  };
  const aim = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    land(((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100, e.clientX, e.clientY);
  };
  const random = (e) => {
    const box = e.currentTarget.closest('section').getBoundingClientRect();
    const x = 15 + Math.random() * 75;
    const y = 50 + Math.random() * 35;
    land(x, y, box.left + (box.width * x) / 100, box.top + (box.height * y) / 100);
  };
  return (
    <Tira
      titulo="¡Tomatazo!"
      dice={{ key, inicio, texto }}
      fondo="#fff6e6"
      ink="#5c1018"
      shade="rgba(255,255,255,.9)"
      className="min-h-[24rem] sm:min-h-[20rem]"
      arte={<><svg aria-hidden="true" className="absolute inset-0 w-full h-full"><defs><pattern id="pared" width="110" height="46" patternUnits="userSpaceOnUse"><path d="M0 45h110M30 0v45M85 0v22M58 22v23" stroke="#e8d0a8" strokeWidth="2" fill="none" /></pattern></defs><rect width="100%" height="100%" fill="url(#pared)" opacity=".6" /></svg>
        <div aria-hidden="true" onClick={aim} className="absolute inset-0 cursor-crosshair">{splats.map(({ id, ...s }) => <Mancha key={id} {...s} />)}</div></>}
    >
      <div className="mt-auto flex flex-wrap items-center gap-3">
        <Boton onClick={random} className="bg-[#d6252e] text-white text-lg! px-7!">Tirar un tomate</Boton>
        {thrown > 0 && <><span className="rounded-full bg-white px-4 py-2 text-base font-extrabold">{thrown} {thrown === 1 ? 'tomate' : 'tomates'}</span><Boton onClick={() => { setSplats([]); setThrown(0); }} className="bg-[#2f7fd0] text-white">Lavar la pared</Boton></>}
      </div>
    </Tira>
  );
}
