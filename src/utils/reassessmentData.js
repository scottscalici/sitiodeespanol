import { doc, getDoc, setDoc, arrayUnion } from 'firebase/firestore';
import { db } from '../firebase';
import { generateAcceptedVariants } from './checkAnswer';
import { osaDistance } from './textDistance';

// One doc per student+circle, same id convention as recuperaciones (see
// recuperacionData.js) — a reassessment is the second stage of the same
// makeup-work flow (gate passed -> this), so it's kept in its own
// collection rather than folded into recuperaciones itself: the gate is
// retake-forever/no-points, while a reassessment is intended as a single
// official, auto-graded attempt whose score the gradebook reads.
const docId = (uid, circleId) => `${uid}__${circleId}`;

// Punctuation is never what a vocab word is testing: "guau" is "¡Guau!".
const stripPunctuation = (s) => s.toLowerCase().replace(/[()¡!¿?.,;:…"“”«»]/g, '').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
const stripLeadingArticle = (s) => s.replace(/^(el\/la|los\/las|un\/una|unos\/unas|el|la|los|las|un|una|unos|unas)\s+/i, '');
const stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const normalizeVocabAnswer = (s) => stripAccents(stripLeadingArticle(s));

// Scoped to `vocab_recall` questions only (Scott's own ask: "on
// reassessment vocab quizzes" — verb conjugation and sentence-discernment
// questions stay exact-match, see gradeAnswers below). Three leniency
// tiers, least-to-most forgiving:
//   - A wrong, missing, or extra leading article never costs anything —
//     "autopista" for an answer key of "la autopista" (or vice versa) is
//     full credit, since the noun itself is what's being tested here, not
//     gender agreement on the article.
//   - A single accent mistake (missing, extra, or just in the wrong
//     place) is half credit — accents are compared by stripping them
//     entirely from both sides, so ANY discrepancy in accenting falls in
//     this one bucket rather than needing per-letter accent logic.
//   - A single-letter spelling slip (one insert/delete/substitute, or one
//     adjacent-letter swap) is also half credit, via the OSA distance
//     above — e.g. "autopitsa" for "autopista". Two or more edits, or a
//     different word entirely, is 0 — a reassessment is allowed to stay
//     strict past a single near-miss.
// `correctStr` is `forma` — one or more comma-joined accepted answers,
// which can themselves carry a masc/fem or article slash (e.g. "lleno/a",
// "el/la profesor(a)") — the best credit across any expanded candidate
// wins. Candidate expansion reuses checkAnswer.js's generateAcceptedVariants
// (the same slash-expansion WorkoutEngine/PracticeCardEngine already rely
// on) rather than a bare comma-split, which used to leave a masc/fem
// suffix like "lleno/a" never matching a student's perfectly correct
// "lleno" or "llena" — see CLAUDE.md for the real report this came from.
// Practice shows the word as it's stored ("mojado/a"), so typing exactly that
// has to count too.
export const gradeVocabRecallAnswer = (userStr, correctStr) => {
  const asShown = (correctStr || '').split(/[;,](?![^(]*\))/);
  const candidates = [...generateAcceptedVariants(correctStr || ''), ...asShown].map(stripPunctuation).filter(Boolean);
  const userTrimmed = (userStr || '').trim();
  const userClean = stripPunctuation(userTrimmed);
  if (!userClean || candidates.length === 0) return { credit: 0, reason: 'blank' };

  // Someone who writes two of the accepted answers ("el carro, el coche") knows
  // the word. Every part has to be right.
  // Commas go first, because a slash can be part of one answer ("costero/a").
  const allRight = [/[,;]/, /[,;/]/].some((separator) => {
    const parts = userTrimmed.split(separator).map((p) => p.trim()).filter(Boolean);
    return parts.length > 1 && parts.every((p) => gradeVocabRecallAnswer(p, correctStr).credit === 1);
  });
  if (allRight) return { credit: 1, reason: 'exact' };

  let best = { credit: 0, reason: 'wrong' };
  for (const candidate of candidates) {
    if (userClean === candidate) return { credit: 1, reason: 'exact' };

    if (stripLeadingArticle(userClean) === stripLeadingArticle(candidate)) {
      best = { credit: 1, reason: 'article' };
      continue;
    }
    if (best.credit >= 0.5) continue;

    const userNorm = normalizeVocabAnswer(userClean);
    const candNorm = normalizeVocabAnswer(candidate);
    if (userNorm === candNorm) {
      best = { credit: 0.5, reason: 'accent' };
    } else if (candNorm.length >= 4 && osaDistance(userNorm, candNorm) === 1) {
      best = { credit: 0.5, reason: 'spelling' };
    }
  }
  return best;
};

// Per-question credit (0, 0.5, or 1) — the single source of truth now
// shared by gradeAnswers below, ReassessmentAnswersModal's teacher Q&A
// viewer, and ReassessmentEngine's own "finished" results screen, which
// used to each hand-duplicate this exact vocab_recall-vs-everything-else
// branch independently (kept in sync by hand, a real drift risk — see
// CLAUDE.md). `overrides` is a reassessment_attempts doc's own
// `manualOverrides` map ({ [questionIndex]: credit }, keys end up as
// strings once round-tripped through Firestore, which is why this reads
// via bracket access rather than assuming a number key) — a teacher's
// override for a given question index always wins over whatever the
// auto-grader would say, since it represents a deliberate correction made
// AFTER auto-grading already ran.
// `format: 'matching'` is a vocab question the student matched instead of typed:
// the Spanish word is given and the answer is the English they chose.
export const gradeQuestionCredit = (q, rawAnswer, overrides = {}, idx) => {
  const overrideCredit = overrides?.[idx];
  if (overrideCredit === 0 || overrideCredit === 0.5 || overrideCredit === 1) {
    return { credit: overrideCredit, overridden: true };
  }
  if (q.format === 'matching') {
    return { credit: rawAnswer && rawAnswer.trim() === (q.prompt || '').trim() ? 1 : 0, overridden: false };
  }
  if (q.type === 'vocab_recall') {
    return { ...gradeVocabRecallAnswer(rawAnswer, q.forma || ''), overridden: false };
  }
  const userVal = (rawAnswer || '').trim().toLowerCase();
  const allowed = (q.forma || '').toLowerCase().split(/[/|;,]/).map((a) => a.trim());
  return { credit: allowed.includes(userVal) ? 1 : 0, overridden: false };
};

// What a question asked and its right answer, for a results list.
export const questionReview = (q) => {
  if (q.format === 'matching') return { asked: `Empareja: ${q.forma}`, answer: q.prompt };
  if (q.type === 'sentence_recall') return { asked: q.subject, answer: q.forma };
  if (q.type === 'vocab_recall') return { asked: `Traduce: ${q.prompt}`, answer: q.forma };
  return { asked: `${q.bonus ? '⭐ Extra: ' : ''}${q.sujeto} (${q.palabra}, ${q.tense})`, answer: q.forma };
};

// Pure, no Firestore — shared between ReassessmentEngine (grading a
// student's own submit) and the teacher's "Finalizar Ahora" glitch action,
// so both grade identically rather than keeping two copies in sync by hand.
// `correct` can now be fractional (a sum of per-question credit, not a
// plain count) since `vocab_recall` questions can earn 0.5 — only `score`
// (the rounded percentage) is read anywhere outside this file, so that's
// harmless. `overrides` defaults to `{}` so every existing 2-arg call site
// (a brand-new attempt has no overrides yet) is unaffected.
export const gradeAnswers = (questions, answerMap, overrides = {}) => {
  let creditSum = 0;
  (questions || []).forEach((q, idx) => {
    const userVal = (answerMap?.[idx] || '').trim();
    creditSum += gradeQuestionCredit(q, userVal, overrides, idx).credit;
  });
  // Extra credit (`bonus`) adds to the score but isn't part of the total, so a
  // perfect 8 plus 2 extras is 10 out of 8: 125%.
  const regular = (questions || []).filter((q) => !q.bonus).length;
  const total = regular || (questions || []).length;
  return { correct: creditSum, total, score: total > 0 ? Math.round((creditSum / total) * 100) : 0 };
};

// Teacher-driven correction, applied AFTER an attempt already auto-graded —
// "give credit back" or "take credit away" on one specific question.
// Rewrites manualOverrides and recomputes `score` through the exact same
// gradeAnswers/gradeQuestionCredit path everything else uses, so the stored
// score can never drift from what replaying the question list would show.
// Passing `credit` as null/undefined clears that question's override
// (reverts it to whatever the auto-grader says).
export const applyManualOverride = async (uid, circleId, questionIndex, credit) => {
  const ref = doc(db, 'reassessment_attempts', docId(uid, circleId));
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Reassessment attempt not found');
  const data = snap.data();
  const manualOverrides = { ...(data.manualOverrides || {}) };
  if (credit === null || credit === undefined) {
    delete manualOverrides[questionIndex];
  } else {
    manualOverrides[questionIndex] = credit;
  }
  const { score } = gradeAnswers(data.questions, data.answers, manualOverrides);
  await setDoc(ref, { manualOverrides, score }, { merge: true });
  return { manualOverrides, score };
};

export const fetchReassessmentAttempt = async (uid, circleId) => {
  const snap = await getDoc(doc(db, 'reassessment_attempts', docId(uid, circleId)));
  return snap.exists() ? snap.data() : null;
};

// The site-wide lockout flag (checked by ReassessmentLockGuard on every
// route change) lives on the student's OWN user doc, not on the attempt —
// AuthContext already keeps `userData` live via onSnapshot, so a write here
// is visible app-wide (every open tab) the moment it lands, with no extra
// listener needed. A student can write their own (existing users/{uid}
// rules already allow it); an admin can write any student's.
// `path` ('/reevaluacion' or '/examen') is what ReassessmentLockGuard.jsx
// redirects back to while this lock is held — without it, a student locked
// into the gate-free /examen quiz would get bounced to /reevaluacion
// instead (which requires the recuperación gate they haven't necessarily
// passed, since the quiz IS their first attempt) the moment they tried to
// navigate anywhere else. Defaults to '/reevaluacion' for backward
// compatibility with a lock written before this field existed.
const setActiveReassessmentLock = async (uid, circleId, expiresAt, path = '/reevaluacion') => {
  await setDoc(doc(db, 'users', uid), { activeReassessment: { circleId, expiresAt, path } }, { merge: true });
};

export const clearActiveReassessmentLock = async (uid) => {
  await setDoc(doc(db, 'users', uid), { activeReassessment: null }, { merge: true });
};

// meta: { course, studentName, circleId, evalLabel }. `questions` is the
// live-generated set for THIS attempt, saved verbatim so grading later
// checks answers against the exact set the student actually saw — not a
// fresh re-generation that could draw different verbs.
export const startReassessmentAttempt = async (uid, meta, questions, timeLimitSeconds, path = '/reevaluacion') => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + timeLimitSeconds * 1000).toISOString();
  const payload = {
    uid,
    course: meta.course,
    // Says this section took the quiz here, which is what lets a classmate
    // count as having missed it (see makeupQuizzes.js). Never on a retake.
    ...(path === '/examen' && meta.section ? { examSection: meta.section.trim().toUpperCase() } : {}),
    studentName: meta.studentName,
    circleId: meta.circleId,
    evalLabel: meta.evalLabel,
    version: meta.version || null, // 'A' or 'B', see examVersions.js
    status: 'in_progress',
    questions,
    answers: {},
    score: null,
    startedAt: now.toISOString(),
    expiresAt,
    finishedAt: null,
    tabSwitchLog: [],
    oral: false, // a 100 from an oral quiz may have been here before a reset
  };
  // merge: true — a retake after a teacher clear leaves `history` sitting
  // on this same doc (see clearReassessmentAttempt); a plain overwrite here
  // would silently wipe that past-attempts record the moment a new one starts.
  await setDoc(doc(db, 'reassessment_attempts', docId(uid, meta.circleId)), payload, { merge: true });
  if (payload.examSection) {
    // Never waited for: a problem here must not keep anyone out of their quiz.
    setDoc(doc(db, 'quiz_sessions', `${meta.circleId}__${payload.examSection}`), {
      circleId: meta.circleId,
      section: payload.examSection,
      startedAt: payload.startedAt,
    }).catch((err) => console.error('Error marking the quiz as given:', err));
  }
  await setActiveReassessmentLock(uid, meta.circleId, expiresAt, path);
  return payload;
};

