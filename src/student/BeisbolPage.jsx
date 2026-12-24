import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PointsIndicator from '../components/PointsIndicator';
import StudentAvatar from '../components/StudentAvatar';
import { useGameRun } from '../components/pasapalabra/useGameRun';
import { useAuth } from '../context/AuthContext';
import Field from '../games/beisbol/Field';
import { say } from '../games/beisbol/lines';
import { LineScore, PitchMenu, Question, RivalMenu } from '../games/beisbol/Panel';
import { BALLENAS, HITS, MOST_RUNS, OUTS, PITCHES, defend, newGame, otherTeamBats, score, swingAt, timing } from '../games/beisbol/rules';
import Closed from '../games/sports/Closed';
import { SPORT_CSS } from '../games/sports/look';
import { isRight, makeDealer } from '../games/sports/questions';
import { Review } from '../games/sports/Quiz';
import Setup from '../games/sports/Setup';
import { between, slowness } from '../games/sports/speed';
import TopTen from '../games/sports/TopTen';
import useLineup from '../games/sports/useLineup';

const FIELD_PITCH_MS = 700;
const ARROWS = { ArrowRight: 1, ArrowUp: 2, ArrowLeft: 3, ArrowDown: 4 };
const swingText = (swung, off) => {
  if (swung === 'perfect') return '¡Justo a tiempo!';
  if (swung === 'none') return 'No bateaste';
  return `${swung === 'good' ? 'Un poco' : 'Muy'} ${off < 0 ? 'temprano' : 'tarde'}`;
};
const EMPTY = [false, false, false];
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const runsText = (n) => (n === 1 ? '1 carrera' : `${n} carreras`);
const scoredText = (n) => (n === 0 ? '' : n === 1 ? 'Entra 1 carrera.' : `Entran ${n} carreras.`);
const BASE_NAMES = ['', 'primera', 'segunda', 'tercera', 'el plato'];

const CSS = `
.beisbol-field { touch-action: manipulation; }
@media (prefers-reduced-motion: no-preference) {
  .bb-fans { animation: bb-fans 1.4s ease-in-out infinite alternate; }
  .bb-fans-1 { animation-delay: -.7s; }
}
.beisbol-left { animation: beisbol-left linear forwards; }
@keyframes beisbol-left { to { transform: scaleX(0); } }
@keyframes bb-fans { to { transform: translateY(-3px); } }
`;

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
      <button type="button" autoFocus onClick={onAgain} className="sport-go w-full">Jugar otra vez</button>
      {missed.length > 0 && (
        <section className="mt-4">
          <h3 className="mb-1! mt-0! text-base! font-black! text-[#2b1608]!">Para repasar</h3>
          <Review items={missed} />
        </section>
      )}
      <TopTen title="Más carreras en un partido" rows={leaderboard} uid={uid} />
    </div>
  );
};

