import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PointsIndicator from '../components/PointsIndicator';
import StudentAvatar from '../components/StudentAvatar';
import { useGameRun } from '../components/pasapalabra/useGameRun';
import { useAuth } from '../context/AuthContext';
import Field from '../games/beisbol/Field';
import { say } from '../games/beisbol/lines';
import { LineScore, PitchMenu, Question, Review } from '../games/beisbol/Panel';
import { TENSES, isRight, makeDealer } from '../games/beisbol/questions';
import { BALLENAS, HITS, field as playField, hit, miss, newGame, otherTeamBats, score } from '../games/beisbol/rules';
import useLineup, { fetchItems } from '../games/beisbol/useLineup';

const ON_TIME_MS = 130;
const MIN_ITEMS = 12;
const EMPTY = [false, false, false];
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const runsText = (n) => (n === 1 ? '1 carrera' : `${n} carreras`);

const CSS = `
.beisbol-choice { background: #fff; color: #2b1608; border: 3px solid #2b1608; border-radius: 12px; box-shadow: 0 3px 0 #2b1608; cursor: pointer; }
.beisbol-choice[aria-pressed=true] { background: #fde047; }
.beisbol-go { background: #f0553f; color: #fff; border: 3px solid #2b1608; border-radius: 14px; box-shadow: 0 4px 0 #2b1608; padding: 12px 20px; font-weight: 900; font-size: 1.125rem; cursor: pointer; }
.beisbol-choice:active, .beisbol-go:active { transform: translateY(2px); box-shadow: 0 1px 0 #2b1608; }
.beisbol :focus-visible { outline: 4px solid #0e7490; outline-offset: 2px; }
.beisbol-field { touch-action: manipulation; }
/* A tap leaves :hover behind, which would mark the next question's answer. */
@media (hover: hover) {
  .beisbol-choice:hover { background: #fde047; }
  .beisbol-go:hover { background: #d8432e; }
}
@media (prefers-reduced-motion: no-preference) {
  .bb-fans { animation: bb-fans 1.4s ease-in-out infinite alternate; }
  .bb-fans-1 { animation-delay: -.7s; }
}
@keyframes bb-fans { to { transform: translateY(-3px); } }
`;

const MESSAGES = {
  loading: 'Abriendo el estadio...',
  hidden: 'El estadio abre muy pronto.',
  error: 'No se pudo abrir el juego. Revisa tu conexión y vuelve a intentarlo.',
};

// What to practice, before the first pitch.
const Setup = ({ chapters, onStart }) => {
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
      <h1 className="m-0! text-3xl! font-black! leading-tight! tracking-tight! text-[#2b1608]!">Béisbol en Samaná</h1>
      <p className="mb-3 mt-1 text-sm leading-snug">Elige tu lanzamiento, responde y batea a tiempo. Si aciertas, siempre llegas a base. El segundo error es un out.</p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {[['words', 'Vocabulario'], ['verbs', 'Verbos']].map(([id, name]) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className="beisbol-choice py-2 font-black">{name}</button>
        ))}
      </div>
      <p className="m-0 mb-2 text-sm font-bold">{kind === 'words' ? 'Elige una lección o varias' : 'Elige un tiempo'}</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {kind === 'words'
          ? chapters.map(({ id, book, label }) => (
            <button key={id} type="button" aria-pressed={picked.includes(id)} onClick={() => toggle(id)} className="beisbol-choice px-3 py-1.5 text-left leading-tight">
              <span className="block text-xs">{book}</span>
              <span className="font-black">{label}</span>
            </button>
          ))
          : TENSES.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={tense === id} onClick={() => setTense(id)} className="beisbol-choice px-3 py-2 font-bold">{label}</button>
          ))}
      </div>
      <button type="button" onClick={start} disabled={state === 'loading' || (kind === 'words' && !picked.length)} className="beisbol-go w-full disabled:opacity-50">
        {state === 'loading' ? 'Preparando el campo...' : '¡A jugar!'}
      </button>
      {state === 'failed' && <p role="alert" className="mb-0 mt-3 font-bold">No se pudieron cargar las preguntas. Inténtalo otra vez.</p>}
      {state === 'few' && <p role="alert" className="mb-0 mt-3 font-bold">Aquí hay muy pocas palabras. Elige otra lección.</p>}
    </div>
  );
};

