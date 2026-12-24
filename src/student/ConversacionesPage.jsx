import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import CafeStreet from '../components/scenes/CafeStreet';
import useClassDays from '../hooks/useClassDays';
import useDone from '../hooks/useDone';
import { promptsOf } from '../utils/cafe';
import { longDate } from '../utils/examFlights';
import { getCachedCollection } from '../utils/firestoreCache';

// Every conversation this student's class has had, newest first, on the café's menu.
export default function ConversacionesPage() {
  const { course, days, ready } = useClassDays();
  const { done } = useDone('cafe');
  const [docs, setDocs] = useState(null);
  useEffect(() => {
    getCachedCollection('conversaciones')
      .then(setDocs)
      .catch((err) => {
        console.error('Error loading the conversations:', err);
        setDocs([]);
      });
  }, []);
  const past = useMemo(
    () =>
      (docs || [])
        .filter((c) => [c.courses || []].flat().includes(course))
        .map((c) => ({ ...c, fecha: [c.dias || []].flat().map((d) => days.get(Number(d))).filter(Boolean).sort().at(-1) }))
        .filter((c) => c.fecha)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [docs, course, days]
  );

  return (
    <div className="relative min-h-screen pb-20">
      <CafeStreet />
      <div className="relative z-10 mx-auto max-w-3xl px-4 pt-40 text-left text-stone-900">
        <Link to="/" className="mb-6 inline-block rounded-lg bg-[#fffdf7] px-4 py-2 font-bold hover:underline">← Volver al Dashboard</Link>
        <main className="rounded-2xl bg-[#fffdf7] p-5 shadow-lg ring-1 ring-[#d3bf86] sm:p-8">
          <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-stone-900! m-0!">Conversaciones</h1>
          <p className="mt-1! text-lg">Todas las que ha tenido tu clase. Puedes volver a practicar cualquiera.</p>
          {docs === null || !ready ? (
            <p className="mt-6! text-lg">Abriendo el café…</p>
          ) : past.length === 0 ? (
            <p className="mt-6! text-lg font-bold">Tu clase todavía no ha tenido ninguna.</p>
          ) : (
            <ul className="m-0 mt-6 list-none divide-y-2 divide-dashed divide-[#d3bf86] p-0">
              {past.map((c) => {
                const prompts = promptsOf(c);
                const mine = done[c.id];
                const count = (mine?.temas || []).filter((k) => prompts.some((p) => p.key === k)).length;
                return (
                  <li key={c.id}>
                    <Link to={c.externalLink || `/actividad/conversacion/${c.id}`} className="block py-4 hover:bg-amber-50">
                      <span className="block text-xl font-bold leading-snug break-words underline decoration-[#1d4a3a] underline-offset-4">{c.titulo}</span>
                      <span className="mt-1 block text-stone-700">
                        {longDate(c.fecha)}
                        {prompts.length > 0 && `. ${count ? `Practicaste ${count} de ${prompts.length} temas` : prompts.length === 1 ? '1 tema' : `${prompts.length} temas`}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </main>
      </div>
    </div>
  );
}
