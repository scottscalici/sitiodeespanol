import { doc, getDoc, getDocs, setDoc, collection, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedCollection, getCachedDoc } from './firestoreCache';
import { fetchGateCircles } from './evaluaciones';
import { fetchClassSchedule, fetchScheduleOverrideForDate, mergeScheduleBlocks, isQuizStartWindowOpen } from './classSchedule';
import { grantReassessmentOverride } from './reassessmentData';
import { FIRST_ON_SITE_QUIZ_DATE, fetchClassRecords, sectionKey, sectionQuizzes, writtenQuizzesOn } from './classQuizzes';

// Make-up quizzes: a student who never started an on-site quiz (/examen) their
// class took gets told about it, can say they're ready, and can start once the
// teacher opens it for them.
//
// Everything lives on the student's own reassessment_attempts doc, under
// `makeup: { status, note, requestedAt }`. `status` is 'requested' (student is
// ready), 'opened' (teacher let them in; `override.openUntil` says until when),
// 'excused' (teacher cleared it) or null. Taking the quiz sets the doc's own
// `status`, which is what ends a make-up.

export const MAKEUP_START_MINUTES = 20;

const todayKey = (now) => now.toLocaleDateString('en-CA');

// The quizzes `section` should have started by now, as [{ ...circle, date }].
// An oral quiz can't be missed; the written one that may follow it can, on its
// own date. `schedule` is what fetchQuizCalendar returns.
export const quizzesDueFor = (circles, section, { calendar, blocks, configs = {}, records = [] }, now = new Date()) => {
  const ciclo = sectionKey(section).slice(-1);
  if (!ciclo) return [];
  const today = todayKey(now);
  const quizzes = sectionQuizzes(section, { circles, configs, records, calendar });
  const todays = writtenQuizzesOn(today, quizzes);
  return quizzes.flatMap((quiz) => {
    const dates = quiz.oral ? [] : quiz.dates.filter((d) => d >= FIRST_ON_SITE_QUIZ_DATE);
    if (!dates.length) return [];
    // Some días meet twice (exam week). On any of those days, wait for that
    // day's start window to close. The second quiz of a day stays open until
    // class ends, since it starts when the first is turned in.
    const start = isQuizStartWindowOpen(section, blocks, ciclo, now);
    const isSecond = todays.indexOf(quiz) > 0;
    const over = dates.includes(today) ? (isSecond ? now > (start.classEndsAt || start.closesAt) : start.reason === 'closed') : dates[0] < today;
    return over ? [{ ...quiz.circle, date: dates[0] }] : [];
  });
};

export const fetchQuizCalendar = async ({ section, now = new Date() } = {}) => {
  const [year, regular, exceptions, configs, records] = await Promise.all([
    getCachedDoc('config', 'academic_year_2026_2027'),
    fetchClassSchedule(),
    fetchScheduleOverrideForDate(todayKey(now)),
    getCachedCollection('reassessment_configs'),
    fetchClassRecords(section),
  ]);
  return {
    calendar: year?.map || [],
    blocks: mergeScheduleBlocks(regular, exceptions),
    configs: Object.fromEntries(configs.map((c) => [c.id, c])),
    records,
  };
};

// Never started it, isn't retaking it after a teacher's reset, and hasn't been excused.
const neverTook = (attempt) => !attempt?.status && !attempt?.history?.length;

// 'taken' | 'excused' | 'open' | 'requested' | 'expired' (was let in, didn't start) | 'missed'
export const makeupState = (attempt, now = new Date()) => {
  if (!neverTook(attempt)) return 'taken';
  const status = attempt?.makeup?.status;
  if (status === 'excused') return 'excused';
  if (attempt?.override?.openUntil && now < new Date(attempt.override.openUntil)) return 'open';
  if (status === 'requested') return 'requested';
  return status === 'opened' ? 'expired' : 'missed';
};

// Joined the class after the quiz.
const joinedAfter = (student, date) => typeof student.created_at === 'string' && todayKey(new Date(student.created_at)) > date;

// Only a quiz that somebody in the section really took here can be missed. A
// quiz given on paper or in Schoology instead would otherwise tell the whole
// class they missed it. Starting /examen leaves a quiz_sessions record, since a
// student may not read a classmate's attempt.
const sectionTookIt = async (circleId, section) => Boolean(await getCachedDoc('quiz_sessions', `${circleId}__${section}`));

export const fetchAttempt = async (uid, circleId) => {
  const snap = await getDoc(doc(db, 'reassessment_attempts', `${uid}__${circleId}`));
  return snap.exists() ? snap.data() : null;
};

