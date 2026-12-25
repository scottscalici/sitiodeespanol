import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PointsIndicator from '../components/PointsIndicator';
import { useGameRun } from '../components/pasapalabra/useGameRun';
import Camino from '../games/chasqui/Camino';
import { FRASES, REGLAS } from '../games/chasqui/frases';
import Closed from '../games/sports/Closed';
import TopTen from '../games/sports/TopTen';
import useOpen from '../games/useOpen';
import { shuffled } from '../utils/tabu';

const LIVES = 3;
const GO = 'min-h-12 rounded-xl bg-[#c1121f] px-6 py-2 text-lg font-black text-white hover:bg-[#a50f1a]';
// How long there is to read and choose: less and less, but never less than reading takes.
const timeFor = (passed) => Math.max(3600, 7000 - passed * 130);
const full = ([a, w, b]) => [a, w, b].filter(Boolean).join(' ');

export default function ChasquiPage() {
  const status = useOpen('chasqui');
  const { saveRun, pointsFlash, ...run } = useGameRun('chasqui');
  const [step, setStep] = useState('menu'); // menu | run | passed | missed | over
  const [deck, setDeck] = useState([]);
  const [n, setN] = useState(0);
  const [lane, setLane] = useState(0); // -1 por, 0 nowhere yet, 1 para
  const [passed, setPassed] = useState(0);
  const [missed, setMissed] = useState([]);
  const road = useRef(null);
  const laneNow = useRef(0);
  const ran = useRef(0);
  const frase = deck[n % (deck.length || 1)];
  const ok = frase?.[1].toLowerCase() === 'por' ? -1 : 1;

  const start = () => {
    setDeck(shuffled(FRASES));
    setN(0);
    setPassed(0);
    setMissed([]);
    laneNow.current = 0;
    setLane(0);
    setStep('run');
  };
  const go = useCallback((to) => {
    laneNow.current = to;
    setLane(to);
  }, []);
  const next = useCallback(() => {
    laneNow.current = 0;
    setLane(0);
    setN((x) => x + 1);
    setStep('run');
  }, []);

  const arrive = useRef(null);
  useEffect(() => {
    arrive.current = () => {
      if (laneNow.current === ok) {
        setPassed(passed + 1);
        setStep('passed');
        return;
      }
      const all = [...missed, frase];
      setMissed(all);
      setStep('missed');
      if (all.length >= LIVES) saveRun(passed);
    };
  });
  useEffect(() => {
    if (step !== 'run') return undefined;
    const ms = timeFor(passed);
    let id = 0;
    let from = 0;
    let last = 0;
    const tick = (t) => {
      from ||= t;
      // A tab left in the background doesn't run on without its player.
      if (last && t - last > 400) from += t - last;
      ran.current += last ? Math.min(t - last, 400) / 2600 : 0;
      last = t;
      const z = 1 - (t - from) / ms;
      road.current?.draw(Math.max(0, z), ran.current);
      if (z <= 0) arrive.current();
      else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
    // `passed` only changes between runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, n]);
  useEffect(() => {
    if (step !== 'passed') return undefined;
    const t = setTimeout(next, 650);
    return () => clearTimeout(t);
  }, [step, next]);
  useEffect(() => {
    if (step !== 'run') return undefined;
    const key = (e) => {
      const to = ['ArrowLeft', 'a', 'A'].includes(e.key) ? -1 : ['ArrowRight', 'd', 'D'].includes(e.key) ? 1 : 0;
      if (!to) return;
      e.preventDefault();
      go(to);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [step, go]);

  if (status !== 'ready') return <Closed status={status} />;
  const lives = LIVES - missed.length;
  const marks = step === 'missed' || step === 'passed' ? (ok === -1 ? ['good', 'bad'] : ['bad', 'good']) : [];

  return (
    <div className="fixed inset-0 flex flex-col bg-[#7da453] text-left text-stone-900">
      {pointsFlash && <PointsIndicator {...pointsFlash} />}
      <header className="flex items-center gap-4 bg-[#4b2a14] px-4 py-2 text-white">
        <Link to="/recreo" className="flex min-h-11 items-center font-bold hover:underline">← El Recreo</Link>
        {step !== 'menu' && (
          <>
            <span className="ml-auto text-lg font-black tabular-nums">{passed} {passed === 1 ? 'puerta' : 'puertas'}</span>
            <span role="img" aria-label={`${lives} vidas`} className="flex gap-1">{Array.from({ length: LIVES }, (_, i) => <span key={i} className={`h-5 w-5 rounded-full ${i < lives ? 'bg-[#f3a712]' : 'ring-2 ring-[#f3a712]/60 ring-inset'}`} />)}</span>
          </>
        )}
      </header>
      {frase && step !== 'menu' && step !== 'over' && (
        <p className="m-0! bg-[#fff4d6] px-4 py-4 text-center text-2xl font-black text-stone-900 sm:text-4xl">
          {frase[0]} <span className={`mx-1 inline-block min-w-24 border-b-4 border-[#c1121f] text-[#c1121f] ${marks.length ? '' : 'text-transparent'}`}>{marks.length ? frase[1] : '…'}</span> {frase[2]}
        </p>
      )}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Camino ref={road} lane={lane} moving={step === 'run' || step === 'passed'} marks={marks} words={['por', 'para']} hit={step === 'missed'} />
        {step === 'run' && [[-1, 'por'], [1, 'para']].map(([to, word]) => <button key={to} type="button" aria-label={`Ir a ${word}`} aria-pressed={lane === to} onPointerDown={() => go(to)} onClick={() => go(to)} className={`absolute inset-y-0 w-1/2 cursor-pointer bg-transparent ${to < 0 ? 'left-0' : 'right-0'}`} />)}
        {(step === 'menu' || step === 'missed' || step === 'over') && (
          <div className="absolute inset-0 flex items-start justify-center overflow-y-auto bg-black/25 p-4 sm:items-center">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              {step === 'menu' && (
                <>
                  <h1 className="text-3xl! font-black! tracking-tight! text-stone-900! m-0!">El Chasqui</h1>
                  <p className="mt-2! mb-3! text-lg">Los chasquis llevaban los mensajes del Imperio inca corriendo por las montañas. Tu mensaje tiene un hueco: ¿por o para? Pasa por la puerta correcta.</p>
                  <p className="mb-4!">Usa las flechas ← → o toca un lado del camino. Tienes tres vidas.</p>
                  <button type="button" autoFocus onClick={start} className={GO}>¡A correr!</button>
                </>
              )}
              {step === 'missed' && (
                <div role="alert">
                  <h2 className="text-2xl! font-black! text-stone-900! m-0!">{full(frase)}</h2>
                  <p lang="en" className="mt-2! mb-4! text-lg">{REGLAS[frase[3]]}{lane === 0 ? ' (Pick a side before the gates!)' : ''}</p>
                  <button type="button" autoFocus onClick={() => (lives > 0 ? next() : setStep('over'))} className={GO}>{lives > 0 ? 'Seguir corriendo' : 'Ver el resultado'}</button>
                </div>
              )}
              {step === 'over' && (
                <>
                  <h2 className="text-3xl! font-black! text-stone-900! m-0!">Pasaste {passed} {passed === 1 ? 'puerta' : 'puertas'}</h2>
                  <p className="mt-1! mb-3!">Tu récord: {Math.max(run.personalBest, passed)}.</p>
                  <h3 className="text-base! font-black! text-stone-900! mb-1!">Para repasar</h3>
                  <ul className="mt-0 mb-4 list-none space-y-2 p-0">{missed.map((f) => <li key={full(f)}><b>{full(f)}</b><span lang="en" className="block text-sm">{REGLAS[f[3]]}</span></li>)}</ul>
                  <button type="button" autoFocus onClick={start} className={GO}>Correr otra vez</button>
                  <TopTen title="Los más rápidos" rows={run.leaderboard} uid={run.uid} />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
