import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { doc, getDoc, setDoc, updateDoc, arrayUnion, arrayRemove, deleteField, FieldPath } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { db, app } from '../../firebase'; // 👈 Make sure 'app' is imported here!
import { getCachedCollection, getCachedDoc, invalidateCollectionCache } from '../../utils/firestoreCache';
import {
  fetchUnitProgressMeta,
  getAssignedDominioTasks,
  getUnitSummary,
  computeGradedPercent,
} from '../../utils/learningPathProgress';
import LessonExceptionModal from './components/LessonExceptionModal';
import SelfEvaluationModal from './components/SelfEvaluationModal';
import NotasDeCancion from './components/NotasDeCancion';
import TeacherRecuperacionTab from './components/TeacherRecuperacionTab';
import ImportarNotas from './components/ImportarNotas';
import NotaDetalle from '../../components/notas/NotaDetalle';
import BadgeIcon from '../../components/BadgeIcon';
import { getAllEarnedBadges, BADGE_TIER_LABELS } from '../../utils/gamification';
import {
  getAssignedWarmups,
  getAssignedCuriosidades,
  buildWarmupBreakdown,
  weightedAverageFromBreakdown,
} from '../../utils/warmupBreakdown';
import { fetchGateCircles } from '../../utils/evaluaciones';
import { EXEMPT, currentRange, datesFor, gradeFor, songGrade, songTitle } from '../../utils/notas';
import { fetchKnownNames, fetchNotes, fetchPaths, notesFor, songNoteId } from '../../utils/notasData';
import { withExtensions } from '../../utils/homeworkExtension';
import { lessonGrade, lessonKey, lessonTasks } from '../../utils/practicaSets';
import { SELF_EVALUATION_GRADE, fetchAllSelfEvaluations, gradedDias, hasSelfEvaluation } from '../../utils/selfEvaluation';

// Below 50 = flag red, below 70 = flag yellow, otherwise no flag.
const getFlagClasses = (percent) => {
  if (percent == null) return 'text-slate-400';
  if (percent < 50) return 'text-rose-400 bg-rose-950/40 border-rose-900/60';
  if (percent < 70) return 'text-amber-400 bg-amber-950/40 border-amber-900/60';
  return 'text-emerald-400 bg-slate-900 border-slate-700';
};

// Current quarter = the one whose date range contains today; null (no match,
// or no quarters configured yet) falls back to an all-time average.
const getCurrentQuarter = (quarters, todayStr) => {
  return (
    (quarters || []).find((q) => q.startDate && q.endDate && q.startDate <= todayStr && todayStr <= q.endDate) ||
    null
  );
};

