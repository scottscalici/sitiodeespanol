import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedCollection } from '../utils/firestoreCache';
import { longDate } from '../utils/examFlights';
import { loadGoogleFont } from '../utils/loadGoogleFont';
import { parseBlankSentence } from '../utils/sentenceBlanks';

const MARKER = "'Permanent Marker', cursive";
const HAND = "'Patrick Hand', 'Comic Sans MS', cursive";
const INKS = ['#1d4ed8', '#166534', '#0e7490', '#9a3412'];
const PREVIEW = 3;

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

function Board({ set, ink, today, isAdmin }) {
  const [open, setOpen] = useState(false);
  const lines = set.lines || [];
  const more = lines.length - PREVIEW;
  return (
    <article>
      <div className="rounded-xl p-2 shadow-xl" style={{ background: 'linear-gradient(145deg, #f1f5f9, #94a3b8 45%, #cbd5e1)' }}>
        <div className="rounded-md bg-[#fdfdfd] p-4 text-slate-800 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="m-0! text-lg text-slate-600" style={{ fontFamily: HAND }}>{set.fecha === today ? 'Hoy' : longDate(set.fecha)}. Día {set.dia}</p>
              <h2 className="text-2xl! font-normal! leading-tight! tracking-normal! m-0! break-words" style={{ fontFamily: MARKER, color: ink }}>{set.title || 'Oraciones'}</h2>
            </div>
            <Save />
          </div>
          <ul className="m-0! mt-4! list-none space-y-2 p-0! text-xl leading-snug" style={{ fontFamily: HAND }}>
            {(open ? lines : lines.slice(0, PREVIEW)).map((line, i) => <Sentence key={i} line={line} isAdmin={isAdmin} />)}
          </ul>
          {more > 0 && (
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

// Every board of sentences this class has had, newest first.
export default function PizarrasPage() {
  const { userData } = useAuth();
  const { course, days, today, ready } = useClassDays();
  const [sets, setSets] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadGoogleFont('Permanent Marker', [400]);
    loadGoogleFont('Patrick Hand', [400]);
    getCachedCollection('sentence_sets')
      .then(setSets)
      .catch((err) => {
        console.error('Error loading the boards:', err);
        setFailed(true);
      });
  }, []);

  const boards = useMemo(
    () =>
      (sets || [])
        .flatMap((s) =>
          (s.assignments || [])
            .filter((a) => a.course === course && days.has(Number(a.dia)))
            .map((a) => ({ ...s, dia: Number(a.dia), fecha: days.get(Number(a.dia)) }))
        )
        .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.dia - a.dia),
    [sets, course, days]
  );

  return (
    <main className="min-h-screen bg-[#dfe4d8] p-4 pb-24 text-left text-slate-900 sm:p-8">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="inline-block py-2.5 font-bold hover:underline">← Volver al Dashboard</Link>
        <h1 className="text-3xl! font-black! tracking-tight! text-slate-900! mt-2! mb-6!">Pizarras guardadas</h1>
        {failed ? (
          <p>No se pudieron cargar. Vuelve a abrir la página en un momento.</p>
        ) : !sets || !ready ? (
          <p>Cargando…</p>
        ) : boards.length === 0 ? (
          <p>Todavía no hay ninguna.</p>
        ) : (
          <div className="space-y-10">
            {boards.map((b, i) => <Board key={`${b.id}-${b.dia}`} set={b} ink={INKS[i % INKS.length]} today={today} isAdmin={userData?.role === 'admin'} />)}
          </div>
        )}
      </div>
    </main>
  );
}
