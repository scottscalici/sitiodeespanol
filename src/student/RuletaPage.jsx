import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PointsIndicator from '../components/PointsIndicator';
import { useGameRun } from '../components/pasapalabra/useGameRun';
import { FRASES } from '../games/ruleta/frases';
import Rueda from '../games/ruleta/Rueda';
import { FRASES_POR_PARTIDA, GAJOS, LETRAS, PRECIO_VOCAL, VIDAS, VOCALES, board, consonantsLeft, count, isComplete, isSolved, prize, turnTo } from '../games/ruleta/rules';
import Closed from '../games/sports/Closed';
import TopTen from '../games/sports/TopTen';
import useOpen from '../games/useOpen';
import { shuffled } from '../utils/tabu';

const GO = 'min-h-12 rounded-xl bg-[#c1121f] px-6 py-2 text-lg font-black text-white shadow-[0_4px_0_#7a0b13] hover:bg-[#a50f1a] active:translate-y-0.5 active:shadow-[0_2px_0_#7a0b13] disabled:opacity-40';
const PLAIN = 'min-h-12 rounded-xl bg-white px-5 py-2 text-lg font-bold text-stone-900 ring-2 ring-[#5b3a1e] hover:bg-[#fff3d1] disabled:opacity-40';
const POINTS_PER_PHRASE = 5; // right answers, for the points of El Recreo
const SPIN_MS = 3500;

const Frase = ({ frase, dichas }) => (
  <div className="flex flex-wrap justify-center gap-x-5 gap-y-3" role="img" aria-label={`Frase: ${board(frase, dichas).map((w) => w.map((x) => (x.shown ? x.c : ' guion ')).join('')).join(', ')}`}>
    {board(frase, dichas).map((w, i) => (
      <span key={i} className="flex gap-1">
        {w.map((x, k) => (x.letter ? <span key={k} className={`flex h-11 w-8 items-center justify-center rounded text-2xl font-black sm:h-14 sm:w-11 sm:text-4xl ${x.shown ? 'bg-white text-stone-900' : 'bg-[#1f6f63]'}`}>{x.shown ? x.c : ''}</span> : <span key={k} className="flex h-11 items-center text-3xl font-black text-white sm:h-14">{x.c}</span>))}
      </span>
    ))}
  </div>
);

const Menu = ({ onStart }) => {
  const [names, setNames] = useState(['Equipo 1', 'Equipo 2', '']);
  const teams = names.map((n) => n.trim()).filter(Boolean);
  return (
    <div className="mx-auto max-w-4xl text-center">
      <Rueda turn={0} className="mx-auto w-52" />
      <h1 className="text-4xl! font-black! tracking-tight! text-stone-900! mt-2! mb-0!">La Ruleta</h1>
      <p className="mx-auto! mt-2! max-w-xl text-lg">Gira, di una consonante y resuelve la frase. Las vocales cuestan {PRECIO_VOCAL}.</p>
      <div className="mt-6 grid gap-5 text-left sm:grid-cols-2">
        <section className="rounded-2xl bg-white p-5 ring-2 ring-[#5b3a1e]">
          <h2 className="text-2xl! font-black! text-stone-900! m-0!">A solas</h2>
          <p className="mt-1! mb-4!">{FRASES_POR_PARTIDA} frases y {VIDAS} vidas. ¿Cuánto ganas?</p>
          <button type="button" onClick={() => onStart(null)} className={GO}>Jugar</button>
        </section>
        <section className="rounded-2xl bg-white p-5 ring-2 ring-[#5b3a1e]">
          <h2 className="text-2xl! font-black! text-stone-900! m-0!">Por equipos</h2>
          <p className="mt-1! mb-3!">Para una sola pantalla. Los nombres se pueden cambiar.</p>
          <div className="mb-4 grid grid-cols-3 gap-2">
            {names.map((n, i) => <input key={i} aria-label={`Equipo ${i + 1}`} placeholder="(nadie)" value={n} maxLength={14} onChange={(e) => setNames(names.map((x, k) => (k === i ? e.target.value : x)))} className="min-h-11 w-full min-w-0 rounded-lg border-2 border-[#5b3a1e] px-2 font-bold" />)}
          </div>
          <button type="button" disabled={teams.length < 2} onClick={() => onStart(teams)} className={GO}>Jugar</button>
        </section>
      </div>
    </div>
  );
};

