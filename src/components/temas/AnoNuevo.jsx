import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Fuegos from './Fuegos';
import Guirnalda from './Guirnalda';
import { fuegos } from './fuegos';
import { newYear } from './escenas';

// New Year's Eve in the plaza: the theme whose `styles.scene` is 'ano-nuevo'. `Cielo` is the
// sky behind the whole page, and `Banda` the strip with the clock and the twelve grapes.
// For fun only: nothing here is saved, graded or worth points.
const OFF = 'fuegosApagados'; // this browser would rather not have fireworks
const SEEN = 'anoNuevoVisto'; // the day this browser last saw the big 2027
const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* it lasts until the page is reloaded */ } };

// On or off, for the sky and for the button in the plaza.
let off = read(OFF) === '1';
const watching = new Set();
const watch = (run) => { watching.add(run); return () => watching.delete(run); };
const useOff = () => useSyncExternalStore(watch, () => off);
const flip = () => {
  if (!off) fuegos({ stop: true });
  off = !off;
  write(OFF, off ? '1' : '0');
  watching.forEach((run) => run());
};

const IDEAS = [
  'Dormir ocho horas. De verdad.',
  'Hablar más español en clase.',
  'Llegar a tiempo, también los lunes.',
  'Estudiar antes del último minuto.',
  'Beber más agua.',
  'Comer algo verde. Las uvas cuentan.',
  'Llamar a los abuelos.',
  'Dejar el teléfono en la mochila.',
  'Aprender una canción en español.',
  'Cargar la computadora por la noche.',
  'Probar una comida nueva.',
  'Recordar esta lista en febrero.',
];

const STARS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 61.8) % 100, y: (i * i * 7.3) % 82, r: 0.7 + ((i * 13) % 10) / 9 }));

const CSS = `
.an-uva { transition: transform .18s cubic-bezier(.2, .9, .3, 1.3); }
.an-uva:focus-visible, .an-boton:focus-visible { outline: 3px solid #ffd77a; outline-offset: 2px; }
@media (hover: hover) { .an-uva:not([aria-pressed=true]):hover { transform: translateY(-4px) rotate(-5deg); } }
@media (prefers-reduced-motion: no-preference) {
  .guirnalda-0, .guirnalda-1, .guirnalda-2 { animation: an-luz 3.6s ease-in-out infinite; }
  .guirnalda-1 { animation-delay: -1.2s; } .guirnalda-2 { animation-delay: -2.4s; }
  .an-aguja { transition: transform .45s cubic-bezier(.3, 1.5, .5, 1); }
  .an-bola { transition: transform .45s ease-in; }
  .an-idea { animation: an-sale .3s ease-out; }
}
@keyframes an-luz { 50% { opacity: .55; } }
@keyframes an-sale { from { opacity: 0; transform: translateY(8px); } }
`;

export function Cielo() {
  const quiet = useOff();
  const lights = useRef(null);

  useEffect(() => {
    const today = new Date().toLocaleDateString('en-CA');
    if (quiet || read(SEEN) === today) return undefined;
    const timer = setTimeout(() => {
      write(SEEN, today);
      fuegos({ text: newYear(), at: { x: 0.5, y: 0.4, width: Math.min(0.8, 760 / window.innerWidth) }, count: 6, gap: 380, front: true });
    }, 900);
    return () => clearTimeout(timer);
  }, [quiet]);

  // The lights hang from the top of the page, as wide as the window (the page is a narrower
  // column), so they are fixed and go up with the scroll.
  useEffect(() => {
    const follow = () => { lights.current.style.transform = `translateY(${-Math.min(window.scrollY, 80)}px)`; };
    follow();
    window.addEventListener('scroll', follow, { passive: true });
    return () => window.removeEventListener('scroll', follow);
  }, []);

  return (
    <>
      <style>{CSS}</style>
      <div aria-hidden="true" className="fixed inset-0 z-0" style={{ background: 'linear-gradient(#070b24, #121a4a 45%, #3a1c4f 78%, #7a2f45)' }}>
        <svg width="100%" height="100%">{STARS.map(({ x, y, r }) => <circle key={x} cx={`${x}%`} cy={`${y}%`} r={r} fill="#fff" opacity={0.3 + (r % 0.5)} />)}</svg>
      </div>
      {!quiet && <Fuegos every={4.5} className="fixed inset-0 z-[2]" />}
      <div ref={lights} className="fixed inset-x-0 top-0 z-20 h-12 pointer-events-none"><Guirnalda className="w-full h-12" /></div>
    </>
  );
}

