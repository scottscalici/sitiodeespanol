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
// Returns [{ key, title, category, max, fecha, scores, there }] in the grade's own order. `scores`
// and `there` are { uid: points }: the grade here, and what Schoology had when it was imported.
export const exportColumns = ({ students, grades, quarter, practicaPoints }) => {
  const columns = new Map();
  const add = (key, fields, uid, share, there) => {
    const col = columns.get(key) || { key, fecha: '', scores: {}, there: {}, ...fields };
    if (typeof there === 'number') col.there[uid] = round((there / 100) * col.max);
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
        add(`${key}_${quarter}`, { title: `${name} ${quarter}`, category: name, max }, s.id, pooled(whole));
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

// What the file had the last time, to say what's new: lesson_plan_notes/notas_enviadas_<course>_<section>,
// { columns: { key: { at, max, scores } } }. Private to the teacher.
const sentRef = (course, section) => doc(db, 'lesson_plan_notes', `notas_enviadas_${course}_${section}`);
export const fetchSent = async (course, section) => (await getDoc(sentRef(course, section))).data()?.columns || {};
export const saveSent = (course, section, columns) => setDoc(sentRef(course, section), { columns, updatedAt: new Date().toISOString() });

// Compared with the last file or, if it was never in one, with what came from Schoology.
// isNew: in neither. imported: it came from Schoology and was never sent. changed: how many
// grades are different. gone: students who had a grade and now have none; an empty cell
// doesn't erase it in Schoology.
export const compareSent = (column, last) => {
  const imported = !last && Object.keys(column.there).length > 0;
  if (!last && !imported) return { isNew: true, changed: 0, gone: [], newMax: false };
  const sent = last || { max: column.max, scores: column.there };
  const uids = Object.keys(column.scores);
  return {
    isNew: false,
    imported,
    at: sent.at,
    changed: uids.filter((uid) => !(Math.abs(sent.scores?.[uid] - column.scores[uid]) < 0.05)).length,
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
