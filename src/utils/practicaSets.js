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

// What a segment counts for after a better try. Same rule as the rutas: what was already
// earned stays, and only the improvement is worth less when it's late. `credit` is saved
// with the grade, so changing the tarea later never changes work already done.
export const creditAfter = (entry, newGrade, worth) => {
  const best = entry?.grade ?? 0;
  const credit = (entry?.credit ?? best) + Math.max(0, newGrade - best) * worth;
  return Math.round(Math.min(100, credit) * 10) / 10;
};

const iso = (date) => date.toLocaleDateString('en-CA');

// Full value until the class after the due date starts. That class and each one after it take
// 10% off (the tarea's own rate), never under half, and the quarter's last day closes it.
// An extra class moves all of that one class later: the teacher gives one per absence.
const deadlines = ({ task, fecha, override, classDates, quarter, classStart }) => {
  const starts = [...new Set(classDates.map((c) => c.fecha).filter((f) => f > fecha))].sort().map((f) => new Date(`${f}T${classStart || '07:30'}:00`));
  const extra = Number(override?.extendDays) || 0;
  // With no classes left there is no next one to wait for: the due date itself is the limit.
  const free = starts[extra] || new Date(`${fecha}T23:59:59`);
  const lastDay = quarter && new Date(`${quarter.endDate}T23:59:59`);
  // Extra classes can go past the end of the quarter.
  const closes = lastDay && extra && free > lastDay ? free : lastDay;
  const worthAt = (when) => {
    if (closes && when >= closes) return 0;
    if (!task.enforceDueDate || when < free) return 1;
    return dayLateMultiplier(Math.max(1, starts.slice(extra).filter((s) => s <= when).length), task.latePenaltyPerDay, override?.waivePenalty);
  };
  // The quarter can close before that class: then its last day is the limit.
  const limit = (when) => (closes && (!when || closes < when) ? { fecha: iso(closes) } : when && { fecha: iso(when), untilClass: true });
  return { free, worthAt, limit, nextStart: (now) => starts.find((s) => s > now) };
};

// Every segment one student has been given so far, in the order they are due.
// `quarters`, `classStart` ("08:05") and `classDates` are that section's (fetchLateRules). A
// día can have two dates: it's given on the first one and due on the last (fechaByDia).
export const segmentsFor = ({ progress, extensions, course, tasks, cards, fechaByDia, quarters, classStart, classDates = [], now = new Date() }) => {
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
      const { free, worthAt, limit, nextStart } = deadlines({ task, fecha, override, classDates, quarter: quarters?.[q], classStart });
      const entry = progress?.practiceCards?.[card.id];
      const forced = override?.forceCreditPercent != null;
      const points = pointsOf(card);
      const grade = entry?.grade ?? 0;
      const credit = forced ? Math.max(0, Math.min(100, Number(override.forceCreditPercent) || 0)) : entry?.credit ?? grade;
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
        points,
        worth,
        done,
        started: !!entry?.inProgress,
        grade,
        credit,
        earned: (credit / 100) * points,
        // Until its time is up it can only help.
        counts: !excused && (late || forced || credit >= 100),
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
