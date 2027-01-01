import { useState } from 'react';
import { isPending } from '../../../utils/exportarNotas';
import { shortDate } from '../../../utils/examFlights';

const LINK = 'cursor-pointer py-2 text-sm font-bold text-sky-300 underline underline-offset-4';
const points = (n) => String(n).replace('.', ',');
const count = (tasks) => tasks.filter(isPending).length;

const summary = (t) => {
  if (t.state === 'crear') {
    const n = Object.keys(t.scores).length;
    return n === 1 ? '1 nota' : `${n} notas`;
  }
  return [
    t.changes.length && (t.changes.length === 1 ? '1 nota cambió' : `${t.changes.length} notas cambiaron`),
    t.gone.length && (t.gone.length === 1 ? '1 nota por borrar' : `${t.gone.length} notas por borrar`),
  ].filter(Boolean).join(' · ');
};

// Names are only behind "Ver cuáles", because of the projector.
const Task = ({ task, busy, onDone, nameOf }) => (
  <li className="flex items-start gap-3 border-t border-slate-700 py-3">
    <button type="button" disabled={busy} onClick={onDone} aria-label={`${task.title}: ya está en Schoology`} title="Ya está en Schoology" className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-lg border-2 border-slate-400 bg-slate-900 text-xl font-black text-transparent hover:border-emerald-400 hover:text-emerald-400 focus-visible:text-emerald-400 disabled:cursor-wait disabled:opacity-50">✓</button>
    <div className="min-w-0 flex-1">
      <p className="m-0! font-bold break-words text-white">{task.title}</p>
      <dl className="m-0! flex flex-wrap gap-x-4 text-sm text-slate-300">
        {[['Categoría', task.category], ['Fecha', shortDate(task.fecha)], ['Puntos', task.max]].map(([label, value]) => (
          <div key={label} className="flex gap-1"><dt>{label}:</dt><dd className="m-0! font-bold text-white">{value}</dd></div>
        ))}
      </dl>
      <p className="m-0! text-sm text-slate-300">{summary(task)}</p>
      {task.oldMax && <p className="m-0! text-sm text-amber-300">Antes valía {points(task.oldMax)} puntos. Cambia los puntos en Schoology antes de importar.</p>}
      {(task.changes.length > 0 || task.gone.length > 0) && (
        <details>
          <summary className="cursor-pointer py-1 text-sm font-bold text-sky-300">Ver cuáles</summary>
          <ul className="m-0! list-none! p-0! text-sm">
            {task.changes.map((c) => <li key={c.uid}>{nameOf(c.uid)}: {c.from === null ? 'sin nota' : points(c.from)} → <strong className="text-white">{points(c.to)}</strong></li>)}
            {task.gone.map((uid) => <li key={uid}>{nameOf(uid)}: <strong className="text-amber-300">borra la nota</strong></li>)}
          </ul>
        </details>
      )}
    </div>
  </li>
);

const Group = ({ title, hint, tasks, ...rest }) => tasks.length > 0 && (
  <section className="mt-4">
    <h5 className="m-0! text-base! font-black text-emerald-300!">{title} ({tasks.length})</h5>
    {hint && <p className="m-0! mb-2! text-sm text-slate-300">{hint}</p>}
    <ul className="m-0! list-none! p-0!">{tasks.map((t) => <Task key={t.key} task={t} {...rest} onDone={() => rest.onDone(t)} />)}</ul>
  </section>
);

