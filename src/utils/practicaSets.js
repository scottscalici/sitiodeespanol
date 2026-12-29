import { computeGradedPercent, getDueDateTime, getEffectiveDueDateTime, isPastEffectiveDueDate, workWorthToday } from './learningPathProgress';
import { isHomework } from './warmupBreakdown';

// "Práctica de lección 3": the homework that takes the place of VHL or KWL. Its activities
// are practice cards marked `countsAs: 'practica'` with the same `lesson`, and a "Práctica"
// tarea with that `lesson` gives them their dates. The whole lesson is ONE grade out of 100
// in the Práctica category, the average of its activities, and none of them is classwork.
export const lessonTasks = (tasks) => (tasks || []).filter((t) => t.tipo === 'Práctica' && t.lesson);
export const lessonHref = (task) => `/practicas?leccion=${encodeURIComponent(task.id)}`;

export const activitiesOf = (task, cards, course) =>
  (cards || [])
    .filter((c) => isHomework(c) && c.course === course && c.lesson === task.lesson && !c.excused)
    .sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));

// The teacher's exception for one student and one lesson, in progress.practiceSets[key]:
// { extendDays, waivePenalty, forceCreditPercent, excused }.
export const lessonKey = (course, task) => `${course}_${task.id}`;
export const lessonOverride = (progress, course, task) => progress?.practiceSets?.[lessonKey(course, task)]?.teacherOverride;

// What an activity counts for after a better try. Same rule as the rutas: what was already
// earned stays, and only the improvement is worth less when it's late. `credit` is saved
// with the grade, so changing the tarea later never changes work already done.
export const creditAfter = (entry, newGrade, worth) => {
  const best = entry?.grade ?? 0;
  const credit = (entry?.credit ?? best) + Math.max(0, newGrade - best) * worth;
  return Math.round(Math.min(100, credit) * 10) / 10;
};
const creditOf = (entry) => entry?.credit ?? entry?.grade ?? 0;

// One student's grade in one lesson, or null when it has no activities yet. `task` comes
// from withExtensions(). `canWin` is how many points can still be earned today.
export const lessonGrade = ({ progress, course, task, cards, fechaByDia, today }) => {
  const activities = activitiesOf(task, cards, course).map((c) => {
    const entry = progress?.practiceCards?.[c.id];
    return {
      id: c.id,
      title: (c.title || '').trim() || 'Actividad',
      done: !!entry?.completed,
      started: !!entry?.inProgress,
      grade: entry?.grade ?? 0,
      credit: creditOf(entry),
    };
  });
  if (!activities.length) return null;
  const average = (of) => activities.reduce((n, a) => n + of(a), 0) / activities.length;
  const override = lessonOverride(progress, course, task);
  const forced = override?.forceCreditPercent != null;
  const fecha = fechaByDia[Number(task.day_due)];
  const worth = workWorthToday(task, fechaByDia, override);
  const percent = Math.round(computeGradedPercent({ teacherOverride: override }, average((a) => a.credit), task, fechaByDia));
  return {
    activities,
    fecha,
    // The student's own last day, with the extra ones the teacher gave.
    until: getEffectiveDueDateTime(getDueDateTime(task.day_due, fechaByDia), override)?.toLocaleDateString('en-CA'),
    override,
    percent,
    worth,
    excused: !!override?.excused,
    due: fecha < today && (!task.enforceDueDate || isPastEffectiveDueDate(task, fechaByDia, override)),
    finished: activities.every((a) => a.done),
    canWin: forced ? 0 : average((a) => (100 - a.grade) * worth),
  };
};
