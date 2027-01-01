import { Boton, Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// The 12th of October, told with words: eight that Spanish learned from the people who were
// already there. Each thing lies on a woven cloth and is drawn around 0, 0, about 80 wide.
const COSAS = [
  { n: 'Tomate', de: 'Del náhuatl, la lengua de los aztecas.', texto: 'Más de un millón de personas todavía lo hablan en México.', Arte: () => <><path d="M0-22c26-8 38 8 36 26-2 20-18 28-36 28S-34 24-36 4c-2-18 10-34 36-26Z" fill="#d6302a" /><path d="M0-22c-8-4-16-4-22 2 8 0 12 2 14 8 2-4 4-6 8-6s6 2 8 6c2-6 6-8 14-8-6-6-14-6-22-2Z" fill="#3f8a3a" /><path d="M0-22v-10" stroke="#3f8a3a" strokeWidth="5" strokeLinecap="round" /><path d="M-24-2q2-8 8-10" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".6" /></> },
  { n: 'Aguacate', de: 'Del náhuatl: ahuacatl.', texto: 'En el sur lo llaman palta, y esa palabra viene del quechua.', Arte: () => <><path d="M0-38c14 0 16 18 24 32 10 18 0 40-24 40s-34-22-24-40c8-14 10-32 24-32Z" fill="#2f5a2c" /><path d="M0-31c9 0 12 16 18 28 8 16 0 31-18 31S-26 13-18-3C-12-15-9-31 0-31Z" fill="#dbe88a" /><circle cy="10" r="13" fill="#8a5a30" /><path d="M-7 6q2-5 6-6" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".6" /></> },
  { n: 'Chocolate', de: 'También del náhuatl.', texto: 'El inglés lo tomó del español. De nada.', Arte: () => <><path d="M-30-18h52l-5 42q-2 8-12 8h-18q-10 0-12-8Z" fill="#c9673a" /><path d="M22-10q18-2 16 12t-20 12" fill="none" stroke="#c9673a" strokeWidth="7" /><ellipse cx="-4" cy="-18" rx="26" ry="7" fill="#4a2012" /><path d="M-26 0l7 7 7-7 7 7 7-7 7 7 7-7" stroke="#ffe08a" strokeWidth="3.500" fill="none" /><path d="M-14-30c-5-7 5-9 0-16M4-30c-5-7 5-9 0-16" stroke="#fff" strokeWidth="3.500" fill="none" strokeLinecap="round" opacity=".75" /></> },
  { n: 'Papa', de: 'Del quechua, la lengua de los incas.', texto: 'En los Andes hay miles de tipos: moradas, rojas, azules…', Arte: () => <><ellipse cx="-12" cy="10" rx="26" ry="19" fill="#c99a56" transform="rotate(-12)" /><ellipse cx="18" cy="12" rx="20" ry="16" fill="#7a3f86" /><ellipse cx="8" cy="-12" rx="22" ry="16" fill="#d9ae6a" />{[[-22, 8], [-8, 18], [0, -16], [16, -10], [14, 12], [26, 16]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="2.600" ry="1.800" fill="#3a2212" opacity=".7" />)}</> },
  { n: 'Cóndor', de: 'Del quechua: kuntur.', texto: 'Con las alas abiertas, mide tres metros.', Arte: () => <><path d="M0-4C-14-24-36-26-46-18l6 4-8 2 8 4-7 4 9 3-5 5Q-20 4-8 12L-6 30H6L8 12Q20 4 43 0l-5-5 9-3-7-4 8-4-8-2 6-4C36-30 14-24 0-4Z" fill="#1e1a24" /><path d="M-34-12q16 0 28 12M34-12Q18-12 6 0" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M-7-6q7-6 14 0l-2 7H-5Z" fill="#fff" /><circle cy="-13" r="7" fill="#c9665a" /><path d="M0-12l3 8-6 0Z" fill="#f2d9a8" /></> },
  { n: 'Canoa', de: 'Del taíno, en el Caribe.', texto: 'Fue una de las primeras palabras de América que entraron al español.', Arte: () => <><path d="M-46 24q12-6 24 0t24 0 24 0 20 0v10h-92Z" fill="#37a0cf" /><path d="M-44-4Q0 12 44-4 36 22 20 24h-40Q-36 22-44-4Z" fill="#8a4f2a" /><path d="M-44-4Q0 12 44-4L41 3Q0 18-41 3Z" fill="#c07a44" /><path d="M10-36-12 22" stroke="#e8c088" strokeWidth="5" strokeLinecap="round" /><path d="M14-48q8 8 0 18-8-2-8-8t8-10Z" fill="#e8c088" /></> },
  { n: 'Hamaca', de: 'Del taíno.', texto: 'Los españoles la vieron en 1492 y nunca más quisieron otra cama.', Arte: () => <><path d="M-38 32q-4-40 0-70M38 32q4-40 0-70" stroke="#6b4630" strokeWidth="8" strokeLinecap="round" /><path d="M-38-22Q0 46 38-22 20 2 0 2T-38-22Z" fill="#e5397f" /><path d="M-30-10Q0 34 30-10" stroke="#f7c52b" strokeWidth="5" fill="none" /><path d="M-22-4Q0 20 22-4" stroke="#fff" strokeWidth="3" fill="none" /></> },
  { n: 'Maíz', de: 'Del taíno: mahiz.', texto: 'Los mayas contaban que los primeros humanos eran de maíz.', Arte: () => <><path d="M0-42c14 8 17 24 15 44L6 30H-6L-15 2c-2-20 1-36 15-44Z" fill="#f7c52b" />{Array.from({ length: 21 }, (_, i) => <circle key={i} cx={-8 + (i % 3) * 8} cy={-30 + Math.floor(i / 3) * 8} r="3.300" fill={i % 4 ? '#ffdf73' : '#d9861c'} />)}<path d="M-4 36Q-34 20-24-16q16 14 22 50ZM4 36Q34 20 24-16 8-2 2 34Z" fill="#5c9a3a" /></> },
];

const Terrazas = () => <g><path d="M0 250 90 70l40-20 30 30 120 170Z" fill="#4f7a4a" /><path d="M90 70l40-20 30 30-14 20-26-14-18 16Z" fill="#7aa35a" />{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${62 - i * 13} ${130 + i * 24}h${108 + i * 34}v8h${-108 - i * 34}Z`} fill="#c9b58a" />)}{[[92, 118], [116, 108], [140, 118]].map(([x, y]) => <path key={x} d={`M${x} ${y + 12}v-14l9-10 9 10v14Z`} fill="#e0d0a8" />)}</g>;
const Piramide = () => <g transform="translate(1080 250)"><path d="M-130 0h260l-22-34h-216ZM-106-36h212l-20-30H-86ZM-84-68H84L66-96H-66ZM-64-98H64L50-124H-50Z" fill="#c98b4a" /><path d="M-130 0h260l-6-9h-248ZM-106-36h212l-5-8h-202ZM-84-68H84l-5-8H-79ZM-64-98H64l-5-8H-59Z" fill="#e8b873" /><path d="M-36-124v-34h72v34Z" fill="#c98b4a" /><path d="M-42-160h84v9h-84Z" fill="#e8b873" /><path d="M-10-124v-22h20v22Z" fill="#5c3018" /><path d="M-18 0l8-124h20L18 0Z" fill="#f2d09a" />{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M-17 ${-6 - i * 9}h34`} stroke="#b5793c" strokeWidth="2.200" />)}</g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#1c4a6e, #c9704a 48%, #f2b04c 76%, #ffe0a0)" adorno={{ tipo: 'pompones' }} copos={COPOS.raza}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[46vh]">
        <g transform="translate(600 210)">{Array.from({ length: 24 }, (_, i) => <path key={i} transform={`rotate(${i * 15})`} d={i % 2 ? 'M-7-96 0-150 7-96Z' : 'M-5-96h10v34H-5Z'} fill="#ffe08a" opacity=".8" />)}<circle r="90" fill="#ffe9a8" /></g>
        <path d="M200 262 420 90l60 50 70-60 130 110 90-70 220 142Z" fill="#8a4a5c" opacity=".75" /><path d="m420 90 28 24-22 8-22-10-14 12ZM550 80l34 28-24 8-22-12-22 8Z" fill="#fff3dc" opacity=".9" />
        <Terrazas /><Piramide />
        <path d="M0 250q320-18 640-4t560-8v42H0Z" fill="#6b8a3a" /><path d="M0 268q320-14 640-4t560-6v22H0Z" fill="#4a6a2c" />
      </Paisaje>
    </Fondo>
  );
}

