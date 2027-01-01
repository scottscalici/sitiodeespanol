import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { EXAM_POINTS, QUIZ_POINTS, isExam } from './notas';

// The Gradebook's file for Schoology: one class and one quarter, with the same grades as
// "Mi nota" (gradeFor). Schoology passes them on to PowerSchool, which puts the weights.
// Trabajo de Clase and Práctica go as ONE grade each per quarter (his rule): many small ones
// would have to be created in Schoology by hand. What doesn't count yet stays blank, never 0.

const round = (n) => Math.round(n * 100) / 100;
const siteWork = (i) => Boolean(i.segments || i.kind);
const pooled = (items) => {
  const counting = items.filter((i) => i.counts && i.max);
  const max = counting.reduce((n, i) => n + i.max, 0);
  return max ? counting.reduce((n, i) => n + i.earned, 0) / max : null;
};

// students: one class. grades: Map(id -> gradeFor()). quarter: "Q2". practicaPoints: practicaTotal().
// Returns [{ key, title, category, max, fecha, scores, there, whole }] in the grade's own order.
// `whole` is one of the two grades for the entire quarter, which move with every class. `scores`
// and `there` are { uid: points }: the grade here, and what Schoology had when it was imported.
export const exportColumns = ({ students, grades, quarter, practicaPoints }) => {
  const columns = new Map();
  const add = (key, fields, uid, share, there) => {
    const col = columns.get(key) || { key, fecha: '', scores: {}, there: {}, ...fields };
    if (typeof there === 'number') col.there[uid] = round((there / 100) * col.max);
    if (share !== null) col.scores[uid] = round(share * col.max);
    // One student's extension moves only that student's date: the class's is the first one.
    if (fields.fecha && fields.fecha < col.fecha) col.fecha = fields.fecha;
    columns.set(key, col);
  };
  const first = students.map((s) => grades.get(s.id)).find(Boolean);
  // Lessons from VHL or KWL keep their own grade, so next to them the site's one has to be
  // worth its real points. Alone in its category, 100 comes out the same.
  const withBooks = students.some((s) => grades.get(s.id)?.categories.find((c) => c.key === 'practica')?.items.some((i) => !siteWork(i)));

  students.forEach((s) => {
    grades.get(s.id)?.categories.forEach(({ key, name, items }) => {
      const whole = key === 'clase' ? items : key === 'practica' ? items.filter(siteWork) : [];
      if (whole.length) {
        const max = key === 'practica' && withBooks && practicaPoints ? practicaPoints : 100;
        add(`${key}_${quarter}`, { title: `${name} ${quarter}`, category: name, max, whole: true }, s.id, pooled(whole));
      }
      items.filter((i) => !whole.includes(i)).forEach((i) => {
        const max = key === 'evaluaciones' && isExam(i.title) ? EXAM_POINTS : QUIZ_POINTS;
        add(`${key}_${i.match || i.id}`, { title: i.title, category: name, max, fecha: i.fecha || '' }, s.id, i.counts ? i.earned / i.max : null, i.there);
      });
    });
  });
  const order = (first?.categories || []).map((c) => c.name);
  const list = [...columns.values()]
    .filter((c) => Object.keys(c.scores).length)
    .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category) || a.fecha.localeCompare(b.fecha) || a.title.localeCompare(b.title));
  // A ruta and its quiz can have the same name, and in Schoology's list they'd look the same.
  const times = list.reduce((m, c) => m.set(c.title, (m.get(c.title) || 0) + 1), new Map());
  return list.map((c) => (times.get(c.title) > 1 ? { ...c, title: `${c.title} (${c.category})` } : c));
};

// A class's courses in Schoology. 4B is two there, HL and SL, so it gets two checklists. Without
// a Schoology ID a student isn't in any. Returns [{ key, name, course, section, uids }].
export const schoologyCourses = (students, course, section) => {
  const list = students.filter((s) => s.course === course && s.section === section && s.schoologyId);
  const own = (level, of) => ({ key: [course, section, level].filter(Boolean).join('_'), name: [section, level?.toUpperCase()].filter(Boolean).join(' '), course, section, uids: new Set(of.map((s) => s.id)) });
  const hl = list.filter((s) => s.ibLevel === 'hl');
  const sl = list.filter((s) => s.ibLevel !== 'hl');
  if (!list.length) return [];
  return hl.length && sl.length ? [own('hl', hl), own('sl', sl)] : [own(null, list)];
};

