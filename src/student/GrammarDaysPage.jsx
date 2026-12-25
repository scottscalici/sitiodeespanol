import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useClassDays from '../hooks/useClassDays';
import { getCachedCollection, getCachedDoc } from '../utils/firestoreCache';
import { longDate } from '../utils/examFlights';
import { buildDictionaryEntries } from '../utils/gramaticaDictionaryEntries';
import { PAPER } from '../utils/grammarPages';
import { DayEntries } from '../components/gramatica/DictionaryEntry';

const SHOWN = 8;

// The grammar of every class so far, newest first, on the same card as the home page.
export default function GrammarDaysPage() {
  const { course, days, today, ready } = useClassDays();
  const [data, setData] = useState(null); // { pages, master }
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(SHOWN);

  useEffect(() => {
    Promise.all([getCachedCollection('grammar_pages'), getCachedDoc('curriculum_tracks', 'gramatica_master')])
      .then(([pages, master]) => setData({ pages, master }))
      .catch((err) => {
        console.error('Error loading the grammar by day:', err);
        setFailed(true);
      });
  }, []);

  const cards = useMemo(() => {
    if (!data) return [];
    return (data.master?.[course] || [])
      .filter((row) => days.has(Number(row.dia)) && (row.introText || row.repasoText || row.enlaces))
      .map((row) => ({ dia: Number(row.dia), fecha: days.get(Number(row.dia)), entries: buildDictionaryEntries(row, data.pages) }))
      .filter((c) => c.entries.length > 0)
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.dia - a.dia);
  }, [data, course, days]);

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-8 pb-24 text-left text-slate-800">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap gap-x-6">
          <Link to="/" className="inline-block py-2.5 font-bold text-indigo-700 hover:underline">← Volver al Dashboard</Link>
          <Link to="/gramatica" className="inline-block py-2.5 font-bold text-indigo-700 hover:underline">Toda la gramática</Link>
        </div>
        <h1 className="text-3xl! font-black! tracking-tight! text-slate-900! mt-2! mb-6!">Gramática por día</h1>

        {failed ? (
          <p>No se pudo cargar. Vuelve a abrir la página en un momento.</p>
        ) : !data || !ready ? (
          <p>Cargando…</p>
        ) : cards.length === 0 ? (
          <p>Todavía no hay gramática de otros días.</p>
        ) : (
          <>
            <ol className="m-0! p-0! list-none space-y-6">
              {cards.slice(0, shown).map((c) => (
                <li key={c.dia} className="rounded-2xl border border-stone-200 p-5 sm:p-6 shadow-md" style={PAPER}>
                  <h2 className="text-lg! font-bold! text-stone-700! m-0! mb-4!">
                    Día {c.dia} <span className="font-normal">· {c.fecha === today ? 'Hoy' : longDate(c.fecha)}</span>
                  </h2>
                  <DayEntries entries={c.entries} />
                </li>
              ))}
            </ol>
            {cards.length > shown && (
              <button type="button" onClick={() => setShown(shown + SHOWN)} className="mt-6 cursor-pointer rounded-xl bg-indigo-600 px-6 py-3 font-bold text-white transition-colors hover:bg-indigo-700">
                Ver más días
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}
