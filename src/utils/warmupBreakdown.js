// Where a calentamiento on a day with vocab but no verb set is recorded, in
// place of a verb set's doc id. One key per day: these days used to share a
// single 'combined_warmup' key, so finishing one made all later ones look done.
export const vocabOnlyWarmupId = (course, dia) => `${course}_dia${Number(dia)}_vocab`;

export const practiceHref = (card, assignmentId) => `/practica/tarjeta/${card}${assignmentId ? `?assignment=${assignmentId}` : ''}`;

// A practice card that is a lesson's homework (utils/practicaSets.js) has its own dates and
// grade there, so it's never one of the ones in this file.
export const isHomework = (card) => card.countsAs === 'practica';

// Shared "which calentamientos were assigned, and how did this student do
// on each one" logic — used by both the teacher gradebook's per-student
// breakdown popup and the student dashboard's own "Promedio" popup, so the
// two always agree on what counts as assigned and how a missing one grades.

// A practice card can have more than one scheduled occurrence beyond its
// own top-level course/día (see PracticeCardAdmin's "Asignaciones") — each
// with its own course/día and, optionally, a subset of the card's
// sections. Anything with no `assignments` array (every calentamiento,
// and any card saved before this existed) expands to exactly the one
// occurrence it's always had, under its own plain id — unchanged from
// before this existed. An assignment occurrence's id is
// `${cardId}__${assignmentId}`, the exact same composite key
// PracticeCardEngine.jsx uses to store that occurrence's own progress —
// so `buildWarmupBreakdown` below needs no changes to read the right one.
export const expandCardOccurrences = (item) => {
  if (!Array.isArray(item.assignments) || item.assignments.length === 0) return [item];
  const occurrences = [];
  if (item.dia != null) occurrences.push(item);
  item.assignments.forEach((a) => {
    occurrences.push({ ...item, id: `${item.id}__${a.id}`, dia: a.dia, course: a.course, sections: a.sections ?? null, cardId: item.id, assignmentId: a.id });
  });
  return occurrences;
};

// Every calentamiento (or practice card occurrence) assigned to `course`,
// due on or before `todayStr`, not excused, optionally restricted to a
// date range (a quarter). Sorted oldest-first so a breakdown reads
// chronologically.
export const getAssignedWarmups = (calentamientos, fechaByDia, course, todayStr, dateRange) => {
  return calentamientos
    .flatMap(expandCardOccurrences)
    .filter((c) => c.course === course && !c.excused && !isHomework(c))
    .map((c) => ({ ...c, fecha: c.dia != null ? fechaByDia[Number(c.dia)] : null }))
    .filter((c) => {
      if (!c.fecha || c.fecha > todayStr) return false;
      if (dateRange && !(c.fecha >= dateRange.startDate && c.fecha <= dateRange.endDate)) return false;
      return true;
    })
    .sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
};

// The class prácticas (the purple card) used to count in Trabajo de Clase, when there were
// only a few. The ones from this date on count in Práctica, with the lessons' homework.
const PRACTICA_FROM = '2027-01-01';
export const getClassworkCards = (...args) => getAssignedWarmups(...args).filter((c) => c.fecha < PRACTICA_FROM);
export const getPracticaCards = (...args) => getAssignedWarmups(...args).filter((c) => c.fecha >= PRACTICA_FROM);

// Every curiosidad that actually has interactive questions attached, isn't
// excused, applies to `course` (via its s2_dia/s4_dia/etc. field), and is
// due on or before `todayStr` — same "assigned once its day arrives" gate,
// `!excused` check, and quarter-date filtering as getAssignedWarmups above,
// just resolving the day number from a course-specific field (one
// curiosidad doc covers every course, unlike calentamientos which are
// separate per-course docs) instead of a plain `dia` + `course` pair. The
// curiosidad's own day field IS its due date — the same number the
// Dashboard card already uses to decide when to show it.
export const getAssignedCuriosidades = (curiosidades, fechaByDia, course, todayStr, dateRange) => {
  // Matches Curiosidad.jsx's own field-per-course convention (s2_dia,
  // s4_dia, ib_dia, ...) with a plain `dia` fallback for anything generic.
  const getDia = (c) => c[`${course}_dia`] ?? c.dia;
  return curiosidades
    .filter((c) => getDia(c) != null && c.questions?.length > 0 && !c.excused)
    .map((c) => {
      const dia = getDia(c);
      return { ...c, dia, fecha: fechaByDia[Number(dia)] };
    })
    .filter((c) => {
      if (!c.fecha || c.fecha > todayStr) return false;
      if (dateRange && !(c.fecha >= dateRange.startDate && c.fecha <= dateRange.endDate)) return false;
      return true;
    })
    .sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
};