// Called defensively whenever the engine resumes an already-in-progress
// attempt (e.g. a page refresh) — re-asserts the lock in case it was ever
// lost (a genuine glitch, or a teacher's "Desbloquear" that didn't also
// end the attempt). Harmless no-op if it's already set to the same value.
export const reassertActiveReassessmentLock = async (uid, circleId, expiresAt, path = '/reevaluacion') => {
  await setActiveReassessmentLock(uid, circleId, expiresAt, path);
};

// Debounced from the engine on every answer change — keeps an in-progress
// attempt recoverable (tab closed, refresh, device switch) without waiting
// for the final submit.
export const saveReassessmentAnswers = async (uid, circleId, answers) => {
  await setDoc(doc(db, 'reassessment_attempts', docId(uid, circleId)), { answers }, { merge: true });
};

// Appended whenever the student leaves the reassessment tab/window while
// `in_progress` (see ReassessmentEngine's visibilitychange/blur listeners)
// — shown to the teacher next to the score, not hidden from them, but
// never shown back to the student (it's an integrity signal, not feedback).
export const logReassessmentTabSwitch = async (uid, circleId, type) => {
  await setDoc(
    doc(db, 'reassessment_attempts', docId(uid, circleId)),
    { tabSwitchLog: arrayUnion({ type, timestamp: new Date().toISOString() }) },
    { merge: true }
  );
};

