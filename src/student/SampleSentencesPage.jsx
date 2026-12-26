import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Pizarra, { Wall } from '../components/Pizarra';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { longDate } from '../utils/examFlights';
import { getCachedCollection } from '../utils/firestoreCache';

// The board of one día, big enough to project. The home card links to one set with
// ?set=<doc id>; without it, every set of that día shows, one board each.
// Students write the answers on paper: there is nothing to type or grade on purpose,
// because too many answers are right ("quiero estudiar", "quiero que tú estudies").
export default function SampleSentencesPage() {
  const { courseId, targetDia } = useParams();
  const [searchParams] = useSearchParams();
  const only = searchParams.get('set');
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const { course, dates, today } = useClassDays();
  const [sets, setSets] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getCachedCollection('sentence_sets')
      .then(setSets)
      .catch((err) => {
        console.error('Error loading the sentences:', err);
        setFailed(true);
      });
  }, []);

  const dia = Number(targetDia);
  const boards = useMemo(
    () => (sets || []).filter((s) => (!only || s.id === only) && (s.assignments || []).some((a) => a.course === courseId && Number(a.dia) === dia)),
    [sets, only, courseId, dia]
  );
  const fecha = courseId === course ? dates.get(dia) : null;
  const when = `${fecha ? `${fecha === today ? 'Hoy' : longDate(fecha)}. ` : ''}Día ${targetDia}`;

  return (
    <Wall>
      <div className="mx-auto max-w-5xl">
        <div className="mb-4 flex flex-wrap gap-x-6">
          <Link to="/" className="inline-block py-2.5 font-bold hover:underline">← Volver al Dashboard</Link>
          <Link to="/pizarras" className="inline-block py-2.5 font-bold hover:underline">Pizarras guardadas</Link>
        </div>
        {failed ? (
          <p>No se pudieron cargar. Vuelve a abrir la página en un momento.</p>
        ) : !sets ? (
          <p>Cargando…</p>
        ) : boards.length === 0 ? (
          <p>No hay oraciones para este día.</p>
        ) : (
          <div className="space-y-10">
            {boards.map((s) => <Pizarra key={s.id} set={s} when={when} saved={!!fecha && fecha < today} big isAdmin={isAdmin} />)}
            {isAdmin && <p>Toca un espacio en blanco para ver la respuesta. Los estudiantes no pueden.</p>}
          </div>
        )}
      </div>
    </Wall>
  );
}
