import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PointsIndicator from '../components/PointsIndicator';
import SaveAgain from '../components/semanal/SaveAgain';
import { useSaves } from '../components/semanal/useWeekly';
import { INK, Lobby, Mascot, Rope, Tiles } from '../components/colada/Line';
import { addedAt, checkAnswer, readProgress } from '../utils/colada';
import { fetchPuzzle, fetchSettings, saveProgress } from '../utils/coladaData';
import { formatDate, splitDates, today } from '../utils/misterio';
import { fetchVisibility } from '../utils/pasapalabraAccess';

const LINK = 'inline-flex items-center min-h-11 text-sm font-black underline underline-offset-4 hover:no-underline';
const FIELD = 'flex-1 w-full min-w-0 min-h-12 rounded-lg px-3 text-base font-bold uppercase text-slate-900 bg-white border-2 border-slate-400 focus:border-indigo-700 focus:outline-2 focus:outline-indigo-300';
const TYPING = { autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false };

const messages = (letter, second) => ({
  wrong: 'Todavía no. Intenta otra vez.',
  enye: '¿Con n o con ñ? Son letras diferentes.',
  other: `Esa es la palabra ${second ? 'sin' : 'con'} la ${letter}. Aquí va su pareja.`,
});

const points = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

// One clue and its answer box. `second` is the word with the week's letter.
function Word({ id, pair, letter, second, solved, onRight, children }) {
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState('');
  const input = useRef(null);
  const [word, partner] = second ? [pair.second, pair.first] : [pair.first, pair.second];

  const change = (value) => {
    setTyped(value);
    setVerdict('');
  };
  const submit = (e) => {
    e.preventDefault();
    if (!typed.trim()) return;
    const result = checkAnswer(typed, word.answer, partner.answer);
    if (result === 'right') onRight();
    else setVerdict(result);
  };
  // Where the cursor is, because a school keyboard may not have an ñ.
  const addEnye = () => {
    const box = input.current;
    box.setRangeText('ñ', box.selectionStart, box.selectionEnd, 'end');
    box.focus();
    change(box.value);
  };

  return (
    <div className="min-w-0 flex flex-col gap-2.5">
      <p id={id} className="m-0! text-base leading-snug text-slate-900">
        <span className="block text-sm font-black" style={{ color: second ? '#a81832' : INK }}>{second ? 'Con' : 'Sin'} la {letter}</span>
        {word.clue}
      </p>
      {/* The status stays on the page while empty, so a screen reader announces it. */}
      <div>
        {solved ? <Tiles word={word.answer} /> : (
          <form onSubmit={submit} className="flex gap-1.5">
            <input ref={input} data-word={id} value={typed} onChange={(e) => change(e.target.value)} aria-labelledby={id} className={FIELD} {...TYPING} />
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={addEnye} aria-label="Escribir ñ" className="shrink-0 w-11 min-h-12 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 text-lg font-black">ñ</button>
            <button type="submit" className="shrink-0 min-h-12 px-3.5 rounded-lg text-white text-sm font-black hover:brightness-150" style={{ background: INK }}>Revisar</button>
          </form>
        )}
        <p role="status" className={`text-sm font-bold text-rose-800 ${verdict && !solved ? 'mt-1.5!' : 'm-0!'}`}>{solved ? '' : messages(letter, second)[verdict]}</p>
      </div>
      {!solved && children}
    </div>
  );
}

