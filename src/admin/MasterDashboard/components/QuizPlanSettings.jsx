import { useEffect, useMemo, useState } from 'react';
import { getCachedDoc } from '../../../utils/firestoreCache';
import { isOralQuiz, isVocabQuiz } from '../../../utils/classQuizzes';
import { guessPath, podsTeaching } from '../../../utils/examPath';
import { shortDate } from '../../../utils/examFlights';
import { vocabCheckpoints } from '../../../utils/pathStatus';

const select = 'bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm font-bold text-white';
const Choice = ({ name, value, options, onChange }) => (
  <fieldset className="border-0 p-0 m-0 flex flex-wrap items-center gap-2">
    <legend className="float-left w-28 text-sm font-bold text-slate-300">{name}</legend>
    {options.map(([id, label]) => (
      <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={`rounded-lg px-4 py-2 text-sm font-black border ${value === id ? 'bg-violet-600 border-violet-400 text-white' : 'bg-slate-800 border-slate-600 text-slate-200 hover:border-slate-400'}`}>
        {label}
      </button>
    ))}
  </fieldset>
);

// How one quiz is taken, and where students should be in its Learning Path by
// when. `plan` = { delivery, format, path: { pathId, checkpoints: [{ dia, podId }] } | null },
// kept by the page and saved with the rest of the quiz.
export default function QuizPlanSettings({ circle, config, plan, onChange }) {
  const [calendar, setCalendar] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [paths, setPaths] = useState({});

  useEffect(() => {
    Promise.all([getCachedDoc('config', 'academic_year_2026_2027'), getCachedDoc('curriculum_tracks', 'tareas_master')])
      .then(([year, tareas]) => {
        setCalendar(year?.map || []);
        setTasks((tareas?.[circle.course] || []).filter((t) => t.tipo === 'Dominio' && t.path_id));
      })
      .catch((err) => console.error('Error loading the paths for this quiz:', err));
  }, [circle.course]);

  // Paths assigned around this quiz, to suggest the one that teaches it.
  const nearby = useMemo(
    () => [...new Set(tasks.filter((t) => Number(t.day_assigned) <= Number(circle.evalDia) && Number(t.day_due) >= Number(circle.evalDia) - 6).map((t) => t.path_id))],
    [tasks, circle.evalDia]
  );
  const pathId = plan.path?.pathId || '';
  const needed = [...new Set([...nearby, pathId])].filter(Boolean).join('|');
  useEffect(() => {
    if (!needed) return;
    Promise.all(needed.split('|').map((id) => getCachedDoc('learning_paths', id).then((p) => [id, p])))
      .then((found) => setPaths((all) => ({ ...all, ...Object.fromEntries(found) })))
      .catch((err) => console.error('Error loading a path:', err));
  }, [needed]);

  const suggested = pathId ? null : guessPath(circle.segment, nearby.filter((id) => paths[id]).map((id) => ({ pathId: id, path: paths[id] })));
  const path = paths[pathId];
  const pods = path?.pods || [];
  const checkpoints = plan.path?.checkpoints || [];
  const dias = useMemo(() => {
    const byDia = new Map();
    calendar.filter((c) => c.dia != null && c.fecha).forEach((c) => byDia.set(Number(c.dia), [...(byDia.get(Number(c.dia)) || []), `${c.ciclo || ''} ${shortDate(c.fecha)}`.trim()]));
    return [...byDia].sort((a, b) => a[0] - b[0]);
  }, [calendar]);

  const vocab = isVocabQuiz(circle.evalLabel, config);
  const delivery = plan.delivery || (isOralQuiz({ course: circle.course, label: circle.evalLabel, config }) ? 'oral' : 'written');
  // What students are measured against when no goal is set here.
  const goalPath = path || suggested?.path;
  const [goal] = vocab && goalPath && !checkpoints.length ? vocabCheckpoints([{ dia: circle.evalDia, segment: circle.segment }], goalPath) : [];
  const setPath = (id) => onChange({ ...plan, path: id ? { pathId: id, checkpoints: [] } : null });
  const setCheckpoints = (list) => onChange({ ...plan, path: { pathId, checkpoints: list } });
  const addCheckpoint = () => {
    const last = podsTeaching(circle.segment, path).pods.at(-1) ?? pods.length - 1;
    setCheckpoints([...checkpoints, { dia: Math.max(1, Number(circle.evalDia) - 1), podId: pods[last].id }]);
  };
  const update = (i, change) => setCheckpoints(checkpoints.map((c, k) => (k === i ? { ...c, ...change } : c)));
  const titles = new Map(tasks.map((t) => [t.path_id, t.titulo]));

  return (
    <div className="space-y-4 pb-4 border-b border-slate-800 text-left">
      {vocab && (
        <>
          <Choice name="Cómo se hace" value={delivery} options={[['written', 'Escrito'], ['oral', 'Oral en clase']]} onChange={(id) => onChange({ ...plan, delivery: id })} />
          <Choice name="Formato escrito" value={plan.format || 'typed'} options={[['typed', 'Escribir'], ['matching', 'Emparejar']]} onChange={(id) => onChange({ ...plan, format: id })} />
          <p className="m-0 text-xs text-slate-400">
            {delivery === 'oral'
              ? 'Ese día la tarjeta de Evaluación te pregunta cómo le fue a la clase. Si no aprueba, este examen escrito queda para su próxima clase.'
              : 'Emparejar usa las mismas palabras. La reevaluación siempre se escribe.'}
          </p>
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="quiz-path" className="w-28 text-sm font-bold text-slate-300">Ruta</label>
        <select id="quiz-path" value={pathId} onChange={(e) => setPath(e.target.value)} className={`${select} flex-1 min-w-48`}>
          <option value="">Sin ruta elegida</option>
          {[...new Set([...titles.keys(), pathId])].filter(Boolean).map((id) => (
            <option key={id} value={id}>{titles.get(id) || paths[id]?.title || id}</option>
          ))}
        </select>
        {suggested && (
          <button type="button" onClick={() => setPath(suggested.pathId)} className="rounded-lg px-3 py-2 text-sm font-bold bg-slate-700 hover:bg-slate-600 text-white">
            Usar {titles.get(suggested.pathId) || suggested.path.title}
          </button>
        )}
      </div>
      {pathId && path && (
        <div>
          <p className="m-0 mb-2 text-sm font-bold text-slate-300">Metas: qué pod deben terminar y para cuándo</p>
          <div className="space-y-2">
            {checkpoints.map((c, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <select aria-label="Pod terminado" value={c.podId} onChange={(e) => update(i, { podId: e.target.value })} className={`${select} flex-1 min-w-48`}>
                  {!pods.some((p) => p.id === c.podId) && <option value={c.podId}>(Este pod ya no existe)</option>}
                  {pods.map((p, k) => (
                    <option key={p.id} value={p.id}>{k + 1}. {p.title}</option>
                  ))}
                </select>
                <select aria-label="Para el día" value={c.dia} onChange={(e) => update(i, { dia: Number(e.target.value) })} className={select}>
                  {dias.map(([dia, dates]) => (
                    <option key={dia} value={dia}>Día {dia}: {dates.join(' · ')}</option>
                  ))}
                </select>
                <button type="button" onClick={() => setCheckpoints(checkpoints.filter((_, k) => k !== i))} aria-label="Quitar esta meta" className="w-9 h-9 rounded-lg text-rose-300 hover:bg-slate-800 font-black">✕</button>
              </div>
            ))}
          </div>
          {pods.length > 0 && (
            <button type="button" onClick={addCheckpoint} className="mt-2 rounded-lg px-3 py-2 text-sm font-bold bg-slate-700 hover:bg-slate-600 text-white">+ Agregar meta</button>
          )}
          {!checkpoints.length && !goal && <p className="m-0 mt-2 text-xs text-slate-400">Sin metas, los estudiantes ven el enlace a la ruta pero ningún estado.</p>}
        </div>
      )}
      {goal && (
        <p className="m-0 text-xs text-slate-400">
          Meta automática: terminar «{goalPath.pods.find((p) => p.id === goal.podId).title}» el Día {goal.dia}
          {dias.find(([dia]) => dia === goal.dia) ? ` (${dias.find(([dia]) => dia === goal.dia)[1].join(' · ')})` : ''}, la clase antes del examen. Una meta tuya la reemplaza.
        </p>
      )}
    </div>
  );
}