// One student's own missed quizzes: [{ circleId, evalLabel, date, attempt }].
export const fetchMissedQuizzes = async (uid, student) => {
  const section = sectionKey(student?.section);
  if (!uid || !section || !student.course) return [];
  const [circles, schedule] = await Promise.all([fetchGateCircles(student.course), fetchQuizCalendar({ section })]);
  const due = quizzesDueFor(circles, section, schedule).filter((q) => !joinedAfter(student, q.date));
  const rows = await Promise.all(
    due.map(async (q) => {
      const attempt = await fetchAttempt(uid, q.id);
      if (['taken', 'excused'].includes(makeupState(attempt))) return null;
      if (!attempt?.makeup?.status && !(await sectionTookIt(q.id, section))) return null;
      return { circleId: q.id, evalLabel: q.evalLabel, date: q.date, attempt };
    })
  );
  return rows.filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
};

// Every student's missed quizzes, for the teacher, newest quiz first. Excused
// ones are included so a mistaken click can be undone.
export const listMissedQuizzes = ({ circles, students, attempts, schedule }, now = new Date()) => {
  const attemptsById = new Map(attempts.map((a) => [a.id, a]));
  const takenHere = new Set(attempts.filter((a) => a.examSection).map((a) => `${a.circleId}__${a.examSection}`));
  const dueBySection = new Map();
  const rows = [];
  students
    .filter((s) => s.role === 'student' && !s.independent && s.course && sectionKey(s.section))
    .forEach((s) => {
      const section = sectionKey(s.section);
      const key = `${s.course}|${section}`;
      if (!dueBySection.has(key)) {
        dueBySection.set(key, quizzesDueFor(circles.filter((c) => c.course === s.course), section, schedule, now));
      }
      dueBySection.get(key).forEach((q) => {
        const attempt = attemptsById.get(`${s.id}__${q.id}`) || null;
        if (makeupState(attempt, now) === 'taken' || joinedAfter(s, q.date)) return;
        if (!attempt?.makeup?.status && !takenHere.has(`${q.id}__${section}`)) return;
        rows.push({
          uid: s.id,
          circleId: q.id,
          evalLabel: q.evalLabel,
          date: q.date,
          section,
          studentName: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.email || s.id,
          attempt,
        });
      });
    });
  return rows.sort((a, b) => b.date.localeCompare(a.date) || a.section.localeCompare(b.section) || a.studentName.localeCompare(b.studentName));
};

// Students waiting to be let in right now. A narrow query, since an open admin
// page asks this about once a minute.
export const fetchReadyRequests = async () => {
  const snap = await getDocs(query(collection(db, 'reassessment_attempts'), where('makeup.status', '==', 'requested')));
  return snap.docs
    .map((d) => ({ ...d.data(), id: d.id }))
    .filter((a) => makeupState(a) === 'requested')
    .map((a) => ({ uid: a.uid, circleId: a.circleId, evalLabel: a.evalLabel, section: a.section, studentName: a.studentName, attempt: a }))
    .sort((a, b) => (a.attempt.makeup.requestedAt || '').localeCompare(b.attempt.makeup.requestedAt || ''));
};

// Each write returns the attempt as it now stands, so the screen can update
// without another read.
const save = async (uid, circleId, attempt, data) => {
  await setDoc(doc(db, 'reassessment_attempts', `${uid}__${circleId}`), { uid, circleId, ...data }, { merge: true });
  return { ...attempt, ...data, makeup: { ...attempt?.makeup, ...data.makeup } };
};

export const requestMakeup = (uid, student, row, note) =>
  save(uid, row.circleId, row.attempt, {
    course: student.course,
    section: sectionKey(student.section),
    studentName: `${student.firstName || ''} ${student.lastName || ''}`.trim() || student.email || 'Student',
    evalLabel: row.evalLabel,
    makeup: { status: 'requested', note: note.trim(), requestedAt: new Date().toISOString() },
  });

export const openMakeup = async (row) => {
  await grantReassessmentOverride(row.uid, row.circleId, MAKEUP_START_MINUTES);
  const openUntil = new Date(Date.now() + MAKEUP_START_MINUTES * 60000).toISOString();
  const attempt = await save(row.uid, row.circleId, row.attempt, { makeup: { status: 'opened' } });
  return { ...attempt, override: { openUntil } };
};

export const excuseMakeup = (row) => save(row.uid, row.circleId, row.attempt, { makeup: { status: 'excused' } });
export const undoExcuse = (row) => save(row.uid, row.circleId, row.attempt, { makeup: { status: null } });

export const quizDateLabel = (date) =>
  date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) : '';
export const timeLabel = (iso) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
// Just the time today; the date too for an older one.
export const sentLabel = (iso) =>
  todayKey(new Date(iso)) === todayKey(new Date())
    ? timeLabel(iso)
    : new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
