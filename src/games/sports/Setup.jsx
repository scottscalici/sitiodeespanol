import { useState } from 'react';
import { TENSES } from './questions';
import { fetchItems } from './useLineup';

const MIN_ITEMS = 12;

// What to practice, before the match.
export default function Setup({ chapters, onStart, title, children }) {
  const [kind, setKind] = useState('words');
  const [picked, setPicked] = useState([chapters.at(-1).id]);
  const [tense, setTense] = useState('presente');
  const [state, setState] = useState(null); // null | 'loading' | 'failed' | 'few'
  const toggle = (id) => setPicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]));

  const start = async () => {
    setState('loading');
    try {
      const items = await fetchItems({ kind, chapters: picked, tense });
      if (items.length < MIN_ITEMS) setState('few');
      else onStart(kind, items);
    } catch (err) {
      console.error('Error loading the questions:', err);
      setState('failed');
    }
  };

  return (
    <div>
      <h1 className="m-0! text-3xl! font-black! leading-tight! tracking-tight! text-[#2b1608]!">{title}</h1>
      <p className="mb-3 mt-1 text-sm leading-snug">{children}</p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {[['words', 'Vocabulario'], ['verbs', 'Verbos']].map(([id, name]) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className="sport-choice py-2 font-black">{name}</button>
        ))}
      </div>
      <p className="m-0 mb-2 text-sm font-bold">{kind === 'words' ? 'Elige una lección o varias' : 'Elige un tiempo'}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {kind === 'words'
          ? chapters.map(({ id, book, label }) => (
            <button key={id} type="button" aria-pressed={picked.includes(id)} onClick={() => toggle(id)} className="sport-choice px-3 py-1.5 text-left leading-tight">
              <span className="block text-xs">{book}</span>
              <span className="font-black">{label}</span>
            </button>
          ))
          : TENSES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={tense === id} onClick={() => setTense(id)} className="sport-choice px-3 py-2 font-bold">{label}</button>
          ))}
      </div>
      <button type="button" onClick={start} disabled={state === 'loading' || (kind === 'words' && !picked.length)} className="sport-go w-full disabled:opacity-50">
        {state === 'loading' ? 'Preparando el partido...' : '¡A jugar!'}
      </button>
      {state === 'failed' && <p role="alert" className="mb-0 mt-3 font-bold">No se pudieron cargar las preguntas. Inténtalo otra vez.</p>}
      {state === 'few' && <p role="alert" className="mb-0 mt-3 font-bold">Aquí hay muy pocas palabras. Elige otra lección.</p>}
    </div>
  );
}
