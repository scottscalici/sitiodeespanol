import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confeti } from './confeti';

// Seville at midnight, when they turn the lights on. Each lantern is a word of the fair, and
// the big gate lights up as they do.
const FAROLILLOS = [
  ['La portada', 'es la puerta de la feria, con miles y miles de luces.'],
  ['Una caseta', 'es una casita de tela para comer y bailar. Hay más de mil.'],
  ['El albero', 'es la tierra amarilla del suelo. Adiós, zapatos blancos.'],
  ['Los lunares', 'son los puntos del vestido. Cuantos más, mejor.'],
  ['El abanico', 'es aire acondicionado de bolsillo.'],
  ['Las sevillanas', 'se bailan en cuatro partes, siempre en parejas.'],
  ['Los buñuelos', 'se comen de madrugada, con chocolate caliente.'],
  ['Los caballos', 'pasean por el día. Por la noche, descansan.'],
];
const COLORES = ['#d6252e', '#1d8a4e', '#f0a91f', '#2c6fc2'];

const Farolillo = ({ on, color }) => (
  <svg viewBox="0 0 80 112" aria-hidden="true" className="w-full h-full">
    <path d="M40 0v14" stroke="#4a2a18" strokeWidth="3" />{on && <circle cx="40" cy="50" r="39" fill="#ffe08a" opacity=".55" />}
    <path d="M40 14c22 0 32 16 32 36S62 86 40 86 8 70 8 50s10-36 32-36Z" fill={on ? color : '#7c6a6c'} /><path d="M40 14c-10 12-14 24-14 36s4 24 14 36M40 14c10 12 14 24 14 36S50 74 40 86M12 32h56M8 50h64M12 68h56" fill="none" stroke="#fff" strokeOpacity={on ? 0.7 : 0.25} strokeWidth="2.500" />
    {on && <ellipse cx="40" cy="50" rx="13" ry="18" fill="#fff6cf" opacity=".65" />}
    <path d="M30 12h20v7H30ZM30 82h20v7H30Z" fill="#33201a" /><path d="M34 89v15M40 89v20M46 89v15" stroke={on ? color : '#7c6a6c'} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

// The bulbs follow the lines of the gate; each lantern lights an eighth of them.
const along = (count, place) => Array.from({ length: count }, (_, i) => place(i / (count - 1)));
const BOMBILLAS = [
  ...along(26, (t) => [600 - Math.cos(t * Math.PI) * 118, 176 - Math.sin(t * Math.PI) * 104]),
  ...along(34, (t) => [600 - Math.cos(t * Math.PI) * 150, 168 - Math.sin(t * Math.PI) * 140]),
  ...[-1, 1].flatMap((side) => [...along(10, (t) => [600 + side * 196, 232 - t * 150]), ...along(10, (t) => [600 + side * 262, 232 - t * 150]), ...along(7, (t) => [600 + side * (196 + t * 66), 76 - Math.sin(t * Math.PI) * 34]), ...along(6, (t) => [600 + side * (196 + t * 66), 136])]),
];
const Portada = ({ lit }) => (
  <g>
    {lit > 0 && <><radialGradient id="alumbrao"><stop stopColor="#ffd25a" /><stop offset="1" stopColor="#ffd25a" stopOpacity="0" /></radialGradient><ellipse cx="600" cy="150" rx="300" ry="200" fill="url(#alumbrao)" opacity={0.1 + lit * 0.09} /></>}
    {[-1, 1].map((side) => <g key={side} transform={`translate(600 0) scale(${side} 1)`}><path d="M190 240V80q39-46 78 0v160Z" fill="#a61b28" /><path d="M200 240v-96h58v96ZM200 128V90q29-30 58 0v38Z" fill="#fff3dc" /><path d="M208 240v-62a21 22 0 0 1 42 0v62Z" fill="#7a1020" /><path d="m229 20 5 22h-10Z" fill="#f0a91f" /><path d="M229 22h26l-8 7 8 7h-26Z" fill="#1d8a4e" /></g>)}
    <path d="M430 240V172C430 72 510 12 600 12s170 60 170 160v68h-44v-60c0-76-56-120-126-120s-126 44-126 120v60Z" fill="#c3202f" /><path d="M452 240v-66C452 88 520 36 600 36s148 52 148 138v66h-10v-64C738 96 672 48 600 48s-138 48-138 128v64Z" fill="#fff3dc" />
    {BOMBILLAS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 8 < lit ? 5 : 3.5} fill={i % 8 < lit ? '#fff0a8' : '#5b2a2c'} />)}
  </g>
);

