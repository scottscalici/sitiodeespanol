import { getDueDateTime, getEffectiveDueDateTime, otherPath, pathGrade } from './learningPathProgress';
import { getAssignedWarmups, buildWarmupBreakdown, weightedAverageFromBreakdown } from './warmupBreakdown';
import { withExtensions } from './homeworkExtension';
import { gradeQuestionCredit } from './reassessmentData';
import { missedKey } from './missedWords';

// Pure logic behind "Quién necesita ayuda". Everything looks back WINDOW_DAYS,
// so an old bad week doesn't follow a student around all year.
const WINDOW_DAYS = 30;
const MIN_CLASSES_AWAY = 2;
const PASSING = 70;
const MIN_WARMUPS = 3;

const dateKey = (date) => date.toLocaleDateString('en-CA');
const shortDate = (fecha) => new Date(`${fecha}T00:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
const daysAgo = (now, days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);

// The class's own meeting days: `A` and `B` sections see the same día on
// different dates.
export const sectionCalendar = (calendar, section, now = new Date()) => {
  const ciclo = section.slice(-1).toUpperCase();
  const meetings = calendar.filter((c) => c.fecha && c.dia != null && c.status === 'school' && c.ciclo === ciclo);
  const today = dateKey(now);
  return {
    fechaByDia: Object.fromEntries(meetings.map((c) => [Number(c.dia), c.fecha])),
    // Today doesn't count yet: class may still be ahead.
    pastMeetings: meetings.map((c) => c.fecha).filter((fecha) => fecha < today),
  };
};

const awayFlag = (student, pastMeetings) => {
  const last = student.last_active_date;
  if (!last) return pastMeetings.length ? { kind: 'away', weight: 4, text: 'Todavía no ha practicado en el sitio' } : null;
  const classes = pastMeetings.filter((fecha) => fecha > last).length;
  return classes >= MIN_CLASSES_AWAY ? { kind: 'away', weight: Math.min(4, classes), text: `No practica desde el ${shortDate(last)}: ${classes} clases` } : null;
};

const pathFlags = (student, tasks, metas, fechaByDia, now) =>
  withExtensions(tasks, student.homeworkExtensions, student.course).flatMap((task, i, all) => {
    // Two rutas to choose from are one grade, so they are one flag.
    if (task.orPath && all.findIndex((o) => o.path_id === task.orPath) < i && otherPath(task, all)) return [];
    const node = student.progress?.[task.path_id];
    const due = getEffectiveDueDateTime(getDueDateTime(task.day_due, fechaByDia), node?.teacherOverride);
    if (!due || due > now || due < daysAgo(now, WINDOW_DAYS) || !metas[task.path_id]?.totalPods) return [];
    const percent = pathGrade(task, { progress: student.progress, tasks, metas, fechaByDia });
    return percent < PASSING ? [{ kind: 'path', weight: percent === 0 ? 2 : 1, text: `${(task.titulo || 'Ruta').trim()}: ${Math.round(percent)}%` }] : [];
  });

const warmupFlag = (student, assigned) => {
  const items = buildWarmupBreakdown(assigned, student.progress?.warmups || {}).filter((b) => !b.excusedByTeacher);
  if (items.length < MIN_WARMUPS) return null;
  const average = weightedAverageFromBreakdown(items);
  if (average >= PASSING) return null;
  const undone = items.filter((b) => !b.completed).length;
  return {
    kind: 'warmup',
    weight: average < 50 ? 2 : 1,
    text: `Calentamientos: ${average}%${undone ? `, ${undone} de ${items.length} sin hacer` : ''}`,
  };
};

const examFlags = (attempts, since) =>
  attempts
    .filter((a) => a.status === 'finished' && a.score < PASSING && (a.finishedAt || '') >= since)
    .map((a) => ({ kind: 'exam', weight: 2, text: `${a.evalLabel}: ${a.score}%` }));

const examMisses = (attempt) =>
  (attempt.questions || []).flatMap((q, i) => {
    if (gradeQuestionCredit(q, attempt.answers?.[i], attempt.manualOverrides, i).credit > 0) return [];
    if (q.type === 'vocab_recall') return [{ w: q.forma.split(', ')[0], en: q.prompt }];
    const infinitive = q.palabra || q.infinitive;
    return infinitive && q.tense ? [{ w: infinitive, en: '', t: q.tense }] : [];
  });

const warmupMisses = (student, since) =>
  Object.values(student.progress?.warmups || {})
    .flatMap((entry) => (Array.isArray(entry?.errors) ? entry.errors : []))
    .filter((e) => e.verb && (e.timestamp || '') >= since)
    .map((e) => ({ w: e.verb, en: '', t: e.tense }));

// Counts students, not mistakes: one student missing a word five times isn't
// something to reteach.
const missedByClass = (students, attemptsByUid, since) => {
  const words = new Map();
  students.forEach((student) => {
    [
      ...(student.missedWords || []).filter((e) => e.d >= since),
      ...warmupMisses(student, since),
      ...(attemptsByUid[student.uid] || []).filter((a) => a.status === 'finished' && (a.finishedAt || '') >= since).flatMap(examMisses),
    ].forEach((miss) => {
      const word = { ...miss, w: miss.w.trim(), t: (miss.t || '').replace(/_/g, ' ') };
      const key = missedKey(word).toLowerCase();
      if (!words.has(key)) words.set(key, { ...word, key, uids: new Set() });
      const found = words.get(key);
      found.uids.add(student.uid);
      found.en ||= word.en;
    });
  });
  return [...words.values()]
    .filter((w) => w.uids.size >= 2)
    .sort((a, b) => b.uids.size - a.uids.size || a.w.localeCompare(b.w, 'es'));
};

// `tasks` = this course's Learning Paths homework; `metas` = path id → unit meta.
export const buildHelpReport = ({ students, tasks, metas, calendar, section, calentamientos, attempts, now = new Date() }) => {
  const { fechaByDia, pastMeetings } = sectionCalendar(calendar, section, now);
  const since = dateKey(daysAgo(now, WINDOW_DAYS));
  const yesterday = dateKey(daysAgo(now, 1));
  const attemptsByUid = {};
  attempts.forEach((a) => (attemptsByUid[a.uid] ||= []).push(a));
  const course = students[0]?.course;
  const assigned = getAssignedWarmups(calentamientos, fechaByDia, course, yesterday, { startDate: since, endDate: yesterday });

  const flagged = students
    .map((student) => {
      const flags = [
        awayFlag(student, pastMeetings),
        ...examFlags(attemptsByUid[student.uid] || [], since),
        ...pathFlags(student, tasks, metas, fechaByDia, now),
        warmupFlag(student, assigned),
      ].filter(Boolean);
      return { student, flags, weight: flags.reduce((sum, f) => sum + f.weight, 0) };
    })
    .filter((s) => s.flags.length > 0)
    .sort((a, b) => b.weight - a.weight || (a.student.lastName || '').localeCompare(b.student.lastName || '', 'es'));

  const missed = missedByClass(students, attemptsByUid, since);
  return { flagged, vocab: missed.filter((m) => !m.t), verbs: missed.filter((m) => m.t) };
};
