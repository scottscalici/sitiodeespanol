import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, getCachedDoc, getCachedQuery } from '../../utils/firestoreCache';
import { fetchGateCircles } from '../../utils/evaluaciones';
import { fetchClassSchedule, fetchScheduleOverrideForDate, isQuizStartWindowOpen, mergeScheduleBlocks } from '../../utils/classSchedule';
import { FIRST_ON_SITE_QUIZ_DATE, fetchAttempt } from '../../utils/makeupQuizzes';
import { buildFlights, circleForFlight, flightStatus } from '../../utils/examFlights';
import { examReadiness } from '../../utils/examReadiness';

const UPCOMING_SHOWN = 3;
const ATTEMPT_CHECK_MS = 30000;
const SCHEDULE_CHECK_MS = 5 * 60000;
// A path still counts as study material for a few classes after it was due.
const PATH_GRACE_DIAS = 6;
const REHEARSAL_WAIT_MS = 10000;
const REHEARSAL_OPEN_MS = 3 * 60000;

const whileVisible = (run, ms) => {
  run();
  const timer = setInterval(() => document.visibilityState === 'visible' && run(), ms);
  return () => clearInterval(timer);
};

// Everything the Evaluación card shows. Reads are kept small on purpose: the
// clock ticks here in the browser, and only on the day of an exam that's on the
// site does it look again (at the student's own exam, and at the bell schedule).
export default function useExamBoard({ evals, liveDia, course, cal, section, ciclo, uid, isAdmin, tasks, progress }) {
  const [now, setNow] = useState(() => new Date());
  const [setup, setSetup] = useState({ course: null, circles: [], configs: {} });
  const [paths, setPaths] = useState([]);
  const [blocks, setBlocks] = useState(null);
  const [attempts, setAttempts] = useState({});
  const [rehearsal, setRehearsal] = useState(null); // an admin trying out exam day
  const today = now.toLocaleDateString('en-CA');

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchGateCircles(course), getCachedCollection('reassessment_configs')])
      .then(([circles, docs]) => {
        if (!cancelled) setSetup({ course, circles, configs: Object.fromEntries(docs.map((d) => [d.id, d])) });
      })
      .catch((err) => console.error('Error loading the exams on the site:', err));
    return () => {
      cancelled = true;
    };
  }, [course]);

  const flights = useMemo(() => {
    const ready = setup.course === course;
    return buildFlights({ evals, cal, ciclo, viewedDia: liveDia, today }).map((flight) => {
      const circle = ready ? circleForFlight(flight, setup.circles, setup.configs) : null;
      return { ...flight, circle, config: (circle && setup.configs[circle.id]) || null };
    });
  }, [evals, cal, ciclo, liveDia, today, setup, course]);

  const todays = flights.filter((f) => f.when === 'today');
  const upcoming = flights.filter((f) => f.when === 'future').slice(0, UPCOMING_SHOWN);
  const onSite = todays.find((f) => f.isRealToday && f.config) || null;
  const lastFlown = flights.filter((f) => f.when === 'past' && f.config && f.date >= FIRST_ON_SITE_QUIZ_DATE).at(-1) || null;

  // --- Today's exam: the bell schedule and the student's own attempt ---
  const examId = onSite?.circle.id || null;
  const lastId = lastFlown?.circle.id || null;
  const todaysAttempt = attempts[examId];
  const finished = todaysAttempt?.status === 'finished';
  useEffect(() => {
    if (!examId || !section) return undefined;
    return whileVisible(() => {
      Promise.all([fetchClassSchedule(), fetchScheduleOverrideForDate(today)]).then(([regular, exceptions]) =>
        setBlocks(mergeScheduleBlocks(regular, exceptions))
      );
    }, SCHEDULE_CHECK_MS);
  }, [examId, section, today]);
  useEffect(() => {
    if (!examId || !uid || isAdmin || finished) return undefined;
    return whileVisible(() => {
      fetchAttempt(uid, examId)
        .then((found) => setAttempts((all) => ({ ...all, [examId]: found })))
        .catch((err) => console.error("Error checking today's exam:", err));
    }, ATTEMPT_CHECK_MS);
  }, [examId, uid, isAdmin, finished]);
  useEffect(() => {
    if (!lastId || !uid || isAdmin) return;
    fetchAttempt(uid, lastId)
      .then((found) => setAttempts((all) => ({ ...all, [lastId]: found })))
      .catch((err) => console.error('Error loading the last exam:', err));
  }, [lastId, uid, isAdmin]);

  // Every exam this student took here, only read when they open the calendar.
  const loadAllAttempts = () => {
    if (!uid || isAdmin) return;
    getCachedQuery(`exam_attempts_${uid}`, async () => {
      const snap = await getDocs(query(collection(db, 'reassessment_attempts'), where('uid', '==', uid)));
      return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    })
      .then((docs) => setAttempts((all) => ({ ...Object.fromEntries(docs.map((d) => [d.circleId, d])), ...all })))
      .catch((err) => console.error('Error loading past exams:', err));
  };
  const attemptFor = (flight) => (flight.circle && attempts[flight.circle.id]) || null;

  const gateFor = (flight) => {
    if (rehearsal?.key === flight.key) {
      return { open: now >= rehearsal.opensAt && now <= rehearsal.closesAt, reason: now < rehearsal.opensAt ? 'not_yet' : 'closed', opensAt: rehearsal.opensAt, closesAt: rehearsal.closesAt };
    }
    if (!onSite || flight.key !== onSite.key) return null;
    const openUntil = attemptFor(flight)?.override?.openUntil;
    const regular = blocks ? isQuizStartWindowOpen(section, blocks, cal.find((c) => c.fecha === today)?.ciclo || null, now) : null;
    if (openUntil && now < new Date(openUntil)) return { opensAt: regular?.opensAt, open: true, special: true, closesAt: new Date(openUntil) };
    return regular;
  };
  const withStatus = (flight) => {
    const gate = gateFor(flight);
    const attempt = attemptFor(flight);
    const seen = rehearsal?.key === flight.key ? { ...flight, when: 'today' } : flight;
    return { flight, gate, attempt, status: flightStatus(seen, { attempt, gate }) };
  };

  // --- "¿Estoy listo?": the student's progress on what each exam covers ---
  const pathIds = (tasks || [])
    .filter((t) => t.tipo === 'Dominio' && t.path_id && Number(t.day_assigned) <= Number(liveDia) && Number(t.day_due) >= Number(liveDia) - PATH_GRACE_DIAS)
    .map((t) => t.path_id);
  const pathKey = [...new Set(pathIds)].sort().join('|');
  useEffect(() => {
    let cancelled = false;
    const ids = pathKey ? pathKey.split('|') : [];
    Promise.all(ids.map((pathId) => getCachedDoc('learning_paths', pathId).then((path) => ({ pathId, path }))))
      .then((found) => {
        if (!cancelled) setPaths(found);
      })
      .catch((err) => console.error('Error loading paths for the exams:', err));
    return () => {
      cancelled = true;
    };
  }, [pathKey]);
  const withReadiness = (flight) => ({ ...flight, readiness: flight.circle ? examReadiness(flight.circle.segment, paths, progress) : null });

  // Every second while something is counting down, otherwise just now and then
  // so a page left open notices the next day.
  const current = onSite && withStatus(onSite);
  const counting = Boolean(rehearsal) || (current?.gate && !finished && ['not_yet', null].includes(current.gate.reason ?? null));
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), counting ? 1000 : 60000);
    return () => clearInterval(timer);
  }, [counting]);

  const rehearse = (flight) => {
    const start = new Date();
    setNow(start);
    setRehearsal(
      rehearsal?.key === flight.key
        ? null
        : { key: flight.key, opensAt: new Date(start.getTime() + REHEARSAL_WAIT_MS), closesAt: new Date(start.getTime() + REHEARSAL_WAIT_MS + REHEARSAL_OPEN_MS) }
    );
  };

  const rows = [...todays, ...upcoming].map(withReadiness).map(withStatus);
  const landed = lastFlown ? withStatus(lastFlown) : null;
  const passRow = rows.find((r) => r.gate?.opensAt || r.gate?.open || (r.flight.key === onSite?.key && ['landed', 'flying'].includes(r.status.key))) || null;
  return {
    now,
    flights,
    rows,
    landed: landed?.status.key === 'landed' ? landed : null,
    passRow: rehearsal ? rows.find((r) => r.flight.key === rehearsal.key) || null : passRow,
    noExamToday: todays.length === 0,
    rehearsalKey: rehearsal?.key || null,
    rehearse,
    attemptFor,
    loadAllAttempts,
  };
}
