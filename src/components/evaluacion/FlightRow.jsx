import { Link } from 'react-router-dom';
import SplitFlap from './SplitFlap';
import { STATUS_COLOR } from './boardStyles';
import { classesAwayText, longDate, shortDate } from '../../utils/examFlights';

const chip = 'inline-block rounded-lg px-3 py-1.5 text-xs font-black transition-colors';

// How ready this exam's questions are, for the teacher only.
const questionsReady = (flight) => {
  const saved = flight.config?.curatedQuestions?.length || 0;
  if (saved) return { ok: true, text: `✓ ${saved} preguntas listas` };
  if (flight.config) return { ok: false, text: '⚠ Sin preguntas' };
  return { ok: false, text: flight.circle ? '⚠ Sin configurar' : 'Sin examen en el sitio' };
};

export default function FlightRow({ flight, status, isAdmin, showBothDays, studyHref, pathHref, retakeHref, score, onRehearse, rehearsing }) {
  // Once the exam is open or done, studying for it isn't the next step.
  const readiness = studyHref ? flight.readiness : null;
  const ready = isAdmin && flight.when !== 'past' ? questionsReady(flight) : null;
  const upcomingDates = showBothDays && flight.dates.length ? flight.dates.filter((d) => d >= flight.date || flight.when === 'past') : [flight.date];
  const days = classesAwayText(flight.classesAway);
  const extras = studyHref || readiness || ready || retakeHref || score != null;
  return (
    <li className="py-3 first:pt-1 last:pb-1">
      <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[156px_1fr_auto] items-start gap-x-4 gap-y-2.5">
        <div className={`text-slate-200 text-sm font-bold leading-5 tabular-nums ${extras ? 'sm:row-span-2' : ''}`}>
          <span className="sr-only">{longDate(flight.date)}. </span>
          {upcomingDates.map((d) => (
            <span key={d} aria-hidden="true" className="block">{shortDate(d)}</span>
          ))}
          <span className="block text-xs font-normal text-slate-300">
            Día {flight.dia}
            {days && ` · ${days}`}
          </span>
        </div>
        <div className="flex col-span-2 sm:col-span-1 row-start-2 sm:row-start-1 sm:col-start-2 min-w-0">
          <SplitFlap text={flight.label} />
        </div>
        <div className={`flex items-center gap-2 justify-self-end ${STATUS_COLOR[status.key]}`}>
          {status.key === 'boarding' && <span className="flight-light flight-light-on" aria-hidden="true" />}
          <SplitFlap text={status.label} className="flap-status" />
        </div>
        {extras && (
          <div className="col-span-2 sm:col-start-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            {score != null && <span className="text-sm font-black text-sky-200">Tu nota: {Math.round(score)}%</span>}
            {retakeHref && (
              <Link to={retakeHref} className={`${chip} bg-white/10 hover:bg-white/20 text-white`}>Recuperación</Link>
            )}
            {studyHref && (
              <Link to={studyHref} className={`${chip} bg-amber-300 hover:bg-amber-200 text-slate-900`}>
                Estudiar<span className="sr-only"> para {flight.label}</span>
              </Link>
            )}
            {readiness && (
              <Link to={pathHref} className="group/ready flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold text-slate-200" title={readiness.title}>
                <span>¿Estoy listo?</span>
                <span className="flex gap-0.5" aria-hidden="true">
                  {Array.from({ length: readiness.total }, (_, i) => (
                    <span key={i} className={`h-3 rounded-sm ${readiness.total > 12 ? 'w-1' : 'w-2.5'} ${i < readiness.done ? 'bg-emerald-400' : 'bg-white/20'}`} />
                  ))}
                </span>
                <span className="group-hover/ready:underline">
                  {readiness.done === readiness.total ? '¡Ruta terminada!' : `${readiness.done} de ${readiness.total} pasos de tu ruta`}
                </span>
              </Link>
            )}
            {ready && (
              <div className="w-full flex flex-wrap items-center gap-2">
                <span className={`text-xs font-bold ${ready.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{ready.text}</span>
                {flight.circle && (
                  <Link to={`/admin-reassessment-config?circle=${encodeURIComponent(flight.circle.id)}`} className={`${chip} bg-white/10 hover:bg-white/20 text-white`}>
                    {ready.ok ? 'Revisar' : 'Preparar'}
                  </Link>
                )}
                {flight.config && (
                  <Link to={`/examen/${flight.circle.id}`} className={`${chip} bg-white/10 hover:bg-white/20 text-white`}>Probar</Link>
                )}
                {flight.config && onRehearse && (
                  <button type="button" title="Ver la tarjeta de embarque como la verán el día del examen" onClick={() => onRehearse(flight)} className={`${chip} bg-white/10 hover:bg-white/20 text-white`}>
                    {rehearsing ? 'Cerrar tarjeta' : 'Ver tarjeta'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
