import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { doc, getDoc, setDoc, arrayRemove } from 'firebase/firestore';
import { db } from '../firebase.js';
import WorkoutEngine from './WorkoutEngine';
import StudentAvatar from '../components/StudentAvatar';
import MountainScene, { SUMMIT_SPACE, BASE_SPACE } from '../components/scenes/MountainScene';
import { Llama } from '../components/scenes/mountainArt';
import { useAuth } from '../context/AuthContext';
import { getWeekKey, getMonthKey, getTodayDateKey, bumpStreak, isAdminPreview, saveToProfile } from '../utils/pointsHelper';
import { computeChestAward } from '../utils/chests';
import { getAssignedDominioTasks, buildGradedProgressNode } from '../utils/learningPathProgress';
import { applyActiveMultiplier, multiplierFieldUpdate } from '../utils/perkMultiplier';
import { applyStreakFreeze } from '../utils/perkStreakFreeze';
import { nextSegmentPointer } from '../utils/perkRedemption';
import { withExtensions } from '../utils/homeworkExtension';

// A path is one content type from creation now — no more vocab/verbs/practical
// branches bundled into a single document, so there's nothing to tab between.
// "practical" is gone; sentences attach directly to a vocab or verb path's
// segments instead. CONTENT_TYPES also drives the page's accent color, so a
// verb path is visually distinct from a vocab path at a glance. Node shape
// used to also vary (hexagon for verbs) — reverted back to circle-only after
// review: the clip-path hexagon read as forced/unnatural rather than a clean
// hexagon, so color alone carries the distinction now.
const CONTENT_TYPES = {
  vocab: { label: 'Vocabulario', icon: '📖', theme: 'indigo' },
  verb: { label: 'Verbos', icon: '⚡', theme: 'emerald' },
  // A pure sentence-structure drill (adverbs, ser vs. estar, pretérito/
  // imperfecto, etc.) — no introduced_concepts, only pinned sentences.
  grammar: { label: 'Estructura', icon: '🧩', theme: 'purple' },
};

// The % score needed to pass a segment and advance, when the segment itself
// doesn't set its own masteryThreshold (see PathBuilder.jsx's "Umbral para
// Avanzar" field). K-Practice has its own, separately-set default (70, see
// KPracticePage.jsx) — the two aren't shared on purpose, since they're
// different programs with different bars.
const DEFAULT_MASTERY_THRESHOLD = 80;

// Zigzag path layout constants — a repeating offset pattern (as % from center)
// works for any number of segments without knowing the count ahead of time.
const PATH_X_PATTERN = [0, -15, 15];
const PATH_ROW_HEIGHT = 128;
const PATH_TOP_PAD = 70;
const NODE_SIZE = 76;
const CURRENT_NODE_SIZE = 92;
const CHECKPOINT_SIZE = 96;

