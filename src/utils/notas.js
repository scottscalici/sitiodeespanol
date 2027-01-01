import { GRADING } from '../data/gradeWeights';
import { earnedPercent, getUnitSummary, isPastEffectiveDueDate, otherPath, pathGrade, workWorthToday } from './learningPathProgress';
import { buildWarmupBreakdown, getAssignedCuriosidades, getAssignedWarmups, getClassworkCards, getPracticaCards, practiceHref } from './warmupBreakdown';
import { withExtensions } from './homeworkExtension';
import { homeworkCards, lessonGroups, lessonHref, lessonTasks, pointsOf, segmentsFor } from './practicaSets';
import { meetsOn } from './classQuizzes';
import { gradedDias } from './selfEvaluation';
import { toArray } from './songs';

// The class grade, worked out from what the site knows plus the grades imported from VHL,
// KWL and Schoology. Pure functions: "Mi nota" and the Gradebook both use gradeFor(), so a
// student and the teacher always see the same number.
//
// Inside a category points are added up, so a lesson exam (500) counts as five quizzes (100).
// A category with nothing in it yet is left out, and the others share its weight.

export const QUIZ_POINTS = 100;
export const EXAM_POINTS = 500;
export const EXEMPT = 'exento';
// The class has this grade and the student doesn't (absent, usually). Never a zero: it stays
// out of the grade, and "Mi nota" says it's still missing.
export const MISSING = 'falta';
// Under this, a quiz offers Recuperación (same as the home card).
const RETAKE_BELOW = 80;
// The ones the site already works out by itself, so they are never imported.
export const LIVE_CATEGORIES = ['dominio', 'clase'];

const plain = (text) => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const SMALL_WORDS = new Set(['prueba', 'de', 'del', 'la', 'el', 'los', 'las']);

// "Imperfecto o pretérito (prueba)" in Schoology is "Pretérito o imperfecto" here: the same
// words in any order are the same grade.
export const matchKey = (title) =>
  plain(title).replace(/\[[^\]]*\]/g, ' ').replace(/[^a-z0-9.]+/g, ' ').split(' ').filter((w) => w && !SMALL_WORDS.has(w)).sort().join('_').replace(/\./g, '-');

export const isExam = (label) => /^examen\b/.test(plain(label).trim());

