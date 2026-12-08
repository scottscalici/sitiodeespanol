import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection, getCachedBucketedCollection } from '../utils/firestoreCache';
import { fetchRecuperacionDoc } from '../utils/recuperacionData';
import {
  fetchReassessmentAttempt,
  startReassessmentAttempt,
  saveReassessmentAnswers,
  finishReassessmentAttempt,
  reassertActiveReassessmentLock,
  logReassessmentTabSwitch,
  gradeAnswers,
  gradeVocabRecallAnswer,
  countViolationEpisodes,
} from '../utils/reassessmentData';
import { fetchClassSchedule, fetchScheduleOverrideForDate, mergeScheduleBlocks, isReassessmentWindowOpen } from '../utils/classSchedule';
import { generateVerbQuestions } from '../utils/verbQuestionGenerator';
import { generateSentenceRecallQuestions } from '../utils/reassessmentSentenceGenerator';
import { generateVocabRecallQuestions } from '../utils/reassessmentVocabGenerator';
import { getAllowedTextbooks } from '../utils/textbookAccess';

// `hideNav` drops the "← Volver" link while an attempt is in_progress —
// it would be a dead end anyway (ReassessmentLockGuard bounces any other
// route straight back here while the lockout flag is set), so showing a
// working-looking way to leave the exam is just confusing during lockout.
const Shell = ({ children, hideNav = false }) => (
  <div className="min-h-screen bg-slate-950 p-4 md:p-8 text-white">
    <div className="max-w-2xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-xl font-black">🎯 Reevaluación</h1>
        {!hideNav && (
          <Link to="/recuperacion" className="text-slate-400 hover:text-white font-bold text-xs bg-slate-800 px-4 py-2 rounded-xl border border-slate-700">
            ← Volver
          </Link>
        )}
      </div>
      {children}
    </div>
  </div>
);

