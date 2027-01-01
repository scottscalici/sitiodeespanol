import { useState } from 'react';
import { toCsv } from '../../../utils/exportarNotas';
import { shortDate } from '../../../utils/examFlights';

const FIELD = 'w-full rounded-lg border border-slate-600 bg-slate-900 p-3 font-bold text-white';

// The class's column next to what its courses in Schoology have (4B is two courses there).
const stateOf = (column, courses) => {
  const found = courses.flatMap((c) => c.tasks.filter((t) => t.key === column.key).map((t) => ({ ...t, course: c })));
  const missing = found.filter((t) => t.state === 'crear');
  return {
    isNew: !found.length || missing.length === found.length,
    missingIn: missing.length < found.length ? missing.map((t) => t.course.name) : [],
    changed: found.reduce((n, t) => n + t.changes.length, 0),
    gone: found.flatMap((t) => t.gone),
    newMax: found.some((t) => t.oldMax),
    fecha: column.fecha || found[0]?.fecha,
    at: found.map((t) => t.at).filter(Boolean).sort().pop(),
  };
};

const Status = ({ state }) => {
  if (state.isNew) return <span className="font-bold text-amber-300">Falta crearla en Schoology</span>;
  if (state.missingIn.length) return <span className="font-bold text-amber-300">Falta crearla en {state.missingIn.join(' y ')}</span>;
  if (state.changed || state.gone.length) return <span className="font-bold text-sky-300">{state.changed === 1 ? '1 nota cambió' : `${state.changed} notas cambiaron`}</span>;
  return <span className="text-slate-400">{state.at ? `Sin cambios desde el ${shortDate(state.at)}` : 'Igual que en Schoology'}</span>;
};

const Row = ({ column, state, checked, onChange, students, nameOf }) => (
  <li className="border-t border-slate-700">
    <label className="flex cursor-pointer items-start gap-3 py-3">
      <input type="checkbox" checked={checked} onChange={onChange} className="mt-1 h-5 w-5 shrink-0 accent-emerald-500" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-white break-words">{column.title}</span>
        <span className="block text-sm text-slate-300">{state.fecha && <>Fecha: {shortDate(state.fecha)} · </>}{column.max} puntos · {Object.keys(column.scores).length} de {students.length} con nota · <Status state={state} /></span>
        {state.newMax && <span className="block text-sm text-amber-300">Ahora vale {column.max} puntos: cámbialos en Schoology antes de importar.</span>}
        {state.gone.length > 0 && <span className="block text-sm text-amber-300">Ya no {state.gone.length === 1 ? 'tiene' : 'tienen'} esta nota, y el archivo no la borra. Bórrala en Schoology: {state.gone.map(nameOf).join(', ')}.</span>}
      </span>
    </label>
  </li>
);