const CheckIcon = ({ className, size = 28 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg>
);
const LockIcon = ({ className, size = 24 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V7a4 4 0 018 0v4" /></svg>
);
const TrophyIcon = ({ className, size = 34 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 21 12 17.27 5.82 21 7 14.14l-5-4.87 7.1-1.01L12 2z" /></svg>
);

export default function StudentLearningPath() {
  const { userData, refreshUserData } = useAuth();
  const { targetDia } = useParams();
  const [searchParams] = useSearchParams();
  const isAdmin = userData?.role === 'admin';
  // Admins previewing the Dashboard's S2/S4 toggle carry that choice here via
  // ?course= (the tile they clicked was already scoped to it) — a real
  // student always uses their own profile course, never a URL override.
  const courseOverride = searchParams.get('course');
  const course = isAdmin && (courseOverride === 's2' || courseOverride === 's4')
    ? courseOverride
    : (userData?.course || 's2');

  // --- STATE ---
  const [liveDia, setLiveDia] = useState(1);
  const [courseTasks, setAssignedTasks] = useState([]);
  const extensions = userData?.homeworkExtensions;
  const assignedTasks = useMemo(() => withExtensions(courseTasks, extensions, course), [courseTasks, extensions, course]);
  const [selectedPathId, setSelectedPathId] = useState('');
  const [unitData, setUnitData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fechaByDia, setFechaByDia] = useState({});
  const [activeWorkoutSegment, setActiveWorkoutSegment] = useState(null);

  // In-app feedback modal (replaces native alert() popups)
  const [feedbackModal, setFeedbackModal] = useState(null); // { tone, emoji, title, message }
  const closeFeedbackModal = () => setFeedbackModal(null);

  // The most recent FAILED attempt's raw score, so a won grade_bump token can
  // be offered right on the failure modal when it would actually be enough
  // to cross the threshold — cleared on a pass, overwritten on each new
  // failed attempt (see onComplete below). Not persisted; purely in-memory,
  // since a grade bump is only ever offered in direct response to the
  // attempt that just happened, never retroactively.
  const [lastFailedAttempt, setLastFailedAttempt] = useState(null); // { segId, score, masteryThreshold }

  // --- 1. FIND EVERY DOMINIO UNIT ASSIGNED TO THIS STUDENT'S COURSE SO FAR ---
  useEffect(() => {
    const fetchAssignments = async () => {
      setIsLoading(true);
      try {
        const tareasSnap = await getDoc(doc(db, 'curriculum_tracks', 'tareas_master'));

        // A day carried in the URL (e.g. from the Dashboard's day-preview override)
        // always wins — otherwise fall back to today's real day from the calendar,
        // same as every other day-gated card computes on its own.
        const parsedTargetDia = parseInt(targetDia, 10);
        let currentDay = parsedTargetDia;
        // Always fetched (not just when no URL override) — buildGradedProgressNode
        // needs the día->calendar-date map to resolve a due date regardless of
        // how this page was reached.
        const calSnap = await getDoc(doc(db, 'config', 'academic_year_2026_2027'));
        const calendarArray = calSnap.exists() ? (calSnap.data().map || []) : [];
        const dateMap = {};
        calendarArray.forEach((c) => {
          if (c.dia != null && c.fecha) dateMap[Number(c.dia)] = c.fecha;
        });
        setFechaByDia(dateMap);
        if (!currentDay) {
          const todayStr = new Date().toLocaleDateString('en-CA');
          const pastEntries = calendarArray.filter((c) => c.fecha && c.fecha <= todayStr && c.dia != null);
          currentDay = pastEntries.length > 0
            ? parseInt(pastEntries.sort((a, b) => b.fecha.localeCompare(a.fecha))[0].dia)
            : 1;
        }
        setLiveDia(currentDay);

        const tareasData = tareasSnap.exists() ? tareasSnap.data() : {};
        const assigned = getAssignedDominioTasks(tareasData[course] || [], currentDay);
        setAssignedTasks(assigned);

        // A specific unit carried in the URL (a Dashboard card deep-links to
        // its own path) wins over the "most recently assigned" default —
        // otherwise every card would land on whichever unit is newest.
        const pathOverride = searchParams.get('path');
        const overrideIsValid = pathOverride && assigned.some((t) => t.path_id === pathOverride);
        setSelectedPathId((prev) => (overrideIsValid ? pathOverride : prev || assigned[0]?.path_id || ''));
      } catch (error) {
        console.error('Error fetching assigned units:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAssignments();
  }, [course, targetDia]);

  // --- 2. LOAD THE SELECTED UNIT'S DOCUMENT ---
  useEffect(() => {
    // Clear both immediately, before the fetch even starts — otherwise the
    // map kept rendering the PREVIOUS unit's pods (still clickable) for the
    // moment it takes the new unit's doc to arrive, and any workout left
    // open from before the switch (shouldn't normally happen, but costs
    // nothing to guard) would keep showing its old content on top of the
    // newly-selected unit.
    setUnitData(null);
    setActiveWorkoutSegment(null);
    if (!selectedPathId) return;
    const fetchUnit = async () => {
      try {
        const snap = await getDoc(doc(db, 'learning_paths', selectedPathId));
        setUnitData(snap.exists() ? snap.data() : { title: 'Unidad' });
      } catch (error) {
        console.error('Error fetching unit:', error);
      }
    };
    fetchUnit();
  }, [selectedPathId]);

  // --- SHAPE DETECTION: a path built after the vocab/verb split has a flat
  // `pods` array + `contentType`. One built before it only has `branches` —
  // rendered here as a best-effort read of whichever branch has content,
  // since that old shape can no longer be authored (see Pod Creator), only
  // viewed. Progress for a legacy unit stays nested under that branch key,
  // exactly as it was already being written before this split existed.
  const isFlatPath = Array.isArray(unitData?.pods);
  const legacyBranchKey = !isFlatPath
    ? (unitData?.branches?.vocab?.pods?.length ? 'vocab' : unitData?.branches?.verbs?.pods?.length ? 'verbs' : 'practical')
    : null;
  // Memoized so the `|| []` legacy-branch fallback doesn't hand out a new
  // empty-array reference every render — that would defeat the
  // activeWorkoutHistory memo just below, which depends on `pods`.
  const pods = useMemo(
    () => (isFlatPath ? unitData.pods : (unitData?.branches?.[legacyBranchKey]?.pods || [])),
    [isFlatPath, unitData, legacyBranchKey]
  );
  const currentPodRef = useRef(null);

  // Everything every EARLIER segment in this path introduced, split by kind
  // (concepts as `history`, pinned sentences as `sentenceHistory`) — memoized
  // so it's only rebuilt when the active segment or the path's own pods
  // actually change, not on every unrelated re-render of this page (e.g. the
  // periodic userData refresh in AuthContext). Without this, WorkoutEngine's
  // own effect (keyed on `history`) saw a brand-new array reference on every
  // render and re-ran its whole concept/verb-group refetch while a workout
  // was still open, multiplying reads for no reason.
  const activeWorkoutHistory = useMemo(() => {
    if (!activeWorkoutSegment) return { history: [], sentenceHistory: [] };
    let conceptHist = [];
    let sentenceHist = [];
    let found = false;
    for (const pod of pods) {
      for (const seg of pod.segments) {
        if (seg.id === activeWorkoutSegment.id) { found = true; break; }
        if (seg.introduced_concepts) conceptHist = [...conceptHist, ...seg.introduced_concepts];
        if (seg.pinned_sentences) sentenceHist = [...sentenceHist, ...seg.pinned_sentences];
      }
      if (found) break;
    }
    return { history: conceptHist, sentenceHistory: sentenceHist };
  }, [pods, activeWorkoutSegment]);

  const contentType = isFlatPath ? (unitData?.contentType || 'vocab') : (legacyBranchKey === 'verbs' ? 'verb' : 'vocab');
  const contentConfig = CONTENT_TYPES[contentType] || CONTENT_TYPES.vocab;

  // --- PROGRESS SYNC (derived from live userData) ---
  const unitProgress = userData?.progress?.[selectedPathId];
  const progressNode = legacyBranchKey ? unitProgress?.[legacyBranchKey] : unitProgress;
  const activePodIndex = progressNode?.podIndex || 0;
  const activeSegmentIndex = progressNode?.segmentIndex || 0;

  // --- LAND ON CURRENT PROGRESS INSTEAD OF THE TOP OF THE PATH ---
  useEffect(() => {
    if (pods.length === 0) return;
    // A short delay lets the flex-col-reverse layout settle before measuring position.
    const t = setTimeout(() => {
      currentPodRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
    return () => clearTimeout(t);
  }, [pods.length, selectedPathId, activePodIndex, activeSegmentIndex]);

  // --- DYNAMIC COLOR DICTIONARIES ---
  // Page background uses the -100 shade, not -50 — at -50 the indigo/emerald
  // tints are all so close to white that vocab vs. verbs barely read as
  // different colors at a glance.
  const themeColors = {
    emerald: { bg: 'bg-emerald-100', active: 'bg-emerald-600', ring: 'ring-emerald-500', text: 'text-emerald-800', border: 'border-emerald-200', line: 'bg-emerald-400' },
    indigo: { bg: 'bg-indigo-100', active: 'bg-indigo-600', ring: 'ring-indigo-500', text: 'text-indigo-800', border: 'border-indigo-200', line: 'bg-indigo-400' },
    purple: { bg: 'bg-purple-100', active: 'bg-purple-600', ring: 'ring-purple-500', text: 'text-purple-800', border: 'border-purple-200', line: 'bg-purple-400' },
  };
  const theme = themeColors[contentConfig.theme] || themeColors.indigo;

  // --- MATH: STANDARD PROGRESS & GRADES ---
  // A pod marked "🎁 Bonificación" in the Pod Creator (pod.isBonus) never
  // counts toward the total or the completed count — a unit with, say, 6
  // graded pods plus a 7th bonus pod hits 100% at the end of pod 6, and the
  // bonus pod is pure extra credit (see the multiplier bump in onComplete
  // below) that can't push the percent past 100.
  const totalSegments = pods.reduce((acc, pod) => acc + (pod.isBonus ? 0 : (pod.segments?.length || 0)), 0);
  const completedSegments = pods.reduce((acc, pod, pIdx) => {
    if (pod.isBonus) return acc;
    if (pIdx < activePodIndex) return acc + (pod.segments?.length || 0);
    if (pIdx === activePodIndex) return acc + activeSegmentIndex;
    return acc;
  }, 0);

  const progressPercent = totalSegments > 0 ? Math.min(100, Math.round((completedSegments / totalSegments) * 100)) : 0;

  const getLetterGrade = (percent) => {
    if (percent >= 90) return 'A';
    if (percent >= 80) return 'B';
    if (percent >= 70) return 'C';
    if (percent >= 60) return 'D';
    return 'F';
  };
  const letterGrade = getLetterGrade(progressPercent);

  // Extract all time brackets safely from the live user profile
  const allTimePoints = userData?.total_points || userData?.current_path_points || 0;
  const dailyPoints = userData?.daily_points || 0;
  const pathPoints = progressNode?.path_points || 0;

  const selectedTask = assignedTasks.find((t) => t.path_id === selectedPathId);
  // By date: a B class has its midterm (día 39) before día 38.
  const isPast = (t) => (fechaByDia[Number(t.day_due)] ? fechaByDia[Number(t.day_due)] < new Date().toLocaleDateString('en-CA') : Number(t.day_due) < liveDia);
  const isPastDue = selectedTask && isPast(selectedTask);

  const skipSegmentToken = (userData?.perkTokens || []).find((t) => t.kind === 'skip_segment');

  // Tiered Grade Bump — Learning Path segment masteryThreshold ONLY, never
  // Recuperaciones' gate passThreshold (that's near_miss_pass's job, a
  // separate mechanic). One-time-use, same perkTokens shape as skip_segment
  // (arrayRemove on redeem) — not a session window like double_points, since
  // there's nothing to leave "armed" here: it only ever applies to the exact
  // segment attempt that just failed, right on that failure's own feedback
  // modal, never pre-activated ahead of time.
  const gradeBumpToken = (userData?.perkTokens || []).find((t) => t.kind === 'grade_bump');
  const activeSegDef = pods[activePodIndex]?.segments[activeSegmentIndex];
  const gradeBumpEligible = !!(
    gradeBumpToken &&
    lastFailedAttempt &&
    lastFailedAttempt.segId === activeSegDef?.id &&
    lastFailedAttempt.score + (gradeBumpToken.params?.boostPercent || 0) >= lastFailedAttempt.masteryThreshold
  );

  // Applying it advances the pointer exactly like a real passing completion
  // (same nextSegmentPointer math skip_segment already uses) — there's no
  // per-segment score stored anywhere for a Dominio path (completion % is
  // purely derived from the podIndex/segmentIndex pointer, see
  // learningPathProgress.js's getUnitSummary), so a bumped pass is
  // indistinguishable from a natural one to every downstream reader,
  // including Schoology export — nothing extra to flag.
  const handleUseGradeBump = async () => {
    if (!gradeBumpToken || !lastFailedAttempt || !userData?.uid) return;
    const { newPodIdx, newSegIdx } = nextSegmentPointer(pods, activePodIndex, activeSegmentIndex);
    const gradedFields = (!legacyBranchKey && selectedTask)
      ? buildGradedProgressNode({
          existingProgressNode: progressNode,
          newPodIndex: newPodIdx,
          newSegmentIndex: newSegIdx,
          meta: { isFlat: true, pods: pods.map((p) => ({ segmentCount: p.segments?.length || 0, isBonus: !!p.isBonus })), totalPods: pods.length },
          task: selectedTask,
          fechaByDia,
        })
      : { podIndex: newPodIdx, segmentIndex: newSegIdx };
    const newProgressNode = { path_points: pathPoints, ...gradedFields };
    const { score, masteryThreshold } = lastFailedAttempt;
    const boostPercent = gradeBumpToken.params?.boostPercent || 0;

    await setDoc(doc(db, 'users', userData.uid), {
      perkTokens: arrayRemove(gradeBumpToken),
      progress: {
        [selectedPathId]: legacyBranchKey ? { [legacyBranchKey]: newProgressNode } : newProgressNode,
      },
    }, { merge: true });
    await refreshUserData();

    setLastFailedAttempt(null);
    setFeedbackModal({
      tone: 'success',
      emoji: '📈',
      title: '¡Bono de Nota aplicado!',
      message: `${score}% + ${boostPercent}% de bono = suficiente para pasar el ${masteryThreshold}% — ¡avanzaste!`,
    });
  };

  // Skip-a-segment: advances the pointer exactly like a real 100% completion
  // (see nextSegmentPointer's own comment) but awards 0 points — the
  // legendary chest that earned the token already paid out. No
  // WorkoutEngine session needed, just the same merge-write shape onComplete
  // already produces.
  const handleSkipSegment = async () => {
    if (!skipSegmentToken || !userData?.uid) return;
    const { newPodIdx, newSegIdx } = nextSegmentPointer(pods, activePodIndex, activeSegmentIndex);
    const gradedFields = (!legacyBranchKey && selectedTask)
      ? buildGradedProgressNode({
          existingProgressNode: progressNode,
          newPodIndex: newPodIdx,
          newSegmentIndex: newSegIdx,
          meta: { isFlat: true, pods: pods.map((p) => ({ segmentCount: p.segments?.length || 0, isBonus: !!p.isBonus })), totalPods: pods.length },
          task: selectedTask,
          fechaByDia,
        })
      : { podIndex: newPodIdx, segmentIndex: newSegIdx };
    const newProgressNode = { path_points: pathPoints, ...gradedFields };

    await setDoc(doc(db, 'users', userData.uid), {
      perkTokens: arrayRemove(skipSegmentToken),
      progress: {
        [selectedPathId]: legacyBranchKey ? { [legacyBranchKey]: newProgressNode } : newProgressNode,
      },
    }, { merge: true });
    await refreshUserData();
  };

  // --- ZIGZAG PATH LAYOUT: flatten pods into one climbable list of segment
  // nodes + a checkpoint node per pod, then give each a computed x/y position.
  // This works for any pod/segment count — nothing here is hardcoded to a
  // specific unit's length.
  const pathItemsRaw = [];
  pods.forEach((pod, pIdx) => {
    const podLocked = !isAdmin && pIdx > activePodIndex;
    (pod.segments || []).forEach((seg, sIdx) => {
      const isCompleted = pIdx < activePodIndex || (pIdx === activePodIndex && sIdx < activeSegmentIndex);
      const isCurrent = pIdx === activePodIndex && sIdx === activeSegmentIndex;
      pathItemsRaw.push({
        key: seg.id, kind: 'segment', pod, pIdx, seg, sIdx,
        isCompleted, isCurrent, isLocked: podLocked,
        canClick: isAdmin || isCompleted || isCurrent,
      });
    });
    pathItemsRaw.push({
      key: `${pod.id}_checkpoint`, kind: 'checkpoint', pod, pIdx,
      isCompleted: pIdx < activePodIndex, isLocked: podLocked,
    });
  });

  const pathTotalHeight = pathItemsRaw.length * PATH_ROW_HEIGHT + PATH_TOP_PAD + 50;
  const pathItems = pathItemsRaw.map((item, idx) => {
    const reverseIdx = pathItemsRaw.length - 1 - idx;
    return {
      ...item,
      x: item.kind === 'checkpoint' ? 50 : 50 + PATH_X_PATTERN[idx % PATH_X_PATTERN.length],
      y: PATH_TOP_PAD + reverseIdx * PATH_ROW_HEIGHT,
    };
  });
  // The trail winds up from the first stop through every other. `trailWalked`
  // is the stretch already climbed; past the last stop it goes to the summit.
  const trailThrough = (stops) => stops.map((p, i) => {
    if (i === 0) return `M${p.x},${p.y}`;
    const middle = (stops[i - 1].y + p.y) / 2;
    return `C${stops[i - 1].x},${middle} ${p.x},${middle} ${p.x},${p.y}`;
  }).join(' ');
  const lastBend = [{ x: 44, y: 0 }, { x: 54, y: -62 }, { x: 47, y: -112 }];
  const summit = { x: 50, y: 124 - SUMMIT_SPACE };
  const currentStop = pathItems.findIndex((p) => p.isCurrent);
  const atSummit = pathItems.length > 0 && activePodIndex >= pods.length;
  const trailWhole = trailThrough([...pathItems, ...lastBend, summit]);
  const trailWalked = trailThrough(atSummit ? [...pathItems, ...lastBend, summit] : pathItems.slice(0, currentStop + 1));
  const climber = atSummit ? { x: 48, y: summit.y + 74 } : pathItems[currentStop];
  const climberSide = atSummit || climber?.x <= 50 ? 1 : -1;

  if (isLoading) {
    return (
      <div className={`min-h-screen bg-slate-50 flex items-center justify-center`}>
        <div className="text-xl font-bold text-slate-500 animate-pulse">Preparando las rutas...</div>
      </div>
    );
  }

  if (assignedTasks.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center gap-3">
        <span className="text-5xl">🗺️</span>
        <h1 className="text-xl font-black text-slate-800">Todavía no hay unidades asignadas</h1>
        <p className="text-slate-500 font-medium max-w-sm">Cuando tu profesor asigne una unidad de Learning Path, aparecerá aquí.</p>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen font-sans flex flex-col">

      {/* FIXED TOP PROGRESS & POINTS BAR */}
      <div className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200 p-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-2">
            <div>
              <Link to="/rutas" className="block w-fit py-1 text-sm font-bold text-slate-700 underline underline-offset-4 hover:text-slate-950">← Todas mis rutas</Link>
              <h1 className="text-xl! m-0! tracking-normal! font-black! text-slate-800 flex items-center flex-wrap gap-2">
                <span>{contentConfig.icon}</span>
                {unitData?.title || 'Ruta de Aprendizaje'}
                {isAdmin && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full align-middle">ADMIN</span>}
                {isPastDue && <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full align-middle">Vencido — Día {selectedTask.day_due}</span>}
              </h1>

              {/* UNIT SELECTOR — every unit assigned so far, due date doesn't gate access */}
              {assignedTasks.length > 1 && (
                <select
                  value={selectedPathId}
                  onChange={(e) => setSelectedPathId(e.target.value)}
                  className="mt-1 text-xs font-bold text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-indigo-400"
                >
                  {assignedTasks.map((task) => (
                    <option key={task.path_id} value={task.path_id}>
                      {task.titulo || task.path_id} {isPast(task) ? '(Vencido)' : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* GAMIFICATION PILLS */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full border border-emerald-200 shadow-sm">
                📅 Hoy: {dailyPoints}
              </span>
              <span className="bg-amber-100 text-amber-700 px-2.5 py-1 rounded-full border border-amber-200 shadow-sm">
                🏆 Totales: {allTimePoints}
              </span>
              <span className={`px-2.5 py-1 rounded-full shadow-sm border ${theme.bg} ${theme.border} ${theme.text}`}>
                {contentConfig.label}: {pathPoints}
              </span>

              {/* GRADE & PERCENTAGE PILL */}
              <span className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full border border-slate-200 shadow-sm flex items-center gap-2">
                <span className={`text-sm font-black ${
                  letterGrade === 'A' ? 'text-emerald-600' :
                  letterGrade === 'B' ? 'text-blue-600' :
                  letterGrade === 'C' ? 'text-amber-600' : 'text-rose-600'
                }`}>{letterGrade}</span>
                <span className="text-slate-400">|</span>
                <span>{progressPercent}% <span className="hidden md:inline font-medium">Completado</span></span>
              </span>
            </div>
          </div>

          <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
            <div
              className={`h-2.5 rounded-full ${theme.active} transition-all duration-500`}
              style={{ width: `${progressPercent}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* THE ZIGZAG PATH, climbing a mountain from the jungle to the snow */}
      <div className="flex-1 flex flex-col justify-end">
        {pods.length === 0 ? (
          <div className={`flex-1 text-center py-20 ${theme.bg}`}>
            <span className="text-6xl">{contentConfig.icon}</span>
            <h2 className="text-2xl font-black text-slate-800 mt-4 uppercase tracking-tighter">Próximamente</h2>
            <p className="text-slate-500 font-medium mt-2">Esta unidad aún está en construcción.</p>
          </div>
        ) : (
          <div className="relative w-full px-4" style={{ paddingTop: SUMMIT_SPACE, paddingBottom: BASE_SPACE }}>
          <MountainScene
            height={SUMMIT_SPACE + pathTotalHeight + BASE_SPACE}
            climbY={SUMMIT_SPACE + (climber?.y ?? pathTotalHeight)}
            progress={progressPercent / 100}
            done={atSummit || (totalSegments > 0 && progressPercent >= 100)}
            paused={!!activeWorkoutSegment || !!feedbackModal}
          />
          <div className="relative z-10 w-full max-w-[420px] mx-auto" style={{ height: pathTotalHeight }}>
            <svg width="100%" height={pathTotalHeight} viewBox={`0 0 100 ${pathTotalHeight}`} preserveAspectRatio="none" className="absolute inset-0 pointer-events-none overflow-visible" fill="none" strokeLinecap="round">
              <path d={trailWhole} stroke="#6b4f35" strokeOpacity=".45" strokeWidth="26" vectorEffect="non-scaling-stroke" />
              <path d={trailWhole} stroke="#d9bd8f" strokeWidth="19" vectorEffect="non-scaling-stroke" />
              <path d={trailWhole} stroke="#b8935f" strokeWidth="3" strokeDasharray="1 14" vectorEffect="non-scaling-stroke" />
              <path d={trailWalked} stroke="#f59e0b" strokeWidth="11" vectorEffect="non-scaling-stroke" />
              <path d={trailWalked} stroke="#fde68a" strokeWidth="4" vectorEffect="non-scaling-stroke" />
            </svg>

            {pathItems.map((item) => {
              if (item.kind === 'checkpoint') {
                const state = item.isCompleted ? 'done' : item.isLocked ? 'locked' : 'pending';
                const styles = {
                  done: { box: 'bg-amber-500', icon: 'text-white', label: 'text-amber-700', suffix: '· ¡Completo!' },
                  locked: { box: 'bg-slate-200 border-4 border-slate-300', icon: 'text-slate-400', label: 'text-slate-500', suffix: '· Bloqueado' },
                  pending: { box: 'bg-white border-4 border-amber-300', icon: 'text-amber-400', label: 'text-amber-700', suffix: '' },
                }[state];
                return (
                  <div key={item.key}>
                    <div
                      className={`absolute rounded-full flex items-center justify-center shadow-md ${styles.box}`}
                      style={{
                        left: `calc(${item.x}% - ${CHECKPOINT_SIZE / 2}px)`, top: item.y - CHECKPOINT_SIZE / 2, width: CHECKPOINT_SIZE, height: CHECKPOINT_SIZE,
                      }}
                    >
                      <TrophyIcon className={styles.icon} />
                    </div>
                    <div
                      className={`absolute text-center text-[11px] font-black uppercase tracking-wide ${styles.label}`}
                      style={{ left: 0, right: 0, top: item.y + CHECKPOINT_SIZE / 2 + 8 }}
                    >
                      <span className="inline-block bg-white/95 rounded-full px-3 py-0.5 shadow">Nivel {item.pIdx + 1} {styles.suffix}</span>
                    </div>
                  </div>
                );
              }

              const size = item.isCurrent ? CURRENT_NODE_SIZE : NODE_SIZE;
              const adminBypass = isAdmin && !item.isCompleted && !item.isCurrent;

              let bgClass, content, ringClass = '';
              if (item.isCompleted) {
                bgClass = 'bg-emerald-500';
                content = <CheckIcon className="text-white" />;
              } else if (item.isCurrent) {
                bgClass = theme.active;
                content = <span className="text-white font-black text-2xl">{item.sIdx + 1}</span>;
                ringClass = `ring-4 ${theme.ring} animate-pulse`;
              } else if (item.isLocked) {
                bgClass = 'bg-slate-200';
                content = <LockIcon className="text-slate-400" />;
              } else {
                bgClass = 'bg-slate-100 border-2 border-slate-300';
                content = <span className="text-slate-300 font-black text-lg">{item.sIdx + 1}</span>;
              }
              if (adminBypass) ringClass += ' ring-2 ring-purple-400 ring-offset-2';

              const Tag = item.canClick ? 'button' : 'div';

              return (
                <React.Fragment key={item.key}>
                  {item.isCurrent && (
                    <div className="absolute z-10 text-center pointer-events-none" style={{ left: `calc(${item.x}% - 90px)`, width: 180, top: item.y - size / 2 - 58 }}>
                      <span className={`inline-block bg-white border-2 ${theme.border} ${theme.text} text-xs font-black px-3 py-1.5 rounded-2xl shadow-sm whitespace-nowrap`}>
                        ¡Empieza aquí!
                      </span>
                      <div className={`w-0 h-0 mx-auto ${theme.text}`} style={{ borderLeft: '7px solid transparent', borderRight: '7px solid transparent', borderTop: '7px solid currentColor' }}></div>
                      {skipSegmentToken && (
                        <button
                          type="button"
                          onClick={handleSkipSegment}
                          className="pointer-events-auto mt-1 inline-block bg-slate-800 text-white text-[10px] font-black px-3 py-1 rounded-full shadow-sm whitespace-nowrap hover:bg-slate-700"
                        >
                          ⏭️ Saltar segmento
                        </button>
                      )}
                    </div>
                  )}
                  {/* Solid backing, so the trail doesn't show through its pulse. */}
                  {item.isCurrent && (
                    <div className="absolute rounded-full bg-white" style={{ left: `calc(${item.x}% - ${size / 2}px)`, top: item.y - size / 2, width: size, height: size }} />
                  )}
                  <Tag
                    type={Tag === 'button' ? 'button' : undefined}
                    onClick={item.canClick ? () => setActiveWorkoutSegment(item.seg) : undefined}
                    ref={item.isCurrent ? currentPodRef : null}
                    className={`absolute rounded-full flex items-center justify-center shadow-md transition-transform p-0 ${bgClass} ${ringClass} ${item.canClick ? 'hover:scale-105 active:scale-95 cursor-pointer' : 'cursor-default'}`}
                    style={{
                      left: `calc(${item.x}% - ${size / 2}px)`, top: item.y - size / 2, width: size, height: size,
                    }}
                  >
                    {content}
                  </Tag>
                </React.Fragment>
              );
            })}

            {/* The student and their llama, walking up as they pass each stop. */}
            {climber && (
              <div
                aria-hidden="true"
                className="absolute pointer-events-none flex items-end transition-[left,top] duration-[1400ms] ease-in-out motion-reduce:transition-none"
                style={{
                  left: `calc(${climber.x}% + ${climberSide > 0 ? 50 : -146}px)`, top: climber.y - 30, width: 96, height: 66,
                  flexDirection: climberSide > 0 ? 'row' : 'row-reverse',
                }}
              >
                <span className="rounded-full ring-2 ring-white shadow-lg bg-white shrink-0"><StudentAvatar avatarConfig={userData?.avatarConfig} uid={userData?.uid} size={46} /></span>
                <svg viewBox="-34 -94 78 96" className="w-12 h-16 -mx-0.5 shrink-0" style={{ transform: climberSide > 0 ? 'scaleX(-1)' : undefined }}><Llama /></svg>
              </div>
            )}

            <div className="absolute text-center text-[11px] font-bold text-slate-600" style={{ left: 0, right: 0, top: (pathItems[0]?.y ?? 0) + CURRENT_NODE_SIZE / 2 + 14 }}>
              <span className="inline-block bg-white/95 rounded-full px-3 py-0.5 shadow">Inicio de la ruta</span>
            </div>
          </div>
          </div>
        )}
      </div>

      {/* RENDER THE WORKOUT ENGINE IF ACTIVE */}
      {activeWorkoutSegment && (
        <WorkoutEngine
          course={course}
          segment={activeWorkoutSegment}
          podIndex={pods.findIndex((p) => p.segments.some((s) => s.id === activeWorkoutSegment.id))}
          history={activeWorkoutHistory.history}
          sentenceHistory={activeWorkoutHistory.sentenceHistory}
          onClose={() => setActiveWorkoutSegment(null)}
          onComplete={async (segId, score, numQs, regularCount = 0, sentenceCount = 0) => {
            setActiveWorkoutSegment(null);

            // --- 1. GAMIFICATION MATH: 1 pt/regular question, 2 pts/sentence question, tiered by accuracy ---
            const baseScore = (regularCount * 1) + (sentenceCount * 2);

            // Apply multipliers based on mastery threshold
            let multiplier = 1;
            if (score === 100) multiplier = 3;
            else if (score >= 90) multiplier = 2;
            else if (score >= 80) multiplier = 1.5;

            // A qualifying score inside a "🎁 Bonificación" pod (segments
            // beyond the graded 100% goal — see progressPercent above) earns
            // a +0.5 bump on top of its mastery multiplier: 3x becomes 3.5x,
            // 2x becomes 2.5x, 1.5x becomes 2x. A sub-80% attempt (multiplier
            // stays 1, no tier reached) doesn't get the bump.
            const completedSegPodIdx = pods.findIndex((pod) => (pod.segments || []).some((s) => s.id === segId));
            const isBonusCompletion = completedSegPodIdx >= 0 && !!pods[completedSegPodIdx]?.isBonus;
            if (isBonusCompletion && multiplier >= 1.5) multiplier += 0.5;

            // 10-point floor applies to every activity
            const totalPointsEarned = Math.max(10, Math.round(baseScore * multiplier));

            // --- 2. CALCULATE NEW POSITION ---
            let newPodIdx = activePodIndex;
            let newSegIdx = activeSegmentIndex;

            const currentActiveSeg = pods[activePodIndex]?.segments[activeSegmentIndex];
            const masteryThreshold = currentActiveSeg?.masteryThreshold ?? DEFAULT_MASTERY_THRESHOLD;

            // Requires the segment's mastery threshold (or the site-wide
            // default, if this segment never overrode it) to advance.
            if (score >= masteryThreshold && segId === currentActiveSeg?.id) {
              if (activeSegmentIndex < pods[activePodIndex].segments.length - 1) {
                newSegIdx = activeSegmentIndex + 1;
              } else {
                newPodIdx = activePodIndex + 1;
                newSegIdx = 0;
              }
            }

            const saveAndTell = async () => {
              // --- 3. FIRESTORE SAVE (flat for a new-shape path, nested under
              //     the legacy branch key for a path built before the split) ---
              // Admins can freely browse/test any pod already (see isLocked below,
              // untouched by adminPlayMode) and by default shouldn't rack up
              // scores/progress meant for students — unless they've opted into
              // adminPlayMode (Scott's own account, Dec 2026), in which case this
              // write runs exactly like it would for a student. See isAdminPreview.
              if (!isAdminPreview(userData) && userData && userData.uid && selectedPathId) {
                // A save normally takes under a second; say so only when it's slow.
                const slow = setTimeout(() => setFeedbackModal({ tone: 'warning', emoji: '💾', title: 'Guardando…', message: 'La conexión está lenta. No cierres la página.' }), 1500);
                try {
                  await saveToProfile(userData.uid, async (existingData) => {
                    const weekKey = getWeekKey();
                    const monthKey = getMonthKey();
                    const dayKey = getTodayDateKey();

                    const existingPathProgress = existingData.progress?.[selectedPathId];

                    // Double-points multiplies the award before any running total
                    // sees it, same as every other point-award site — see
                    // perkMultiplier.js.
                    const { points: effectivePointsEarned, clearMultiplier } = applyActiveMultiplier(existingData, totalPointsEarned);

                    let newTotal = effectivePointsEarned;
                    let newMonthly = effectivePointsEarned;
                    let newWeekly = effectivePointsEarned;
                    let newDaily = effectivePointsEarned;
                    let newPathPoints = effectivePointsEarned;
                    const data = existingData;
                    newTotal += (data.total_points || data.current_path_points || 0);
                    if (data.monthKey === monthKey) newMonthly += (data.monthly_points || 0);
                    if (data.weekKey === weekKey) newWeekly += (data.weekly_points || 0);
                    if (data.dayKey === dayKey) newDaily += (data.daily_points || 0);
                    newPathPoints += (legacyBranchKey
                      ? existingPathProgress?.[legacyBranchKey]?.path_points
                      : existingPathProgress?.path_points) || 0;

                    // Due-date/penalty grading only applies to a current flat-shape
                    // path with its Dominio tarea opted in (enforceDueDate) — a
                    // legacy branched path can no longer be newly authored, so it
                    // never gets this treatment, and an un-enforced task's node
                    // comes back byte-identical to the old { podIndex, segmentIndex }.
                    const gradedFields = (!legacyBranchKey && selectedTask)
                      ? buildGradedProgressNode({
                          existingProgressNode: existingPathProgress,
                          newPodIndex: newPodIdx,
                          newSegmentIndex: newSegIdx,
                          meta: { isFlat: true, pods: pods.map((p) => ({ segmentCount: p.segments?.length || 0, isBonus: !!p.isBonus })), totalPods: pods.length },
                          task: selectedTask,
                          fechaByDia,
                        })
                      : { podIndex: newPodIdx, segmentIndex: newSegIdx };

                    const newProgressNode = { path_points: newPathPoints, ...gradedFields };
                    const { streakFields, tokenToRemove } = applyStreakFreeze(existingData, bumpStreak(existingData));
                    const chestFields = await computeChestAward(existingData, effectivePointsEarned, streakFields.streak_count);

                    return {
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
                      progress: {
                        [selectedPathId]: legacyBranchKey ? { [legacyBranchKey]: newProgressNode } : newProgressNode,
                      }
                    };
                  });

                  // Without this, the next node/pod only unlocks once the
                  // AuthContext poll ticks (up to 30s) — see userData/poll
                  // landmine in CLAUDE.md. The path's locked/current state
                  // above is derived straight from userData, so a student
                  // otherwise has to manually refresh to see they advanced.
                  await refreshUserData();

                } catch (error) {
                  console.error('Error saving to Firestore:', error);
                  setFeedbackModal({
                    tone: 'error',
                    emoji: '⚠️',
                    title: 'No se guardó',
                    message: `Obtuviste un ${score}%, pero hay un problema con la conexión. Guarda otra vez antes de salir.`,
                    retry: saveAndTell,
                  });
                  return;
                } finally {
                  clearTimeout(slow);
                }
              }

              // --- 4. FEEDBACK --- (same pass bar as the advance check above,
              // not the fixed 80/90/100 multiplier scale, which never moves)
              if (score >= masteryThreshold) {
                setLastFailedAttempt(null);
                setFeedbackModal({
                  tone: 'success',
                  emoji: '🎉',
                  title: '¡Excelente! ¡Aprobaste!',
                  message: `Obtuviste un ${score}%. Multiplicador: ${multiplier}x (+${totalPointsEarned} pts)`,
                });
              } else {
                setLastFailedAttempt({ segId, score, masteryThreshold });
                setFeedbackModal({
                  tone: 'warning',
                  emoji: '💪',
                  title: '¡Buen esfuerzo!',
                  message: `Obtuviste un ${score}%. Necesitas al menos ${masteryThreshold}% para avanzar — ¡puedes intentarlo de nuevo! (+${totalPointsEarned} pts de práctica)`,
                });
              }
            };
            await saveAndTell();
          }}
        />
      )}

      {/* FEEDBACK MODAL (replaces native alert() popups) */}
      {feedbackModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
          onClick={feedbackModal.retry ? undefined : closeFeedbackModal}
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
            {feedbackModal.tone === 'warning' && gradeBumpEligible && (
              <button
                onClick={handleUseGradeBump}
                className="mb-3 w-full px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest text-white shadow-md transition-all hover:scale-105 bg-purple-600 hover:bg-purple-700"
              >
                📈 Usar Bono de Nota (+{gradeBumpToken.params?.boostPercent ?? 0}%)
              </button>
            )}
            {feedbackModal.retry && (
              <button
                onClick={() => {
                  closeFeedbackModal();
                  feedbackModal.retry();
                }}
                className="mb-3 w-full px-6 py-3 rounded-xl font-black text-sm text-stone-950 bg-amber-300 hover:bg-amber-200"
              >
                Guardar otra vez
              </button>
            )}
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
              {feedbackModal.retry ? 'Salir sin guardar' : 'Continuar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