// `tabSwitchLog` can carry two entries (tab_hidden + window_blur) for the
// SAME physical moment of leaving — visibilitychange and blur both fire for
// one alt-tab — so a raw log length isn't "how many times they left," it's
// "how many events fired." This collapses entries within `dedupeMs` of each
// other into one "episode" (one real leave-and-return), which is what
// ReassessmentEngine's two-strike lockout actually counts against. Also
// used to re-derive the strike count on resume (page refresh mid-attempt),
// so a reload can't reset it — the persisted log is the only source of
// truth, never a counter that lives only in component state.
export const countViolationEpisodes = (tabSwitchLog, dedupeMs = 2000) => {
  const sorted = [...(tabSwitchLog || [])].sort(
    (a, b) => new Date(a.timestamp) - new Date(b.timestamp)
  );
  let episodes = 0;
  let lastAt = null;
  for (const entry of sorted) {
    const t = new Date(entry.timestamp).getTime();
    if (lastAt === null || t - lastAt > dedupeMs) episodes++;
    lastAt = t;
  }
  return episodes;
};

// Teacher-only: "🔓 Abrir Ahora" — bypasses the A/B class-window check for
// ONE student for a limited time (default 20 min), e.g. they're meeting
// the teacher outside class. ReassessmentEngine checks this alongside the
// regular window; it never bypasses the gate-pass check. Works whether or
// not the student has ever opened the reassessment page before (a plain
// merge onto a doc that may not exist yet — see the firestore.rules
// create/update rule, which allows admin either way). No separate "close
// it after they submit" logic is needed: once an attempt exists with a
// status, the engine's own status check runs before the window/override
// check ever does, so the override is moot the moment they start; if they
// never start, openUntil passing is the only other way it stops mattering.
export const grantReassessmentOverride = async (uid, circleId, minutes = 20) => {
  const ref = doc(db, 'reassessment_attempts', docId(uid, circleId));
  await setDoc(
    ref,
    {
      uid,
      circleId,
      override: { openUntil: new Date(Date.now() + minutes * 60000).toISOString(), grantedAt: new Date().toISOString() },
    },
    { merge: true }
  );
};

