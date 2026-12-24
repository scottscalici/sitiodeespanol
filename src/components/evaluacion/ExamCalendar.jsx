import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { STATUS_COLOR } from './boardStyles';
import { KindTag } from './FlightRow';
import { flightStatus, longDate } from '../../utils/examFlights';

function Row({ flight, attempt, showBothDays }) {
  const status = flightStatus(flight, { attempt });
  const dates = showBothDays && flight.dates.length ? flight.dates : [flight.date];
  return (
    <li className={`flex items-center gap-4 py-3 ${flight.when === 'today' ? 'bg-white/10 -mx-3 px-3 rounded-lg' : ''}`}>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-black text-white flex flex-wrap items-center gap-2">
          {flight.label} <KindTag flight={flight} />
        </p>
        <p className="text-xs text-slate-300">
          {dates.map(longDate).join(' y ')} · Día {flight.dia}
        </p>
      </div>
      {status && (
        <span className={`shrink-0 text-xs font-black uppercase tracking-wide text-right ${STATUS_COLOR[status.key]}`}>
          {status.label}
          {status.key === 'landed' && <span className="block text-sm">{Math.round(attempt.score ?? 0)}%</span>}
        </span>
      )}
    </li>
  );
}

// Every evaluación of the year. `attemptFor(flight)` is the student's own exam
// on the site, if there is one: a past evaluación is only marked done when it is.
export default function ExamCalendar({ flights, attemptFor, courseTitle, showBothDays, onClose }) {
  const [showPast, setShowPast] = useState(false);
  const coming = flights.filter((f) => f.when !== 'past');
  const past = flights.filter((f) => f.when === 'past').reverse();

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const list = (rows) => (
    <ul className="list-none m-0 p-0 divide-y divide-white/10">
      {rows.map((f) => (
        <Row key={f.key} flight={f} attempt={attemptFor(f)} showBothDays={showBothDays} />
      ))}
    </ul>
  );
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="exam-calendar-title" className="flight-board rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden text-left">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div>
            <h2 id="exam-calendar-title" className="m-0! text-lg! font-black! text-white! tracking-normal!">Calendario de evaluaciones</h2>
            <p className="text-xs font-bold text-amber-200">{courseTitle}</p>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Cerrar" className="w-10 h-10 rounded-lg text-2xl font-bold leading-none text-slate-300 hover:text-white hover:bg-white/10">×</button>
        </div>
        <div className="px-6 py-3 overflow-y-auto">
          {coming.length ? list(coming) : <p className="py-6 text-center text-sm font-bold text-slate-300">No hay más evaluaciones programadas.</p>}
          {past.length > 0 && (
            <div className="border-t border-white/10 mt-2 pt-2">
              <button type="button" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)} className="w-full flex justify-between py-2 text-xs font-black uppercase tracking-wide text-slate-300 hover:text-white">
                <span>Anteriores ({past.length})</span>
                <span aria-hidden="true">{showPast ? '▲' : '▼'}</span>
              </button>
              {showPast && list(past)}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
