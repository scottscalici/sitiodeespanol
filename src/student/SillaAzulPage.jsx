import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection } from '../utils/firestoreCache';
import PointsIndicator from '../components/PointsIndicator';
import { awardPoints } from '../utils/pointsHelper';
import {
  cluesByLetter,
  pickTwoLetters,
  drawTurn,
  applyTurnResult,
  CONTAINS_MODE_LETTERS,
  MISS_LIMIT,
} from '../utils/pasapalabraGame';

// Matches the real show's own phrasing for each mode, so a student who's
// seen Pasapalabra recognizes the prompt instantly.
const modeLabel = (letter) => (CONTAINS_MODE_LETTERS.has(letter) ? 'Contiene la' : 'Empieza por');

const TURN_SECONDS = 5;
const POINTS_PER_CORRECT = 2;
const MIN_CLUES_PER_LETTER = 15;

// phase: 'loading' | 'hidden' | 'not-enough' | 'pick-letter' | 'clue' | 'options' | 'gameover'
const SillaAzulPage = () => {
  const { currentUser, userData } = useAuth();
  const [phase, setPhase] = useState('loading');
  const [byLetter, setByLetter] = useState({});
  const [letterChoices, setLetterChoices] = useState([]);
  const [activeLetter, setActiveLetter] = useState(null);

  const [usedIds, setUsedIds] = useState(new Set());
  const [turn, setTurn] = useState(null); // {clue, options, correctIndex}
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [lastOutcome, setLastOutcome] = useState(null); // 'correct' | 'wrong' | null

  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS);
  const timerRef = useRef(null);

  const [personalBest, setPersonalBest] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const [pointsFlash, setPointsFlash] = useState(null);

  useEffect(() => {
    const loadGame = async () => {
      try {
        // Lets Scott hide the whole game from students (while the clue bank
        // is still thin) without touching code — see config/pasapalabra.
        // Admins always bypass this so testing never needs it flipped on.
        const visSnap = await getDoc(doc(db, 'config', 'pasapalabra'));
        const visible = visSnap.exists() ? visSnap.data().sillaAzulVisible !== false : true;
        if (!visible && userData?.role !== 'admin') {
          setPhase('hidden');
          return;
        }
        const clues = await getCachedCollection('pasapalabra_clues');
        const grouped = cluesByLetter(clues);
        setByLetter(grouped);
        const letters = pickTwoLetters(grouped, MIN_CLUES_PER_LETTER);
        if (letters.length < 2) {
          setPhase('not-enough');
        } else {
          setLetterChoices(letters);
          setPhase('pick-letter');
        }
      } catch (err) {
        console.error('Error loading Pasapalabra clue bank:', err);
      }
    };
    loadGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Declared before anything that calls it (startNextTurn, handleAnswer) —
  // all plain functions here are const arrow functions, not hoisted
  // function declarations, so each has to appear after everything it calls.
  const finishRun = async (finalScore = score) => {
    setPhase('gameover');
    if (!currentUser) return;
    try {
      const pointsEarned = finalScore * POINTS_PER_CORRECT;
      if (pointsEarned > 0) {
        await awardPoints(currentUser.uid, pointsEarned);
        setPointsFlash({ amount: pointsEarned });
      }

      const scoreRef = doc(db, 'pasapalabra_scores', `silla_azul_${currentUser.uid}`);
      const existing = await getDoc(scoreRef);
      const prevBest = existing.exists() ? (existing.data().personalBest || 0) : 0;
      const newBest = Math.max(prevBest, finalScore);
      setPersonalBest(newBest);
      await setDoc(scoreRef, {
        game: 'silla_azul',
        uid: currentUser.uid,
        name: userData?.firstName ? `${userData.firstName} ${userData.lastName}` : 'Jugador',
        personalBest: newBest,
        lastPlayedAt: new Date().toISOString(),
      }, { merge: true });

      // Small collection (one doc per student who's played) — fetched and
      // sorted client-side rather than a Firestore orderBy query, so this
      // never needs a composite index as the game field is added to later.
      const allScores = await getCachedCollection('pasapalabra_scores', { force: true });
      const top = allScores
        .filter((s) => s.game === 'silla_azul')
        .sort((a, b) => (b.personalBest || 0) - (a.personalBest || 0))
        .slice(0, 10);
      setLeaderboard(top);
    } catch (err) {
      console.error('Error saving Silla Azul score:', err);
    }
  };

  const startNextTurn = (letter, used) => {
    const result = drawTurn(byLetter[letter] || [], used);
    if (!result) {
      // Pool for this letter ran dry before two misses — end the run as a
      // clean win rather than crashing on a missing next clue.
      finishRun();
      return;
    }
    setTurn(result);
    setSelectedIndex(null);
    setLastOutcome(null);
    setPhase('clue');
  };

  const chooseLetter = (letter) => {
    setActiveLetter(letter);
    setUsedIds(new Set());
    setScore(0);
    setMisses(0);
    startNextTurn(letter, new Set());
  };

  const revealOptions = () => {
    setTimeLeft(TURN_SECONDS);
    setPhase('options');
  };

  const handleAnswer = (optionIndex) => {
    if (selectedIndex !== null || !turn) return;
    setSelectedIndex(optionIndex ?? -1);
    const wasCorrect = optionIndex === turn.correctIndex;
    setLastOutcome(wasCorrect ? 'correct' : 'wrong');

    const nextUsed = new Set(usedIds);
    nextUsed.add(turn.clue.id);
    setUsedIds(nextUsed);

    const result = applyTurnResult({ score, misses }, wasCorrect);
    setScore(result.score);
    setMisses(result.misses);

    setTimeout(() => {
      if (result.isOver) {
        finishRun(result.score);
      } else {
        startNextTurn(activeLetter, nextUsed);
      }
    }, 1200);
  };

  // Countdown only runs while options are showing and nothing's been
  // answered yet — a timeout is reported exactly like a wrong tap. Same
  // "effect transitions game state on expiry" idiom as TriviaRoomPage.jsx's
  // own host-side countdown.
  useEffect(() => {
    if (phase !== 'options' || selectedIndex !== null) return;
    if (timeLeft <= 0) {
      handleAnswer(null);
      return;
    }
    timerRef.current = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timeLeft, selectedIndex]);

  const playAgain = () => {
    const letters = pickTwoLetters(byLetter, MIN_CLUES_PER_LETTER);
    setLetterChoices(letters.length === 2 ? letters : letterChoices);
    setPhase('pick-letter');
  };

  if (phase === 'loading') {
    return <div className="min-h-screen bg-slate-900 flex items-center justify-center text-sky-400 font-black italic tracking-widest">CARGANDO SILLA AZUL...</div>;
  }

  if (phase === 'hidden') {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-4 text-center gap-6">
        <span className="text-7xl">🪑</span>
        <p className="text-slate-400 font-bold uppercase tracking-widest max-w-sm">Este juego todavía no está disponible. ¡Vuelve pronto!</p>
        <Link to="/recreo" className="bg-slate-800 border border-slate-700 px-4 py-2 rounded-full font-bold text-xs text-white hover:bg-slate-700 transition-colors">
          ← Volver al Arcade
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4 flex flex-col items-center">
      <PointsIndicator flash={pointsFlash} />

      <div className="w-full max-w-xl flex justify-between items-center mb-8">
        <Link to="/recreo" className="bg-slate-800 border border-slate-700 px-4 py-2 rounded-full font-bold text-xs text-white hover:bg-slate-700 transition-colors">
          ← Volver al Arcade
        </Link>
      </div>

      <div className="text-center mb-8">
        <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-blue-600">LA SILLA AZUL</h1>
        <p className="text-slate-500 text-[10px] font-black tracking-widest uppercase mt-2">Dos fallos y se acabó</p>
      </div>

      {phase === 'not-enough' && (
        <div className="text-slate-400 font-bold mt-12 uppercase tracking-widest text-center max-w-sm">
          Todavía no hay suficientes letras con pistas para jugar. Vuelve pronto.
        </div>
      )}

      {phase === 'pick-letter' && (
        <div className="w-full max-w-xl text-center space-y-6">
          <p className="text-slate-300 font-bold uppercase tracking-widest text-sm">Elige tu letra</p>
          <div className="flex justify-center gap-6">
            {letterChoices.map((letter) => (
              <button
                key={letter}
                onClick={() => chooseLetter(letter)}
                className="w-28 flex flex-col items-center gap-1.5"
              >
                <span className="w-28 h-28 rounded-2xl bg-blue-600 hover:bg-blue-500 border-4 border-blue-400 text-5xl font-black shadow-xl transition-all active:scale-95 flex items-center justify-center">
                  {letter}
                </span>
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">{modeLabel(letter)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {(phase === 'clue' || phase === 'options') && turn && (
        <div className="w-full max-w-xl space-y-6">
          <div className="flex justify-between items-center text-xs font-black uppercase tracking-widest">
            <span className="text-blue-400">{modeLabel(activeLetter)} {activeLetter}</span>
            <span className="text-emerald-400">✓ {score}</span>
            <span className="text-rose-400">✗ {misses}/{MISS_LIMIT}</span>
          </div>

          <div className="bg-slate-800 border-2 border-slate-700 rounded-2xl p-8 text-center min-h-[140px] flex items-center justify-center">
            <p className="text-lg font-bold text-slate-100">{turn.clue.clue}</p>
          </div>

          {phase === 'clue' && (
            <button
              onClick={revealOptions}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest py-4 rounded-2xl shadow-lg active:scale-95 transition-all"
            >
              ¡Listo! Mostrar Opciones
            </button>
          )}

          {phase === 'options' && (
            <>
              <div className="text-center">
                <span className={`text-3xl font-black tabular-nums ${timeLeft <= 2 ? 'text-rose-400 animate-pulse' : 'text-blue-400'}`}>{timeLeft}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {turn.options.map((opt, idx) => {
                  const isPicked = selectedIndex === idx;
                  const isCorrectOption = idx === turn.correctIndex;
                  const showResult = selectedIndex !== null;
                  let style = 'bg-slate-800 border-2 border-slate-700 hover:border-blue-500';
                  if (showResult && isCorrectOption) style = 'bg-emerald-700 border-2 border-emerald-400';
                  else if (showResult && isPicked) style = 'bg-rose-700 border-2 border-rose-400';
                  return (
                    <button
                      key={idx}
                      onClick={() => handleAnswer(idx)}
                      disabled={showResult}
                      className={`${style} text-white font-black uppercase px-4 py-4 rounded-xl shadow-md transition-all disabled:opacity-80`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {lastOutcome && (
                <p className={`text-center font-black uppercase tracking-widest ${lastOutcome === 'correct' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {lastOutcome === 'correct' ? '¡Correcto! 🎉' : `Era "${turn.clue.answer}"`}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {phase === 'gameover' && (
        <div className="w-full max-w-xl space-y-6 text-center">
          <div className="bg-blue-500/10 border-2 border-blue-500 p-8 rounded-3xl">
            <div className="text-3xl mb-2">🪑</div>
            <p className="text-slate-300 font-bold uppercase tracking-widest mb-1">Respuestas correctas</p>
            <p className="text-5xl font-black text-blue-400 mb-4">{score}</p>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Tu mejor marca: {personalBest}</p>
          </div>

          {leaderboard.length > 0 && (
            <div className="bg-slate-800 border border-slate-700 rounded-2xl p-5 text-left">
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-3 text-center">🏆 Mejores de Siempre</p>
              <div className="space-y-1.5">
                {leaderboard.map((s, idx) => (
                  <div key={s.uid} className={`flex justify-between items-center rounded-lg px-3 py-1.5 ${s.uid === currentUser?.uid ? 'bg-blue-500/20 border border-blue-500/40' : ''}`}>
                    <span className="text-sm font-bold">#{idx + 1} {s.name}</span>
                    <span className="text-sm font-black text-blue-400">{s.personalBest}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={playAgain}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest py-4 rounded-2xl shadow-lg active:scale-95 transition-all"
          >
            🔄 Jugar de Nuevo
          </button>
        </div>
      )}
    </div>
  );
};

export default SillaAzulPage;