// A woven border, like an aguayo.
const Tejido = ({ className }) => (
  <svg aria-hidden="true" className={className}>
    <defs><pattern id="tejido" width="72" height="44" patternUnits="userSpaceOnUse"><path d="M0 0h72v44H0Z" fill="#a3261c" /><path d="M0 0h72v4H0ZM0 40h72v4H0Z" fill="#f7c52b" /><path d="M0 7h72v3H0ZM0 34h72v3H0Z" fill="#1f9e8f" /><path d="M36 11 47 22 36 33 25 22Z" fill="#f7c52b" /><path d="M36 16l6 6-6 6-6-6Z" fill="#5a1a5c" /><path d="M0 11 11 22 0 33ZM72 11 61 22l11 11Z" fill="#e5397f" /></pattern></defs>
    <rect width="100%" height="44" fill="url(#tejido)" />
  </svg>
);

export function Banda() {
  const { seen, now, open, clear } = useAbrir();
  const c = COSAS[now];
  return (
    <Tira
      titulo="Palabras de antes de 1492"
      dice={c ? { key: now, inicio: `${c.n}. ${c.de}`, texto: c.texto } : { key: 'x', texto: 'El 12 de octubre tiene muchos nombres. Estas ocho palabras ya estaban en América antes que el español.' }}
      fondo="linear-gradient(#3a1420, #6b2432 60%, #8a3a26)"
      arte={<Tejido className="absolute inset-x-0 bottom-0 w-full h-11" />}
    >
      <div className="mt-2 mb-9 sm:mb-8 grid grid-cols-4 lg:grid-cols-8 gap-2 w-full">
        {COSAS.map(({ n, Arte }, i) => (
          <button key={n} type="button" aria-label={n} aria-pressed={seen.includes(i)} onClick={(e) => { if (!seen.includes(i)) confetiDesde(e.currentTarget, { count: 14, colors: ['#f7c52b', '#e5397f', '#1f9e8f', '#ffffff'] }); open(i); }} className={`tm-cosa rounded-xl ${now === i ? 'tm-salta bg-white/20' : 'bg-white/10'}`}>
            <svg viewBox="-52 -56 104 104" aria-hidden="true" className="w-full h-16 sm:h-24"><Arte /></svg>
            <span aria-hidden="true" className="block pb-1 text-sm sm:text-base font-extrabold" style={{ opacity: seen.includes(i) ? 1 : 0 }}>{n}</span>
          </button>
        ))}
      </div>
      {seen.length === COSAS.length && <Boton onClick={clear} className="-mt-6 mb-10 self-start bg-[#f7c52b] text-[#3a1420]">Otra vez</Boton>}
    </Tira>
  );
}
