import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { fetchAttempt, fetchMissedQuizzes, makeupState, quizDateLabel, requestMakeup, timeLabel } from '../../utils/makeupQuizzes';

const CHECK_MS = 20000;
const SEEN_KEY = 'missedQuizPromptSeen';
const seenThisVisit = () => {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
};
const markSeen = () => {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // storage unavailable, so it just shows again next time
  }
};

const button = 'block w-full text-center disabled:opacity-60 text-white font-black rounded-xl px-4 py-3 text-sm transition-colors';

function MissedQuiz({ row, state, onSend }) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const send = async () => {
    setSending(true);
    setFailed(false);
    try {
      await onSend(row, note);
    } catch (err) {
      console.error('Error notifying the teacher:', err);
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left">
      <div>
        <p className="font-black text-lg leading-tight text-slate-900">You missed {row.evalLabel}</p>
        <p className="text-sm text-slate-600">{quizDateLabel(row.date)}. You still need to take it.</p>
      </div>

      {state === 'open' && (
        <>
          <Link to={`/examen/${row.circleId}`} className={`${button} bg-emerald-700 hover:bg-emerald-600`}>
            Start quiz
          </Link>
          <p className="text-sm text-slate-600">Your teacher opened it for you. Start before {timeLabel(row.attempt.override.openUntil)}.</p>
        </>
      )}

      {state === 'requested' && (
        <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900">
          <p className="font-black">✓ Your teacher has been notified.</p>
          <p>Stay on this page. A Start button will appear here when your teacher opens the quiz.</p>
        </div>
      )}

      {(state === 'missed' || state === 'expired') && (
        <>
          {state === 'expired' && <p className="text-sm font-bold text-amber-800">Your time to start ran out. Notify your teacher again when you're ready.</p>}
          <label className="flex flex-col gap-1 text-sm font-bold text-slate-700">
            Note to your teacher (optional)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={2}
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm font-normal text-slate-900"
            />
          </label>
          <button type="button" onClick={send} disabled={sending} className={`${button} bg-rose-600 hover:bg-rose-500`}>
            {sending ? 'Sending...' : "I'm ready – notify my teacher"}
          </button>
          {failed && <p role="alert" className="text-sm font-bold text-rose-700">That didn't send. Try again, or tell your teacher.</p>}
        </>
      )}
    </div>
  );
}

// Tells a student about any quiz their class took without them: a pop-up once
// per visit, and a bar on their page until it's taken or excused.
export default function MissedQuizPrompt({ uid, student }) {
  const [rows, setRows] = useState([]);
  const [now, setNow] = useState(() => new Date());
  const [isOpen, setIsOpen] = useState(false);
  const rowsRef = useRef([]);
  const { course, section } = student || {};

  const show = (next) => {
    rowsRef.current = next;
    setRows(next);
    setNow(new Date());
  };

  useEffect(() => {
    let cancelled = false;
    fetchMissedQuizzes(uid, student)
      .then((found) => {
        if (cancelled) return;
        show(found);
        const waitingOnStudent = found.some((r) => makeupState(r.attempt) !== 'requested');
        if (waitingOnStudent && !seenThisVisit()) setIsOpen(true);
      })
      .catch((err) => console.error('Error checking for missed quizzes:', err));

    // Only a student with a missed quiz costs any reads after that.
    const interval = setInterval(async () => {
      const before = rowsRef.current;
      if (!before.length || document.visibilityState !== 'visible') return;
      try {
        const attempts = await Promise.all(before.map((r) => fetchAttempt(uid, r.circleId)));
        // Something was sent from this page while the check was running.
        if (cancelled || rowsRef.current !== before) return;
        const after = before.map((r, i) => ({ ...r, attempt: attempts[i] }));
        const justOpened = after.some((r, i) => makeupState(r.attempt) === 'open' && makeupState(before[i].attempt) !== 'open');
        show(after.filter((r) => !['taken', 'excused'].includes(makeupState(r.attempt))));
        if (justOpened) setIsOpen(true);
      } catch (err) {
        console.error('Error checking on missed quizzes:', err);
      }
    }, CHECK_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // `student` is a new object on every profile refresh; only these matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, course, section]);

  if (rows.length === 0) return null;

  const close = () => {
    markSeen();
    setIsOpen(false);
  };
  const send = async (row, note) => {
    const attempt = await requestMakeup(uid, student, row, note);
    show(rowsRef.current.map((r) => (r.circleId === row.circleId ? { ...r, attempt } : r)));
  };
  const states = rows.map((r) => makeupState(r.attempt, now));
  const ready = states.includes('open');
  const waiting = states.every((s) => s === 'requested');
  const names = rows.map((r) => r.evalLabel).join(', ');

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`w-full flex items-center justify-between gap-4 rounded-2xl px-5 py-3 text-left text-sm font-bold shadow-lg ${ready ? 'bg-emerald-500 text-emerald-950' : 'bg-amber-400 text-amber-950'}`}
      >
        <span>📝 {ready ? 'Your make-up quiz is open.' : waiting ? `${names}: your teacher has been notified.` : `You missed ${names}. You still need to take it.`}</span>
        <span className="shrink-0 font-black underline">{ready ? 'Start' : 'Open'}</span>
      </button>

      {isOpen && createPortal(
        <div className="fixed inset-0 z-[90] bg-slate-900/70 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="missed-quiz-title" className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4 text-center">
            <h2 id="missed-quiz-title" className="text-2xl! font-black! m-0! text-slate-900!">
              {rows.length === 1 ? 'You missed a quiz' : `You missed ${rows.length} quizzes`}
            </h2>
            {rows.map((row, i) => (
              <MissedQuiz key={row.circleId} row={row} state={states[i]} onSend={send} />
            ))}
            <button type="button" onClick={close} className="text-sm font-bold text-slate-500 hover:text-slate-800 py-1">
              {waiting ? 'Close' : 'Not now'}
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
