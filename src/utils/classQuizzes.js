import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, setDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedCollection, getCachedQuery, invalidateCollectionCache } from './firestoreCache';
import { missingVersions } from './examVersions';

// How each class takes each quiz: written or oral, on which date, and what
// happens when two land on the same day. The board, the exam page and the
// make-up list all ask here, so they can't disagree.
//
// An oral quiz has no questions on the site. The teacher says whether the class
// passed, saved as class_quizzes/{circleId}__{SECTION}:
//   { circleId, section, course, evalLabel, result: 'passed'|'written',
//     heldOn, after, decidedAt }
// 'passed' also gives every student a finished 100 in reassessment_attempts,
// the same place a written score lives. 'written' puts the written quiz on that
// class's first meeting later than `after`, worked out from the calendar each
// time, so it moves along if the calendar does.

// Quizzes before this were taken in Schoology.
export const FIRST_ON_SITE_QUIZ_DATE = '2027-01-04';
export const ORAL_SCORE = 100;

export const sectionKey = (section) => (section || '').trim().toUpperCase();
const recordId = (circleId, section) => `${circleId}__${sectionKey(section)}`;
const dayKey = (date) => new Date(date).toLocaleDateString('en-CA');

export const isVocabQuiz = (label, config) =>
  config?.vocabBlocks?.length ? !config.groups?.length && !config.sentenceBlocks?.length : /^\s*vocab/i.test(label || '');

// Spanish 4 vocab quizzes are oral unless the teacher says otherwise.
export const isOralQuiz = ({ course, label, config, date }) => {
  if (config?.delivery) return config.delivery === 'oral';
  return course === 's4' && isVocabQuiz(label, config) && (!date || date >= FIRST_ON_SITE_QUIZ_DATE);
};
export const isMatchingQuiz = (label, config) => config?.format === 'matching' && isVocabQuiz(label, config);

// A calendar day can be for some classes only (`sections: ['1B']`), as in midterms, when 1B and
// 4B meet on different B days. A teacher looking at no class in particular sees them all.
export const meetsOn = (day, section) => !day.sections?.length || !section || day.sections.includes(sectionKey(section));

// The dates `section` meets, in order, as calendar entries.
export const classMeetings = (calendar, section) => {
  const ciclo = sectionKey(section).slice(-1);
  return (calendar || []).filter((c) => c.dia != null && c.fecha && c.ciclo === ciclo && meetsOn(c, section)).sort((a, b) => a.fecha.localeCompare(b.fecha));
};
export const writtenMeeting = (record, calendar) =>
  record?.result === 'written' ? classMeetings(calendar, record.section).find((c) => c.fecha > record.after) || null : null;

// Every quiz as `section` takes it: [{ circle, config, record, oral, followUp, dates }].
// `oral` true means there is nothing to take on the site (yet); a written quiz
// that follows an oral one has `followUp` and only its own new date.
export const sectionQuizzes = (section, { circles, configs, records, calendar }) => {
  const meetings = classMeetings(calendar, section);
  const byLabel = new Map();
  circles.forEach((c) => {
    const kept = byLabel.get(c.evalLabel);
    if (!kept || (!configs[kept.id] && configs[c.id])) byLabel.set(c.evalLabel, c);
  });
  return [...byLabel.values()].map((circle) => {
    const config = configs[circle.id] || null;
    const dates = meetings.filter((c) => Number(c.dia) === Number(circle.evalDia)).map((c) => c.fecha);
    const record = records.find((r) => r.circleId === circle.id && sectionKey(r.section) === sectionKey(section)) || null;
    const written = writtenMeeting(record, calendar);
    if (written) return { circle, config, record, oral: false, followUp: true, dates: [written.fecha] };
    const oral = Boolean(record) || isOralQuiz({ course: circle.course, label: circle.evalLabel, config, date: dates[0] });
    return { circle, config, record, oral, followUp: false, dates };
  });
};

