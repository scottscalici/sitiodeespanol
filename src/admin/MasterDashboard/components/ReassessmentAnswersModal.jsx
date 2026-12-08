import { useState } from 'react';
import { gradeVocabRecallAnswer } from '../../../utils/reassessmentData';

// Grades one question exactly the way ReassessmentEngine.jsx's own
// student-facing "finished" screen does (gradeVocabRecallAnswer for
// vocab_recall, plain exact-match otherwise) — kept in sync by hand with
// that file since there's no shared per-question renderer between them yet.
const gradeOne = (q, rawAnswer) => {
  let credit;
  if (q.type === 'vocab_recall') {
    credit = gradeVocabRecallAnswer(rawAnswer, q.forma || '').credit;
  } else {
    const userVal = (rawAnswer || '').trim().toLowerCase();
    const allowed = (q.forma || '').toLowerCase().split(/[/|;,]/).map((a) => a.trim());
    credit = allowed.includes(userVal) ? 1 : 0;
  }
  return { correct: credit === 1, isHalf: credit === 0.5 };
};

function QuestionList({ questions, answers }) {
  return (
    <div className="space-y-2">
      {(questions || []).map((q, idx) => {
        const rawAnswer = answers?.[idx] || '';
        const { correct, isHalf } = gradeOne(q, rawAnswer);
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
            </p>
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
export default function ReassessmentAnswersModal({ attempt, studentName, evalLabel, onClose }) {
  const [expandedHistory, setExpandedHistory] = useState(null);
  if (!attempt) return null;
  const history = attempt.history || [];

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

        {attempt.status === 'finished' ? (
          <>
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 text-center mb-4">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Resultado actual</p>
              <p className="text-3xl font-black text-emerald-400">{attempt.score}%</p>
              {(attempt.tabSwitchLog || []).length > 0 && (
                <p className="text-rose-400 text-xs font-bold mt-1">
                  ⚠️ Salió de la pestaña {attempt.tabSwitchLog.length} {attempt.tabSwitchLog.length === 1 ? 'vez' : 'veces'}
                </p>
              )}
            </div>
            <QuestionList questions={attempt.questions} answers={attempt.answers} />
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