export default function BeisbolPage() {
  const { currentUser, userData } = useAuth();
  const { status, chapters } = useLineup('beisbol');
  const { saveRun, pointsFlash, ...run } = useGameRun('beisbol');
  // 'setup' | 'pitch' | 'question' | 'swing' | 'running' | 'missed'
  // | 'change' | 'fieldPitch' | 'fieldQuestion' | 'over'
  const [step, setStep] = useState('setup');
  const [game, setGame] = useState(null);
  const [kind, setKind] = useState('words');
  const [question, setQuestion] = useState(null);
  const [asked, setAsked] = useState(1);
  const [pitch, setPitch] = useState(null); // the one the student throws
  const [note, setNote] = useState(null); // what just happened, in the panel
  const [call, setCall] = useState(null); // the announcer
  const [screen, setScreen] = useState(null); // the big screen, for a moment
  const [missed, setMissed] = useState([]);
  const [correct, setCorrect] = useState(0);
  const dealer = useRef(null);
  const field = useRef(null);
  const swing = useRef(null); // answers the pitch in the air
  const askedAt = useRef(0);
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

  // After a play: the next batter, the other team's turn, or the end.
  const goOn = (next, total) => {
    const now = next.phase === 'change' ? otherTeamBats(next) : next;
    setNote(null);
    setScreen(null);
    setGame(now);
    if (now.phase === 'over') {
      finish(now, total);
      return;
    }
    const running = now.bases.some(Boolean) && Math.random() < 0.5;
    if (next.phase === 'change') {
      setCall(say('change'));
      setStep('change');
    } else if (now.phase === 'bat') {
      setCall(say(now.inning > 3 && now.batter === 1 ? 'extra' : running ? 'onBase' : 'batter'));
      setStep('pitch');
    } else {
      setCall(say(running ? 'rivalOnBase' : 'rival'));
      setStep('fieldPitch');
    }
  };

  const pickPitch = (bases) => {
    setAsked(bases);
    setQuestion(dealer.current.deal(bases));
    askedAt.current = performance.now();
    setStep('question');
  };

  const recordMiss = () => {
    dealer.current.missed(question);
    if (!missed.some((m) => m.spanish === question.review.spanish)) setMissed([...missed, question.review]);
  };

  const answer = async (given) => {
    const right = isRight(question, given);
    // A wrong answer gets the fastest pitch there is.
    const slow = right ? slowness(performance.now() - askedAt.current, question.level) : 1;
    const pitchMs = between(BALLENAS.pitchMs, slow);
    const total = correct + (right ? 1 : 0);
    if (right) setCorrect(total);
    else recordMiss();
    setNote({ right });
    setCall(say(slow < 0.15 ? 'slow' : slow > 0.8 ? 'fast' : 'swing'));
    setScreen(`${between(BALLENAS.kmh, slow)} km/h`);
    setStep('swing');

    const pitch = await field.current.pitch(pitchMs);
    if (!here.current) return;
    const swungAt = await new Promise((done) => {
      swing.current = () => {
        // A tap left over from answering isn't a swing.
        if (pitch.currentTime > pitchMs * 0.35) done(pitch.currentTime);
      };
      pitch.finished.then(() => done(null), () => {}); // no swing
    });
    swing.current = null;
    const off = swungAt === null ? null : swungAt - pitchMs;
    const swung = timing(off, pitchMs);
    const result = swingAt(game, asked, right, swung);
    const when = swingText(swung, off);

    if (result.kind === 'strike') {
      setGame({ ...game, strikes: game.strikes + 1, outs: game.outs + (result.out ? 1 : 0) }); // the lights
      setScreen(result.out ? '¡OUT!' : 'STRIKE');
      setCall(say(result.out ? 'struckOut' : right ? 'whiff' : 'strike'));
      if (off !== null) field.current.whiff();
      if (!right) {
        setNote({ next: result.game, text: result.out ? 'Tercer strike: el bateador está fuera.' : 'Strike. Uno más y es un out.' });
        setStep('missed');
        return;
      }
      setNote({ timing: when, name: result.out ? 'Out' : 'Strike', text: result.out ? 'Era el tercer strike.' : 'Sabías la respuesta. ¡Otra vez!' });
      setStep('running');
      await wait(1500);
      if (here.current) goOn(result.game, total);
      return;
    }
    if (off < 0) await wait(-off);
    if (!here.current) return;

    // Nobody knows yet if it will be caught.
    setNote({ timing: when, name: '¡La pelota vuela!' });
    setCall(say('flying'));
    setStep('running');
    if (result.kind === 'caught') {
      await field.current.caught();
      if (!here.current) return;
      setNote({ timing: when, name: '¡La atrapan!', text: 'Buen batazo, pero es un out.' });
      setCall(say('caught'));
      setScreen('¡OUT!');
      setGame({ ...game, outs: game.outs + 1 });
      await wait(1500);
      if (here.current) goOn(result.game, total);
      return;
    }

    const { name } = HITS[result.bases - 1];
    const scored = scoredText(result.runs);
    const error = result.kind === 'error';
    const flying = field.current.hit(result.bases);
    await wait(550);
    if (!here.current) return;
    setNote({ timing: when, name: error ? '¡Error de la Ballena!' : `¡${name}!`, text: `${error ? 'Se le cae la pelota y llegas a primera. ' : result.farther ? '¡Una base más! ' : ''}${scored}` });
    setScreen(error ? '¡ERROR!' : `¡${name.toUpperCase()}!`);
    setCall(say(error ? 'error' : result.bases));
    await Promise.all([flying, field.current.run(result.moves)]);
    if (!here.current) return;
    // The turn at bat may be over, but the runs count on the board right away.
    setGame({ ...result.game, phase: 'bat', batter: game.batter, strikes: game.strikes });
    if (result.runs && !error) setCall(say(result.bases === 4 ? 4 : 'scored'));
    await wait(900);
    if (!here.current) return;
    if (error) {
      setNote({ next: result.game, text: '¡Qué suerte! Pero vale la pena repasarla.' });
      setStep('missed');
    } else goOn(result.game, total);
  };

  const pickThrow = (id) => {
    const picked = PITCHES.find((p) => p.id === id);
    setPitch(picked);
    setQuestion(dealer.current.deal(picked.level));
    setStep('fieldQuestion');
  };

  // `given` is null when the time ran out.
  const answerField = async (given) => {
    const right = given !== null && isRight(question, given);
    const total = correct + (right ? 1 : 0);
    if (right) setCorrect(total);
    else recordMiss();
    const base = question.options ? question.options.indexOf(given) + 1 : 0;
    const play = defend(game, pitch, right, base);
    const { kind: how, moves, runs } = play;
    setNote({ name: right ? '¡Correcto!' : given === null ? 'Se acabó el tiempo' : 'No es correcto' });
    setCall(say('throwing'));
    setStep('running');
    await field.current.pitch(FIELD_PITCH_MS);
    await wait(FIELD_PITCH_MS);
    if (!here.current) return;

    if (how === 'strike' || how === 'strikeout') await field.current.whiff();
    else if (how === 'fly') await field.current.fielded(true);
    else if (how === 'hit' || how === 'dropped') await Promise.all([field.current.fielded(false), field.current.run(moves)]);
    else {
      await field.current.fielded(true);
      if (!here.current) return;
      setNote((now) => ({ ...now, text: `Tiras a ${BASE_NAMES[base]}…`.replace('a el', 'al') }));
      await Promise.all([field.current.throwTo(base), field.current.run(moves)]);
    }
    if (!here.current) return;

    const scored = scoredText(runs);
    const out = play.after.outs > game.outs;
    const full = play.after.them.at(-1) >= MOST_RUNS && !out;
    setGame(play.after);
    setScreen({ strike: 'STRIKE', strikeout: '¡PONCHADA!', hit: 'HIT' }[how] || (out ? '¡OUT!' : runs ? `+${runs}` : 'A SALVO'));
    setCall(say(full ? 'most' : { strike: 'rivalStrike', strikeout: 'rivalStruckOut', out: `out${base}`, hit: runs ? 'rivalScored' : 'rivalHit' }[how] || how));
    if (!right) {
      setNote({ next: play.game, text: `La Ballena llega a primera. ${scored}` });
      setStep('missed');
      return;
    }
    setNote({
      timing: '¡Correcto!',
      name: { strike: 'Strike', strikeout: '¡Ponchada!', hit: 'La Ballena batea bien' }[how] || '¡Out!',
      text: how === 'hit' ? `Llega a primera. ${scored}` : how === 'strike' ? 'Uno más y está ponchada.' : `Outs: ${play.after.outs} de ${OUTS}`,
    });
    await wait(1600);
    if (here.current) goOn(play.game, total);
  };

  // 1 to 4 choose, the space bar swings and the arrows throw.
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (step === 'swing' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        swing.current?.();
      } else if (step === 'fieldQuestion' && ARROWS[e.key] && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        document.querySelector(`.beisbol [data-key="${ARROWS[e.key]}"]`)?.click();
      } else if (/^[1-4]$/.test(e.key) && e.target.tagName !== 'INPUT') {
        e.preventDefault(); // or the 4 lands in the box that opens
        document.querySelector(`.beisbol [data-key="${e.key}"]`)?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  if (status !== 'ready') return <Closed status={status} />;

  const totals = game && score(game);
  const theirTurn = game?.phase === 'field';
  const again = <p className="m-0 text-sm">La respuesta correcta:</p>;
  const right = question && <p className="mb-3 mt-1 text-xl font-black leading-snug">{question.review.spanish} <span className="block text-base font-bold">{question.review.english}</span></p>;

  return (
    <div className="sport beisbol min-h-screen text-left text-[#2b1608]">
      <style>{SPORT_CSS + CSS}</style>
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
                onBase={step === 'fieldQuestion' && question.options ? (base) => answerField(question.options[base - 1]) : null}
              />
            </div>
            <div className="min-h-[58px] border-t-4 border-[#2b1608] bg-[#10324a] px-4 py-1.5 sm:py-2 text-white" aria-live="polite">
              <p className="m-0 text-sm font-black leading-snug sm:text-base">{call?.es || 'Los Coquíes visitan a las Ballenas de Samaná.'}</p>
              <p lang="en" className="m-0 min-h-4 text-xs text-sky-100">{call ? call.en : 'The Coquíes visit the Ballenas of Samaná.'}</p>
            </div>
          </div>

          <div className="rounded-2xl border-4 border-[#2b1608] bg-[#fdf3dc] p-3 sm:p-4">
            {step !== 'setup' && (
              // On a phone, with the clock running, the four choices need the room.
              <div className={`mb-2 border-b-[3px] border-[#2b1608] pb-2 sm:mb-3 ${step === 'fieldQuestion' ? 'max-sm:hidden' : ''}`}>
                <LineScore game={game} avatar={<StudentAvatar avatarConfig={userData?.avatarConfig} uid={currentUser?.uid} size={32} />} />
              </div>
            )}

            {step === 'setup' && <Setup chapters={chapters} onStart={begin} title="Béisbol en Samaná">Responde rápido y la pelota viene más lenta. Después, batea a tiempo con la barra espaciadora o el botón. Como en el béisbol, un buen batazo también puede ser un out, pero saber la respuesta te da mucha ventaja.</Setup>}
            {step === 'pitch' && <PitchMenu kind={kind} onPick={pickPitch} />}
            {step === 'question' && <Question question={question} onAnswer={answer} rival={BALLENAS} />}

            {step === 'swing' && (
              <div className="text-center">
                <p role="status" className="m-0 text-xl font-black">{note.right ? '¡Correcto!' : 'No es correcto'}</p>
                <p className="mb-3 mt-1 text-sm">{note.right ? 'Batea cuando la pelota llegue al plato.' : 'Viene una recta muy rápida. ¡Batea de todos modos!'}</p>
                <button type="button" onPointerDown={() => swing.current?.()} className="sport-go w-full touch-manipulation py-8! text-3xl!">¡BATEA!</button>
                <p className="m-0 mt-2 hidden text-xs sm:block">O usa la barra espaciadora.</p>
              </div>
            )}

            {step === 'running' && (
              <div className="text-center" role="status">
                <p className="m-0 text-sm font-bold">{note.timing}</p>
                <p className="m-0 text-3xl font-black">{note.name}</p>
                {note.text && <p className="m-0 mt-1 text-sm font-bold">{note.text}</p>}
              </div>
            )}

            {step === 'missed' && (
              <div role="status">
                {again}
                {right}
                <p className="mb-3 mt-0 text-sm font-bold">{note.text}</p>
                <button type="button" autoFocus onClick={() => goOn(note.next, correct)} className="sport-go w-full">Seguir</button>
              </div>
            )}

            {step === 'change' && (
              <div>
                <p className="m-0 font-black">¡Consigue tres outs!</p>
                <ul className="mb-3 mt-1 list-disc space-y-1 pl-5 text-sm leading-snug">
                  <li>Elige qué lanzar. Lo más difícil da más outs.</li>
                  <li>Cada opción es una base. Responder es tirar a esa base.</li>
                  <li>Si fallas, la Ballena llega a primera y los corredores avanzan.</li>
                </ul>
                <button type="button" autoFocus onClick={() => goOn(game, correct)} className="sport-go w-full">¡A defender!</button>
              </div>
            )}

            {step === 'fieldPitch' && <RivalMenu kind={kind} strikes={game.strikes} onPick={pickThrow} />}
            {step === 'fieldQuestion' && <Question question={question} onAnswer={answerField} pitch={pitch} />}

            {step === 'over' && <GameOver {...run} game={game} missed={missed} correct={correct} onAgain={() => { setGame(null); setScreen(null); setCall(null); setStep('setup'); }} />}
          </div>
        </div>
      </div>
    </div>
  );
}
