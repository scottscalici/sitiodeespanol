import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import CafeStreet from '../components/scenes/CafeStreet';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { topicsOf } from '../utils/cafe';
import { longDate } from '../utils/examFlights';
import { getCachedCollection } from '../utils/firestoreCache';
import { fetchMySelfEvaluations, hasSelfEvaluation } from '../utils/selfEvaluation';

const PRACTICE = 'inline-flex min-h-11 items-center rounded-lg bg-[#1d4a3a] px-5 py-3 font-bold text-white hover:bg-[#163a2d]';

// Every conversation this student's class has had, newest first, on the café's menu.
export default function ConversacionesPage() {
  const { course, days, ready } = useClassDays();
  const { currentUser, userData } = useAuth();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [docs, setDocs] = useState(null);
  const [evaluated, setEvaluated] = useState(null); // ids of the ones with a self-evaluation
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

  const anyRubric = past.some(hasSelfEvaluation);
  useEffect(() => {
    if (!uid || !anyRubric) return;
    fetchMySelfEvaluations(uid)
      .then(setEvaluated)
      .catch((err) => console.error('Error loading the self-evaluations:', err));
  }, [uid, anyRubric]);

  return (
    <div className="relative min-h-screen pb-20">
      <CafeStreet />
      <div className="relative z-10 mx-auto max-w-3xl px-4 pt-40 text-left text-stone-900">
        <Link to="/" className="mb-6 inline-block rounded-lg bg-[#fffdf7] px-4 py-2 font-bold hover:underline">← Volver al Dashboard</Link>
        <main className="rounded-2xl bg-[#fffdf7] p-5 shadow-lg ring-1 ring-[#d3bf86] sm:p-8">
          <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-stone-900! m-0!">Conversaciones</h1>
          <p className="mt-1! text-lg">Todas las que ha tenido tu clase. Puedes volver a practicar cualquiera.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/tabu" className={PRACTICE}>Tabú: describe la palabra</Link>
            {course === 's4' && <Link to="/oral" className={PRACTICE}>Oral del IB: {userData?.ibLevel === 'hl' || userData?.role === 'admin' ? 'pasajes y fotos' : 'habla de una foto'}</Link>}
          </div>
          {docs === null || !ready ? (
            <p className="mt-6! text-lg">Abriendo el café…</p>
          ) : past.length === 0 ? (
            <p className="mt-6! text-lg font-bold">Tu clase todavía no ha tenido ninguna.</p>
          ) : (
            <ul className="m-0 mt-6 list-none divide-y-2 divide-dashed divide-[#d3bf86] p-0">
              {past.map((c) => {
                const topics = topicsOf(c).length;
                return (
                  <li key={c.id}>
                    <Link to={c.externalLink || `/actividad/conversacion/${c.id}`} className="block py-4 hover:bg-amber-50">
                      <span className="block text-xl font-bold leading-snug break-words underline decoration-[#1d4a3a] underline-offset-4">{c.titulo}</span>
                      <span className="mt-1 block text-stone-700">
                        {longDate(c.fecha)}
                        {topics > 0 && `. ${topics === 1 ? '1 tema' : `${topics} temas`}`}
                      </span>
                      {evaluated && hasSelfEvaluation(c) && (
                        <span className="mt-1 block font-bold text-stone-900">{evaluated.has(c.id) ? '✓ Autoevaluación entregada' : 'Falta tu autoevaluación'}</span>
                      )}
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
