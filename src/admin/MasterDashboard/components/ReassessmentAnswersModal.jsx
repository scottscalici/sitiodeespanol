import { useState } from 'react';
import { gradeQuestionCredit, applyManualOverride } from '../../../utils/reassessmentData';

// Identifies which attempt a props object refers to — used below to reset
// localAttempt when the teacher opens a DIFFERENT student's/attempt's modal
// without closing it first (the modal itself never unmounts between clicks,
// since `viewingAnswers &&` in TeacherRecuperacionTab stays truthy).
const attemptKey = (a) => (a ? `${a.uid}__${a.circleId}` : null);

// `onOverride(idx, credit)` is only passed for the CURRENT finished attempt
// (never for a `history` entry — those are archived snapshots from a prior
// teacher-initiated retake, not something a teacher corrects after the fact)
// — its absence is what hides the override buttons entirely for history.
function QuestionList({ questions, answers, overrides = {}, onOverride, busyIdx }) {
  return (
    <div className="space-y-2">
      {(questions || []).map((q, idx) => {
        const rawAnswer = answers?.[idx] || '';
        const { credit, overridden } = gradeQuestionCredit(q, rawAnswer, overrides, idx);
        const correct = credit === 1;
        const isHalf = credit === 0.5;
        const isBusy = busyIdx === idx;
        return (
          <div
            key={idx}
            className={`p-3 rounded-xl border ${
              correct
                ? 'bg-emerald-950/30 border-emerald-700'
                : isHalf
                ? 'bg-amber-950/30 border-amber-700'
                : 'bg-rose-950/30 border-rose-700'
            }`}
          >
            <p className="text-xs font-bold text-slate-300">
              {q.type === 'sentence_recall' ? (
                q.subject
              ) : q.type === 'vocab_recall' ? (
                <>Traduce: {q.prompt}</>
              ) : (
                <>
                  {q.sujeto} ({q.palabra}, {q.tense})
                </>
              )}
            </p>
            <p className="text-sm text-slate-200">
              Respuesta: <span className="font-bold">{rawAnswer || '—'}</span>
              {isHalf && <span className="text-amber-400 font-bold"> · ½ punto</span>}
              {!correct && <span className="text-emerald-400 font-bold"> · Correcta: {q.forma}</span>}
              {overridden && <span className="text-violet-400 font-bold"> · ✏️ Ajustado por el profesor</span>}
            </p>
            {onOverride && (
              <div className="flex items-center gap-1.5 mt-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onOverride(idx, 1)}
                  className={`px-2 py-0.5 rounded-lg text-xs font-black border disabled:opacity-40 ${
                    overridden && credit === 1
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-emerald-400 hover:border-emerald-600'
                  }`}
                >
                  ✓
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onOverride(idx, 0.5)}
                  className={`px-2 py-0.5 rounded-lg text-xs font-black border disabled:opacity-40 ${
                    overridden && credit === 0.5
                      ? 'bg-amber-600 border-amber-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-amber-400 hover:border-amber-600'
                  }`}
                >
                  ½
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onOverride(idx, 0)}
                  className={`px-2 py-0.5 rounded-lg text-xs font-black border disabled:opacity-40 ${
                    overridden && credit === 0
                      ? 'bg-rose-600 border-rose-500 text-white'
                      : 'bg-slate-900 border-slate-700 text-rose-400 hover:border-rose-600'
                  }`}
                >
                  ✗
                </button>
                {overridden && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onOverride(idx, null)}
                    className="px-2 py-0.5 rounded-lg text-xs font-bold border bg-slate-900 border-slate-700 text-slate-400 hover:text-white disabled:opacity-40"
                  >
                    ↺ Auto
                  </button>
                )}
                {isBusy && <span className="text-xs text-slate-500">Guardando…</span>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Teacher-facing Q&A viewer for one student's reassessment attempt — fills
// the gap CLAUDE.md flagged: before this, the only place anyone could see
// an attempt's actual questions/answers was the STUDENT's own
// ReassessmentEngine.jsx "finished" screen, for their own attempt only.
// `attempt` is a full `reassessment_attempts/{uid}__{circleId}` doc
// (already fetched in bulk by TeacherRecuperacionTab's load(), so this
// needs no extra Firestore read of its own) — shows the current
// status/score/Q&A plus any archived `history` entries (each from a
// teacher-initiated retake), collapsed by default since there can be
// several.
//
// Manual grade overrides: a teacher can give or take away credit on any
// question of the CURRENT finished attempt (never on an archived `history`
// entry — those are frozen past attempts, not something to keep correcting)
// after auto-grading already ran. `localAttempt` is this component's own
// copy of `attempt`, updated in place the instant a write succeeds, so the
// score banner and per-question colors react immediately without waiting
// on TeacherRecuperacionTab's own bulk `load()` to refresh its list —
// `onOverrideApplied` (optional) still triggers that parent refresh too, so
// the row's own score badge stays correct after the modal is closed.
export default function ReassessmentAnswersModal({ attempt, studentName, evalLabel, onClose, onOverrideApplied }) {
  const [expandedHistory, setExpandedHistory] = useState(null);
  const [localAttempt, setLocalAttempt] = useState(attempt);
  const [localKey, setLocalKey] = useState(attemptKey(attempt));
  const [busyIdx, setBusyIdx] = useState(null);
  const [error, setError] = useState(null);

  // Adjusting state during render (React's own recommended pattern for
  // "reset state when a prop identifying a different item changes") rather
  // than an effect — avoids a setState-in-effect cascading-render lint
  // error, and (more importantly) avoids a visible flash of the PREVIOUS
  // student's attempt for one frame before an effect would've caught up.
  if (attemptKey(attempt) !== localKey) {
    setLocalKey(attemptKey(attempt));
    setLocalAttempt(attempt);
  }

  if (!localAttempt) return null;
  const history = localAttempt.history || [];

  const handleOverride = async (idx, credit) => {
    setError(null);
    setBusyIdx(idx);
    try {
      const { manualOverrides, score } = await applyManualOverride(
        localAttempt.uid,
        localAttempt.circleId,
        idx,
        credit
      );
      setLocalAttempt((prev) => ({ ...prev, manualOverrides, score }));
      onOverrideApplied?.();
    } catch (err) {
      console.error('Failed to apply manual override', err);
      setError('No se pudo guardar el ajuste. Intenta de nuevo.');
    } finally {
      setBusyIdx(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto"
      >
        <div className="flex justify-between items-start gap-4 mb-4">
          <div>
            <h3 className="text-lg font-black text-white">{studentName}</h3>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{evalLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white text-xl font-black leading-none"
          >
            ✕
          </button>
        </div>

        {localAttempt.status === 'finished' ? (
          <>
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 text-center mb-4">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Resultado actual</p>
              <p className="text-3xl font-black text-emerald-400">{localAttempt.score}%</p>
              {(localAttempt.tabSwitchLog || []).length > 0 && (
                <p className="text-rose-400 text-xs font-bold mt-1">
                  ⚠️ Salió de la pestaña {localAttempt.tabSwitchLog.length}{' '}
                  {localAttempt.tabSwitchLog.length === 1 ? 'vez' : 'veces'}
                </p>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mb-2">
              Usa ✓ / ½ / ✗ en cualquier pregunta para ajustar la nota manualmente — el resultado se recalcula al instante.
            </p>
            {error && <p className="text-rose-400 text-xs font-bold mb-2">{error}</p>}
            <QuestionList
              questions={localAttempt.questions}
              answers={localAttempt.answers}
              overrides={localAttempt.manualOverrides}
              onOverride={handleOverride}
              busyIdx={busyIdx}
            />
          </>
        ) : (
          <p className="text-slate-400 text-sm italic">
            {history.length > 0
              ? 'No hay un intento actual finalizado — mira los intentos anteriores abajo.'
              : 'Este intento todavía está en progreso o no tiene respuestas guardadas.'}
          </p>
        )}

        {history.length > 0 && (
          <div className="mt-6 pt-4 border-t border-slate-700">
            <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">
              Intentos anteriores ({history.length})
            </p>
            <div className="space-y-2">
              {history.map((h, i) => (
                <div key={i} className="bg-slate-900 border border-slate-700 rounded-xl p-3">
                  <button
                    type="button"
                    onClick={() => setExpandedHistory(expandedHistory === i ? null : i)}
                    className="w-full flex justify-between items-center text-left"
                  >
                    <span className="text-xs font-bold text-slate-300">
                      {h.finishedAt ? new Date(h.finishedAt).toLocaleString('es-ES') : 'Sin fecha'} — {h.status || 'desconocido'}
                    </span>
                    <span className="text-violet-400 font-black text-xs">
                      {h.score != null ? `${h.score}%` : '—'} {expandedHistory === i ? '▲' : '▼'}
                    </span>
                  </button>
                  {expandedHistory === i && (
                    <div className="mt-3">
                      <QuestionList questions={h.questions} answers={h.answers} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
