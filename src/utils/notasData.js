import { collection, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { fetchMyAbsences } from './asistencia';
import { getCachedCollection, getCachedDoc, getCachedQuery, invalidateDocCache } from './firestoreCache';
import { fetchUnitProgressMeta } from './learningPathProgress';
import { fetchBundle } from './bundles';
import { fetchMySelfEvaluations, hasSelfEvaluation } from './selfEvaluation';
import { MISSING, classDatesFor, currentRange, datesFor, matchKey } from './notas';

// Where imported grades live. Never in `users`: classmates can read those profiles.
//   lesson_plan_notes/nota_<course>_<title>  one grade for everybody. Only the teacher can
//                                            read or change it, so it is the one that counts.
//   studentData/<uid>/notas/importadas       that student's own copy, for "Mi nota".
// Both were already private in the published rules. Every save rewrites the copies.
const KIND = 'nota';
const TEACHER = 'lesson_plan_notes';
const noteRef = (id) => doc(db, TEACHER, id);
const namesRef = () => noteRef('notas_nombres');
const copyRef = (uid) => doc(db, 'studentData', uid, 'notas', 'importadas');
const settingsRef = () => doc(db, 'config', 'notas');

// The same title in the same class is the same grade: importing a newer file, or the other
// section's, adds to it instead of making a second one.
export const noteId = (course, category, title) => `${KIND}_${course}_${category}_${matchKey(title)}`;
// A song's note only holds the grades the teacher changed (utils/notas.js, songGrade).
export const songNoteId = (course, songId) => `${KIND}_${course}_musica_${songId}`;

export const fetchNotes = async () => (await getDocs(query(collection(db, TEACHER), where('kind', '==', KIND)))).docs.map((d) => ({ ...d.data(), id: d.id }));
export const fetchKnownNames = async () => (await getDoc(namesRef())).data()?.names || {};

export const notesFor = (notes, uid) =>
  notes
    .filter((n) => n.scores?.[uid] !== undefined)
    .map(({ id, title, category, max, date, source, songId, scores, schoology }) => ({
      id, title, category, max, date, source, ...(songId && { songId }), percent: scores[uid],
      ...(schoology?.[uid] !== undefined && { schoology: schoology[uid] }),
    }));

const updateCopies = (batch, notes, uids) => {
  const updatedAt = new Date().toISOString();
  uids.forEach((uid) => batch.set(copyRef(uid), { items: notesFor(notes, uid), updatedAt }));
};

// incoming: [{ course, category, title, max, date, source, songId?, scores: { uid: percent } }].
// All or nothing: the grades, the students' copies and the names learned go in one save.
// `schoology` on a note is what Schoology's own file had, so the export can tell what is
// different here (utils/exportarNotas.js).
export const saveNotes = async (notes, incoming, names) => {
  const updatedAt = new Date().toISOString();
  const byId = new Map(notes.map((n) => [n.id, n]));
  const batch = writeBatch(db);
  const touched = new Set();
  incoming.forEach((n) => {
    const id = n.songId ? songNoteId(n.course, n.songId) : noteId(n.course, n.category, n.title);
    const old = byId.get(id)?.scores || {};
    const there = byId.get(id)?.schoology || {};
    const fromSchoology = n.source === 'schoology';
    // A blank in a newer file never erases a grade that's already here, and Schoology's old
    // number never replaces one that was corrected here after it.
    const fresh = Object.fromEntries(Object.entries(n.scores).filter(([uid, p]) => old[uid] === undefined || (p !== MISSING && !(fromSchoology && p === there[uid]))));
    const schoology = fromSchoology ? { ...there, ...Object.fromEntries(Object.entries(n.scores).filter(([, p]) => typeof p === 'number')) } : there;
    const merged = { ...n, kind: KIND, updatedAt, scores: { ...old, ...fresh }, ...(Object.keys(schoology).length && { schoology }) };
    byId.set(id, { ...merged, id });
    batch.set(noteRef(id), merged);
    Object.keys(n.scores).forEach((uid) => touched.add(uid));
  });
  const next = [...byId.values()];
  updateCopies(batch, next, touched);
  if (Object.keys(names || {}).length) batch.set(namesRef(), { names }, { merge: true });
  await batch.commit();
  return next;
};

export const deleteNote = async (notes, id) => {
  const next = notes.filter((n) => n.id !== id);
  const batch = writeBatch(db);
  batch.delete(noteRef(id));
  updateCopies(batch, next, Object.keys(notes.find((n) => n.id === id)?.scores || {}));
  await batch.commit();
  return next;
};

// Students only find "Mi nota" once the teacher turns it on.
export const fetchNotaVisible = async () => (await getCachedDoc('config', 'notas'))?.visible === true;
export const setNotaVisible = async (visible) => {
  await setDoc(settingsRef(), { visible }, { merge: true });
  invalidateDocCache('config', 'notas');
};

// What the late rule of the lessons' homework needs (utils/practicaSets.js).
export const classStartOf = (blocks, section) =>
  (blocks || []).find((b) => (b.section || '').trim().toUpperCase() === (section || '').trim().toUpperCase())?.start;
export const fetchLateRules = async (section, uid) => {
  const [quarters, schedule, year, absences] = await Promise.all([getCachedDoc('config', 'academic_quarters'), getCachedDoc('config', 'class_schedule'), getCachedDoc('config', 'academic_year_2026_2027'), fetchMyAbsences(uid)]);
  return { quarters: quarters?.quarters || [], classStart: classStartOf(schedule?.blocks, section), classDates: classDatesFor(year?.map, section), absences };
};

// Everything gradeFor() needs that is the same for a whole class.
export const fetchPaths = async (tasks) => {
  const ids = [...new Set(tasks.filter((t) => t.tipo === 'Dominio' && t.path_id).map((t) => t.path_id))];
  return Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await fetchUnitProgressMeta(id)])));
};

