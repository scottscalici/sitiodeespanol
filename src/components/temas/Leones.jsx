import { useState } from 'react';
import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { COPOS } from './copos';
import { confeti } from './confeti';

// Detroit in the playoffs. Every roar teaches one word of the game. The lion and the helmet
// are our own drawings, not the team's logo.
const RUGIDOS = [
  ['«¡Primera y diez!»', 'Un «first down». Se grita con el brazo hacia adelante.'],
  ['«El mariscal de campo».', 'Es el «quarterback». Tira el balón y recibe todas las culpas.'],
  ['«¡Anotación!»', 'Es un «touchdown». En la radio la gritan tres veces.'],
  ['«La captura».', 'Es un «sack»: tumban al mariscal con el balón en la mano. Duele solo verla.'],
  ['«El balón suelto».', 'Es un «fumble». Diez personas se tiran encima.'],
  ['«¡Intercepción!»', 'El otro equipo agarra el pase. Silencio total en el sofá.'],
  ['«El gol de campo».', 'Tres puntos con el pie. Nadie respira hasta que pasa.'],
  ['Los Leones.', 'Así se llama el equipo en español. Su color es «azul Honolulu», por el mar de Hawái.'],
];
const AZUL = '#0a86cc';
const COLORES = [AZUL, '#ffffff', '#b0b7bc', '#5cc0f5'];

const Casco = ({ x, y, s = 1, flip = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s * flip} ${s})`}>
    <path d="M-52 22q-14-76 44-78 50-2 56 46l2 14-34 4q-4 22 2 34-36 10-62 0-6-8-8-20Z" fill={AZUL} /><path d="M-52 22q-14-76 44-78 20-1 34 7-50 2-62 40-6 24 2 51-14-2-18-20Z" fill="#3fb0ee" opacity=".55" />
    <path d="M-22-54q36-8 60 26l-8 6Q8-50-28-46Z" fill="#15191f" /><path d="M-24-50q34-6 56 24" stroke="#c9d3da" strokeWidth="2.500" fill="none" />
    {/* claw marks where a logo would go */}
    <path d="M-34-22q10 12 8 34M-20-28q12 14 10 40M-6-30q12 14 10 38" stroke="#15191f" strokeWidth="6.500" strokeLinecap="round" fill="none" />
    <path d="M18 8 58 2M16 22l48-2M20 42q26 6 42-4M58 2q10 20 4 36M40 5q6 18 2 38" stroke="#15191f" strokeWidth="5.500" strokeLinecap="round" fill="none" /><circle cx="4" cy="22" r="6" fill="#15191f" />
  </g>
);

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#04101e, #06365c 42%, #0a78b8 76%, #9fcbe4)" adorno={{ tipo: 'banderines', colores: [AZUL, '#ffffff', '#15191f', '#b0b7bc'] }} copos={COPOS.leones}>
      <Paisaje h={300} className="absolute inset-x-0 bottom-0 w-full h-[40vh]">
        {/* downtown: the round towers by the river, and the bridge to Canada */}
        <g fill="#0a2740">{[[0, 112, 40], [44, 88, 44], [128, 102, 36], [168, 132, 46], [218, 166, 40], [940, 164, 44], [1158, 120, 46]].map(([x, y, w]) => <path key={x} d={`M${x} 262V${y}h${w}v${262 - y}Z`} />)}</g>
        <g><path d="M62 262V34q0-10 23-10t23 10v228Z" fill="#123f63" /><path d="M36 262V92q0-8 17-8t17 8v170ZM100 262V92q0-8 17-8t17 8v170Z" fill="#17507c" />{Array.from({ length: 16 }, (_, i) => <path key={i} d={`M66 ${44 + i * 13}h38`} stroke="#ffe08a" strokeWidth="2.200" strokeDasharray={`${3 + (i % 3) * 2} 5`} opacity=".8" />)}{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M40 ${100 + i * 13}h26M104 ${100 + i * 13}h26`} stroke="#bfe6fb" strokeWidth="2" strokeDasharray="3 5" opacity=".7" />)}<path d="M85 24V4" stroke="#c9d3da" strokeWidth="3" /></g>
        {Array.from({ length: 26 }, (_, i) => <path key={i} d={`M${6 + ((i * 47) % 240)} ${140 + ((i * 31) % 100)}h4v5h-4Z`} fill="#ffe08a" opacity=".7" />)}
        <g stroke="#c9d3da" fill="none"><path d="M1000 262V96M1016 262V96M1120 262V96M1136 262V96M1000 120h16M1000 150h16M1120 120h16M1120 150h16" strokeWidth="5" /><path d="M920 200Q980 190 1008 96q60 120 120 0 24 84 90 108" strokeWidth="4" /><path d="M900 214h320" strokeWidth="7" /><path d="M1030 136v78M1048 158v56M1068 164v50M1088 158v56M1106 136v78M984 158v56M964 180v34M1152 158v56M1172 182v32" strokeWidth="1.800" /></g>
        <path d="M0 254h1200v46H0Z" fill="#0f5c3a" />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 100} 254h50v46h-50Z`} fill="#147048" />)}{Array.from({ length: 25 }, (_, i) => <path key={i} d={`M${i * 50} 262v${i % 2 ? 10 : 32}`} stroke="#fff" strokeWidth="3.500" opacity=".85" />)}
        <Casco x={84} y={246} s={0.8} /><Casco x={1122} y={246} s={0.8} flip={-1} />
      </Paisaje>
    </Fondo>
  );
}

const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .le-rugido { animation: le-rugido .9s ease-out; transform-origin: 600px 150px; }
  .le-onda { animation: le-onda 1s ease-out both; transform-origin: 600px 186px; }
}
@keyframes le-rugido { 0% { transform: scale(.94); } 18% { transform: scale(1.1) rotate(-2deg); } 32% { transform: scale(1.08) rotate(2.500deg); } 46% { transform: scale(1.09) rotate(-2deg); } 62% { transform: scale(1.05) rotate(1.500deg); } 100% { transform: none; } }
@keyframes le-onda { from { opacity: .9; transform: scale(.35); } to { opacity: 0; transform: scale(1.5); } }
`;

