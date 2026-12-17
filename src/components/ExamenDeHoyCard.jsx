import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedCollection } from '../utils/firestoreCache';
import { fetchGateCircles } from '../utils/evaluaciones';
import {
  fetchClassSchedule,
  fetchScheduleOverrideForDate,
  mergeScheduleBlocks,
  isReassessmentWindowOpen,
} from '../utils/classSchedule';

// The student-facing discovery point for the new on-site quiz (see
// ReassessmentEngine.jsx's `requireGatePass` + the `/examen/:circleId`
// route). Plain, not a novelty-object redesign like the other Dashboard
// daily-plan cards — this only shows at all when there's actually a quiz
// scheduled for today AND it's been given a reassessment_configs doc (an
// evalDia with no config yet isn't ready to be taken), same two gates
// `/examen/:circleId` itself checks. Reuses the exact same class-block
// window logic (config/class_schedule + any day-specific override) the
// quiz page enforces, so "Comenzar" only appears once it would actually
// work — no dead-end click into a window_closed screen.
export default function ExamenDeHoyCard({ course, liveDia, section }) {
  const [circle, setCircle] = useState(null);
  const [windowInfo, setWindowInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!course || !liveDia) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [circles, configs] = await Promise.all([
          fetchGateCircles(course),
          getCachedCollection('reassessment_configs'),
        ]);
        const configuredIds = new Set(configs.map((c) => c.id));
        const todaysCircle = circles.find(
          (c) => Number(c.evalDia) === Number(liveDia) && configuredIds.has(c.id)
        );
        if (!todaysCircle) {
          if (!cancelled) {
            setCircle(null);
            setLoading(false);
          }
          return;
        }

        const todayStr = new Date().toLocaleDateString('en-CA');
        const [calSnap, scheduleBlocks, overrideBlocks] = await Promise.all([
          getDoc(doc(db, 'config', 'academic_year_2026_2027')),
          fetchClassSchedule(),
          fetchScheduleOverrideForDate(todayStr),
        ]);
        const calendarArray = calSnap.exists() ? calSnap.data().map || [] : [];
        const todaysCiclo = calendarArray.find((c) => c.fecha === todayStr)?.ciclo || null;
        const effectiveBlocks = mergeScheduleBlocks(scheduleBlocks, overrideBlocks);
        const windowResult = isReassessmentWindowOpen(section, effectiveBlocks, todaysCiclo);

        if (!cancelled) {
          setCircle(todaysCircle);
          setWindowInfo(windowResult);
          setLoading(false);
        }
      } catch (err) {
        console.error('Error loading examen de hoy:', err);
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [course, liveDia, section]);

  if (loading || !circle) return null;

  return (
    <div className="bg-white border border-violet-200 rounded-2xl p-5 shadow-sm">
      <p className="text-xs font-black text-violet-600 uppercase tracking-widest mb-1">📝 Examen de Hoy</p>
      <p className="font-bold text-slate-800 mb-3">{circle.evalLabel}</p>
      {windowInfo?.open ? (
        <Link
          to={`/examen/${circle.id}`}
          className="inline-block bg-violet-600 hover:bg-violet-500 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl transition-colors"
        >
          Comenzar →
        </Link>
      ) : (
        <p className="text-xs text-slate-400 font-bold">
          Disponible durante tu clase de hoy
          {windowInfo?.block ? ` (${windowInfo.block.start}–${windowInfo.block.end})` : ''}.
        </p>
      )}
    </div>
  );
}