export const finishReassessmentAttempt = async (uid, circleId, { answers, score }) => {
  await setDoc(
    doc(db, 'reassessment_attempts', docId(uid, circleId)),
    { status: 'finished', answers, score, finishedAt: new Date().toISOString() },
    { merge: true }
  );
  await clearActiveReassessmentLock(uid);
};

// Quiz-only bonus ranking points (see src/utils/quizPoints.js) pay out
// ONCE per circle, ever — Scott's own call: a teacher-reset retake can
// still improve the GRADE, but the ranking points were already paid the
// first time, no re-grinding. `clearReassessmentAttempt`'s merge payload
// deliberately never touches `quizPointsAwarded`, so this flag survives a
// reset untouched and still reads `true` on a retaken attempt — nothing
// else needs to check "has this student already finished this circle
// before," the flag alone is the record.
export const markQuizPointsAwarded = async (uid, circleId) => {
  await setDoc(doc(db, 'reassessment_attempts', docId(uid, circleId)), { quizPointsAwarded: true }, { merge: true });
};

// Teacher-only: archives whatever's on the doc (finished OR a stuck
// in_progress session) into `history` and clears the active fields back to
// null, so ReassessmentEngine sees no current attempt and lets the student
// start a brand new one. Also clears the lockout flag, since a cleared
// attempt has nothing left to be locked INTO. A student can never do this
// themselves — retaking requires the teacher to let it happen, not a
// self-service "try again" — so this only ever runs from an admin-only UI
// (TeacherRecuperacionTab's 🔄 Reiniciar and 🛠️ Reiniciar Intento buttons).
export const clearReassessmentAttempt = async (uid, circleId) => {
  const ref = doc(db, 'reassessment_attempts', docId(uid, circleId));
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data();
    if (data.status) {
      const history = [
        ...(data.history || []),
        {
          status: data.status,
          score: data.score ?? null,
          finishedAt: data.finishedAt || null,
          questions: data.questions || [],
          answers: data.answers || {},
          tabSwitchLog: data.tabSwitchLog || [],
          ...(data.oral ? { oral: true } : {}),
        },
      ];
      await setDoc(
        ref,
        {
          status: null,
          questions: [],
          answers: {},
          score: null,
          startedAt: null,
          expiresAt: null,
          finishedAt: null,
          tabSwitchLog: [],
          oral: false,
          history,
        },
        { merge: true }
      );
    }
  }
  await clearActiveReassessmentLock(uid);
};

