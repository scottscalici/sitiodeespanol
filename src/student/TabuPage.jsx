import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import CafeStreet from '../components/scenes/CafeStreet';
import TabuTable from '../components/tabu/TabuTable';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedCollection } from '../utils/firestoreCache';
import { hasSelfEvaluation } from '../utils/selfEvaluation';
import { courseOfBook, fetchTabuIndex, isAssigned, openSets, sectionName, sortSets, tabuHref, wordCount } from '../utils/tabu';

const titleOf = (set) => (set.chapter === 'mas' ? 'Más palabras' : `Capítulo ${set.chapter}`);

const Menu = ({ sets, books }) => (
  <main className="mx-auto max-w-3xl rounded-2xl bg-[#fffdf7] p-5 text-stone-900 shadow-lg ring-1 ring-[#d3bf86] sm:p-8">
    <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-stone-900! m-0!">Tabú: describe la palabra</h1>
    <p className="mt-1! text-lg">Elige una sección. Describe la palabra en español para que los demás la adivinen.</p>
    {sets.length === 0 && <p className="mt-6! text-lg font-bold">Todavía no hay secciones abiertas.</p>}
    {books.map((book) => (
      <section key={book} className="mt-6">
        <h2 className="text-2xl! font-black! text-stone-900! m-0!">{book}</h2>
        {sets.filter((s) => s.textbook === book).map((s) => (
          <div key={s.id} className="mt-3">
            <h3 className="text-lg! font-bold! text-stone-700! m-0!">{titleOf(s)}</h3>
            <ul className="m-0! mt-1! grid list-none! gap-2 p-0! sm:grid-cols-2">
              {s.sections.map(({ id, n }) => (
                <li key={id}>
                  <Link to={tabuHref(s.id, id)} className="flex min-h-12 items-center justify-between gap-3 rounded-lg bg-[#1d4a3a] px-4 py-3 text-lg font-bold text-white hover:bg-[#163a2d]">
                    {sectionName(id)} <span className="shrink-0 text-base font-normal">{wordCount(n)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    ))}
  </main>
);

// /tabu, every section a class can practice, and /tabu/:setId/:section, one of them. On
// the day it's assigned (and after), the rubric comes with it here too.
export default function TabuPage() {
  const { setId, section } = useParams();
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const { course, days, ready } = useClassDays();
  const [index, setIndex] = useState(null);
  const [assigned, setAssigned] = useState([]);

  useEffect(() => {
    Promise.all([fetchTabuIndex(), getCachedCollection('conversaciones')])
      .then(([data, conversations]) => {
        setAssigned(conversations.filter((c) => c.tabu && hasSelfEvaluation(c)));
        setIndex(data);
      })
      .catch((err) => {
        console.error('Error loading Tabú:', err);
        setIndex({ sets: [], open: {} });
      });
  }, []);

  const loading = !index || !ready;
  const sets = loading ? [] : isAdmin ? sortSets(index.sets) : openSets(index, course);
  const mine = assigned.find((c) => isAssigned(c, setId, section) && (isAdmin || ([c.courses || []].flat().includes(course) && [c.dias || []].flat().some((d) => days.has(Number(d))))));
  const set = index?.sets?.find((s) => s.id === setId);
  const allowed = isAdmin || mine || sets.some((s) => s.id === setId && s.sections.some((x) => x.id === section));

  return (
    <div className="relative min-h-screen pb-20">
      <CafeStreet />
      <div className="relative z-10 mx-auto max-w-7xl px-4 pt-40 text-left sm:px-6">
        <Link to={setId ? '/tabu' : '/conversaciones'} className="mb-6 inline-block rounded-lg bg-[#fffdf7] px-4 py-2 font-bold text-stone-900 hover:underline">{setId ? '← Todas las secciones' : '← Conversaciones'}</Link>
        {loading ? (
          <p className="mx-auto max-w-3xl rounded-2xl bg-[#fffdf7] p-6 text-lg text-stone-900">Abriendo el café…</p>
        ) : !setId ? (
          <Menu sets={sets} books={[...new Set(sets.map((s) => s.textbook))]} />
        ) : allowed ? (
          <TabuTable setId={setId} section={section} course={isAdmin && set ? courseOfBook(set.textbook) : course} activityId={mine?.id} />
        ) : (
          <p className="mx-auto max-w-3xl rounded-2xl bg-[#fffdf7] p-6 text-lg font-bold text-stone-900">Esta sección todavía no está abierta.</p>
        )}
      </div>
    </div>
  );
}
