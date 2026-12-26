import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedCollection } from '../utils/firestoreCache';
import { longDate } from '../utils/examFlights';
import Pizarra, { Wall } from '../components/Pizarra';

const INKS = ['#1d4ed8', '#166534', '#0e7490', '#9a3412'];

// Every board of sentences this class has had, newest first.
export default function PizarrasPage() {
  const { userData } = useAuth();
  const { course, days, today, ready } = useClassDays();
  const [sets, setSets] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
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
    <Wall>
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
            {boards.map((b, i) => (
              <Pizarra key={`${b.id}-${b.dia}`} set={b} ink={INKS[i % INKS.length]} when={`${b.fecha === today ? 'Hoy' : longDate(b.fecha)}. Día ${b.dia}`} saved preview={3} isAdmin={userData?.role === 'admin'} />
            ))}
          </div>
        )}
      </div>
    </Wall>
  );
}
