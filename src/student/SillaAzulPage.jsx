import { useMemo, useState } from 'react';
import { usePasapalabra } from '../components/pasapalabra/usePasapalabra';
import { useCountdown } from '../components/pasapalabra/useCountdown';
import { BigButton, GameOver, PANEL, PasapalabraPage, Wordmark } from '../components/pasapalabra/PasapalabraUI';
import { cluesByLetter, pickTwoLetters, drawTurn, applyTurnResult, CONTAINS_MODE_LETTERS, MISS_LIMIT } from '../utils/pasapalabraGame';

// Matches the real show's own phrasing for each mode, so a student who's
// seen Pasapalabra recognizes the prompt instantly.
const modeLabel = (letter) => (CONTAINS_MODE_LETTERS.has(letter) ? 'Contiene la' : 'Empieza por');

const TURN_SECONDS = 5;
const MIN_CLUES_PER_LETTER = 15;

export default function SillaAzulPage() {
  const { status, clues, saveRun, ...result } = usePasapalabra('silla_azul');
  const byLetter = useMemo(() => cluesByLetter(clues), [clues]);
  const [round, setRound] = useState(0); // two new letters each game
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const letterChoices = useMemo(() => pickTwoLetters(byLetter, MIN_CLUES_PER_LETTER), [byLetter, round]);

  const [phase, setPhase] = useState('pick-letter'); // 'pick-letter' | 'clue' | 'options' | 'gameover'
  const [activeLetter, setActiveLetter] = useState(null);
  const [usedIds, setUsedIds] = useState(new Set());
  const [turn, setTurn] = useState(null); // {clue, options, correctIndex}
  const [selectedIndex, setSelectedIndex] = useState(null); // -1 when time ran out
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [missed, setMissed] = useState([]);

  const startNextTurn = (letter, used, currentScore) => {
    const next = drawTurn(byLetter[letter] || [], used);
    if (!next) {
      // This letter ran out of clues before two misses: a clean win.
      setPhase('gameover');
      saveRun(currentScore);
      return;
    }
    setTurn(next);
    setSelectedIndex(null);
    setPhase('clue');
  };

  const chooseLetter = (letter) => {
    setActiveLetter(letter);
    setUsedIds(new Set());
    setScore(0);
    setMisses(0);
    setMissed([]);
    startNextTurn(letter, new Set(), 0);
  };

  const handleAnswer = (optionIndex) => {
    if (selectedIndex !== null || !turn) return;
    setSelectedIndex(optionIndex);
    const wasCorrect = optionIndex === turn.correctIndex;
    const nextUsed = new Set(usedIds).add(turn.clue.id);
    setUsedIds(nextUsed);
    if (!wasCorrect) setMissed([...missed, turn.clue]);

    const after = applyTurnResult({ score, misses }, wasCorrect);
    setScore(after.score);
    setMisses(after.misses);

    setTimeout(() => {
      if (after.isOver) {
        setPhase('gameover');
        saveRun(after.score);
      } else {
        startNextTurn(activeLetter, nextUsed, after.score);
      }
    }, 1200);
  };

  // Running out of time counts exactly like a wrong tap.
  const [timeLeft, setTimeLeft] = useCountdown(phase === 'options' && selectedIndex === null, () => handleAnswer(-1));

  const optionStyle = (idx) => {
    if (selectedIndex === null) return 'bg-blue-950/60 border-white/20 hover:border-amber-300';
    if (idx === turn.correctIndex) return 'bg-emerald-700 border-emerald-300';
    return idx === selectedIndex ? 'bg-rose-700 border-rose-300' : 'bg-blue-950/60 border-white/20 opacity-60';
  };

  return (
    <PasapalabraPage
      status={status === 'ready' && letterChoices.length < 2 ? 'empty' : status}
      title={<Wordmark small="La Silla" big="Azul" />}
      tagline="Dos fallos y se acabó"
      pointsFlash={result.pointsFlash}
    >
      {phase === 'pick-letter' && (
        <div className="w-full max-w-xl text-center space-y-6">
          <p className="font-bold uppercase tracking-widest text-sm">Elige tu letra</p>
          <div className="flex justify-center gap-6">
            {letterChoices.map((letter) => (
              <button key={letter} onClick={() => chooseLetter(letter)} className="w-28 flex flex-col items-center gap-1.5">
                <span className="w-28 h-28 rounded-2xl bg-amber-400 hover:bg-amber-300 border-4 border-[#0a1a3d] text-5xl font-black shadow-xl transition-all active:scale-95 flex items-center justify-center text-blue-950">
                  {letter}
                </span>
                <span className="text-xs font-black uppercase tracking-widest text-white/80">{modeLabel(letter)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {(phase === 'clue' || phase === 'options') && turn && (
        <div className="w-full max-w-xl space-y-6">
          <div className="flex justify-between items-center text-xs font-black uppercase tracking-widest">
            <span className="text-amber-300">{modeLabel(activeLetter)} {activeLetter}</span>
            <span className="text-emerald-300">✓ {score}</span>
            <span className="text-rose-300">✗ {misses}/{MISS_LIMIT}</span>
          </div>

          <div className={`${PANEL} p-8 text-center min-h-[140px] flex items-center justify-center`}>
            <p className="text-lg font-bold">{turn.clue.clue}</p>
          </div>

          {phase === 'clue' && (
            <BigButton
              className="w-full"
              onClick={() => {
                setTimeLeft(TURN_SECONDS);
                setPhase('options');
              }}
            >
              ¡Listo! Mostrar Opciones
            </BigButton>
          )}

          {phase === 'options' && (
            <>
              <p className={`text-center text-3xl font-black tabular-nums ${timeLeft <= 2 ? 'text-rose-300 animate-pulse' : 'text-amber-300'}`}>{timeLeft}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {turn.options.map((option, idx) => (
                  <button
                    key={option}
                    onClick={() => handleAnswer(idx)}
                    disabled={selectedIndex !== null}
                    className={`${optionStyle(idx)} border-2 text-white font-black uppercase px-4 py-4 rounded-xl shadow-md transition-all`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {selectedIndex !== null && (
                <p className={`text-center font-black uppercase tracking-widest ${selectedIndex === turn.correctIndex ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {selectedIndex === turn.correctIndex ? '¡Correcto!' : `Era "${turn.clue.answer}"`}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {phase === 'gameover' && (
        <GameOver
          {...result}
          score={score}
          missed={missed}
          onAgain={() => {
            setRound(round + 1);
            setPhase('pick-letter');
          }}
        />
      )}
    </PasapalabraPage>
  );
}
