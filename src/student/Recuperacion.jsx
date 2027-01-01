import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc, arrayRemove } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection } from '../utils/firestoreCache';
import { fetchGateCircles } from '../utils/evaluaciones';
import { fetchRecuperacionDoc, submitReflection, recordGateAttempt } from '../utils/recuperacionData';
import { applyGateBypass, describeGateReduction } from '../utils/perkRedemption';
import WorkoutEngine from './WorkoutEngine';
import GoldTile from '../components/scenes/GoldTile';
import TileWall from '../components/scenes/TileWall';

// Same reasoning as Practice Hub's EMPTY_HISTORY constant: WorkoutEngine's
// question-generation effect re-fires whenever its `history` prop reference
// changes (see that effect's own [segment, history] dependency array) — a
// fresh `[]` literal here would be a new array on every render of this
// page, tearing down the student's in-progress question set on any
// unrelated re-render (e.g. AuthContext's periodic poll), not just when the
// gate session actually restarts.
const EMPTY_HISTORY = [];

// Recuperación is deliberately separate from every other point-earning
// system on the site: actual quizzes stay in Schoology, this only builds the
// reflection + practice gate that make a student's makeup work concrete and
// verifiable. Reflection is private (the teacher's list only ever sees the
// pass fact) and no points are ever awarded here — the gate exists to prove
// mastery, not to earn currency.
const REFLECTION_PROMPTS = [
  { key: 'q1', es: '¿Por qué crees que no hiciste muy bien en esta evaluación?', en: "Why do you think you didn't do well on this quiz?" },
  { key: 'q2', es: '¿Qué vas a hacer diferente esta vez para prepararte?', en: 'What will you do differently this time to prepare?' },
  { key: 'q3', es: '¿Qué tema o concepto te costó más trabajo?', en: 'What topic or concept gave you the most trouble?' },
];