// The written quizzes on one date in the order they are taken: the one left
// over from an oral quiz first, since it covers the older material.
export const writtenQuizzesOn = (date, quizzes) =>
  quizzes
    .filter((q) => !q.oral && q.config && q.dates.includes(date))
    .sort((a, b) => Number(b.followUp) - Number(a.followUp) || a.circle.evalLabel.localeCompare(b.circle.evalLabel, 'es', { numeric: true }));

// With two written quizzes on one day, the second opens when the student turns
// in the first, and stays open until class ends. `regular` is the section's
// usual start window; `earlier` = { label, attempt } or null.
export const windowAfter = (regular, earlier, now = new Date()) => {
  if (!earlier || !regular?.opensAt || earlier.attempt?.makeup?.status === 'excused') return regular;
  const { status, finishedAt } = earlier.attempt || {};
  if (status !== 'finished') {
    if (!status && regular.reason === 'closed') return regular; // missed both
    return { ...regular, open: false, reason: 'after_first', waitingFor: earlier.label };
  }
  const done = new Date(finishedAt || 0);
  if (done <= regular.opensAt) return regular;
  const closesAt = regular.classEndsAt || new Date(done.getTime() + 60 * 60000);
  const open = now <= closesAt;
  return { ...regular, opensAt: done, closesAt, open, reason: open ? null : 'closed' };
};

// --- Reads ---
export const fetchClassRecords = (section) =>
  getCachedQuery(section ? `class_quizzes_${sectionKey(section)}` : 'class_quizzes', () =>
    getDocs(section ? query(collection(db, 'class_quizzes'), where('section', '==', sectionKey(section))) : collection(db, 'class_quizzes'))
  ).catch((err) => {
    console.error('Error loading oral quiz results:', err);
    return [];
  });
export const fetchClassRecord = async (circleId, section) => {
  const snap = await getDoc(doc(db, 'class_quizzes', recordId(circleId, section)));
  return snap.exists() ? { ...snap.data(), id: snap.id } : null;
};

// --- The teacher's two buttons, and undo ---
const attemptsFor = async (circleId, section) => {
  const snap = await getDocs(query(collection(db, 'reassessment_attempts'), where('circleId', '==', circleId)));
  return snap.docs
    .map((d) => ({ ...d.data(), id: d.id }))
    .filter((a) => !section || sectionKey(a.section || a.examSection) === sectionKey(section));
};
const refresh = (section) => ['class_quizzes', `class_quizzes_${sectionKey(section)}`, 'reassessment_attempts'].forEach(invalidateCollectionCache);

const baseRecord = ({ circle, section, heldOn }) => ({
  circleId: circle.id,
  section: sectionKey(section),
  course: circle.course,
  evalLabel: circle.evalLabel,
  heldOn,
  decidedAt: new Date().toISOString(),
});

// 100% for the whole class. One write per student, so a single student can be
// treated differently later. Never touches a student who already has a score or
// is taking the quiz. Everything saves together or not at all.
export const recordClassPassed = async (quiz) => {
  const { circle, section } = quiz;
  const [users, existing] = await Promise.all([getCachedCollection('users', { force: true }), attemptsFor(circle.id)]);
  const byUid = new Map(existing.map((a) => [a.uid, a]));
  const students = users.filter((u) => u.role === 'student' && !u.independent && u.course === circle.course && sectionKey(u.section) === sectionKey(section));
  if (!students.length) throw new Error(`No students found in ${section}`);
  const batch = writeBatch(db);
  let count = 0;
  students.forEach((s) => {
    if (byUid.get(s.id)?.status) return;
    const now = new Date().toISOString();
    count += 1;
    batch.set(
      doc(db, 'reassessment_attempts', `${s.id}__${circle.id}`),
      {
        uid: s.id,
        circleId: circle.id,
        course: circle.course,
        section: sectionKey(section),
        studentName: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.email || s.id,
        evalLabel: circle.evalLabel,
        status: 'finished',
        score: ORAL_SCORE,
        oral: true,
        questions: [],
        answers: {},
        startedAt: now,
        finishedAt: now,
      },
      { merge: true }
    );
  });
  const record = { ...baseRecord(quiz), result: 'passed', graded: count };
  batch.set(doc(db, 'class_quizzes', recordId(circle.id, section)), record);
  await batch.commit();
  refresh(section);
  return record;
};

