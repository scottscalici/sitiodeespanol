import { useEffect, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../../firebase';
import { getCachedCollection, getCachedDoc, invalidateCollectionCache } from '../../../utils/firestoreCache';
import { examQuestionCount } from '../../../utils/examQuestions';
import { missingVersions, repeatedQuestions } from '../../../utils/examVersions';
import { isMatchingQuiz, isOralQuiz } from '../../../utils/classQuizzes';

const today = () => new Date().toLocaleDateString('en-CA');
const shortDate = (fecha) =>
  new Date(`${fecha}T12:00:00`).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });

// Every exam still to come, in date order, and whether its questions are
// chosen. "Preparar" only fills in exams that have none: it never replaces
// questions that were already saved.
//   circles = this page's list ({ id, course, evalLabel, evalDia })
//   evalsByCourse = the evaluation calendar, to show exams that aren't set up
//   onOpen(circle) opens one in the editor below
//   refreshKey changes when the editor saves or clears questions
export default function UpcomingExams({ circles, evalsByCourse, source, onOpen, refreshKey }) {
  const [configs, setConfigs] = useState({});
  const [calendar, setCalendar] = useState([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const load = () =>
    Promise.all([getCachedCollection('reassessment_configs'), getCachedDoc('config', 'academic_year_2026_2027')])
      .then(([docs, year]) => {
        setConfigs(Object.fromEntries(docs.map((d) => [d.id, d])));
        setCalendar(year?.map || []);
      })
      .catch((err) => console.error('Error loading upcoming exams:', err));
  useEffect(() => {
    if (refreshKey) invalidateCollectionCache('reassessment_configs');
    load();
  }, [refreshKey]);

  const exams = ['s2', 's4']
    .flatMap((course) =>
      (evalsByCourse[course] || []).map(({ dia, label }) => {
        const dates = calendar.filter((d) => Number(d.dia) === dia && d.fecha >= today()).map((d) => d.fecha).sort();
        const options = circles.filter((c) => c.course === course && c.evalLabel === label && Number(c.evalDia) === dia);
        // The same choice the student's card makes: the first one set up.
        const circle = options.find((c) => configs[c.id]) || options[0];
        const config = circle && configs[circle.id];
        const saved = config?.curatedQuestions?.length || 0;
        const oral = Boolean(circle) && isOralQuiz({ course, label, config, date: dates[0] });
        const matching = isMatchingQuiz(label, config);
        return { key: `${course}-${dia}-${label}`, course, dia, label, dates, circle, config, saved, hasB: Boolean(config?.curatedQuestionsB?.length), oral, matching };
      })
    )
    .filter((e) => e.dates.length)
    .sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.course.localeCompare(b.course));
  // An oral quiz gets its questions by itself, only if the class doesn't pass.
  const missing = exams.filter((e) => e.config && (e.saved ? !e.hasB : !e.oral));

  const prepare = async (list) => {
    setBusy(true);
    setStatus('');
    let done = 0;
    const short = [];
    try {
      for (const e of list) {
        const versions = missingVersions(e.config, source, e.circle.textbook);
        const questions = versions.curatedQuestions || e.config.curatedQuestions || [];
        if (versions.curatedQuestionsB) {
          await setDoc(
            doc(db, 'reassessment_configs', e.circle.id),
            {
              ...versions,
              // So a retake of this exam draws from the right book too.
              vocabBlocks: (e.config.vocabBlocks || []).map((b) => ({ ...b, textbook: e.circle.textbook || b.textbook || null })),
            },
            { merge: true }
          );
          done += 1;
        }
        if (questions.length < examQuestionCount(e.config)) short.push(`${e.label} (${questions.length})`);
      }
      setStatus(
        `✅ ${done} ${done === 1 ? 'examen preparado' : 'exámenes preparados'}. Ahora revísalos.` +
          (short.length ? ` ⚠️ Con menos preguntas de las pedidas: ${short.join(', ')}.` : '')
      );
    } catch (err) {
      console.error('Error preparing exams:', err);
      setStatus(`❌ Se prepararon ${done} y luego algo falló. Vuelve a intentarlo.`);
    }
    invalidateCollectionCache('reassessment_configs');
    await load();
    setBusy(false);
  };

  if (!exams.length) return null;
  const small = 'text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg disabled:opacity-50';
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 mb-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h3 className="font-bold text-white text-sm m-0!">🗓️ Próximos exámenes</h3>
        {missing.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => prepare(missing)}
            className="bg-violet-600 hover:bg-violet-500 text-white text-xs font-black uppercase tracking-widest px-4 py-2 rounded-lg disabled:opacity-50"
          >
            {busy ? 'Preparando...' : `🎲 Preparar los ${missing.length} que faltan`}
          </button>
        )}
      </div>
      <p className="text-xs text-slate-400 mb-3">
        Escoge las preguntas de todos los exámenes de una vez, en dos versiones del mismo nivel. La A es para 4A y la B
        para 1B y 4B. Después ábrelos, cambia las que no te gusten y guarda.
        Los que ya tienen preguntas no se tocan.
      </p>
      {status && <p className="text-xs font-bold text-slate-200 mb-3" role="status">{status}</p>}
      <div className="max-h-96 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-lg">
        {exams.map((e) => (
          <div key={e.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <span className="w-24 shrink-0 text-xs font-bold text-slate-300">{shortDate(e.dates[0])}</span>
            <span className="w-8 shrink-0 text-[10px] font-black text-slate-400 uppercase">{e.course}</span>
            <span className="flex-1 min-w-40 text-sm font-bold text-white">
              {e.label}
              {(e.oral || e.matching) && <span className="ml-2 text-xs font-black text-sky-300">{[e.oral && 'Oral', e.matching && 'Emparejar'].filter(Boolean).join(' · ')}</span>}
            </span>
            {e.oral && !e.saved ? (
              <span className="text-xs font-bold text-slate-300">No necesita preguntas</span>
            ) : e.saved ? (
              <span className="text-xs font-bold text-emerald-400">✅ {e.saved} preguntas{e.hasB ? ' · A y B' : ''}
                {e.hasB && repeatedQuestions(e.config.curatedQuestions, e.config.curatedQuestionsB).length > 0 && (
                  <span className="font-normal text-slate-300"> ({repeatedQuestions(e.config.curatedQuestions, e.config.curatedQuestionsB).length} iguales)</span>
                )}
              </span>
            ) : (
              <span className="text-xs font-bold text-amber-400">
                {e.config ? 'Sin preguntas' : e.circle ? 'Falta configurar' : 'Sin círculo de práctica'}
              </span>
            )}
            {missing.includes(e) && (
              <button type="button" disabled={busy} onClick={() => prepare([e])} className={`${small} bg-slate-700 hover:bg-slate-600 text-white`}>
                {e.saved ? 'Preparar versión B' : 'Preparar'}
              </button>
            )}
            {e.circle && (
              <button type="button" disabled={busy} onClick={() => onOpen(e.circle)} className={`${small} bg-slate-700 hover:bg-slate-600 text-white`}>
                {e.saved ? 'Revisar' : 'Abrir'}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