const RESULTS = { won: '¡Ganaron los Coquíes!', lost: 'Ganaron las Ballenas', tied: 'Empate' };
const GameOver = ({ game, missed, correct, uid, personalBest, leaderboard, onAgain }) => {
  const { us, them } = score(game);
  return (
    <div>
      <h2 className="m-0! text-2xl! font-black! text-[#2b1608]!">{RESULTS[game.result]}</h2>
      <p className="mb-3 mt-1 font-bold">
        {us} a {them}. Conectaste {game.hits} {game.hits === 1 ? 'hit' : 'hits'} y acertaste {correct} {correct === 1 ? 'pregunta' : 'preguntas'}.
        <span className="block text-sm">Tu récord: {runsText(Math.max(personalBest, us))}</span>
      </p>
      <button type="button" autoFocus onClick={onAgain} className="beisbol-go w-full">Jugar otra vez</button>
      {missed.length > 0 && (
        <section className="mt-4">
          <h3 className="mb-1! mt-0! text-base! font-black! text-[#2b1608]!">Para repasar</h3>
          <Review items={missed} />
        </section>
      )}
      {leaderboard.length > 0 && (
        <section className="mt-4">
          <h3 className="mb-1! mt-0! text-base! font-black! text-[#2b1608]!">Más carreras en un partido</h3>
          <ol className="m-0 list-none space-y-0.5 p-0 text-sm">
            {leaderboard.map((s, i) => (
              <li key={s.uid} className={`flex justify-between rounded px-2 py-0.5 ${s.uid === uid ? 'bg-amber-300 font-black' : ''}`}><span>{i + 1}. {s.name}</span><b>{s.personalBest}</b></li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};

export default function BeisbolPage() {
  const { currentUser, userData } = useAuth();
  const { status, chapters } = useLineup();
  const { saveRun, pointsFlash, ...run } = useGameRun('beisbol');
  // 'setup' | 'pitch' | 'question' | 'swing' | 'running' | 'missed' | 'change' | 'fieldQuestion' | 'fielded' | 'over'
  const [step, setStep] = useState('setup');
  const [game, setGame] = useState(null);
  const [kind, setKind] = useState('words');
  const [question, setQuestion] = useState(null);
  const [asked, setAsked] = useState(1);
  const [note, setNote] = useState(null); // what just happened, in the panel
  const [call, setCall] = useState(null); // the announcer
  const [screen, setScreen] = useState(null); // the big screen, for a moment
  const [missed, setMissed] = useState([]);
  const [correct, setCorrect] = useState(0);
  const dealer = useRef(null);
  const field = useRef(null);
  const swing = useRef(null); // answers the pitch in the air
  const here = useRef(true);

  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);

  const begin = (nextKind, items) => {
    dealer.current = makeDealer(nextKind, items);
    setKind(nextKind);
    setGame(newGame());
    setMissed([]);
    setCorrect(0);
    setNote(null);
    setScreen(null);
    setCall(say('start'));
    setStep('pitch');
  };

  const finish = (over, total) => {
    setCall(say(over.result));
    setScreen(over.result === 'won' ? '¡GANAMOS!' : 'FINAL');
    setStep('over');
    saveRun(score(over).us, total);
  };

  // After a hit or an out: the next batter, or the other team's turn.
  const goOn = (next, total) => {
    setGame(next);
    setNote(null);
    setScreen(null);
    if (next.phase === 'bat') {
      setCall(say(next.bases.some(Boolean) && Math.random() < 0.5 ? 'onBase' : 'batter'));
      setStep('pitch');
      return;
    }
    const theirs = otherTeamBats(next, BALLENAS);
    if (theirs.phase === 'over') {
      finish(theirs, total);
      setGame(theirs);
      return;
    }
    // A fresh array, so the field puts everything back in its place.
    setGame({ ...theirs, bases: [...EMPTY] });
    setCall(say('change'));
    setStep('change');
  };

  const pickPitch = (bases) => {
    setAsked(bases);
    setQuestion(dealer.current.deal(bases));
    setStep('question');
  };

  const recordMiss = () => {
    dealer.current.missed(question);
    if (!missed.some((m) => m.spanish === question.review.spanish)) setMissed([...missed, question.review]);
  };

  const answer = async (given) => {
    if (!isRight(question, given)) {
      const { out, game: next } = miss(game);
      recordMiss();
      setGame({ ...game, strikes: game.strikes + 1, outs: game.outs + (out ? 1 : 0) }); // the lights
      setNote({ out, next });
      setCall(say(out ? 'out' : 'strike'));
      setScreen(out ? '¡OUT!' : 'STRIKE');
      setStep('missed');
      field.current.miss();
      return;
    }
    const total = correct + 1;
    setCorrect(total);
    setCall(say('swing'));
    setStep('swing');
    const pitch = await field.current.pitch(BALLENAS.pitchMs);
    if (!here.current) return;
    const swungAt = await new Promise((done) => {
      swing.current = () => {
        // A tap left over from answering isn't a swing.
        if (pitch.currentTime > BALLENAS.pitchMs * 0.35) done(pitch.currentTime);
      };
      pitch.finished.then(() => done(null), () => {}); // no swing
    });
    swing.current = null;
    const off = swungAt === null ? null : swungAt - BALLENAS.pitchMs;
    const onTime = off !== null && Math.abs(off) <= ON_TIME_MS;
    if (off < 0) await wait(-off);
    if (!here.current) return;

    const result = hit(game, asked, onTime);
    setStep('running');
    setNote({ onTime, timing: off === null ? 'Contacto suave' : onTime ? (asked < 4 ? '¡Justo a tiempo! Una base más' : '¡Justo a tiempo!') : off < 0 ? 'Un poco temprano' : 'Un poco tarde', name: HITS[result.bases - 1].name, runs: result.runs });
    setScreen(`¡${HITS[result.bases - 1].name.toUpperCase()}!`);
    setCall(say(result.bases));
    const flying = field.current.hit(result.bases);
    await wait(250);
    if (!here.current) return;
    await Promise.all([flying, field.current.run(game.bases, result.bases)]);
    if (!here.current) return;
    // The turn at bat may be over, but the runs count on the board right away.
    setGame({ ...result.game, phase: 'bat', batter: game.batter, strikes: game.strikes });
    if (result.runs) setCall(say(result.bases === 4 ? 4 : 'scored'));
    await wait(900);
    if (here.current) goOn(result.game, total);
  };

  const startFielding = () => {
    setQuestion(dealer.current.deal(2));
    setCall(say('field'));
    setStep('fieldQuestion');
  };

  const answerField = (given) => {
    const right = isRight(question, given);
    const total = correct + (right ? 1 : 0);
    if (right) setCorrect(total);
    else recordMiss();
    setNote({ right, next: playField(game, right), total });
    setCall(say(right ? 'caught' : 'dropped'));
    setScreen(right ? '¡OUT!' : `+${game.play}`);
    setStep('fielded');
    field.current.fielded(right);
  };

  const afterField = () => {
    const { next, total } = note;
    setNote(null);
    setGame(next);
    if (next.phase === 'over') {
      finish(next, total);
      return;
    }
    setScreen(null);
    setCall(say(next.inning > 3 ? 'extra' : 'batter'));
    setStep('pitch');
  };

  // 1 to 4 choose, and the space bar swings.
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (step === 'swing' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        swing.current?.();
      } else if (/^[1-4]$/.test(e.key) && e.target.tagName !== 'INPUT') {
        e.preventDefault(); // or the 4 lands in the box that opens
        document.querySelector(`.beisbol [data-key="${e.key}"]`)?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  if (status !== 'ready') {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-[#0b3c49] p-6 text-center text-white">
        <p role="status" className="m-0 text-xl font-black">{MESSAGES[status]}</p>
        {status !== 'loading' && <Link to="/recreo" className="rounded-xl bg-[#f0553f] px-6 py-3 font-black text-white">Volver a El Recreo</Link>}
      </div>
    );
  }

  const totals = game && score(game);
  const theirTurn = ['change', 'fieldQuestion', 'fielded'].includes(step);
  const again = <p className="m-0 text-sm">La respuesta correcta:</p>;
  const right = question && <p className="mb-3 mt-1 text-xl font-black leading-snug">{question.review.spanish} <span className="block text-base font-bold">{question.review.english}</span></p>;

  return (
    <div className="beisbol min-h-screen text-left text-[#2b1608]">
      <style>{CSS}</style>
      {/* The page column is narrower than a wide screen; the color isn't. */}
      <div aria-hidden="true" className="fixed inset-0 bg-[#0b3c49]" />
      <PointsIndicator flash={pointsFlash} />
      <div className="relative z-10 mx-auto max-w-[1280px] px-3 pb-6 pt-3">
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="relative overflow-hidden rounded-2xl border-4 border-[#2b1608]">
            <Link to="/recreo" className="absolute left-2 top-2 z-10 rounded-full bg-[#10324a] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1b4a6b] sm:text-sm">← El Recreo</Link>
            <div className="h-[30vh] min-h-[190px] sm:h-[44vh] lg:h-[min(calc(100vh-100px),620px)]">
              <Field
                ref={field}
                bases={game?.bases || EMPTY}
                theirTurn={theirTurn}
                message={screen || (totals ? `${totals.us} – ${totals.them}` : '¡A JUGAR!')}
                small={screen ? '' : game ? (game.inning > 3 ? 'ENTRADA EXTRA' : `ENTRADA ${game.inning}`) : 'COQUÍES – BALLENAS'}
                onTap={() => swing.current?.()}
              />
            </div>
            <div className="min-h-[58px] border-t-4 border-[#2b1608] bg-[#10324a] px-4 py-1.5 sm:py-2 text-white" aria-live="polite">
              <p className="m-0 text-sm font-black leading-snug sm:text-base">{call?.es || 'Los Coquíes visitan a las Ballenas de Samaná.'}</p>
              <p lang="en" className="m-0 text-xs text-sky-100">{call?.en || 'The Coquíes visit the Ballenas of Samaná.'}</p>
            </div>
          </div>

          <div className="rounded-2xl border-4 border-[#2b1608] bg-[#fdf3dc] p-3 sm:p-4">
            {step !== 'setup' && (
              <div className="mb-2 border-b-[3px] border-[#2b1608] pb-2 sm:mb-3">
                <LineScore game={game} avatar={<StudentAvatar avatarConfig={userData?.avatarConfig} uid={currentUser?.uid} size={32} />} />
              </div>
            )}

            {step === 'setup' && <Setup chapters={chapters} onStart={begin} />}
            {step === 'pitch' && <PitchMenu kind={kind} onPick={pickPitch} />}
            {step === 'question' && <Question question={question} onAnswer={answer} />}

            {step === 'swing' && (
              <div className="text-center">
                <p className="m-0 text-xl font-black">¡Correcto!</p>
                <p className="mb-3 mt-1 text-sm">Batea cuando la pelota llegue al plato. Un batazo a tiempo vale una base más.</p>
                <button type="button" onPointerDown={() => swing.current?.()} className="beisbol-go w-full touch-manipulation py-8! text-3xl!">¡BATEA!</button>
                <p className="m-0 mt-2 hidden text-xs sm:block">También puedes usar la barra espaciadora.</p>
              </div>
            )}

            {step === 'running' && (
              <div className="text-center" role="status">
                <p className="m-0 text-sm font-bold">{note.timing}</p>
                <p className="m-0 text-3xl font-black">¡{note.name}!</p>
                {note.runs > 0 && <p className="m-0 mt-1 font-bold">{note.runs === 1 ? 'Entra 1 carrera' : `Entran ${note.runs} carreras`}</p>}
              </div>
            )}

            {step === 'missed' && (
              <div role="status">
                {again}
                {right}
                <p className="mb-3 mt-0 text-sm font-bold">{note.out ? 'Segundo error: el bateador está fuera.' : 'Strike. Un error más y es un out.'}</p>
                <button type="button" autoFocus onClick={() => goOn(note.next, correct)} className="beisbol-go w-full">Seguir</button>
              </div>
            )}

            {step === 'change' && (
              <div>
                <p className="m-0 font-black">{game.free === 0 ? 'Las Ballenas tienen corredores en las bases.' : `Las Ballenas anotan ${runsText(game.free)} y siguen con corredores en las bases.`}</p>
                <p className="mb-3 mt-1 text-sm">Responde bien para atrapar la pelota. Si fallas, anotan {game.play} más.</p>
                <button type="button" autoFocus onClick={startFielding} className="beisbol-go w-full">¡A defender!</button>
              </div>
            )}

            {step === 'fieldQuestion' && <Question question={question} onAnswer={answerField} />}

            {step === 'fielded' && (
              <div role="status">
                {note.right ? <p className="mb-3 mt-0 text-xl font-black">¡Correcto! ¡Qué atrapada!</p> : <>{again}{right}<p className="mb-3 mt-0 text-sm font-bold">Anotan {runsText(game.play)}.</p></>}
                <button type="button" autoFocus onClick={afterField} className="beisbol-go w-full">Seguir</button>
              </div>
            )}

            {step === 'over' && <GameOver {...run} game={game} missed={missed} correct={correct} onAgain={() => { setGame(null); setScreen(null); setCall(null); setStep('setup'); }} />}
          </div>
        </div>
      </div>
    </div>
  );
}
