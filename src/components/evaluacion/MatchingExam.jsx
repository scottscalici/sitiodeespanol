import { useState } from 'react';

const tile = 'w-full min-h-12 flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm sm:text-base font-bold leading-snug transition-colors';
const look = { idle: 'bg-white border-slate-300 text-slate-900 hover:border-violet-500', picked: 'bg-amber-200 border-amber-500 text-slate-900', paired: 'bg-violet-100 border-violet-500 text-violet-950' };
const Badge = ({ children }) => (
  <span className="w-6 h-6 shrink-0 rounded-full bg-violet-700 text-white text-xs font-black flex items-center justify-center" aria-hidden="true">{children}</span>
);

// A vocab exam on one page: join each Spanish word to its English. Either side
// can be picked first; tapping a joined one takes it apart. It never says what's
// right, since it's an exam. `answers[i]` is the English chosen for question i;
// `onChange({ [i]: english })` can carry more than one change.
export default function MatchingExam({ questions, answers, onChange }) {
  const [picked, setPicked] = useState(null); // { side: 'es' | 'en', i }
  // Alphabetical, so the order says nothing and survives a reload.
  const options = questions.map((q) => q.prompt.trim()).sort((a, b) => a.localeCompare(b));
  const joinedTo = {}; // option -> question
  questions.forEach((_, i) => {
    const option = answers[i] ? options.findIndex((o, k) => o === answers[i] && joinedTo[k] === undefined) : -1;
    if (option >= 0) joinedTo[option] = i;
  });

  const join = (question, option) => {
    const before = joinedTo[option];
    onChange({ ...(before !== undefined && before !== question ? { [before]: '' } : {}), [question]: options[option] });
    setPicked(null);
  };
  const tapSpanish = (i) => {
    if (picked?.side === 'en') return join(i, picked.i);
    if (answers[i]) onChange({ [i]: '' });
    return setPicked(picked?.i === i ? null : { side: 'es', i });
  };
  const tapEnglish = (k) => {
    if (picked?.side === 'es') return join(picked.i, k);
    if (joinedTo[k] !== undefined) onChange({ [joinedTo[k]]: '' });
    return setPicked(picked?.i === k ? null : { side: 'en', i: k });
  };
  const lookOf = (side, i, paired) => look[picked?.side === side && picked.i === i ? 'picked' : paired ? 'paired' : 'idle'];

  return (
    <div>
      <p className="text-center text-sm font-bold text-slate-200 mb-3">Toca una palabra y después su traducción. Toca un par para separarlo.</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        <ul className="list-none m-0 p-0 space-y-2" aria-label="Español">
          {questions.map((q, i) => (
            <li key={i}>
              <button type="button" aria-pressed={picked?.side === 'es' && picked.i === i} onClick={() => tapSpanish(i)} className={`${tile} ${lookOf('es', i, Boolean(answers[i]))}`}>
                {answers[i] && <Badge>{i + 1}</Badge>}
                <span className="min-w-0 break-words">{q.forma}</span>
                {answers[i] && <span className="sr-only">: {answers[i]}</span>}
              </button>
            </li>
          ))}
        </ul>
        <ul className="list-none m-0 p-0 space-y-2" aria-label="Inglés">
          {options.map((option, k) => (
            <li key={k}>
              <button type="button" aria-pressed={picked?.side === 'en' && picked.i === k} onClick={() => tapEnglish(k)} className={`${tile} ${lookOf('en', k, joinedTo[k] !== undefined)}`}>
                {joinedTo[k] !== undefined && <Badge>{joinedTo[k] + 1}</Badge>}
                <span className="min-w-0 break-words">{option}</span>
                {joinedTo[k] !== undefined && <span className="sr-only">: {questions[joinedTo[k]].forma}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
