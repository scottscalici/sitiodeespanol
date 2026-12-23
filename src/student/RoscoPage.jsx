import { useMemo, useRef, useState } from 'react';
import { usePasapalabra } from '../components/pasapalabra/usePasapalabra';
import { useCountdown } from '../components/pasapalabra/useCountdown';
import { BigButton, Clock, GameOver, PANEL, PasapalabraPage, Wordmark } from '../components/pasapalabra/PasapalabraUI';
import { ALL_LETTERS, CONTAINS_MODE_LETTERS, cluesByLetter, drawRosco, isRoscoAnswer } from '../utils/pasapalabraGame';

const SECONDS = 300;
const SHOW_RIGHT_MS = 700;
const SHOW_WRONG_MS = 2200;
const RADIUS = 43; // percent of the ring's box

const LETTER_STYLE = {
  right: 'bg-emerald-600 border-emerald-200',
  wrong: 'bg-rose-600 border-rose-200',
  skipped: 'bg-amber-400 border-amber-100 text-blue-950',
  waiting: 'bg-blue-700 border-white/70',
};

const Ring = ({ items, results, skipped, current, children }) => (
  <div className="relative w-full max-w-[400px] aspect-square mx-auto">
    {items.map(({ letter }, i) => {
      const angle = (i / items.length) * 2 * Math.PI - Math.PI / 2;
      const state = results[i] || (skipped.has(i) ? 'skipped' : 'waiting');
      return (
        <span
          key={letter}
          className={`absolute w-[10.5%] aspect-square rounded-full border-2 flex items-center justify-center font-black text-sm sm:text-lg shadow-md -translate-x-1/2 -translate-y-1/2 ${LETTER_STYLE[state]} ${
            i === current ? 'outline-4 outline-white z-10' : ''
          }`}
          style={{ left: `${50 + RADIUS * Math.cos(angle)}%`, top: `${50 + RADIUS * Math.sin(angle)}%` }}
        >
          {letter}
        </span>
      );
    })}
    <div className="absolute inset-[17%] rounded-full bg-blue-950/60 flex flex-col items-center justify-center text-center">{children}</div>
  </div>
);

