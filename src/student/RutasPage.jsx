import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedDoc } from '../utils/firestoreCache';
import { shortDate } from '../utils/examFlights';
import { withExtensions } from '../utils/homeworkExtension';
import { fetchUnitProgressMeta, getAssignedDominioTasks, getUnitSummary, pathGrade } from '../utils/learningPathProgress';
import Peak from '../components/rutas/Peak';
import FarRange from '../components/scenes/FarRange';

const placeOf = (percent) => (percent >= 100 ? '¡Llegaste a la cumbre!' : percent > 0 ? `Campamento al ${percent}%` : 'Sin empezar');

// Every Learning Path the class has been given, as one mountain range: a flag on the
// finished ones and a camp partway up the rest.
export default function RutasPage() {
  const { userData } = useAuth();
  const { course, days, dates, today, ready } = useClassDays();
  const [tasks, setTasks] = useState(null);
  const [metas, setMetas] = useState({});
  const lastDia = [...days.keys()].at(-1) || 0;

  useEffect(() => {
    getCachedDoc('curriculum_tracks', 'tareas_master')
      .then((all) => setTasks(all?.[course] || []))
      .catch((err) => {
        console.error('Error loading the paths:', err);
        setTasks([]);
      });
  }, [course]);

  const extensions = userData?.homeworkExtensions;
  const assigned = useMemo(() => {
    const all = getAssignedDominioTasks(withExtensions(tasks, extensions, course), lastDia);
    return all.filter((t, i) => all.findIndex((o) => o.path_id === t.path_id) === i);
  }, [tasks, extensions, course, lastDia]);

  // Each mountain shows as soon as its own path is in.
  const ids = assigned.map((t) => t.path_id).join('|');
  useEffect(() => {
    let cancelled = false;
    ids.split('|').filter(Boolean).forEach((id) =>
      fetchUnitProgressMeta(id)
        .then((meta) => !cancelled && setMetas((all) => ({ ...all, [id]: meta })))
        .catch((err) => console.error(`Error loading the path ${id}:`, err))
    );
    return () => {
      cancelled = true;
    };
  }, [ids]);

  const fechaByDia = Object.fromEntries(dates);
  const peaks = assigned.map((task) => {
    const meta = metas[task.path_id];
    const node = userData?.progress?.[task.path_id];
    const live = meta ? getUnitSummary(userData?.progress, task.path_id, meta).percent : null;
    const graded = meta ? Math.round(pathGrade(task, { progress: userData?.progress, tasks: assigned, metas, fechaByDia })) : null;
    const due = dates.get(Number(task.day_due));
    return {
      id: task.path_id,
      title: (task.titulo || task.path_id).trim(),
      kind: meta?.contentType,
      // Credit the teacher gave by hand counts as climbed, and so does the other ruta of a choice.
      percent: node?.teacherOverride?.forceCreditPercent != null || (task.orPath && graded >= 100) ? Math.max(graded, task.orPath ? live : 0) : live,
      graded,
      due,
      late: Boolean(due) && due < today,
      to: `/student-learning-path/${lastDia}?course=${course}&path=${encodeURIComponent(task.path_id)}`,
    };
  });
  const known = peaks.length > 0 && peaks.every((p) => p.percent !== null);
  const flags = peaks.filter((p) => p.percent >= 100).length;
  const next = known && (peaks.filter((p) => p.percent < 100 && !p.late).at(-1) || peaks.find((p) => p.percent < 100));

  return (
    <div className="min-h-screen overflow-x-clip font-sans">
      <FarRange />
      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-5 pb-28 text-left">
        <Link to="/" className="inline-block py-2 font-bold text-white hover:underline">← Volver al Dashboard</Link>
        <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! leading-tight! text-white! m-0!">Mis rutas</h1>
        <p className="mb-0! mt-1! text-lg text-white">
          {!ready || tasks === null || (peaks.length > 0 && !known)
            ? 'Mirando el horizonte…'
            : !peaks.length
              ? 'Todavía no hay rutas. La primera montaña aparece cuando tu profe la asigne.'
              : flags === peaks.length
                ? `¡Tu bandera está en las ${flags} cumbres!`
                : `Tu bandera está en ${flags} de ${peaks.length} cumbres.`}
        </p>
        {next && (
          <Link to={next.to} className="mt-4 inline-block rounded-lg bg-[#ffb020] px-5 py-3 font-bold text-[#2b1a04] hover:bg-[#ffc557]">
            {next.percent > 0 ? 'Seguir subiendo' : 'Empezar'}: {next.title}
          </Link>
        )}
        <ul className="m-0 mt-8 grid list-none grid-cols-2 gap-x-0 gap-y-8 p-0 lg:grid-cols-3">
          {peaks.map((p) => (
            <li key={p.id} className="min-w-0">
              <Link to={p.to} className="group flex h-full flex-col outline-offset-4 focus-visible:outline-2 focus-visible:outline-white">
                <Peak kind={p.kind} percent={p.percent} className={`-mx-[6%] block w-[112%] max-w-none transition-opacity duration-500 motion-reduce:transition-none ${p.percent === null ? 'opacity-40' : ''}`} />
                <span className="relative mx-1 -mt-3 block flex-1 rounded-lg bg-[#fffaf0] px-3 py-3 sm:mx-2 sm:px-4 text-[#22180d] shadow-lg ring-1 ring-[#c9ad7d] group-hover:bg-white">
                  <span className="block text-lg font-black leading-tight break-words">{p.title}</span>
                  <span className="mt-1 block font-bold text-[#7a3a05]">{p.percent === null ? '…' : placeOf(p.percent)}</span>
                  {p.percent !== null && p.graded !== p.percent && <span className="block text-sm">Para la nota cuenta {p.graded}%</span>}
                  {p.due && <span className="block text-sm text-[#5d4a33]">{p.late ? 'Venció' : p.due === today ? 'Vence hoy,' : 'Vence'} {shortDate(p.due)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
