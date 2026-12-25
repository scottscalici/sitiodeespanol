import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  arrayRemove,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { useAuth } from '../context/AuthContext';
import { getWeekKey, getMonthKey, getTodayDateKey, bumpStreak, isAdminPreview } from '../utils/pointsHelper';
import { computeChestAward } from '../utils/chests';
import { applyActiveMultiplier, multiplierFieldUpdate } from '../utils/perkMultiplier';
import { applyStreakFreeze } from '../utils/perkStreakFreeze';
import { getCachedBucketedCollection } from '../utils/firestoreCache';
import { generateVerbQuestions } from '../utils/verbQuestionGenerator';
import { vocabOnlyWarmupId } from '../utils/warmupBreakdown';
import ForgeScene from '../components/ForgeScene';
import { ForgeStamp } from '../components/ForgeCardDecorations';

const sameText = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

export default function CalentamientoEngine({ onClose }) {
  const { courseId, targetDia } = useParams();
  const { userData, refreshUserData } = useAuth();
  const navigate = useNavigate();
  const [warmupData, setWarmupData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Engine States
  const [currentModule, setCurrentModule] = useState(1);
  const [completedModules, setCompletedModules] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  // Verb Module States
  const [verbInputs, setVerbInputs] = useState({});
  const [verbResults, setVerbResults] = useState({});
  // Which verb page (by its 1-based currentModule number) was JUST checked,
  // with no answer edited since — lets pressing Enter in a verb input do
  // double duty: the first Enter on a page checks it (same as clicking
  // "Revisar Bloque"), and a second Enter (nothing changed in between)
  // advances to the next page (same as "Siguiente"), so a student can keep
  // both hands on the keyboard instead of reaching for the mouse twice per
  // page. Cleared the instant any verb input on the page changes, so
  // editing an answer after checking always forces a fresh re-check before
  // Enter will advance again — this matters because the FINAL grade reads
  // whatever's in verbResults at finish time, which only updates on an
  // actual check, not on every keystroke.
  const [justCheckedModule, setJustCheckedModule] = useState(null);

  // Diagnostic Tracking States
  const [checkedOnce, setCheckedOnce] = useState({}); 
  const [firstAttemptErrors, setFirstAttemptErrors] = useState([]);

  // Vocab Station States
  const [vocabPhase, setVocabPhase] = useState('preview'); // 'preview', 'match', 'done'
  const [shuffledEngAnswers, setShuffledEngAnswers] = useState([]);
  // { side: 'es'|'en', card } — either side can be clicked first (see
  // handleMatchAttempt below); this replaces an earlier Spanish-only
  // `selectedSpanishCard`, which silently did nothing if a student tapped
  // the English side first.
  const [selectedCard, setSelectedCard] = useState(null);
  const [matchedPairs, setMatchedPairs] = useState([]);

  // Final-score auto-save tracking (fires once, no manual click required)
  const autoSavedRef = useRef(false);
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [pointsAwarded, setPointsAwarded] = useState(null);
  const [speedBonusAwarded, setSpeedBonusAwarded] = useState(0);
  const vocabSkippedAtStartRef = useRef(false);

  // A freshly-generated random verb set for a redo of an already-completed
  // verb set — reproduces the admin's original group/tense/subject recipe
  // (configBlocks) rather than repeating the exact same fixed questions.
  // Stays null on a first attempt, where the curated bakedQuestions are used.
  const [sessionVerbs, setSessionVerbs] = useState(null);

  // In-app feedback modal (replaces native alert() popups)
  const [feedbackModal, setFeedbackModal] = useState(null); // { tone, emoji, title, message }
  const closeFeedbackModal = () => {
    setFeedbackModal(null);
    popVerbSparks();
  };

  // The forge behind the page (see ForgeScene). It heats up when the student
  // moves on to a page they hadn't reached, not when they check one, since the
  // feedback modal covers the screen at that moment. Going back never cools it.
  const forgeRef = useRef(null);
  const [pagesDone, setPagesDone] = useState(0);
  if (currentModule - 1 > pagesDone) setPagesDone(currentModule - 1);

  const popSparks = (element, count) => {
    const box = element.getBoundingClientRect();
    forgeRef.current?.burst(box.left + box.width / 2, box.top, count);
  };

  // Verbs newly correct in the last check, waiting for the modal to close.
  const verbSparksRef = useRef([]);
  const popVerbSparks = () => {
    verbSparksRef.current.forEach((index) => {
      const box = document.querySelector(`[data-verb-index="${index}"]`);
      if (box) popSparks(box, 6);
    });
    verbSparksRef.current = [];
  };

  // Each new vocab match pops sparks from both of its cards.
  useLayoutEffect(() => {
    const word = matchedPairs[matchedPairs.length - 1];
    if (!word) return;
    document.querySelectorAll('[data-match-word]').forEach((card) => {
      if (card.dataset.matchWord === word) popSparks(card, 5);
    });
  }, [matchedPairs]);

  // Without this, the dashboard card stays cold until the next 30s poll.
  useEffect(() => {
    return () => {
      refreshUserData();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When a student reopens an already-graded warmup and we have their
  // submitted answers saved, we ask whether they want to review/edit them
  // or practice with a brand new set — rather than silently picking for them.
  const [restartChoice, setRestartChoice] = useState(null); // null | { draft, grade }

  // Reset Vocab States when moving to a new module
  useEffect(() => {
    setVocabPhase('preview');
    setMatchedPairs([]);
    setSelectedCard(null);
    setShuffledEngAnswers([]);
  }, [currentModule]);

  // 1. Fetch the baked warmup documents dynamically from BOTH collections
  useEffect(() => {
    if (!targetDia || !courseId) return;

    const fetchCombinedWarmup = async () => {
      try {
        let verbsData = null;
        let vocabData = null;
        let mainDocId = null;
        let vocabDocId = null;

        const formattedCourse = String(courseId).toLowerCase();
        const targetDiaNum = Number(targetDia);

        const verbsQuery = query(
          collection(db, 'calentamientos'),
          where('dia', '==', targetDiaNum),
          where('course', '==', formattedCourse)
        );

        const vocabQuery = query(
          collection(db, 'dailyVocabWarmups'),
          where('dia', '==', targetDiaNum),
          where('course', '==', formattedCourse)
        );

        const [verbsSnap, vocabSnap] = await Promise.all([
          getDocs(verbsQuery),
          getDocs(vocabQuery),
        ]);

        if (!verbsSnap.empty) {
          verbsData = verbsSnap.docs[0].data();
          mainDocId = verbsSnap.docs[0].id;
        }

        if (!vocabSnap.empty) {
          vocabData = vocabSnap.docs[0].data();
          vocabDocId = vocabSnap.docs[0].id;
        }

        if (verbsData || vocabData) {
          setWarmupData({
            dia: targetDiaNum,
            course: formattedCourse,
            title: verbsData?.title || vocabData?.name || `Día ${targetDiaNum}`,
            docId: mainDocId || vocabOnlyWarmupId(formattedCourse, targetDiaNum),
            // Vocab is shared across verb-set redos for the same day, so its
            // own completion is tracked by this id, not the verb doc's id.
            vocabDocId: vocabDocId || vocabOnlyWarmupId(formattedCourse, targetDiaNum),
            bakedQuestions: verbsData?.bakedQuestions || [],
            // The admin's original verb-group recipe — reused to draw a
            // brand new random verb set on a redo (see below).
            configBlocks: verbsData?.configBlocks || [],
            includeVosotros: verbsData?.includeVosotros || false,
            // One card per Spanish word. Matches are tracked by the word itself,
            // so a repeated one can't be matched twice and the page never ends.
            sequence: (vocabData?.sequence || []).filter(
              (word, i, all) => all.findIndex((other) => sameText(other.palabra, word.palabra)) === i
            ),
          });
          setIsTimerRunning(true);
        } else {
          alert(
            `Práctica no encontrada para el Día ${targetDiaNum} (${formattedCourse.toUpperCase()}).`
          );
          if (onClose) onClose();
          else navigate('/');
        }
      } catch (err) {
        console.error('Error fetching warmup:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCombinedWarmup();
  }, [targetDia, courseId, onClose, navigate]);

  // 2. Session Timer Interval
  useEffect(() => {
    let interval = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  // 3. Restore any saved draft progress once the warmup loads, so an
  // "accidental" close doesn't erase answers the student already submitted.
  // Also sets up a redo of an already-completed verb set with a freshly
  // generated verb set (same configBlocks recipe, new random draw) instead
  // of repeating the exact same fixed questions.
  useEffect(() => {
    if (!warmupData || !userData) return;

    // Snapshot whether vocab was already done BEFORE this session started —
    // used later to pick the speed-bonus threshold. Read directly here
    // (rather than the live hasCompletedVocabBefore) so a vocab completion
    // that happens DURING this session doesn't retroactively change it.
    vocabSkippedAtStartRef.current = !!userData?.progress?.vocab_completed?.[warmupData.vocabDocId];

    const draft = userData?.progress?.warmups_draft?.[warmupData.docId];
    const alreadyCompletedThisVerbSet = !!userData?.progress?.warmups?.[warmupData.docId]?.completed;

    // Already graded, AND we have the actual submitted answers saved — let
    // the student pick review-and-edit vs. a fresh set instead of deciding
    // for them. (See handleFinishSession: a finished session's draft is kept,
    // not deleted, specifically so this is possible.)
    if (alreadyCompletedThisVerbSet && draft?.submitted) {
      setRestartChoice({
        draft,
        grade: userData?.progress?.warmups?.[warmupData.docId]?.grade,
      });
      return;
    }

    let resumed = false;

    if (draft && !draft.submitted) {
      const resume = window.confirm(
        'Encontramos respuestas guardadas de un intento anterior de este calentamiento. ¿Quieres continuar donde lo dejaste?'
      );

      if (resume) {
        resumed = true;
        if (draft.verbInputs) setVerbInputs(draft.verbInputs);
        if (draft.verbResults) setVerbResults(draft.verbResults);
        if (draft.checkedOnce) setCheckedOnce(draft.checkedOnce);
        if (draft.firstAttemptErrors) setFirstAttemptErrors(draft.firstAttemptErrors);
        if (typeof draft.completedModules === 'number') setCompletedModules(draft.completedModules);
        if (typeof draft.currentModule === 'number') setCurrentModule(draft.currentModule);
        // A draft is saved when a page is checked, before moving on from it.
        const saved = draft.completedModules || 0;
        setPagesDone(saved > 0 && saved === draft.currentModule ? saved - 1 : saved);
        // Pin the exact verb set this in-progress redo was already showing,
        // so restored verbInputs/verbResults line up with the right verbs.
        if (draft.sessionVerbs?.length) setSessionVerbs(draft.sessionVerbs);
      }
    }

    // A fresh redo (no draft to resume or review) of a verb set already
    // completed before — e.g. older data saved before submitted answers were
    // kept — gets a brand new random set from the same admin-authored
    // configBlocks, same as always.
    if (!resumed && !draft && alreadyCompletedThisVerbSet && warmupData.configBlocks?.length) {
      (async () => {
        try {
          const verbsArray = await getCachedBucketedCollection('verbs');
          const verbsMap = {};
          verbsArray.forEach((v) => {
            verbsMap[v.id] = v;
          });
          const fresh = generateVerbQuestions(warmupData.configBlocks, verbsMap, {
            includeVosotros: warmupData.includeVosotros,
          });
          if (fresh.length) setSessionVerbs(fresh);
        } catch (err) {
          console.error('Error generating a fresh verb set for redo:', err);
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warmupData]);

  // Student chose "review my answers" from the restart-choice modal. Answers
  // and diagnostic history come back, but verbResults/completedModules are
  // left blank on purpose — that forces a fresh "Revisar Bloque" click per
  // page, which is what actually re-grades anything they edit instead of
  // silently leaving the old correct/incorrect status next to a changed input.
  const handleReviewSavedAnswers = () => {
    const { draft } = restartChoice;
    if (draft.verbInputs) setVerbInputs(draft.verbInputs);
    if (draft.checkedOnce) setCheckedOnce(draft.checkedOnce);
    if (draft.firstAttemptErrors) setFirstAttemptErrors(draft.firstAttemptErrors);
    if (draft.sessionVerbs?.length) setSessionVerbs(draft.sessionVerbs);
    setCurrentModule(1);
    setRestartChoice(null);
  };

  // Student chose "practice a new set" — identical to the original
  // auto-redo behavior: a brand new random verb set, blank answers.
  const handlePracticeNewSet = async () => {
    setRestartChoice(null);
    if (!warmupData.configBlocks?.length) return;
    try {
      const verbsArray = await getCachedBucketedCollection('verbs');
      const verbsMap = {};
      verbsArray.forEach((v) => {
        verbsMap[v.id] = v;
      });
      const fresh = generateVerbQuestions(warmupData.configBlocks, verbsMap, {
        includeVosotros: warmupData.includeVosotros,
      });
      if (fresh.length) setSessionVerbs(fresh);
    } catch (err) {
      console.error('Error generating a fresh verb set for redo:', err);
    }
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remSecs
      .toString()
      .padStart(2, '0')}`;
  };

  const bakedVerbs = sessionVerbs || warmupData?.bakedQuestions || [];
  const bakedVocab = warmupData?.sequence || [];

  const verbPages = Math.ceil(bakedVerbs.length / 5);
  const vocabPages = Math.ceil(bakedVocab.length / 10);
  const totalModules = verbPages + vocabPages + 1;

  const totalPages = totalModules - 1;
  const forgeHeat = totalPages > 0 ? Math.min(1, pagesDone / totalPages) : 1;
  // Flames start with the move from verbs to vocab, or halfway on a day that
  // only has one of them.
  const flamesFrom = verbPages > 0 && vocabPages > 0 ? verbPages / totalPages : 0.5;

  // Admins reviewing content shouldn't have to actually answer/match
  // anything to click through a warmup — see the header's skip button.
  const isAdmin = userData?.role === 'admin';

  // --- Check if the student has already completed this warmup before ---
  const hasCompletedBefore = !!userData?.progress?.warmups?.[warmupData?.docId]?.completed;

  // --- Vocab is shared across verb-set redos for the same day: once it's
  // done, it stays done regardless of which verb set is active. ---
  const hasCompletedVocabBefore = !!userData?.progress?.vocab_completed?.[warmupData?.vocabDocId];

  // Save partial progress at natural checkpoints, so it survives an
  // accidental close/refresh. Admins aren't tracked (they don't earn grades).
  // vocabDone permanently marks this day's vocab as complete, independent of
  // whichever verb set is active, so a redo with new verbs can skip it.
  const saveDraft = async (snapshot, { vocabDone = false } = {}) => {
    if (!userData || !userData.uid || isAdminPreview(userData) || !warmupData?.docId) return;
    try {
      const userRef = doc(db, 'users', userData.uid);
      await setDoc(
        userRef,
        {
          progress: {
            warmups_draft: {
              [warmupData.docId]: {
                ...snapshot,
                savedAt: new Date().toISOString(),
              },
            },
            ...(vocabDone && warmupData.vocabDocId
              ? { vocab_completed: { [warmupData.vocabDocId]: true } }
              : {}),
          },
        },
        { merge: true }
      );
    } catch (err) {
      console.error('Error saving calentamiento draft:', err);
    }
  };

  // Handle Verb Checking (WITH DIAGNOSTIC ERROR TRACKING)
  const handleCheckVerbs = (pageIndex) => {
    const slice = bakedVerbs.slice((pageIndex - 1) * 5, pageIndex * 5);
    let allCorrect = true;
    const newResults = { ...verbResults };
    const newCheckedOnce = { ...checkedOnce };
    const newErrorsToLog = [];

    slice.forEach((v, idx) => {
      const globalIdx = (pageIndex - 1) * 5 + idx;
      const userVal = (verbInputs[globalIdx] || '').trim().toLowerCase();
      const expected = (v.forma || '').toLowerCase();

      const allowed = expected.split(/[/|;,]/).map((a) => a.trim());

      if (allowed.includes(userVal)) {
        newResults[globalIdx] = 'correct';
      } else {
        newResults[globalIdx] = 'incorrect';
        allCorrect = false;

        // DIAGNOSTIC LOGIC: Only save if this is their very first time checking this specific question.
        if (!newCheckedOnce[globalIdx]) {
          newErrorsToLog.push({
            index: globalIdx,
            verb: v.palabra,
            tense: v.tense,
            subject: v.sujeto,
            expected: expected,
            studentInput: userVal || "(en blanco)",
            timestamp: new Date().toISOString()
          });
        }
      }
      
      // Mark this question as having been checked at least once.
      newCheckedOnce[globalIdx] = true;
    });

    verbSparksRef.current = slice
      .map((_, idx) => (pageIndex - 1) * 5 + idx)
      .filter((i) => newResults[i] === 'correct' && verbResults[i] !== 'correct');

    setVerbResults(newResults);
    setCheckedOnce(newCheckedOnce);
    setJustCheckedModule(pageIndex);

    // Add any new errors found during this check to our master list
    const mergedErrors =
      newErrorsToLog.length > 0
        ? [...firstAttemptErrors, ...newErrorsToLog]
        : firstAttemptErrors;
    if (newErrorsToLog.length > 0) {
      setFirstAttemptErrors(mergedErrors);
    }

    const newCompletedModules = Math.max(completedModules, pageIndex);
    setCompletedModules(newCompletedModules);

    saveDraft({
      verbInputs,
      verbResults: newResults,
      checkedOnce: newCheckedOnce,
      firstAttemptErrors: mergedErrors,
      completedModules: newCompletedModules,
      currentModule,
      ...(sessionVerbs ? { sessionVerbs } : {}),
    });

    if (allCorrect) {
      setFeedbackModal({
        tone: 'success',
        emoji: '🎉',
        title: '¡Excelente! ¡Pura Vida!',
        message: 'Bloque de verbos perfecto.',
      });
    } else {
      setFeedbackModal({
        tone: 'warning',
        emoji: '🤔',
        title: 'Casi...',
        message: 'Hay respuestas incorrectas. Puedes corregirlas o avanzar si estás satisfecho.',
      });
    }
  };

  // Vocab is already done for the day (from a prior verb-set redo) — skip
  // straight past every vocab page without requiring a click. Gated on the
  // "at session start" ref rather than the live hasCompletedVocabBefore, so
  // finishing vocab JUST NOW in this session doesn't retroactively yank the
  // student off their own "¡Módulo Completado!" screen once the write lands.
  useEffect(() => {
    if (
      warmupData &&
      vocabSkippedAtStartRef.current &&
      currentModule > verbPages &&
      currentModule <= totalModules - 1
    ) {
      setCurrentModule(totalModules);
    }
  }, [currentModule, verbPages, totalModules, warmupData]);

  // Vocab Flow: Start Match
  const handleStartVocabMatch = (slice) => {
    // Shuffle english answers exactly once
    setShuffledEngAnswers([...slice].sort(() => Math.random() - 0.5));
    setVocabPhase('match');
  };

  // Vocab Flow: Handle Match Click — either side can be tapped first. The
  // first tap (on EITHER column) just selects a card; a second tap on a
  // card from the OPPOSITE column attempts the match; a second tap on the
  // SAME column just re-selects (lets a student change their mind about
  // which Spanish/English card they meant without forcing a wrong-guess
  // penalty). `side` is 'es' or 'en'; `card` is the clicked card's own
  // object ({ palabra, traduccion }) either way.
  const handleMatchAttempt = (side, card, totalSliceCount, vocabPageIndex) => {
    if (!selectedCard || selectedCard.side === side) {
      setSelectedCard({ side, card });
      return;
    }

    // Two different words can share an English meaning; either card is right.
    if (sameText(selectedCard.card.traduccion, card.traduccion) || selectedCard.card.palabra === card.palabra) {
      const spanishCard = side === 'es' ? card : selectedCard.card;
      const newMatched = [...matchedPairs, spanishCard.palabra];
      setMatchedPairs(newMatched);
      setSelectedCard(null);

      // Check if all are done
      if (newMatched.length === totalSliceCount) {
        const newCompletedModules = Math.max(
          completedModules,
          verbPages + vocabPageIndex
        );
        setVocabPhase('done');
        setCompletedModules(newCompletedModules);

        saveDraft(
          {
            verbInputs,
            verbResults,
            checkedOnce,
            firstAttemptErrors,
            completedModules: newCompletedModules,
            currentModule,
            ...(sessionVerbs ? { sessionVerbs } : {}),
          },
          { vocabDone: vocabPageIndex === vocabPages }
        );
      }
    } else {
      setFeedbackModal({
        tone: 'error',
        emoji: '❌',
        title: 'Incorrecto',
        message: 'Intenta de nuevo.',
      });
      setSelectedCard(null);
    }
  };

  // Final Grade Calculation & Point Awarding — fires automatically the
  // instant the student reaches the final screen (see auto-save effect
  // below), so nothing is lost if they close before clicking anything.
  const handleFinishSession = async () => {
    setIsTimerRunning(false);
    setSaveState('saving');

    const correctVerbs = Object.values(verbResults).filter(
      (res) => res === 'correct'
    ).length;
    const verbAccuracy =
      bakedVerbs.length > 0 ? correctVerbs / bakedVerbs.length : 1;

    const verbGradePoints = verbAccuracy * 4;
    const vocabGradePoints = bakedVocab.length > 0 ? 1 : 0;
    const totalGrade = verbGradePoints + vocabGradePoints;
    const percentageGrade = (totalGrade / 5) * 100;
    // Only the first time this exact verb set (docId) is completed earns
    // game points — redoing it can't be farmed for more. A fresh verb set
    // (a new docId, e.g. via the admin's "replace verbs" tool) starts clean.
    const pointsEarned = hasCompletedBefore ? 0 : 20;
    setPointsAwarded(pointsEarned);

    // Speed bonus: rewards a fast, accurate run. Vocab was part of THIS
    // session only if it wasn't already done before it started (checked via
    // a ref snapshotted at load, not the live flag, so finishing vocab just
    // now doesn't retroactively tighten the threshold on you).
    const hadVocabThisSession = bakedVocab.length > 0 && !vocabSkippedAtStartRef.current;
    const speedThresholdSeconds = hadVocabThisSession ? 120 : 60;
    let speedBonus = 0;
    if (
      timerSeconds > 0 &&
      timerSeconds <= speedThresholdSeconds &&
      verbAccuracy >= 0.8
    ) {
      speedBonus = 10;
      if (verbAccuracy === 1) speedBonus += 5; // perfect accuracy bonus on top
    }
    setSpeedBonusAwarded(speedBonus);

    const pointsEarnedThisSession = pointsEarned + speedBonus;

    // Admins testing content shouldn't rack up scores meant for students —
    // unless they've opted into adminPlayMode. See isAdminPreview.
    if (userData && userData.uid && !isAdminPreview(userData)) {
      try {
        const userRef = doc(db, 'users', userData.uid);
        // We pull the ABSOLUTE FRESHEST data directly from the database
        const snap = await getDoc(userRef);

        const weekKey = getWeekKey();
        const monthKey = getMonthKey();
        const dayKey = getTodayDateKey();

        let existingGrade = -1;
        let existingData = {};

        if (snap.exists()) {
          existingData = snap.data();

          // Safely grab the previous best grade, if it exists
          if (existingData.progress?.warmups?.[warmupData.docId]) {
             existingGrade = existingData.progress.warmups[warmupData.docId].grade ?? -1;
          }
        }

        // Double-points multiplies the award before any running total sees
        // it, same as every other point-award site — see perkMultiplier.js.
        const { points: effectivePoints, clearMultiplier } = applyActiveMultiplier(existingData, pointsEarnedThisSession);

        let newTotal = effectivePoints;
        let newMonthly = effectivePoints;
        let newWeekly = effectivePoints;
        let newDaily = effectivePoints;
        const data = existingData;
        newTotal += data.total_points || data.current_path_points || 0;
        if (data.monthKey === monthKey) newMonthly += data.monthly_points || 0;
        if (data.weekKey === weekKey) newWeekly += data.weekly_points || 0;
        if (data.dayKey === dayKey) newDaily += data.daily_points || 0;

        const isNewHighScore = percentageGrade > existingGrade;

        console.log("🏁 --- CALENTAMIENTO SAVE DIAGNOSTICS ---");
        console.log("Warmup ID:", warmupData.docId);
        console.log("Previous High Score:", existingGrade);
        console.log("Just Scored:", percentageGrade);
        console.log("Is New High Score?:", isNewHighScore);

        // 1. ALWAYS award the XP Points for playing
        const { streakFields, tokenToRemove } = applyStreakFreeze(existingData, bumpStreak(existingData));
        const chestFields = await computeChestAward(existingData, effectivePoints, streakFields.streak_count);
        const updatePayload = {
          total_points: newTotal,
          current_path_points: newTotal,
          monthly_points: newMonthly,
          weekly_points: newWeekly,
          daily_points: newDaily,
          weekKey,
          monthKey,
          dayKey,
          ...streakFields,
          ...chestFields,
          ...multiplierFieldUpdate(clearMultiplier),
          ...(tokenToRemove ? { perkTokens: arrayRemove(tokenToRemove) } : {}),
        };

        // 2. Keep a snapshot of the submitted answers (marked `submitted`)
        // instead of deleting the draft — this is what lets a student reopen
        // an already-graded warmup later to review or edit their answers.
        updatePayload.progress = {
          warmups_draft: {
            [warmupData.docId]: {
              verbInputs,
              verbResults,
              checkedOnce,
              firstAttemptErrors,
              completedModules,
              currentModule,
              ...(sessionVerbs ? { sessionVerbs } : {}),
              submitted: true,
              savedAt: new Date().toISOString(),
            },
          },
        };

        // 3. ONLY attach the graded progress object if we beat the high score
        if (isNewHighScore) {
          console.log("📈 Saving new academic high score!");
          updatePayload.progress.warmups = {
            [warmupData.docId]: {
              completed: true,
              grade: percentageGrade,
              rawScore: `${totalGrade.toFixed(1)}/5`,
              errors: firstAttemptErrors,
              timestamp: new Date().toISOString(),
            },
          };
        } else {
           console.log("🛡️ Score was lower. Keeping previous high score. Only saving XP.");
        }

        await setDoc(userRef, updatePayload, { merge: true });
        setSaveState('saved');
      } catch (err) {
        console.error('Error saving calentamiento points:', err);
        setSaveState('error');
      }
    } else {
      setSaveState('saved');
    }
  };

  // Lets a student move freely backward through every module — verb pages
  // and vocab sections alike — all the way from the last vocab section back
  // to the first verb set. Forward navigation (the "Siguiente" buttons) is
  // unchanged. Stepping back off the final results screen re-arms the
  // auto-save so that editing an answer and reaching the end again actually
  // resubmits the grade (see the auto-save effect below).
  const goToPreviousModule = () => {
    setCurrentModule((m) => {
      if (m <= 1) return m;
      if (m === totalModules) autoSavedRef.current = false;
      return m - 1;
    });
  };

  // Just navigates away — the score is already auto-saved by the time this
  // screen is showing (see the auto-save effect below).
  const handleReturnHome = () => {
    if (onClose) {
      onClose();
    } else {
      navigate('/');
    }
  };

  // Auto-save the score the instant the final screen is reached — no click
  // required, so closing the tab here can't lose an already-finished session.
  useEffect(() => {
    if (warmupData && currentModule === totalModules && !autoSavedRef.current) {
      autoSavedRef.current = true;
      handleFinishSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentModule, warmupData, totalModules]);

  if (loading || !warmupData) {
    return (
      <div className="p-10 text-center font-bold text-slate-400 animate-pulse">
        Cargando Calentamiento...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-6 font-sans flex flex-col items-center pb-[24vh] overflow-x-clip">
      <ForgeScene
        ref={forgeRef}
        heat={forgeHeat}
        flamesFrom={flamesFrom}
        paused={!!(feedbackModal || restartChoice)}
      />

      <div className="relative z-10 w-full max-w-3xl text-left">
        <Link to="/calentamientos" className="inline-block py-3 font-bold text-amber-200 hover:text-white">← Mis calentamientos</Link>
      </div>

      {/* HEADER BAR */}
      <header className="relative z-10 w-full max-w-3xl bg-slate-800 border border-slate-700 p-4 rounded-2xl flex justify-between items-center mb-6 shadow-md">
        <div>
          <span className="text-xs font-black text-sky-400 uppercase tracking-widest">
            Día {warmupData.dia} • {warmupData.course?.toUpperCase()}
          </span>
          <h1 className="text-xl font-black text-white uppercase tracking-tight">
            {warmupData.title}
          </h1>
        </div>
        <div className="flex items-center gap-6 bg-slate-900 px-4 py-2 rounded-xl border border-slate-700">
          <div className="text-center">
            <p className="text-[9px] font-black text-slate-400 uppercase">
              Tiempo
            </p>
            <p className="text-lg font-black text-sky-400 font-mono">
              {formatTime(timerSeconds)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && currentModule < totalModules && (
            <button
              onClick={() => setCurrentModule((m) => Math.min(m + 1, totalModules))}
              className="text-amber-300 hover:text-amber-200 font-black text-xs uppercase tracking-widest px-3 py-2 bg-amber-950/50 border border-amber-800 rounded-lg"
              title="Saltar al siguiente módulo sin responder (solo admin)"
            >
              ⏭️ Admin: Saltar
            </button>
          )}
          <button
            onClick={() => {
              if (onClose) onClose();
              else navigate('/');
            }}
            className="text-slate-400 hover:text-white font-bold text-xl px-3 py-1 bg-slate-700 rounded-lg"
          >
            ✕
          </button>
        </div>
      </header>

      {/* MODULE CONTAINER */}
      <main className="relative z-10 w-full max-w-3xl bg-slate-800 border border-slate-700 p-8 rounded-2xl shadow-xl min-h-[450px] flex flex-col justify-between">
        {/* --- VERB PAGES --- */}
        {currentModule <= verbPages && (
          <div>
            <div className="flex justify-between items-end border-b border-slate-700 pb-3 mb-6">
              <h2 className="text-lg font-black uppercase text-amber-400">
                Bloque de Verbos (Página {currentModule} de {verbPages})
              </h2>
              <span className="text-xs font-mono text-slate-400">
                5 Verbos por página
              </span>
            </div>

            <div className="space-y-4 mb-6">
              {bakedVerbs
                .slice((currentModule - 1) * 5, currentModule * 5)
                .map((v, idx) => {
                  const globalIdx = (currentModule - 1) * 5 + idx;
                  const status = verbResults[globalIdx];
                  const borderStyle =
                    status === 'correct'
                      ? 'border-2 border-emerald-500 bg-emerald-950/30'
                      : status === 'incorrect'
                      ? 'border-2 border-rose-500 bg-rose-950/30'
                      : 'border border-slate-700 bg-slate-900';

                  // A negative tú command's "no" is pre-typed into the box
                  // itself (not separate UI chrome) and protected from being
                  // edited or deleted, so the student only ever types the
                  // part after it — the grading in handleCheckVerbs already
                  // compares the WHOLE typed string against `forma`, so
                  // `forma` for these just needs to include "no" too (e.g.
                  // "no lo toques"); nothing there needed to change.
                  const isNegativeCommand = v.tense === 'imperativo_negativo';
                  const negativePrefix = 'No ';
                  const inputValue = verbInputs[globalIdx] ?? (isNegativeCommand ? negativePrefix : '');

                  const clampCursorPastPrefix = (e) => {
                    if (!isNegativeCommand) return;
                    const el = e.target;
                    const start = Math.max(el.selectionStart, negativePrefix.length);
                    const end = Math.max(el.selectionEnd, negativePrefix.length);
                    if (start !== el.selectionStart || end !== el.selectionEnd) {
                      el.setSelectionRange(start, end);
                    }
                  };

                  return (
                    <div
                      key={globalIdx}
                      data-verb-index={globalIdx}
                      className={`p-4 rounded-xl ${borderStyle} transition-all`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-black uppercase text-slate-300">
                          {globalIdx + 1}. {v.sujeto} ({v.palabra})
                          {/* A bare past participle (adjective use, Set 1-style
                              bakedQuestions) has no real conjugated tense behind
                              it — showing the raw "participio_pasado" id here
                              would be both ugly and misleading, so this is the
                              one tense value that renders with no label at all. */}
                          {v.tense !== 'participio_pasado' && (
                            <> —{' '}<span className="text-sky-400 italic">{v.tense}</span></>
                          )}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">
                          {v.traducción}
                        </span>
                      </div>
                      <input
                        type="text"
                        placeholder="Escribe la forma conjugada..."
                        value={inputValue}
                        onChange={(e) => {
                          let next = e.target.value;
                          if (isNegativeCommand && !next.startsWith(negativePrefix)) {
                            next = negativePrefix + next.replace(/^no ?/i, '');
                          }
                          setVerbInputs({
                            ...verbInputs,
                            [globalIdx]: next,
                          });
                          setJustCheckedModule(null);
                        }}
                        onKeyDown={(e) => {
                          if (
                            isNegativeCommand &&
                            e.key === 'Backspace' &&
                            e.target.selectionStart <= negativePrefix.length &&
                            e.target.selectionEnd <= negativePrefix.length
                          ) {
                            e.preventDefault();
                            return;
                          }
                          // First Enter on this page checks it; a second
                          // Enter with nothing edited since advances — see
                          // justCheckedModule's own comment above.
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (justCheckedModule === currentModule) {
                              closeFeedbackModal();
                              setCurrentModule(currentModule + 1);
                            } else {
                              handleCheckVerbs(currentModule);
                            }
                          }
                        }}
                        onFocus={clampCursorPastPrefix}
                        onClick={clampCursorPastPrefix}
                        onSelect={clampCursorPastPrefix}
                        className="w-full p-2.5 bg-slate-950 border border-slate-700 rounded-lg text-sm font-bold text-white outline-none focus:ring-2 focus:ring-sky-400"
                      />
                    </div>
                  );
                })}
            </div>

            <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-slate-700">
              <button
                onClick={() => handleCheckVerbs(currentModule)}
                className="px-6 py-3 bg-sky-600 hover:bg-sky-700 text-white font-black rounded-xl text-xs uppercase tracking-widest shadow-md transition-all"
              >
                Revisar Bloque
              </button>

              <div className="flex flex-wrap items-center gap-3">
                {currentModule > 1 && (
                  <button
                    onClick={goToPreviousModule}
                    className="px-4 sm:px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white font-black rounded-xl text-xs uppercase tracking-widest shadow-md transition-all"
                  >
                    ⬅ Anterior
                  </button>
                )}
                {completedModules >= currentModule && (
                  <button
                    onClick={() => setCurrentModule(currentModule + 1)}
                    className="px-4 sm:px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs uppercase tracking-widest shadow-md transition-all animate-pulse"
                  >
                    Siguiente ➡
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* --- VOCABULARY PAGES (REDESIGNED) --- */}
        {currentModule > verbPages &&
          currentModule <= totalModules - 1 &&
          (() => {
            const vocabPageIndex = currentModule - verbPages;
            const slice = bakedVocab.slice(
              (vocabPageIndex - 1) * 10,
              vocabPageIndex * 10
            );

            return (
              <div>
                <div className="flex justify-between items-end border-b border-slate-700 pb-3 mb-6">
                  <h2 className="text-lg font-black uppercase text-sky-400">
                    Estación de Vocabulario (Parte {vocabPageIndex})
                  </h2>
                  <span className="text-xs font-mono text-slate-400">
                    {vocabPhase === 'preview' ? 'Revisión' : 'Emparejamiento'}
                  </span>
                </div>

                {/* PHASE 1: PREVIEW */}
                {vocabPhase === 'preview' && (
                  <div className="text-center">
                    <p className="text-sm text-slate-400 mb-6">
                      Revisa estos {slice.length} términos antes de comenzar la
                      prueba de memoria.
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
                      {slice.map((w, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-900 border border-slate-700 p-4 rounded-xl flex flex-col items-center justify-center"
                        >
                          <span className="font-black text-white text-sm text-center">
                            {w.palabra}
                          </span>
                        </div>
                      ))}
                    </div>
                    
                    <div className="flex flex-col items-center gap-4">
                      <button
                        onClick={() => handleStartVocabMatch(slice)}
                        className="px-8 py-4 bg-sky-600 hover:bg-sky-700 text-white font-black rounded-xl uppercase tracking-widest shadow-md transition-all"
                      >
                        Emparejar Ahora
                      </button>

                      {/* 🚀 NEW: SKIP BUTTON IF VOCAB ALREADY COMPLETED TODAY */}
                      {hasCompletedVocabBefore && (
                        <button
                          onClick={() => setCurrentModule(totalModules)}
                          className="px-6 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold rounded-xl uppercase tracking-widest text-xs transition-all border border-slate-600"
                        >
                          Saltar Vocabulario (Ya Completado) ⏭️
                        </button>
                      )}

                      {currentModule > 1 && (
                        <button
                          onClick={goToPreviousModule}
                          className="px-6 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold rounded-xl uppercase tracking-widest text-xs transition-all border border-slate-600"
                        >
                          ⬅ Anterior
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* PHASE 2: MATCHING */}
                {vocabPhase === 'match' && (
                  <div>
                    <p className="text-xs text-slate-400 mb-4 text-center">
                      Selecciona un término (en español o en inglés) y luego
                      su pareja correcta en el otro lado.
                    </p>
                    <div className="grid grid-cols-2 gap-4">
                      {/* Spanish Side (Original Order) */}
                      <div className="space-y-2">
                        {slice.map((p, i) => (
                          <button
                            key={`es-${i}`}
                            data-match-word={p.palabra}
                            onClick={() => handleMatchAttempt('es', p, slice.length, vocabPageIndex)}
                            disabled={matchedPairs.includes(p.palabra)}
                            className={`w-full p-3 border rounded-xl text-xs font-bold text-left transition-all
                            ${
                              matchedPairs.includes(p.palabra)
                                ? 'opacity-20 pointer-events-none bg-slate-950 border-slate-900 text-slate-700'
                                : selectedCard?.side === 'es' && selectedCard.card.palabra === p.palabra
                                ? 'border-sky-400 bg-sky-950 text-white'
                                : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            {p.palabra}
                          </button>
                        ))}
                      </div>
                      {/* English Side (Shuffled Order, Locked in State) */}
                      <div className="space-y-2">
                        {shuffledEngAnswers.map((p, i) => (
                          <button
                            key={`en-${i}`}
                            data-match-word={p.palabra}
                            onClick={() => handleMatchAttempt('en', p, slice.length, vocabPageIndex)}
                            disabled={matchedPairs.includes(p.palabra)}
                            className={`w-full p-3 border rounded-xl text-xs font-bold text-left transition-all
                            ${
                              matchedPairs.includes(p.palabra)
                                ? 'opacity-20 pointer-events-none bg-slate-950 border-slate-900 text-slate-700'
                                : selectedCard?.side === 'en' && selectedCard.card.palabra === p.palabra
                                ? 'border-amber-400 bg-amber-950 text-white'
                                : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-amber-400'
                            }`}
                          >
                            {p.traduccion}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* PHASE 3: DONE */}
                {vocabPhase === 'done' && (
                  <div className="text-center py-10">
                    <div className="text-5xl mb-4">✅</div>
                    <h3 className="text-2xl font-black text-emerald-400 uppercase tracking-tighter mb-6">
                      ¡Módulo Completado!
                    </h3>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {currentModule > 1 && (
                        <button
                          onClick={goToPreviousModule}
                          className="px-6 py-4 bg-slate-700 hover:bg-slate-600 text-white font-black rounded-xl uppercase tracking-widest text-xs transition-all"
                        >
                          ⬅ Anterior
                        </button>
                      )}
                      <button
                        onClick={() => setCurrentModule(currentModule + 1)}
                        className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl uppercase tracking-widest shadow-md transition-all animate-pulse"
                      >
                        Siguiente ➡
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

        {/* --- FINAL COMPLETION SCREEN --- */}
        {currentModule === totalModules && (
          <div className="text-center py-10 space-y-6">
            <h2 className="text-4xl font-black text-emerald-400 uppercase tracking-tighter">
              ¡Calentamiento Terminado!
            </h2>
            {/* Lands only once the score is really saved, matching the stamp
                on the dashboard card. The gap is held while saving. */}
            {saveState !== 'error' && (
              <div className="h-36 flex items-center justify-center">
                {saveState === 'saved' && <ForgeStamp size={136} landing />}
              </div>
            )}
            <p className="text-slate-400 font-bold uppercase text-xs tracking-widest">
              Tiempo Total:{' '}
              <span className="text-sky-400 font-mono text-lg">
                {formatTime(timerSeconds)}
              </span>
            </p>

            <div className="p-6 bg-slate-900 rounded-2xl border border-slate-700 max-w-md mx-auto grid grid-cols-2 gap-4">
              <div className="col-span-2 pb-2 border-b border-slate-800">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Nota Académica
                </p>
                <p className="text-xl font-black text-emerald-400">
                  {(
                    (Object.values(verbResults).filter(
                      (res) => res === 'correct'
                    ).length /
                      (bakedVerbs.length || 1)) *
                      4 +
                    (bakedVocab.length > 0 ? 1 : 0)
                  ).toFixed(1)}{' '}
                  / 5.0
                </p>
              </div>
              <div className="pt-2">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Verbos (4 pts)
                </p>
                <p className="text-sm font-black text-white">
                  {
                    Object.values(verbResults).filter(
                      (res) => res === 'correct'
                    ).length
                  }{' '}
                  de {bakedVerbs.length} correctos
                </p>
              </div>
              <div className="pt-2">
                <p className="text-[10px] font-bold text-slate-500 uppercase">
                  Vocab (1 pt)
                </p>
                <p className="text-sm font-black text-white">
                  {bakedVocab.length > 0 ? 'Completado' : 'N/A'}
                </p>
              </div>
            </div>

            <div className="p-4 bg-amber-950/30 rounded-2xl border border-amber-900/50 max-w-md mx-auto space-y-1">
              <p className="text-xs font-bold text-amber-500 uppercase mb-1">
                Recompensa Obtenida:
              </p>
              {pointsAwarded === null ? (
                <p className="text-sm text-slate-400 italic animate-pulse">
                  Calculando recompensa...
                </p>
              ) : pointsAwarded === 0 && speedBonusAwarded === 0 ? (
                <>
                  <p className="text-lg font-black text-slate-400">
                    Ya ganaste tus puntos la primera vez
                  </p>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mt-1">
                    Tu nota académica se sigue guardando si mejoras tu récord
                  </p>
                </>
              ) : (
                <>
                  <p className="text-2xl font-black text-amber-400">
                    🏆 +{pointsAwarded + speedBonusAwarded} Puntos
                  </p>
                  {pointsAwarded === 0 && speedBonusAwarded > 0 && (
                    <p className="text-[10px] font-bold text-slate-500 uppercase">
                      Ya ganaste tus puntos base — esto es solo el bono de velocidad
                    </p>
                  )}
                  {speedBonusAwarded > 0 && (
                    <p className="text-xs font-black text-sky-400 uppercase tracking-widest">
                      ⚡ Bono de velocidad: +{speedBonusAwarded}
                    </p>
                  )}
                </>
              )}
            </div>

            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {saveState === 'saving' && '💾 Guardando tu progreso...'}
              {saveState === 'saved' && '✅ Progreso guardado automáticamente'}
              {saveState === 'error' && '⚠️ Hubo un problema guardando. Intenta de nuevo antes de salir.'}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={goToPreviousModule}
                className="px-6 py-4 bg-slate-700 hover:bg-slate-600 text-white font-black rounded-2xl uppercase tracking-widest text-xs transition-all"
                title="Volver atrás para revisar o ajustar una respuesta"
              >
                ⬅ Anterior
              </button>
              <button
                onClick={handleReturnHome}
                className="px-8 py-4 bg-sky-600 hover:bg-sky-700 text-white font-black rounded-2xl shadow-lg uppercase tracking-widest text-xs transition-transform hover:scale-105"
              >
                🚀 Volver
              </button>
              <Link
                to="/calentamientos"
                className="px-6 py-4 bg-amber-300 hover:bg-amber-200 text-slate-900 font-black rounded-2xl uppercase tracking-widest text-xs transition-all"
              >
                Mis calentamientos
              </Link>
            </div>
          </div>
        )}
      </main>

      {/* RESTART CHOICE MODAL — shown when reopening an already-graded warmup */}
      {restartChoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-6">
          <div className="w-full max-w-sm rounded-3xl border-2 border-sky-500 bg-slate-800 p-8 text-center shadow-2xl">
            <div className="text-5xl mb-4">📋</div>
            <h3 className="text-xl font-black uppercase tracking-tight mb-2 text-sky-400">
              Ya completaste este calentamiento
            </h3>
            <p className="text-sm text-slate-300 font-medium mb-6">
              {typeof restartChoice.grade === 'number' &&
                `Tu nota guardada es ${restartChoice.grade.toFixed(1)}%. `}
              ¿Quieres revisar y editar tus respuestas, o practicar con un set nuevo?
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={handleReviewSavedAnswers}
                className="px-6 py-3 bg-sky-600 hover:bg-sky-700 text-white font-black rounded-xl text-xs uppercase tracking-widest shadow-md transition-all"
              >
                📝 Revisar Mis Respuestas
              </button>
              <button
                onClick={handlePracticeNewSet}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs uppercase tracking-widest shadow-md transition-all"
              >
                🔄 Practicar con Set Nuevo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK MODAL (replaces native alert() popups) */}
      {feedbackModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
          onClick={closeFeedbackModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl border-2 bg-slate-800 p-8 text-center shadow-2xl ${
              feedbackModal.tone === 'success'
                ? 'border-emerald-500'
                : feedbackModal.tone === 'error'
                ? 'border-rose-500'
                : 'border-amber-500'
            }`}
          >
            <div className="text-6xl mb-4">{feedbackModal.emoji}</div>
            <h3
              className={`text-2xl font-black uppercase tracking-tight mb-2 ${
                feedbackModal.tone === 'success'
                  ? 'text-emerald-400'
                  : feedbackModal.tone === 'error'
                  ? 'text-rose-400'
                  : 'text-amber-400'
              }`}
            >
              {feedbackModal.title}
            </h3>
            <p className="text-sm text-slate-300 font-medium mb-6">
              {feedbackModal.message}
            </p>
            <button
              onClick={closeFeedbackModal}
              className={`px-8 py-3 rounded-xl font-black text-xs uppercase tracking-widest text-white shadow-md transition-all hover:scale-105 ${
                feedbackModal.tone === 'success'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : feedbackModal.tone === 'error'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}