export default function Recuperacion() {
  const { currentUser, userData } = useAuth();
  const [searchParams] = useSearchParams();
  const isAdmin = userData?.role === 'admin';
  // Admins previewing the Dashboard's S2/S4 toggle carry that choice here via
  // ?course= (the Evaluación card's Recuperación button was already scoped to
  // it) — a real student always uses their own profile course.
  const courseOverride = searchParams.get('course');
  const course = isAdmin && (courseOverride === 's2' || courseOverride === 's4')
    ? courseOverride
    : (userData?.course || 's2');
  // The Firestore profile's own `uid` field isn't guaranteed to be set (some
  // accounts predate that convention) — currentUser.uid is Firebase Auth's
  // own id and always present for a signed-in user, so it's the reliable one.
  const uid = currentUser?.uid;
  const studentName = `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim() || userData?.email || 'Estudiante';

  const [isLoading, setIsLoading] = useState(true);
  const [liveDia, setLiveDia] = useState(1);
  const [gateCircles, setGateCircles] = useState([]); // every gate-enabled circle for this course, with live-resolved día
  const [docsByCircle, setDocsByCircle] = useState({}); // circleId -> recuperacion doc (or null)
  const [reassessableIds, setReassessableIds] = useState(new Set()); // circleIds with a reassessment_configs doc

  const [selectedCircle, setSelectedCircle] = useState(null);
  const [phase, setPhase] = useState('list'); // 'list' | 'reflect' | 'gate' | 'session'
  const [reflectionAnswers, setReflectionAnswers] = useState({});
  const [isSubmittingReflection, setIsSubmittingReflection] = useState(false);
  const [sessionNonce, setSessionNonce] = useState(0);
  const [feedbackModal, setFeedbackModal] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  // A flat/percent gate_reduction's params, applied to the NEXT attempt
  // only — set the instant the student chooses to spend that token (see
  // handleStartWithReduction) and cleared again once that attempt finishes,
  // so it never silently carries over to a later attempt for free. Never
  // persisted — the token itself (perkTokens, Firestore) is the only
  // lasting record that it was spent.
  const [appliedReduction, setAppliedReduction] = useState(null);
  const [isApplyingPerk, setIsApplyingPerk] = useState(false);

  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const calSnap = await getDoc(doc(db, 'config', 'academic_year_2026_2027'));
        const calendarArray = calSnap.exists() ? (calSnap.data().map || []) : [];
        const todayStr = new Date().toLocaleDateString('en-CA');
        const pastEntries = calendarArray.filter((c) => c.fecha && c.fecha <= todayStr && c.dia != null);
        const currentDay = pastEntries.length > 0
          ? parseInt(pastEntries.sort((a, b) => b.fecha.localeCompare(a.fecha))[0].dia)
          : 1;
        setLiveDia(currentDay);

        const [circles, reassessmentConfigs] = await Promise.all([
          fetchGateCircles(course),
          getCachedCollection('reassessment_configs'),
        ]);
        setReassessableIds(new Set(reassessmentConfigs.map((cfg) => cfg.id)));
        setGateCircles(circles);

        if (uid) {
          const docsEntries = await Promise.all(
            circles.map(async (c) => [c.id, await fetchRecuperacionDoc(uid, c.id)])
          );
          setDocsByCircle(Object.fromEntries(docsEntries));
        }
      } catch (err) {
        console.error('Error loading recuperación:', err);
      }
      setIsLoading(false);
    };
    load();
  }, [course, uid]);

  // Today's quiz counts too — a teacher grading same-day wants strugglers
  // able to start reflecting/practicing right away, not wait for the next
  // school day. The newest one (closest to today) is what a student most
  // likely cares about right now, so it sits at top, trailing off to older
  // ones further down.
  const pastEntries = useMemo(() => {
    return gateCircles
      .filter((c) => c.evalDia != null && c.evalDia <= liveDia)
      .sort((a, b) => b.evalDia - a.evalDia);
  }, [gateCircles, liveDia]);

  const openCircle = (circle) => {
    setSelectedCircle(circle);
    const existing = docsByCircle[circle.id];
    setReflectionAnswers(existing?.reflection || {});
    setAppliedReduction(null);
    setPhase(existing?.reflection ? 'gate' : 'reflect');
  };

  const backToList = () => {
    setSelectedCircle(null);
    setAppliedReduction(null);
    setPhase('list');
  };

  // Gate Reductions are distinct from near_miss_pass — this shrinks the
  // gate's own required-question count up front (or, for a `bypass` token,
  // skips practice entirely), rather than faking a passing score on an
  // existing attempt.
  const gateReductionTokens = (userData?.perkTokens || []).filter((t) => t.kind === 'gate_reduction');

  const handleSubmitReflection = async () => {
    if (!REFLECTION_PROMPTS.every((p) => (reflectionAnswers[p.key] || '').trim())) return;
    setIsSubmittingReflection(true);
    setErrorMessage('');
    try {
      await submitReflection(uid, {
        course, studentName, circleId: selectedCircle.id, evalLabel: selectedCircle.evalLabel,
      }, reflectionAnswers);
      setDocsByCircle((prev) => ({
        ...prev,
        [selectedCircle.id]: { ...(prev[selectedCircle.id] || {}), reflection: reflectionAnswers, attempts: prev[selectedCircle.id]?.attempts || [], bestScore: prev[selectedCircle.id]?.bestScore || 0, passed: prev[selectedCircle.id]?.passed || false },
      }));
      setPhase('gate');
    } catch (err) {
      console.error('Error submitting reflection:', err);
      setErrorMessage('No se pudo enviar la reflexión. Intenta de nuevo o avísale a tu profesor.');
    }
    setIsSubmittingReflection(false);
  };

  // The broken tile: gathered by the reflection, repaired by practice.
  const tileFor = (circle, d = docsByCircle[circle.id]) => ({
    joined: !!d?.reflection || !!d?.passed,
    mendedNow: d?.passed ? 1 : Math.min(0.94, (d?.bestScore || 0) / (circle.gateConfig.passThreshold || 90)),
  });

  const startAttempt = () => {
    setSessionNonce((n) => n + 1);
    setPhase('session');
  };

  // Spends a flat/percent gate_reduction token on the attempt about to
  // start — the token is only consumed here, at the moment it actually buys
  // a reduced attempt, never just by being selected (so leaving this page
  // before starting never wastes it). `bypass` tokens never reach this
  // function — see handleUseGateBypass below.
  const handleStartWithReduction = async (token) => {
    setIsApplyingPerk(true);
    setErrorMessage('');
    try {
      await updateDoc(doc(db, 'users', uid), { perkTokens: arrayRemove(token) });
      setAppliedReduction(token.params);
      setSessionNonce((n) => n + 1);
      setPhase('session');
    } catch (err) {
      console.error('Error applying gate reduction:', err);
      setErrorMessage('No se pudo aplicar la reducción. Intenta de nuevo.');
    }
    setIsApplyingPerk(false);
  };

  const handleUseGateBypass = async (token) => {
    setIsApplyingPerk(true);
    setErrorMessage('');
    const mendedBefore = tileFor(selectedCircle).mendedNow;
    try {
      const result = await applyGateBypass(uid, selectedCircle.id, token);
      if (!result.ok) {
        setErrorMessage('No se pudo aplicar la reducción — puede que ya hayas aprobado esta recuperación.');
      } else {
        setDocsByCircle((prev) => ({ ...prev, [selectedCircle.id]: result.doc }));
        setFeedbackModal({ score: 100, passed: true, threshold: selectedCircle.gateConfig.passThreshold, viaBypass: true, mendedBefore });
      }
    } catch (err) {
      console.error('Error applying gate bypass:', err);
      setErrorMessage('No se pudo aplicar la reducción. Intenta de nuevo.');
    }
    setIsApplyingPerk(false);
  };

  const handleGateComplete = async (segId, score) => {
    setPhase('gate');
    setAppliedReduction(null);
    setErrorMessage('');
    const mendedBefore = tileFor(selectedCircle).mendedNow;
    try {
      const updated = await recordGateAttempt(uid, selectedCircle.id, score, selectedCircle.gateConfig.passThreshold);
      setDocsByCircle((prev) => ({ ...prev, [selectedCircle.id]: updated }));
      setFeedbackModal({ score, passed: score >= selectedCircle.gateConfig.passThreshold, threshold: selectedCircle.gateConfig.passThreshold, mendedBefore });
    } catch (err) {
      console.error('Error recording gate attempt:', err);
      setErrorMessage('No se pudo guardar tu intento. Intenta de nuevo o avísale a tu profesor.');
    }
  };

  // The gate's runtime segment: full coverage (every word tested at least
  // once, no random-with-replacement), speed-round timer reused as-is for
  // the time limit, question count bumped up to the concept count so
  // "full coverage" is a real guarantee rather than best-effort, and no
  // pinned sentences / history — a gate only tests this quiz's own concepts.
  // A flat/percent gate_reduction only ever shrinks the gate's own
  // questionCount fed into this same Math.max formula — conceptCount (the
  // fullCoverage floor) is untouched, so this can't break the invariant the
  // targetTenseCounts gate-inflation fix above already depends on.
  const effectiveQuestionCount = useMemo(() => {
    const base = selectedCircle?.gateConfig?.questionCount || 0;
    if (!appliedReduction) return base;
    if (appliedReduction.reductionType === 'flat') {
      return Math.max(1, base - (Number(appliedReduction.reductionAmount) || 0));
    }
    if (appliedReduction.reductionType === 'percent') {
      const pct = Number(appliedReduction.reductionAmount) || 0;
      return Math.max(1, Math.round(base * (1 - pct / 100)));
    }
    return base;
  }, [selectedCircle, appliedReduction]);

  const gateSegment = useMemo(() => {
    if (!selectedCircle) return null;
    const conceptCount = selectedCircle.segment.introduced_concepts?.length || 0;
    return {
      ...selectedCircle.segment,
      pinned_sentences: [],
      fullCoverage: true,
      isSpeedRound: true,
      timeLimit: selectedCircle.gateConfig.timeLimitSeconds,
      total_questions: Math.max(effectiveQuestionCount, conceptCount),
    };
  }, [selectedCircle, effectiveQuestionCount]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <h2 className="text-xl font-bold animate-pulse text-slate-400 uppercase tracking-widest">Cargando Recuperación...</h2>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 sm:p-8 pb-28">
      <TileWall />
      <div className="relative z-10 max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black text-slate-800">📋 Recuperación</h1>
          <p className="text-sm font-bold text-amber-950/70 uppercase tracking-widest">Reflexiona, practica, y prepárate para repetir la evaluación</p>
        </div>

        {phase === 'list' && (
          <div className="space-y-3">
            {pastEntries.length === 0 && (
              <div className="text-center py-20 text-amber-950/60 font-bold uppercase tracking-widest">
                Todavía no hay evaluaciones con recuperación disponible.
              </div>
            )}
            {pastEntries.map((c) => {
              const d = docsByCircle[c.id];
              const passed = d?.passed;
              const hasReflection = !!d?.reflection;
              const bestScore = d?.bestScore || 0;
              const canReassess = passed && reassessableIds.has(c.id);
              return (
                <div
                  key={c.id}
                  className="w-full bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-rose-300 transition-all flex items-center justify-between gap-4"
                >
                  <GoldTile {...tileFor(c)} size={60} className="-my-2 -mx-1" />
                  <button onClick={() => openCircle(c)} className="text-left flex-1">
                    <p className="text-xs font-black text-rose-600 uppercase tracking-widest mb-1">Día {c.evalDia}</p>
                    <p className="font-bold text-slate-800">{c.evalLabel}</p>
                  </button>
                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 text-center">
                    {passed ? (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-full">
                        ✓ Aprobado ({bestScore}%)
                      </span>
                    ) : hasReflection ? (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-amber-100 text-amber-800 px-3 py-1.5 rounded-full">
                        Practicando (mejor: {bestScore}%)
                      </span>
                    ) : (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-slate-100 text-slate-500 px-3 py-1.5 rounded-full">
                        Sin empezar
                      </span>
                    )}
                    {canReassess && (
                      <Link
                        to={`/reevaluacion/${c.id}`}
                        className="text-[10px] font-black uppercase tracking-widest bg-violet-600 hover:bg-violet-500 text-white px-3 py-1.5 rounded-full transition-colors"
                      >
                        🎯 Reevaluación
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {phase === 'reflect' && selectedCircle && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <button onClick={backToList} className="text-xs font-bold text-slate-400 hover:text-slate-600 mb-4">← Volver</button>
            <h2 className="text-xl font-black text-slate-800 mb-1">Reflexión — {selectedCircle.evalLabel}</h2>
            <p className="text-sm text-slate-500 font-bold mb-6">Completa esta reflexión antes de empezar a practicar.</p>
            <GoldTile {...tileFor(selectedCircle)} size={150} className="mx-auto" />
            <p className="text-center text-xs font-bold text-amber-800 mb-6!">Tu azulejo se rompió. Con la reflexión juntas las piezas, y con la práctica las reparas con oro.</p>
            <div className="space-y-5">
              {REFLECTION_PROMPTS.map((p) => (
                <div key={p.key}>
                  <label className="block font-bold text-slate-800 mb-0.5">{p.es}</label>
                  <p className="text-xs text-slate-400 italic mb-2">{p.en}</p>
                  <textarea
                    value={reflectionAnswers[p.key] || ''}
                    onChange={(e) => setReflectionAnswers((prev) => ({ ...prev, [p.key]: e.target.value }))}
                    rows={3}
                    className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400"
                  />
                </div>
              ))}
            </div>
            {errorMessage && (
              <p className="mt-4 text-sm font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">{errorMessage}</p>
            )}
            <button
              onClick={handleSubmitReflection}
              disabled={isSubmittingReflection || !REFLECTION_PROMPTS.every((p) => (reflectionAnswers[p.key] || '').trim())}
              className="mt-6 w-full bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 text-white font-black py-3 rounded-xl uppercase tracking-wide text-sm transition-colors"
            >
              {isSubmittingReflection ? 'Enviando...' : 'Enviar Reflexión y Continuar →'}
            </button>
          </div>
        )}

        {phase === 'gate' && selectedCircle && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <button onClick={backToList} className="text-xs font-bold text-slate-400 hover:text-slate-600 mb-4">← Volver</button>
            <h2 className="text-xl font-black text-slate-800 mb-1">{selectedCircle.evalLabel}</h2>
            <p className="text-sm text-slate-500 font-bold mb-4">
              {appliedReduction ? (
                <>
                  <span className="line-through text-slate-300 mr-1">{selectedCircle.gateConfig.questionCount}</span>
                  {effectiveQuestionCount} preguntas
                </>
              ) : (
                `${selectedCircle.gateConfig.questionCount} preguntas`
              )} · {Math.round(selectedCircle.gateConfig.timeLimitSeconds / 60)} minutos · necesitas {selectedCircle.gateConfig.passThreshold}% para aprobar
            </p>

            <GoldTile {...tileFor(selectedCircle)} size={210} className="mx-auto" />
            <p className="text-center text-xs font-bold text-amber-800 mb-5!">
              {docsByCircle[selectedCircle.id]?.passed
                ? '¡Azulejo reparado! Ahora vale más que antes de romperse.'
                : 'Mientras mejor te salga la práctica, más grietas se llenan de oro.'}
            </p>

            {!docsByCircle[selectedCircle.id]?.passed && gateReductionTokens.length > 0 && !appliedReduction && (
              <div className="bg-cyan-50 border border-cyan-200 rounded-xl p-4 mb-4">
                <p className="text-xs font-black uppercase tracking-widest text-cyan-700 mb-2">🧮 Reducción de Práctica</p>
                <div className="space-y-2">
                  {gateReductionTokens.map((token) => (
                    <div key={token.id} className="flex items-center justify-between gap-3">
                      <p className="text-sm text-slate-700 font-bold">{describeGateReduction(token.params)}</p>
                      <button
                        type="button"
                        disabled={isApplyingPerk}
                        onClick={() => (
                          token.params?.reductionType === 'bypass'
                            ? handleUseGateBypass(token)
                            : handleStartWithReduction(token)
                        )}
                        className="text-[10px] font-black uppercase tracking-widest bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white px-3 py-1.5 rounded-full transition-colors shrink-0"
                      >
                        Usar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {docsByCircle[selectedCircle.id]?.passed && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-4 text-emerald-800 font-bold text-sm">
                ✓ Ya aprobaste esta recuperación ({docsByCircle[selectedCircle.id].bestScore}%). Habla con tu profesor para repetir la evaluación. Puedes seguir practicando si quieres.
              </div>
            )}

            {docsByCircle[selectedCircle.id]?.attempts?.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Intentos Anteriores</p>
                <div className="space-y-1">
                  {docsByCircle[selectedCircle.id].attempts.slice().reverse().map((a, idx) => (
                    <div key={idx} className={`text-xs font-bold px-3 py-1.5 rounded-lg ${a.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'}`}>
                      {a.passed ? '✓' : '✗'} {a.score}%
                    </div>
                  ))}
                </div>
              </div>
            )}

            {errorMessage && (
              <p className="mb-4 text-sm font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">{errorMessage}</p>
            )}
            <button
              onClick={startAttempt}
              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black py-3 rounded-xl uppercase tracking-wide text-sm transition-colors"
            >
              🎯 Comenzar Intento
            </button>
          </div>
        )}

        {phase === 'session' && gateSegment && (
          <WorkoutEngine
            course={course}
            key={`${selectedCircle.id}_${sessionNonce}`}
            segment={gateSegment}
            history={EMPTY_HISTORY}
            podIndex={0}
            onClose={() => setPhase('gate')}
            onComplete={handleGateComplete}
          />
        )}

        {feedbackModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center border border-slate-200">
              {selectedCircle && <GoldTile {...tileFor(selectedCircle)} mendedBefore={feedbackModal.mendedBefore} size={170} className="mx-auto mb-1" />}
              <h3 className="text-xl font-black text-slate-800 mb-1">
                {feedbackModal.passed ? '¡Aprobaste!' : 'Todavía no'}
              </h3>
              <p className="text-sm text-slate-500 font-bold mb-6">
                {feedbackModal.viaBypass
                  ? 'Aprobado con tu Reducción de Práctica — saltaste la sesión por completo.'
                  : `Obtuviste un ${feedbackModal.score}% (necesitas ${feedbackModal.threshold}%)`}
              </p>
              {/* A strong pass (90%+) can jump straight into the reevaluación
                  from here — the circle still needs an actual
                  reassessment_configs doc (reassessableIds), same check the
                  list view's own 🎯 button uses. A pass below 90% (or one
                  with no reassessment set up yet) only gets "Continuar" —
                  they can still reach it the normal way from the list. */}
              {feedbackModal.passed && feedbackModal.score >= 90 && selectedCircle && reassessableIds.has(selectedCircle.id) && (
                <Link
                  to={`/reevaluacion/${selectedCircle.id}`}
                  className="w-full block bg-violet-600 hover:bg-violet-500 text-white font-black py-3 rounded-xl uppercase tracking-wide text-sm transition-colors mb-3"
                >
                  🎯 Comenzar Reevaluación Ahora
                </Link>
              )}
              <button
                onClick={() => setFeedbackModal(null)}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-3 rounded-xl uppercase tracking-wide text-sm transition-colors"
              >
                Continuar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
