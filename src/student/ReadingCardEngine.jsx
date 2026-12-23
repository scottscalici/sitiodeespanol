import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { doc, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { awardPoints, isAdminPreview } from '../utils/pointsHelper';
import { QUESTION_TYPES, getItemCount } from '../shared/questionTypes';
import { Library, Lanterns } from '../components/scenes/Library';

// Whether a question's saved state holds a complete answer, right or wrong.
// `first` is the state it opened with: an ordering question always has some
// order, so it only counts once the student has moved something.
const isAnswered = (state, first) => {
  if (!state) return false;
  if (state.order) return !!first?.order && state.order.join() !== first.order.join();
  const filled = (v) => v !== null && v !== undefined && String(v).trim() !== '';
  const value = state.selections ?? state.values ?? state.assignments ?? state.selectedIdx ?? state.selected ?? state.value ?? state.text ?? state.x;
  return Array.isArray(value) ? value.length > 0 && value.every(filled) : filled(value);
};

// A reading card: a passage (text, optional images/audio) that stays
// pinned beside its comprehension questions, all shown together (not paged
// one at a time like Practice Cards) since referring back to the passage
// while answering several questions in a row is the whole point. Submit-
// then-grade-the-whole-thing-at-once, same deferred-mode contract Practice
// Cards uses — see src/shared/questionTypes/index.js for the full Renderer
// contract. `open_ended` questions report getItemCount 0, so they're
// excluded from the auto-graded percentage entirely; a teacher grades
// those separately (a later addition) rather than folding them into this
// card's own score.
export default function ReadingCardEngine() {
  // Two route shapes resolve here: /lectura/tarjeta/:readingId (direct, by
  // doc id) and /lectura/tarjeta/:courseId/:targetDia (by course+día, same
  // pattern PracticeCardEngine uses so a Dashboard tile for "today's
  // reading" can link the same way "today's practice card" already does).
  const { readingId, courseId, targetDia } = useParams();
  const { userData } = useAuth();
  const navigate = useNavigate();

  const [cardData, setCardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [submitted, setSubmitted] = useState(false);
  const [stackedLayout, setStackedLayout] = useState(false);

  const questionStatesRef = useRef({});
  const firstStatesRef = useRef({});
  const [answered, setAnswered] = useState({}); // question index -> lantern lit
  const [saveState, setSaveState] = useState('idle');
  const [pointsAwarded, setPointsAwarded] = useState(0);
  const [grade, setGrade] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [openEndedCount, setOpenEndedCount] = useState(0);

  const saveTimeoutRef = useRef(null);

  useEffect(() => {
    if (!readingId && !(courseId && targetDia)) return;
    const fetchCard = async () => {
      try {
        let data = null;
        if (readingId) {
          const snap = await getDoc(doc(db, 'reading_cards', readingId));
          if (snap.exists()) data = { id: snap.id, ...snap.data() };
        } else {
          const formattedCourse = String(courseId).toLowerCase();
          const targetDiaNum = Number(targetDia);
          const snap = await getDocs(
            query(collection(db, 'reading_cards'), where('dia', '==', targetDiaNum), where('course', '==', formattedCourse))
          );
          if (!snap.empty) data = { id: snap.docs[0].id, ...snap.docs[0].data() };
        }

        if (data) {
          setCardData(data);
          if (userData?.role !== 'admin') {
            const inProgress = userData?.progress?.readingCards?.[data.id]?.inProgress;
            if (inProgress) {
              questionStatesRef.current = { ...(inProgress.questionStates || {}) };
              setSubmitted(!!inProgress.submitted);
            }
          }
        } else {
          setNotFound(true);
        }
      } catch (err) {
        console.error('Error loading reading card:', err);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };
    fetchCard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readingId, courseId, targetDia]);

  const questions = cardData?.questions || [];
  const totalItems = questions.reduce((sum, q) => sum + getItemCount(q), 0);

  const saveProgress = (payload) => {
    if (!cardData?.id || !userData?.uid || isAdminPreview(userData)) return;
    setDoc(
      doc(db, 'users', userData.uid),
      { progress: { readingCards: { [cardData.id]: { inProgress: payload } } } },
      { merge: true }
    ).catch((err) => console.error('Error saving reading progress:', err));
  };

  const buildProgressPayload = (submittedArg) => ({
    submitted: submittedArg,
    questionStates: { ...questionStatesRef.current },
  });

  const scheduleSave = (submittedArg) => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    const payload = buildProgressPayload(submittedArg);
    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null;
      saveProgress(payload);
    }, 800);
  };

  const flushSave = () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    saveProgress(buildProgressPayload(submitted));
  };

  const handleClose = () => {
    flushSave();
    navigate('/');
  };

  const handleStateChange = (qIdx, state) => {
    questionStatesRef.current = { ...questionStatesRef.current, [qIdx]: state };
    firstStatesRef.current[qIdx] ??= state;
    const done = isAnswered(state, firstStatesRef.current[qIdx]);
    setAnswered((prev) => (!!prev[qIdx] === done ? prev : { ...prev, [qIdx]: done }));
    scheduleSave(submitted);
  };

  const handleSubmit = async () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    const perQuestionResults = questions.map((question, idx) => {
      const mod = QUESTION_TYPES[question.type];
      const state = questionStatesRef.current[idx];
      return mod?.gradeState ? mod.gradeState(question, state) : [];
    });
    const newCorrectCount = perQuestionResults.flat().filter(Boolean).length;
    const newGrade = totalItems > 0 ? Math.round((newCorrectCount / totalItems) * 100) : 0;
    const newOpenEndedCount = questions.filter((q) => q.type === 'open_ended').length;

    setCorrectCount(newCorrectCount);
    setGrade(newGrade);
    setOpenEndedCount(newOpenEndedCount);
    setSubmitted(true);
    setSaveState('saving');

    try {
      const alreadyCompleted = !!userData?.progress?.readingCards?.[cardData.id]?.completed;
      const existingGrade = userData?.progress?.readingCards?.[cardData.id]?.grade ?? -1;
      const isNewHighScore = newGrade > existingGrade;

      if (userData?.uid && !isAdminPreview(userData)) {
        if (isNewHighScore) {
          await setDoc(
            doc(db, 'users', userData.uid),
            {
              progress: {
                readingCards: {
                  [cardData.id]: { completed: true, grade: newGrade, rawScore: `${newCorrectCount}/${totalItems}`, timestamp: new Date().toISOString() },
                },
              },
            },
            { merge: true }
          );
        }
        if (!alreadyCompleted && newCorrectCount > 0) {
          await awardPoints(userData.uid, newCorrectCount);
          setPointsAwarded(newCorrectCount);
        }
        saveProgress(buildProgressPayload(true));
      }
      setSaveState('saved');
    } catch (err) {
      console.error('Error saving reading card result:', err);
      setSaveState('error');
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-[100] bg-slate-50 flex items-center justify-center">
        <div className="text-xl font-bold text-slate-500 animate-pulse">Cargando lectura...</div>
      </div>
    );
  }

  if (notFound || questions.length === 0) {
    return (
      <div className="fixed inset-0 z-[100] bg-slate-50 flex flex-col items-center justify-center gap-4">
        <p className="text-slate-500 font-bold">Lectura no encontrada.</p>
        <button onClick={handleClose} className="px-6 py-2 bg-slate-800 text-white rounded-xl font-bold">Volver</button>
      </div>
    );
  }

  const passage = cardData.passage || {};
  const paragraphs = (passage.text || '').split(/\n\n+/).filter(Boolean);

  const lit = questions.map((_, i) => submitted || !!answered[i]);

  return (
    <div className="min-h-screen px-4 md:px-8 pb-8 relative">
      <Library warmth={lit.filter(Boolean).length / lit.length} />
      <div className="relative z-10 max-w-6xl mx-auto">
        <Lanterns lit={lit} label="Preguntas contestadas" />
        <header className="flex flex-wrap justify-between items-center gap-3 my-5">
          <div>
            <h1 className="text-xl! m-0! font-black! tracking-normal! leading-tight! text-white!">{cardData.title}</h1>
            {submitted && (
              <p className="text-sm font-bold mt-1">
                <span className="text-emerald-400">{grade}%</span>
                <span className="text-slate-400"> · {correctCount}/{totalItems} correctas</span>
                {pointsAwarded > 0 && <span className="text-amber-400"> · +{pointsAwarded} puntos</span>}
                {openEndedCount > 0 && (
                  <span className="text-amber-400"> · {openEndedCount} respuesta(s) abierta(s) pendiente(s) de revisión</span>
                )}
              </p>
            )}
            {saveState === 'error' && <p className="text-rose-400 text-xs font-bold mt-1">Hubo un error al guardar. Intenta de nuevo.</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setStackedLayout((v) => !v)}
              className="text-slate-300 hover:text-white font-bold text-xs bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-xl border border-slate-700 transition-colors"
            >
              {stackedLayout ? '💻 Vista Lado a Lado' : '📱 Vista Apilada'}
            </button>
            <Link to="/" onClick={flushSave} className="text-slate-400 hover:text-white font-bold text-xs bg-slate-800 px-4 py-2 rounded-xl border border-slate-700 transition-colors">
              ← Volver
            </Link>
          </div>
        </header>

        <div className={stackedLayout ? 'space-y-6' : 'grid grid-cols-1 lg:grid-cols-12 gap-8'}>
          {/* A plain white "paper" panel rather than a dark dashboard card —
              meant to read as a printed handout, not another UI widget, so
              every paragraph is explicitly left-aligned text, never centered. */}
          <div
            className={
              stackedLayout
                ? 'bg-white border border-slate-300 p-6 sm:p-8 rounded-2xl shadow-xl space-y-4'
                : 'lg:col-span-5 bg-white border border-slate-300 p-6 sm:p-8 rounded-2xl shadow-xl h-fit lg:sticky lg:top-20 space-y-4 max-h-[80vh] overflow-y-auto'
            }
          >
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 border-b border-slate-200 pb-3 text-left">
              Texto de Lectura
            </h3>
            {passage.audio && <audio src={passage.audio} controls className="w-full" />}
            {(passage.images || []).map((src, i) => (
              <img key={i} src={src} alt="" className="w-full rounded-xl border border-slate-200" />
            ))}
            <div className="space-y-4 text-slate-800 text-sm leading-relaxed text-left">
              {paragraphs.map((p, i) => (
                <p key={i} className="text-left">{p}</p>
              ))}
            </div>
          </div>

          <div className={stackedLayout ? 'space-y-6' : 'lg:col-span-7 space-y-6'}>
            {questions.map((question, qIdx) => {
              const TypeRenderer = QUESTION_TYPES[question.type]?.Renderer;
              if (!TypeRenderer) return null;
              const openEndedGrade =
                question.type === 'open_ended' ? userData?.progress?.readingCards?.[cardData.id]?.grades?.[qIdx] : null;
              return (
                <div key={qIdx} className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl">
                  <TypeRenderer
                    mode="deferred"
                    question={question}
                    submitted={submitted}
                    initialState={questionStatesRef.current[qIdx]}
                    onStateChange={(state) => handleStateChange(qIdx, state)}
                  />
                  {openEndedGrade && (
                    <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                      <p className="text-emerald-700 font-black text-sm">✅ Calificado · {openEndedGrade.points} pts</p>
                      {openEndedGrade.comment && <p className="text-emerald-600 text-sm mt-1">{openEndedGrade.comment}</p>}
                    </div>
                  )}
                </div>
              );
            })}

            {!submitted ? (
              <button
                onClick={handleSubmit}
                className="w-full px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-sky-600 hover:bg-sky-700 text-white transition-all"
              >
                Enviar
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                className="w-full px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-slate-700 hover:bg-slate-600 text-white transition-all"
              >
                ✏️ Reenviar (mejorar puntaje)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