// What is in Schoology as far as the teacher has said, one document per Schoology course:
// lesson_plan_notes/en_schoology_<course>_<section>[_hl|_sl], { columns: { key: { at, max,
// scores, before } } }. Private to the teacher. `before` is what it replaced, to undo a mistake.
// Downloading a file changes nothing here: only the teacher knows if it was uploaded.
const MARKS = 'en_schoology';
export const fetchMarks = async () =>
  Object.fromEntries((await getDocs(query(collection(db, 'lesson_plan_notes'), where('kind', '==', MARKS)))).docs.map((d) => [d.id.slice(MARKS.length + 1), d.data().columns || {}]));
const saveMarks = async (key, columns) => {
  await setDoc(doc(db, 'lesson_plan_notes', `${MARKS}_${key}`), { kind: MARKS, columns, updatedAt: new Date().toISOString() });
  return columns;
};
export const markDone = (key, marks, tasks) => {
  const at = new Date().toLocaleDateString('en-CA');
  return saveMarks(key, {
    ...marks,
    ...Object.fromEntries(tasks.map((t) => {
      const old = marks[t.key];
      return [t.key, { at, max: t.max, scores: t.scores, before: old ? { at: old.at, max: old.max, scores: old.scores } : null }];
    })),
  });
};
export const unmark = (key, marks, taskKey) => {
  const { [taskKey]: mark, ...rest } = marks;
  return saveMarks(key, mark?.before ? { ...rest, [taskKey]: mark.before } : rest);
};

// The checklist of one Schoology course: its columns, compared with what the teacher marked or,
// if never marked, with what came from Schoology when it was imported. state: 'crear' (it isn't
// there), 'cambiar' or 'lista'. changes: [{ uid, from, to }]. gone: students who had a grade and
// now have none; an empty cell in a file doesn't erase it. moving: it will still change by itself
// (the quarter's own grades until it ends, a ruta before its date), so it isn't counted as pending.
export const schoologyTasks = ({ columns, uids, marks, today, range }) => {
  const mine = (scores) => Object.fromEntries(Object.entries(scores || {}).filter(([uid]) => uids.has(uid)));
  return columns.flatMap((c) => {
    const scores = mine(c.scores);
    const mark = marks?.[c.key];
    const there = mark ? mine(mark.scores) : mine(c.there);
    if (!Object.keys(scores).length && !Object.keys(there).length) return [];
    const isNew = !mark && !Object.keys(there).length;
    const changes = isNew ? [] : Object.keys(scores).filter((uid) => !(Math.abs(there[uid] - scores[uid]) < 0.05)).map((uid) => ({ uid, from: there[uid] ?? null, to: scores[uid] }));
    const gone = isNew ? [] : Object.keys(there).filter((uid) => scores[uid] === undefined);
    const oldMax = mark && mark.max !== c.max ? mark.max : null;
    const state = isNew ? 'crear' : changes.length || gone.length || oldMax ? 'cambiar' : 'lista';
    // A whole quarter's grade has no date of its own, and Schoology needs one inside the quarter.
    return [{ ...c, fecha: c.fecha || range.endDate, scores, state, changes, gone, oldMax, at: mark?.at || null, moving: state !== 'lista' && (c.whole ? today <= range.endDate : c.fecha > today) }];
  });
};
export const isPending = (t) => t.state !== 'lista' && !t.moving;

const cell = (value) => {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
// The mark at the start keeps the accents right if the file is opened in Excel.
export const toCsv = (students, columns, nameOf) =>
  `\ufeff${[
    ['Unique User ID', 'Nombre', ...columns.map((c) => c.title)],
    ...students.map((s) => [s.schoologyId, nameOf(s), ...columns.map((c) => c.scores[s.id])]),
  ].map((row) => row.map(cell).join(',')).join('\r\n')}`;