// What a vocab quiz asks when nobody has set it up: ten words from the section
// in its name.
export const defaultVocabConfig = (circle) => {
  const section = circle.evalLabel.match(/\d+\.\d+/)?.[0];
  return {
    circleId: circle.id,
    course: circle.course,
    evalLabel: circle.evalLabel,
    groups: [],
    sentenceBlocks: [],
    vocabBlocks: section ? [{ label: section, section, count: 10, textbook: circle.textbook || null }] : [],
    timeLimitSeconds: 300,
    secondsPerQuestion: 30,
  };
};

// The class didn't pass: make sure the written quiz has its questions, then put
// it on the class's next meeting. `after` is the last date that no longer counts.
export const scheduleWrittenQuiz = async (quiz, { config, after }) => {
  const { circle, section } = quiz;
  if (!config?.curatedQuestions?.length) {
    const setup = config?.vocabBlocks?.length ? config : { ...defaultVocabConfig(circle), ...(config || {}), vocabBlocks: defaultVocabConfig(circle).vocabBlocks };
    const vocabulary = await getCachedCollection('vocabulary');
    const versions = missingVersions(setup, { verbGroupsById: {}, masterVerbsMap: {}, sentenceBank: [], vocabulary }, circle.textbook);
    if (!versions.curatedQuestions?.length) throw new Error(`No words found for ${circle.evalLabel}`);
    const saved = { ...setup };
    delete saved.id; // added when it was read, not part of the document
    await setDoc(doc(db, 'reassessment_configs', circle.id), { ...saved, ...versions }, { merge: true });
    invalidateCollectionCache('reassessment_configs');
  }
  const record = { ...baseRecord(quiz), result: 'written', after };
  await setDoc(doc(db, 'class_quizzes', recordId(circle.id, section)), record);
  refresh(section);
  return record;
};

// Takes back only what the button did. Once someone has started the written
// quiz it stays, so no work is lost. Returns how many had started.
export const undoClassResult = async (record) => {
  const attempts = await attemptsFor(record.circleId, record.section);
  const recordRef = doc(db, 'class_quizzes', recordId(record.circleId, record.section));
  if (record.result === 'written') {
    const started = attempts.filter((a) => a.status && a.startedAt >= record.decidedAt).length;
    if (!started) await deleteDoc(recordRef);
    refresh(record.section);
    return started;
  }
  const batch = writeBatch(db);
  attempts
    .filter((a) => a.oral && a.status === 'finished')
    .forEach((a) => {
      const ref = doc(db, 'reassessment_attempts', a.id);
      if (a.history?.length || a.makeup || a.override) {
        batch.set(ref, { status: null, score: null, startedAt: null, finishedAt: null, oral: deleteField(), enteredInGradebook: false }, { merge: true });
      } else batch.delete(ref);
    });
  batch.delete(recordRef);
  await batch.commit();
  refresh(record.section);
  return 0;
};

// The last meeting the written quiz can't use, if the teacher answers now: the
// oral quiz itself, or a later one that is over (or, today, already past its
// start time).
export const lastUnusableDate = ({ heldOn, section, calendar, startWindow, now = new Date() }) => {
  const today = dayKey(now);
  const over = (c) => c.fecha > heldOn && (c.fecha < today || (c.fecha === today && startWindow?.reason === 'closed'));
  return classMeetings(calendar, section).filter(over).at(-1)?.fecha || heldOn;
};
