import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { isImageUrl } from '../utils/isImageUrl';
import { getCachedCollection } from '../utils/firestoreCache';
import { fetchGateCircles } from '../utils/evaluaciones';
import {
  fetchClassSchedule,
  fetchScheduleOverrideForDate,
  mergeScheduleBlocks,
  isQuizStartWindowOpen,
} from '../utils/classSchedule';

// Default Evaluación badge icon — an exam sheet with a graded checkmark
// stamp, replacing the stock 📋 emoji fallback (which rendered
// inconsistently across platforms). A themed icon override still takes
// priority over this; it's only the default when none is set.
const EvaluacionIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 2h7l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    <path d="M13 2v5h5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    <line x1="7" y1="12" x2="14" y2="12" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    <line x1="7" y1="15.3" x2="12" y2="15.3" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
    <circle cx="17" cy="18" r="4.3" fill="#fff" />
    <path d="M15 18.1l1.3 1.3 2.6-2.8" fill="none" stroke="#9f1239" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Evaluacion = ({ evals = [], liveDia, course, cal = [], section, uid, isAdmin = false }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [searchParams] = useSearchParams();

  // The on-site quiz's own discovery point — merged into this card (not a
  // separate one) per Scott's own steer. Only ever looks at TODAY's own
  // eval (hasEvalToday below), never an archived/upcoming one. Re-checked
  // on an interval while mounted (not just once) since this is a
  // synchronized, whole-class start moment — a student shouldn't need to
  // refresh the page right at the start time for the button to appear.
  const [todaysQuizCircle, setTodaysQuizCircle] = useState(null);
  const [quizWindowInfo, setQuizWindowInfo] = useState(null);
  const [quizOverrideUntil, setQuizOverrideUntil] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const checkQuiz = async () => {
      if (!course || !liveDia || (!section && !isAdmin)) {
        setTodaysQuizCircle(null);
        setQuizWindowInfo(null);
        setQuizOverrideUntil(null);
        return;
      }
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
            setTodaysQuizCircle(null);
            setQuizWindowInfo(null);
            setQuizOverrideUntil(null);
          }
          return;
        }
        // An admin gets a practice-run link instead, whatever the day or time.
        if (isAdmin) {
          if (!cancelled) setTodaysQuizCircle(todaysCircle);
          return;
        }

        const todayStr = new Date().toLocaleDateString('en-CA');
        const [calSnap, scheduleBlocks, overrideBlocks, attemptSnap] = await Promise.all([
          getDoc(doc(db, 'config', 'academic_year_2026_2027')),
          fetchClassSchedule(),
          fetchScheduleOverrideForDate(todayStr),
          uid ? getDoc(doc(db, 'reassessment_attempts', `${uid}__${todaysCircle.id}`)) : Promise.resolve(null),
        ]);
        const calendarArray = calSnap.exists() ? calSnap.data().map || [] : [];
        const todaysCiclo = calendarArray.find((c) => c.fecha === todayStr)?.ciclo || null;
        const effectiveBlocks = mergeScheduleBlocks(scheduleBlocks, overrideBlocks);
        const windowResult = isQuizStartWindowOpen(section, effectiveBlocks, todaysCiclo);

        // A teacher's "🔓 Abrir Ahora" override (reassessment_attempts' own
        // `override.openUntil`, the same mechanism ReassessmentEngine.jsx
        // already honors once a student actually reaches the quiz) also
        // bypasses this narrow start window — never the schedule fields
        // themselves, so the window stays correct for everyone else.
        const override = attemptSnap?.exists() ? attemptSnap.data()?.override : null;
        const overrideOpen = !!override?.openUntil && new Date() < new Date(override.openUntil);

        if (!cancelled) {
          setTodaysQuizCircle(todaysCircle);
          setQuizWindowInfo(overrideOpen ? { ...windowResult, open: true } : windowResult);
          setQuizOverrideUntil(overrideOpen ? override.openUntil : null);
        }
      } catch (err) {
        console.error('Error checking today\'s quiz window:', err);
      }
    };
    checkQuiz();
    const interval = isAdmin ? null : setInterval(checkQuiz, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [course, liveDia, section, uid, isAdmin]);

  // Lets an external link (e.g. from Schoology) deep-link straight to this
  // modal instead of landing on the dashboard and requiring a manual click —
  // e.g. https://<site>/?calendario=1
  useEffect(() => {
    if (searchParams.get('calendario') === '1') setIsModalOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'evaluacion');

  // Find today's evaluation
  const todayEval = evals.find((e) => e.dia === liveDia);
  const hasEvalToday = todayEval && todayEval.label && todayEval.label !== 'Nada';

  // Filter out 'Nada' for the full calendar view
  const actualEvals = evals.filter((e) => e.label && e.label !== 'Nada');

  // The full-detail list stays short and current: anything upcoming plus
  // the last few classes back. Older entries move into a collapsed
  // "Archivadas" section at the bottom instead of pushing the modal into
  // an ever-growing scroll of stuff that's long since passed.
  const ARCHIVE_THRESHOLD_DIAS = 3;
  const recentEvals = actualEvals.filter((e) => e.dia >= liveDia - ARCHIVE_THRESHOLD_DIAS);
  const archivedEvals = actualEvals.filter((e) => e.dia < liveDia - ARCHIVE_THRESHOLD_DIAS);

  // Find the next 2 upcoming evaluations
  const upcomingEvals = actualEvals
    .filter((e) => e.dia > liveDia)
    .slice(0, 2);

  // Course Title mapping
  const courseTitle = course === 's2' ? 'Español II' : 'IB Español II';

  // Helper to determine the "time away" text (kept but made subtle)
  const getUpcomingText = (evalDia) => {
    const diff = evalDia - liveDia;
    if (diff === 1) return 'la próxima clase';
    if (diff === 2) return 'en 2 clases';
    return `en ${diff} clases`;
  };

  // Helper to match Día numbers to actual calendar dates for the modal
  const getDatesForDia = (diaNum) => {
    if (!cal || !Array.isArray(cal)) return '';
    const matchingDays = cal.filter(c => c.dia === diaNum && c.status === 'school');
    
    if (matchingDays.length === 0) return 'Fecha TBD';
    
    return matchingDays.map(d => {
      let formattedDate = d.fecha;
      if (d.fecha && d.fecha.includes('-')) {
        const parts = d.fecha.split('-');
        if (parts.length === 3) formattedDate = `${parseInt(parts[1])}/${parseInt(parts[2])}`; // Removes leading zeros
      }
      return `${formattedDate}${d.ciclo ? ` (${d.ciclo})` : ''}`;
    }).join(' & ');
  };

  return (
    <div
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-rose-600 via-pink-700 to-slate-900 p-6 shadow-xl"
      style={cardTheme.style}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
      <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* HEADER */}
      <div className="flex justify-between items-center mb-5">
        <h3 className="font-black text-2xl text-white flex items-center gap-2.5" style={{ color: cardTheme.headingColor }}>
          <span className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center text-xl shrink-0 overflow-hidden">
            {isImageUrl(theme?.styles?.imageOverrides?.evaluacion) ? (
              <img src={theme.styles.imageOverrides.evaluacion} alt="" className="w-full h-full object-cover" />
            ) : theme?.styles?.imageOverrides?.evaluacion ? (
              theme.styles.imageOverrides.evaluacion
            ) : (
              <EvaluacionIcon />
            )}
          </span>
          Evaluación
        </h3>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to={`/recuperacion${course ? `?course=${course}` : ''}`}
            className="text-xs font-black uppercase tracking-widest text-white bg-white/15 hover:bg-white/25 px-3 py-2 rounded-lg transition-colors"
            title="Reflexiona y practica para repetir una evaluación"
          >
            Recuperación
          </Link>
          <button
            onClick={() => setIsModalOpen(true)}
            className="text-xs font-black uppercase tracking-widest text-white bg-white/15 hover:bg-white/25 px-3 py-2 rounded-lg transition-colors"
            title="Ver calendario completo"
          >
            Calendario
          </button>
        </div>
      </div>

      {/* TODAY'S EVALUATION */}
      <div className="mb-5">
        <span className="block text-xs font-black uppercase tracking-widest text-rose-200 mb-1">Hoy · Día {liveDia}</span>
        {hasEvalToday ? (
          <>
            <p className="text-white text-lg font-bold leading-tight" style={{ color: cardTheme.textColor }}>
              {todayEval.label}
            </p>
            {todaysQuizCircle && isAdmin && (
              <Link
                to={`/examen/${todaysQuizCircle.id}`}
                className="inline-block mt-3 bg-white/15 hover:bg-white/25 text-white font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl transition-colors"
              >
                👁️ Probar examen
              </Link>
            )}
            {todaysQuizCircle && !isAdmin && quizWindowInfo && (
              <div className="mt-3">
                {quizWindowInfo.open ? (
                  <>
                    <Link
                      to={`/examen/${todaysQuizCircle.id}`}
                      className="inline-block bg-white text-rose-700 hover:bg-rose-50 font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl transition-colors shadow"
                    >
                      📝 Comenzar Examen
                    </Link>
                    {quizOverrideUntil && (
                      <p className="text-rose-100 text-[11px] font-bold mt-1.5">
                        🔓 Tu profesor te abrió acceso especial hasta las{' '}
                        {new Date(quizOverrideUntil).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                  </>
                ) : quizWindowInfo.reason === 'not_yet' ? (
                  <p className="text-rose-100 text-xs font-bold">
                    📝 Examen empieza a las{' '}
                    {quizWindowInfo.opensAt?.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                ) : quizWindowInfo.reason === 'closed' ? (
                  <p className="text-rose-100/70 text-xs font-bold italic">
                    📝 Ya cerró la ventana para empezar el examen — avísale a tu profesor.
                  </p>
                ) : null}
              </div>
            )}
          </>
        ) : (
          <p className="text-rose-100/70 text-lg italic">
            Nada
          </p>
        )}
      </div>

      {/* UPCOMING EVALUATIONS */}
      {upcomingEvals.length > 0 && (
        <>
          <hr className="border-white/15 my-4" />
          <div>
            <h4 className="text-xs font-black text-rose-200 uppercase tracking-widest mb-2">
              Próximas Pruebas
            </h4>
            <div className="space-y-1.5">
              {upcomingEvals.map((upc, idx) => (
                <p key={idx} className="text-rose-50 text-sm">
                  <span className="font-black text-white">Día {upc.dia}:</span> {upc.label}
                  <span className="text-rose-200/70 italic text-xs ml-1.5">({getUpcomingText(upc.dia)})</span>
                </p>
              ))}
            </div>
          </div>
        </>
      )}

      {/* FULL CALENDAR MODAL (Unchanged) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[80vh] animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-slate-900 p-5 flex justify-between items-center">
              <div>
                <h2 className="text-white font-black uppercase tracking-widest text-lg">
                  Calendario de Evaluaciones
                </h2>
                <p className="text-indigo-400 font-bold text-xs uppercase tracking-widest mt-1">
                  {courseTitle}
                </p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-3xl font-bold leading-none p-2 -mr-2"
              >
                ×
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 space-y-3 bg-slate-50">
              {actualEvals.length === 0 ? (
                <p className="text-center text-slate-500 italic font-bold py-8">
                  No hay evaluaciones programadas.
                </p>
              ) : (
                <>
                  {recentEvals.length === 0 ? (
                    <p className="text-center text-slate-500 italic font-bold py-4">
                      Nada reciente — mira abajo en Archivadas.
                    </p>
                  ) : (
                    recentEvals.map((item, idx) => (
                      <EvalItemCard key={idx} item={item} liveDia={liveDia} datesStr={getDatesForDia(item.dia)} />
                    ))
                  )}

                  {archivedEvals.length > 0 && (
                    <div className="pt-2">
                      <button
                        onClick={() => setShowArchived((v) => !v)}
                        className="w-full flex items-center justify-between text-left text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 py-2"
                      >
                        <span>Archivadas ({archivedEvals.length})</span>
                        <span>{showArchived ? '▲' : '▼'}</span>
                      </button>
                      {showArchived && (
                        <div className="space-y-2 mt-1">
                          {archivedEvals.map((item, idx) => (
                            <EvalItemCard key={idx} item={item} liveDia={liveDia} datesStr={getDatesForDia(item.dia)} compact />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// One evaluation row in the Calendario modal — shared by the recent list
// (full-size, today highlighted) and the collapsed Archivadas list
// (`compact`: smaller padding/text, no "HOY" treatment since by definition
// nothing archived is today or upcoming).
const EvalItemCard = ({ item, liveDia, datesStr, compact = false }) => {
  const isPast = item.dia < liveDia;
  const isToday = item.dia === liveDia;

  return (
    <div
      className={`rounded-xl border flex items-center gap-4 transition-all ${compact ? 'p-2.5' : 'p-4'} ${
        isToday
          ? 'bg-rose-50 border-rose-200 shadow-md transform scale-[1.02]'
          : isPast
          ? 'bg-white border-slate-200 opacity-60'
          : 'bg-white border-slate-200 shadow-sm'
      }`}
    >
      <div
        className={`flex flex-col items-center justify-center min-w-[70px] px-2 py-2 rounded-lg shrink-0 ${
          isToday ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-500'
        }`}
      >
        <span className="text-[10px] font-black uppercase tracking-widest leading-none mb-1">Día {item.dia}</span>
        <span className="text-[9px] font-bold leading-none text-center opacity-80">{datesStr}</span>
      </div>
      <div>
        {isToday && (
          <span className="text-[9px] font-black uppercase tracking-widest text-rose-500 block mb-0.5">HOY</span>
        )}
        <p className={`font-bold text-sm ${isToday ? 'text-rose-900' : 'text-slate-700'}`}>{item.label}</p>
      </div>
      {isPast && !isToday && (
        <div className="ml-auto text-emerald-500 text-xl font-bold" title="Completado">
          ✓
        </div>
      )}
    </div>
  );
};

export default Evaluacion;