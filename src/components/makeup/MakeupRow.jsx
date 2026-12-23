import { useState } from 'react';
import { MAKEUP_START_MINUTES, excuseMakeup, makeupState, openMakeup, quizDateLabel, sentLabel, timeLabel, undoExcuse } from '../../utils/makeupQuizzes';

const button = 'text-xs font-black rounded-lg px-3 py-2 transition-colors disabled:opacity-50';

// One student's missed quiz as the teacher sees it. `onChange` gets the row
// back with its updated attempt.
export default function MakeupRow({ row, onChange }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const state = makeupState(row.attempt);
  const note = row.attempt?.makeup?.note;

  const run = async (action) => {
    setBusy(true);
    setFailed(false);
    try {
      onChange({ ...row, attempt: await action(row) });
    } catch (err) {
      console.error('Error updating make-up quiz:', err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`rounded-xl border bg-slate-800 p-3 flex flex-col gap-2 text-left ${state === 'requested' ? 'border-amber-400' : 'border-slate-700'}`}>
      <div>
        <p className="font-black text-white">
          {row.studentName} <span className="font-bold text-slate-400">{row.section}</span>
        </p>
        <p className="text-sm text-slate-300">
          {row.evalLabel}
          {row.date && ` · ${quizDateLabel(row.date)}`}
        </p>
      </div>
      {state === 'requested' && (
        <p className="text-sm font-bold text-amber-300">🔔 Says they're ready (sent {sentLabel(row.attempt.makeup.requestedAt)})</p>
      )}
      {state === 'requested' && note && <p className="text-sm text-slate-100 bg-slate-900 rounded-lg px-3 py-2 break-words">“{note}”</p>}
      {state === 'open' && <p className="text-sm font-bold text-emerald-400">✓ Open. They can start until {timeLabel(row.attempt.override.openUntil)}.</p>}
      {state === 'expired' && <p className="text-sm font-bold text-slate-400">You opened it, but they didn't start in time.</p>}
      {state === 'excused' ? (
        <div className="flex items-center gap-3">
          <p className="text-sm font-bold text-slate-400">Excused</p>
          <button type="button" disabled={busy} onClick={() => run(undoExcuse)} className={`${button} bg-slate-700 hover:bg-slate-600 text-white`}>
            Undo
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {state !== 'open' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(openMakeup)}
              title={`They get ${MAKEUP_START_MINUTES} minutes to start it`}
              className={`${button} bg-emerald-500 hover:bg-emerald-400 text-emerald-950`}
            >
              🔓 Open quiz
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => run(excuseMakeup)} className={`${button} bg-slate-700 hover:bg-slate-600 text-white`}>
            Excused / already took it
          </button>
        </div>
      )}
      {failed && <p role="alert" className="text-sm font-bold text-rose-400">That didn't save. Try again.</p>}
    </li>
  );
}