const melena = (n, r1, r2, turn = 0) => Array.from({ length: n }, (_, i) => {
  const at = (k, r) => { const a = ((k / n) * 360 + turn) * (Math.PI / 180); return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; };
  return `${i ? 'L' : 'M'}${at(i, r1)}Q${at(i + 0.15, r2 * 0.94)} ${at(i + 0.5, r2)}`;
}).join('') + 'Z';

const Leon = ({ roar }) => (
  <g transform="translate(600 142)">
    <path d={melena(17, 98, 128)} fill="#10151c" /><path d={melena(17, 86, 114, 9)} fill="#075a8c" /><path d={melena(15, 74, 98, 3)} fill={AZUL} />
    <path d="M-62-46q-22-4-20-24 20-6 32 12ZM62-46q22-4 20-24-20-6-32 12Z" fill="#10151c" /><path d="M-62-52q-12-4-12-13 11-1 18 9ZM62-52q12-4 12-13-11-1-18 9Z" fill="#5cc0f5" />
    <path d="M0-72c40 0 62 26 60 58-2 40-26 78-60 78S-58 26-60-14C-62-46-40-72 0-72Z" fill="#dfe6eb" /><path d="M0-72c40 0 62 26 60 58-2 40-26 78-60 78 26-24 34-50 32-78-2-30-12-50-32-58Z" fill="#b9c4cc" />
    <path d="M-10-70Q0-44 10-70M-30-62q10 12 8 22M30-62q-10 12-8 22" stroke="#075a8c" strokeWidth="7" strokeLinecap="round" fill="none" />
    {/* brows and eyes */}
    <path d="M-50-28-14-12q-2 12-14 12-18-2-22-28Z" fill="#10151c" /><path d="M50-28 14-12q2 12 14 12 18-2 22-28Z" fill="#10151c" /><path d="M-38-17-17-8q-3 6-10 6-9-2-11-15ZM38-17 17-8q3 6 10 6 9-2 11-15Z" fill="#ffd84d" /><circle cx="-26" cy="-8" r="3.200" fill="#10151c" /><circle cx="26" cy="-8" r="3.200" fill="#10151c" />
    <path d="M-10-10q-6 18-10 24h40q-4-6-10-24Z" fill="#c9d3da" />
    {roar ? (
      <><path d="M-36 30Q0 12 36 30q4 34-10 50Q0 96-26 80-40 64-36 30Z" fill="#10151c" /><path d="M-20 76q4-24 20-24t20 24Q0 90-20 76Z" fill="#d6404c" /><path d="M-30 29l8 20 7-23ZM30 29l-8 20-7-23Z" fill="#fff" /><path d="M-20 81l4-14 8 17ZM20 81l-4-14-8 17Z" fill="#fff" /><path d="M-30 78Q0 102 30 78q-4 24-30 26-26-2-30-26Z" fill="#eef2f5" /></>
    ) : (
      <><path d="M-34 22Q-32 46 0 42q32 4 34-20-8-10-34-8-26-2-34 8Z" fill="#eef2f5" /><path d="M0 28v12q-10 12-24 4M0 40q10 12 24 4" stroke="#10151c" strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M-16 48q16 20 32 0Z" fill="#eef2f5" /></>
    )}
    <path d="M-19 12q19-10 38 0-2 16-19 20-17-4-19-20Z" fill="#10151c" /><path d="M-46 32l-30-6M-46 40l-30 4M46 32l30-6M46 40l30 4" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" />
  </g>
);

