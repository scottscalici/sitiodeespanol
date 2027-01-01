import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PointsIndicator from '../components/PointsIndicator';
import SaveAgain from '../components/semanal/SaveAgain';
import { useSaves } from '../components/semanal/useWeekly';
import { Cap, Pane, SignStyles, Wall } from '../components/misterio/Sign';
import { boxesFor, checkRow, checkWord, formatDate, lettersToShow, plain, readProgress, splitDates, today } from '../utils/misterio';
import { lastSeen, saveSeen } from '../utils/lastSeen';
import { fetchPuzzle, fetchSettings, saveSolved } from '../utils/misterioData';
import { fetchVisibility } from '../utils/pasapalabraAccess';

const FIELD = 'w-full min-w-0 rounded-lg px-3 py-2.5 text-base font-bold uppercase text-slate-900 bg-white border-2 border-slate-300 focus:border-amber-400 focus:outline-2 focus:outline-amber-300';
const CHECK = 'shrink-0 min-h-12 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-black';
const TYPING = { autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'none', spellCheck: false };

const MESSAGES = {
  wrong: 'Todavía no. Intenta otra vez.',
  letter: 'Todavía no, pero aquí tienes una letra.',
  again: 'Esa ya la probaste. Intenta con otra.',
  other: '¡Buena idea! Busca otra palabra.',
};

// The letters a clue has given so far.
const Letters = ({ boxes }) => (
  <p className="m-0! mb-2! flex flex-wrap gap-1">
    <span className="sr-only">{`La palabra tiene ${boxes.length} letras: ${boxes.map((letter) => letter || 'una escondida').join(', ')}.`}</span>
    {boxes.map((letter, i) => (
      <span key={i} aria-hidden="true" className={`flex h-8 w-6 items-center justify-center border-b-2 text-lg font-black ${letter ? 'border-amber-300 text-amber-200' : 'border-slate-500'}`}>{letter}</span>
    ))}
  </p>
);

function ClueRow({ id, row, letter, solved, known, shown, onRight, onWrong }) {
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');
  const [tried, setTried] = useState([]);

  const submit = (e) => {
    e.preventDefault();
    if (!typed.trim()) return;
    const verdict = checkRow(typed, row);
    if (verdict === 'right') return onRight();
    if (verdict === 'other') return setMessage(MESSAGES.other);
    if (tried.includes(plain(typed))) return setMessage(MESSAGES.again);
    setTried([...tried, plain(typed)]);
    setMessage(shown < lettersToShow(row.answer) ? MESSAGES.letter : MESSAGES.wrong);
    return onWrong();
  };

  return (
    <li className="misterio-pane flex">
      <Pane letter={letter} lit={solved} known={known} />
      <div className="flex-1 min-w-0 grid sm:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] gap-x-6 gap-y-2.5 sm:items-center px-3 sm:px-6 py-4 bg-slate-950/65 border-b border-white/10">
        <p id={id} className="m-0! text-base text-slate-100 leading-snug">{row.clue}</p>
        <div className="sm:order-first min-w-0">
          {solved ? (
            <p className="m-0! text-xl font-black tracking-wide break-words">
              <span className="text-amber-300">{row.answer[0]}</span>
              {row.answer.slice(1)}
            </p>
          ) : (
            <>
              {shown > 0 && <Letters boxes={boxesFor(row.answer, shown, known)} />}
              <form onSubmit={submit} className="flex gap-2">
                <input
                  data-clue=""
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setMessage('');
                  }}
                  aria-labelledby={id}
                  className={FIELD}
                  {...TYPING}
                />
                <button type="submit" className={CHECK}>Revisar</button>
              </form>
            </>
          )}
          <p role="status" className={`text-sm font-bold text-rose-200 ${message && !solved ? 'mt-1.5!' : 'm-0!'}`}>{solved ? '' : message}</p>
        </div>
      </div>
    </li>
  );
}

function WordBox({ word, solved, onRight }) {
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!typed.trim()) return;
    if (checkWord(typed, word)) onRight();
    else setMessage(MESSAGES.wrong);
  };

  if (solved) return <p className="m-0! text-3xl sm:text-4xl font-black tracking-[0.18em] text-amber-300 break-words">{word}</p>;
  return (
    <form onSubmit={submit}>
      <label className="block font-black text-lg">
        ¿Cuál es la palabra misteriosa?
        <span className="flex gap-2 mt-2">
          <input
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setMessage('');
            }}
            className={FIELD}
            {...TYPING}
          />
          <button type="submit" className={CHECK}>Revisar</button>
        </span>
      </label>
      <p role="status" className={`text-sm font-bold text-rose-200 ${message ? 'mt-1.5!' : 'm-0!'}`}>{message}</p>
    </form>
  );
}