const HOURS = Array.from({ length: 12 }, (_, i) => {
  const angle = ((i + 1) / 12) * Math.PI * 2;
  return { n: i + 1, x: 100 + Math.sin(angle) * 34, y: 96 - Math.cos(angle) * 34 };
});

// The clock in the plaza. Each grape lights one of its hours; the last one is midnight.
function Torre({ eaten, className }) {
  return (
    <svg viewBox="0 0 200 250" aria-hidden="true" className={className}>
      <path d="M100 2v26" stroke="#c9d2f5" strokeWidth="2.500" />
      <g className="an-bola" style={{ transform: `translateY(${eaten * 1.5}px)` }}><circle cx="100" cy="9" r="7" fill="#f5c451" /><path d="M95.500 7.500a5 5 0 0 1 4-3" stroke="#fff3cf" strokeWidth="1.600" fill="none" strokeLinecap="round" /></g>
      <path d="M78 46q22-32 44 0Z" fill="#8f2f3f" /><path d="M72 46h56v6H72Z" fill="#f0dcc0" />
      <path d="M44 52h112v92H44Z" fill="#e7cba4" /><path d="M44 52h14v92H44ZM142 52h14v92h-14Z" fill="#d3b083" />
      <path d="M36 144h128v9H36Z" fill="#f0dcc0" /><path d="M14 153h172v97H14Z" fill="#c75f4c" /><path d="M14 153h172v6H14Z" fill="#a84a3c" />
      {[28, 62, 96, 130, 158].map((x, i) => <g key={x}><path d={`M${x} 176a8 8 0 0 1 16 0v22h-16Z`} fill={i % 2 ? '#ffd98a' : '#ffe9b8'} /><path d={`M${x + 8} 168v30M${x} 184h16`} stroke="#8d3d31" strokeWidth="1.500" /></g>)}
      <path d="M14 206h172v5H14Z" fill="#f0dcc0" />
      {[28, 62, 130, 158].map((x) => <path key={x} d={`M${x} 218h16v20h-16Z`} fill="#ffd98a" />)}<path d="M92 250v-24a11 11 0 0 1 22 0v24Z" fill="#5c241d" />
      <circle cx="100" cy="96" r="45" fill="#8a6a3f" /><circle cx="100" cy="96" r="42" fill="#fffaf0" />
      {HOURS.map(({ n, x, y }) => (
        <g key={n}>
          {n <= eaten && <circle cx={x} cy={y} r="7.500" fill="#f5c451" />}
          <text x={x} y={y + 3.800} textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="Georgia, serif" fill="#2a1c12">{n}</text>
        </g>
      ))}
      <g style={{ transformOrigin: '100px 96px', transform: `rotate(${330 + eaten * 2.5}deg)` }} className="an-aguja"><path d="M100 99V76" stroke="#2a1c12" strokeWidth="4" strokeLinecap="round" /></g>
      <g style={{ transformOrigin: '100px 96px', transform: `rotate(${eaten * 30}deg)` }} className="an-aguja"><path d="M100 101V66" stroke="#2a1c12" strokeWidth="2.600" strokeLinecap="round" /></g>
      <circle cx="100" cy="96" r="3.500" fill="#b3261e" />
    </svg>
  );
}

// The roofs around it, with somebody awake behind every window.
const ROOFS = [[0, 118, 54], [118, 92, 72], [210, 140, 46], [350, 84, 84], [434, 128, 60], [562, 96, 44], [658, 120, 76], [778, 90, 56], [868, 134, 68], [1002, 82, 50], [1084, 116, 80]];
const Tejados = () => (
  <svg viewBox="0 0 1200 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-x-0 bottom-0 w-full h-24">
    {ROOFS.map(([x, w, h], i) => (
      <g key={x}>
        <path d={i % 3 === 0 ? `M${x} 100V${100 - h}l${w / 2}-14 ${w / 2} 14V100Z` : `M${x} 100V${100 - h}h${w}V100Z`} fill={i % 2 ? '#0d1338' : '#141c4b'} />
        {Array.from({ length: Math.floor(w / 24) }, (_, c) => Array.from({ length: Math.floor(h / 24) }, (_, r) => (c * 7 + r * 5 + i) % 3 > 0 && <rect key={`${c}-${r}`} x={x + 9 + c * 24} y={110 - h + r * 22} width="7" height="10" rx="1" fill="#ffd98a" opacity={(c + r + i) % 2 ? 0.85 : 0.45} />))}
      </g>
    ))}
  </svg>
);

