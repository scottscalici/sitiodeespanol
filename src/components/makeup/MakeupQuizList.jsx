import { makeupState } from '../../utils/makeupQuizzes';
import MakeupRow from './MakeupRow';

// The Gradebook's full list of missed quizzes, whether or not the student has
// said they're ready yet. Students who are ready come first.
export default function MakeupQuizList({ rows, onChange }) {
  const excused = rows.filter((r) => makeupState(r.attempt) === 'excused');
  const isReady = (r) => makeupState(r.attempt) === 'requested';
  const pending = rows.filter((r) => !excused.includes(r)).sort((a, b) => isReady(b) - isReady(a));
  const list = (items) => (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 items-start">
      {items.map((row) => (
        <MakeupRow key={`${row.uid}__${row.circleId}`} row={row} onChange={onChange} />
      ))}
    </ul>
  );

  return (
    <section aria-label="Missed quizzes" className="bg-slate-900 border border-slate-700 rounded-2xl p-5 flex flex-col gap-4 text-left">
      <div>
        <p className="font-black text-white text-lg">📝 Missed quizzes ({pending.length})</p>
        <p className="text-sm text-slate-400">Students who never started a quiz their class took on the site.</p>
      </div>
      {pending.length > 0 ? list(pending) : <p className="text-sm font-bold text-emerald-400">Everyone is caught up.</p>}
      {excused.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-bold text-slate-400">Excused ({excused.length})</summary>
          <div className="pt-3">{list(excused)}</div>
        </details>
      )}
    </section>
  );
}
