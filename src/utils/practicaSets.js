import { shortDate } from './examFlights';
import { dayLateMultiplier } from './learningPathProgress';
import { isHomework } from './warmupBreakdown';
import { withExtensions } from './homeworkExtension';

// The homework that takes the place of VHL or KWL. A segment is a practice card marked
// `countsAs: 'practica'` with its `lesson`; a "Práctica" tarea gives one or more of them
// (`segments`, card ids) their dates. Each is worth `points`, and a lesson is ONE grade: the
// points earned out of the ones possible. A lesson that crosses two quarters is one in each.
export const lessonTasks = (tasks) => (tasks || []).filter((t) => t.tipo === 'Práctica' && t.segments?.length);
export const lessonHref = (lesson) => `/practicas?leccion=${encodeURIComponent(lesson)}`;
// A big one (15 to 20 questions) is worth 10, a short one 5, unless the card says otherwise.
export const pointsOf = (card) => Number(card.points) || ((card.questions || []).length >= 13 ? 10 : 5);
export const homeworkCards = (cards, course) =>
  (cards || [])
    .filter((c) => isHomework(c) && c.course === course && !c.excused)
    .sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));

// The teacher's exception for one student and one tarea, in progress.practiceSets[key]:
// { extendDays, waivePenalty, forceCreditPercent, excused }.
export const lessonKey = (course, task) => `${course}_${task.id}`;

// What a segment counts for. Every better try is saved in `steps`: how many points of the
// grade it added, when, and what each was worth that day. Same rule as the rutas: what was
// already earned stays, and only the improvement is worth less when it's late. A step is
// worth what was saved or what the dates say now, whichever is more, so changing a tarea
// never takes points away, and an absence written down days later gives them back.
export const addStep = (entry, newGrade, worth, at = new Date().toISOString()) => [
  ...(entry?.steps || (entry?.grade ? [{ at: entry.timestamp || at, gain: entry.grade, worth: (entry.credit ?? entry.grade) / entry.grade }] : [])),
  { at, gain: Math.max(0, newGrade - (entry?.grade ?? 0)), worth },
];
export const creditOf = (steps, worthAt) => {
  const credit = steps.reduce((n, s) => n + s.gain * Math.max(s.worth, worthAt(new Date(s.at))), 0);
  return Math.round(Math.min(100, credit) * 10) / 10;
};

const iso = (date) => date.toLocaleDateString('en-CA');

// Full value until the class after the due date starts. That class and each one after it take
// 10% off (the tarea's own rate), never under half, and the quarter's last day closes it.
// Each absence since the day it was assigned moves all of that one class later, and so does
// each extra class the teacher gives by hand (`extendDays`).
const deadlines = ({ task, assigned, fecha, override, classDates, absences, quarter, classStart }) => {
  const missed = new Set(absences);
  const all = [...new Set(classDates.map((c) => c.fecha))].sort();
  const starts = all.filter((f) => f > fecha && !missed.has(f)).map((f) => new Date(`${f}T${classStart || '07:30'}:00`));
  const before = all.filter((f) => f >= assigned && f <= fecha && missed.has(f)).length;
  // With not enough classes left, the last one is the limit.
  const free = starts[before + (Number(override?.extendDays) || 0)] || starts.at(-1) || new Date(`${fecha}T23:59:59`);
  const absent = before + all.filter((f) => f > fecha && f <= iso(free) && missed.has(f)).length;
  const extra = absent + (Number(override?.extendDays) || 0);
  const lastDay = quarter && new Date(`${quarter.endDate}T23:59:59`);
  // Extra classes can go past the end of the quarter.
  const closes = lastDay && extra && free > lastDay ? free : lastDay;
  const worthAt = (when) => {
    if (closes && when >= closes) return 0;
    if (!task.enforceDueDate || when < free) return 1;
    return dayLateMultiplier(Math.max(1, starts.filter((s) => s >= free && s <= when).length), task.latePenaltyPerDay, override?.waivePenalty);
  };
  // The quarter can close before that class: then its last day is the limit.
  const limit = (when) => (closes && (!when || closes < when) ? { fecha: iso(closes) } : when && { fecha: iso(when), untilClass: true });
  return { free, absent, worthAt, limit, nextStart: (now) => starts.find((s) => s > now) };
};

