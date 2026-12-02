import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { listPoolQuestions, getCategoryImages, resolvePoolQuestionImage } from '../utils/questionPool';
import { generateRoomCode, buildQuestionSet } from '../utils/triviaGame';
import { discoverVocabChapters, getWordsForSections, buildVocabQuestionSet } from '../utils/vocabTriviaGenerator';
import QuestionPoolPickerModal from '../admin/shared/QuestionPoolPickerModal';

const DEFAULT_TIME_LIMIT = 20;

// Teacher-hosted only, unlike Impostor — a student can join a room but never
// create one, so "Crear Sala" is gated on role the same way the rest of the
// admin surfaces are, rather than being open to anyone the way Impostor's
// peer-to-peer game deliberately is.
const TriviaLobbyPage = () => {
  const { currentUser, userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const navigate = useNavigate();
  const [mode, setMode] = useState('menu'); // menu | create | join
  const [course, setCourse] = useState(userData?.course || 's2');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [poolEntries, setPoolEntries] = useState([]);
  const [categoryImages, setCategoryImages] = useState({});
  const [categoryRows, setCategoryRows] = useState([{ category: '', count: 5 }]);
  const [handPicked, setHandPicked] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(DEFAULT_TIME_LIMIT);

  // 'cultura' = the original question_pool-backed trivia flow above.
  // 'vocabulario' = a completely separate path that never touches
  // question_pool at all — it reads vocab_bundles live and builds the
  // question set at room-creation time, so editing a word's definition in
  // Vocab Vault is reflected the next time a room is made for that
  // section, with no copy to keep in sync.
  const [sourceMode, setSourceMode] = useState('cultura');
  const [vocabChapters, setVocabChapters] = useState({}); // { [textbook]: [{chapter, bundleId, sections}] }
  const [vocabTextbook, setVocabTextbook] = useState('');
  const [vocabChapter, setVocabChapter] = useState('');
  const [vocabSelectedSections, setVocabSelectedSections] = useState([]);
  const [vocabAvailableWords, setVocabAvailableWords] = useState([]);
  const [vocabQuestionCount, setVocabQuestionCount] = useState(10);

  useEffect(() => {
    if (mode !== 'create' || !isAdmin) return;
    Promise.all([listPoolQuestions(), getCategoryImages(), discoverVocabChapters()])
      .then(([entries, images, chaptersByTextbook]) => {
        setPoolEntries(entries);
        setCategoryImages(images);
        setVocabChapters(chaptersByTextbook);
        const firstTextbook = Object.keys(chaptersByTextbook).sort((a, b) => a.localeCompare(b, 'es'))[0] || '';
        setVocabTextbook((prev) => prev || firstTextbook);
      })
      .catch((err) => console.error('Error loading question pool for trivia setup:', err));
  }, [mode, isAdmin]);

  const categories = useMemo(
    () => [...new Set(poolEntries.map((e) => e.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')),
    [poolEntries]
  );

  const vocabChaptersForTextbook = vocabChapters[vocabTextbook] || [];
  const currentVocabChapter = vocabChaptersForTextbook.find((c) => String(c.chapter) === String(vocabChapter));

  // Adjusted DURING render rather than in a useEffect (React's own
  // recommended pattern for "reset this state when a prop changes") — a
  // textbook change invalidates whatever chapter was picked for the
  // PREVIOUS textbook, so default straight into its first chapter instead
  // of leaving the picker on a chapter that no longer applies.
  const [prevVocabTextbook, setPrevVocabTextbook] = useState(vocabTextbook);
  if (vocabTextbook !== prevVocabTextbook) {
    setPrevVocabTextbook(vocabTextbook);
    const firstChapter = vocabChaptersForTextbook[0];
    setVocabChapter(firstChapter ? String(firstChapter.chapter) : '');
  }

  // Same during-render adjustment for the chapter -> sections reset: a
  // chapter change starts fresh with every one of ITS sections selected
  // (the common case — reviewing a whole chapter before a quiz) rather than
  // carrying over section picks that may not even exist in the new chapter.
  const [prevVocabChapterBundleId, setPrevVocabChapterBundleId] = useState(currentVocabChapter?.bundleId);
  if (currentVocabChapter?.bundleId !== prevVocabChapterBundleId) {
    setPrevVocabChapterBundleId(currentVocabChapter?.bundleId);
    setVocabSelectedSections(currentVocabChapter?.sections || []);
  }

  useEffect(() => {
    if (!currentVocabChapter || vocabSelectedSections.length === 0) {
      setVocabAvailableWords([]);
      return;
    }
    let cancelled = false;
    getWordsForSections(currentVocabChapter.bundleId, vocabSelectedSections)
      .then((words) => { if (!cancelled) setVocabAvailableWords(words); })
      .catch((err) => console.error('Error loading vocab words for Ráfaga:', err));
    return () => { cancelled = true; };
  }, [currentVocabChapter, vocabSelectedSections]);

  const toggleVocabSection = (sec) =>
    setVocabSelectedSections((prev) => (prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec]));

  // Lets the host see exactly what will play BEFORE creating the room — no
  // other way to sanity-check the pull without a student in the room. The
  // room is created with THIS SAME generated list (handleCreateRoom reuses
  // it below), never a fresh draw — what's previewed is what gets played.
  // `vocabReshuffleNonce` only exists so the "🔀 Mezclar de Nuevo" button has
  // something to bump to force a new random draw without touching any of
  // the actual selection inputs.
  const [vocabReshuffleNonce, setVocabReshuffleNonce] = useState(0);
  const [vocabPreviewOpen, setVocabPreviewOpen] = useState(false);
  const vocabPreviewQuestions = useMemo(() => {
    if (vocabAvailableWords.length === 0) return [];
    const count = Number(vocabQuestionCount) || 0;
    if (count <= 0) return [];
    return buildVocabQuestionSet(vocabAvailableWords, count);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocabAvailableWords, vocabQuestionCount, vocabReshuffleNonce]);

  // Approximate running total shown while building the set — the exact
  // count can come in lower once random draws and hand-picks are deduped,
  // so this is "up to", not a guarantee.
  const approxTotal =
    categoryRows.reduce((sum, row) => sum + (Number(row.count) || 0), 0) + handPicked.length;

  const playerName = userData?.firstName
    ? `${userData.firstName} ${userData.lastName}`
    : (currentUser?.email?.split('@')[0] || 'Jugador');

  const addCategoryRow = () => setCategoryRows((prev) => [...prev, { category: '', count: 5 }]);
  const updateCategoryRow = (idx, patch) =>
    setCategoryRows((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  const removeCategoryRow = (idx) => setCategoryRows((prev) => prev.filter((_, i) => i !== idx));

  const handleCreateRoom = async () => {
    if (!currentUser || !isAdmin) return;
    setBusy(true);
    setError('');
    try {
      let questions;
      if (sourceMode === 'vocabulario') {
        if (vocabAvailableWords.length === 0) {
          setError('❌ Selecciona al menos una sección con palabras disponibles.');
          setBusy(false);
          return;
        }
        const count = Number(vocabQuestionCount) || 0;
        if (count <= 0) {
          setError('❌ Elige cuántas preguntas quieres incluir.');
          setBusy(false);
          return;
        }
        const label = `${vocabTextbook} — Cap. ${vocabChapter}`;
        // Reuse the already-generated preview set rather than drawing fresh
        // — whatever the host saw in "Vista Previa" is exactly what plays.
        questions = vocabPreviewQuestions.map((q) => ({ ...q, category: label }));
      } else {
        questions = buildQuestionSet({
          allEntries: poolEntries,
          categoryRows: categoryRows.filter((r) => r.category),
          handPicked,
          categoryImages,
          resolveImage: resolvePoolQuestionImage,
        });

        if (questions.length === 0) {
          setError('❌ Agrega al menos una categoría con preguntas, o elige preguntas específicas.');
          setBusy(false);
          return;
        }
      }

      let code = generateRoomCode();
      let attempts = 0;
      let roomRef = doc(db, 'trivia_rooms', code);
      let roomSnap = await getDoc(roomRef);
      while (roomSnap.exists() && roomSnap.data().gameState !== 'gameover' && attempts < 10) {
        code = generateRoomCode();
        roomRef = doc(db, 'trivia_rooms', code);
        roomSnap = await getDoc(roomRef);
        attempts += 1;
      }
      if (roomSnap.exists() && roomSnap.data().gameState !== 'gameover') {
        setError('❌ Todas las salas están ocupadas ahora mismo. Intenta de nuevo en un momento.');
        setBusy(false);
        return;
      }

      await setDoc(roomRef, {
        hostId: currentUser.uid,
        hostName: playerName,
        course,
        gameState: 'lobby',
        questions,
        currentQuestionIndex: 0,
        questionStartedAt: null,
        timeLimitSeconds: Number(timeLimitSeconds) || DEFAULT_TIME_LIMIT,
        createdAt: new Date().toISOString(),
      });

      await setDoc(doc(db, 'trivia_rooms', code, 'players', currentUser.uid), {
        name: playerName,
        score: 0,
        lastScoredQuestionIndex: -1,
        pointsAwarded: false,
        joinedAt: Date.now(),
      });

      navigate(`/juegos/rafaga/${code}`);
    } catch (err) {
      console.error('Error creating trivia room:', err);
      setError(`❌ No se pudo crear la sala. (${err.code || err.message})`);
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!currentUser || !joinCode.trim()) return;
    setBusy(true);
    setError('');
    try {
      const code = joinCode.trim().toUpperCase();
      const roomRef = doc(db, 'trivia_rooms', code);
      const roomSnap = await getDoc(roomRef);

      if (!roomSnap.exists()) {
        setError('❌ No existe una sala con ese código.');
        setBusy(false);
        return;
      }

      // A student who already has a player doc here (accidentally closed the
      // tab, hit back, lost connection) is reconnecting, not joining fresh —
      // let them straight back in at whatever phase the game is in now,
      // regardless of gameState, and WITHOUT touching their existing player
      // doc (re-writing it, even with merge:true, would reset score to 0
      // since score is an explicit field in that payload). Only a genuinely
      // new player is blocked from joining a room that already started.
      const playerRef = doc(db, 'trivia_rooms', code, 'players', currentUser.uid);
      const playerSnap = await getDoc(playerRef);

      if (!playerSnap.exists()) {
        if (roomSnap.data().gameState !== 'lobby') {
          setError('❌ Esa sala ya empezó a jugar.');
          setBusy(false);
          return;
        }

        await setDoc(playerRef, {
          name: playerName,
          score: 0,
          lastScoredQuestionIndex: -1,
          pointsAwarded: false,
          joinedAt: Date.now(),
        });
      }

      navigate(`/juegos/rafaga/${code}`);
    } catch (err) {
      console.error('Error joining trivia room:', err);
      setError(`❌ No se pudo unir a la sala. (${err.code || err.message})`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 font-sans">
      <div className="max-w-lg w-full">
        <Link to="/recreo" className="text-slate-400 hover:text-white text-sm font-bold flex items-center gap-2 mb-6">
          ← Arcade
        </Link>

        <div className="text-center mb-8">
          <h1 className="text-4xl font-black uppercase tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500">
            Ráfaga
          </h1>
          <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-2">Compite en tiempo real con toda la clase</p>
        </div>

        {mode === 'menu' && (
          <div className="space-y-4">
            {isAdmin && (
              <button
                onClick={() => setMode('create')}
                className="w-full bg-orange-600 hover:bg-orange-500 text-white font-black uppercase tracking-widest py-4 rounded-2xl shadow-lg transition-colors"
              >
                Crear Sala
              </button>
            )}
            <button
              onClick={() => setMode('join')}
              className="w-full bg-slate-800 border-2 border-slate-700 hover:border-indigo-500 text-white font-black uppercase tracking-widest py-4 rounded-2xl transition-colors"
            >
              Unirse a Sala
            </button>
          </div>
        )}

        {mode === 'create' && isAdmin && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Curso</label>
              <div className="flex gap-3">
                <button onClick={() => setCourse('s2')} className={`flex-1 py-2 rounded-lg font-black text-xs uppercase tracking-widest ${course === 's2' ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400'}`}>S2</button>
                <button onClick={() => setCourse('s4')} className={`flex-1 py-2 rounded-lg font-black text-xs uppercase tracking-widest ${course === 's4' ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400'}`}>S4</button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Fuente de Preguntas</label>
              <div className="flex gap-3">
                <button onClick={() => setSourceMode('cultura')} className={`flex-1 py-2 rounded-lg font-black text-xs uppercase tracking-widest ${sourceMode === 'cultura' ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400'}`}>🌎 Cultura</button>
                <button onClick={() => setSourceMode('vocabulario')} className={`flex-1 py-2 rounded-lg font-black text-xs uppercase tracking-widest ${sourceMode === 'vocabulario' ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400'}`}>📖 Vocabulario</button>
              </div>
            </div>

            {sourceMode === 'cultura' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Preguntas por Categoría</label>
                  <div className="space-y-2">
                    {categoryRows.map((row, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          value={row.category}
                          onChange={(e) => updateCategoryRow(idx, { category: e.target.value })}
                          className="flex-1 bg-slate-800 border border-slate-700 rounded-lg p-2 text-xs font-bold text-white"
                        >
                          <option value="">Elige categoría...</option>
                          {categories.map((cat) => (
                            <option key={cat} value={cat}>{cat}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          value={row.count}
                          onChange={(e) => updateCategoryRow(idx, { count: e.target.value })}
                          className="w-16 bg-slate-800 border border-slate-700 rounded-lg p-2 text-xs font-black text-center text-white"
                        />
                        <button onClick={() => removeCategoryRow(idx)} className="text-slate-500 hover:text-rose-400 text-sm px-1">✕</button>
                      </div>
                    ))}
                  </div>
                  <button onClick={addCategoryRow} className="mt-2 text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest">
                    + Agregar Categoría
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest">Preguntas Específicas</label>
                    <button onClick={() => setPickerOpen(true)} className="text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest">
                      🔍 Elegir
                    </button>
                  </div>
                  {handPicked.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Ninguna elegida a mano todavía.</p>
                  ) : (
                    <div className="space-y-1">
                      {handPicked.map((q) => (
                        <div key={q.id} className="flex items-center justify-between bg-slate-800 rounded-lg px-3 py-1.5">
                          <span className="text-xs font-bold truncate">{q.clue}</span>
                          <button onClick={() => setHandPicked((prev) => prev.filter((p) => p.id !== q.id))} className="text-slate-500 hover:text-rose-400 text-xs px-1 shrink-0">✕</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <p className="text-center text-xs font-bold text-slate-400">~{approxTotal} pregunta{approxTotal === 1 ? '' : 's'} en total</p>
              </>
            )}

            {sourceMode === 'vocabulario' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Libro</label>
                  <select
                    value={vocabTextbook}
                    onChange={(e) => setVocabTextbook(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-xs font-bold text-white"
                  >
                    {Object.keys(vocabChapters).sort((a, b) => a.localeCompare(b, 'es')).map((tb) => (
                      <option key={tb} value={tb}>{tb}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Capítulo</label>
                  <select
                    value={vocabChapter}
                    onChange={(e) => setVocabChapter(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-xs font-bold text-white"
                  >
                    {vocabChaptersForTextbook.map((c) => (
                      <option key={c.chapter} value={c.chapter}>Capítulo {c.chapter}</option>
                    ))}
                  </select>
                </div>

                {currentVocabChapter && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest">Secciones</label>
                      <button
                        onClick={() => setVocabSelectedSections(
                          vocabSelectedSections.length === currentVocabChapter.sections.length ? [] : currentVocabChapter.sections
                        )}
                        className="text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest"
                      >
                        {vocabSelectedSections.length === currentVocabChapter.sections.length ? 'Ninguna' : 'Todo el capítulo'}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {currentVocabChapter.sections.map((sec) => (
                        <button
                          key={sec}
                          onClick={() => toggleVocabSection(sec)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black ${vocabSelectedSections.includes(sec) ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}
                        >
                          {sec}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2">
                  <span className="text-xs font-bold text-slate-400">
                    {vocabAvailableWords.length} palabra{vocabAvailableWords.length === 1 ? '' : 's'} disponible{vocabAvailableWords.length === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Cuántas Preguntas</label>
                  <input
                    type="number"
                    min="1"
                    max={vocabAvailableWords.length || undefined}
                    value={vocabQuestionCount}
                    onChange={(e) => setVocabQuestionCount(e.target.value)}
                    className="w-16 bg-slate-800 border border-slate-700 rounded-lg p-2 text-xs font-black text-center text-white"
                  />
                </div>

                {vocabPreviewQuestions.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <button
                        onClick={() => setVocabPreviewOpen((prev) => !prev)}
                        className="text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest"
                      >
                        {vocabPreviewOpen ? '▲ Ocultar' : '👁️ Ver'} Vista Previa ({vocabPreviewQuestions.length})
                      </button>
                      {vocabPreviewOpen && (
                        <button
                          onClick={() => setVocabReshuffleNonce((n) => n + 1)}
                          className="text-[10px] font-black text-indigo-400 hover:text-indigo-300 uppercase tracking-widest"
                        >
                          🔀 Mezclar de Nuevo
                        </button>
                      )}
                    </div>
                    {vocabPreviewOpen && (
                      <div className="max-h-64 overflow-y-auto space-y-1.5 bg-slate-800/50 border border-slate-700 rounded-lg p-2">
                        {vocabPreviewQuestions.map((q, idx) => (
                          <div key={q.id} className="bg-slate-800 rounded-lg px-3 py-2 text-xs">
                            <p className="text-slate-400 font-bold">{idx + 1}. {q.clue}</p>
                            <p className="text-emerald-400 font-black mt-0.5">→ {q.options[q.correctIndex]}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Tiempo por Pregunta (seg)</label>
              <input
                type="number"
                min="5"
                value={timeLimitSeconds}
                onChange={(e) => setTimeLimitSeconds(e.target.value)}
                className="w-16 bg-slate-800 border border-slate-700 rounded-lg p-2 text-xs font-black text-center text-white"
              />
            </div>

            {error && <p className="text-rose-400 text-xs font-bold text-center">{error}</p>}

            <button
              onClick={handleCreateRoom}
              disabled={busy}
              className="w-full bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-3 rounded-lg transition-colors"
            >
              {busy ? 'Creando...' : 'Crear Sala'}
            </button>
            <button onClick={() => setMode('menu')} className="w-full text-slate-500 text-xs font-bold uppercase tracking-widest">Atrás</button>
          </div>
        )}

        {mode === 'join' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Código de Sala</label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="GATO"
                className="w-full bg-slate-800 border border-slate-700 text-white text-center text-2xl font-black tracking-[0.3em] rounded-lg p-3 focus:outline-none focus:border-indigo-500 uppercase"
              />
            </div>

            {error && <p className="text-rose-400 text-xs font-bold text-center">{error}</p>}

            <button
              onClick={handleJoinRoom}
              disabled={busy || !joinCode.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-3 rounded-lg transition-colors"
            >
              {busy ? 'Uniendo...' : 'Unirse'}
            </button>
            <button onClick={() => setMode('menu')} className="w-full text-slate-500 text-xs font-bold uppercase tracking-widest">Atrás</button>
          </div>
        )}
      </div>

      {pickerOpen && (
        <QuestionPoolPickerModal
          onClose={() => setPickerOpen(false)}
          onSelect={(picked) => {
            setHandPicked((prev) => {
              const existingIds = new Set(prev.map((p) => p.id));
              return [...prev, ...picked.filter((p) => !existingIds.has(p.id))];
            });
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default TriviaLobbyPage;
