import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import AccentToolbar from '../components/AccentToolbar';
import { NightSky, Constellation } from '../components/scenes/NightSky';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection, getCachedBucketedCollection, getCachedDoc } from '../utils/firestoreCache';
import { fetchRecuperacionDoc } from '../utils/recuperacionData';
import {
  fetchReassessmentAttempt,
  startReassessmentAttempt,
  saveReassessmentAnswers,
  finishReassessmentAttempt,
  markQuizPointsAwarded,
  reassertActiveReassessmentLock,
  logReassessmentTabSwitch,
  gradeAnswers,
  gradeQuestionCredit,
  questionReview,
  countViolationEpisodes,
} from '../utils/reassessmentData';
import { awardPoints } from '../utils/pointsHelper';
import { getQuizPointScale, computeQuizBonusPoints } from '../utils/quizPoints';
import { fetchClassSchedule, fetchScheduleOverrideForDate, mergeScheduleBlocks, isReassessmentWindowOpen, isQuizStartWindowOpen } from '../utils/classSchedule';
import { drawExamQuestions, shuffleExam, countLabel } from '../utils/examQuestions';
import { VERSIONS, examVersion, otherVersion, versionFor } from '../utils/examVersions';
import { fetchGateCircles } from '../utils/evaluaciones';
import { fetchClassRecords, isMatchingQuiz, sectionQuizzes, windowAfter, writtenQuizzesOn } from '../utils/classQuizzes';
import MatchingExam from '../components/evaluacion/MatchingExam';

// `hideNav` drops the "← Volver" link while an attempt is in_progress —
// it would be a dead end anyway (ReassessmentLockGuard bounces any other
// route straight back here while the lockout flag is set), so showing a
// working-looking way to leave the exam is just confusing during lockout.
// `title`/`backTo` differ between the two routes this engine serves — a
// quiz taken cold via /examen never went through Recuperación, so "back"
// means the Dashboard, not /recuperacion.
const Shell = ({ children, hideNav = false, title = '🎯 Reevaluación', backTo = '/recuperacion' }) => (
  <div className="min-h-screen p-4 md:p-8 text-white">
    <NightSky />
    <div className="relative z-10 max-w-2xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-xl! m-0! tracking-normal! font-black! text-white!">{title}</h1>
        {!hideNav && (
          <Link to={backTo} className="text-slate-400 hover:text-white font-bold text-xs bg-slate-800 px-4 py-2 rounded-xl border border-slate-700">
            ← Volver
          </Link>
        )}
      </div>
      {children}
    </div>
  </div>
);