export default function TeacherGradebook() {
  const [searchParams] = useSearchParams();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  // Lets a favorited link (e.g. /admin-secret-portal-grades?tab=recuperacion)
  // deep-link straight into a tab instead of always landing on 'gradebook'.
  const [activeTab, setActiveTab] = useState(() => {
    const tab = searchParams.get('tab');
    return ['recuperacion', 'diagnostics', 'importar'].includes(tab) ? tab : 'gradebook';
  });
  const [unitColumns, setUnitColumns] = useState([]); // [{ path_id, titulo, day_due, courses: Set }]
  const [unitMeta, setUnitMeta] = useState({}); // { [path_id]: { isFlat, pods, totalPods } }

  // One column per on-site quiz/reassessment circle (see
  // src/student/ReassessmentEngine.jsx + the /examen and /reevaluacion
  // routes) — [{ circleId, evalLabel, evalDia, course }]. Separate from
  // unitColumns (Dominio) since these pull from reassessment_attempts, not
  // users.progress.
  const [evaluacionColumns, setEvaluacionColumns] = useState([]);
  // "${uid}__${circleId}" -> that student's reassessment_attempts doc —
  // same key shape the doc id itself uses, so a lookup never needs its own
  // query, just this one map built once per load.
  const [attemptsByKey, setAttemptsByKey] = useState({});

  // course -> today's assigned calentamiento docId (or null)
  // Conversations with the self-evaluation rubric, and everyone's answers by "${uid}__${id}".
  const [selfEvalConversations, setSelfEvalConversations] = useState([]);
  const [selfEvaluations, setSelfEvaluations] = useState({});
  const [selfEvalModal, setSelfEvalModal] = useState(null); // { name, title, record }
  // Imported grades (VHL, KWL, Schoology), and what else the class grade is made of.
  const [notes, setNotes] = useState([]);
  const [knownNames, setKnownNames] = useState({});
  const [gradeSources, setGradeSources] = useState(null); // { calendar, tareas, evaluaciones, metas, songs }
  const [notaModal, setNotaModal] = useState(null); // uid
  const [lessonModal, setLessonModal] = useState(null); // { student, col, override }
  const [songModal, setSongModal] = useState(null); // song id
  const [todaysWarmupByCourse, setTodaysWarmupByCourse] = useState({});
  // Every calentamiento doc (id, course, dia, title, excused), so we know
  // which warmups were actually assigned (and by when) for the
  // missing-assignment = 0 logic, and can list them by title in a breakdown.
  const [allCalentamientos, setAllCalentamientos] = useState([]);
  // Small graded practice cards (Gustar, prepositional pronouns, etc.) — same
  // assignment/grading shape as calentamientos, folded into the same
  // "Promedio Calentamientos" average.
  const [allPracticeCards, setAllPracticeCards] = useState([]);
  // Every curiosidad (flattened from the single curiosidades/_bundle doc) —
  // only the ones with interactive questions attached are gradable, and due
  // the same way calentamientos are (their own day field, via
  // calendarFechaByDia) — see getAssignedCuriosidades.
  const [allCuriosidades, setAllCuriosidades] = useState([]);
  // school calendar "dia" number -> fecha, to know when a given warmup's
  // dia was actually assigned/due
  const [calendarFechaByDia, setCalendarFechaByDia] = useState({});

  // Grading-period (quarter) config, editable from this page
  const [quarters, setQuarters] = useState([]);
  const [quarterModalOpen, setQuarterModalOpen] = useState(false);
  const [quarterDraft, setQuarterDraft] = useState([]);
  // Which grading period the "Promedio Calentamientos" column shows —
  // 'current' (today's quarter), 'all' (all-time), or a quarter's index —
  // so a teacher can still pull up Q1's average after Q1 has ended instead
  // of only ever seeing whichever quarter today happens to fall in.
  const [viewQuarterId, setViewQuarterId] = useState('current');
  // { student, breakdown, quarterLabel } — the per-assignment popup opened
  // by clicking a student's Promedio Calentamientos badge.
  const [breakdownModal, setBreakdownModal] = useState(null);
  // { student, item, gradeInput, status } — opened by clicking one item's
  // score/"Sin Hacer" pill inside the breakdown popup above, to excuse that
  // one assignment for this student only or override its grade.
  const [overrideModal, setOverrideModal] = useState(null);
  const [pathOverrideModal, setPathOverrideModal] = useState(null); // { student, col, extendDaysInput, waivePenalty }

  // Roster filter: 'all' or `${course}|${section}`
  const [rosterFilter, setRosterFilter] = useState('all');

  // Diagnostic specific states
  const [selectedWarmupId, setSelectedWarmupId] = useState('');
  // Grouped by exact item missed (verb+subject+tense) — NOT one entry per
  // student, so the list reads as "what's going wrong" ranked by frequency.
  const [aggregatedErrors, setAggregatedErrors] = useState([]);
  // Students whose first-attempt verb accuracy on the selected warmup was
  // below 70% — named here (unlike aggregatedErrors above) since the whole
  // point is knowing who to follow up with.
  const [strugglingStudents, setStrugglingStudents] = useState([]);

  // 🔑 Password Reset Modal State
  const [resetModal, setResetModal] = useState(null); // { uid, email, newPassword, status }

  // 🏆 Special Trophy Modal State — hand-awarded, not tied to points/progress
  const [trophyModal, setTrophyModal] = useState(null); // { uid, email, name, icon, note, status }
  const [awardingTrophy, setAwardingTrophy] = useState(false);
  const [badgeCatalog, setBadgeCatalog] = useState([]); // Insignias catalog, for "pick an existing badge" in the trophy modal
  const [learningPathsById, setLearningPathsById] = useState({}); // for deriving a student's already-earned pod badges

  const [refreshing, setRefreshing] = useState(false);

  const loadGradebookData = async (force = false) => {
    // The roster is nothing else's cache to share (only this page reads
    // 'users' this way) and this tool exists specifically to check a
    // student's CURRENT state live in class — always pull fresh instead of
    // risking a stale in-memory snapshot from an earlier mount this tab.
    const fetchStudents = async () => {
      try {
        const allUsers = await getCachedCollection('users', { force: true });
        // independent accounts (former students who registered outside any
        // current class block) never show up in a teacher's live roster.
        setStudents(allUsers.filter((u) => u.role === 'student' && !u.independent));
      } catch (error) {
        console.error('Error fetching gradebook data:', error);
      }
    };

    const fetchQuarters = async () => {
      try {
        const snap = await getDoc(doc(db, 'config', 'academic_quarters'));
        setQuarters(snap.exists() ? snap.data().quarters || [] : []);
      } catch (error) {
        console.error('Error fetching quarter config:', error);
      }
    };

    // Same catalog the Insignias manager (GamificationManager) edits — lets
    // the special-trophy modal offer "pick an existing badge" instead of
    // only ever typing a one-off icon/name by hand.
    const fetchBadgeCatalog = async () => {
      try {
        const snap = await getDoc(doc(db, 'config', 'gamification'));
        setBadgeCatalog(snap.exists() ? snap.data().badges || [] : []);
      } catch (error) {
        console.error('Error fetching badge catalog:', error);
      }
    };

    // Same data Header.jsx uses to compute a student's own earned badges —
    // lets the trophy modal show what a student has ALREADY earned, not
    // just let a teacher hand-award a new one.
    const fetchLearningPaths = async () => {
      try {
        const paths = await getCachedCollection('learning_paths');
        setLearningPathsById(Object.fromEntries(paths.map((p) => [p.id, p])));
      } catch (error) {
        console.error('Error fetching learning paths for badge lookup:', error);
      }
    };

    const fetchCalendarAndWarmups = async (liveDia) => {
      try {
        const [calentamientos, practiceCards, curiosidadesBundleSnap] = await Promise.all([
          getCachedCollection('calentamientos', { force }),
          getCachedCollection('practice_cards', { force }),
          getDoc(doc(db, 'curiosidades', '_bundle')),
        ]);
        const todaysByCourse = {};
        calentamientos.forEach((c) => {
          if (Number(c.dia) === liveDia && !todaysByCourse[c.course]) {
            todaysByCourse[c.course] = c.id;
          }
        });
        setAllCalentamientos(calentamientos);
        setAllPracticeCards(practiceCards);
        setTodaysWarmupByCourse(todaysByCourse);

        const curiosidadItems = curiosidadesBundleSnap.exists() ? curiosidadesBundleSnap.data()?.items || {} : {};
        setAllCuriosidades(Object.entries(curiosidadItems).map(([id, data]) => ({ id, ...data })));
      } catch (error) {
        console.error('Error fetching calentamientos for gradebook:', error);
      }
    };

    const fetchLearningPathColumns = async () => {
      try {
        const [calSnap, tareasSnap] = await Promise.all([
          getDoc(doc(db, 'config', 'academic_year_2026_2027')),
          getDoc(doc(db, 'curriculum_tracks', 'tareas_master')),
        ]);

        const calendarArray = calSnap.exists() ? (calSnap.data().map || []) : [];
        const todayStr = new Date().toLocaleDateString('en-CA');
        const pastEntries = calendarArray.filter((c) => c.fecha && c.fecha <= todayStr && c.dia != null);
        const liveDia = pastEntries.length > 0
          ? parseInt(pastEntries.sort((a, b) => b.fecha.localeCompare(a.fecha))[0].dia)
          : 1;

        const fechaByDia = {};
        calendarArray.forEach((c) => {
          if (c.dia != null && c.fecha) fechaByDia[Number(c.dia)] = c.fecha;
        });
        setCalendarFechaByDia(fechaByDia);

        await fetchCalendarAndWarmups(liveDia);

        const tareasData = tareasSnap.exists() ? tareasSnap.data() : {};
        const columnsByPathId = {};
        ['s2', 's4'].forEach((courseId) => {
          const assigned = getAssignedDominioTasks(tareasData[courseId] || [], liveDia);
          assigned.forEach((task) => {
            if (!columnsByPathId[task.path_id]) {
              columnsByPathId[task.path_id] = {
                path_id: task.path_id,
                titulo: task.titulo,
                day_due: task.day_due,
                enforceDueDate: task.enforceDueDate,
                latePenaltyPerDay: task.latePenaltyPerDay,
                courses: new Set(),
              };
            }
            columnsByPathId[task.path_id].courses.add(courseId);
          });
        });

        const columns = Object.values(columnsByPathId);
        setUnitColumns(columns);

        const metaEntries = await Promise.all(
          columns.map(async (col) => [col.path_id, await fetchUnitProgressMeta(col.path_id)])
        );
        setUnitMeta(Object.fromEntries(metaEntries));
      } catch (error) {
        console.error('Error fetching learning path columns:', error);
      }
    };

    // One column per quiz/reassessment circle across both courses — same
    // fetchGateCircles scan Recuperacion.jsx and the Dashboard's Evaluación
    // card use, so all three stay in sync with whatever actually gates a
    // quiz. reassessment_attempts never flowed into this export
    // before (only a manual enteredInGradebook checklist flag) — this is
    // what finally lets a quiz OR reassessment score reach Schoology the
    // same automated way Dominio/Práctica already do.
    const fetchEvaluacionColumns = async () => {
      try {
        const [circlesS2, circlesS4, attempts] = await Promise.all([
          fetchGateCircles('s2'),
          fetchGateCircles('s4'),
          getCachedCollection('reassessment_attempts', { force }),
        ]);
        setEvaluacionColumns(
          [...circlesS2, ...circlesS4].map((c) => ({
            circleId: c.id,
            evalLabel: c.evalLabel,
            evalDia: c.evalDia,
            course: c.course,
          }))
        );
        setAttemptsByKey(Object.fromEntries(attempts.map((a) => [`${a.uid}__${a.circleId}`, a])));
      } catch (error) {
        console.error('Error fetching evaluación columns:', error);
      }
    };

    const fetchSelfEvaluationColumns = async () => {
      try {
        const [conversations, records] = await Promise.all([getCachedCollection('conversaciones', { force }), fetchAllSelfEvaluations()]);
        setSelfEvalConversations(conversations.filter(hasSelfEvaluation));
        setSelfEvaluations(records);
      } catch (error) {
        console.error('Error fetching the self-evaluations:', error);
      }
    };

    const fetchGradeSources = async () => {
      try {
        const [year, tareas, evaluaciones, songs, imported, names] = await Promise.all([
          getCachedDoc('config', 'academic_year_2026_2027', { force }),
          getCachedDoc('curriculum_tracks', 'tareas_master', { force }),
          getCachedDoc('curriculum_tracks', 'evaluaciones_master', { force }),
          getCachedCollection('musica', { force }),
          fetchNotes(),
          fetchKnownNames(),
        ]);
        const calendar = year?.map || [];
        const today = new Date().toLocaleDateString('en-CA');
        const dates = datesFor(calendar);
        const metas = await fetchPaths([...(tareas?.s2 || []), ...(tareas?.s4 || [])].filter((t) => dates[Number(t.day_assigned)] <= today));
        setNotes(imported);
        setKnownNames(names);
        setGradeSources({ calendar, tareas, evaluaciones, metas, songs });
      } catch (error) {
        console.error('Error fetching what the class grade is made of:', error);
      }
    };

    await Promise.all([
      fetchGradeSources(),
      fetchStudents(),
      fetchQuarters(),
      fetchBadgeCatalog(),
      fetchLearningPaths(),
      fetchLearningPathColumns(),
      fetchEvaluacionColumns(),
      fetchSelfEvaluationColumns(),
    ]);
  };

  useEffect(() => {
    loadGradebookData().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // No auto-polling — this used to force a full, uncached read of every
  // student doc every 90s (previously every 20s) just from leaving this tab
  // open, which was a major driver of Firestore read cost on its own. The
  // "🔄 Actualizar" button below is the only way to pull fresh data now.
  const handleRefresh = async () => {
    setRefreshing(true);
    invalidateCollectionCache('users');
    invalidateCollectionCache('calentamientos');
    invalidateCollectionCache('practice_cards');
    invalidateCollectionCache('reassessment_attempts');
    await loadGradebookData(true);
    setRefreshing(false);
  };

  // Resolves the dropdown's 'current' / 'all' / quarter-index selection to
  // an actual quarter object (or null for all-time) — 'current' is a LIVE
  // choice (whichever quarter today falls in), while picking a specific
  // quarter stays pinned to it even once the calendar moves past it, so
  // Q1's average is still there to record after Q1 has ended.
  const getSelectedQuarter = () => {
    if (viewQuarterId === 'all') return null;
    if (viewQuarterId === 'current') return getCurrentQuarter(quarters, new Date().toLocaleDateString('en-CA'));
    const quarter = quarters[Number(viewQuarterId)];
    return quarter || null;
  };

  // --- WARMUP AVERAGE for the selected grading period, scoped to warmups
  // that belong to the student's own course.
  // A calentamiento counts as "assigned" once its day's date has arrived;
  // if the student never completed it, it counts as a 0 in the average
  // instead of being skipped (which used to quietly inflate the average).
  // Practice cards (small graded activities like Gustar) are assigned/graded
  // the exact same way and fold into this SAME breakdown/average, tagged
  // with `kind` so the popup can tell the two apart. ---
  const getCombinedBreakdown = (student, quarter, todayStr) => {
    const assigned = getAssignedWarmups(allCalentamientos, calendarFechaByDia, student.course, todayStr, quarter);
    const assignedPractice = getAssignedWarmups(allPracticeCards, calendarFechaByDia, student.course, todayStr, quarter);
    const assignedCuriosidades = getAssignedCuriosidades(allCuriosidades, calendarFechaByDia, student.course, todayStr, quarter);
    const practicePossible = (c) => c.gradeWeight || 1;
    const curiosidadPossible = (c) => c.gradeWeight || 1;
    // Flat completion credit — the accuracy percentage stored alongside
    // `completed` drives ranking points elsewhere, never the class grade.
    const curiosidadGrade = (entry) => (entry?.completed ? 100 : 0);
    return [
      ...buildWarmupBreakdown(assigned, student.progress?.warmups || {}).map((b) => ({ ...b, kind: 'calentamiento' })),
      ...buildWarmupBreakdown(assignedPractice, student.progress?.practiceCards || {}, practicePossible).map((b) => ({ ...b, kind: 'practica' })),
      ...buildWarmupBreakdown(assignedCuriosidades, student.progress?.curiosidades || {}, curiosidadPossible, curiosidadGrade).map((b) => ({
        ...b,
        kind: 'curiosidad',
      })),
    ];
  };

  const getWarmupAverage = (student) => {
    const quarter = getSelectedQuarter();
    const todayStr = new Date().toLocaleDateString('en-CA');
    const breakdown = getCombinedBreakdown(student, quarter, todayStr);
    return { percent: weightedAverageFromBreakdown(breakdown), quarterLabel: quarter?.label || null };
  };

  // Full per-assignment breakdown for the popup — same assigned set and
  // quarter as getWarmupAverage above, just not collapsed to one number.
  const getWarmupBreakdownForStudent = (student) => {
    const quarter = getSelectedQuarter();
    const todayStr = new Date().toLocaleDateString('en-CA');
    return { breakdown: getCombinedBreakdown(student, quarter, todayStr), quarterLabel: quarter?.label || null };
  };

  // Writes (or clears, when overridePatch is null) a per-student override on
  // one assigned item — either `{ excused: true }` (drops it from this
  // student's average entirely, rather than counting a 0) or
  // `{ grade: <0-100> }` (replaces whatever they scored, or lack of a
  // submission, with a specific grade). Lives alongside the student's own
  // submission under the same progress entry, so clearing it simply
  // un-hides their original work. `kind` ('calentamiento' | 'practica' |
  // 'curiosidad') picks the matching progress map — see getCombinedBreakdown
  // above for why they share this shape.
  const PROGRESS_FIELD_BY_KIND = { practica: 'practiceCards', curiosidad: 'curiosidades' };
  const applyTeacherOverride = async (uid, kind, itemId, overridePatch) => {
    const progressField = PROGRESS_FIELD_BY_KIND[kind] || 'warmups';
    // updateDoc, because a merge would keep what the last exception had and this one doesn't.
    await updateDoc(doc(db, 'users', uid), new FieldPath('progress', progressField, itemId, 'teacherOverride'), overridePatch ?? deleteField());

    // Computed from the current `students` state up front (rather than as a
    // side effect inside the setStudents updater) so it's available
    // immediately below to also refresh the breakdown popup's own snapshot —
    // the updater callback itself runs on React's own schedule, not
    // synchronously with this call.
    const currentStudent = students.find((s) => s.uid === uid);
    if (!currentStudent) return;
    const existingEntry = currentStudent.progress?.[progressField]?.[itemId] || {};
    const withoutOverride = { ...existingEntry };
    delete withoutOverride.teacherOverride;
    const newEntry = overridePatch === null ? withoutOverride : { ...existingEntry, teacherOverride: overridePatch };
    const updatedStudent = {
      ...currentStudent,
      progress: { ...currentStudent.progress, [progressField]: { ...currentStudent.progress?.[progressField], [itemId]: newEntry } },
    };

    setStudents((prev) => prev.map((s) => (s.uid === uid ? updatedStudent : s)));

    // The breakdown popup holds a snapshot from when it opened — refresh it
    // in place so the pill's new state (or reverted state) shows immediately.
    setBreakdownModal((prev) =>
      prev && prev.student.uid === uid
        ? { ...prev, student: updatedStudent, ...getWarmupBreakdownForStudent(updatedStudent) }
        : prev
    );
  };

  // --- TODAY'S ASSIGNED WARMUP STATUS for this student's course ---
  // Override-aware, same as buildWarmupBreakdown: a teacherOverride entry
  // has no `.completed`/`.grade` of its own (those stay on the student's
  // original submission, if any), so checking plain truthiness of `entry`
  // used to render an excused or manually-graded item as "done" with a
  // broken "null%" pill instead of reflecting the override.
  const getTodaysWarmupStatus = (student) => {
    const todaysId = todaysWarmupByCourse[student.course];
    if (!todaysId) return { status: 'none' };
    const entry = student.progress?.warmups?.[todaysId];
    const override = entry?.teacherOverride;
    if (override?.excused) return { status: 'excused' };
    if (typeof override?.grade === 'number') return { status: 'done', percent: override.grade, rawScore: null };
    if (entry?.completed) return { status: 'done', percent: entry.grade ?? null, rawScore: entry.rawScore };
    const draft = student.progress?.warmups_draft?.[todaysId];
    if (draft) return { status: 'in_progress' };
    return { status: 'not_started' };
  };

  // --- One learning-path percent per unit column, for one student ---
  // Returns null when the unit doesn't apply to this student's course (so
  // the cell can render a blank dash) rather than a misleading 0%.
  // Past an enforced due date, this is the locked on-time-plus-late-credit
  // percent (computeGradedPercent), not the raw live percent.
  const getUnitPercentForStudent = (student, col) => {
    if (!col.courses.has(student.course)) return null;
    const meta = unitMeta[col.path_id];
    if (!meta || meta.totalPods === 0) return null;
    const livePercent = getUnitSummary(student.progress, col.path_id, meta).percent;
    return computeGradedPercent(student.progress?.[col.path_id], livePercent, col, calendarFechaByDia);
  };

  // Writes (or clears) a per-student, per-learning-path override — a
  // deadline extension and/or a waived late penalty. Mirrors
  // applyTeacherOverride's shape/merge pattern, but targets
  // progress[pathId].teacherOverride directly rather than one of the
  // warmup/practica/curiosidad progress maps.
  const applyPathOverride = async (uid, pathId, overridePatch) => {
    await updateDoc(doc(db, 'users', uid), new FieldPath('progress', pathId, 'teacherOverride'), overridePatch ?? deleteField());

    const currentStudent = students.find((s) => s.uid === uid);
    if (!currentStudent) return;
    const existingEntry = currentStudent.progress?.[pathId] || {};
    const newEntry = overridePatch === null
      ? { ...existingEntry, teacherOverride: undefined }
      : { ...existingEntry, teacherOverride: overridePatch };
    setStudents((prev) => prev.map((s) => (
      s.uid === uid ? { ...s, progress: { ...s.progress, [pathId]: newEntry } } : s
    )));
  };

  // Directly moves a student's REAL position in a learning path — unlike
  // applyPathOverride's forceCreditPercent (a cosmetic facade that leaves
  // podIndex/segmentIndex untouched), this writes the actual pointer
  // StudentLearningPath.jsx reads, so the student resumes from here too
  // next time they open the path. getUnitSummary/computeGradedPercent
  // both compute the grade purely from this position, so every segment
  // before the new one is automatically "complete" for grading — no
  // separate point value to invent. Ranking/leaderboard path_points are
  // deliberately left untouched: those are earned per-attempt from actual
  // performance, with no fixed "right" value to backfill for a segment
  // the student never played.
  const applyManualAdvance = async (uid, pathId, { podIndex, segmentIndex }) => {
    const currentStudent = students.find((s) => s.uid === uid);
    const fromPodIndex = currentStudent?.progress?.[pathId]?.podIndex || 0;
    const fromSegmentIndex = currentStudent?.progress?.[pathId]?.segmentIndex || 0;
    await setDoc(
      doc(db, 'users', uid),
      {
        progress: {
          [pathId]: {
            podIndex,
            segmentIndex,
            lastManualAdvance: {
              from: { podIndex: fromPodIndex, segmentIndex: fromSegmentIndex },
              to: { podIndex, segmentIndex },
              at: new Date().toISOString(),
            },
          },
        },
      },
      { merge: true }
    );
    setStudents((prev) => prev.map((s) => (
      s.uid === uid
        ? { ...s, progress: { ...s.progress, [pathId]: { ...(s.progress?.[pathId] || {}), podIndex, segmentIndex } } }
        : s
    )));
  };

  // Hoisted out of the gradebook table's render block so the CSV export
  // button (in the filter bar above the table) can build rows from exactly
  // what's on screen, instead of recomputing the same filter/sort twice.
  const visibleStudents = useMemo(() => (
    students
      .filter((s) => rosterFilter === 'all' || `${s.course}|${s.section}` === rosterFilter)
      .sort((a, b) => {
        // Viewing a single block already has one course/section, so this is
        // a no-op there — it only matters for "Todos los estudiantes",
        // where it groups everyone by block instead of mixing them
        // alphabetically, which is what you actually want while entering
        // Schoology IDs block by block.
        const blockCompare = `${a.course || ''}|${a.section || ''}`.localeCompare(`${b.course || ''}|${b.section || ''}`);
        if (blockCompare !== 0) return blockCompare;
        const lastCompare = (a.lastName || '').localeCompare(b.lastName || '');
        return lastCompare !== 0 ? lastCompare : (a.firstName || '').localeCompare(b.firstName || '');
      })
  ), [students, rosterFilter]);

  // One column per Dominio unit relevant to a currently-visible student's
  // course, oldest-due first. Past-due units stay listed (unitColumns has
  // no upper due-date bound), so old grades remain visible/retrievable.
  const visibleUnitColumns = useMemo(() => (
    unitColumns
      .filter((col) => visibleStudents.some((s) => col.courses.has(s.course)))
      .sort((a, b) => Number(a.day_due) - Number(b.day_due))
  ), [unitColumns, visibleStudents]);

  // One column per quiz/reassessment circle relevant to a currently-visible
  // student's course, oldest evalDia first — same shape/intent as
  // visibleUnitColumns above.
  const visibleEvaluacionColumns = useMemo(() => (
    evaluacionColumns
      .filter((col) => visibleStudents.some((s) => s.course === col.course))
      .sort((a, b) => Number(a.evalDia || 0) - Number(b.evalDia || 0))
  ), [evaluacionColumns, visibleStudents]);

  // A student's current score for one circle — whichever attempt is the
  // live `finished` one on their reassessment_attempts doc, be it their
  // original quiz (/examen) or a later reassessment retake (/reevaluacion);
  // both land in the exact same field, so this one lookup covers either.
  const getEvaluacionScoreForStudent = (student, col) => {
    const attempt = attemptsByKey[`${student.uid}__${col.circleId}`];
    return attempt?.status === 'finished' ? attempt.score : null;
  };

  // One column per conversation with a self-evaluation, once its day has come (or
  // somebody has done it), oldest first. Handing it in is the whole grade.
  const visibleSelfEvalColumns = useMemo(() => {
    const today = new Date().toLocaleDateString('en-CA');
    return selfEvalConversations
      .map((c) => ({ id: c.id, titulo: c.titulo, courses: [c.courses || []].flat(), dias: gradedDias(c) }))
      .filter((col) => (
        visibleStudents.some((s) => col.courses.includes(s.course)) &&
        (col.dias.some((d) => calendarFechaByDia[d] && calendarFechaByDia[d] <= today) || visibleStudents.some((s) => selfEvaluations[`${s.uid}__${col.id}`]))
      ))
      .sort((a, b) => Math.min(...a.dias, 999) - Math.min(...b.dias, 999));
  }, [selfEvalConversations, selfEvaluations, visibleStudents, calendarFechaByDia]);

  // The whole class grade, exactly as the student sees it in "Mi nota", for the period
  // chosen above (by itself, the one that counts today).
  const gradeRange = useMemo(() => {
    if (viewQuarterId === 'current') return currentRange(quarters, new Date().toLocaleDateString('en-CA'));
    return quarters[Number(viewQuarterId)] || null; // 'all' is the whole year
  }, [quarters, viewQuarterId]);
  const gradesByUid = useMemo(() => {
    if (!gradeSources) return new Map();
    const { calendar, tareas, evaluaciones, metas, songs } = gradeSources;
    const attempts = Object.values(attemptsByKey);
    return new Map(visibleStudents.map((student) => {
      const { course, id } = student;
      return [id, gradeFor({
        student,
        course,
        today: new Date().toLocaleDateString('en-CA'),
        range: gradeRange,
        fechaByDia: datesFor(calendar, student.section),
        tasks: tareas?.[course] || [],
        metas,
        attempts: attempts.filter((a) => a.uid === id),
        evaluaciones: evaluaciones?.[course] || [],
        conversations: selfEvalConversations,
        handedIn: new Set(selfEvalConversations.filter((c) => selfEvaluations[`${id}__${c.id}`]).map((c) => c.id)),
        songs,
        calentamientos: allCalentamientos,
        practiceCards: allPracticeCards,
        curiosidades: allCuriosidades,
        imported: notesFor(notes, id),
      })];
    }));
  }, [gradeSources, gradeRange, visibleStudents, attemptsByKey, selfEvalConversations, selfEvaluations, allCalentamientos, allPracticeCards, allCuriosidades, notes]);

  // Grades from a book's site have a column (and go in the CSV). The ones that came from
  // Schoology don't: they are already there.
  const visibleNotes = useMemo(() => (
    notes
      .filter((n) => n.source !== 'schoology' && !n.songId && visibleStudents.some((s) => n.scores?.[s.id] !== undefined))
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  ), [notes, visibleStudents]);

  // One column per song the class has had: { id, title, fecha, grades: Map(uid -> percent) }.
  const visibleSongs = useMemo(() => {
    if (!gradeSources) return [];
    const today = new Date().toLocaleDateString('en-CA');
    const dates = Object.fromEntries(visibleStudents.map((s) => [s.section, datesFor(gradeSources.calendar, s.section)]));
    return gradeSources.songs.flatMap((song) => {
      const grades = new Map();
      let fecha = null;
      visibleStudents.forEach((s) => {
        const changed = notes.find((n) => n.id === songNoteId(s.course, song.id))?.scores?.[s.id];
        const grade = songGrade(song, { course: s.course, fechaByDia: dates[s.section], today, changed });
        if (!grade) return;
        grades.set(s.id, grade.percent);
        if (!fecha || grade.fecha < fecha) fecha = grade.fecha;
      });
      return grades.size ? [{ id: song.id, title: songTitle(song), fecha, grades }] : [];
    }).sort((a, b) => a.fecha.localeCompare(b.fecha));
  }, [gradeSources, visibleStudents, notes]);
  // One column per lesson's homework done on the site, for the period chosen above:
  // { key, title, fecha, grades: Map(uid -> lessonGrade) }.
  const visibleLessons = useMemo(() => {
    if (!gradeSources) return [];
    const today = new Date().toLocaleDateString('en-CA');
    const dates = Object.fromEntries(visibleStudents.map((s) => [s.section, datesFor(gradeSources.calendar, s.section)]));
    return ['s2', 's4'].flatMap((course) => lessonTasks(gradeSources.tareas?.[course]).flatMap((task) => {
      const grades = new Map();
      let fecha = null;
      visibleStudents.filter((s) => s.course === course).forEach((s) => {
        const fechaByDia = dates[s.section];
        if (!(fechaByDia[Number(task.day_assigned)] <= today)) return;
        const [extended] = withExtensions([task], s.homeworkExtensions, course);
        const grade = lessonGrade({ progress: s.progress, course, task: extended, cards: allPracticeCards, fechaByDia, today });
        if (!grade || (gradeRange && !(grade.fecha >= gradeRange.startDate && grade.fecha <= gradeRange.endDate))) return;
        grades.set(s.id, grade);
        if (!fecha || grade.fecha < fecha) fecha = grade.fecha;
      });
      return grades.size ? [{ key: lessonKey(course, task), title: task.titulo || task.lesson, fecha, grades }] : [];
    })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  }, [gradeSources, visibleStudents, allPracticeCards, gradeRange]);
  const saveLessonException = async (student, key, patch) => {
    // updateDoc puts the whole exception in place of the last one.
    await updateDoc(doc(db, 'users', student.id), new FieldPath('progress', 'practiceSets', key, 'teacherOverride'), patch ?? deleteField());
    setStudents((prev) => prev.map((s) => (
      s.id === student.id
        ? { ...s, progress: { ...s.progress, practiceSets: { ...s.progress?.practiceSets, [key]: patch ? { teacherOverride: patch } : {} } } }
        : s
    )));
  };
  const openSong = visibleSongs.find((s) => s.id === songModal);

  const getStudentDisplayName = (student) => (
    student.firstName || student.lastName
      ? `${student.firstName || ''} ${student.lastName || ''}`.trim()
      : student.email
  );

  const csvEscape = (val) => {
    const s = String(val ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  // Schoology's grade CSV import matches students by "Unique User ID" (the
  // SIS/PowerSchool ID Schoology already has synced in) and updates scores
  // on assignments that must already exist in that course's gradebook —
  // there's no "category" field in the import itself, since a category is a
  // property of the assignment, set when the teacher creates it in
  // Schoology. So each column here is prefixed with the category it should
  // be created under, to make that one-time Schoology-side setup
  // unambiguous and keep it consistent every time this is re-exported.
  const handleExportCsv = () => {
    const header = [
      'ID de Schoology', 'Nombre', 'Email', 'Curso', 'Sección',
      ...visibleUnitColumns.map((col) => `[Dominio] ${col.titulo}`),
      ...visibleEvaluacionColumns.map((col) => `[Evaluación] ${col.evalLabel}`),
      ...visibleSelfEvalColumns.map((col) => `[Español Práctico] ${col.titulo}`),
      ...visibleSongs.map((s) => `[Español Práctico] ${s.title}`),
      ...visibleNotes.map((n) => `[${n.category === 'evaluaciones' ? 'Evaluación' : n.category === 'practico' ? 'Español Práctico' : 'Práctica'}] ${n.title}`),
      ...visibleLessons.map((l) => `[Práctica] ${l.title}`),
      '[Trabajo de Clase] Promedio Calentamientos y Práctica',
    ];
    const rows = [header];
    const missingIds = [];

    visibleStudents.forEach((student) => {
      const displayName = getStudentDisplayName(student);
      if (!student.schoologyId) missingIds.push(displayName);
      const { percent: avgPercent } = getWarmupAverage(student);
      const unitCells = visibleUnitColumns.map((col) => {
        const p = getUnitPercentForStudent(student, col);
        return p == null ? '' : Math.round(p);
      });
      const evaluacionCells = visibleEvaluacionColumns.map((col) => {
        const score = getEvaluacionScoreForStudent(student, col);
        return score == null ? '' : Math.round(score);
      });
      rows.push([
        student.schoologyId || '',
        displayName,
        student.email || '',
        student.course?.toUpperCase() || '',
        student.section || '',
        ...unitCells,
        ...evaluacionCells,
        ...visibleSelfEvalColumns.map((col) => (selfEvaluations[`${student.uid}__${col.id}`] ? SELF_EVALUATION_GRADE : '')),
        ...visibleSongs.map((s) => {
          const percent = s.grades.get(student.id);
          return percent === undefined || percent === EXEMPT ? '' : percent;
        }),
        // In points, because an exam's assignment in Schoology is worth 500, not 100.
        ...visibleNotes.map((n) => {
          const percent = n.scores?.[student.id];
          return percent === undefined || percent === EXEMPT ? '' : Math.round(percent * n.max) / 100;
        }),
        // Blank until it counts, so nobody gets an early zero.
        ...visibleLessons.map((l) => {
          const g = l.grades.get(student.id);
          return g && !g.excused && (g.due || g.percent >= 100) ? g.percent : '';
        }),
        avgPercent == null ? '' : Math.round(avgPercent),
      ]);
    });

    if (missingIds.length > 0) {
      alert(`⚠️ ${missingIds.length} estudiante(s) no tienen ID de Schoology (se exportan con esa celda en blanco, Schoology no podrá emparejarlos):\n\n${missingIds.join(', ')}`);
    }

    const csvContent = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    // Leading BOM keeps accented characters (á, ñ...) intact when the file
    // is opened in Excel instead of showing up as mojibake.
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const scope = rosterFilter === 'all' ? 'todos' : rosterFilter.replace('|', '_');
    link.download = `notas_${scope}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSchoologyIdChange = (uid, value) => {
    setStudents((prev) => prev.map((s) => (s.uid === uid ? { ...s, schoologyId: value } : s)));
  };

  const handleSchoologyIdBlur = async (uid, value) => {
    try {
      await setDoc(doc(db, 'users', uid), { schoologyId: value.trim() }, { merge: true });
    } catch (err) {
      console.error('Error saving Schoology ID:', err);
    }
  };

  const saveQuarters = async () => {
    await setDoc(doc(db, 'config', 'academic_quarters'), { quarters: quarterDraft }, { merge: true });
    setQuarters(quarterDraft);
    setQuarterModalOpen(false);
  };

  // --- DIAGNOSTIC AGGREGATION LOGIC ---
  // Scoped to the same roster filter as the Gradebook tab (rosterFilter, via
  // visibleStudents) — previously this always scanned every student
  // regardless of block, so two different sections' errors for the same
  // warmup (e.g. 4A and 1B) showed up mixed together in one list.
  useEffect(() => {
    if (activeTab === 'diagnostics' && selectedWarmupId) {
      // Group every first-attempt miss by the exact item it was on (verb +
      // subject + tense) instead of one entry per individual wrong answer —
      // the list below ranks items by how many students missed them, with
      // no student names (that's what strugglingStudents is for).
      const groups = new Map();
      const totalVerbs = allCalentamientos.find((c) => c.id === selectedWarmupId)?.bakedQuestions?.length || 0;
      const struggling = [];

      visibleStudents.forEach((student) => {
        const warmupData = student.progress?.warmups?.[selectedWarmupId];
        if (!warmupData?.completed) return;

        const errors = warmupData.errors || [];
        errors.forEach((err) => {
          const key = `${err.verb}|${err.subject}|${err.tense}`;
          if (!groups.has(key)) {
            groups.set(key, {
              verb: err.verb,
              subject: err.subject,
              tense: err.tense,
              expected: err.expected,
              count: 0,
              answerCounts: new Map(),
            });
          }
          const g = groups.get(key);
          g.count += 1;
          const given = err.studentInput || '(vacío)';
          g.answerCounts.set(given, (g.answerCounts.get(given) || 0) + 1);
        });

        // Total verb count comes from the warmup's own configBlocks-driven
        // size, which stays constant across every student's redo (even a
        // freshly-generated set draws the same number of verbs) — so it's a
        // safe denominator even for a student who redid this warmup.
        if (totalVerbs > 0) {
          const firstTryAccuracy = Math.round(((totalVerbs - errors.length) / totalVerbs) * 100);
          if (firstTryAccuracy < 70) {
            struggling.push({
              name: student.firstName ? `${student.firstName} ${student.lastName}` : student.email.split('@')[0],
              accuracy: firstTryAccuracy,
            });
          }
        }
      });

      const grouped = Array.from(groups.values())
        .map((g) => ({
          ...g,
          answers: Array.from(g.answerCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([answer, n]) => (n > 1 ? `${answer} (×${n})` : answer)),
        }))
        .sort((a, b) => b.count - a.count || a.verb.localeCompare(b.verb));

      struggling.sort((a, b) => a.accuracy - b.accuracy);

      setAggregatedErrors(grouped);
      setStrugglingStudents(struggling);
    } else {
      setAggregatedErrors([]);
      setStrugglingStudents([]);
    }
  }, [activeTab, selectedWarmupId, visibleStudents, allCalentamientos]);

  const getAvailableWarmupIds = () => {
    const ids = new Set();
    visibleStudents.forEach((student) => {
      if (student.progress?.warmups) {
        Object.keys(student.progress.warmups).forEach((id) => ids.add(id));
      }
    });
    return Array.from(ids).sort();
  };

  // 🚀 ADMIN PASSWORD OVERRIDE HANDLER
// 🚀 ADMIN PASSWORD OVERRIDE HANDLER
const handleResetPassword = async () => {
  if (!resetModal.newPassword || resetModal.newPassword.length < 6) {
    setResetModal({ ...resetModal, status: 'Error: Mínimo 6 caracteres' });
    return;
  }
  
  setResetModal({ ...resetModal, status: 'Actualizando en Firebase...' });
  
  try {
    const functions = getFunctions(app); // 👈 Pass the main app instance here!
    const adminResetPassword = httpsCallable(functions, 'adminResetPassword');
    
    await adminResetPassword({ 
      uid: resetModal.uid, 
      newPassword: resetModal.newPassword 
    });
    
    setResetModal({ ...resetModal, status: '¡Éxito! Contraseña actualizada.' });
    
    // Auto-close after success
    setTimeout(() => setResetModal(null), 2000);
  } catch (error) {
    console.error("Password reset error:", error);
    setResetModal({ ...resetModal, status: 'Error: Verifica tu conexión o permisos.' });
  }
};

  // 🏆 SPECIAL TROPHY: hand-awarded for anything not tracked by points or
  // pod progress (effort, attitude, whatever). Stored directly on the user
  // doc — TrophyCase/gamification.js reads it as a third badge type.
  const handleAwardTrophy = async () => {
    if (!trophyModal?.name?.trim()) {
      setTrophyModal({ ...trophyModal, status: 'Error: El trofeo necesita un nombre.' });
      return;
    }
    setAwardingTrophy(true);
    const trophy = {
      id: `trophy_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trophyModal.name.trim(),
      icon: trophyModal.icon.trim() || '🏆',
      note: trophyModal.note.trim(),
      awardedAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'users', trophyModal.uid), { specialTrophies: arrayUnion(trophy) }, { merge: true });
      invalidateCollectionCache('users');
      setStudents((prev) =>
        prev.map((s) => (s.uid === trophyModal.uid ? { ...s, specialTrophies: [...(s.specialTrophies || []), trophy] } : s))
      );
      setTrophyModal({ ...trophyModal, name: '', icon: '🏆', note: '', status: `✅ "${trophy.name}" otorgado.`, existing: [...(trophyModal.existing || []), trophy] });
    } catch (error) {
      console.error('Error awarding trophy:', error);
      setTrophyModal({ ...trophyModal, status: 'Error: No se pudo otorgar el trofeo.' });
    } finally {
      setAwardingTrophy(false);
    }
  };

  const handleRemoveTrophy = async (trophy) => {
    try {
      await setDoc(doc(db, 'users', trophyModal.uid), { specialTrophies: arrayRemove(trophy) }, { merge: true });
      invalidateCollectionCache('users');
      setStudents((prev) =>
        prev.map((s) => (s.uid === trophyModal.uid ? { ...s, specialTrophies: (s.specialTrophies || []).filter((t) => t.id !== trophy.id) } : s))
      );
      setTrophyModal((prev) => ({ ...prev, existing: (prev.existing || []).filter((t) => t.id !== trophy.id) }));
    } catch (error) {
      console.error('Error removing trophy:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
        <p className="animate-pulse font-bold text-slate-400 tracking-widest uppercase">
          Cargando Calificaciones...
        </p>
      </div>
    );
  }

  // Full record (with `progress`, needed to derive pod badges) for whichever
  // student the trophy modal is currently open for — `trophyModal` itself
  // only carries the handful of fields the award form needs.
  const trophyStudent = trophyModal ? students.find((s) => s.uid === trophyModal.uid) : null;
  const trophyEarnedBadges = trophyStudent
    ? getAllEarnedBadges(trophyStudent, learningPathsById, { badges: badgeCatalog })
    : [];
  const trophyChapterBadges = trophyEarnedBadges.filter((b) => b.type === 'chapter');
  const trophySkillBadges = trophyEarnedBadges.filter((b) => b.type === 'skill');

  return (
    <div className="min-h-screen bg-slate-900 p-8 font-sans pb-20 relative">
      <header className="max-w-6xl mx-auto mb-8 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-black text-white uppercase tracking-tight">
            Panel de Control
          </h1>
          <p className="text-sky-400 font-bold uppercase tracking-widest text-xs mt-1">
            Progreso de Estudiantes
          </p>
        </div>

        <div className="flex bg-slate-800 rounded-lg p-1 border border-slate-700">
          <button
            onClick={() => setActiveTab('gradebook')}
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all ${
              activeTab === 'gradebook'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Calificaciones
          </button>
          <button
            onClick={() => setActiveTab('diagnostics')}
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-1 ${
              activeTab === 'diagnostics'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>⚠️</span> Diagnósticos
          </button>
          <button
            onClick={() => setActiveTab('recuperacion')}
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-1 ${
              activeTab === 'recuperacion'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>📋</span> Recuperación
          </button>
          <button
            onClick={() => setActiveTab('importar')}
            className={`px-4 py-2 rounded-md text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-1 ${
              activeTab === 'importar'
                ? 'bg-sky-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>📥</span> Importar notas
          </button>
        </div>

        {(activeTab === 'gradebook' || activeTab === 'diagnostics') && (
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={rosterFilter}
              onChange={(e) => setRosterFilter(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white rounded-lg p-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
              title="Filtra por bloque/sección — también se usa en Diagnósticos"
            >
              <option value="all">Todos los estudiantes</option>
              {Array.from(
                new Set(
                  students
                    .filter((s) => s.course && s.section)
                    .map((s) => `${s.course}|${s.section}`)
                )
              )
                .sort()
                .map((key) => {
                  const [course, section] = key.split('|');
                  return (
                    <option key={key} value={key}>
                      {course.toUpperCase()} — {section}
                    </option>
                  );
                })}
            </select>

            {activeTab === 'gradebook' && (
              <>
                <select
                  value={viewQuarterId}
                  onChange={(e) => setViewQuarterId(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white rounded-lg p-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
                  title="Qué periodo muestra el Promedio Calentamientos"
                >
                  <option value="current">Promedio: Trimestre Actual</option>
                  {quarters.map((q, idx) => (
                    <option key={idx} value={idx}>Promedio: {q.label || `Trimestre ${idx + 1}`}</option>
                  ))}
                  <option value="all">Promedio: Todo el Año</option>
                </select>

                <button
                  onClick={() => {
                    setQuarterDraft(quarters.length ? quarters : [{ label: 'Trimestre 1', startDate: '', endDate: '' }]);
                    setQuarterModalOpen(true);
                  }}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest transition-colors"
                  title="Configurar fechas de trimestres"
                >
                  📅 Trimestres
                </button>

                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest transition-colors disabled:opacity-50"
                  title="Volver a cargar los datos más recientes"
                >
                  {refreshing ? '⏳' : '🔄'} Actualizar
                </button>

                <button
                  onClick={handleExportCsv}
                  className="bg-emerald-900/40 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-700/50 px-3 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest transition-colors"
                  title="Descargar CSV para importar en Schoology"
                >
                  📤 Exportar CSV
                </button>
              </>
            )}
          </div>
        )}

        {activeTab === 'gradebook' && (
          <p className="text-[11px] text-slate-500 mt-2 max-w-3xl">
            Para Schoology: crea primero las tareas <span className="text-slate-300 font-bold">[Dominio]</span>,{' '}
            <span className="text-slate-300 font-bold">[Evaluación]</span>,{' '}
            <span className="text-slate-300 font-bold">[Español Práctico]</span>,{' '}
            <span className="text-slate-300 font-bold">[Práctica]</span> y{' '}
            <span className="text-slate-300 font-bold">[Trabajo de Clase]</span> con esos mismos nombres (Puntos Máximos = 100) bajo
            esas categorías, luego en Gradebook → ⋮ → Import sube este archivo sin abrirlo/guardarlo antes en Excel
            (puede borrar ceros a la izquierda del ID) y empareja cada columna en la vista previa.
          </p>
        )}
      </header>

      {/* --- DIAGNOSTICS TAB CONTENT --- */}
      {activeTab === 'diagnostics' && (
        <main className="max-w-6xl mx-auto bg-slate-800 rounded-2xl border border-slate-700 p-6 shadow-xl">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-700">
            <div>
              <h2 className="text-lg font-black text-white uppercase tracking-wider">
                X-Ray de Errores (Primer Intento)
              </h2>
              <p className="text-xs text-slate-400">
                Selecciona una práctica para ver las formas incorrectas que los
                estudiantes ingresaron inicialmente.
              </p>
            </div>
            <select
              value={selectedWarmupId}
              onChange={(e) => setSelectedWarmupId(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-white rounded-lg p-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-rose-500 min-w-[250px]"
            >
              <option value="">-- Selecciona un Calentamiento --</option>
              {getAvailableWarmupIds().map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </div>

          {!selectedWarmupId ? (
            <div className="py-12 text-center text-slate-500 font-bold uppercase tracking-widest">
              Selecciona una práctica arriba para ver los errores
            </div>
          ) : aggregatedErrors.length === 0 ? (
            <div className="py-12 text-center text-emerald-500 font-bold uppercase tracking-widest">
              ¡No se registraron errores de primer intento para esta práctica!
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-2">
                {aggregatedErrors.map((g, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-900 border border-rose-900/40 rounded-xl px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-sm font-black text-white">{g.verb}</span>
                      <span className="text-xs text-sky-400 font-bold">{g.subject}</span>
                      <span className="text-[10px] text-slate-500 uppercase font-bold">({g.tense})</span>
                      <span className="ml-auto text-[10px] font-black uppercase tracking-widest text-rose-400 bg-rose-950/40 border border-rose-900/60 rounded-full px-2 py-0.5">
                        {g.count} fallo{g.count === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      <span className="text-slate-500 text-[10px] uppercase font-bold">Esperado:</span>{' '}
                      <span className="text-emerald-400 font-mono">{g.expected}</span>
                      <span className="mx-2 text-slate-700">·</span>
                      <span className="text-slate-500 text-[10px] uppercase font-bold">Escribieron:</span>{' '}
                      <span className="text-rose-400 font-mono">{g.answers.join(', ')}</span>
                    </p>
                  </div>
                ))}
              </div>

              {strugglingStudents.length > 0 && (
                <div className="pt-4 border-t border-slate-700">
                  <h3 className="text-xs font-black uppercase tracking-widest text-amber-400 mb-3">
                    ⚠️ Para seguimiento — menos de 70% en el primer intento ({strugglingStudents.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {strugglingStudents.map((s, idx) => (
                      <div
                        key={idx}
                        className={`flex justify-between items-center rounded-lg border px-3 py-2 text-xs font-bold ${getFlagClasses(s.accuracy)}`}
                      >
                        <span>{s.name}</span>
                        <span className="font-mono">{s.accuracy}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* --- RECUPERACIÓN TAB CONTENT --- */}
      {activeTab === 'recuperacion' && <TeacherRecuperacionTab />}

      {activeTab === 'importar' && (
        <ImportarNotas students={students} notes={notes} names={knownNames} onSaved={(next, names) => { setNotes(next); setKnownNames(names); }} />
      )}

      {/* --- GRADEBOOK: NAME, SECTION, WARMUP AVERAGE, TODAY, LEARNING PATH --- */}
      {activeTab === 'gradebook' && (() => {
        return (
          <main className="max-w-6xl mx-auto bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/50 border-b border-slate-700 text-xs font-black text-slate-400 uppercase tracking-widest">
                  <th className="p-4 pl-6 sticky left-0 bg-slate-950/50">Estudiante</th>
                  <th className="p-4">Sección</th>
                  <th className="p-4">
                    Nota
                    <span className="block text-[9px] font-mono text-slate-500 normal-case">
                      {gradeRange?.label || (viewQuarterId === 'current' ? 'Periodo actual' : 'Todo el año')}
                    </span>
                  </th>
                  <th className="p-4">ID Schoology</th>
                  <th className="p-4">Puntos</th>
                  <th className="p-4">
                    Promedio Calentamientos
                    <span className="block text-[9px] font-mono text-slate-500 normal-case">
                      {getSelectedQuarter()?.label || 'Todo el año'}
                    </span>
                  </th>
                  <th className="p-4">Calentamiento de Hoy</th>
                  {visibleUnitColumns.map((col) => (
                    <th key={col.path_id} className="p-4">
                      {col.titulo}
                    </th>
                  ))}
                  {visibleEvaluacionColumns.map((col) => (
                    <th key={col.circleId} className="p-4">
                      {col.evalLabel}
                    </th>
                  ))}
                  {visibleSelfEvalColumns.map((col) => (
                    <th key={col.id} className="p-4">
                      {col.titulo}
                      <span className="block text-[9px] font-mono text-slate-500 normal-case">Español Práctico</span>
                    </th>
                  ))}
                  {visibleSongs.map((s) => (
                    <th key={s.id} className="p-4">
                      <button type="button" onClick={() => setSongModal(s.id)} title="Cambiar las notas de esta canción" className="cursor-pointer text-left font-bold uppercase underline decoration-dotted underline-offset-4 hover:text-white">{s.title}</button>
                      <span className="block text-[9px] font-mono text-slate-500 normal-case">Español Práctico</span>
                    </th>
                  ))}
                  {visibleNotes.map((n) => (
                    <th key={n.id} className="p-4">
                      {n.title}
                      <span className="block text-[9px] font-mono text-slate-500 normal-case">{n.source === 'vhl' ? 'VHL' : 'KWL'}</span>
                    </th>
                  ))}
                  {visibleLessons.map((l) => (
                    <th key={l.key} className="p-4">
                      {l.title}
                      <span className="block text-[9px] font-mono text-slate-500 normal-case">Práctica</span>
                    </th>
                  ))}
                  <th className="p-4 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {visibleStudents.length === 0 ? (
                  <tr>
                    <td colSpan={8 + visibleUnitColumns.length + visibleEvaluacionColumns.length + visibleSelfEvalColumns.length + visibleSongs.length + visibleNotes.length + visibleLessons.length} className="p-8 text-center text-slate-500 font-bold">
                      No hay estudiantes en este filtro.
                    </td>
                  </tr>
                ) : (
                  visibleStudents.map((student) => {
                    const displayName = student.firstName || student.lastName
                      ? `${student.firstName || ''} ${student.lastName || ''}`.trim()
                      : student.email;
                    const { percent: avgPercent } = getWarmupAverage(student);
                    const todays = getTodaysWarmupStatus(student);
                    const nota = gradesByUid.get(student.id)?.percent ?? null;

                    return (
                      <tr key={student.uid} className="hover:bg-slate-700/20 transition-colors">
                        <td className="p-4 pl-6 sticky left-0 bg-slate-800">
                          <p className="font-bold text-white flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setNotaModal(student.id)}
                              className="cursor-pointer text-left font-bold underline decoration-slate-500 underline-offset-4 hover:text-amber-300"
                              title="Ver su nota y por dónde empezar"
                            >
                              {displayName}
                            </button>
                            {student.streak_count > 0 && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[10px] font-black text-orange-400 shrink-0"
                                title="Racha actual (días consecutivos activo)"
                              >
                                🔥{student.streak_count}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">{student.email}</p>
                        </td>

                        <td className="p-4">
                          <span className="inline-block bg-slate-900 border border-slate-700 text-slate-300 font-bold px-2.5 py-1 rounded-lg text-xs">
                            {student.course?.toUpperCase() || '?'} {student.section || ''}
                          </span>
                        </td>

                        <td className="p-4">
                          {nota === null ? (
                            <span className="text-slate-600 font-bold">—</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setNotaModal(student.id)}
                              className={`inline-block border rounded-lg px-3 py-1.5 text-center min-w-[70px] font-black text-sm hover:brightness-125 cursor-pointer ${getFlagClasses(nota)}`}
                              title="Ver de qué está hecha"
                            >
                              {nota.toFixed(1)}%
                            </button>
                          )}
                        </td>

                        <td className="p-4">
                          <input
                            type="text"
                            value={student.schoologyId || ''}
                            onChange={(e) => handleSchoologyIdChange(student.uid, e.target.value)}
                            onBlur={(e) => handleSchoologyIdBlur(student.uid, e.target.value)}
                            placeholder="—"
                            title="ID único de Schoology (viene de PowerSchool) — se usa para emparejar al exportar notas"
                            className="w-24 bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                        </td>

                        <td className="p-4">
                          <span className="inline-block bg-amber-950/50 border border-amber-900/50 text-amber-400 font-black px-3 py-1 rounded-lg text-sm">
                            🏆 {student.total_points || 0}
                          </span>
                        </td>

                        <td className="p-4">
                          {avgPercent == null ? (
                            <span className="text-slate-600 font-bold">—</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const { breakdown, quarterLabel } = getWarmupBreakdownForStudent(student);
                                setBreakdownModal({ student, displayName, breakdown, quarterLabel });
                              }}
                              className={`inline-block border rounded-lg px-3 py-1.5 text-center min-w-[70px] font-black text-sm hover:brightness-125 transition-all cursor-pointer ${getFlagClasses(avgPercent)}`}
                              title="Ver desglose por calentamiento"
                            >
                              {avgPercent}%
                            </button>
                          )}
                        </td>

                        <td className="p-4">
                          {todays.status === 'none' && <span className="text-slate-600 font-bold">—</span>}
                          {todays.status === 'excused' && (
                            <span className="text-[10px] font-black uppercase tracking-widest text-sky-400 bg-sky-950/40 border border-sky-900/60 px-2.5 py-1.5 rounded-lg">
                              Excusado
                            </span>
                          )}
                          {todays.status === 'not_started' && (
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 bg-slate-900 border border-slate-700 px-2.5 py-1.5 rounded-lg">
                              No iniciado
                            </span>
                          )}
                          {todays.status === 'in_progress' && (
                            <span className="text-[10px] font-black uppercase tracking-widest text-sky-400 bg-sky-950/40 border border-sky-900/60 px-2.5 py-1.5 rounded-lg">
                              En progreso
                            </span>
                          )}
                          {todays.status === 'done' && (
                            <div className={`inline-block border rounded-lg px-3 py-1.5 text-center min-w-[70px] font-black text-sm ${getFlagClasses(todays.percent ?? 0)}`}>
                              {todays.rawScore || `${todays.percent}%`}
                            </div>
                          )}
                        </td>

                        {visibleUnitColumns.map((col) => {
                          const unitPercent = getUnitPercentForStudent(student, col);
                          const pathOverride = student.progress?.[col.path_id]?.teacherOverride;
                          const lastAdvance = student.progress?.[col.path_id]?.lastManualAdvance;
                          return (
                            <td key={col.path_id} className="p-4">
                              {unitPercent == null ? (
                                <span className="text-slate-600 font-bold">—</span>
                              ) : (
                                <div className="w-full max-w-[140px]">
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <span className={`text-xs font-black ${getFlagClasses(unitPercent).split(' ')[0]}`}>
                                      {unitPercent}%
                                    </span>
                                    {pathOverride?.forceCreditPercent != null ? (
                                      <span title={`Crédito manual: ${pathOverride.forceCreditPercent}% (reemplaza el progreso real)`} className="text-[10px]">🎓</span>
                                    ) : !!pathOverride && (
                                      <span title="Vencimiento/penalización anulada para este estudiante" className="text-[10px]">🛡️</span>
                                    )}
                                    {lastAdvance && (
                                      <span
                                        title={`Progreso movido a mano: Pod ${lastAdvance.to.podIndex + 1}, Segmento ${lastAdvance.to.segmentIndex + 1} (antes Pod ${lastAdvance.from.podIndex + 1}, Segmento ${lastAdvance.from.segmentIndex + 1})`}
                                        className="text-[10px]"
                                      >
                                        🧭
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const realProgress = student.progress?.[col.path_id] || {};
                                        setPathOverrideModal({
                                          student,
                                          col,
                                          extendDaysInput: String(pathOverride?.extendDays || ''),
                                          waivePenalty: !!pathOverride?.waivePenalty,
                                          forceCreditPercentInput: pathOverride?.forceCreditPercent != null ? String(pathOverride.forceCreditPercent) : '',
                                          currentPodIndex: realProgress.podIndex || 0,
                                          currentSegmentIndex: realProgress.segmentIndex || 0,
                                          advancePodIndex: String(realProgress.podIndex || 0),
                                          advanceSegmentIndex: String(realProgress.segmentIndex || 0),
                                        });
                                      }}
                                      className="text-[10px] text-slate-500 hover:text-white ml-auto"
                                      title="Excepción de vencimiento / crédito manual"
                                    >
                                      ⚙️
                                    </button>
                                  </div>
                                  <div className="w-full bg-slate-900 rounded-full h-2 border border-slate-700 overflow-hidden">
                                    <div
                                      className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                                      style={{ width: `${unitPercent}%` }}
                                    ></div>
                                  </div>
                                </div>
                              )}
                            </td>
                          );
                        })}

                        {visibleEvaluacionColumns.map((col) => {
                          const score = getEvaluacionScoreForStudent(student, col);
                          return (
                            <td key={col.circleId} className="p-4">
                              {score == null ? (
                                <span className="text-slate-600 font-bold">—</span>
                              ) : (
                                <span className={`inline-block border rounded-lg px-3 py-1.5 text-center min-w-[60px] font-black text-sm ${getFlagClasses(score)}`}>
                                  {Math.round(score)}%
                                </span>
                              )}
                            </td>
                          );
                        })}

                        {visibleSelfEvalColumns.map((col) => {
                          const record = selfEvaluations[`${student.uid}__${col.id}`];
                          return (
                            <td key={col.id} className="p-4">
                              {!record ? (
                                <span className="text-slate-600 font-bold">—</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSelfEvalModal({ name: displayName, title: col.titulo, record })}
                                  className={`inline-block border rounded-lg px-3 py-1.5 text-center min-w-[60px] font-black text-sm hover:brightness-125 cursor-pointer ${getFlagClasses(SELF_EVALUATION_GRADE)}`}
                                  title="Ver su autoevaluación"
                                >
                                  {SELF_EVALUATION_GRADE}%
                                </button>
                              )}
                            </td>
                          );
                        })}

                        {visibleSongs.map((s) => {
                          const percent = s.grades.get(student.id);
                          return (
                            <td key={s.id} className="p-4">
                              {percent === undefined ? <span className="text-slate-500 font-bold">—</span> : (
                                <button type="button" onClick={() => setSongModal(s.id)} title="Cambiar las notas de esta canción" className={`inline-block cursor-pointer rounded-lg border px-3 py-1.5 text-center min-w-[60px] font-black text-sm hover:brightness-125 ${percent === EXEMPT ? 'border-slate-600 text-slate-300' : getFlagClasses(percent)}`}>
                                  {percent === EXEMPT ? 'Exento' : `${Math.round(percent)}%`}
                                </button>
                              )}
                            </td>
                          );
                        })}

                        {visibleNotes.map((n) => {
                          const percent = n.scores?.[student.id];
                          return (
                            <td key={n.id} className="p-4">
                              {percent === undefined || percent === EXEMPT ? (
                                <span className="text-slate-500 font-bold">{percent === EXEMPT ? 'Exento' : '—'}</span>
                              ) : (
                                <span className={`inline-block border rounded-lg px-3 py-1.5 text-center min-w-[60px] font-black text-sm ${getFlagClasses(percent)}`}>
                                  {Math.round(percent)}%
                                </span>
                              )}
                            </td>
                          );
                        })}

                        {visibleLessons.map((l) => {
                          const g = l.grades.get(student.id);
                          const counts = g && !g.excused && (g.due || g.percent >= 100);
                          return (
                            <td key={l.key} className="p-4">
                              {!g ? <span className="text-slate-500 font-bold">—</span> : (
                                <button type="button" onClick={() => setLessonModal({ student, name: displayName, col: l, override: g.override })} title="Cambiar esta nota o dar más tiempo" className={`inline-block cursor-pointer rounded-lg border px-3 py-1.5 text-center min-w-[60px] font-black text-sm hover:brightness-125 ${counts ? getFlagClasses(g.percent) : 'border-slate-600 text-slate-300'}`}>
                                  {g.excused ? 'Exento' : `${g.percent}%`}{g.override && !g.excused && ' ✎'}
                                  {!counts && !g.excused && <span className="block text-xs font-normal">todavía no cuenta</span>}
                                </button>
                              )}
                            </td>
                          );
                        })}

                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => setResetModal({
                                uid: student.uid,
                                email: student.email,
                                newPassword: '',
                                status: ''
                              })}
                              className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2 shadow-sm"
                              title="Forzar nueva contraseña"
                            >
                              <span>🔑</span> Reset
                            </button>
                            <button
                              onClick={() => setTrophyModal({
                                uid: student.uid,
                                email: student.email,
                                name: '',
                                icon: '🏆',
                                note: '',
                                status: '',
                                existing: student.specialTrophies || [],
                              })}
                              className="bg-amber-950/40 hover:bg-amber-900/60 text-amber-400 border border-amber-900/60 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors flex items-center justify-center gap-2 shadow-sm"
                              title="Otorgar un trofeo especial"
                            >
                              <span>🏆</span> Trofeo
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </main>
        );
      })()}

      {/* 🔐 PASSWORD OVERRIDE MODAL */}
      {resetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-black text-white uppercase tracking-wider mb-1 flex items-center gap-2">
              <span>🔐</span> Forzar Contraseña
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              Estudiante: <span className="font-bold text-sky-400">{resetModal.email}</span>
            </p>

            <input
              type="text"
              placeholder="Nueva contraseña (mín. 6 caracteres)"
              value={resetModal.newPassword}
              onChange={(e) => setResetModal({ ...resetModal, newPassword: e.target.value, status: '' })}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white mb-4 font-mono focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
            />

            {resetModal.status && (
              <p className={`text-xs font-bold mb-4 ${resetModal.status.includes('Error') ? 'text-rose-400' : 'text-emerald-400'}`}>
                {resetModal.status}
              </p>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4 mt-2">
              <button
                onClick={() => setResetModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleResetPassword}
                className="px-6 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-black uppercase tracking-widest transition-colors shadow-md"
              >
                Actualizar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🏆 SPECIAL TROPHY MODAL — hand-awarded, not tied to points/progress */}
      {trophyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <h3 className="text-lg font-black text-white uppercase tracking-wider mb-1 flex items-center gap-2">
              <span>🏆</span> Otorgar Trofeo Especial
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Estudiante: <span className="font-bold text-amber-400">{trophyModal.email}</span> — para cualquier logro que no
              se mide con puntos (esfuerzo, actitud, creatividad, etc.).
            </p>

            {(trophyChapterBadges.length > 0 || trophySkillBadges.length > 0) && (
              <div className="mb-4 bg-slate-900/60 border border-slate-700 rounded-xl p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                  Insignias Ya Ganadas ({trophyChapterBadges.length + trophySkillBadges.length})
                </p>
                <div className="flex flex-wrap gap-3">
                  {[...trophyChapterBadges, ...trophySkillBadges].map((badge) => (
                    <div key={badge.id} className="flex flex-col items-center gap-1 w-14 text-center">
                      <BadgeIcon icon={badge.icon} tier={badge.tier} size="sm" title={badge.name} />
                      <span className="text-[8px] font-bold text-slate-400 leading-tight line-clamp-2">{badge.name}</span>
                      {badge.tier && (
                        <span className="text-[7px] font-black uppercase text-slate-500">{BADGE_TIER_LABELS[badge.tier]}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {badgeCatalog.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                  Elegir de Insignias (opcional)
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {badgeCatalog.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setTrophyModal({ ...trophyModal, icon: b.icon, name: b.name, status: '' })}
                      title={b.name}
                      className="shrink-0 flex flex-col items-center gap-1 p-1.5 rounded-lg hover:bg-slate-700 transition-colors"
                    >
                      <BadgeIcon icon={b.icon} tier={b.tiered ? 'gold' : null} size="sm" />
                      <span className="text-[9px] font-bold text-slate-400 max-w-[60px] truncate">{b.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 mb-3">
              <input
                type="text"
                placeholder="🏆"
                value={trophyModal.icon}
                onChange={(e) => setTrophyModal({ ...trophyModal, icon: e.target.value, status: '' })}
                title="Emoji o URL de imagen"
                className="w-16 bg-slate-900 border border-slate-600 rounded-lg p-3 text-white text-center focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
              <input
                type="text"
                placeholder="Nombre del trofeo (ej. Mejor Actitud)"
                value={trophyModal.name}
                onChange={(e) => setTrophyModal({ ...trophyModal, name: e.target.value, status: '' })}
                className="flex-1 bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <textarea
              placeholder="Nota opcional (ej. Por ayudar a sus compañeros esta semana)"
              value={trophyModal.note}
              onChange={(e) => setTrophyModal({ ...trophyModal, note: e.target.value, status: '' })}
              rows={2}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white mb-4 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
            />

            {trophyModal.status && (
              <p className={`text-xs font-bold mb-4 ${trophyModal.status.includes('Error') ? 'text-rose-400' : 'text-emerald-400'}`}>
                {trophyModal.status}
              </p>
            )}

            {trophyModal.existing?.length > 0 && (
              <div className="mb-4 border-t border-slate-700 pt-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">
                  Trofeos ya otorgados
                </p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {trophyModal.existing.map((t) => (
                    <div key={t.id} className="flex items-center justify-between bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5">
                      <span className="text-xs text-slate-200 font-bold">{t.icon} {t.name}</span>
                      <button
                        onClick={() => handleRemoveTrophy(t)}
                        className="text-rose-400 hover:text-rose-300 text-[10px] font-black uppercase"
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4 mt-2">
              <button
                onClick={() => setTrophyModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
              >
                Cerrar
              </button>
              <button
                onClick={handleAwardTrophy}
                disabled={awardingTrophy}
                className="px-6 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-lg text-xs font-black uppercase tracking-widest transition-colors shadow-md"
              >
                {awardingTrophy ? 'Otorgando...' : 'Otorgar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📅 QUARTER (GRADING PERIOD) EDITOR MODAL */}
      {quarterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <h3 className="text-lg font-black text-white uppercase tracking-wider mb-1 flex items-center gap-2">
              <span>📅</span> Fechas de Trimestres
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              El promedio de calentamientos se calcula solo dentro del trimestre actual. Sin fechas configuradas, se usa el promedio de todo el año.
            </p>

            <div className="space-y-3 mb-4">
              {quarterDraft.map((q, idx) => (
                <div key={idx} className="flex gap-2 items-center bg-slate-900 border border-slate-700 rounded-lg p-3">
                  <input
                    type="text"
                    value={q.label}
                    onChange={(e) => {
                      const updated = [...quarterDraft];
                      updated[idx] = { ...updated[idx], label: e.target.value };
                      setQuarterDraft(updated);
                    }}
                    placeholder="Trimestre 1"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg p-2 text-white text-xs font-bold focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                  <input
                    type="date"
                    value={q.startDate}
                    onChange={(e) => {
                      const updated = [...quarterDraft];
                      updated[idx] = { ...updated[idx], startDate: e.target.value };
                      setQuarterDraft(updated);
                    }}
                    className="bg-slate-950 border border-slate-700 rounded-lg p-2 text-white text-xs focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                  <span className="text-slate-600 text-xs">a</span>
                  <input
                    type="date"
                    value={q.endDate}
                    onChange={(e) => {
                      const updated = [...quarterDraft];
                      updated[idx] = { ...updated[idx], endDate: e.target.value };
                      setQuarterDraft(updated);
                    }}
                    className="bg-slate-950 border border-slate-700 rounded-lg p-2 text-white text-xs focus:outline-none focus:ring-1 focus:ring-sky-500"
                  />
                  <button
                    onClick={() => setQuarterDraft(quarterDraft.filter((_, i) => i !== idx))}
                    className="text-rose-400 hover:text-rose-300 font-black px-2"
                    title="Eliminar"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={() =>
                setQuarterDraft([
                  ...quarterDraft,
                  { label: `Trimestre ${quarterDraft.length + 1}`, startDate: '', endDate: '' },
                ])
              }
              className="text-xs font-bold text-sky-400 hover:text-sky-300 mb-6"
            >
              + Agregar trimestre
            </button>

            <div className="flex justify-end gap-3 border-t border-slate-700 pt-4">
              <button
                onClick={() => setQuarterModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={saveQuarters}
                className="px-6 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-black uppercase tracking-widest transition-colors shadow-md"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📋 WARMUP BREAKDOWN MODAL — per-assignment scores behind a student's Promedio badge */}
      {notaModal && gradesByUid.get(notaModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm" onClick={() => setNotaModal(null)}>
          <div role="dialog" aria-label="De qué está hecha la nota" onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-[#fdf9ee] p-6 text-left shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="m-0! text-xl! font-black! text-slate-900!">{getStudentDisplayName(students.find((s) => s.id === notaModal))}</h3>
                <p className="m-0! text-slate-700">{gradesByUid.get(notaModal).percent?.toFixed(1) ?? '—'}% · {gradeRange?.label || (viewQuarterId === 'current' ? 'periodo actual' : 'todo el año')}</p>
              </div>
              <button type="button" onClick={() => setNotaModal(null)} aria-label="Cerrar" className="cursor-pointer p-2 text-3xl font-bold leading-none text-slate-600 hover:text-slate-900">×</button>
            </div>
            <NotaDetalle grade={gradesByUid.get(notaModal)} links={false} />
          </div>
        </div>
      )}

      {openSong && (
        <NotasDeCancion
          song={openSong}
          students={visibleStudents.filter((s) => openSong.grades.has(s.id)).map((s) => ({ id: s.id, course: s.course, name: getStudentDisplayName(s) }))}
          notes={notes}
          onSaved={(next) => { setNotes(next); setSongModal(null); }}
          onClose={() => setSongModal(null)}
        />
      )}

      {lessonModal && (
        <LessonExceptionModal
          name={lessonModal.name}
          title={lessonModal.col.title}
          override={lessonModal.override}
          onSave={(patch) => saveLessonException(lessonModal.student, lessonModal.col.key, patch)}
          onClose={() => setLessonModal(null)}
        />
      )}

      {selfEvalModal && <SelfEvaluationModal {...selfEvalModal} onClose={() => setSelfEvalModal(null)} />}

      {breakdownModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-start mb-1">
              <h3 className="text-lg font-black text-white uppercase tracking-wider flex items-center gap-2">
                <span>🔥</span> Desglose de Calentamientos
              </h3>
              <button
                onClick={() => setBreakdownModal(null)}
                className="text-slate-400 hover:text-white text-2xl font-bold leading-none"
              >
                ×
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-6">
              {breakdownModal.displayName} — {breakdownModal.quarterLabel || 'Todo el año'}
            </p>

            {breakdownModal.breakdown.length === 0 ? (
              <p className="text-sm text-slate-500 italic text-center py-8">
                No hay calentamientos asignados en este periodo.
              </p>
            ) : (
              <div className="space-y-2">
                {breakdownModal.breakdown.map((item) => (
                  <div key={item.id} className="bg-slate-900 border border-slate-700 rounded-xl p-3">
                    <div className="flex justify-between items-center gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-white text-sm truncate">
                          {item.kind === 'practica' ? '✏️' : item.kind === 'curiosidad' ? '💡' : '🔥'} Día {item.dia}: {item.title}
                        </p>
                        {item.fecha && <p className="text-[10px] text-slate-500 font-mono">{item.fecha}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setOverrideModal({
                            student: breakdownModal.student,
                            item,
                            gradeInput: item.completed ? String(item.grade) : '',
                            status: '',
                          })
                        }
                        className={`shrink-0 border rounded-lg px-3 py-1 text-center min-w-[64px] font-black text-xs hover:brightness-125 transition-all cursor-pointer ${
                          item.excusedByTeacher
                            ? 'text-sky-400 bg-sky-950/40 border-sky-900/60'
                            : item.completed
                            ? getFlagClasses(item.grade)
                            : 'text-slate-500 bg-slate-950 border-slate-700'
                        }`}
                        title="Ajustar o excusar esta calificación"
                      >
                        {item.excusedByTeacher ? 'Excusada' : item.completed ? `${item.grade}%` : 'Sin hacer'}
                      </button>
                    </div>

                    {item.errors.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-800 space-y-1">
                        <p className="text-[9px] font-black uppercase tracking-widest text-rose-400/80">
                          Falló ({item.errors.length}):
                        </p>
                        {item.errors.map((err, i) => (
                          <p key={i} className="text-[11px] text-slate-400">
                            {item.kind === 'practica' ? (
                              <>{err.prompt} — esperaba <span className="text-emerald-400 font-mono">{err.expected}</span>, escribió{' '}
                              <span className="text-rose-400 font-mono">{err.studentInput || '(vacío)'}</span></>
                            ) : (
                              <><span className="font-bold text-slate-300">{err.verb}</span> ({err.subject}, {err.tense}) —
                              esperaba <span className="text-emerald-400 font-mono">{err.expected}</span>, escribió{' '}
                              <span className="text-rose-400 font-mono">{err.studentInput || '(vacío)'}</span></>
                            )}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end border-t border-slate-700 pt-4 mt-6">
              <button
                onClick={() => setBreakdownModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✏️ SCORE OVERRIDE MODAL — excuse or manually set one student's grade on one item */}
      {overrideModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-start mb-1">
              <h3 className="text-lg font-black text-white uppercase tracking-wider">Ajustar Calificación</h3>
              <button
                onClick={() => setOverrideModal(null)}
                className="text-slate-400 hover:text-white text-2xl font-bold leading-none"
              >
                ×
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-6">
              Día {overrideModal.item.dia}: {overrideModal.item.title}
            </p>

            {overrideModal.item.excusedByTeacher && (
              <div className="bg-sky-950/40 border border-sky-900/60 text-sky-400 text-xs font-bold rounded-lg px-3 py-2 mb-4">
                Esta actividad está excusada para este estudiante — no cuenta para su promedio.
              </div>
            )}

            <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
              Calificación Manual (0–100)
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="number"
                min="0"
                max="100"
                value={overrideModal.gradeInput}
                onChange={(e) => setOverrideModal({ ...overrideModal, gradeInput: e.target.value, status: '' })}
                className="flex-1 bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:border-teal-500"
                placeholder="Ej. 85"
              />
              <button
                onClick={async () => {
                  const val = Number(overrideModal.gradeInput);
                  if (overrideModal.gradeInput === '' || isNaN(val) || val < 0 || val > 100) {
                    setOverrideModal({ ...overrideModal, status: '❌ Ingresa un número de 0 a 100.' });
                    return;
                  }
                  await applyTeacherOverride(overrideModal.student.uid, overrideModal.item.kind, overrideModal.item.id, { grade: val });
                  setOverrideModal(null);
                }}
                className="px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest text-white bg-teal-600 hover:bg-teal-500 transition-colors shrink-0"
              >
                Guardar
              </button>
            </div>

            {overrideModal.status && (
              <p className="text-xs font-bold text-rose-400 mb-2">{overrideModal.status}</p>
            )}

            <div className="border-t border-slate-700 my-4"></div>

            <button
              onClick={async () => {
                await applyTeacherOverride(overrideModal.student.uid, overrideModal.item.kind, overrideModal.item.id, { excused: true });
                setOverrideModal(null);
              }}
              className="w-full px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest text-sky-300 bg-sky-950/50 border border-sky-900/60 hover:bg-sky-900/50 transition-colors mb-2"
            >
              🚫 Excusar (no cuenta para el promedio)
            </button>

            {(overrideModal.item.excusedByTeacher || overrideModal.item.overrideGrade != null) && (
              <button
                onClick={async () => {
                  await applyTeacherOverride(overrideModal.student.uid, overrideModal.item.kind, overrideModal.item.id, null);
                  setOverrideModal(null);
                }}
                className="w-full px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest text-slate-400 hover:text-white border border-slate-700 hover:bg-slate-700/50 transition-colors"
              >
                Quitar Anulación (usar el trabajo original)
              </button>
            )}
          </div>
        </div>
      )}

      {/* ⚙️ PATH OVERRIDE MODAL — per-student deadline extension, waived late
          penalty, and/or a flat manual-credit percent on one Learning Path.
          The manual-credit field works regardless of enforceDueDate (it's
          for a student who did the work some other way, or is excused —
          nothing to do with lateness), so only the deadline-specific fields
          below are hidden for a path that doesn't enforce one. */}
      {pathOverrideModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-start mb-1">
              <h3 className="text-lg font-black text-white uppercase tracking-wider">Excepción / Progreso Manual</h3>
              <button
                onClick={() => setPathOverrideModal(null)}
                className="text-slate-400 hover:text-white text-2xl font-bold leading-none"
              >
                ×
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-6">
              {getStudentDisplayName(pathOverrideModal.student)} — {pathOverrideModal.col.titulo}
            </p>

            <label className="block text-xs font-bold text-amber-400 uppercase tracking-widest mb-2">
              🎓 Crédito Manual (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={pathOverrideModal.forceCreditPercentInput}
              onChange={(e) => setPathOverrideModal({ ...pathOverrideModal, forceCreditPercentInput: e.target.value })}
              className="w-full bg-slate-900 border border-amber-700/50 text-white rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:border-amber-500 mb-2"
              placeholder="Ej. 100 — para un estudiante que no lo hizo en el sitio"
            />
            <p className="text-[10px] text-slate-500 mb-6">
              Reemplaza el progreso real de este estudiante en esta ruta por el porcentaje que pongas aquí — útil si lo hizo en papel, estuvo ausente, o cualquier otra excepción. Deja el campo vacío para seguir usando su progreso real.
            </p>

            <div className="border-t border-slate-700 pt-4 mb-6">
              <label className="block text-xs font-bold text-sky-400 uppercase tracking-widest mb-2">
                🧭 Avanzar Progreso Real
              </label>
              <p className="text-[10px] text-slate-500 mb-2">
                Progreso actual: Pod {pathOverrideModal.currentPodIndex + 1}, Segmento {pathOverrideModal.currentSegmentIndex + 1}.
                Esto mueve dónde continúa el estudiante la próxima vez que entre — todo lo anterior cuenta automáticamente como completo para la nota. No toca sus puntos de clasificación (esos se ganan jugando, no hay un valor "correcto" que restaurar por un segmento que nunca hizo).
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={pathOverrideModal.advancePodIndex}
                  onChange={(e) => setPathOverrideModal({ ...pathOverrideModal, advancePodIndex: e.target.value, advanceSegmentIndex: '0' })}
                  className="w-full bg-slate-900 border border-sky-700/50 text-white rounded-lg px-2 py-2 text-xs font-bold focus:outline-none focus:border-sky-500"
                >
                  {(unitMeta[pathOverrideModal.col.path_id]?.pods || []).map((p, i) => (
                    <option key={i} value={String(i)}>
                      Pod {i + 1}: {p.title}{p.isBonus ? ' (bono)' : ''}
                    </option>
                  ))}
                  <option value="complete">✅ Todo el camino completo</option>
                </select>
                {pathOverrideModal.advancePodIndex !== 'complete' && (
                  <select
                    value={pathOverrideModal.advanceSegmentIndex}
                    onChange={(e) => setPathOverrideModal({ ...pathOverrideModal, advanceSegmentIndex: e.target.value })}
                    className="w-full bg-slate-900 border border-sky-700/50 text-white rounded-lg px-2 py-2 text-xs font-bold focus:outline-none focus:border-sky-500"
                  >
                    {Array.from(
                      { length: unitMeta[pathOverrideModal.col.path_id]?.pods?.[Number(pathOverrideModal.advancePodIndex)]?.segmentCount || 1 },
                      (_, i) => (
                        <option key={i} value={String(i)}>Segmento {i + 1}</option>
                      )
                    )}
                  </select>
                )}
              </div>
            </div>

            {pathOverrideModal.col.enforceDueDate && (
              <>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                  Días de Extensión
                </label>
                <input
                  type="number"
                  min="0"
                  value={pathOverrideModal.extendDaysInput}
                  onChange={(e) => setPathOverrideModal({ ...pathOverrideModal, extendDaysInput: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-bold focus:outline-none focus:border-teal-500 mb-4"
                  placeholder="Ej. 2"
                />

                <label className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">
                  <input
                    type="checkbox"
                    checked={pathOverrideModal.waivePenalty}
                    onChange={(e) => setPathOverrideModal({ ...pathOverrideModal, waivePenalty: e.target.checked })}
                    className="w-4 h-4"
                  />
                  Exonerar penalización diaria (crédito completo siempre)
                </label>
              </>
            )}

            <button
              onClick={async () => {
                const extendDays = Number(pathOverrideModal.extendDaysInput) || 0;
                const forceCreditInput = pathOverrideModal.forceCreditPercentInput.trim();
                const forceCreditPercent = forceCreditInput === '' ? null : Math.max(0, Math.min(100, Number(forceCreditInput) || 0));
                const patch = (extendDays > 0 || pathOverrideModal.waivePenalty || forceCreditPercent != null)
                  ? {
                      ...(extendDays > 0 ? { extendDays } : {}),
                      ...(pathOverrideModal.waivePenalty ? { waivePenalty: true } : {}),
                      ...(forceCreditPercent != null ? { forceCreditPercent } : {}),
                    }
                  : null;
                await applyPathOverride(pathOverrideModal.student.uid, pathOverrideModal.col.path_id, patch);

                const totalPods = unitMeta[pathOverrideModal.col.path_id]?.totalPods || 0;
                const targetPodIndex = pathOverrideModal.advancePodIndex === 'complete' ? totalPods : Number(pathOverrideModal.advancePodIndex);
                const targetSegmentIndex = pathOverrideModal.advancePodIndex === 'complete' ? 0 : Number(pathOverrideModal.advanceSegmentIndex);
                if (targetPodIndex !== pathOverrideModal.currentPodIndex || targetSegmentIndex !== pathOverrideModal.currentSegmentIndex) {
                  await applyManualAdvance(pathOverrideModal.student.uid, pathOverrideModal.col.path_id, {
                    podIndex: targetPodIndex,
                    segmentIndex: targetSegmentIndex,
                  });
                }

                setPathOverrideModal(null);
              }}
              className="w-full px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest text-white bg-teal-600 hover:bg-teal-500 transition-colors mb-2"
            >
              Guardar
            </button>

            <button
              onClick={async () => {
                await applyPathOverride(pathOverrideModal.student.uid, pathOverrideModal.col.path_id, null);
                setPathOverrideModal(null);
              }}
              className="w-full px-4 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest text-slate-400 hover:text-white border border-slate-700 hover:bg-slate-700/50 transition-colors"
            >
              Quitar Excepción
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