// Teacher-only glitch recovery, for an attempt stuck `in_progress` (a
// crash, a lost connection) — grades it with whatever was last autosaved
// and finishes it right now, same as if the student had submitted.
export const endReassessmentNow = async (uid, circleId) => {
  const ref = doc(db, 'reassessment_attempts', docId(uid, circleId));
  const snap = await getDoc(ref);
  if (!snap.exists() || snap.data().status !== 'in_progress') return;
  const data = snap.data();
  const graded = gradeAnswers(data.questions, data.answers || {});
  await finishReassessmentAttempt(uid, circleId, { answers: data.answers || {}, score: graded.score });
};

// Teacher-only: clears JUST the lockout flag, leaving the attempt's own
// status untouched — for the narrow case where the attempt data looks
// fine but the redirect-lock itself is stuck. Reopening the reassessment
// page will reassert the lock if the attempt is still genuinely
// in_progress, so this is a temporary unstick, not a real fix on its own.
export const unlockReassessmentAccess = async (uid) => {
  await clearActiveReassessmentLock(uid);
};

// Teacher-only bookkeeping: a finished reassessment's score still has to be
// hand-entered into Schoology, so this just tracks whether Scott has
// already done that for this one — purely a checklist flag, never read by
// grading/gating logic itself.
export const setReassessmentEnteredInGradebook = async (uid, circleId, entered) => {
  await setDoc(
    doc(db, 'reassessment_attempts', docId(uid, circleId)),
    { enteredInGradebook: entered, enteredInGradebookAt: entered ? new Date().toISOString() : null },
    { merge: true }
  );
};
