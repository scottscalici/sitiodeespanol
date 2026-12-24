import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PointsIndicator from '../components/PointsIndicator';
import { useGameRun } from '../components/pasapalabra/useGameRun';
import { Cup } from '../games/penales/art';
import { clueFor, placeName, say } from '../games/penales/lines';
import { Controls, LevelMenu, Scoreboard, TimingBar } from '../games/penales/Panel';
import Pitch from '../games/penales/Pitch';
import { KICKS, RIVALS, clueMs, flightMs, goals, greenOf, guard, handled, kick, newMatch, sweepMs, theirKick, timing, winner } from '../games/penales/rules';
import useAim from '../games/penales/useAim';
import Closed from '../games/sports/Closed';
import { SPORT_CSS } from '../games/sports/look';
import { isRight, makeDealer } from '../games/sports/questions';
import { Answers, Prompt, Review, Speed } from '../games/sports/Quiz';
import Setup from '../games/sports/Setup';
import { slowness } from '../games/sports/speed';
import TopTen from '../games/sports/TopTen';
import useLineup from '../games/sports/useLineup';

const LONGEST_AIM_MS = 9000; // then the referee stops waiting
const KICK_MS = 430;
const EARLY_MS = 140; // a dive this close to the kick isn't early
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const capital = (s) => s[0].toUpperCase() + s.slice(1);

const CSS = `
.penales-pitch { touch-action: manipulation; }
@media (prefers-reduced-motion: no-preference) {
  .pk-fans { animation: pk-fans 1.3s ease-in-out infinite alternate; }
  .pk-fans-1 { animation-delay: -.65s; }
}
@keyframes pk-fans { to { transform: translateY(-4px); } }
`;

const OURS = {
  goal: ['¡GOL!', '¡Gol!'],
  saved: ['¡ATAJADA!', 'La ataja el portero'],
  post: ['¡AL PALO!', '¡Al palo!'],
  over: ['¡AFUERA!', 'Se va por arriba'],
  wide: ['¡AFUERA!', 'Se va afuera'],
};
const THEIRS = {
  goal: ['GOL', 'Gol del otro equipo'],
  saved: ['¡ATAJADA!', '¡La atajaste!'],
  tipped: ['¡ATAJADA!', '¡La sacaste con los dedos!'],
  over: ['¡AFUERA!', 'La mandan afuera'],
};
const HOW_IT_WENT = { perfect: 'Tiro perfecto', good: 'Buen tiro', weak: 'Muy flojo', post: 'Un poco fuerte', over: 'Muy fuerte' };

// Who comes next, and how to play before the first one.
const Rival = ({ rival, number, onStart }) => (
  <div>
    <p className="m-0 text-sm font-bold">Partido {number} de {RIVALS.length}</p>
    <h2 className="m-0! text-2xl! font-black! leading-tight! text-[#2b1608]!">{rival.team}</h2>
    <p className="mb-3 mt-0 text-sm">Vienen de {rival.from}.</p>
    {number === 1 ? (
      <ul className="mb-3 mt-0 list-disc space-y-1.5 pl-5 text-sm leading-snug">
        <li><b>Para patear:</b> mantén las flechas hacia donde quieres tirar (dos a la vez para una esquina) y pulsa la barra espaciadora cuando el marcador llegue al verde.</li>
        <li><b>Para atajar:</b> lee la pista, mantén las flechas hacia ese lado y pulsa la barra <b>cuando pateen</b>, no antes.</li>
        <li>Si respondes rápido, tienes más tiempo. En el teléfono, usa los botones.</li>
      </ul>
    ) : (
      <p className="mb-3 mt-0 text-sm leading-snug">Son más rápidos que el equipo anterior. {rival.strong ? 'Patean tan fuerte que solo los paras si llegas al lugar exacto, y' : 'Cuidado:'} su portero recuerda adónde has tirado.</p>
    )}
    <button type="button" autoFocus onClick={onStart} className="sport-go w-full">¡A jugar!</button>
  </div>
);