export function Banda() {
  const [roars, setRoars] = useState(0);
  const at = (roars - 1) % RUGIDOS.length;
  const roar = () => {
    setRoars(roars + 1);
    const last = (roars + 1) % RUGIDOS.length === 0;
    confeti({ x: window.innerWidth < 640 ? 0.5 : 0.7, y: 0.5, count: last ? 150 : 40, force: last ? 1.2 : 0.9, colors: COLORES });
  };
  return (
    <Tira
      titulo="¡Haz rugir al león!"
      dice={roars ? { key: roars, inicio: RUGIDOS[at][0], texto: RUGIDOS[at][1] } : { key: 'x', texto: 'Empiezan los playoffs y Detroit necesita ruido. Cada rugido trae una palabra para ver el partido en español.' }}
      fondo="linear-gradient(100deg, #081726, #0a3d66 55%, #0873b0)"
      ancho="sm:max-w-[48%]"
      className="min-h-[32rem] sm:min-h-[22rem]"
      arte={<><style>{CSS}</style>
        <svg aria-hidden="true" className="absolute inset-y-0 left-0 h-full w-full opacity-15"><path d="M0 0h9999v8H0ZM0 14h9999v3H0Z" fill="#c9d3da" /></svg>
        <Paisaje h={280} className="absolute right-0 bottom-0 w-full h-72 sm:h-full sm:w-1/2">
          <radialGradient id="foco-leon"><stop stopColor="#9fdcff" /><stop offset="1" stopColor="#9fdcff" stopOpacity="0" /></radialGradient><circle cx="600" cy="142" r="186" fill="url(#foco-leon)" opacity=".45" />
          <g key={roars}>{roars > 0 && [0, 0.15, 0.3].map((d) => <circle key={d} className="le-onda" style={{ animationDelay: `${d}s` }} cx="600" cy="186" r="120" fill="none" stroke="#fff" strokeWidth="6" opacity="0" />)}<g className={roars ? 'le-rugido' : ''}><Leon roar={roars > 0} /></g></g>
        </Paisaje></>}
    >
      <Boton onClick={roar} className="relative z-10 mt-4 self-start bg-white text-[#0a3d66] text-lg! px-8!">¡Ruge!</Boton>
      <p className="m-0 mt-3 text-base font-bold">{Math.min(roars, RUGIDOS.length)} de {RUGIDOS.length} palabras</p>
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={roar} className="absolute right-0 bottom-0 w-full h-72 sm:h-full sm:w-1/2 cursor-pointer" />
    </Tira>
  );
}