// Merges each assigned calentamiento with the student's own progress —
// a never-completed one grades as 0 (matching the gradebook average), and
// carries along the stored first-attempt errors so a caller can show
// exactly what was missed, not just the score.
//
// `getPossible(assignedItem)` says how many points this ONE item is worth
// toward the pooled classwork total (see weightedAverageFromBreakdown) —
// every calentamiento is intrinsically worth 5 points by its own grading
// formula (4 for verb accuracy + 1 for vocab, regardless of question
// count), so that's the default; a caller assigning practice cards passes
// its own (e.g. `c => c.gradeWeight`, an admin-set value on the card,
// deliberately independent of its question count AND of its ranking/XP
// points rate) so a quick practice card can't swing the pooled total as
// hard as a full calentamiento unless the admin says it should. `points`
// is derived from the stored percentage grade rather than requiring a
// separate stored field, so it works for completions saved before this
// existed too.
// A teacher can override any one student's result for a single assigned
// item — either excusing it entirely (e.g. an extended absence), which
// drops it from both sides of the pooled average below rather than
// counting it as a 0, or setting a specific grade in place of whatever the
// student submitted (or didn't). Stored as `teacherOverride` alongside the
// student's own submission, so undoing it just deletes that one field and
// their original work (if any) still stands.
// `getGrade(entry)` says what percentage a student's own submission (before
// any teacher override) is worth — defaults to the stored percentage grade,
// which is what calentamientos and practice cards both use. Curiosidades
// pass `entry => entry?.completed ? 100 : 0` instead: the class grade there
// is a flat completion credit, deliberately independent of the accuracy
// percentage used for ranking points (see CuriosidadQuizEngine).
export const buildWarmupBreakdown = (assignedWarmups, studentWarmups = {}, getPossible = () => 5, getGrade = (entry) => (typeof entry?.grade === 'number' ? entry.grade : 0)) => {
  return assignedWarmups.map((c) => {
    const entry = studentWarmups[c.id];
    const override = entry?.teacherOverride;
    const excusedByTeacher = !!override?.excused;
    const hasOverrideGrade = !excusedByTeacher && typeof override?.grade === 'number';
    const grade = excusedByTeacher ? 0 : hasOverrideGrade ? override.grade : getGrade(entry);
    const possible = excusedByTeacher ? 0 : getPossible(c);
    return {
      id: c.id,
      cardId: c.cardId,
      assignmentId: c.assignmentId,
      title: c.title,
      dia: c.dia,
      course: c.course,
      fecha: c.fecha,
      completed: excusedByTeacher ? false : hasOverrideGrade ? true : !!entry?.completed,
      grade,
      rawScore: entry?.rawScore || null,
      errors: entry?.errors || [],
      possible,
      points: (grade / 100) * possible,
      excusedByTeacher,
      overrideGrade: hasOverrideGrade ? override.grade : null,
    };
  });
};

// A pooled points-earned/points-possible average across every assigned item
// (calentamientos and practice cards alike), instead of a flat mean of each
// item's own percentage — so a small 1-question practice card only ever
// contributes its own small weight to the total, not the same weight as a
// full calentamiento.
export const weightedAverageFromBreakdown = (breakdown) => {
  if (!breakdown || breakdown.length === 0) return null;
  const totalPossible = breakdown.reduce((sum, b) => sum + (b.possible || 0), 0);
  if (totalPossible === 0) return null;
  const totalPoints = breakdown.reduce((sum, b) => sum + (b.points || 0), 0);
  return Math.round((totalPoints / totalPossible) * 100);
};