const MatchOver = ({ match, won, last, tally, missed, uid, personalBest, leaderboard, onNext, onAgain, onLeave }) => (
  <div>
    {won && last && <Cup />}
    <h2 className="m-0! text-2xl! font-black! leading-tight! text-[#2b1608]!">{won ? (last ? '¡Los Coquíes ganan la copa!' : '¡Ganaste!') : `Ganaron ${match.rival.team.replace('Los', 'los').replace('Las', 'las')}`}</h2>
    <p className="mb-3 mt-1 font-bold">
      {goals(match.us)} a {goals(match.them)} en penales.
      <span className="block text-sm">{plural(tally, 'gol o atajada', 'goles y atajadas')} en esta copa. Tu récord: {Math.max(personalBest, tally)}.</span>
    </p>
    {won && !last ? <button type="button" autoFocus onClick={onNext} className="sport-go w-full">Siguiente partido</button> : <button type="button" autoFocus onClick={onAgain} className="sport-go w-full">{won ? 'Jugar otra copa' : 'Revancha'}</button>}
    <button type="button" onClick={onLeave} className="sport-choice mt-2 w-full px-3 py-2 font-bold">Cambiar de lección</button>
    {missed.length > 0 && (
      <section className="mt-4">
        <h3 className="mb-1! mt-0! text-base! font-black! text-[#2b1608]!">Para repasar</h3>
        <Review items={missed} />
      </section>
    )}
    <TopTen title="Más goles y atajadas en una copa" rows={leaderboard} uid={uid} />
  </div>
);

