import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { CRITERIA, LEVELS, fetchSelfEvaluation, isComplete, saveSelfEvaluation } from '../../utils/selfEvaluation';

// "¿Cuál te describe mejor?" at the end of a conversation. Every answer earns the
// same 100, so the page never marks one level as better than another.
export default function SelfEvaluation({ activityId }) {
  const { currentUser } = useAuth();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [saved, setSaved] = useState(undefined); // undefined while loading, null when not done
  const [answers, setAnswers] = useState({});
  const [status, setStatus] = useState(null); // 'saving' | 'error'

  useEffect(() => {
    if (!uid) return undefined;
    let left = false;
    fetchSelfEvaluation(uid, activityId)
      .catch((err) => {
        console.error('Error loading the self-evaluation:', err);
        return null;
      })
      .then((record) => {
        if (left) return;
        setSaved(record);
        // Anything tapped while it loaded stays.
        setAnswers((now) => ({ ...record?.respuestas, ...now }));
      });
    return () => {
      left = true;
    };
  }, [uid, activityId]);

  if (!uid) return null;
  const answered = CRITERIA.filter((c) => answers[c.id]).length;
  const changed = CRITERIA.some((c) => answers[c.id] !== saved?.respuestas?.[c.id]);
  const done = Boolean(saved) && !changed;

  const save = async () => {
    setStatus('saving');
    try {
      setSaved(await saveSelfEvaluation(uid, activityId, answers, saved));
      setStatus(null);
    } catch (err) {
      console.error('Error saving the self-evaluation:', err);
      setStatus('error');
    }
  };

  return (
    <section aria-labelledby="autoevaluacion" className="rounded-2xl bg-[#fbf5e4] p-5 text-stone-900 ring-1 ring-[#d3bf86] sm:p-7">
      <h2 id="autoevaluacion" className="text-2xl! font-black! tracking-tight! text-stone-900! m-0!">¿Cuál te describe mejor?</h2>
      <p className="mt-2! max-w-prose text-lg leading-relaxed">
        Contesta con honestidad. No hay respuestas malas: <strong>todas valen 100%</strong>. Solo tu profe y tú pueden verlas.
      </p>
      <div className="mt-6 flex flex-col gap-8">
        {CRITERIA.map((criterion) => (
          <fieldset key={criterion.id} className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-2 p-0 text-xl font-black">{criterion.name}</legend>
            <div className="flex flex-col gap-2">
              {LEVELS.map((level) => {
                const picked = answers[criterion.id] === level.id;
                return (
                  <label
                    key={level.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3 leading-relaxed ring-1 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1d4a3a] ${picked ? 'bg-[#1d4a3a] text-white ring-[#1d4a3a]' : 'bg-white ring-[#d3bf86] hover:bg-[#f3ead2]'}`}
                  >
                    <input
                      type="radio"
                      name={`${activityId}-${criterion.id}`}
                      checked={picked}
                      onChange={() => {
                        setAnswers((now) => ({ ...now, [criterion.id]: level.id }));
                        setStatus(null);
                      }}
                      className="mt-1 h-5 w-5 shrink-0 accent-[#c98a2b]"
                    />
                    <span lang="en"><strong>{level.name}:</strong> {criterion[level.id]}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
        {!done && (
          <button
            type="button"
            onClick={save}
            disabled={!isComplete(answers) || saved === undefined || status === 'saving'}
            className="min-h-12 rounded-xl bg-[#1d4a3a] px-6 py-3 text-lg font-black text-white hover:bg-[#12352a] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-700"
          >
            {status === 'saving' ? 'Guardando…' : saved ? 'Guardar cambios' : 'Entregar mi autoevaluación'}
          </button>
        )}
        <p role="status" className="m-0! text-lg font-bold">
          {status === 'error'
            ? 'No se guardó. Revisa tu conexión e inténtalo otra vez.'
            : done
              ? '✓ Entregada: 100%. Si cambias de opinión, toca otra respuesta.'
              : !isComplete(answers) && `${answered} de ${CRITERIA.length} contestadas`}
        </p>
      </div>
    </section>
  );
}
