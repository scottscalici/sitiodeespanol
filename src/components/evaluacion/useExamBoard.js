import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, getCachedDoc, getCachedQuery } from '../../utils/firestoreCache';
import { fetchGateCircles } from '../../utils/evaluaciones';
import { fetchClassSchedule, fetchScheduleOverrideForDate, isQuizStartWindowOpen, mergeScheduleBlocks } from '../../utils/classSchedule';
import { fetchAttempt } from '../../utils/makeupQuizzes';
import { fetchClassRecord, fetchClassRecords, isMatchingQuiz, isOralQuiz, isVocabQuiz, sectionKey, windowAfter, writtenMeeting } from '../../utils/classQuizzes';
import { buildFlights, circleForFlight, flightStatus } from '../../utils/examFlights';
import { guessPath } from '../../utils/examPath';
import { checkpointsOf, pathStatus, vocabCheckpoints } from '../../utils/pathStatus';

const UPCOMING_SHOWN = 2;
const ATTEMPT_CHECK_MS = 30000;
const ORAL_CHECK_MS = 2 * 60000;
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
const byId = (docs) => Object.fromEntries(docs.map((d) => [d.id, d]));

// Everything the Evaluación card shows. Reads are kept small on purpose: the
// clock ticks here in the browser, and only on the day of an exam that's on the
// site does it look again (at the student's own exams, and at the bell
// schedule), or, on the day of an oral one, at whether the class passed.
//
// `sections` = the classes being looked at: the student's own, or the teacher's
// classes in this course.
export default function useExamBoard({ evals, liveDia, course, cal, section, sections, ciclo, uid, isAdmin, tasks, progress }) {
  const [now, setNow] = useState(() => new Date());
  const [setup, setSetup] = useState({ course: null, circles: [], configs: {} });
  const [records, setRecords] = useState([]);
  const [paths, setPaths] = useState({});
  const [blocks, setBlocks] = useState(null);
  const [attempts, setAttempts] = useState({});
  const [rehearsal, setRehearsal] = useState(null); // an admin trying out exam day
  const today = now.toLocaleDateString('en-CA');

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchGateCircles(course), getCachedCollection('reassessment_configs'), fetchClassRecords(isAdmin ? null : section)])
      .then(([circles, docs, found]) => {
        if (cancelled) return;
        setSetup({ course, circles, configs: byId(docs) });
        setRecords(found);
      })
      .catch((err) => console.error('Error loading the exams on the site:', err));
    return () => {
      cancelled = true;
    };
  }, [course, section, isAdmin]);

  const sectionList = sections.map(sectionKey).join('|');
  const flights = useMemo(() => {
    const ready = setup.course === course;
    const shown = sectionList.split('|').filter(Boolean);
    const mine = ready ? records.filter((r) => r.course === course && shown.includes(sectionKey(r.section))) : [];
    const followUps = mine.flatMap((record) => {
      const meeting = writtenMeeting(record, cal);
      return meeting ? [{ record, date: meeting.fecha, dia: meeting.dia }] : [];
    });
    const labels = new Set(evals.map((e) => (e.label || '').trim()));
    return buildFlights({ evals, followUps, cal, ciclo, viewedDia: liveDia, today }).map((flight) => {
      const circle = ready ? circleForFlight(flight, setup.circles, setup.configs, labels) : null;
      const config = (circle && setup.configs[circle.id]) || null;
      const results = circle && !flight.followUp ? mine.filter((r) => r.circleId === circle.id) : [];
      const oral = !flight.followUp && (results.length > 0 || (ready && isOralQuiz({ course, label: flight.label, config, date: flight.dates[0] })));
      return {
        ...flight,
        circle,
        config,
        results,
        oral,
        matching: !oral && isMatchingQuiz(flight.label, config),
        // Every class shown moved on to the written quiz, which has its own row.
        replaced: oral && results.length > 0 && results.length === shown.length && results.every((r) => r.result === 'written'),
      };
    });
  }, [evals, cal, ciclo, liveDia, today, setup, course, records, sectionList]);

  const todays = flights.filter((f) => f.when === 'today' && !f.replaced);
  const upcoming = flights.filter((f) => f.when === 'future' && !f.replaced).slice(0, UPCOMING_SHOWN);
  // In the order they are taken (buildFlights puts a follow-up first).
  const onSite = todays.filter((f) => f.isRealToday && f.config && !f.oral);
  const oralToday = todays.filter((f) => f.isRealToday && f.oral && f.circle);

  // --- Today's exams: the bell schedule, the student's own attempts, and
  // whether the class passed an oral one ---
  const examIds = onSite.map((f) => f.circle.id).join('|');
  const pendingIds = onSite.filter((f) => attempts[f.circle.id]?.status !== 'finished').map((f) => f.circle.id).join('|');
  const undecidedIds = oralToday.filter((f) => !f.results.length).map((f) => f.circle.id).join('|');
  const passedIds = oralToday.filter((f) => f.results.some((r) => r.result === 'passed')).map((f) => f.circle.id).join('|');
  useEffect(() => {
    if (!section || !examIds) return undefined;
    return whileVisible(() => {
      Promise.all([fetchClassSchedule(), fetchScheduleOverrideForDate(today)]).then(([regular, exceptions]) =>
        setBlocks(mergeScheduleBlocks(regular, exceptions))
      );
    }, SCHEDULE_CHECK_MS);
  }, [examIds, section, today]);
  const checkAttempts = (ids) =>
    ids.split('|').forEach((id) =>
      fetchAttempt(uid, id)
        .then((found) => setAttempts((all) => ({ ...all, [id]: found })))
        .catch((err) => console.error("Error checking today's exam:", err))
    );
  useEffect(() => {
    if (!pendingIds || !uid || isAdmin) return undefined;
    return whileVisible(() => checkAttempts(pendingIds), ATTEMPT_CHECK_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingIds, uid, isAdmin]);
  useEffect(() => {
    if (passedIds && uid && !isAdmin) checkAttempts(passedIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passedIds, uid, isAdmin]);
  useEffect(() => {
    if (!undecidedIds || !section || isAdmin) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      undecidedIds.split('|').forEach((id) =>
        fetchClassRecord(id, section)
          .then((found) => found && setRecords((all) => [...all.filter((r) => r.id !== found.id), found]))
          .catch((err) => console.error('Error checking the oral quiz:', err))
      );
    }, ORAL_CHECK_MS);
    return () => clearInterval(timer);
  }, [undecidedIds, section, isAdmin]);

  // Every exam this student took here, only read when they open the calendar.
  const loadAllAttempts = () => {
    if (!uid || isAdmin) return;
    getCachedQuery(`exam_attempts_${uid}`, () => getDocs(query(collection(db, 'reassessment_attempts'), where('uid', '==', uid))))
      .then((docs) => setAttempts((all) => ({ ...Object.fromEntries(docs.map((d) => [d.circleId, d])), ...all })))
      .catch((err) => console.error('Error loading past exams:', err));
  };
  // An oral quiz and the written one after it share one score, so each only
  // shows the kind it is.
  const attemptFor = (flight) => {
    const found = (flight.circle && attempts[flight.circle.id]) || null;
    return found?.status && Boolean(found.oral) !== flight.oral ? null : found;
  };

  const gateFor = (flight) => {
    if (rehearsal?.key === flight.key) {
      return { open: now >= rehearsal.opensAt && now <= rehearsal.closesAt, reason: now < rehearsal.opensAt ? 'not_yet' : 'closed', opensAt: rehearsal.opensAt, closesAt: rehearsal.closesAt };
    }
    const place = onSite.findIndex((f) => f.key === flight.key);
    if (place < 0) return null;
    const openUntil = attemptFor(flight)?.override?.openUntil;
    const start = blocks ? isQuizStartWindowOpen(section, blocks, cal.find((c) => c.fecha === today)?.ciclo || null, now) : null;
    if (openUntil && now < new Date(openUntil)) return { opensAt: start?.opensAt, open: true, special: true, closesAt: new Date(openUntil) };
    const before = onSite[place - 1];
    return start && windowAfter(start, before && { label: before.label, attempt: attempts[before.circle.id] }, now);
  };

  // --- Each exam's Learning Path ---
  // The one the teacher chose, or else the assigned one that teaches the same.
  const assigned = [...new Set((tasks || []).filter((t) => t.tipo === 'Dominio' && t.path_id && Number(t.day_assigned) <= Number(liveDia)).map((t) => t.path_id))];
  const recent = [
    ...new Set((tasks || []).filter((t) => assigned.includes(t.path_id) && Number(t.day_assigned) <= Number(liveDia) && Number(t.day_due) >= Number(liveDia) - PATH_GRACE_DIAS).map((t) => t.path_id)),
  ];
  const chosenFor = (flight) => (assigned.includes(flight.config?.path?.pathId) ? flight.config.path.pathId : null);
  const shownFlights = [...todays, ...upcoming];
  const needsGuess = shownFlights.some((f) => f.circle && !f.config?.path?.pathId);
  const pathKey = [...new Set([...shownFlights.map(chosenFor).filter(Boolean), ...(needsGuess ? recent : [])])].sort().join('|');
  useEffect(() => {
    if (!pathKey) return undefined;
    let cancelled = false;
    Promise.all(pathKey.split('|').map((id) => getCachedDoc('learning_paths', id).then((path) => [id, path])))
      .then((found) => {
        if (!cancelled) setPaths((all) => ({ ...all, ...Object.fromEntries(found) }));
      })
      .catch((err) => console.error('Error loading paths for the exams:', err));
    return () => {
      cancelled = true;
    };
  }, [pathKey]);
  // The goals set for this quiz, or the automatic ones of a vocab quiz.
  const goalsFor = (flight, path) => {
    if (checkpointsOf(flight.config, path).length) return flight.config;
    if (!isVocabQuiz(flight.label, flight.config)) return null;
    const quizzes = flights.filter((f) => f.circle && !f.followUp && Number(f.dia) <= Number(flight.circle.evalDia) && isVocabQuiz(f.label, f.config));
    return { path: { checkpoints: vocabCheckpoints(quizzes.map((f) => ({ dia: f.dia, segment: f.circle.segment })), path) } };
  };
  const withPath = (flight) => {
    if (!flight.circle) return { path: null, pace: null };
    const chosen = chosenFor(flight);
    const guessed = flight.config?.path?.pathId ? null : guessPath(flight.circle.segment, recent.filter((id) => paths[id]).map((pathId) => ({ pathId, path: paths[pathId] })));
    const pathId = chosen || guessed?.pathId;
    const path = paths[pathId];
    if (!path) return { path: null, pace: null };
    return {
      path: { pathId, title: path.title || '' },
      pace: flight.when === 'future' ? pathStatus({ config: goalsFor(flight, path), path, node: progress?.[pathId], calendar: cal, section, today }) : null,
    };
  };

  const rowFor = (flight) => {
    const gate = gateFor(flight);
    const attempt = attemptFor(flight);
    const seen = rehearsal?.key === flight.key ? { ...flight, when: 'today' } : flight;
    return { flight, gate, attempt, status: flightStatus(seen, { attempt, gate }), ...withPath(flight) };
  };
  const rows = shownFlights.map(rowFor);
  const passes = rows.filter((r) =>
    rehearsal ? r.flight.key === rehearsal.key : r.gate?.opensAt || r.gate?.open || (onSite.some((f) => f.key === r.flight.key) && ['landed', 'flying'].includes(r.status?.key))
  );

  // Every second while something is counting down, otherwise just now and then
  // so a page left open notices the next day.
  const counting = Boolean(rehearsal) || passes.some((r) => !['landed', 'flying'].includes(r.status?.key) && r.gate && (r.gate.open || r.gate.reason === 'not_yet'));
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

  return {
    now,
    today,
    flights,
    rows,
    passes,
    rehearsalKey: rehearsal?.key || null,
    rehearse,
    attemptFor,
    loadAllAttempts,
    records,
    // After the teacher answers for an oral quiz: read the results and the
    // questions again.
    reload: () =>
      Promise.all([fetchClassRecords(isAdmin ? null : section), getCachedCollection('reassessment_configs')]).then(([found, docs]) => {
        setRecords(found);
        setSetup((s) => ({ ...s, configs: byId(docs) }));
      }),
  };
}