function Puzzle({ puzzle, settings, next, preview }) {
  const total = puzzle.rows.length;
  const { keeps, save, unsaved, flash, userData } = useSaves((uid, progress) => saveSolved(uid, puzzle.date, { ...progress, total }, settings), preview);
  const [mine, setMine] = useState({ rows: [], helped: [], word: false }); // on this visit
  // How many letters each clue has shown: { '3': 2 }. Kept in this browser; the profile only
  // knows which clues showed any.
  const lettersKey = `misterio:${userData?.uid}:${puzzle.date}`;
  const [letters, setLetters] = useState(() => (preview ? null : lastSeen(lettersKey)) || {});
  const list = useRef(null);

  const saved = keeps ? readProgress(userData, puzzle.date) : { rows: [], helped: [], word: false };
  const both = (a, b = []) => [...new Set([...a, ...b])];
  const join = (extra) => ({ rows: both(saved.rows, extra.rows), helped: both(both(saved.helped, extra.helped), Object.keys(letters).map(Number)), word: saved.word || extra.word });
  const done = join(mine);

  const solve = (extra) => {
    const next = { rows: both(mine.rows, extra.rows), helped: both(mine.helped, extra.helped), word: mine.word || !!extra.word };
    setMine(next);
    save(join(next));
  };
  // The next empty box, so a student on a keyboard can keep going.
  const solveRow = (i) => {
    const boxes = [...list.current.children].map((li) => li.querySelector('[data-clue]'));
    const next = [...boxes.slice(i + 1), ...boxes.slice(0, i)].find(Boolean);
    solve({ rows: [i] });
    next?.focus();
  };

  const shownIn = (i) => letters[i] || (done.helped.includes(i) ? 1 : 0);
  const showLetter = (i) => {
    const next = { ...letters, [i]: Math.min(shownIn(i) + 1, lettersToShow(puzzle.rows[i].answer)) };
    setLetters(next);
    if (!preview) saveSeen(lettersKey, next);
    if (!done.helped.includes(i)) solve({ helped: [i] });
  };

  const initials = [...puzzle.word].filter((c) => /[A-ZÑ]/.test(plain(c)));
  const count = puzzle.rows.filter((_, i) => done.rows.includes(i)).length;
  const complete = count === total && done.word;

  return (
    <Wall light={done.word ? 1 : count / total}>
      <SignStyles />
      <PointsIndicator flash={flash} />
      <main className={`max-w-5xl mx-auto px-3 sm:px-6 py-5 text-left ${complete ? 'misterio-done' : ''}`}>
        <Link to="/recreo" className="inline-flex items-center min-h-11 text-sm font-bold text-amber-200 hover:text-white">← Volver al Recreo</Link>
        <h1 className="text-3xl! sm:text-5xl! font-black! m-0! mt-2! text-white!">{settings.name}</h1>
        <p className="m-0! mt-1! text-sm text-slate-300">{formatDate(puzzle.date)}</p>
        {preview && (
          <p className="mt-3! rounded-lg bg-amber-200 text-slate-950 text-sm font-bold px-4 py-2.5">
            Vista previa para ti: este puzzle todavía no abre, y aquí no se guarda nada.
          </p>
        )}
        <p className="mt-4! max-w-2xl text-base text-slate-100">
          Responde las pistas en el orden que quieras. Las primeras letras, de arriba abajo, forman una palabra misteriosa. Cada pista vale {settings.pointsPerClue} puntos y la palabra, {settings.pointsWord}. Si fallas una pista, te damos una letra y vale {settings.pointsHelped}. Puedes intentarlo todas las veces que quieras, y los acentos no importan.
        </p>
        <p className="mt-3! mb-4! font-black text-amber-200">{count} de {total} pistas</p>

        <Cap />
        <ol ref={list} className="list-none m-0 p-0">
          {puzzle.rows.map((row, i) => (
            <ClueRow
              key={i}
              id={`pista-${i}`}
              row={row}
              letter={done.word ? initials[i] : plain(row.answer)[0]}
              solved={done.rows.includes(i)}
              known={done.word}
              shown={shownIn(i)}
              onRight={() => solveRow(i)}
              onWrong={() => showLetter(i)}
            />
          ))}
        </ol>
        <Cap bottom />

        <section className="mt-6 rounded-2xl bg-slate-950/75 border-2 border-amber-500/60 p-5 sm:p-7">
          <WordBox word={puzzle.word} solved={done.word} onRight={() => solve({ word: true })} />
          <p role="status" className={`text-base font-bold ${done.word ? 'mt-3!' : 'm-0!'}`}>
            {complete && '¡Puzzle completo! Encontraste la palabra y todas las pistas.'}
            {done.word && !complete && '¡Esa es! Ahora sus letras te ayudan con las pistas que faltan.'}
          </p>
        </section>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <p className="m-0! text-base font-bold">{next && `El próximo puzzle llega el ${formatDate(next)}.`}</p>
          <Link to="/juegos/misterio/archivo" className="inline-flex items-center min-h-11 font-bold text-amber-200 hover:text-white">Todos los puzzles →</Link>
        </div>
      </main>

      {unsaved && <SaveAgain onClick={() => save(done)} />}
    </Wall>
  );
}

const Notice = ({ children }) => (
  <Wall light={0}>
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 p-6 text-center">
      <p className="m-0! max-w-md text-lg font-bold">{children}</p>
      <Link to="/recreo" className="inline-flex items-center min-h-11 font-bold text-amber-200 hover:text-white">← Volver al Recreo</Link>
    </div>
  </Wall>
);

// `fecha` is the date a puzzle opened; without one, the newest that is already open.
const load = async (fecha, isAdmin) => {
  const [settings, visible] = await Promise.all([fetchSettings(), isAdmin || fetchVisibility().then((games) => games.misterio)]);
  if (!visible) return { status: 'hidden' };
  const now = today();
  const { open, next } = splitDates(settings.dates, now);
  const date = fecha || open[0];
  if (!date || (date > now && !isAdmin)) return { status: 'closed', next };
  const puzzle = await fetchPuzzle(date);
  return puzzle ? { status: 'ready', puzzle, settings, next, preview: date > now } : { status: 'closed', next };
};

function Loader({ fecha, isAdmin }) {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    load(fecha, isAdmin).then(setState, (err) => {
      console.error('Error loading the mystery word:', err);
      setState({ status: 'error' });
    });
  }, [fecha, isAdmin]);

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

export default function MisterioPage() {
  const { fecha } = useParams();
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  return <Loader key={`${fecha}-${isAdmin}`} fecha={fecha} isAdmin={isAdmin} />;
}