function Uva({ eaten }) {
  return (
    <svg viewBox="0 0 44 50" aria-hidden="true" className="w-full h-full">
      <path d="M22 13c0-5 2-8 6-10" fill="none" stroke={eaten ? '#8c97c9' : '#8a5a2b'} strokeWidth="2.800" strokeLinecap="round" />
      {eaten
        ? <ellipse cx="22" cy="30" rx="14" ry="16" fill="none" stroke="#8c97c9" strokeWidth="2" strokeDasharray="4 5" />
        : <><ellipse cx="22" cy="30" rx="15" ry="17" fill="#8fae35" /><ellipse cx="21" cy="28" rx="12.500" ry="14" fill="#b4cf55" /><ellipse cx="18" cy="24" rx="6.500" ry="7.500" fill="#d3e687" /><path d="M13 22c1-3 3-5 6-6" fill="none" stroke="#fbffe6" strokeWidth="2.500" strokeLinecap="round" /></>}
    </svg>
  );
}

export function Banda() {
  const [eaten, setEaten] = useState([]);
  const quiet = useOff();
  const count = eaten.length;
  const done = count === 12;
  const year = newYear();

  const eat = (i, e) => {
    if (eaten.includes(i)) return;
    const box = e.currentTarget.getBoundingClientRect();
    setEaten([...eaten, i]);
    if (count === 11) fuegos({ text: year, at: { x: 0.5, y: 0.45, width: Math.min(0.85, 860 / window.innerWidth) }, count: 12, gap: 260, front: true });
    else fuegos({ x: (box.left + box.width / 2) / window.innerWidth, y: Math.max(0.06, box.top / window.innerHeight - 0.3), power: 0.8 });
  };

  return (
    <section aria-label="Las doce uvas" className="relative overflow-hidden rounded-2xl text-left text-white">
      <Tejados />
      <div className="relative grid grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[200px_minmax(0,1fr)] gap-x-4 sm:gap-x-8 items-end">
        <Torre eaten={count} className="w-full sm:row-span-2 self-end" />
        <div className="self-center sm:self-end pt-2">
          <h2 className="text-3xl! sm:text-4xl! m-0! text-white! leading-none" style={{ fontFamily: 'var(--font-heading)' }}>{done ? `¡Feliz ${year}!` : 'Las doce uvas'}</h2>
          <p aria-live="polite" className="mt-2 mb-0 min-h-[3.5rem] sm:min-h-[3rem] max-w-xl text-base sm:text-lg leading-snug font-semibold [text-shadow:0_1px_6px_#070b24]">
            {count === 0
              ? 'En España, la gente come doce uvas a medianoche: una con cada campanada. Ahora tú.'
              : <span key={count} className="an-idea inline-block"><span className="text-[#ffd77a]">{done ? 'Última idea' : `Idea ${count}`}:</span> {IDEAS[count - 1]}</span>}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 mt-3 sm:mt-1 mb-4 pr-1 flex flex-wrap items-center gap-x-1 gap-y-1">
          <div className="grid grid-cols-6 min-[1100px]:grid-cols-12 w-full max-w-[20rem] min-[1100px]:max-w-[42rem] justify-items-center rounded-3xl bg-[#0a0f2a]/85 border border-white/15 px-2 py-1">
            {IDEAS.map((idea, i) => (
              <button key={idea} type="button" onClick={(e) => eat(i, e)} aria-pressed={eaten.includes(i)} aria-label={`Uva ${i + 1}`} className="an-uva w-11 h-12 p-0.5 rounded-xl">
                <Uva eaten={eaten.includes(i)} />
              </button>
            ))}
          </div>
          {done && <button type="button" onClick={() => setEaten([])} className="an-boton min-h-11 px-4 rounded-full bg-[#f5c451] text-[#1b1330] text-sm font-extrabold">Otra vez</button>}
          <button type="button" onClick={flip} className="an-boton motion-reduce:hidden min-h-11 px-3 rounded-full text-white text-sm font-bold underline underline-offset-4 [text-shadow:0_1px_6px_#070b24]">{quiet ? 'Encender los fuegos' : 'Apagar los fuegos'}</button>
        </div>
      </div>
    </section>
  );
}