const Course = ({ course, busy, onDone, onUndo, onFile, nameOf }) => {
  const { name, tasks } = course;
  const left = count(tasks);
  const ready = tasks.filter((t) => t.state === 'lista');
  const of = (state) => tasks.filter((t) => isPending(t) && t.state === state);
  const moving = tasks.filter((t) => t.moving);
  const shared = { busy, onDone, nameOf };
  return (
    <details open={left > 0} className="mt-4 rounded-xl border border-slate-600 bg-slate-800/60 px-4 pb-3">
      <summary className="cursor-pointer py-3 text-lg font-black text-white">
        {name} <span className={`ml-1 text-sm ${left ? 'text-amber-300' : 'text-emerald-300'}`}>{left ? `${left} por hacer` : '✓ Todo está en Schoology'}</span>
      </summary>
      <Group title="Crear en Schoology" hint="Si ya existe allí, solo márcala." tasks={of('crear')} {...shared} />
      <Group title="Actualizar" tasks={of('cambiar')} {...shared} />
      {left > 0 && <button type="button" onClick={onFile} className={LINK}>Bajar el archivo de {course.section} con estas notas</button>}
      {moving.length > 0 && (
        <details className="mt-3 border-t border-slate-700">
          <summary className="cursor-pointer py-2 font-bold text-sky-300">Todavía van a cambiar ({moving.length})</summary>
          <p className="m-0! text-sm text-slate-300">Rutas que aún no vencen y notas de todo el trimestre. No cuentan como pendientes hasta que se cierran, pero puedes mandarlas antes.</p>
          <ul className="m-0! list-none! p-0!">{moving.map((t) => <Task key={t.key} task={t} {...shared} onDone={() => onDone(t)} />)}</ul>
        </details>
      )}
      {ready.length > 0 && (
        <details className="mt-1 border-t border-slate-700">
          <summary className="cursor-pointer py-2 font-bold text-sky-300">Listas ({ready.length})</summary>
          <ul className="m-0! list-none! p-0! text-sm">
            {ready.map((t) => (
              <li key={t.key} className="flex flex-wrap items-center justify-between gap-x-3 border-t border-slate-700 py-1">
                <span className="min-w-0 break-words"><span aria-hidden="true" className="text-emerald-400">✓</span> {t.title}</span>
                {t.at ? <button type="button" disabled={busy} onClick={() => onUndo(t)} className={LINK}>Desmarcar</button> : <span className="py-2 text-slate-400">igual que en Schoology</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </details>
  );
};

// What still has to be put in Schoology, for every class (schoologyTasks in utils/exportarNotas.js).
// quarters: [{ index, label, courses: [{ key, name, section, tasks }] | null }], null = not worked out.
export default function PendienteSchoology({ quarters, quarterIndex, onQuarter, ready, onMark, onUnmark, onFile, nameOf, onClose }) {
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(null); // { text, undo: { course, task } }
  const shown = quarters.find((q) => q.index === quarterIndex);
  // A quarter that just ended and still has something left: easy to forget on the first day of the next.
  const others = quarters.filter((q) => q.index !== quarterIndex && q.recent && q.courses?.some((c) => count(c.tasks)));

  const run = async (action, done) => {
    setBusy(true);
    try {
      await action();
      setLast(done);
    } catch (err) {
      console.error('Error saving the Schoology checklist:', err);
      setLast({ text: 'No se pudo guardar. Inténtalo otra vez.' });
    } finally {
      setBusy(false);
    }
  };
  const unmark = (course, task) => run(() => onUnmark(course, task), { text: `${task.title} (${course.name}) volvió a la lista.` });
  const mark = (course, task) => run(() => onMark(course, [task]), { text: `${task.title} (${course.name}) está lista.`, undo: { course, task } });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label="Pendiente en Schoology" className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-slate-800 text-left text-slate-200 shadow-2xl">
        <div className="flex items-start justify-between gap-3 p-6 pb-3">
          <h3 className="m-0! text-xl! font-black! text-white!">Pendiente en Schoology</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer px-2 text-3xl font-bold leading-none text-slate-300 hover:text-white">×</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <label className="block text-sm font-bold">Trimestre
            <select value={quarterIndex >= 0 ? quarterIndex : ''} onChange={(e) => { onQuarter(Number(e.target.value)); setLast(null); }} className="w-full rounded-lg border border-slate-600 bg-slate-900 p-3 font-bold text-white">
              {quarterIndex < 0 && <option value="">Elige uno</option>}
              {quarters.map((q) => <option key={q.index} value={q.index}>{q.label}</option>)}
            </select>
          </label>
          {others.map((q) => (
            <p key={q.index} className="mb-0! mt-3! rounded-lg bg-amber-950/60 px-3 py-1 text-sm text-amber-200">
              Del {q.label} {q.courses.reduce((n, c) => n + count(c.tasks), 0) === 1 ? 'queda 1 nota' : `quedan ${q.courses.reduce((n, c) => n + count(c.tasks), 0)} notas`}. <button type="button" onClick={() => onQuarter(q.index)} className={LINK}>Ver</button>
            </p>
          ))}
          <p className="mb-0! mt-3! text-sm text-slate-300">Marca cada nota cuando ya la hayas puesto en Schoology. Si después cambia aquí, vuelve sola a la lista.</p>
          {!ready || (shown && !shown.courses) ? <p className="mb-0! mt-4!">Cargando las notas…</p>
            : shown?.courses.map((course) => (
              <Course key={`${quarterIndex}_${course.key}`} course={course} busy={busy} nameOf={nameOf} onFile={() => onFile(course)} onDone={(t) => mark(course, t)} onUndo={(t) => unmark(course, t)} />
            ))}
        </div>
        {last && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-x-3 rounded-b-2xl border-t border-slate-700 bg-slate-900 px-6 py-2 text-sm text-emerald-200">
            <span>{last.text}</span>
            {last.undo && <button type="button" disabled={busy} onClick={() => unmark(last.undo.course, last.undo.task)} className={LINK}>Deshacer</button>}
          </div>
        )}
      </div>
    </div>
  );
}