// Every segment one student has been given so far, in the order they are due.
// `quarters`, `classStart` ("08:05"), `classDates` and the student's own `absences` (dates)
// come from fetchLateRules. A día can have two dates: it's given on the first and due on the last.
export const segmentsFor = ({ progress, extensions, course, tasks, cards, fechaByDia, quarters, classStart, classDates = [], absences = [], now = new Date() }) => {
  const byId = new Map(homeworkCards(cards, course).map((c) => [c.id, c]));
  const used = new Set(); // a segment counts once, in the first tarea that has it
  const given = withExtensions(lessonTasks(tasks), extensions, course)
    .sort((a, b) => Number(a.day_assigned) - Number(b.day_assigned))
    .flatMap((task) => {
      const fecha = fechaByDia[Number(task.day_due)];
      if (!fecha) return [];
      const q = (quarters || []).findIndex((x) => x.startDate && x.endDate && x.startDate <= fecha && fecha <= x.endDate);
      return task.segments.filter((id) => byId.has(id) && !used.has(id) && used.add(id)).map((id) => ({ task, fecha, q, card: byId.get(id) }));
    });
  const quartersOf = (lesson) => new Set(given.filter((g) => g.card.lesson === lesson).map((g) => g.q)).size;

  return given
    .filter(({ task }) => classDates.some((c) => c.dia === Number(task.day_assigned) && c.fecha <= iso(now)))
    .map(({ task, fecha, q, card }) => {
      const override = progress?.practiceSets?.[lessonKey(course, task)]?.teacherOverride;
      const assigned = classDates.filter((c) => c.dia === Number(task.day_assigned)).map((c) => c.fecha).sort()[0];
      const { free, absent, worthAt, limit, nextStart } = deadlines({ task, assigned, fecha, override, classDates, absences, quarter: quarters?.[q], classStart });
      const entry = progress?.practiceCards?.[card.id];
      const forced = override?.forceCreditPercent != null;
      const points = pointsOf(card);
      const grade = entry?.grade ?? 0;
      const credit = forced ? Math.max(0, Math.min(100, Number(override.forceCreditPercent) || 0)) : entry?.steps ? creditOf(entry.steps, worthAt) : entry?.credit ?? grade;
      const worth = worthAt(now);
      const next = nextStart(now);
      const late = now >= free || !worth;
      const excused = !!override?.excused;
      const left = forced || excused ? 0 : ((100 - grade) / 100) * points;
      const done = !!entry?.completed || forced;
      return {
        id: card.id,
        title: (card.title || '').trim() || 'Actividad',
        lesson: card.lesson,
        group: `${course}_${card.lesson}_${q}`,
        groupTitle: quartersOf(card.lesson) > 1 && q >= 0 ? `${card.lesson} (Q${q + 1})` : card.lesson,
        task,
        fecha,
        until: limit(free), // at full value
        next: limit(next), // at today's value
        late,
        override,
        excused,
        absent, // extra classes from absences
        points,
        worth,
        worthAt,
        done,
        started: !!entry?.inProgress,
        grade,
        credit,
        earned: (credit / 100) * points,
        // As soon as it's turned in, whatever the score; not done, once its time is up.
        counts: !excused && (late || done),
        // Points still to win now, and once `next` comes.
        toWin: left * worth,
        toWinNext: left * (next ? worthAt(next) : 0),
        // hacer | mejorar | listo | cerrada
        status: excused ? 'listo' : done ? (left * worth >= 0.05 ? 'mejorar' : 'listo') : worth ? 'hacer' : 'cerrada',
      };
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
};

// One grade per lesson (and quarter): { key, title, lesson, fecha, segments, earned, max, percent }.
export const lessonGroups = (segments) => {
  const groups = new Map();
  segments.forEach((s) => groups.set(s.group, [...(groups.get(s.group) || []), s]));
  return [...groups].map(([key, list]) => {
    const counting = list.filter((s) => s.counts);
    const max = counting.reduce((n, s) => n + s.points, 0);
    const earned = counting.reduce((n, s) => n + s.earned, 0);
    return { key, title: list[0].groupTitle, lesson: list[0].lesson, fecha: list.at(-1).fecha, segments: list, max, earned, percent: max ? (earned / max) * 100 : null };
  });
};

const plain = (n) => (Math.round(n * 10) / 10).toString();
export const pointsText = (n) => `${plain(n)} ${plain(n) === '1' ? 'punto' : 'puntos'}`;
// "Vale 9 puntos hasta la clase del 13 de enero. Después, 8."
export const worthText = (s, verb = 'Vale') => {
  const now = `${verb} ${pointsText(s.toWin)}`;
  if (!s.next || plain(s.toWin) === plain(s.toWinNext)) return `${now}.`;
  return s.next.untilClass ? `${now} hasta la clase del ${shortDate(s.next.fecha)}. Después, ${plain(s.toWinNext)}.` : `${now}. El ${shortDate(s.next.fecha)} es el último día.`;
};

// Past their date and still possible to do: what the home page counts.
export const overdue = (segments) => segments.filter((s) => s.status === 'hacer' && s.late);