const Caseta = ({ x, color }) => <g transform={`translate(${x} 260)`}><path d="M-62 0v-76h124V0Z" fill="#fff" />{[-62, -31, 0, 31].map((w, i) => <path key={w} d={`M${w} 0v-76h${i === 3 ? 31 : 15.5}V0Z`} fill={i === 3 ? '#fff' : color} />)}<path d="M-70-74 0-124l70 50Z" fill={color} /><path d="M-35-99 0-124l35 25-16 25h-38Z" fill="#fff" opacity=".85" /><path d="M-70-74h140l-8 12-9-10-9 10-9-10-9 10-9-10-9 10-8-10-9 10-9-10-9 10-9-10-9 10-9-10-8 10Z" fill={color} /><path d="M-22 0v-50q22-14 44 0V0Z" fill="#4a1420" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#2d78c4, #7fbce8 44%, #ffe0a8 78%, #f7c667)" adorno={{ tipo: 'farolillos' }} copos={COPOS.feria}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[40vh]">
        <path d="M0 250V190h180v-20h120v24h90v-60l14-20 14 20v96h420v-40h100v-24h110v20h152v64Z" fill="#c98e58" opacity=".6" />
        {/* the Giralda */}
        <path d="M980 250V84h56v166Z" fill="#d9a05b" /><path d="M988 84V50h40v34ZM996 50V28h24v22ZM1002 28l6-22 6 22Z" fill="#e8b873" /><path d="M996 100h10v24h-10ZM1012 100h10v24h-10ZM996 146h10v24h-10ZM1012 146h10v24h-10ZM996 62h8v16h-8ZM1012 62h8v16h-8Z" fill="#8a5a2b" />
        {[['#d6252e', 70], ['#1d8a4e', 210], ['#d6252e', 350], ['#2c6fc2', 490], ['#1d8a4e', 720], ['#d6252e', 860], ['#1d8a4e', 1120]].map(([c, x]) => <Caseta key={x} x={x} color={c} />)}
        <path d="M0 256h1200v24H0Z" fill="#eebb4d" /><path d="M0 256h1200v5H0Z" fill="#d79a2c" />
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  const light = (i) => {
    if (seen.length === FAROLILLOS.length - 1 && !seen.includes(i)) confeti({ x: 0.5, y: 0.5, count: 110, shape: 'lunar', colors: ['#ffffff', '#d6252e', '#ffe08a', '#1d8a4e'] });
    open(i);
  };
  const all = seen.length === FAROLILLOS.length;
  return (
    <Tira
      titulo="Enciende la feria"
      dice={now === null ? { key: 'x', texto: 'A medianoche, Sevilla enciende todas las luces a la vez. Empieza tú, con un farolillo.' } : { key: now, inicio: FAROLILLOS[now][0], texto: FAROLILLOS[now][1] }}
      fondo="linear-gradient(#1a1440, #4a1642 70%, #7a2436)"
      ancho="sm:max-w-[46%]"
      className="min-h-[28rem] sm:min-h-[23rem]"
      arte={<><div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-5 bg-[#b8832e]" /><Paisaje h={260} className="absolute right-0 bottom-0 w-full h-48 sm:h-64 sm:w-1/2"><g transform="translate(78 34) scale(.87)"><Portada lit={seen.length} /></g></Paisaje></>}
    >
      <div className="mt-1 grid grid-cols-4 gap-x-2 gap-y-1 w-full sm:w-[44%] max-w-md">
        {FAROLILLOS.map(([name], i) => <button key={name} type="button" aria-label={seen.includes(i) ? name : `Farolillo ${i + 1}`} onClick={() => light(i)} className={`tm-cosa h-16 sm:h-20 rounded-xl ${now === i ? 'tm-salta' : ''}`}><Farolillo on={seen.includes(i)} color={COLORES[i % 4]} /></button>)}
      </div>
      {all && <Boton onClick={clear} className="mt-2 self-start bg-[#ffe08a] text-[#4a1642]">Apagar todo</Boton>}
    </Tira>
  );
}
