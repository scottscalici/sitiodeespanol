import { doc, getDoc, setDoc } from 'firebase/firestore';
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
// Returns [{ key, title, category, max, fecha, site, scores: { uid: points } }] in the grade's own
// order. `site` is false when it came from Schoology, so it's already there.
export const exportColumns = ({ students, grades, quarter, practicaPoints }) => {
  const columns = new Map();
  const add = (key, fields, uid, share) => {
    const col = columns.get(key) || { key, fecha: '', scores: {}, ...fields };
    if (fields.site) col.site = true;
    if (share !== null) col.scores[uid] = round(share * col.max);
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
        add(`${key}_${quarter}`, { title: `${name} ${quarter}`, category: name, max, site: true }, s.id, pooled(whole));
      }
      items.filter((i) => !whole.includes(i)).forEach((i) => {
        const max = key === 'evaluaciones' && isExam(i.title) ? EXAM_POINTS : QUIZ_POINTS;
        add(`${key}_${i.match || i.id}`, { title: i.title, category: name, max, fecha: i.fecha || '', site: !i.inSchoology }, s.id, i.counts ? i.earned / i.max : null);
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

// What the file had the last time, to say what's new: lesson_plan_notes/notas_enviadas_<course>_<section>,
// { columns: { key: { at, max, scores } } }. Private to the teacher.
const sentRef = (course, section) => doc(db, 'lesson_plan_notes', `notas_enviadas_${course}_${section}`);
export const fetchSent = async (course, section) => (await getDoc(sentRef(course, section))).data()?.columns || {};
export const saveSent = (course, section, columns) => setDoc(sentRef(course, section), { columns, updatedAt: new Date().toISOString() });

// isNew: never in a file. changed: how many grades are different. gone: students whose grade
// was in the last file and now has none; an empty cell doesn't erase it in Schoology.
export const compareSent = (column, sent) => {
  if (!sent) return { isNew: true, changed: 0, gone: [], newMax: false };
  const uids = Object.keys(column.scores);
  return {
    isNew: false,
    at: sent.at,
    changed: uids.filter((uid) => sent.scores?.[uid] !== column.scores[uid]).length,
    gone: Object.keys(sent.scores || {}).filter((uid) => column.scores[uid] === undefined),
    newMax: sent.max !== column.max,
  };
};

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