function Pair({ index, pair, letter, solved, hinted, cost, onRight, onHint }) {
  const [first, second] = solved;
  const added = addedAt(pair.first.answer, pair.second.answer, letter);
  const size = [...pair.second.answer.normalize('NFC')].length;
  return (
    <li className="rounded-2xl bg-white p-4 sm:p-6 flex gap-3 sm:gap-5">
      <span className="hidden sm:block w-6 shrink-0 text-xl font-black">{index + 1}</span>
      {first && second ? (
        <div className="flex-1 min-w-0 grid sm:grid-cols-2 gap-x-8 gap-y-2" role="group" aria-label={`Pareja ${index + 1}: ${pair.first.answer} y ${pair.second.answer}`}>
          {[[pair.first, -1], [pair.second, added]].map(([word, at]) => (
            <div key={word.answer} className="min-w-0 mb-2 sm:mb-0">
              <Tiles word={word.answer} added={at} />
              <p className="mt-2! text-sm leading-snug text-slate-700">{word.clue}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 min-w-0 grid sm:grid-cols-2 gap-x-8 gap-y-3">
          <Word id={`p${index}-0`} pair={pair} letter={letter} solved={first} onRight={() => onRight(0)} />
          <Word id={`p${index}-1`} pair={pair} letter={letter} second solved={second} onRight={() => onRight(1)}>
            {hinted
              ? <Tiles word={pair.second.answer} added={added} blank label={`${size} letras. La ${letter} es la número ${added + 1}.`} />
              : <button onClick={onHint} className="self-start min-h-11 px-3.5 rounded-lg bg-amber-200 hover:bg-amber-300 text-slate-950 text-sm font-black">💡 Ayuda{cost > 0 && ` (-${points(cost)})`}</button>}
          </Word>
        </div>
      )}
    </li>
  );
}

function Puzzle({ puzzle, settings, next, preview }) {
  const { letter, pairs } = puzzle;
  // Words are counted 0 to 9: the first and second of each pair, in order.
  const [mine, setMine] = useState({ words: [], hints: [] }); // on this visit
  const { keeps, save, unsaved, flash, userData } = useSaves((uid, progress) => saveProgress(uid, puzzle.id, progress, settings), preview);
  const list = useRef(null);

  const saved = keeps ? readProgress(userData, puzzle.id) : { words: [], hints: [] };
  const join = (a, b) => ({ words: [...new Set([...a.words, ...(b.words || [])])], hints: [...new Set([...a.hints, ...(b.hints || [])])] });
  const done = join(saved, mine);
  const add = (extra) => {
    const next = join(mine, extra);
    setMine(next);
    save(join(saved, next));
  };

  const boxes = () => [...list.current.querySelectorAll('[data-word]')];
  const solve = (i, which) => {
    // The next empty box, so a student on a keyboard can keep going.
    const all = boxes();
    const at = all.findIndex((box) => box.dataset.word === `p${i}-${which}`);
    add({ words: [i * 2 + which] });
    (all[at + 1] || all.find((_, j) => j !== at))?.focus();
  };
  const askHint = (i) => {
    add({ hints: [i] });
    boxes().find((box) => box.dataset.word === `p${i}-1`)?.focus();
  };

  const solved = pairs.map((_, i) => [done.words.includes(i * 2), done.words.includes(i * 2 + 1)]);
  const taken = solved.map((both) => both.every(Boolean));
  const count = taken.filter(Boolean).length;
  const complete = count === pairs.length;
  const { pointsPerWord, pointsHint, pointsFinish } = settings;

  return (
    <Lobby>
      <PointsIndicator flash={flash} />
      <main className="max-w-5xl mx-auto px-3 sm:px-6 py-5 text-left">
        <Link to="/recreo" className={LINK}>← Volver al Recreo</Link>
        <h1 className="text-3xl! sm:text-5xl! font-black! m-0! mt-1!" style={{ color: INK }}>{settings.name}</h1>
        <p className="m-0! mt-1! text-sm font-bold">{formatDate(puzzle.date)}</p>
        {preview && (
          <p className="mt-3! rounded-lg text-white text-sm font-bold px-4 py-2.5" style={{ background: INK }}>
            Vista previa para ti: este puzzle todavía no abre, y aquí no se guarda nada.
          </p>
        )}

        <div className="mt-5 flex items-center gap-4 sm:gap-7">
          <Mascot letter={letter} />
          <div className="min-w-0">
            <p className="m-0! text-2xl sm:text-3xl font-black">La letra: +{letter}</p>
            <p className="mt-1! text-base leading-snug">La segunda palabra de cada pareja es la primera con una {letter} más. ¿Dónde se cuela?</p>
          </div>
        </div>
        <p className="mt-4! max-w-3xl text-base leading-snug">
          Cada palabra vale {points(pointsPerWord)} y terminar el puzzle, {pointsFinish} más. Puedes intentarlo todas las veces que quieras. Los acentos no importan, pero la n y la ñ son letras diferentes.
          {' '}La ayuda te enseña dónde va la {letter}{pointsHint > 0 && `, y la próxima palabra de esa pareja vale ${points(pointsPerWord - pointsHint)}`}.
        </p>

        <div className="mt-5 mb-4">
          <Rope letter={letter} taken={taken} />
          <p role="status" className="mt-2! text-lg font-black">
            {complete ? `¡Puzzle completo! La ${letter} se coló en las ${pairs.length} parejas.` : `${count} de ${pairs.length} parejas`}
          </p>
        </div>

        <ol ref={list} className="list-none m-0 p-0 space-y-3">
          {pairs.map((pair, i) => (
            <Pair
              key={i}
              index={i}
              pair={pair}
              letter={letter}
              solved={solved[i]}
              hinted={done.hints.includes(i)}
              cost={pointsHint}
              onRight={(which) => solve(i, which)}
              onHint={() => askHint(i)}
            />
          ))}
        </ol>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <p className="m-0! text-base font-black">{next && `El próximo puzzle llega el ${formatDate(next)}.`}</p>
          <Link to="/juegos/colada/archivo" className={LINK}>Todos los puzzles →</Link>
        </div>
      </main>
      {unsaved && <SaveAgain onClick={() => save(done)} />}
    </Lobby>
  );
}

const Notice = ({ children }) => (
  <Lobby>
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 p-6 text-center">
      <p className="m-0! max-w-md text-lg font-black">{children}</p>
      <Link to="/recreo" className={LINK}>← Volver al Recreo</Link>
    </div>
  </Lobby>
);

// Without an id, the newest one that is already open.
const load = async (id, isAdmin) => {
  const [settings, visible] = await Promise.all([fetchSettings(), isAdmin || fetchVisibility().then((games) => games.colada)]);
  if (!visible) return { status: 'hidden' };
  const now = today();
  const { open, next } = splitDates(settings.puzzles.map((p) => p.date), now);
  const chosen = settings.puzzles.find((p) => (id ? p.id === id : p.date === open[0]));
  if (!chosen || (chosen.date > now && !isAdmin)) return { status: 'closed', next };
  const puzzle = await fetchPuzzle(chosen.id);
  return puzzle ? { status: 'ready', puzzle: { ...puzzle, id: chosen.id }, settings, next, preview: chosen.date > now } : { status: 'closed', next };
};

function Loader({ id, isAdmin }) {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    load(id, isAdmin).then(setState, (err) => {
      console.error('Error loading La Letra Colada:', err);
      setState({ status: 'error' });
    });
  }, [id, isAdmin]);

  if (state.status === 'ready') return <Puzzle puzzle={state.puzzle} settings={state.settings} next={state.next} preview={state.preview} />;
  return (
    <Notice>
      {state.status === 'loading' && 'Cargando...'}
      {state.status === 'hidden' && 'Este juego todavía no está disponible. ¡Vuelve pronto!'}
      {state.status === 'error' && 'No se pudo cargar el puzzle. Revisa tu conexión y vuelve a intentarlo.'}
      {state.status === 'closed' && (state.next ? `Todavía no hay un puzzle abierto aquí. El próximo llega el ${formatDate(state.next)}.` : 'Todavía no hay un puzzle abierto aquí. ¡Vuelve pronto!')}
    </Notice>
  );
}

export default function ColadaPage() {
  const { id } = useParams();
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  return <Loader key={`${id}-${isAdmin}`} id={id} isAdmin={isAdmin} />;
}