// Phase B of Reassessments: the actual timed, auto-graded quiz a student
// reaches after passing the recuperación gate (see Recuperacion.jsx, which
// links here once a circle is both `passed` and has a reassessment_configs
// doc). Two real checks gate starting an attempt — has this student passed
// THIS circle's gate, and is it currently their own class's A/B-day window
// (config/class_schedule, see classSchedule.js), or a teacher-granted
// override (schedule date override or a per-student "open now"). Once
// started, userData.activeReassessment locks the student into this page
// site-wide (see ReassessmentLockGuard) until they submit, time runs out,
// or a teacher intervenes; tab-switch/blur events are logged for the
// teacher to see next to the score. No points are awarded here, same as
// the gate itself (see
// recuperacionData.js's own top comment) — a reassessment replaces an
// official Schoology grade, it isn't a points-earning activity. By design
// this is a single official attempt: once `finished`, it shows the result
// and does not offer a retake.
export default function ReassessmentEngine() {
  const { circleId } = useParams();
  const { currentUser, userData } = useAuth();
  const uid = currentUser?.uid;
  const studentName = `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim() || userData?.email || 'Estudiante';

  const [phase, setPhase] = useState('loading'); // loading | gate_locked | no_config | window_closed | ready | in_progress | finished
  const [windowInfo, setWindowInfo] = useState(null);
  const [overrideUntil, setOverrideUntil] = useState(null);
  const [config, setConfig] = useState(null);
  const [verbGroupsById, setVerbGroupsById] = useState({});
  const [masterVerbsMap, setMasterVerbsMap] = useState({});
  const [sentenceBank, setSentenceBank] = useState([]);
  const [vocabulary, setVocabulary] = useState([]);
  const [attempt, setAttempt] = useState(null); // { questions, answers, expiresAt, ... }
  const [errorMessage, setErrorMessage] = useState('');

  const [answers, setAnswers] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [result, setResult] = useState(null); // { score, finishedAnswers }
  const [showStrikeWarning, setShowStrikeWarning] = useState(false);
  const [autoEndedForIntegrity, setAutoEndedForIntegrity] = useState(false);
  const saveTimeoutRef = useRef(null);
  // Two-strike lockout: a first tab-switch/blur shows a warning, a second
  // auto-submits with whatever's answered so far. `strikeCountRef` is
  // seeded from the PERSISTED tabSwitchLog on resume (see load() below),
  // never left at a fresh 0, so a page refresh mid-attempt can't be used to
  // reset the count. `lastEpisodeAtRef` is the dedupe clock that collapses
  // visibilitychange+blur firing for the same moment into one strike (see
  // countViolationEpisodes). `integrityAutoSubmitRef` exists so the
  // integrity-log effect — which only re-subscribes on [phase, uid,
  // circleId], not on every keystroke — always calls the CURRENT submit
  // handler (closing over the latest `answers`), not a stale one captured
  // when the effect first attached its listeners.
  const strikeCountRef = useRef(0);
  const lastEpisodeAtRef = useRef(null);
  const integrityAutoSubmitRef = useRef(null);

  useEffect(() => {
    const load = async () => {
      if (!uid || !circleId) return;
      try {
        const todayStr = new Date().toLocaleDateString('en-CA');
        const [recupDoc, configSnap, calSnap, scheduleBlocks, overrideBlocks, groups, verbsArray, sentences, vocabItems, existingAttempt] = await Promise.all([
          fetchRecuperacionDoc(uid, circleId),
          getDoc(doc(db, 'reassessment_configs', circleId)),
          getDoc(doc(db, 'config', 'academic_year_2026_2027')),
          fetchClassSchedule(),
          fetchScheduleOverrideForDate(todayStr),
          getCachedCollection('verbGroups'),
          getCachedBucketedCollection('verbs'),
          getCachedCollection('sentence_bank'),
          getCachedCollection('vocabulary'),
          fetchReassessmentAttempt(uid, circleId),
        ]);

        setVerbGroupsById(Object.fromEntries(groups.map((g) => [g.id, g])));
        const verbsMap = {};
        verbsArray.forEach((v) => {
          verbsMap[v.id] = v;
        });
        setMasterVerbsMap(verbsMap);
        setSentenceBank(sentences);
        setVocabulary(vocabItems);

        const cfg = configSnap.exists() ? configSnap.data() : null;
        setConfig(cfg);

        // Already has an ACTIVE attempt (status set) — its own state
        // decides the phase, regardless of gate/window (those only gate
        // STARTING a new one). A doc can exist with status cleared back to
        // null (see clearReassessmentAttempt) — that's treated exactly like
        // no attempt at all, falling through to the normal gate/window
        // checks below so a teacher-approved retake works.
        if (existingAttempt?.status) {
          if (existingAttempt.status === 'finished') {
            setAttempt(existingAttempt);
            setResult({ score: existingAttempt.score, finishedAnswers: existingAttempt.answers || {} });
            setPhase('finished');
            return;
          }
          const expiresAt = new Date(existingAttempt.expiresAt);
          const violationEpisodes = countViolationEpisodes(existingAttempt.tabSwitchLog);
          if (new Date() >= expiresAt) {
            // Time ran out while the student was away — finalize with
            // whatever was last autosaved rather than leave it stuck open.
            const graded = gradeAnswers(existingAttempt.questions, existingAttempt.answers || {});
            await finishReassessmentAttempt(uid, circleId, { answers: existingAttempt.answers || {}, score: graded.score });
            setAttempt(existingAttempt);
            setResult({ score: graded.score, finishedAnswers: existingAttempt.answers || {} });
            setPhase('finished');
            return;
          }
          if (violationEpisodes >= 2) {
            // Already over the two-strike line per the persisted log (e.g.
            // the student left again, closed the tab before the auto-submit
            // write could even register, then reopened it) — finalize now
            // rather than letting them back into the questions for even a
            // moment. Same finalize-with-last-autosave pattern as the
            // expired-time branch above.
            const graded = gradeAnswers(existingAttempt.questions, existingAttempt.answers || {});
            await finishReassessmentAttempt(uid, circleId, { answers: existingAttempt.answers || {}, score: graded.score });
            setAttempt(existingAttempt);
            setResult({ score: graded.score, finishedAnswers: existingAttempt.answers || {} });
            setAutoEndedForIntegrity(true);
            setPhase('finished');
            return;
          }
          // Defensive: re-assert the lock on every resume (page refresh,
          // reopening the tab) rather than trusting it survived whatever
          // brought the student back here — a genuine glitch could have
          // dropped it, and re-setting it to the same value is a no-op
          // otherwise.
          reassertActiveReassessmentLock(uid, circleId, existingAttempt.expiresAt).catch((err) =>
            console.error('Error reasserting reassessment lock:', err)
          );
          strikeCountRef.current = violationEpisodes;
          const lastLogEntry = (existingAttempt.tabSwitchLog || [])[existingAttempt.tabSwitchLog?.length - 1];
          lastEpisodeAtRef.current = lastLogEntry ? new Date(lastLogEntry.timestamp).getTime() : null;
          if (violationEpisodes === 1) setShowStrikeWarning(true);
          setAttempt(existingAttempt);
          setAnswers(existingAttempt.answers || {});
          setRemainingSeconds(Math.max(0, Math.round((expiresAt - new Date()) / 1000)));
          setPhase('in_progress');
          return;
        }

        if (!recupDoc?.passed) {
          setPhase('gate_locked');
          return;
        }
        if (!cfg) {
          setPhase('no_config');
          return;
        }

        const calendarArray = calSnap.exists() ? calSnap.data().map || [] : [];
        const todaysEntry = calendarArray.find((c) => c.fecha === todayStr);
        const todaysCiclo = todaysEntry?.ciclo || null;

        const effectiveBlocks = mergeScheduleBlocks(scheduleBlocks, overrideBlocks);
        const windowResult = isReassessmentWindowOpen(userData?.section, effectiveBlocks, todaysCiclo);
        setWindowInfo(windowResult);

        // A teacher's "🔓 Abrir Ahora" override (reassessment_attempts'
        // own `override.openUntil`) bypasses a closed window — never the
        // gate check above, which already returned if it failed.
        const override = existingAttempt?.override;
        const overrideOpen = !!override?.openUntil && new Date() < new Date(override.openUntil);
        setOverrideUntil(overrideOpen ? override.openUntil : null);
        setPhase(windowResult.open || overrideOpen ? 'ready' : 'window_closed');
      } catch (err) {
        console.error('Error loading reassessment:', err);
        setErrorMessage('Hubo un error al cargar la reevaluación.');
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, circleId]);

  const handleStart = async () => {
    setErrorMessage('');
    try {
      const blocks = (config.groups || []).map((r) => {
        const group = verbGroupsById[r.groupId];
        return {
          label: group?.name || r.groupId,
          tense: r.tense,
          allowedVerbs: group?.verbIds || [],
          count: Number(r.count) || 0,
          specificVerb: 'any',
          targetSubject: r.targetSubject || 'any',
        };
      });
      const sentenceBlocks = (config.sentenceBlocks || []).map((r) => ({ label: r.tag, tag: r.tag, count: Number(r.count) || 0 }));
      // allowedTextbooks is always derived fresh from config.course (never
      // just trusted off the saved row) so this fix applies immediately to
      // every already-saved reassessment_configs doc, not only ones an
      // admin re-saves after this fix shipped — see reassessmentVocabGenerator.js.
      const allowedTextbooks = getAllowedTextbooks(config.course);
      const vocabBlocks = (config.vocabBlocks || []).map((r) => ({
        label: r.section,
        section: r.section,
        count: Number(r.count) || 0,
        textbook: r.textbook || null,
        allowedTextbooks,
      }));
      const verbQuestions = generateVerbQuestions(blocks, masterVerbsMap, { withoutReplacement: true });
      const sentenceQuestions = generateSentenceRecallQuestions(sentenceBlocks, sentenceBank, { withoutReplacement: true });
      const vocabQuestions = generateVocabRecallQuestions(vocabBlocks, vocabulary, { withoutReplacement: true });
      // Shuffled together so sentence-discernment/vocab items aren't always
      // clustered at the end — same inline shuffle convention used
      // elsewhere in the codebase (e.g. WorkoutEngine.jsx).
      const generated = [...verbQuestions, ...sentenceQuestions, ...vocabQuestions].sort(() => Math.random() - 0.5);
      if (generated.length === 0) {
        setErrorMessage('No se pudieron generar preguntas — avísale a tu profesor.');
        return;
      }
      const meta = { course: config.course, studentName, circleId, evalLabel: config.evalLabel };
      const newAttempt = await startReassessmentAttempt(uid, meta, generated, config.timeLimitSeconds);
      setAttempt(newAttempt);
      setAnswers({});
      setRemainingSeconds(config.timeLimitSeconds);
      setPhase('in_progress');
    } catch (err) {
      console.error('Error starting reassessment:', err);
      setErrorMessage('No se pudo empezar la reevaluación. Intenta de nuevo.');
    }
  };

  const updateAnswer = (idx, value) => {
    const next = { ...answers, [idx]: value };
    setAnswers(next);
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null;
      saveReassessmentAnswers(uid, circleId, next).catch((err) => console.error('Error saving answers:', err));
    }, 800);
  };

  const handleSubmit = async () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    const questions = attempt?.questions || [];
    const graded = gradeAnswers(questions, answers);
    try {
      await finishReassessmentAttempt(uid, circleId, { answers, score: graded.score });
    } catch (err) {
      console.error('Error finishing reassessment:', err);
    }
    setResult({ score: graded.score, finishedAnswers: answers });
    setPhase('finished');
  };

  // The strike-2 path — distinct from a plain handleSubmit() call (used by
  // the student's own "Enviar" button and by the countdown hitting zero)
  // only in that it also flags WHY this one ended, so the result screen can
  // explain it rather than just showing a bare score with no context.
  const handleAutoSubmitForIntegrity = async () => {
    setAutoEndedForIntegrity(true);
    await handleSubmit();
  };

  useEffect(() => {
    integrityAutoSubmitRef.current = handleAutoSubmitForIntegrity;
  });

  // Countdown — ticks locally but the real deadline is the stored
  // expiresAt, so a refresh mid-attempt recomputes from that timestamp
  // rather than resetting a fresh 100%-of-the-limit clock.
  useEffect(() => {
    if (phase !== 'in_progress') return;
    const t = setTimeout(() => {
      if (remainingSeconds <= 0) {
        handleSubmit();
      } else {
        setRemainingSeconds((s) => s - 1);
      }
    }, remainingSeconds <= 0 ? 0 : 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, remainingSeconds]);

  // Integrity log + two-strike lockout — only active while an attempt is
  // in_progress. visibilitychange and blur are two distinct event types
  // because they catch different things depending on browser/OS (switching
  // tabs, minimizing, clicking into another app's window) and can both fire
  // for the same action — every event still gets logged to Firestore for
  // the teacher's own review (unchanged), but only a NEW episode (more than
  // `dedupeMs` since the last counted one) advances the strike count, so
  // one alt-tab can't double-count as two strikes. First episode: a
  // dismissible warning (see `showStrikeWarning`). Second: auto-submit via
  // `integrityAutoSubmitRef` (see its own comment for why a ref, not a
  // direct call).
  useEffect(() => {
    if (phase !== 'in_progress') return;
    const DEDUPE_MS = 2000;
    const registerViolation = (type) => {
      logReassessmentTabSwitch(uid, circleId, type).catch((err) => console.error('Error logging tab switch:', err));
      const now = Date.now();
      const isSameEpisode = lastEpisodeAtRef.current !== null && now - lastEpisodeAtRef.current <= DEDUPE_MS;
      lastEpisodeAtRef.current = now;
      if (isSameEpisode) return;
      strikeCountRef.current += 1;
      if (strikeCountRef.current === 1) {
        setShowStrikeWarning(true);
      } else if (strikeCountRef.current >= 2) {
        integrityAutoSubmitRef.current?.();
      }
    };
    const onVisibility = () => {
      if (document.hidden) registerViolation('tab_hidden');
    };
    const onBlur = () => registerViolation('window_blur');
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [phase, uid, circleId]);

  // Native "are you sure you want to leave?" prompt on an actual close/
  // reload attempt — a physical speed bump on top of the warning text, not
  // a replacement for it (a browser's own dialog wording is never
  // customizable, so the real warning still has to live in the page copy).
  useEffect(() => {
    if (phase !== 'in_progress') return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [phase]);

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const WINDOW_REASON_LABEL = {
    no_section: 'Tu cuenta no tiene una sección de clase asignada — avísale a tu profesor.',
    no_ciclo_today: 'Hoy no es un día de clase regular.',
    wrong_day: 'Hoy no es el día de tu clase para esta reevaluación.',
    no_schedule: 'Tu profesor todavía no ha configurado el horario para tu sección.',
    outside_window: 'Fuera del horario de tu clase.',
  };

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <p className="text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando reevaluación...</p>
      </div>
    );
  }

  if (phase === 'gate_locked') {
    return (
      <Shell>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center">
          <p className="text-lg font-bold text-amber-400 mb-2">🔒 Primero debes aprobar la recuperación</p>
          <p className="text-sm text-slate-400">Completa la reflexión y práctica para esta evaluación antes de intentar la reevaluación.</p>
        </div>
      </Shell>
    );
  }

  if (phase === 'no_config') {
    return (
      <Shell>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center">
          <p className="text-lg font-bold text-slate-300">Esta reevaluación todavía no está configurada.</p>
        </div>
      </Shell>
    );
  }

  if (phase === 'window_closed') {
    const block = windowInfo?.block;
    return (
      <Shell>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center">
          <p className="text-lg font-bold text-amber-400 mb-2">⏰ No disponible en este momento</p>
          <p className="text-sm text-slate-400 mb-3">{WINDOW_REASON_LABEL[windowInfo?.reason] || 'No disponible ahora mismo.'}</p>
          {block && (
            <p className="text-xs text-slate-500 font-mono">
              Disponible de {block.start} a {block.end} ({block.section})
            </p>
          )}
        </div>
      </Shell>
    );
  }

  if (phase === 'ready') {
    const totalQuestions =
      (config.groups || []).reduce((sum, r) => sum + (Number(r.count) || 0), 0) +
      (config.sentenceBlocks || []).reduce((sum, r) => sum + (Number(r.count) || 0), 0) +
      (config.vocabBlocks || []).reduce((sum, r) => sum + (Number(r.count) || 0), 0);
    return (
      <Shell>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center space-y-4">
          <p className="text-lg font-bold text-emerald-400">✅ Disponible ahora</p>
          {overrideUntil && !windowInfo?.open && (
            <p className="text-xs text-violet-400 font-bold">
              🔓 Tu profesor te abrió acceso especial hasta las {new Date(overrideUntil).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
          <p className="text-sm text-slate-400">{config.evalLabel}</p>
          <p className="text-xs text-slate-500 font-mono">
            {totalQuestions} preguntas · {Math.round(config.timeLimitSeconds / 60)} minutos
          </p>
          <p className="text-xs text-amber-400 font-bold">
            Una vez que empieces, el tiempo corre — no podrás pausar.
          </p>
          <div className="bg-rose-950/40 border border-rose-800 rounded-xl p-4 text-left">
            <p className="text-rose-300 font-bold text-sm">
              ⚠️ Do not leave this tab during the reassessment.
            </p>
            <p className="text-rose-400/90 text-xs mt-1">
              The first time you switch tabs, minimize, or click into another window, you'll get a warning. The
              second time, your reassessment ends and submits automatically with whatever you've answered so far.
            </p>
          </div>
          {errorMessage && <p className="text-xs text-rose-400 font-bold">{errorMessage}</p>}
          <button
            onClick={handleStart}
            className="w-full px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-violet-600 hover:bg-violet-700 text-white transition-all"
          >
            Comenzar Reevaluación
          </button>
        </div>
      </Shell>
    );
  }

  if (phase === 'in_progress') {
    const questions = attempt?.questions || [];
    return (
      <Shell hideNav>
        <div className="sticky top-0 z-10 bg-slate-900 border border-slate-700 rounded-2xl p-4 mb-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{config.evalLabel}</span>
            <span className={`font-mono font-black text-lg ${remainingSeconds <= 30 ? 'text-rose-400' : 'text-sky-400'}`}>
              ⏱ {formatTime(remainingSeconds)}
            </span>
          </div>
          <p className="text-rose-400 font-bold text-[11px] mt-2 text-center">
            ⚠️ Stay on this tab — a second time ends your reassessment automatically.
          </p>
        </div>
        {showStrikeWarning && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center border-4 border-rose-500">
              <div className="text-5xl mb-3">⚠️</div>
              <h3 className="text-xl font-black text-rose-600 mb-2">You left the tab</h3>
              <p className="text-sm text-slate-600 font-bold mb-6">
                This is your one warning. If it happens again, your reassessment will end and submit automatically
                with whatever you've answered so far.
              </p>
              <button
                onClick={() => setShowStrikeWarning(false)}
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black py-3 rounded-xl uppercase tracking-wide text-sm transition-colors"
              >
                Entiendo, continuar
              </button>
            </div>
          </div>
        )}
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <div key={idx} className="bg-white text-slate-900 p-4 rounded-xl">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-black uppercase text-slate-600">
                  {idx + 1}.{' '}
                  {q.type === 'sentence_recall' ? (
                    // The authored line already carries its own infinitive/
                    // subject hint (e.g. "hablar (yo) - todos los días
                    // ________") — unlike the verb-group format below, it
                    // needs no extra badge appended.
                    q.subject
                  ) : q.type === 'vocab_recall' ? (
                    <>
                      Traduce: <span className="text-sky-600 italic">{q.prompt}</span>
                    </>
                  ) : (
                    <>
                      {q.sujeto} ({q.palabra}) — <span className="text-sky-600 italic">{q.tense}</span>
                    </>
                  )}
                </span>
                <span className="text-xs text-slate-500 font-medium">{q.traducción}</span>
              </div>
              <input
                type="text"
                value={answers[idx] || ''}
                onChange={(e) => updateAnswer(idx, e.target.value)}
                placeholder="Escribe la forma conjugada..."
                className="w-full p-2.5 border-2 border-slate-300 rounded-lg text-sm font-bold outline-none focus:border-violet-500"
              />
            </div>
          ))}
        </div>
        <button
          onClick={handleSubmit}
          className="w-full mt-4 px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-violet-600 hover:bg-violet-700 text-white transition-all"
        >
          Enviar Reevaluación
        </button>
      </Shell>
    );
  }

  // phase === 'finished'
  const questions = attempt?.questions || [];
  const finishedAnswers = result?.finishedAnswers || {};
  return (
    <Shell>
      {autoEndedForIntegrity && (
        <div className="bg-rose-950/40 border border-rose-800 rounded-xl p-4 mb-4 text-left">
          <p className="text-rose-300 font-bold text-sm">⚠️ Tu reevaluación terminó automáticamente</p>
          <p className="text-rose-400/90 text-xs mt-1">
            Saliste de esta pestaña más de una vez durante el intento, así que se envió con lo que tenías
            respondido hasta ese momento.
          </p>
        </div>
      )}
      <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center mb-4">
        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Resultado</p>
        <p className="text-4xl font-black text-emerald-400">{result?.score}%</p>
      </div>
      <div className="space-y-2">
        {questions.map((q, idx) => {
          const rawAnswer = finishedAnswers[idx] || '';
          // vocab_recall gets the same partial-credit grading gradeAnswers
          // used to compute the score (see reassessmentData.js) — everything
          // else stays the original exact-match check, unchanged.
          let credit;
          if (q.type === 'vocab_recall') {
            credit = gradeVocabRecallAnswer(rawAnswer, q.forma || '').credit;
          } else {
            const userVal = rawAnswer.trim().toLowerCase();
            const allowed = (q.forma || '').toLowerCase().split(/[/|;,]/).map((a) => a.trim());
            credit = allowed.includes(userVal) ? 1 : 0;
          }
          const correct = credit === 1;
          const isHalf = credit === 0.5;
          return (
            <div
              key={idx}
              className={`p-3 rounded-xl border ${
                correct
                  ? 'bg-emerald-950/30 border-emerald-700'
                  : isHalf
                  ? 'bg-amber-950/30 border-amber-700'
                  : 'bg-rose-950/30 border-rose-700'
              }`}
            >
              <p className="text-xs font-bold text-slate-300">
                {q.type === 'sentence_recall' ? (
                  q.subject
                ) : q.type === 'vocab_recall' ? (
                  <>Traduce: {q.prompt}</>
                ) : (
                  <>
                    {q.sujeto} ({q.palabra}, {q.tense})
                  </>
                )}
              </p>
              <p className="text-sm">
                Tu respuesta: <span className="font-bold">{rawAnswer || '—'}</span>
                {isHalf && <span className="text-amber-400 font-bold"> · ½ punto</span>}
                {!correct && <span className="text-emerald-400 font-bold"> · Correcta: {q.forma}</span>}
              </p>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}