// One student's own page. Most of this was already read by the home page (same cache keys).
export const fetchMyGradeData = async (uid, student) => {
  const { course, section } = student;
  const today = new Date().toLocaleDateString('en-CA');
  const ofCourse = (name) => getCachedQuery(`${name}:course:${course}`, () => getDocs(query(collection(db, name), where('course', '==', course))));
  const [year, { quarters, classStart, classDates, absences }, tareas, evals, copy, attempts, conversations, handedIn, songs, calentamientos, practiceCards, curiosidades] = await Promise.all([
    getCachedDoc('config', 'academic_year_2026_2027'),
    fetchLateRules(section, uid),
    getCachedDoc('curriculum_tracks', 'tareas_master'),
    getCachedDoc('curriculum_tracks', 'evaluaciones_master'),
    getDoc(copyRef(uid)),
    // Always read again: they may be coming straight from an exam.
    getCachedQuery(`exam_attempts_${uid}`, () => getDocs(query(collection(db, 'reassessment_attempts'), where('uid', '==', uid))), { force: true }),
    getCachedCollection('conversaciones'),
    fetchMySelfEvaluations(uid),
    getCachedCollection('musica'),
    ofCourse('calentamientos'),
    ofCourse('practice_cards'),
    fetchBundle('curiosidades'),
  ]);
  const fechaByDia = datesFor(year?.map, section);
  const tasks = tareas?.[course] || [];
  return {
    course,
    today,
    range: currentRange(quarters, today),
    quarters,
    classStart,
    classDates,
    absences,
    fechaByDia,
    tasks,
    metas: await fetchPaths(tasks.filter((t) => fechaByDia[Number(t.day_assigned)] <= today)),
    attempts,
    evaluaciones: evals?.[course] || [],
    conversations: conversations.filter(hasSelfEvaluation),
    handedIn,
    songs,
    calentamientos,
    practiceCards,
    curiosidades,
    imported: copy.data()?.items || [],
  };
};
