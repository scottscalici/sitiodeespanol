import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotaDetalle from '../components/notas/NotaDetalle';
import { gradeFor } from '../utils/notas';
import { fetchMyGradeData, fetchNotaVisible } from '../utils/notasData';
import { longDate } from '../utils/examFlights';

const RULED = {
  backgroundColor: '#fdf9ee',
  backgroundImage: 'linear-gradient(90deg, transparent 0 14px, #e2a9a4 14px 15.5px, transparent 15.5px)',
};

// "Mi nota": the class grade so far, like a school report card. Only the student sees it
// (utils/notasData.js says where imported grades are kept, and why not in the profile).
export default function MiNotaPage() {
  const { currentUser, userData } = useAuth();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const isAdmin = userData?.role === 'admin';
  const { course, section } = userData || {};
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | hidden | failed | ready

  useEffect(() => {
    if (!uid || isAdmin || !course) return undefined;
    let cancelled = false;
    (async () => {
      try {
        if (!(await fetchNotaVisible())) return !cancelled && setState('hidden');
        const loaded = await fetchMyGradeData(uid, { course, section });
        if (cancelled) return undefined;
        setData(loaded);
        return setState('ready');
      } catch (err) {
        console.error('Error loading the grade:', err);
        return !cancelled && setState('failed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, isAdmin, course, section]);

  const grade = useMemo(() => data && gradeFor({ ...data, student: userData }), [data, userData]);
  const message = isAdmin
    ? 'Esta página es de cada estudiante. En el Gradebook, toca la nota de alguien para ver lo mismo que ve esa persona.'
    : !uid ? 'Entra con tu cuenta para ver tu nota.'
      : state === 'hidden' ? 'Tu profe todavía no ha abierto esta página.'
        : state === 'failed' ? 'No pudimos calcular tu nota. Revisa tu conexión y vuelve a abrir esta página.'
          : !grade ? 'Sumando tus puntos…' : null;

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl px-3 pb-24 pt-5 text-left font-sans sm:px-4">
      <Link to="/" className="inline-block rounded-lg bg-white/90 px-4 py-3 font-bold text-slate-900 shadow hover:bg-white">← Volver al Dashboard</Link>
      <main className="mt-4 rounded-sm py-6 pl-8 pr-4 shadow-xl sm:py-8 sm:pl-10 sm:pr-8" style={RULED}>
        <p className="m-0! text-sm font-bold text-slate-600">Libreta de notas</p>
        <h1 className="m-0! text-3xl! font-black! leading-tight! tracking-tight! text-slate-900!">Mi nota</h1>
        {message ? (
          <p className="mb-0! mt-3! text-slate-800">{message}</p>
        ) : (
          <>
            {grade.percent !== null && <p className="m-0! mt-3! text-6xl font-black leading-none tracking-tight text-[#1f5a46]">{(Math.round(grade.percent * 10) / 10).toFixed(1)}%</p>}
            <p className="mb-5! mt-2! text-slate-700">
              {data.range ? `Desde el ${longDate(data.range.startDate)}.` : 'Todo el año.'} Es un cálculo del sitio y solo lo ves tú. Tu nota oficial está en PowerSchool.
            </p>
            <NotaDetalle grade={grade} />
          </>
        )}
      </main>
    </div>
  );
}
