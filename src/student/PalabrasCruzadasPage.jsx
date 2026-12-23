import { useMemo, useState } from 'react';
import { usePasapalabra } from '../components/pasapalabra/usePasapalabra';
import { useCountdown } from '../components/pasapalabra/useCountdown';
import { Clock, GameOver, PANEL, PasapalabraPage, ThemePicker, Wordmark } from '../components/pasapalabra/PasapalabraUI';
import { BOARD_WORDS, cluesByTheme, drawBoard, joinedAnswers, pickThemes, splitClues } from '../utils/pasapalabraGame';

const SECONDS = 120;
const MIN_CLUES = BOARD_WORDS * 2;
const MIX = 'Mezcla';
const SHOW_RIGHT_MS = 700;
const SHOW_WRONG_MS = 2000;

export default function PalabrasCruzadasPage() {
  const { status, clues, saveRun, ...result } = usePasapalabra('palabras_cruzadas');
  const pools = useMemo(() => {
    const all = splitClues(clues);
    return { ...cluesByTheme(all), [MIX]: all };
  }, [clues]);
  const answers = useMemo(() => joinedAnswers(clues), [clues]);
  const [round, setRound] = useState(0); // a new set of themes each game
  const themes = useMemo(() => {
    const { [MIX]: all, ...byTheme } = pools;
    return all.length >= MIN_CLUES ? [...pickThemes(byTheme, MIN_CLUES, 3), MIX] : [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pools, round]);

  const [phase, setPhase] = useState('pick'); // 'pick' | 'play' | 'over'
  const [theme, setTheme] = useState(null);
  const [used, setUsed] = useState(new Set());
  const [board, setBoard] = useState(null);
  const [queue, setQueue] = useState([]); // this board's clues still to solve; the first one is on screen
  const [selected, setSelected] = useState([]); // up to one beginning and one ending
  const [outcome, setOutcome] = useState(null); // 'right' | 'wrong' while an answer is shown
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState([]);

  const finish = () => {
    setPhase('over');
    saveRun(score);
  };
  const [left, setLeft] = useCountdown(phase === 'play', finish);

  const deal = (name, usedIds) => {
    let next = drawBoard(pools[name], usedIds, answers);
    let seen = usedIds;
    if (next.clues.length < 2) {
      // The theme ran out: shuffle it again.
      seen = new Set();
      next = drawBoard(pools[name], seen, answers);
    }
    setUsed(new Set([...seen, ...next.clues.map((c) => c.id)]));
    setBoard(next);
    setQueue(next.clues);
  };

  const start = (name) => {
    setTheme(name);
    deal(name, new Set());
    setSelected([]);
    setOutcome(null);
    setScore(0);
    setMissed([]);
    setLeft(SECONDS);
    setPhase('play');
  };

  const current = queue[0];

  const tap = (tile) => {
    if (outcome) return;
    if (selected.some((t) => t.id === tile.id)) {
      setSelected(selected.filter((t) => t.id !== tile.id));
      return;
    }
    const pair = [...selected.filter((t) => t.isStart !== tile.isStart), tile];
    setSelected(pair);
    if (pair.length < 2) return;
    const right = pair.every((t) => t.clueId === current.id);
    setOutcome(right ? 'right' : 'wrong');
    if (right) setScore(score + 1);
    else setMissed([...missed, current]);
    setTimeout(() => {
      setSelected([]);
      setOutcome(null);
      if (queue.length > 1) setQueue(queue.slice(1));
      else deal(theme, used);
    }, right ? SHOW_RIGHT_MS : SHOW_WRONG_MS);
  };

  const tileStyle = (tile) => {
    if (!queue.some((c) => c.id === tile.clueId)) return 'invisible';
    const isSelected = selected.some((t) => t.id === tile.id);
    if (outcome && tile.clueId === current.id) return 'bg-emerald-600 border-emerald-300 text-white';
    if (outcome && isSelected) return 'bg-rose-700 border-rose-300 text-white';
    if (isSelected) return 'bg-amber-400 border-white text-blue-950';
    return 'bg-white border-[#0a1a3d] text-blue-950 hover:bg-sky-100';
  };

  return (
    <PasapalabraPage
      status={status === 'ready' && themes.length === 0 ? 'empty' : status}
      title={<Wordmark small="Palabras" big="Cruzadas" compact={phase === 'play'} />}
      pointsFlash={result.pointsFlash}
    >
      {phase === 'pick' && (
        <ThemePicker themes={themes} onPick={start} rules="Tienes dos minutos. Lee la pista y toca las dos mitades de la palabra." />
      )}

      {phase === 'play' && (
        <div className="w-full max-w-2xl space-y-4">
          <div className="flex justify-between items-center text-sm font-black uppercase tracking-widest">
            <span>{theme}</span>
            <Clock left={left} className="text-3xl" />
            <span className="text-emerald-300">✓ {score}</span>
          </div>
          <div className={`${PANEL} p-5 min-h-[110px] flex flex-col items-center justify-center text-center`}>
            <p className="text-lg font-bold">{current.clue}</p>
            {outcome && <p className="font-black text-amber-300 mt-2">{current.answer}</p>}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3">
            {board.tiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => tap(tile)}
                aria-pressed={selected.some((t) => t.id === tile.id)}
                className={`${tileStyle(tile)} border-[3px] rounded-xl px-1 py-4 font-black text-xs sm:text-base break-words transition-colors`}
              >
                {tile.isStart ? `${tile.text}-` : `-${tile.text}`}
              </button>
            ))}
          </div>
          {queue.length > 1 && (
            <button
              type="button"
              onClick={() => {
                if (outcome) return;
                setSelected([]);
                setQueue([...queue.slice(1), current]);
              }}
              className="block mx-auto text-sm font-black uppercase tracking-widest underline underline-offset-4 py-2 px-4"
            >
              Pasar a otra pista
            </button>
          )}
        </div>
      )}

      {phase === 'over' && (
        <GameOver
          {...result}
          score={score}
          missed={missed}
          headline="Palabras unidas"
          onAgain={() => {
            setRound(round + 1);
            setPhase('pick');
          }}
        />
      )}
    </PasapalabraPage>
  );
}