export default function RuletaPage() {
  const status = useOpen('ruleta');
  const { saveRun, pointsFlash, ...run } = useGameRun('ruleta');
  const [teams, setTeams] = useState(undefined); // undefined: the menu; null: alone; [names]
  const [deck, setDeck] = useState([]);
  const [n, setN] = useState(0);
  const [dichas, setDichas] = useState([]);
  const [who, setWho] = useState(0);
  const [botes, setBotes] = useState([0]); // this phrase's money, per team
  const [totals, setTotals] = useState([0]);
  const [vidas, setVidas] = useState(VIDAS);
  const [solved, setSolved] = useState(0);
  const [turn, setTurn] = useState(0);
  const [step, setStep] = useState('spin'); // spin | spinning | letter | solve | won | lost | over
  const [value, setValue] = useState(0);
  const [note, setNote] = useState('');
  const [answer, setAnswer] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (status !== 'ready') return <Closed status={status} />;

  const start = (names) => {
    const players = names?.length || 1;
    setTeams(names);
    setDeck(shuffled(FRASES));
    setN(0);
    setDichas([]);
    setWho(0);
    setBotes(Array(players).fill(0));
    setTotals(Array(players).fill(0));
    setVidas(VIDAS);
    setSolved(0);
    setStep('spin');
    setNote(names ? `Empieza ${names[0]}.` : 'Gira la ruleta.');
  };
  const [categoria, frase, pista, significado] = deck[n] || [];
  const alone = teams === null;
  const change = (list, i, v) => list.map((x, k) => (k === i ? v : x));

  // Something went wrong: a life when alone, the turn when in teams.
  const lose = (text) => {
    if (alone) {
      const left = vidas - 1;
      setVidas(left);
      if (left <= 0) {
        setStep('lost');
        setNote(`${text} Te quedaste sin vidas.`);
        saveRun(totals[0], solved * POINTS_PER_PHRASE);
        return;
      }
      setNote(`${text} Pierdes una vida.`);
    } else {
      const next = (who + 1) % teams.length;
      setWho(next);
      setNote(`${text} Le toca a ${teams[next]}.`);
    }
    setStep('spin');
  };
  const win = (bote) => {
    const got = prize(bote);
    setTotals(change(totals, who, totals[who] + got));
    setSolved(solved + 1);
    setDichas(LETRAS);
    setStep('won');
    setNote(`${alone ? '¡Resuelta!' : `¡${teams[who]} la resuelve!`} ${got} pesos más.`);
  };
  const spin = () => {
    const i = Math.floor(Math.random() * GAJOS.length);
    setTurn((t) => turnTo(t, i, Math.random() * 2 - 1));
    setStep('spinning');
    setNote('Girando…');
    timer.current = setTimeout(() => {
      const g = GAJOS[i];
      if (g.que === 'quiebra') {
        setBotes((b) => change(b, who, 0));
        lose('¡Quiebra! Se va el dinero de esta frase.');
      } else if (g.que) lose('Pierde turno.');
      else {
        setValue(g.v);
        setStep('letter');
        setNote(`${g.v} por cada letra. Di una consonante.`);
      }
    }, SPIN_MS);
  };
  const say = (letra) => {
    const vowel = VOCALES.has(letra);
    const times = count(frase, letra);
    const now = [...dichas, letra];
    const bote = botes[who] + (vowel ? -PRECIO_VOCAL : times * value);
    setDichas(now);
    setBotes(change(botes, who, bote));
    if (!times) {
      lose(`No hay ninguna ${letra}.`);
      return;
    }
    if (isComplete(frase, now)) {
      win(bote);
      return;
    }
    setStep('spin');
    setNote(`Hay ${times} ${times === 1 ? letra : `veces la ${letra}`}.${vowel ? '' : ` Ganas ${times * value}.`}`);
  };
  const solve = (e) => {
    e.preventDefault();
    if (isSolved(frase, answer)) win(botes[who]);
    else lose('No es esa la frase.');
    setAnswer('');
  };
  const next = () => {
    if (alone && solved >= FRASES_POR_PARTIDA) {
      setStep('over');
      saveRun(totals[0], solved * POINTS_PER_PHRASE);
      return;
    }
    setN((n + 1) % deck.length);
    setDichas([]);
    setBotes(botes.map(() => 0));
    setStep('spin');
    if (!alone) {
      const starts = (who + 1) % teams.length;
      setWho(starts);
      setNote(`Frase nueva. Empieza ${teams[starts]}.`);
    } else setNote('Frase nueva. Gira la ruleta.');
  };

  const canBuy = step === 'spin' && botes[who] >= PRECIO_VOCAL;
  const left = frase && consonantsLeft(frase, dichas);
  const done = step === 'lost' || step === 'over';

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#f3dca4] px-4 text-left pt-5 pb-16 text-stone-900">
      {pointsFlash && <PointsIndicator {...pointsFlash} />}
      <div className="mx-auto max-w-6xl">
        <Link to="/recreo" className="mb-3 inline-block py-2 font-bold hover:underline">← El Recreo</Link>
        {teams === undefined ? (
          <Menu onStart={start} />
        ) : (
          <>
            <section className="rounded-3xl bg-[#144d44] px-3 py-6 ring-8 ring-[#5b3a1e] sm:px-8">
              <p className="mt-0! mb-4! text-center text-lg text-white"><b>{categoria}.</b> {pista}.</p>
              <Frase frase={frase} dichas={step === 'lost' ? LETRAS : dichas} />
              {(step === 'won' || step === 'lost') && <p lang="en" className="mx-auto! mt-5! mb-0! max-w-2xl text-center text-lg text-[#ffe9a8]">{significado}</p>}
            </section>
            <p role="status" className="my-4! min-h-8 text-center text-xl font-black">{note}</p>

            {done ? (
              <div className="mx-auto max-w-md rounded-2xl bg-white p-6 ring-2 ring-[#5b3a1e]">
                <h2 className="text-3xl! font-black! text-stone-900! m-0!">{totals[0]} pesos</h2>
                <p className="mt-1! mb-4!">{solved} de {FRASES_POR_PARTIDA} frases. Tu récord: {Math.max(run.personalBest, totals[0])}.</p>
                <button type="button" autoFocus onClick={() => start(null)} className={GO}>Otra partida</button>
                <TopTen title="Los más ricos" rows={run.leaderboard} uid={run.uid} />
              </div>
            ) : (
              <div className="grid items-center gap-6 lg:grid-cols-[22rem_1fr]">
                <div className="text-center">
                  <Rueda turn={turn} className="mx-auto w-64 lg:w-full" />
                  {step !== 'won' && <button type="button" disabled={step !== 'spin' || !left} onClick={spin} className={`${GO} mt-2`}>Girar</button>}
                </div>
                <div>
                  <ul className="m-0 mb-4 flex list-none flex-wrap gap-3 p-0">
                    {(teams || ['Tú']).map((name, i) => (
                      <li key={i} className={`min-w-36 flex-1 rounded-xl px-4 py-2 ${i === who ? 'bg-white ring-4 ring-[#c1121f]' : 'bg-white/60'}`}>
                        <b className="block truncate text-lg">{name}</b>
                        <span className="block text-2xl font-black tabular-nums">{totals[i]}</span>
                        <span className="block tabular-nums">En esta frase: {botes[i]}</span>
                      </li>
                    ))}
                    {alone && <li className="min-w-36 flex-1 rounded-xl bg-white/60 px-4 py-2"><b className="block text-lg">Frase {solved + (step === 'won' ? 0 : 1)} de {FRASES_POR_PARTIDA}</b><span className="mt-1 flex gap-1" role="img" aria-label={`${vidas} vidas`}>{Array.from({ length: VIDAS }, (_, i) => <span key={i} className={`h-5 w-5 rounded-full ${i < vidas ? 'bg-[#c1121f]' : 'ring-2 ring-[#c1121f]/50 ring-inset'}`} />)}</span></li>}
                  </ul>
                  {step === 'won' ? (
                    <button type="button" autoFocus onClick={next} className={GO}>{alone && solved >= FRASES_POR_PARTIDA ? 'Ver el resultado' : 'Siguiente frase'}</button>
                  ) : step === 'solve' ? (
                    <form onSubmit={solve} className="flex flex-wrap gap-3">
                      <input autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="La frase completa" autoComplete="off" spellCheck={false} className="min-h-12 min-w-0 flex-1 basis-64 rounded-xl border-2 border-[#5b3a1e] bg-white px-4 text-xl font-bold" />
                      <button type="submit" disabled={!answer.trim()} className={GO}>Es esa</button>
                      <button type="button" onClick={() => setStep('spin')} className={PLAIN}>Mejor no</button>
                    </form>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {LETRAS.map((l) => {
                          const vowel = VOCALES.has(l);
                          const can = !dichas.includes(l) && (vowel ? canBuy : step === 'letter');
                          return <button key={l} type="button" disabled={!can} onClick={() => say(l)} className={`h-11 w-11 rounded-lg text-xl font-black ${dichas.includes(l) ? 'bg-transparent text-stone-500 line-through' : vowel ? 'bg-[#f3a712] text-stone-900' : 'bg-white text-stone-900'} ${can ? 'ring-2 ring-[#5b3a1e] hover:bg-[#fff3d1]' : dichas.includes(l) ? '' : 'opacity-50'}`}>{l}</button>;
                        })}
                      </div>
                      <p className="mt-2! mb-3!">{!left ? 'Ya no quedan consonantes: compra una vocal o resuelve.' : `Con ${PRECIO_VOCAL} en esta frase puedes comprar una vocal (las amarillas) antes de girar.`}</p>
                      <button type="button" disabled={step !== 'spin'} onClick={() => setStep('solve')} className={PLAIN}>Resolver la frase</button>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