const quarterDone = (q, today) => q.startDate && q.endDate && q.endDate < today;
const nextDay = (fecha) => {
  const d = new Date(`${fecha}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString('en-CA');
};
// The dates that count today: this quarter, or everything since the last one ended when
// the next one's dates haven't been typed in yet. Null means the whole year.
export const currentRange = (quarters, today) => {
  const now = (quarters || []).find((q) => q.startDate && q.endDate && q.startDate <= today && today <= q.endDate);
  if (now) return now;
  const last = (quarters || []).filter((q) => quarterDone(q, today)).sort((a, b) => b.endDate.localeCompare(a.endDate))[0];
  return last ? { startDate: nextDay(last.endDate), endDate: '9999-12-31' } : null;
};
// día -> date for one section: A and B meet on different dates.
export const datesFor = (calendar, section) => Object.fromEntries(classDatesFor(calendar, section).map((c) => [c.dia, c.fecha]));
// Every class of one section, [{ dia, fecha }]. Some días have two.
export const classDatesFor = (calendar, section) => {
  const ciclo = String(section || '').trim().slice(-1).toUpperCase();
  return (calendar || []).filter((c) => c.dia != null && c.fecha && (!c.ciclo || !ciclo || c.ciclo === ciclo) && meetsOn(c, section)).map((c) => ({ dia: Number(c.dia), fecha: c.fecha }));
};
const inRange = (fecha, range) => !range || Boolean(fecha && fecha >= range.startDate && fecha <= range.endDate);

const item = (fields) => ({ earned: 0, max: 0, percent: null, counts: true, ...fields });
const scored = (percent, max) => ({ percent, max, earned: (percent / 100) * max });

const importedItems = (imported, key, range, today) =>
  (imported || [])
    .filter((n) => n.category === key && !n.songId && inRange(n.date, range) && n.date <= today)
    .map((n) => item({
      id: n.id,
      title: n.title,
      fecha: n.date,
      match: matchKey(n.title),
      there: n.schoology, // what Schoology has, for the export
      ...(key === 'evaluaciones' && n.percent < RETAKE_BELOW && !isExam(n.title) ? { href: '/recuperacion', action: 'Recuperación' } : {}),
      ...(n.percent === EXEMPT ? { counts: false, note: 'Exento' } : n.percent === MISSING ? { counts: false, note: 'Falta', missing: true } : scored(n.percent, n.max)),
    }));

// A grade can be in both places: a quiz taken again on the site and in the Schoology file, or
// a lesson's práctica done here and on VHL. The better one that counts stays.
const withoutTwins = (items) => {
  const best = new Map();
  const value = (i) => (i.counts ? i.percent : -1);
  items.forEach((i) => {
    const other = best.get(i.match);
    if (!other) return best.set(i.match, i);
    const keep = value(i) > value(other) ? i : other;
    return best.set(i.match, { ...keep, fecha: [other.fecha, i.fecha].filter(Boolean).sort()[0], href: i.href || other.href, there: other.there ?? i.there });
  });
  return [...best.values()];
};

const examItems = ({ attempts, evaluaciones, fechaByDia, range, today }) =>
  (attempts || []).flatMap((a) => {
    if (a.status !== 'finished' || typeof a.score !== 'number') return [];
    const label = (a.evalLabel || 'Examen').trim();
    const day = (evaluaciones || []).find((e) => e.label?.trim() === label);
    const taken = a.finishedAt ? new Date(a.finishedAt).toLocaleDateString('en-CA') : null;
    const fecha = (day && fechaByDia[Number(day.dia)]) || taken;
    if (!inRange(fecha, range) || fecha > today) return [];
    return [item({ id: a.circleId, title: label, fecha, match: matchKey(label), ...scored(a.score, isExam(label) ? EXAM_POINTS : QUIZ_POINTS), href: a.score < RETAKE_BELOW ? '/recuperacion' : '/mis-examenes', action: a.score < RETAKE_BELOW ? 'Recuperación' : 'Ver' })];
  });

const pathItems = ({ student, course, tasks, metas, fechaByDia, range, today }) =>
  withExtensions(tasks, student.homeworkExtensions, course)
    .filter((t) => t.tipo === 'Dominio' && t.path_id && metas[t.path_id]?.totalPods && fechaByDia[Number(t.day_assigned)] <= today)
    .filter((t, i, all) => all.findIndex((o) => o.path_id === t.path_id) === i)
    .flatMap((t) => {
      const fecha = fechaByDia[Number(t.day_due)];
      if (!inRange(fecha, range)) return [];
      const node = student.progress?.[t.path_id];
      const done = getUnitSummary(student.progress, t.path_id, metas[t.path_id]).percent;
      const data = { progress: student.progress, tasks, metas, fechaByDia };
      const percent = Math.round(pathGrade(t, data));
      // Late work earns part of its points, and a grade the teacher typed can't go up.
      const worth = workWorthToday(t, fechaByDia, node?.teacherOverride);
      // With two to choose from, only the one that can raise the grade more is suggested.
      const other = otherPath(t, tasks);
      const gain = (p) => Math.max(0, earnedPercent(p, data) + (100 - getUnitSummary(student.progress, p.path_id, metas[p.path_id]).percent) * workWorthToday(p, fechaByDia, student.progress?.[p.path_id]?.teacherOverride) - percent);
      const better = other && metas[other.path_id] && (gain(other) > gain(t) || (gain(other) === gain(t) && tasks.indexOf(other) < tasks.findIndex((o) => o.path_id === t.path_id)));
      const canWin = other ? (better ? 0 : gain(t)) : node?.teacherOverride?.forceCreditPercent != null ? 0 : (100 - done) * worth;
      // An extension the teacher gave counts too: it isn't late until that day has passed.
      const due = fecha < today && (!t.enforceDueDate || isPastEffectiveDueDate(t, fechaByDia, node?.teacherOverride));
      return [item({
        id: t.path_id,
        title: (t.titulo || 'Ruta').trim(),
        fecha,
        ...scored(percent, 100),
        counts: due || percent >= 100,
        note: !(due || percent >= 100) ? 'Todavía no cuenta' : other ? 'La mejor de las dos rutas' : null,
        pays: other ? 2 : 1,
        href: `/student-learning-path/${t.day_assigned}?path=${encodeURIComponent(t.path_id)}`,
        worth,
        drops: worth > 0.5 && !!t.enforceDueDate && !node?.teacherOverride?.waivePenalty,
        canWin,
        action: percent >= 100 || !canWin ? 'Ver' : 'Seguir',
      })];
    });

const lessonItems = ({ student, course, tasks, practiceCards, fechaByDia, quarters, classStart, classDates, absences, now, range }) =>
  lessonGroups(
    segmentsFor({ progress: student.progress, extensions: student.homeworkExtensions, course, tasks, cards: practiceCards, fechaByDia, quarters, classStart, classDates, absences, now })
      .filter((s) => inRange(s.fecha, range))
  ).map((g) => item({
    id: g.key,
    title: g.title,
    fecha: g.fecha,
    match: matchKey(g.lesson),
    earned: g.earned,
    max: g.max,
    percent: g.percent,
    counts: g.max > 0,
    note: g.max > 0 ? null : g.segments.every((s) => s.excused) ? 'Exento' : 'Todavía no cuenta',
    href: lessonHref(g.lesson),
    action: 'Ver',
    canWin: g.segments.reduce((n, s) => n + (s.counts ? s.toWin : 0), 0),
    segments: g.segments,
  }));

const speakingItems = ({ course, conversations, handedIn, fechaByDia, range, today }) =>
  (conversations || []).filter((c) => [c.courses || []].flat().includes(course)).flatMap((c) => {
    const fecha = gradedDias(c).map((d) => fechaByDia[d]).filter(Boolean).sort()[0];
    if (!inRange(fecha, range) || !(fecha <= today)) return [];
    const done = handedIn.has(c.id);
    return [item({ id: c.id, title: c.titulo, fecha, match: matchKey(c.titulo), ...(done ? scored(100, 100) : { counts: false, note: 'Sin entregar' }), href: c.externalLink || `/actividad/conversacion/${c.id}`, action: done ? 'Ver' : 'Entregar' })];
  });

// Every song on the calendar is a listening grade: a 100 for the whole class once its day
// has come, unless the teacher changed somebody's (saved as a note with the song's id).
export const songTitle = (song) => `Música: ${(song.titulo || 'canción').trim()}`;
// { fecha, percent } or null when that class hasn't had it. Percent can be EXEMPT.
export const songGrade = (song, { course, fechaByDia, today, changed }) => {
  if (!toArray(song.course).includes(course)) return null;
  const fecha = toArray(song.dias).map((d) => fechaByDia[Number(d)]).filter(Boolean).sort()[0];
  return fecha && fecha <= today ? { fecha, percent: changed ?? 100 } : null;
};
const songItems = ({ course, songs, imported, fechaByDia, range, today }) =>
  (songs || []).flatMap((song) => {
    const changed = (imported || []).find((n) => n.songId === song.id)?.percent;
    const grade = songGrade(song, { course, fechaByDia, today, changed });
    if (!grade || !inRange(grade.fecha, range)) return [];
    const title = songTitle(song);
    return [item({ id: song.id, title, fecha: grade.fecha, match: matchKey(title), ...(grade.percent === EXEMPT ? { counts: false, note: 'Exento' } : scored(grade.percent, 100)) })];
  });
// The site decides a song's grade, so its copy in the Schoology file is left out.
const practicalItems = (data) => {
  const songs = songItems(data);
  const known = new Set(songs.map((s) => s.match));
  const others = withoutTwins([...importedItems(data.imported, 'practico', data.range, data.today), ...speakingItems(data)]);
  return [...others.filter((i) => !known.has(i.match)), ...songs];
};

const KIND_LINK = {
  calentamiento: (b) => `/calentamiento/${b.course}/${b.dia}`,
  practica: (b) => practiceHref(b.cardId || b.id, b.assignmentId),
  curiosidad: (b) => `/curiosidad-quiz/${b.id}`,
};
const KIND_FIELD = { calentamiento: 'warmups', practica: 'practiceCards', curiosidad: 'curiosidades' };
const weight = (c) => c.gradeWeight || 1;
const dailyItems = (kind, student, assigned, ...rest) =>
  buildWarmupBreakdown(assigned, student.progress?.[KIND_FIELD[kind]] || {}, ...rest).map((b) => item({
    id: `${kind}_${b.id}`,
    kind,
    title: b.title,
    fecha: b.fecha,
    percent: Math.round(b.grade),
    earned: b.points,
    max: b.possible,
    counts: !b.excusedByTeacher,
    note: b.excusedByTeacher ? 'Excusada' : b.completed ? null : 'Sin hacer',
    href: b.excusedByTeacher ? null : KIND_LINK[kind](b),
    action: b.completed ? 'Mejorar' : 'Hacer',
  }));
const classworkItems = ({ student, course, calentamientos, practiceCards, curiosidades, fechaByDia, range, today }) => [
  ...dailyItems('calentamiento', student, getAssignedWarmups(calentamientos, fechaByDia, course, today, range)),
  ...dailyItems('practica', student, getClassworkCards(practiceCards, fechaByDia, course, today, range), weight),
  ...dailyItems('curiosidad', student, getAssignedCuriosidades(curiosidades, fechaByDia, course, today, range), weight, (entry) => (entry?.completed ? 100 : 0)),
];
const classPracticeItems = ({ student, course, practiceCards, fechaByDia, range, today }) =>
  dailyItems('practica', student, getPracticaCards(practiceCards, fechaByDia, course, today, range), weight);
// How many points of Práctica the site gives a class in the period, counting what hasn't come yet.
export const practicaTotal = ({ course, tasks, practiceCards, fechaByDia, range }) => {
  const given = new Set(lessonTasks(tasks).filter((t) => fechaByDia[Number(t.day_due)] && inRange(fechaByDia[Number(t.day_due)], range)).flatMap((t) => t.segments));
  const lessons = homeworkCards(practiceCards, course).filter((c) => given.has(c.id)).reduce((n, c) => n + pointsOf(c), 0);
  return lessons + getPracticaCards(practiceCards, fechaByDia, course, '9999-12-31', range).reduce((n, c) => n + weight(c), 0);
};

// data = { student, course, today, range, fechaByDia, tasks, metas, attempts, evaluaciones,
// conversations, handedIn (Set of ids), songs, calentamientos, practiceCards, curiosidades, imported,
// quarters, classStart, classDates (the last three for the lessons' homework) }
// Returns { percent, categories: [{ key, name, weight, share, percent, earned, max, gives,
// loses, items }] }. `share` is what the category is worth out of 100 today, `gives` and
// `loses` how many of those points the student has and is missing. An item's `wins` is how
// many it can still give back: less than it `loses` when late work is only worth part.
// `missing` is what the class did and this student still hasn't.
export const gradeFor = (data) => {
  const { imported, range, today } = data;
  const lists = {
    evaluaciones: withoutTwins([...importedItems(imported, 'evaluaciones', range, today), ...examItems(data)]),
    dominio: pathItems(data),
    practico: practicalItems(data),
    practica: [...withoutTwins([...importedItems(imported, 'practica', range, today), ...lessonItems(data)]), ...classPracticeItems(data)],
    clase: classworkItems(data),
  };
  const categories = (GRADING[data.course]?.categories || []).map((c) => {
    const items = lists[c.key];
    const counting = items.filter((i) => i.counts);
    const max = counting.reduce((n, i) => n + i.max, 0);
    const earned = counting.reduce((n, i) => n + i.earned, 0);
    return { key: c.key, name: c.name, weight: c.weight, items, max, earned, percent: max ? (earned / max) * 100 : null };
  });
  const total = categories.reduce((n, c) => n + (c.percent === null ? 0 : c.weight), 0);
  const withShare = categories.map((c) => {
    if (c.percent === null) return { ...c, share: 0, gives: 0, loses: 0 };
    const share = (c.weight / total) * 100;
    const points = (n) => Math.max(0, (n / c.max) * share);
    const items = c.items.map((i) => {
      if (!i.counts || !i.max) return i;
      const missing = i.max - i.earned;
      return {
        ...i,
        loses: points(missing),
        wins: points(Math.min(missing, i.canWin ?? missing) * (i.pays || 1)),
        ...(i.segments && { segments: i.segments.map((s) => ({ ...s, wins: s.counts ? points(s.toWin) : 0 })) }),
      };
    });
    return { ...c, items, share, gives: (c.percent / 100) * share, loses: Math.max(0, (1 - c.percent / 100) * share) };
  });
  return { percent: total ? withShare.reduce((n, c) => n + c.gives, 0) : null, categories: withShare, missing: categories.flatMap((c) => c.items).filter((i) => i.missing) };
};

// --- Reading the files ---

// VHL saves its files in an old Windows encoding, so "Práctica" breaks if read as UTF-8.
export const decodeFile = (buffer) => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\ufeff/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
};

export const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell.trim()); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) rows.push([...row, cell.trim()]);
  return rows.filter((r) => r.some(Boolean));
};

// "91.67%" -> 91.67. "Not Attempted", "Pending", "-" and blanks have no grade, not a zero.
const toNumber = (text) => {
  const t = String(text ?? '').trim().replace(/%$/, '').trim();
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
};

const SCHOOLOGY_CATEGORY = { evaluacion: 'evaluaciones', evaluaciones: 'evaluaciones', dominio: 'dominio', 'espanol practico': 'practico', practica: 'practica', 'trabajo de clase': 'clase' };
const SCHOOLOGY_COLUMN = /^(.*) \(Max Points: ([\d.]+)(?:, Due Date: (\d+)\/(\d+)\/(\d+)[^,]*)?, Grading Category: (.*)\)$/;
const cleanTitle = (title) => title.replace(/\s*\(prueba\)\s*$/i, '').replace(/\s*-\s*$/, '').trim();

// { source, rows: [{ first, last, schoologyId, cells }], columns: [{ index, header, ... }] }
// or { error } with what to do about it.
export const readGradeFile = (text) => {
  const [header = [], ...body] = parseCsv(text);
  const at = (name) => header.findIndex((h) => plain(h) === name);
  const first = at('first name');
  const last = at('last name');
  if (first < 0 || last < 0) return { error: 'Este archivo no tiene una fila por estudiante. De KWL, descarga "Student Summary Report", no "Class Summary Report".' };
  const id = at('unique user id');
  const rows = body
    .filter((r) => r[first] && r[last] && !/average/i.test(`${r[first]} ${r[last]}`))
    .map((r) => ({ first: r[first], last: r[last], schoologyId: id < 0 ? '' : r[id] || '', cells: r }));
  const hasGrades = (index) => rows.some((r) => toNumber(r.cells[index]) !== null);

  if (id >= 0) {
    const columns = header.flatMap((h, index) => {
      const m = h.match(SCHOOLOGY_COLUMN);
      const category = m && SCHOOLOGY_CATEGORY[plain(m[6])];
      if (!category || !m[3]) return [];
      const date = `20${m[5].slice(-2)}-${m[3].padStart(2, '0')}-${m[4].padStart(2, '0')}`;
      return [{ index, header: m[1], title: cleanTitle(m[1]), category, max: Number(m[2]), date, empty: !hasGrades(index) }];
    });
    return { source: 'schoology', rows, columns };
  }
  const lessonGrade = at('lesson grade');
  if (lessonGrade >= 0) {
    return { source: 'vhl', rows, lessonGrade, columns: header.flatMap((h, index) => (index > lessonGrade ? [{ index, header: h, empty: !hasGrades(index) }] : [])) };
  }
  if (at('student average') >= 0) {
    const skip = new Set([first, last, at('student average')]);
    return { source: 'kwl', rows, columns: header.flatMap((h, index) => (h && !skip.has(index) ? [{ index, header: h, title: h, empty: !hasGrades(index) }] : [])) };
  }
  return { error: 'No reconozco este archivo. Tiene que ser de VHL ("Lesson Grade"), de KWL ("Student Average") o de Schoology ("Unique User ID").' };
};

// What one student has in one column, as a percent. Schoology's cells are points.
export const cellPercent = (cell, { source, max = 100, boost = 0 }) => {
  if (source === 'schoology' && plain(cell) === 'exempt') return EXEMPT;
  const n = toNumber(cell);
  if (n === null) return null;
  const percent = source === 'schoology' ? (n / max) * 100 : n;
  // The class-work curve only helps, and a zero stays a zero.
  return Math.round((boost && percent > 0 ? Math.max(percent, Math.min(100, percent + boost)) : percent) * 100) / 100;
};
// A blank is something they never did. "Pending" and "-" (not given to them) aren't.
export const isBlank = (cell) => /^(not attempted)?$/i.test(String(cell ?? '').trim());
export const averagePercent = (cells, options) => {
  const numbers = cells.map(toNumber).filter((n) => n !== null);
  return numbers.length ? cellPercent(String(numbers.reduce((a, b) => a + b, 0) / numbers.length), options) : null;
};

// VHL's own Lesson Grade already leaves the exam out, so the exam is a grade of its own.
export const looksLikeExam = (header) => /\bexamen\b|vocabulario y estructuras/.test(plain(header));

// --- Finding each student ---

export const nameKey = (first, last) => `${plain(first).replace(/[^a-z]+/g, ' ').trim()}|${plain(last).replace(/[^a-z]+/g, ' ').trim()}`;

// Schoology's id first, then the exact name, then a name the teacher or an earlier Schoology
// file already matched (`known`: nameKey -> uid). Never a guess: null when nobody fits.
export const studentFinder = (students, known = {}) => {
  const byId = new Map(students.filter((s) => s.schoologyId).map((s) => [s.schoologyId.trim(), s.id]));
  const byName = new Map();
  students.forEach((s) => {
    const key = nameKey(s.firstName, s.lastName);
    byName.set(key, byName.has(key) ? null : s.id);
  });
  const ids = new Set(students.map((s) => s.id));
  return (row) => {
    const key = nameKey(row.first, row.last);
    return byId.get(row.schoologyId) || byName.get(key) || (ids.has(known[key]) ? known[key] : null) || null;
  };
};
