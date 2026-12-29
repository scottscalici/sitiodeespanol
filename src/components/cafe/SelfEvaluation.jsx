import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { LEVELS, PARTS, RUBRICS } from '../../data/speakingRubrics';
import { fetchSelfEvaluation, isComplete, saveSelfEvaluation } from '../../utils/selfEvaluation';

// "¿Cuál te describe mejor?" at the end of a conversation. Every answer earns the
// same 100, so the page never marks one level as better than another. With `ib`, it's the
// rubric of the student's own level; if the teacher hasn't marked it yet, they say which.
export default function SelfEvaluation({ activityId, ib = false }) {
  const { currentUser, userData } = useAuth();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [saved, setSaved] = useState(undefined); // undefined while loading, null when not done
  const [byRubric, setByRubric] = useState({}); // HL and SL ask different things
  const [picked, setPicked] = useState(null);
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
        if (record) setByRubric((now) => ({ ...now, [record.rubrica || 'general']: { ...record.respuestas, ...now[record.rubrica || 'general'] } }));
      });
    return () => {
      left = true;
    };
  }, [uid, activityId]);

  if (!uid) return null;
  // One already handed in stays as it was, even if the teacher marks another level later.
  const mark = ['hl', 'sl'].includes(userData?.ibLevel) ? userData.ibLevel : null;
  const id = !ib ? 'general' : mark ? saved?.rubrica || mark : picked || saved?.rubrica || null;
  const rubric = RUBRICS[id];
  const answers = byRubric[id] || {};
  const criteria = rubric?.criteria || [];
  const answered = criteria.filter((c) => answers[c.id]).length;
  const changed = id !== (saved?.rubrica || 'general') || criteria.some((c) => answers[c.id] !== saved?.respuestas?.[c.id]);
  const done = Boolean(saved) && !changed;

  const save = async () => {
    setStatus('saving');
    try {
      setSaved(await saveSelfEvaluation(uid, activityId, { rubrica: id, answers, previous: saved }));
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
      {ib && !mark && saved !== undefined && (
        <fieldset className="m-0 mt-5 min-w-0 border-0 p-0">
          <legend className="mb-2 p-0 text-lg font-bold">¿Estás en HL o en SL?</legend>
          <div className="flex flex-wrap gap-2">
            {['hl', 'sl'].map((r) => (
              <button key={r} type="button" aria-pressed={id === r} onClick={() => setPicked(r)} className={`min-h-12 cursor-pointer rounded-xl px-5 text-lg font-bold ring-1 ${id === r ? 'bg-[#1d4a3a] text-white ring-[#1d4a3a]' : 'bg-white text-stone-900 ring-[#d3bf86] hover:bg-[#f3ead2]'}`}>
                {RUBRICS[r].name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {rubric && (
        <>
          <div className="mt-6 flex flex-col gap-8">
            {criteria.map((criterion, i) => (
              <div key={criterion.id}>
                {criterion.part && criterion.part !== criteria[i - 1]?.part && <h3 className="mb-4! mt-0! text-2xl! font-black! text-[#1d4a3a]!">{PARTS[criterion.part]}</h3>}
                <fieldset className="m-0 min-w-0 border-0 p-0">
                  <legend className="mb-2 p-0 text-xl font-black">{criterion.name}</legend>
                  <div className="flex flex-col gap-2">
                    {LEVELS.filter((level) => criterion[level]).map((level) => {
                      const mine = answers[criterion.id] === level;
                      return (
                        <label
                          key={level}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3 leading-relaxed ring-1 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1d4a3a] ${mine ? 'bg-[#1d4a3a] text-white ring-[#1d4a3a]' : 'bg-white ring-[#d3bf86] hover:bg-[#f3ead2]'}`}
                        >
                          <input
                            type="radio"
                            name={`${activityId}-${id}-${criterion.id}`}
                            checked={mine}
                            onChange={() => {
                              setByRubric((now) => ({ ...now, [id]: { ...now[id], [criterion.id]: level } }));
                              setStatus(null);
                            }}
                            className="mt-1 h-5 w-5 shrink-0 accent-[#c98a2b]"
                          />
                          <span lang="en"><strong>{rubric.names?.[level] ? `${rubric.names[level]}:` : `${level}.`}</strong> {criterion[level]}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            ))}
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            {!done && (
              <button
                type="button"
                onClick={save}
                disabled={!isComplete(rubric, answers) || saved === undefined || status === 'saving'}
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
                  : !isComplete(rubric, answers) && `${answered} de ${criteria.length} contestadas`}
            </p>
          </div>
        </>
      )}
    </section>
  );
}