export default function RoscoPage() {
  const { status, clues, saveRun, ...result } = usePasapalabra('rosco');
  const byLetter = useMemo(() => cluesByLetter(clues), [clues]);
  const ready = ALL_LETTERS.filter((letter) => byLetter[letter]?.length).length >= 20;

  const [phase, setPhase] = useState('intro'); // 'intro' | 'play' | 'over'
  const [items, setItems] = useState([]);
  const [results, setResults] = useState([]); // per letter: 'right' | 'wrong' | undefined
  const [skipped, setSkipped] = useState(new Set());
  const [current, setCurrent] = useState(0);
  const [typed, setTyped] = useState('');
  const [outcome, setOutcome] = useState(null); // 'right' | 'wrong' while an answer is shown
  const inputRef = useRef(null);

  const score = results.filter((r) => r === 'right').length;
  const wrong = results.filter((r) => r === 'wrong').length;

  const finish = () => {
    setPhase('over');
    saveRun(score);
  };
  // The clock waits while an answer is being shown.
  const [left, setLeft] = useCountdown(phase === 'play' && !outcome, finish);

  const start = () => {
    setItems(drawRosco(byLetter));
    setResults([]);
    setSkipped(new Set());
    setCurrent(0);
    setTyped('');
    setOutcome(null);
    setLeft(SECONDS);
    setPhase('play');
  };

  // The next letter around the ring without an answer, or -1.
  const nextOpen = (done) => {
    for (let step = 1; step <= items.length; step++) {
      const i = (current + step) % items.length;
      if (!done[i]) return i;
    }
    return -1;
  };

  const skip = () => {
    if (outcome) return;
    setSkipped(new Set(skipped).add(current));
    setCurrent(nextOpen(results));
    setTyped('');
    inputRef.current?.focus();
  };

  const submit = (e) => {
    e.preventDefault();
    if (outcome || !typed.trim()) return;
    const verdict = isRoscoAnswer(typed, items[current].clue) ? 'right' : 'wrong';
    const done = [...results];
    done[current] = verdict;
    setResults(done);
    setOutcome(verdict);
    setTimeout(() => {
      setOutcome(null);
      setTyped('');
      const next = nextOpen(done);
      if (next >= 0) {
        setCurrent(next);
        return;
      }
      setPhase('over');
      saveRun(done.filter((r) => r === 'right').length);
    }, verdict === 'right' ? SHOW_RIGHT_MS : SHOW_WRONG_MS);
  };

  const item = items[current];

  return (
    <PasapalabraPage
      status={status === 'ready' && !ready ? 'empty' : status}
      title={<Wordmark small="El" big="Rosco" compact={phase === 'play'} />}
      pointsFlash={result.pointsFlash}
    >
      {phase === 'intro' && (
        <div className="w-full max-w-md text-center space-y-5">
          <p className="font-bold">
            Una pista por cada letra y cinco minutos. Escribe la palabra, o di «pasapalabra» para dejarla y volver a ella al final de la vuelta.
          </p>
          <p className="text-sm text-white/90">Los acentos no importan.</p>
          <BigButton className="w-full" onClick={start}>
            Empezar
          </BigButton>
        </div>
      )}

      {phase === 'play' && (
        <div className="w-full max-w-4xl grid md:grid-cols-2 gap-5 items-center">
          <Ring items={items} results={results} skipped={skipped} current={current}>
            <Clock left={left} className="text-3xl sm:text-5xl" />
            <span className="mt-1 text-sm sm:text-base font-black">
              <span className="text-emerald-300">✓ {score}</span> <span className="text-rose-300 ml-2">✗ {wrong}</span>
            </span>
          </Ring>
          <form onSubmit={submit} className="space-y-4">
            <div className={`${PANEL} p-5 text-center min-h-[150px] flex flex-col justify-center`}>
              <p className="text-amber-300 font-black uppercase tracking-widest text-sm mb-2">
                {CONTAINS_MODE_LETTERS.has(item.letter) ? 'Contiene la' : 'Empieza por'} {item.letter}
              </p>
              <p className="text-lg font-bold">{item.clue.clue}</p>
              <p className="text-sm text-white/80 mt-2">
                {item.clue.answer.split(' ').map((word) => `${word.length} letras`).join(' + ')}
              </p>
            </div>
            <input
              ref={inputRef}
              autoFocus
              value={typed}
              onChange={(e) => !outcome && setTyped(e.target.value)}
              placeholder="Escribe la palabra"
              aria-label="Tu respuesta"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="w-full rounded-xl px-4 py-3 text-xl font-bold text-center text-blue-950 bg-white border-4 border-[#0a1a3d] focus:outline-4 focus:outline-amber-300"
            />
            <div role="status" className={`min-h-[28px] text-center text-lg font-black ${outcome === 'right' ? 'text-emerald-300' : 'text-white'}`}>
              {outcome === 'right' && `¡Sí! ${item.clue.answer}`}
              {outcome === 'wrong' && `Era ${item.clue.answer}`}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={skip}
                className="bg-blue-950/70 hover:bg-blue-950 border-2 border-white/40 rounded-2xl font-black uppercase tracking-wide text-sm py-4"
              >
                Pasapalabra
              </button>
              <BigButton type="submit" className="px-2! text-sm">
                Responder
              </BigButton>
            </div>
          </form>
        </div>
      )}

      {phase === 'over' && (
        <GameOver
          {...result}
          score={score}
          total={items.length}
          headline={score === items.length ? '¡Rosco completo!' : undefined}
          missed={items.filter((_, i) => results[i] !== 'right').map((i) => i.clue)}
          onAgain={start}
        />
      )}
    </PasapalabraPage>
  );
}
