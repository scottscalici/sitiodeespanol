import { useMemo, useState } from 'react';
import { usePasapalabra } from '../components/pasapalabra/usePasapalabra';
import { useCountdown } from '../components/pasapalabra/useCountdown';
import { Clock, GameOver, PANEL, PasapalabraPage, ThemePicker, Wordmark } from '../components/pasapalabra/PasapalabraUI';
import { cluesByTheme, dealFour, pickThemes, replaceAnswer } from '../utils/pasapalabraGame';

const SECONDS = 60;
const MIN_CLUES = 20;
// A wrong tap also costs time, so tapping at random doesn't pay.
const WRONG_COST_SECONDS = 3;
const SHOW_RIGHT_MS = 700;
const SHOW_WRONG_MS = 1500;

export default function UnaDeCuatroPage() {
  const { status, clues, saveRun, ...result } = usePasapalabra('una_de_cuatro');
  const byTheme = useMemo(() => cluesByTheme(clues), [clues]);
  const [round, setRound] = useState(0); // a new set of themes each game
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const themes = useMemo(() => pickThemes(byTheme, MIN_CLUES), [byTheme, round]);

  const [phase, setPhase] = useState('pick'); // 'pick' | 'play' | 'over'
  const [theme, setTheme] = useState(null);
  const [used, setUsed] = useState(new Set());
  const [turn, setTurn] = useState(null);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState([]);

  const finish = () => {
    setPhase('over');
    saveRun(score);
  };
  const [left, setLeft] = useCountdown(phase === 'play', finish);

  const start = (name) => {
    setTheme(name);
    setUsed(new Set());
    setTurn(dealFour(byTheme[name]));
    setPicked(null);
    setScore(0);
    setMissed([]);
    setLeft(SECONDS);
    setPhase('play');
  };

  const clue = turn?.board[turn.correctIndex];

  const answer = (idx) => {
    if (picked !== null) return;
    const right = idx === turn.correctIndex;
    const nextUsed = new Set(used).add(clue.id);
    setPicked(idx);
    setUsed(nextUsed);
    if (right) {
      setScore(score + 1);
    } else {
      setMissed([...missed, clue]);
      setLeft((s) => Math.max(1, s - WRONG_COST_SECONDS));
    }
    setTimeout(() => {
      setTurn(replaceAnswer(turn, byTheme[theme], nextUsed));
      setPicked(null);
    }, right ? SHOW_RIGHT_MS : SHOW_WRONG_MS);
  };

  const style = (idx) => {
    if (picked === null) return 'bg-blue-950/60 border-white/20 hover:border-amber-300';
    if (idx === turn.correctIndex) return 'bg-emerald-700 border-emerald-300';
    return idx === picked ? 'bg-rose-700 border-rose-300' : 'bg-blue-950/60 border-white/20 opacity-60';
  };

  return (
    <PasapalabraPage
      status={status === 'ready' && themes.length === 0 ? 'empty' : status}
      title={<Wordmark small="Una de" big="Cuatro" compact={phase === 'play'} />}
      pointsFlash={result.pointsFlash}
    >
      {phase === 'pick' && (
        <ThemePicker
          themes={themes}
          onPick={start}
          rules={`Tienes un minuto. Lee la pista y elige una de las cuatro palabras. Después, solo cambia la respuesta correcta. Un error te quita ${WRONG_COST_SECONDS} segundos.`}
        />
      )}

      {phase === 'play' && (
        <div className="w-full max-w-xl space-y-5">
          <style>{'@media (prefers-reduced-motion: no-preference) { .cuatro-word { animation: cuatro-word .3s ease-out; } } @keyframes cuatro-word { from { opacity: 0; transform: translateY(-10px); } }'}</style>
          <div className="flex justify-between items-center text-sm font-black uppercase tracking-widest">
            <span>{theme}</span>
            <Clock left={left} className="text-3xl" />
            <span className="text-emerald-300">✓ {score}</span>
          </div>
          <div className={`${PANEL} p-6 min-h-[130px] flex items-center justify-center text-center`}>
            <p className="text-lg font-bold">{clue.clue}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {turn.board.map(({ id, answer: word }, idx) => (
              <button
                key={id}
                type="button"
                onClick={() => answer(idx)}
                disabled={picked !== null}
                className={`${style(idx)} border-2 text-white font-black uppercase px-4 py-4 rounded-xl shadow-md transition-colors`}
              >
                <span className="cuatro-word inline-block">{word}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'over' && (
        <GameOver
          {...result}
          score={score}
          missed={missed}
          onAgain={() => {
            setRound(round + 1);
            setPhase('pick');
          }}
        />
      )}
    </PasapalabraPage>
  );
}
