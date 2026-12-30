import { shortDate } from '../../../utils/examFlights';

// Who is missing what in one lesson's homework, segment by segment. `column` is one of the
// Gradebook's visibleLessons.
export default function LessonMissingModal({ column, students, onClose }) {
  const segments = new Map(); // id -> { title, late, done, missing: [name] }
  students.forEach(({ id, name, section }) => {
    column.grades.get(id)?.segments.filter((s) => !s.excused).forEach((s) => {
      const row = segments.get(s.id) || { id: s.id, title: s.title, points: s.points, dates: new Map(), done: 0, missing: [] };
      row.dates.set(section, s.fecha);
      if (s.done) row.done += 1;
      else row.missing.push(s.late ? name : `${name} (a tiempo)`);
      segments.set(s.id, row);
    });
  });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label={`A quién le falta: ${column.title}`} className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-6 text-left text-slate-200 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="m-0! text-lg! font-black! text-white!">{column.title}: a quién le falta</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer px-2 text-3xl font-bold leading-none text-slate-300 hover:text-white">×</button>
        </div>
        <ul className="m-0! mt-2! list-none! p-0!">
          {[...segments.values()].map((s) => (
            <li key={s.id} className="border-t border-slate-700 py-3">
              <p className="m-0! font-bold text-white">{s.title}</p>
              <p className="m-0! text-sm text-slate-300">
                {[...s.dates].map(([section, fecha]) => `${section || ''} ${shortDate(fecha)}`.trim()).join(' · ')} · {s.points} puntos · {s.done} de {s.done + s.missing.length} hechas
              </p>
              {s.missing.length > 0 && <p className="mb-0! mt-1!">{s.missing.join(', ')}</p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