// One class and one quarter for Schoology (utils/exportarNotas.js). What is new or has
// changed comes checked. Downloading doesn't mark anything as done: the upload can fail, so
// the teacher says when it's in, here or in the checklist (PendienteSchoology.jsx).
const Columns = ({ columns, courses, students, quarter, section, nameOf, onMark }) => {
  const [picked, setPicked] = useState({}); // key -> what the teacher chose, over the default
  const [message, setMessage] = useState('');
  const [downloaded, setDownloaded] = useState(null); // { keys, courses still not marked }

  if (!columns.length) return <p className="mb-0! mt-4!">Todavía no hay notas para exportar en este trimestre.</p>;

  const states = new Map(columns.map((c) => [c.key, stateOf(c, courses)]));
  const isOn = (c) => picked[c.key] ?? (states.get(c.key).isNew || states.get(c.key).missingIn.length > 0 || states.get(c.key).changed > 0);
  const chosen = columns.filter(isOn);
  const same = (c) => {
    const { isNew, missingIn, changed, gone, newMax } = states.get(c.key);
    return !isNew && !missingIn.length && !changed && !gone.length && !newMax;
  };
  const mine = columns.filter((c) => !same(c));
  const there = columns.filter(same);
  const all = mine.every(isOn);
  const row = (c) => (
    <Row key={c.key} column={c} state={states.get(c.key)} checked={isOn(c)} onChange={(e) => setPicked({ ...picked, [c.key]: e.target.checked })} students={students} nameOf={nameOf} />
  );
  const withId = students.filter((s) => s.schoologyId);
  const withoutId = students.filter((s) => !s.schoologyId);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(withId, chosen, (s) => nameOf(s.id))], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `notas_${section}_${quarter}_${new Date().toLocaleDateString('en-CA')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setDownloaded({ keys: new Set(chosen.map((c) => c.key)), courses: courses.map((c) => c.key) });
    setMessage('Listo. Súbelo en Schoology: Gradebook → ⋮ → Import. No lo guardes antes en Excel.');
  };
  const uploaded = async (course) => {
    try {
      await onMark(course, course.tasks.filter((t) => downloaded.keys.has(t.key)));
      setDownloaded((prev) => ({ ...prev, courses: prev.courses.filter((key) => key !== course.key) }));
      setPicked({});
      setMessage(`${course.name}: marcadas como puestas en Schoology.`);
    } catch (err) {
      console.error('Error saving what was uploaded:', err);
      setMessage('No se pudo guardar que ya lo subiste. Inténtalo otra vez.');
    }
  };

  return (
    <>
      <p className="mb-0! mt-4! text-sm text-slate-300">Si una nota todavía no existe en Schoology, créala allí primero, en su categoría y con esos puntos. Lo que todavía no cuenta va en blanco.</p>
      <button type="button" onClick={() => setPicked({ ...picked, ...Object.fromEntries(mine.map((c) => [c.key, !all])) })} className="mt-2 cursor-pointer py-2 text-sm font-bold text-sky-300 underline underline-offset-4">{all ? 'Quitar todas' : 'Marcar todas'}</button>
      {[...new Set(mine.map((c) => c.category))].map((category) => (
        <section key={category} className="mt-3">
          <h4 className="m-0! mb-1! font-black text-emerald-300">{category}</h4>
          <ul className="m-0! list-none! p-0!">
            {mine.filter((c) => c.category === category).map(row)}
          </ul>
        </section>
      ))}
      {there.length > 0 && (
        <details className="mt-4 border-t border-slate-700 pt-2">
          <summary className="cursor-pointer py-2 font-bold text-sky-300">Listas en Schoology ({there.length})</summary>
          <p className="m-0! mb-2! text-sm text-slate-300">No hace falta mandarlas: son iguales aquí y allí. Si corriges una aquí, sube sola a la lista de arriba.</p>
          <ul className="m-0! list-none! p-0!">{there.map(row)}</ul>
        </details>
      )}
      {withoutId.length > 0 && <p className="mb-0! mt-4! rounded-lg bg-amber-950/60 p-3 text-sm text-amber-200">No van en el archivo porque les falta el ID de Schoology: {withoutId.map((s) => nameOf(s.id)).join(', ')}.</p>}
      <div className="sticky -bottom-6 -mx-6 -mb-6 mt-4 border-t border-slate-700 bg-slate-800 p-4 px-6">
        {message && <p role="status" className="mb-3! mt-0! text-sm text-emerald-200">{message}</p>}
        {courses.filter((c) => downloaded?.courses.includes(c.key)).map((c) => (
          <button key={c.key} type="button" onClick={() => uploaded(c)} className="mb-3 w-full cursor-pointer rounded-lg border-2 border-emerald-500 px-4 py-3 font-black text-emerald-200 hover:bg-emerald-900/50">Ya lo subí al curso de {c.name}</button>
        ))}
        <button type="button" disabled={!chosen.length || !withId.length} onClick={download} className="w-full cursor-pointer rounded-lg bg-emerald-700 px-4 py-3 font-black text-white hover:bg-emerald-600 disabled:cursor-default disabled:opacity-50">
          {!chosen.length ? 'Nada elegido' : chosen.length === 1 ? 'Descargar 1 nota' : `Descargar ${chosen.length} notas`}
        </button>
      </div>
    </>
  );
};

export default function ExportarNotas({ classes, classKey, onClass, quarters, quarterIndex, onQuarter, ready, onClose, ...rest }) {
  const section = classKey?.split('|')[1];
  const quarter = quarterIndex >= 0 ? `Q${quarterIndex + 1}` : null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label="Exportar a Schoology" className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-6 text-left text-slate-200 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="m-0! text-xl! font-black! text-white!">Exportar a Schoology</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer px-2 text-3xl font-bold leading-none text-slate-300 hover:text-white">×</button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block text-sm font-bold">Clase
            <select value={classKey || ''} onChange={(e) => onClass(e.target.value)} className={FIELD}>
              {!classKey && <option value="">Elige una</option>}
              {classes.map((key) => <option key={key} value={key}>{key.split('|')[1]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-bold">Trimestre
            <select value={quarterIndex >= 0 ? quarterIndex : ''} onChange={(e) => onQuarter(e.target.value)} className={FIELD}>
              {quarterIndex < 0 && <option value="">Elige uno</option>}
              {quarters.map((q, i) => <option key={i} value={i}>{q.label || `Q${i + 1}`}</option>)}
            </select>
          </label>
        </div>
        {!classKey || !quarter ? null : ready
          ? <Columns key={`${classKey}_${quarter}`} section={section} quarter={quarter} {...rest} />
          : <p className="mb-0! mt-4!">Cargando las notas…</p>}
      </div>
    </div>
  );
}
