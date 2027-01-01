import { Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// Five masks from five carnivals. Put one on.
const Marimonda = () => (
  <>
    <circle cx="16" cy="56" r="15" fill="#ff8fb3" /><circle cx="16" cy="56" r="8" fill="#e5397f" /><circle cx="104" cy="56" r="15" fill="#ff8fb3" /><circle cx="104" cy="56" r="8" fill="#e5397f" />
    <path d="M60 8c28 0 40 20 40 48s-16 52-40 52-40-24-40-52S32 8 60 8Z" fill="#2f7fd0" /><path d="M28 30q32-20 64 0l4 10q-36-20-72 0Z" fill="#f7d14a" />
    <circle cx="42" cy="48" r="14" fill="#fff" stroke="#e5397f" strokeWidth="6" /><circle cx="78" cy="48" r="14" fill="#fff" stroke="#e5397f" strokeWidth="6" /><circle cx="43" cy="49" r="5" fill="#1b1330" /><circle cx="77" cy="49" r="5" fill="#1b1330" />
    <path d="M52 54c-2 24 0 40-6 56-2 8 18 12 24 2 6-14 2-36-2-58Z" fill="#f7d14a" /><path d="M51 72h19M50 84h22M49 96h23" stroke="#d99a1c" strokeWidth="3" />
    <path d="M30 88q12 12 18 10M90 88q-10 12-16 10" stroke="#ff8fb3" strokeWidth="7" strokeLinecap="round" fill="none" />
  </>
);
const Diablada = () => (
  <>
    <path d="M30 34C10 30 4 14 12 2c2 12 14 14 26 20ZM90 34c20-4 26-20 18-32-2 12-14 14-26 20Z" fill="#f7d14a" /><path d="M14 10c3 8 10 12 20 14M106 10c-3 8-10 12-20 14" stroke="#c98b12" strokeWidth="2.500" fill="none" />
    <path d="M60 20c30 0 42 20 42 46 0 30-20 48-42 48S18 96 18 66c0-26 12-46 42-46Z" fill="#d6252e" />
    <path d="M60 30c-10-8-6-16 0-16s10 6 4 12c8 2 10-8 6-14-6-10-24-8-24 6 0 8 6 12 14 14Z" fill="#2fa35a" /><circle cx="60" cy="18" r="2" fill="#1b1330" />
    <path d="M24 46q16-16 30 0M96 46q-16-16-30 0" stroke="#f7d14a" strokeWidth="6" fill="none" strokeLinecap="round" /><circle cx="40" cy="58" r="13" fill="#fff" /><circle cx="80" cy="58" r="13" fill="#fff" /><circle cx="42" cy="60" r="6" fill="#2f7fd0" /><circle cx="78" cy="60" r="6" fill="#2f7fd0" /><circle cx="42" cy="60" r="2.600" fill="#1b1330" /><circle cx="78" cy="60" r="2.600" fill="#1b1330" />
    <path d="M52 72q8-8 16 0l4 8q-12 6-24 0Z" fill="#a8141d" /><path d="M32 88q28-10 56 0-4 20-28 20T32 88Z" fill="#3a0710" /><path d="m36 88 6 13 6-15ZM84 88l-6 13-6-15ZM52 85l4 8 4-8 4 8 4-8Z" fill="#fff" /><path d="M18 60 4 54l6 18ZM102 60l14-6-6 18Z" fill="#a8141d" />
  </>
);
const Vejigante = () => (
  <>
    {[[22, 34, -46], [44, 20, -16], [76, 20, 16], [98, 34, 46], [14, 70, -84], [106, 70, 84]].map(([x, y, turn], i) => <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}><path d="M-9 14Q-6-12 4-22 8-4 9 14Z" fill={['#e5397f', '#2fa35a', '#f0642f'][i % 3]} /><circle cx="0" cy="4" r="2.400" fill="#fff" /><circle cx="2" cy="-6" r="1.800" fill="#fff" /></g>)}
    <path d="M60 18c28 0 42 18 42 44 0 30-20 50-42 50S18 92 18 62c0-26 14-44 42-44Z" fill="#f7c52b" />
    {[[30, 44], [90, 44], [60, 28], [28, 72], [92, 72], [46, 34], [74, 34]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.600" fill="#d6252e" />)}
    <path d="M30 50q12-12 24 2-2 12-13 12T30 50ZM90 50q-12-12-24 2 2 12 13 12t11-14Z" fill="#fff" stroke="#d6252e" strokeWidth="4" /><circle cx="43" cy="55" r="4.600" fill="#1b1330" /><circle cx="77" cy="55" r="4.600" fill="#1b1330" />
    <path d="M52 62h16l4 16H48Z" fill="#f0642f" /><path d="M24 82q36 14 72 0l-6 18q-30 14-60 0Z" fill="#7a1020" /><path d="M28 85l6 12 7-9 6 12 7-10 6 12 6-12 7 10 6-12 7 9 6-12Z" fill="#fff" />
  </>
);
const Cojuelo = () => (
  <>
    <path d="M36 32C22 20 20 6 26 0c4 10 12 12 22 20ZM84 32c14-12 16-26 10-32-4 10-12 12-22 20Z" fill="#1f9e8f" />{[[25, 10], [30, 18], [95, 10], [90, 18]].map(([x, y]) => <path key={x} d={`M${x} ${y}l${x < 60 ? -12 : 12} -3 ${x < 60 ? 10 : -10} 9Z`} fill="#f7d14a" />)}
    <path d="M60 20c28 0 40 16 40 38s-10 34-40 34-40-12-40-34 12-38 40-38Z" fill="#7a3fb0" /><path d="M34 24q26-12 52 0-26 12-52 0Z" fill="#f7d14a" />
    <path d="M30 46l24 8q-2 12-13 12T30 46ZM90 46l-24 8q2 12 13 12t11-20Z" fill="#fff" /><circle cx="45" cy="57" r="4.600" fill="#d6252e" /><circle cx="75" cy="57" r="4.600" fill="#d6252e" /><path d="m28 42 28 10M92 42 64 52" stroke="#1b1330" strokeWidth="5" strokeLinecap="round" />
    <path d="M14 78q46-22 92 0 4 30-46 34T14 78Z" fill="#e5397f" /><path d="M22 82q38-14 76 0-2 20-38 22T22 82Z" fill="#2a0a2c" /><path d="M26 81l6 13 7-16 6 18 7-20 8 21 8-21 7 20 6-18 7 16 6-13q-34-13-68 0Z" fill="#fff" />
    <circle cx="54" cy="70" r="3" fill="#2a0a2c" /><circle cx="66" cy="70" r="3" fill="#2a0a2c" />
  </>
);
const Chinelo = () => (
  <>
    <path d="M34 42 28 8q32-14 64 0l-6 34Z" fill="#e5397f" /><path d="M30 20q30-12 60 0l-2 9q-28-10-56 0Z" fill="#f7d14a" /><path d="M32 33q28-9 56 0l-1 8q-27-8-54 0Z" fill="#36c9b5" /><path d="M44 8q-10-10-4-8 8-2 10 6ZM60 5q-6-12 0-5 6-7 0 5ZM76 8q10-10 4-8-8-2-10 6Z" fill="#fff" />
    <path d="M60 36c20 0 28 12 28 30S78 96 60 96 32 84 32 66s8-30 28-30Z" fill="#ffc9b0" /><circle cx="41" cy="74" r="6" fill="#ff8f8f" opacity=".7" /><circle cx="79" cy="74" r="6" fill="#ff8f8f" opacity=".7" />
    <path d="M38 54q8-7 16-1M82 54q-8-7-16-1" stroke="#1b1330" strokeWidth="4" fill="none" strokeLinecap="round" /><ellipse cx="47" cy="63" rx="6" ry="5" fill="#fff" /><ellipse cx="73" cy="63" rx="6" ry="5" fill="#fff" /><circle cx="47" cy="63" r="3.200" fill="#2f7fd0" /><circle cx="73" cy="63" r="3.200" fill="#2f7fd0" />
    <path d="M57 62h6l4 14q-7 5-14 0Z" fill="#f2a88a" /><path d="M36 82q24-10 48 0-2 16 18 18 8 1 10-8 4 22-20 24-20 0-32-14-12 8-20 2-6-8-4-22Z" fill="#1b1330" /><path d="M50 86q10 6 20 0" stroke="#d6252e" strokeWidth="5" fill="none" strokeLinecap="round" />
  </>
);

const MASCARAS = [
  { n: 'Marimonda', de: 'Barranquilla, Colombia.', texto: 'Con esa nariz y esas orejas se burla de los ricos.', Cara: Marimonda },
  { n: 'Diablo', de: 'Oruro, Bolivia.', texto: 'Baila la diablada en un desfile de unas veinte horas.', Cara: Diablada },
  { n: 'Vejigante', de: 'Ponce, Puerto Rico.', texto: 'Papel, pintura y muchos, muchos cuernos.', Cara: Vejigante },
  { n: 'Diablo cojuelo', de: 'República Dominicana.', texto: 'Su traje lleva espejos y cascabeles: lo oyes antes de verlo.', Cara: Cojuelo },
  { n: 'Chinelo', de: 'Morelos, México.', texto: 'La barba siempre va hacia arriba, y él nunca deja de saltar.', Cara: Chinelo },
];

const CASAS = ['#e5397f', '#f7a823', '#1f9e8f', '#7a3fb0', '#f0642f', '#2f7fd0'];

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#22093f, #5b1672 46%, #b32a78 78%, #f0813c)" adorno={{ tipo: 'banderines' }} copos={COPOS.carnaval}>
      <Paisaje h={260} className="absolute inset-x-0 bottom-0 w-full h-[36vh]">
        {Array.from({ length: 12 }, (_, i) => {
          const h = 130 + ((i * 37) % 60);
          return <g key={i} transform={`translate(${i * 100} 0)`}><path d={`M0 260V${260 - h}h100v${h}Z`} fill={CASAS[i % 6]} opacity=".55" /><path d={`M-2 ${260 - h}h104v10H-2Z`} fill="#fff" opacity=".45" />{[18, 60].map((x) => <g key={x}><path d={`M${x} ${288 - h}h22v34h-22Z`} fill="#ffe08a" opacity=".85" /><path d={`M${x - 4} ${322 - h}h30v6h-30Z`} fill="#3b1152" /></g>)}</g>;
        })}
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { now, open } = useAbrir();
  const m = MASCARAS[now];
  return (
    <Tira
      titulo="¿Qué máscara llevas?"
      dice={m ? { key: now, inicio: `${m.n}, de ${m.de}`, texto: m.texto } : { key: 'x', texto: 'En febrero, nadie sale a la calle con su propia cara. Escoge una.' }}
      fondo="linear-gradient(100deg, #3a105c, #a31a72 55%, #d9571f)"
      arte={<Paisaje h={260}><g opacity=".16">{Array.from({ length: 15 }, (_, i) => <path key={i} d="M600 300 560-200h80Z" transform={`rotate(${i * 24} 600 300)`} fill="#ffe08a" />)}</g></Paisaje>}
    >
      <div className="mt-2 grid grid-cols-5 gap-1 sm:gap-4 w-full max-w-3xl mx-auto">
        {MASCARAS.map(({ n, Cara }, i) => (
          <button key={n} type="button" aria-label={n} aria-pressed={now === i} onClick={(e) => { open(i); confetiDesde(e.currentTarget, { count: 34 }); }} className={`tm-cosa min-h-11 rounded-2xl p-0.5 sm:p-1 ${now === i ? 'tm-salta' : ''}`} style={{ opacity: now === null || now === i ? 1 : 0.72 }}>
            <svg viewBox="-2 -6 124 130" aria-hidden="true" className="w-full h-auto max-h-40 drop-shadow-lg"><Cara /></svg>
          </button>
        ))}
      </div>
    </Tira>
  );
}
