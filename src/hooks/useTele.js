import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { computeLessonPlanDay, useRawLessonPlanData } from './useLessonPlanData';
import { fetchClassRecords, sectionQuizzes } from '../utils/classQuizzes';
import { fetchGateCircles } from '../utils/evaluaciones';
import { getCachedCollection, getCachedDoc } from '../utils/firestoreCache';
import { agendaOf, aheadOf, dateOf, planOf, sessionAt, withPlan } from '../utils/tele';

const NO_QUIZZES = [];
const byId = (docs) => Object.fromEntries(docs.map((d) => [d.id, d]));
const withLimits = (quizzes, configs) => quizzes.map((q) => ({ ...q, minutes: (configs[q.circle.id]?.timeLimitSeconds || 0) / 60 }));
const planRef = (session) => doc(db, 'lesson_plan_notes', `${session.course}_d${session.dia}`);

// The class on screen and its plan. `t` is the screen's clock.
export default function useTele(t) {
  const [times, setTimes] = useState(null); // the calendar and the bell schedule
  const [changed, setChanged] = useState({}); // date -> that day's own bell schedule
  const [failed, setFailed] = useState(false);
  const today = dateOf(t);

  useEffect(() => {
    Promise.all([getCachedDoc('config', 'academic_year_2026_2027'), getCachedDoc('config', 'class_schedule')])
      .then(([year, schedule]) => setTimes({ calendar: year?.map || [], blocks: schedule?.blocks || [] }))
      .catch((err) => {
        console.error('Error loading the class times:', err);
        setFailed(true);
      });
  }, []);
  useEffect(() => {
    getCachedDoc('schedule_overrides', today)
      .then((day) => setChanged((old) => ({ ...old, [today]: day?.blocks || [] })))
      .catch(() => setChanged((old) => ({ ...old, [today]: [] })));
  }, [today]);

  const ready = times && changed[today];
  const found = ready ? sessionAt(t, { ...times, changed: changed[today] }) : null;
  const id = found?.id;
  // The same object until the class changes, so nothing below works again every second.
  const session = useMemo(() => found, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const { raw } = useRawLessonPlanData(session?.date, { games: false });
  const [exams, setExams] = useState({}); // class id -> its quizzes, all year
  const [plans, setPlans] = useState({}); // class id -> what the teacher changed
  useEffect(() => {
    if (!session) return;
    Promise.all([fetchGateCircles(session.course), getCachedCollection('reassessment_configs'), fetchClassRecords(session.section)])
      .then(([circles, configs, records]) => setExams((old) => ({ ...old, [session.id]: withLimits(sectionQuizzes(session.section, { circles, configs: byId(configs), records, calendar: times.calendar }), byId(configs)) })))
      .catch((err) => {
        console.error('Error loading the quizzes:', err);
        setExams((old) => ({ ...old, [session.id]: NO_QUIZZES }));
      });
    getDoc(planRef(session))
      .then((snap) => setPlans((old) => ({ ...old, [session.id]: snap.data()?.tele || null })))
      .catch(() => setPlans((old) => ({ ...old, [session.id]: null })));
  }, [session, times]);

  const quizzes = session && exams[session.id];
  const plan = session ? plans[session.id] : undefined;
  const usual = useMemo(() => {
    if (!session || !raw || !quizzes) return null;
    const view = computeLessonPlanDay(raw, session.course, session.dia);
    const onSite = quizzes.filter((q) => q.dates.includes(session.date)).map((q) => ({ label: q.circle.evalLabel, oral: q.oral, minutes: q.minutes }));
    const known = new Set(quizzes.map((q) => q.circle.evalLabel));
    return agendaOf(view, session, [...onSite, ...view.evaluacion.filter((e) => !known.has(e.label)).map((e) => ({ label: e.label, oral: false }))]);
  }, [session, raw, quizzes]);
  const items = useMemo(() => (usual && plan !== undefined ? withPlan(usual, plan) : null), [usual, plan]);
  const ahead = useMemo(
    () => (session && raw && quizzes ? aheadOf(session, { calendar: times.calendar, tareas: raw.tareas[session.course], quizzes }) : null),
    [session, raw, quizzes, times]
  );

  const setItems = (next) => setPlans((old) => ({ ...old, [session.id]: next && planOf(next) }));
  const save = () => setDoc(planRef(session), { course: session.course, dia: session.dia, tele: plan, updatedAt: new Date().toISOString() }, { merge: true });

  return { times, session, items, ahead, setItems, save, failed, none: Boolean(ready && !session) };
}