export default function PenalesPage() {
  const { status, chapters } = useLineup('penales');
  const { saveRun, pointsFlash, ...run } = useGameRun('penales');
  // 'setup' | 'rival' | 'level' | 'question' | 'aim' | 'ready' | 'guardQuestion'
  // | 'guard' | 'playing' | 'missed' | 'over'
  const [step, setStep] = useState('setup');
  const [match, setMatch] = useState(newMatch(RIVALS[0]));
  const [ours, setOurs] = useState(true); // who is drawn shooting
  const [turn, setTurn] = useState(0); // counts the kicks, so everybody goes back
  const [kind, setKind] = useState('words');
  const [level, setLevel] = useState(null);
  const [question, setQuestion] = useState(null);
  const [bar, setBar] = useState(null); // { ms, right, wide }
  const [clue, setClue] = useState(null);
  const [note, setNote] = useState(null);
  const [call, setCall] = useState(null); // the announcer
  const [message, setMessage] = useState(null); // over the goal
  const [missed, setMissed] = useState([]);
  const [before, setBefore] = useState(0); // goals and saves in this cup's earlier matches
  const correct = useRef(0); // in this match
  const dealer = useRef(null);
  const pitch = useRef(null);
  const timingBar = useRef(null);
  const press = useRef(null); // what the space bar does right now
  const askedAt = useRef(0);
  const here = useRef(true);
  const { aim, where, point, reset } = useAim(['aim', 'guard', 'playing'].includes(step), () => press.current?.());

  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);

  // 1 to 4 choose.
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^[1-4]$/.test(e.key) || e.target.tagName === 'INPUT') return;
      e.preventDefault(); // or the number lands in the box that opens
      document.querySelector(`.penales [data-key="${e.key}"]`)?.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const meet = (rival) => {
    setMatch(newMatch(rival));
    setOurs(true);
    setTurn((n) => n + 1);
    setNote(null);
    setMessage(null);
    setCall(null);
    correct.current = 0;
    setStep('rival');
  };

  const begin = (nextKind, items) => {
    dealer.current = makeDealer(nextKind, items);
    setKind(nextKind);
    setMissed([]);
    setBefore(0);
    meet(RIVALS[0]);
  };

  const ask = (nextLevel, nextStep) => {
    setQuestion(dealer.current.deal(nextLevel));
    askedAt.current = performance.now();
    setStep(nextStep);
  };

  // Whether it's right, and how slow it was.
  const grade = (given) => {
    const right = isRight(question, given);
    if (right) correct.current += 1;
    else {
      dealer.current.missed(question);
      if (!missed.some((m) => m.spanish === question.review.spanish)) setMissed([...missed, question.review]);
    }
    return [right, right ? slowness(performance.now() - askedAt.current, question.level) : 1];
  };

  const goOn = async (next) => {
    const who = winner(next);
    setNote(null);
    setMessage(null);
    setClue(null);
    if (who) {
      setCall(say(who === 'us' ? 'won' : 'lost'));
      setMessage(who === 'us' ? '¡GANAMOS!' : 'FINAL');
      if (who === 'us') pitch.current.celebrate();
      setStep('over');
      saveRun(before + handled(next), correct.current);
      return;
    }
    setTurn((n) => n + 1);
    const us = next.us.length === next.them.length;
    setOurs(us);
    const round = next.them.length;
    if (us) {
      const must = winner({ ...next, us: [...next.us, false] }) === 'them';
      setCall(say(round === KICKS ? 'sudden' : must ? 'mustScore' : 'ours'));
      setStep('level');
      return;
    }
    setCall(say(winner({ ...next, them: [...next.them, true] }) === 'them' ? 'mustSave' : 'theirs'));
    setStep('ready');
    await wait(1300);
    if (here.current) ask(next.rival.asks[Math.floor(Math.random() * next.rival.asks.length)], 'guardQuestion');
  };

  // After a play: on to the next one, or first the answer the student missed.
  const settle = async (next, right, text) => {
    if (!right) {
      setNote({ next, text });
      setStep('missed');
      return;
    }
    await wait(1700);
    if (here.current) goOn(next);
  };

  const shoot = async (given) => {
    const [right, slow] = grade(given);
    const { wide } = level;
    reset();
    setBar({ ms: sweepMs(match.rival, right, slow), right, wide });
    setNote({ right });
    setStep('aim');
    const from = performance.now();
    await new Promise((done) => {
      const late = setTimeout(done, LONGEST_AIM_MS);
      press.current = () => {
        if (performance.now() - from < 350) return; // left over from answering
        clearTimeout(late);
        done();
      };
    });
    press.current = null;
    if (!here.current) return;

    const zone = where.current;
    const how = timing(timingBar.current.stop(), greenOf(zone, right, wide));
    const { kind: result, keeper, match: next } = kick(match, { aim: zone, how, right });
    const end = how === 'weak' ? 'weak' : ['post', 'over', 'wide'].includes(result) ? result : null;
    setStep('playing');
    setNote({ how: HOW_IT_WENT[how], name: '…' });
    await pitch.current.runUp(320);
    if (!here.current) return;
    const flying = pitch.current.fly(zone, end, KICK_MS);
    await wait(90);
    if (!here.current) return;
    pitch.current.dive(keeper);
    await flying;
    if (!here.current) return;
    if (result === 'goal') pitch.current.celebrate();
    setMatch(next); // the mark on the board
    const [big, name] = OURS[result];
    setMessage(big);
    setNote({ how: HOW_IT_WENT[how], name });
    setCall(say(how === 'weak' ? 'weak' : result === 'goal' && zone[1] === 1 && zone[0] ? 'topCorner' : result));
    await pitch.current.finish(result, zone, end);
    if (here.current) settle(next, right, right ? '' : result === 'goal' ? '¡Gol! Y ahora ya la sabes.' : 'Con la respuesta correcta, el portero no sabe adónde vas.');
  };

  const save = async (given) => {
    const [right, slow] = grade(given);
    const { rival } = match;
    const shot = theirKick(rival);
    const flight = flightMs(rival, right, slow);
    const ready = clueMs(rival, right, slow);
    const from = performance.now();
    reset();
    setNote({ right });
    setClue({ text: clueFor(shot.zone, rival.twist) });
    setStep('guard');
    let dived = null; // { dive, early }
    let struck = false;
    press.current = () => {
      const at = performance.now() - from;
      if (dived || at < 350) return;
      dived = { dive: where.current, early: !struck && at < ready - EARLY_MS };
      pitch.current.dive(dived.dive, 260);
      if (dived.early) setClue({ text: '¡Muy pronto!' });
    };
    await pitch.current.runUp(ready);
    struck = true;
    if (!here.current) return;
    // A dive before the kick already decided where it goes.
    let played = dived?.early ? guard(match, shot, { ...dived, right }) : null;
    const zone = played ? played.lands : shot.zone;
    const misses = shot.misses && !played;
    if (!played) setClue({ now: true, text: '¡Ya!' });
    await pitch.current.fly(zone, misses ? 'over' : null, flight);
    press.current = null;
    if (!here.current) return;
    played ??= guard(match, shot, { dive: null, ...dived, right });
    const { kind: result, match: next } = played;
    if (result === 'saved' || result === 'tipped') pitch.current.celebrate();
    setMatch(next);
    const [big, name] = THEIRS[result];
    const why = result !== 'goal' ? '' : dived?.early ? 'Saltaste antes del tiro.' : dived ? `Fue ${placeName(zone)}.` : 'No saltaste a tiempo.';
    setStep('playing');
    setClue(null);
    setMessage(big);
    setNote({ how: why, name });
    setCall(say(result === 'goal' ? (dived?.early ? 'early' : 'theirGoal') : result === 'over' ? 'theirMiss' : result === 'saved' ? 'theySaved' : 'tipped'));
    await pitch.current.finish(result, zone, misses ? 'over' : null);
    if (here.current) settle(next, right, [name, why].filter(Boolean).join('. ').replace('!.', '!'));
  };

  if (status !== 'ready') return <Closed status={status} />;

  const { rival } = match;
  const aiming = step === 'aim' || step === 'guard';
  const last = rival === RIVALS.at(-1);
  const won = winner(match) === 'us';

  return (
    <div className="sport penales min-h-screen text-left text-[#2b1608]">
      <style>{SPORT_CSS + CSS}</style>
      {/* The page column is narrower than a wide screen; the color isn't. */}
      <div aria-hidden="true" className="fixed inset-0 bg-[#123524]" />
      <PointsIndicator flash={pointsFlash} />
      <div className="relative z-10 mx-auto max-w-[1280px] px-3 pb-6 pt-3">
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="relative overflow-hidden rounded-2xl border-4 border-[#2b1608]">
            <Link to="/recreo" className="absolute left-2 top-2 z-10 rounded-full bg-[#10324a] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1b4a6b] sm:text-sm">← El Recreo</Link>
            <div className="h-[32vh] min-h-[220px] sm:h-[44vh] lg:h-[min(calc(100vh-112px),620px)]">
              <Pitch ref={pitch} rival={rival.id} ours={ours} message={message} turn={turn} target={aiming ? aim : null} onTarget={aiming ? point : null} />
            </div>
            <div className="h-[72px] border-t-4 border-[#2b1608] bg-[#10324a] px-3 text-white">
              {step === 'aim' ? <TimingBar ref={timingBar} aim={aim} {...bar} /> : (
                <div className={`-mx-3 flex h-full flex-col justify-center px-4 ${clue ? 'bg-amber-300 text-center text-[#2b1608]' : ''}`} aria-live="polite">
                  {clue ? <p className={`m-0 font-black leading-tight ${clue.now ? 'text-4xl' : clue.text.length > 34 ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'}`}>{clue.text}</p> : (
                    <>
                      <p className="m-0 text-sm font-black leading-snug sm:text-base">{call?.es || 'Una tanda de penales, cinco tiros para cada equipo.'}</p>
                      <p lang="en" className="m-0 text-xs text-sky-100">{call ? call.en : 'A penalty shootout, five kicks for each team.'}</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border-4 border-[#2b1608] bg-[#fdf3dc] p-3 sm:p-4">
            {/* On a phone, the choices and the buttons need the room. */}
            {!['setup', 'rival'].includes(step) && <div className={`mb-3 border-b-[3px] border-[#2b1608] pb-2 ${aiming || /question/i.test(step) ? 'max-sm:hidden' : ''}`}><Scoreboard match={match} turn={step === 'over' ? null : ours ? 'us' : 'them'} /></div>}

            {step === 'setup' && <Setup chapters={chapters} onStart={begin} title="Penales">Responde una pregunta, apunta con las flechas y patea a tiempo. Después, ponte los guantes: lee adónde va la pelota y salta. Gana cuatro partidos y la copa es tuya.</Setup>}
            {step === 'rival' && <Rival rival={rival} number={RIVALS.indexOf(rival) + 1} onStart={() => { setCall(say('start')); setStep('level'); }} />}
            {step === 'level' && <LevelMenu kind={kind} onPick={(picked) => { setLevel(picked); ask(picked.level, 'question'); }} />}

            {(step === 'question' || step === 'guardQuestion') && (
              <div>
                <Speed key={question.id} question={question} label={step === 'question' ? 'Velocidad del marcador' : 'Velocidad del tiro'} text={(slow) => (slow < 0.4 ? 'Lenta' : slow < 0.8 ? 'Rápida' : 'Muy rápida')} />
                <Prompt question={question} />
                <Answers question={question} onAnswer={step === 'question' ? shoot : save} />
              </div>
            )}

            {step === 'ready' && <p role="status" className="m-0 py-4 text-center text-xl font-black">Patea {rival.one}. ¡Al arco!</p>}

            {aiming && (
              <div>
                <p role="status" className="m-0 text-xl font-black">{note.right ? '¡Correcto!' : 'No es correcto'}</p>
                <p className="mb-3 mt-0 text-sm leading-snug">
                  {step === 'aim' ? (note.right ? 'Apunta y para el marcador en el verde.' : 'El portero sabe a qué lado vas. Solo entra un tiro perfecto a una esquina.') : 'Lee la pista, apunta y salta cuando pateen.'}
                </p>
                <Controls aim={aim} onAim={point} label={step === 'aim' ? '¡PATEA!' : '¡SALTA!'} onPress={() => press.current?.()} />
                <p className="m-0 mt-2 hidden text-xs sm:block">Flechas (o W, A, S, D) para apuntar y la barra espaciadora para {step === 'aim' ? 'patear' : 'saltar'}.</p>
              </div>
            )}

            {step === 'playing' && (
              <div className="py-2 text-center" role="status">
                <p className="m-0 min-h-5 text-sm font-bold">{capital(note.how || ' ')}</p>
                <p className="m-0 text-3xl font-black leading-tight">{note.name}</p>
              </div>
            )}

            {step === 'missed' && (
              <div role="status">
                <p className="m-0 text-sm">La respuesta correcta:</p>
                <p className="mb-3 mt-1 text-xl font-black leading-snug">{question.review.spanish} <span className="block text-base font-bold">{question.review.english}</span></p>
                <p className="mb-3 mt-0 text-sm font-bold">{note.text}</p>
                <button type="button" autoFocus onClick={() => goOn(note.next)} className="sport-go w-full">Seguir</button>
              </div>
            )}

            {step === 'over' && (
              <MatchOver
                {...run}
                match={match}
                won={won}
                last={last}
                tally={before + handled(match)}
                missed={missed}
                onNext={() => {
                  setBefore(before + handled(match));
                  meet(RIVALS[RIVALS.indexOf(rival) + 1]);
                }}
                onAgain={() => {
                  setBefore(0);
                  meet(won ? RIVALS[0] : rival);
                }}
                onLeave={() => {
                  setMessage(null);
                  setCall(null);
                  setStep('setup');
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
