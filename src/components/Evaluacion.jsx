import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { isImageUrl } from '../utils/isImageUrl';
import useExamBoard from './evaluacion/useExamBoard';
import FlightRow from './evaluacion/FlightRow';
import BoardingPass from './evaluacion/BoardingPass';
import ExamCalendar from './evaluacion/ExamCalendar';
import OralResults from './evaluacion/OralResults';
import MiNotaLink from './notas/MiNotaLink';
import { BOARD_CSS } from './evaluacion/boardStyles';

// Under this, the card offers Recuperación next to the score.
const RETAKE_BELOW = 80;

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

const headerButton = 'text-xs font-black uppercase tracking-widest text-white bg-black/40 hover:bg-black/60 px-3 py-2 rounded-lg transition-colors';

// The Evaluación card, as an airport departures board: each exam is a flight,
// and today's exam on the site has a boarding pass whose button lights up when
// the exam opens. `ciclo` is the A/B day whose dates apply (null shows both).
// `sections` = the teacher's classes in this course, [{ id, cycle }], used when
// they aren't previewing one of them.
export default function Evaluacion({ evals = [], liveDia, course, cal = [], section, sections = [], ciclo = null, uid, isAdmin = false, passenger = '', tasks = [], progress }) {
  const [searchParams] = useSearchParams();
  // A link from Schoology can open the calendar directly: /?calendario=1
  const [isCalendarOpen, setIsCalendarOpen] = useState(() => searchParams.get('calendario') === '1');
  const [asStudent, setAsStudent] = useState(false);
  const teacher = isAdmin && !asStudent;
  const only = isAdmin && !ciclo && sections.length === 1 ? sections[0] : null; // a course with one class
  const mySection = ciclo || !isAdmin ? section : only?.id;
  const myCiclo = ciclo || only?.cycle || null;
  const mySections = isAdmin && !myCiclo ? sections.map((s) => s.id) : [mySection].filter(Boolean);
  const board = useExamBoard({ evals, liveDia, course, cal, section: mySection, sections: mySections, ciclo: myCiclo, uid, isAdmin, tasks, progress });
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'evaluacion');
  const themeIcon = theme?.styles?.imageOverrides?.evaluacion;

  const { loadAllAttempts } = board;
  useEffect(() => {
    if (isCalendarOpen) loadAllAttempts();
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCalendarOpen]);

  const forCourse = isAdmin && course ? `course=${course}` : '';
  const studyHref = (flight) => (flight.circle ? `/practice-hub?circulo=${encodeURIComponent(flight.circle.id)}${forCourse && `&${forCourse}`}` : null);
  const pathHref = (row) => row.path && `/student-learning-path/${liveDia}?${forCourse && `${forCourse}&`}path=${row.path.pathId}`;
  const retakeHref = (attempt) => (attempt?.status === 'finished' && (attempt.score ?? 0) < RETAKE_BELOW ? `/recuperacion${course ? `?course=${course}` : ''}` : null);

  return (
    <section
      aria-label="Evaluación"
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-rose-600 via-pink-700 to-slate-900 p-4 sm:p-6 shadow-xl text-left"
      style={cardTheme.style}
    >
      <style>{BOARD_CSS}</style>
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />

      <div className="relative flex flex-wrap justify-between items-center gap-3 mb-4">
        <h3 className="m-0! font-black text-2xl text-white flex items-center gap-2.5" style={{ color: cardTheme.headingColor }}>
          <span className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-xl shrink-0 overflow-hidden">
            {isImageUrl(themeIcon) ? <img src={themeIcon} alt="" className="w-full h-full object-cover" /> : themeIcon || <EvaluacionIcon />}
          </span>
          Evaluación
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/recuperacion${course ? `?course=${course}` : ''}`} className={headerButton} title="Reflexiona y practica para repetir una evaluación">
            Recuperación
          </Link>
          <Link to="/mis-examenes" className={headerButton} title="Los exámenes que ya hiciste en el sitio">
            Mis exámenes
          </Link>
          <MiNotaLink className={headerButton} title="Tu nota de la clase hasta ahora" />
          <button type="button" onClick={() => setIsCalendarOpen(true)} className={headerButton} title="Todas las evaluaciones y tus notas">
            Calendario
          </button>
          {isAdmin && (
            <button type="button" aria-pressed={asStudent} onClick={() => setAsStudent((v) => !v)} className={headerButton} title="Muestra la tarjeta sin tus herramientas. El estado de la ruta sale de tu propio progreso.">
              {asStudent ? 'Ver como profesor' : 'Ver como estudiante'}
            </button>
          )}
        </div>
      </div>

      {teacher && <OralResults flights={board.flights} sections={mySections} calendar={cal} today={board.today} onChange={board.reload} />}

      {board.passes.map((pass) => (
        <div key={pass.flight.key} className="relative mb-4">
          <BoardingPass
            flight={pass.flight}
            status={pass.status}
            gate={pass.gate || {}}
            attempt={pass.attempt}
            passenger={passenger}
            section={mySection || pass.flight.followUp?.section || (course === 's2' ? '1B' : '4B')}
            now={board.now}
            retakeHref={retakeHref(pass.attempt)}
          />
        </div>
      ))}

      <div className="flight-board relative rounded-xl px-4 py-3">
        <p className="flex items-center gap-2 pb-2 border-b border-white/10 text-sm font-black uppercase tracking-[0.18em] text-amber-200">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M2.5 19h19v2h-19zM22.070 9.640c-.21-.8-1.040-1.280-1.840-1.060L14.920 10l-6.900-6.430-1.930.51 4.140 7.170-4.970 1.330-1.970-1.540-1.450.39 2.590 4.490L21 11.490c.81-.23 1.280-1.050 1.070-1.850z" />
          </svg>
          Salidas
        </p>
        <ul className="list-none m-0 p-0 divide-y divide-white/10">
          {!board.rows.length && <li className="py-4 text-sm font-bold text-slate-300">No hay más evaluaciones programadas.</li>}
          {board.rows.map((row) => (
            <FlightRow
              key={row.flight.key}
              row={row}
              teacher={teacher}
              showBothDays={!myCiclo && !row.flight.followUp}
              showClass={mySections.length > 1}
              studyHref={studyHref(row.flight)}
              pathHref={pathHref(row)}
              onRehearse={board.rehearse}
              rehearsing={board.rehearsalKey === row.flight.key}
            />
          ))}
        </ul>
      </div>

      {isCalendarOpen && (
        <ExamCalendar
          flights={board.flights}
          attemptFor={board.attemptFor}
          courseTitle={course === 's2' ? 'Español II' : 'IB Español II'}
          showBothDays={!myCiclo}
          onClose={() => setIsCalendarOpen(false)}
        />
      )}
    </section>
  );
}