// The single shared engine behind TWO routes, Dec 2026:
// - `/reevaluacion/:circleId` (requireGatePass=true, the default) — the
//   original retake flow, reached after passing the recuperación gate (see
//   Recuperacion.jsx, which links here once a circle is both `passed` and
//   has a reassessment_configs doc). Unchanged.
// - `/examen/:circleId` (requireGatePass=false) — the on-site QUIZ itself,
//   taken cold as a student's first attempt (no recuperación prerequisite).
//   Everything else about the engine — config sourcing, question
//   generation, the class-schedule window, the timer, the two-strike
//   tab-switch lockout, grading — is identical either way; a quiz IS just a
//   reassessment attempt with the gate check skipped, which is exactly why
//   reusing this engine (rather than building a parallel one) was the
//   right call. Once a circle has one finished attempt (quiz or reassess),
//   this engine already refuses a second one on its own — see the
//   `existingAttempt.status === 'finished'` branch below — a student
//   needing a real retake still needs a teacher to reset it via
//   TeacherRecuperacionTab.jsx's "🔄 Reiniciar" (unchanged, deliberately
//   not self-service).
// When a student may START differs too. A reevaluación opens during any of
// their own class periods. An exam opens only on the class day it's
// scheduled for, at that section's exam start time (config/class_schedule),
// so knowing the address isn't enough to see it early. A teacher's
// per-student "open now" bypasses either one.
//
// An admin always gets a PRACTICE RUN (`isPreview`) of either route: any
// day, any time, as often as they like, and nothing is saved. Once
// started, userData.activeReassessment locks the student into this page
// site-wide (see ReassessmentLockGuard) until they submit, time runs out,
// or a teacher intervenes; tab-switch/blur events are logged for the
// teacher to see next to the score. No points are awarded here, same as
// the gate itself (see
// recuperacionData.js's own top comment) — a reassessment/quiz replaces an
// official Schoology grade, it isn't a points-earning activity. By design
// this is a single official attempt: once `finished`, it shows the result
// and does not offer a retake.
export default function ReassessmentEngine({ requireGatePass = true }) {
  const { circleId } = useParams();
  const { currentUser, userData } = useAuth();
  const uid = currentUser?.uid;
  const isPreview = userData?.role === 'admin';
  const studentName = `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim() || userData?.email || 'Estudiante';
  // Which route this attempt's lock should bounce back to — see
  // ReassessmentLockGuard.jsx, which reads this straight off the saved
  // lock rather than hardcoding '/reevaluacion'.
  const routePath = requireGatePass ? '/reevaluacion' : '/examen';
  // User-facing copy differs between the two routes — a student taking the
  // quiz cold via /examen never heard the word "reevaluación" (that's the
  // RETAKE, reached only after recuperación); calling it that here would
  // read as "wait, haven't I already failed something?".
  const shellTitle = requireGatePass ? '🎯 Reevaluación' : '📝 Examen';
  const studentBackTo = requireGatePass ? '/recuperacion' : '/';
  const shellBackTo = isPreview ? `/admin-reassessment-config?circle=${encodeURIComponent(circleId)}` : studentBackTo;
  const nounCap = requireGatePass ? 'Reevaluación' : 'Examen'; // bare noun, for titles/buttons (no article needed)
  const elLaNoun = requireGatePass ? 'la reevaluación' : 'el examen'; // "cargar ___"
  const estaEsteNoun = requireGatePass ? 'esta reevaluación' : 'este examen'; // "___ todavía no está configurada/o"
  const tuNoun = requireGatePass ? 'tu reevaluación' : 'tu examen'; // "___ terminó automáticamente"

  const enNoun = requireGatePass ? 'reassessment' : 'exam';

  const [phase, setPhase] = useState('loading'); // loading | gate_locked | no_config | window_closed | ready | in_progress | finished
  const [windowInfo, setWindowInfo] = useState(null);
  const [overrideUntil, setOverrideUntil] = useState(null);
  const [config, setConfig] = useState(null);
  const [earlierTry, setEarlierTry] = useState(null); // an attempt the teacher reset, or nothing
  const [previewVersion, setPreviewVersion] = useState('A');
  const [verbGroupsById, setVerbGroupsById] = useState({});
  const [masterVerbsMap, setMasterVerbsMap] = useState({});
  const [sentenceBank, setSentenceBank] = useState([]);
  const [vocabulary, setVocabulary] = useState([]);
  const [textbook, setTextbook] = useState(''); // the book this circle practices
  const [attempt, setAttempt] = useState(null); // { questions, answers, expiresAt, ... }
  const [errorMessage, setErrorMessage] = useState('');

  const [answers, setAnswers] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [result, setResult] = useState(null); // { score, finishedAnswers }
  const [showStrikeWarning, setShowStrikeWarning] = useState(false);
  const [autoEndedForIntegrity, setAutoEndedForIntegrity] = useState(false);
  // One-at-a-time flow — quiz (/examen) only, per Scott's test-security
  // request; /reevaluacion keeps the original all-questions-on-one-page
  // layout untouched (see the `requireGatePass` branch in the in_progress
  // render below).
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const saveTimeoutRef = useRef(null);
  // Whichever question input the student last focused — AccentToolbar has
  // no idea which input is "active" on its own, it just calls back here
  // with the clicked character. Plain ref (not state): updating it should
  // never trigger a re-render, it's only ever read at click time.
  const activeInputRef = useRef({ el: null, idx: null });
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
        const [recupDoc, configSnap, calSnap, scheduleBlocks, overrideBlocks, groups, verbsArray, sentences, vocabItems, existingAttempt, practicePath] = await Promise.all([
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
          getCachedDoc('practice_pods', circleId.split('__')[0]),
        ]);

        setVerbGroupsById(Object.fromEntries(groups.map((g) => [g.id, g])));
        const verbsMap = {};
        verbsArray.forEach((v) => {
          verbsMap[v.id] = v;
        });
        setMasterVerbsMap(verbsMap);
        setSentenceBank(sentences);
        setVocabulary(vocabItems);
        setTextbook(practicePath?.textbook || '');

        const cfg = configSnap.exists() ? configSnap.data() : null;
        setConfig(cfg);

        if (isPreview) {
          setPhase(cfg ? 'ready' : 'no_config');
          return;
        }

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
          reassertActiveReassessmentLock(uid, circleId, existingAttempt.expiresAt, routePath).catch((err) =>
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

        setEarlierTry(existingAttempt?.history?.length ? existingAttempt : null);
        if (requireGatePass && !recupDoc?.passed) {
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
        let windowResult;
        if (requireGatePass) {
          windowResult = isReassessmentWindowOpen(userData?.section, effectiveBlocks, todaysCiclo);
        } else {
          // The same answer the Evaluación card gives (see classQuizzes.js).
          const [circles, configDocs, records] = await Promise.all([
            fetchGateCircles(userData?.course),
            getCachedCollection('reassessment_configs'),
            fetchClassRecords(userData?.section),
          ]);
          const configs = { ...Object.fromEntries(configDocs.map((c) => [c.id, c])), [circleId]: cfg };
          const quizzes = sectionQuizzes(userData?.section, { circles, configs, records, calendar: calendarArray });
          const todays = writtenQuizzesOn(todayStr, quizzes);
          const place = todays.findIndex((q) => q.circle.id === circleId);
          if (place < 0) {
            const isOral = quizzes.some((q) => q.oral && q.circle.id === circleId);
            windowResult = { open: false, reason: isOral ? 'oral' : 'not_today', block: null };
          } else {
            const before = todays[place - 1]?.circle;
            const earlier = before && { label: before.evalLabel, attempt: await fetchReassessmentAttempt(uid, before.id) };
            windowResult = windowAfter(isQuizStartWindowOpen(userData?.section, effectiveBlocks, todaysCiclo), earlier);
            // Some días meet twice: by the second date the class has seen it.
            windowResult = { ...windowResult, secondDate: todays[place].dates[0] < todayStr };
          }
        }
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
        setErrorMessage(`Hubo un error al cargar ${elLaNoun}.`);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, circleId, requireGatePass]);

  // An exam stops when class does, even for someone who started late.
  const examSeconds = () => {
    const limit = config.timeLimitSeconds || 900;
    if (requireGatePass || isPreview || overrideUntil || !windowInfo?.open || !windowInfo.classEndsAt) return limit;
    return Math.min(limit, Math.max(0, Math.round((windowInfo.classEndsAt - new Date()) / 1000)));
  };

  // Which of the exam's two versions this student gets (see examVersions.js).
  // Someone starting late, or for the second time, gets the one they haven't
  // seen. A retake (/reevaluacion) always draws its own questions.
  const wantedVersion = () => {
    if (isPreview) return previewVersion;
    if (earlierTry?.version) return otherVersion(earlierTry.version);
    return versionFor(userData?.section, { late: Boolean(earlierTry || windowInfo?.secondDate) || (Boolean(overrideUntil) && !windowInfo?.open) });
  };
  const exam = requireGatePass ? { version: null, questions: [] } : examVersion(config, wantedVersion());

  const handleStart = async () => {
    setErrorMessage('');
    // The page may have been sitting open since the window was.
    const stillOpen = (windowInfo?.open && new Date() <= windowInfo.closesAt) || (overrideUntil && new Date() <= new Date(overrideUntil));
    if (!requireGatePass && !isPreview && !stillOpen) {
      setWindowInfo({ ...windowInfo, open: false, reason: 'closed' });
      setPhase('window_closed');
      return;
    }
    try {
      // The quiz (/examen) uses a curated, fixed question SET when the
      // teacher has saved one — everyone in a class gets the identical
      // questions, just shuffled into a different order, so nobody's
      // random draw is harder/easier than anyone else's. /reevaluacion
      // always uses the random generators below regardless of whether a
      // curated set exists for this circle — that's the retake's deal.
      let generated;
      if (exam.questions.length) {
        generated = shuffleExam(exam.questions);
      } else {
        // Shuffled so each kind of question isn't clustered together.
        const source = { verbGroupsById, masterVerbsMap, sentenceBank, vocabulary };
        generated = shuffleExam(drawExamQuestions(config, source, textbook));
      }
      if (!requireGatePass && isMatchingQuiz(config.evalLabel, config) && generated.every((q) => q.type === 'vocab_recall')) {
        generated = generated.map((q) => ({ ...q, format: 'matching' }));
      }
      if (generated.length === 0) {
        setErrorMessage('No se pudieron generar preguntas — avísale a tu profesor.');
        return;
      }
      const meta = { course: config.course, section: userData?.section, studentName, circleId, evalLabel: config.evalLabel, version: exam.version };
      const seconds = examSeconds();
      const newAttempt = isPreview
        ? { questions: generated }
        : await startReassessmentAttempt(uid, meta, generated, seconds, routePath);
      setAttempt(newAttempt);
      setAnswers({});
      setCurrentQuestionIndex(0);
      setRemainingSeconds(seconds);
      if (isPreview) {
        strikeCountRef.current = 0;
        lastEpisodeAtRef.current = null;
        setAutoEndedForIntegrity(false);
      }
      setPhase('in_progress');
    } catch (err) {
      console.error('Error starting reassessment:', err);
      setErrorMessage(`No se pudo empezar ${elLaNoun}. Intenta de nuevo.`);
    }
  };

  const updateAnswers = (changes) => {
    const next = { ...answers, ...changes };
    setAnswers(next);
    if (isPreview) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveTimeoutRef.current = null;
      saveReassessmentAnswers(uid, circleId, next).catch((err) => console.error('Error saving answers:', err));
    }, 800);
  };

  const updateAnswer = (idx, value) => updateAnswers({ [idx]: value });

  // AccentToolbar calls back with just the clicked character — it has no
  // idea which question is active, so the splice-at-cursor math and the
  // actual answer update both live here, same technique
  // GramaticaSequencer.jsx's `applyFormat` already uses for its bold/
  // italic toolbar (selectionStart/selectionEnd, splice, then
  // requestAnimationFrame to refocus and restore the cursor one character
  // past the insertion point). A no-op if nothing's focused yet.
  const handleInsertAccent = (char) => {
    const { el, idx } = activeInputRef.current;
    if (!el || idx == null) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const current = answers[idx] || '';
    updateAnswer(idx, current.slice(0, start) + char + current.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + char.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = async () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    const questions = attempt?.questions || [];
    const graded = gradeAnswers(questions, answers);
    if (isPreview) {
      setShowStrikeWarning(false);
      setShowSubmitConfirm(false);
      setResult({ score: graded.score, finishedAnswers: answers });
      setPhase('finished');
      return;
    }
    try {
      await finishReassessmentAttempt(uid, circleId, { answers, score: graded.score });
      // Quiz-only bonus ranking points (never /reevaluacion) — pays out
      // once per circle, ever. `attempt.quizPointsAwarded` already reads
      // `true` on a teacher-reset retake (clearReassessmentAttempt never
      // touches that field), so this naturally never re-fires.
      if (!requireGatePass && !attempt?.quizPointsAwarded) {
        const scale = await getQuizPointScale();
        const bonus = computeQuizBonusPoints(graded.score, scale);
        if (bonus > 0) {
          await awardPoints(uid, bonus);
        }
        await markQuizPointsAwarded(uid, circleId);
      }
    } catch (err) {
      console.error('Error finishing reassessment:', err);
    }
    setResult({ score: graded.score, finishedAnswers: answers });
    setPhase('finished');
  };

  // One-at-a-time (quiz-only) navigation. On any question before the last,
  // Enter/"Siguiente" just advances the index — `answers[idx]` already
  // persists whatever was typed, so going back and forth never loses it.
  // On the LAST question, it does NOT submit directly — it opens the
  // confirm-submit modal, which is the one dedicated extra click Scott
  // asked for ("are you sure?") before a real handleSubmit() call.
  const goNext = () => {
    const total = (attempt?.questions || []).length;
    if (currentQuestionIndex >= total - 1) {
      setShowSubmitConfirm(true);
    } else {
      setCurrentQuestionIndex((i) => i + 1);
    }
  };

  const goBack = () => {
    setCurrentQuestionIndex((i) => Math.max(0, i - 1));
  };

  const handleConfirmSubmit = () => {
    setShowSubmitConfirm(false);
    handleSubmit();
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
      if (!isPreview) {
        logReassessmentTabSwitch(uid, circleId, type).catch((err) => console.error('Error logging tab switch:', err));
      }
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
  }, [phase, uid, circleId, isPreview]);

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

  // Shared per-question card (prompt + translation + input), used by both
  // the all-at-once layout (/reevaluacion) and the one-at-a-time layout
  // (/examen) — the per-type display logic (verb/sentence_recall/
  // vocab_recall) only needs to live once. `onInputKeyDown` is optional so
  // the all-at-once layout (no Enter-to-advance) can omit it.
  const renderQuestionCard = (q, idx, { onInputKeyDown } = {}) => (
    <div key={idx} className="bg-white text-slate-900 p-4 rounded-xl">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-black uppercase text-slate-600">
          {idx + 1}.{' '}
          {q.bonus && (
            <span className="bg-amber-100 text-amber-800 text-xs font-black px-2 py-0.5 rounded-full mr-1">⭐ Extra</span>
          )}
          {q.type === 'sentence_recall' ? (
            // The authored line already carries its own infinitive/subject
            // hint (e.g. "hablar (yo) - todos los días ________") — unlike
            // the verb-group format below, it needs no extra badge
            // appended.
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
        onFocus={(e) => { activeInputRef.current = { el: e.target, idx }; }}
        onKeyDown={onInputKeyDown}
        placeholder="Escribe la forma conjugada..."
        className="w-full p-2.5 border-2 border-slate-300 rounded-lg text-sm font-bold outline-none focus:border-violet-500"
      />
    </div>
  );

  const WINDOW_REASON_LABEL = {
    no_section: 'Tu cuenta no tiene una sección de clase asignada — avísale a tu profesor.',
    no_ciclo_today: 'Hoy no es un día de clase regular.',
    wrong_day: `Hoy no es el día de tu clase para ${estaEsteNoun}.`,
    no_schedule: 'Tu profesor todavía no ha configurado el horario para tu sección.',
    outside_window: 'Fuera del horario de tu clase.',
    not_today: 'Este examen solo se abre el día de la evaluación, durante tu clase.',
    not_yet: 'El examen todavía no empieza.',
    oral: 'Este examen es oral: se hace en clase, hablando.',
    after_first: `Se abre cuando termines ${windowInfo?.waitingFor || 'el otro examen de hoy'}.`,
    closed: 'Ya cerró la ventana para empezar el examen — avísale a tu profesor.',
  };

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <p className="text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando {nounCap.toLowerCase()}...</p>
      </div>
    );
  }

  if (phase === 'gate_locked') {
    return (
      <Shell title={shellTitle} backTo={shellBackTo}>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center">
          <p className="text-lg font-bold text-amber-400 mb-2">🔒 Primero debes aprobar la recuperación</p>
          <p className="text-sm text-slate-400">Completa la reflexión y práctica para esta evaluación antes de intentar la reevaluación.</p>
        </div>
      </Shell>
    );
  }

  if (phase === 'no_config') {
    return (
      <Shell title={shellTitle} backTo={shellBackTo}>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center">
          <p className="text-lg font-bold text-slate-300">
            {requireGatePass ? 'Esta reevaluación todavía no está configurada.' : 'Este examen todavía no está configurado.'}
          </p>
        </div>
      </Shell>
    );
  }

  if (phase === 'window_closed') {
    const block = windowInfo?.block;
    return (
      <Shell title={shellTitle} backTo={shellBackTo}>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center">
          <p className="text-lg font-bold text-amber-400 mb-2">⏰ No disponible en este momento</p>
          <p className="text-sm text-slate-400 mb-3">{WINDOW_REASON_LABEL[windowInfo?.reason] || 'No disponible ahora mismo.'}</p>
          {block && (
            <p className="text-xs text-slate-500 font-mono">
              {requireGatePass
                ? `Disponible de ${block.start} a ${block.end} (${block.section})`
                : block.quizStartTime && `Empieza a las ${block.quizStartTime} (${block.section})`}
            </p>
          )}
        </div>
      </Shell>
    );
  }

  if (phase === 'ready') {
    const curatedCount = exam.questions.length;
    const questionCount = curatedCount
      ? countLabel(exam.questions)
      : countLabel([...(config.groups || []), ...(config.sentenceBlocks || []), ...(config.vocabBlocks || [])], (r) => r.count);
    return (
      <Shell title={shellTitle} backTo={shellBackTo}>
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 text-center space-y-4">
          {isPreview ? (
            <div className="bg-sky-950/50 border border-sky-700 rounded-xl p-4">
              <p className="text-lg font-bold text-sky-300">👁️ Vista previa</p>
              <p className="text-xs text-sky-200/80 mt-1">
                Así lo ven tus estudiantes. Puedes hacerlo cualquier día y a cualquier hora; no se guarda nada.
              </p>
              {!requireGatePass && !curatedCount && (
                <p className="text-xs text-amber-300 font-bold mt-2">
                  ⚠️ Todavía no has guardado las preguntas de este examen: cada estudiante recibiría preguntas distintas al azar.
                </p>
              )}
              {config.curatedQuestionsB?.length > 0 && !requireGatePass && (
                <div className="flex justify-center gap-2 mt-3" role="group" aria-label="Versión del examen">
                  {VERSIONS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={previewVersion === v}
                      onClick={() => setPreviewVersion(v)}
                      className={`rounded-lg px-4 py-2 text-sm font-bold ${previewVersion === v ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}
                    >
                      Versión {v}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-lg font-bold text-emerald-400">✅ Disponible ahora</p>
          )}
          {overrideUntil && !windowInfo?.open && (
            <p className="text-xs text-violet-400 font-bold">
              🔓 Tu profesor te abrió acceso especial hasta las {new Date(overrideUntil).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
            </p>
          )}
          <p className="text-sm text-slate-400">{config.evalLabel}</p>
          <p className="text-xs text-slate-500 font-mono">
            {questionCount} · {Math.max(1, Math.round(examSeconds() / 60))} minutos
          </p>
          {!requireGatePass && isMatchingQuiz(config.evalLabel, config) && (
            <p className="text-sm font-bold text-sky-300">Emparejar: une cada palabra con su traducción.</p>
          )}
          <p className="text-xs text-amber-400 font-bold">
            Una vez que empieces, el tiempo corre — no podrás pausar.
          </p>
          <div className="bg-rose-950/40 border border-rose-800 rounded-xl p-4 text-left">
            <p className="text-rose-300 font-bold text-sm">
              ⚠️ Do not leave this tab during the {enNoun}.
            </p>
            <p className="text-rose-400/90 text-xs mt-1">
              The first time you switch tabs, minimize, or click into another window, you'll get a warning. The
              second time, your {enNoun} ends and submits automatically with whatever you've answered so far.
            </p>
          </div>
          {errorMessage && <p className="text-xs text-rose-400 font-bold">{errorMessage}</p>}
          <button
            onClick={handleStart}
            className="w-full px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-violet-600 hover:bg-violet-700 text-white transition-all"
          >
            Comenzar {nounCap}
          </button>
        </div>
      </Shell>
    );
  }

  if (phase === 'in_progress') {
    const questions = attempt?.questions || [];
    const isMatching = !requireGatePass && questions.length > 0 && questions.every((q) => q.format === 'matching');
    const unanswered = questions.filter((_, idx) => !(answers[idx] || '').trim()).length;
    return (
      <Shell title={shellTitle} backTo={shellBackTo} hideNav>
        <div className="sticky top-0 z-10 bg-slate-900 border border-slate-700 rounded-2xl p-4 mb-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{config.evalLabel}</span>
            <span className={`font-mono font-black text-lg ${remainingSeconds <= 30 ? 'text-rose-400' : 'text-sky-400'}`}>
              ⏱ {formatTime(remainingSeconds)}
            </span>
          </div>
          <p className="text-rose-400 font-bold text-[11px] mt-2 text-center">
            ⚠️ Stay on this tab — a second time ends your {enNoun} automatically.
          </p>
        </div>
        <Constellation
          lit={questions.map((_, idx) => !!(answers[idx] || '').trim())}
          current={requireGatePass || isMatching ? -1 : currentQuestionIndex}
          label={`${questions.filter((_, idx) => (answers[idx] || '').trim()).length} de ${questions.length} preguntas respondidas`}
        />
        {!isMatching && <AccentToolbar onInsert={handleInsertAccent} />}
        {showStrikeWarning && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center border-4 border-rose-500">
              <div className="text-5xl mb-3">⚠️</div>
              <h3 className="text-xl font-black text-rose-600 mb-2">You left the tab</h3>
              <p className="text-sm text-slate-600 font-bold mb-6">
                This is your one warning. If it happens again, your {enNoun} will end and submit automatically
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
        {requireGatePass ? (
          <>
            <div className="space-y-3">{questions.map((q, idx) => renderQuestionCard(q, idx))}</div>
            <button
              onClick={handleSubmit}
              className="w-full mt-4 px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-violet-600 hover:bg-violet-700 text-white transition-all"
            >
              Enviar {nounCap}
            </button>
          </>
        ) : isMatching ? (
          <>
            <MatchingExam questions={questions} answers={answers} onChange={updateAnswers} />
            <button
              onClick={() => setShowSubmitConfirm(true)}
              className="w-full mt-5 px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-violet-600 hover:bg-violet-700 text-white transition-all"
            >
              Revisar y Enviar
            </button>
          </>
        ) : (
          <>
            <p className="text-center text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
              Pregunta {currentQuestionIndex + 1} de {questions.length}
            </p>
            {renderQuestionCard(questions[currentQuestionIndex], currentQuestionIndex, {
              onInputKeyDown: (e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  goNext();
                }
              },
            })}
            <div className="flex gap-3 mt-4">
              <button
                onClick={goBack}
                disabled={currentQuestionIndex === 0}
                className="flex-1 px-6 py-4 rounded-2xl font-black uppercase tracking-widest text-sm bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                ← Anterior
              </button>
              <button
                onClick={goNext}
                className="flex-1 px-6 py-4 rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg bg-violet-600 hover:bg-violet-700 text-white transition-all"
              >
                {currentQuestionIndex >= questions.length - 1 ? 'Revisar y Enviar' : 'Siguiente →'}
              </button>
            </div>
          </>
        )}
        {showSubmitConfirm && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-[200] p-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center border-4 border-violet-500">
              <div className="text-5xl mb-3">📝</div>
              <h3 className="text-xl font-black text-slate-900 mb-2">¿Seguro que quieres enviar?</h3>
              <p className="text-sm text-slate-600 font-bold mb-6">
                {isMatching && unanswered > 0 && <>{unanswered === 1 ? 'Te falta 1 palabra' : `Te faltan ${unanswered} palabras`} por emparejar. </>}
                No podrás cambiar tus respuestas después de enviar {tuNoun}.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowSubmitConfirm(false)}
                  className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-700 font-black py-3 rounded-xl uppercase tracking-wide text-sm transition-colors"
                >
                  Revisar de nuevo
                </button>
                <button
                  onClick={handleConfirmSubmit}
                  className="flex-1 bg-violet-600 hover:bg-violet-700 text-white font-black py-3 rounded-xl uppercase tracking-wide text-sm transition-colors"
                >
                  Sí, enviar
                </button>
              </div>
            </div>
          </div>
        )}
      </Shell>
    );
  }

  // phase === 'finished'
  const questions = attempt?.questions || [];
  const finishedAnswers = result?.finishedAnswers || {};
  return (
    <Shell title={shellTitle} backTo={shellBackTo}>
      {autoEndedForIntegrity && (
        <div className="bg-rose-950/40 border border-rose-800 rounded-xl p-4 mb-4 text-left">
          <p className="text-rose-300 font-bold text-sm">⚠️ {tuNoun.charAt(0).toUpperCase() + tuNoun.slice(1)} terminó automáticamente</p>
          <p className="text-rose-400/90 text-xs mt-1">
            Saliste de esta pestaña más de una vez durante el intento, así que se envió con lo que tenías
            respondido hasta ese momento.
          </p>
        </div>
      )}
      <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center mb-4">
        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Resultado</p>
        <p className="text-4xl font-black text-emerald-400">{result?.score}%</p>
        {attempt?.oral && <p className="mt-2 text-sm font-bold text-slate-300">Examen oral: ¡tu clase lo aprobó hablando español!</p>}
        {isPreview && (
          <div className="mt-4 space-y-3">
            <p className="text-xs font-bold text-sky-300">👁️ Vista previa: no se guardó nada.</p>
            <button
              type="button"
              onClick={() => setPhase('ready')}
              className="px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs bg-violet-600 hover:bg-violet-700 text-white transition-colors"
            >
              Probar otra vez
            </button>
          </div>
        )}
      </div>
      <div className="space-y-2">
        {questions.map((q, idx) => {
          const rawAnswer = finishedAnswers[idx] || '';
          const { credit } = gradeQuestionCredit(q, rawAnswer, {}, idx);
          const review = questionReview(q);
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
                {review.asked}
              </p>
              <p className="text-sm">
                Tu respuesta: <span className="font-bold">{rawAnswer || '—'}</span>
                {isHalf && <span className="text-amber-400 font-bold"> · ½ punto</span>}
                {!correct && <span className="text-emerald-400 font-bold"> · Correcta: {review.answer}</span>}
              </p>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}
