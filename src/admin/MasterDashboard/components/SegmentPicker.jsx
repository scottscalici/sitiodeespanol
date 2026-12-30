import { homeworkCards, pointsOf } from '../../../utils/practicaSets';

const AUTO = ['', 'Nueva tarea'];
const titleOf = (cards, ids) => ids.map((id) => cards.find((c) => c.id === id)?.title?.trim()).filter(Boolean).join(' + ');

// The lessons' segments a "Práctica" tarea can give. One belongs to a single tarea, so
// picking one that's already in another moves it here. `onChange(tasks)` gets the whole list.
export default function SegmentPicker({ task, tasks, cards, course, onChange }) {
  const list = homeworkCards(cards, course);
  const mine = task.segments || [];
  const ownerOf = (id) => tasks.find((t) => t !== task && t.segments?.includes(id));
  const lessons = [...new Set(list.map((c) => c.lesson))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const total = list.filter((c) => mine.includes(c.id)).reduce((n, c) => n + pointsOf(c), 0);

  const toggle = (id) => {
    const next = mine.includes(id) ? mine.filter((x) => x !== id) : list.map((c) => c.id).filter((x) => x === id || mine.includes(x));
    onChange(tasks.map((t) => {
      if (t !== task) return t.segments?.includes(id) ? { ...t, segments: t.segments.filter((x) => x !== id) } : t;
      return {
        ...t,
        segments: next,
        // The title follows what's picked until the teacher writes one.
        ...((AUTO.includes((t.titulo || '').trim()) || t.titulo === titleOf(list, mine)) && { titulo: titleOf(list, next) || 'Nueva tarea' }),
        // The late rule, unless it was turned off here before.
        ...(t.enforceDueDate === undefined && { enforceDueDate: true, latePenaltyPerDay: 10 }),
      };
    }));
  };

  if (!list.length) return <p className="m-0! text-sm text-neutral-400">Todavía no hay prácticas de lección para esta clase.</p>;
  return (
    <div className="text-left">
      <p className="m-0! text-sm font-bold text-amber-300">Partes de esta tarea{total > 0 && `: ${total} puntos`}</p>
      {lessons.map((lesson) => {
        const inLesson = list.filter((c) => c.lesson === lesson);
        return (
          <details key={lesson} open={inLesson.some((c) => mine.includes(c.id)) || lessons.length === 1} className="mt-2 rounded-lg border border-neutral-800 bg-neutral-900 p-3">
            <summary className="cursor-pointer text-sm font-bold text-white">{lesson} ({inLesson.filter((c) => !mine.includes(c.id) && !ownerOf(c.id)).length} sin asignar)</summary>
            <ul className="m-0! mt-1! list-none! p-0!">
              {inLesson.map((c) => {
                const owner = ownerOf(c.id);
                return (
                  <li key={c.id}>
                    <label className="flex cursor-pointer items-start gap-3 rounded py-2 text-sm hover:bg-neutral-800">
                      <input type="checkbox" checked={mine.includes(c.id)} onChange={() => toggle(c.id)} className="mt-0.5 h-5 w-5 shrink-0" />
                      <span className={owner ? 'text-neutral-400' : 'text-white'}>
                        {c.title} <span className="text-neutral-400">({c.questions?.length || 0} preguntas, {pointsOf(c)} puntos)</span>
                        {owner && <span className="block text-amber-300">Ya está en el día {owner.day_assigned}. Si la marcas, pasa a esta.</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
