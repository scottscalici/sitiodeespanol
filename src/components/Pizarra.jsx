import { useEffect, useState } from 'react';
import { loadGoogleFont } from '../utils/loadGoogleFont';
import { parseBlankSentence } from '../utils/sentenceBlanks';

const MARKER = "'Permanent Marker', cursive";
const HAND = "'Patrick Hand', 'Comic Sans MS', cursive";

// The classroom wall behind the boards. The site's own column is narrower than a big
// screen, so the color is its own full-screen layer.
export const Wall = ({ children }) => (
  <main className="relative min-h-screen p-4 pb-24 text-left text-slate-900 sm:p-8">
    <div aria-hidden="true" className="fixed inset-0 bg-[#dfe4d8]" />
    <div className="relative">{children}</div>
  </main>
);

// What a teacher writes in the corner so nobody erases the board.
const Save = () => (
  <div className="shrink-0 rotate-[-5deg] text-center text-[#b91c1c]" style={{ fontFamily: MARKER }}>
    <span className="relative inline-block px-3 py-1 text-2xl leading-none">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
        <path d="M3 5C30 1 70 3 98 4C96 14 98 28 97 37C66 40 30 36 2 38C5 26 1 14 5 2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      SAVE
    </span>
    <span className="mt-1.5 block text-sm leading-none">¡No borrar!</span>
  </div>
);

// The students wrote the answers on paper, so only the teacher can show them here.
function Sentence({ line, isAdmin }) {
  const [open, setOpen] = useState(false);
  const { display, answer } = parseBlankSentence(line);
  if (!answer) return <li>{display}</li>;
  const [before, after] = display.split('_____');
  return (
    <li>
      {before}
      {isAdmin ? (
        <button type="button" onClick={() => setOpen(!open)} aria-label={open ? 'Esconder la respuesta' : 'Ver la respuesta'} className="mx-1 inline-block min-w-20 cursor-pointer border-b-2 border-slate-500 px-1 text-left font-bold text-[#b91c1c] hover:bg-slate-100">
          {open ? answer : ' '}
        </button>
      ) : (
        <span className="mx-1 inline-block w-20 border-b-2 border-slate-500 align-bottom">&nbsp;</span>
      )}
      {after}
    </li>
  );
}

// A classroom whiteboard with one set of sentences. `preview` folds the lines after that
// many; `big` is for the day's own page, which the teacher projects.
export default function Pizarra({ set, ink = '#1d4ed8', when, saved, preview, big, isAdmin }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    loadGoogleFont('Permanent Marker', [400]);
    loadGoogleFont('Patrick Hand', [400]);
  }, []);
  const lines = set.lines || [];
  const folds = preview && lines.length > preview;
  const Title = big ? 'h1' : 'h2';
  return (
    <article>
      <div className="rounded-xl p-2 shadow-xl" style={{ background: 'linear-gradient(145deg, #f1f5f9, #94a3b8 45%, #cbd5e1)' }}>
        <div className={`rounded-md bg-[#fdfdfd] p-4 text-slate-800 sm:p-6 ${big ? 'lg:p-9' : ''}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="m-0! text-lg text-slate-600" style={{ fontFamily: HAND }}>{when}</p>
              <Title className={`${big ? 'text-2xl! sm:text-4xl!' : 'text-2xl!'} font-normal! leading-tight! tracking-normal! m-0! break-words`} style={{ fontFamily: MARKER, color: ink }}>{set.title || 'Oraciones'}</Title>
            </div>
            {saved && <Save />}
          </div>
          <ul className={`m-0! list-none p-0! leading-snug ${big ? 'mt-6! space-y-4 text-2xl sm:text-3xl' : 'mt-4! space-y-2 text-xl'}`} style={{ fontFamily: HAND }}>
            {(folds && !open ? lines.slice(0, preview) : lines).map((line, i) => <Sentence key={i} line={line} isAdmin={isAdmin} />)}
          </ul>
          {folds && (
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mt-4 min-h-11 cursor-pointer rounded-lg border-2 border-slate-700 px-4 py-2 font-bold text-slate-800 hover:bg-slate-100">
              {open ? 'Ver menos' : `Ver las ${lines.length} líneas`}
            </button>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="mx-auto flex h-5 w-1/2 items-center justify-center gap-3 rounded-b-lg bg-slate-700 shadow-lg">
        {['#dc2626', '#2563eb', '#16a34a'].map((c) => <span key={c} className="h-2 w-9 rounded-full" style={{ background: c }} />)}
      </div>
    </article>
  );
}
