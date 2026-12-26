import { Link } from 'react-router-dom';
import SplitFlap from './SplitFlap';
import { STATUS_COLOR } from './boardStyles';
import { classesAwayText, longDate, shortDate } from '../../utils/examFlights';

const small = 'inline-block rounded-lg px-2.5 py-1 text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-colors';

// How the quiz is taken, when it isn't the usual typed one.
export function KindTag({ flight }) {
  const text = flight.oral ? 'Oral' : flight.matching ? 'Emparejar' : flight.followUp ? 'Escrito' : null;
  return text && <span className="shrink-0 rounded-md border border-sky-300/60 px-1.5 py-0.5 text-[11px] font-black leading-none text-sky-200">{text}</span>;
}

// How ready this exam is, for the teacher only.
const readyText = (flight) => {
  if (flight.oral) return flight.circle ? { ok: true, text: 'Sin preguntas: se hace en clase' } : { ok: false, text: '⚠ Sin círculo de práctica' };
  const saved = flight.config?.curatedQuestions?.length || 0;
  if (saved) return { ok: true, text: `✓ ${saved} preguntas listas${flight.config.curatedQuestionsB?.length ? ', versiones A y B' : ''}` };
  if (flight.config) return { ok: false, text: '⚠ Sin preguntas' };
  return { ok: false, text: flight.circle ? '⚠ Sin configurar' : 'Sin examen en el sitio' };
};

function TeacherTools({ flight, onRehearse, rehearsing }) {
  const ready = readyText(flight);
  const metas = flight.config?.path?.checkpoints?.length || 0;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`text-xs font-bold ${ready.ok ? 'text-emerald-300' : 'text-amber-300'}`}>{ready.text}</span>
      {flight.circle && (
        <Link to={`/admin-reassessment-config?circle=${encodeURIComponent(flight.circle.id)}`} className={small} title="Preguntas, oral o escrito, escribir o emparejar, y las metas de la ruta">
          {ready.ok ? 'Ajustes' : 'Preparar'}
          {metas > 0 && ` · ${metas} ${metas === 1 ? 'meta' : 'metas'}`}
        </Link>
      )}
      {flight.config && !flight.oral && (
        <>
          <Link to={`/examen/${flight.circle.id}`} className={small}>Probar</Link>
          <button type="button" title="Ver la tarjeta de embarque como la verán el día del examen" onClick={() => onRehearse(flight)} className={small}>
            {rehearsing ? 'Cerrar tarjeta' : 'Ver tarjeta'}
          </button>
        </>
      )}
    </div>
  );
}

// One exam: what it is, when it is, how the student is doing and what to
// practice. `status` is the exam's own state (today only); `pace` is the
// student's progress toward it.
export default function FlightRow({ row, teacher, showBothDays, showClass, studyHref, pathHref, onRehearse, rehearsing }) {
  const { flight, status, pace, attempt } = row;
  const shown = status || (teacher ? null : pace);
  const dates = showBothDays && flight.dates.length ? flight.dates.filter((d) => d >= flight.date) : [flight.date];
  const days = classesAwayText(flight.classesAway);
  const canStudy = !status || status.key === 'today';
  return (
    <li className="py-3.5 first:pt-2 last:pb-1">
      <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[120px_1fr_auto] items-start gap-x-4 gap-y-2.5 sm:grid-rows-[auto_1fr]">
        <div className="sm:row-span-2 text-slate-100 text-sm font-bold leading-5 tabular-nums">
          <span className="sr-only">{longDate(flight.date)}. </span>
          {dates.map((d) => (
            <span key={d} aria-hidden="true" className="block">{shortDate(d)}</span>
          ))}
          {days && <span className="block text-xs font-normal text-slate-300">{days}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 col-span-2 sm:col-span-1 row-start-2 sm:row-start-1 sm:col-start-2 min-w-0">
          <SplitFlap text={flight.label} />
          <KindTag flight={flight} />
          {showClass && flight.followUp && <span className="text-xs font-black text-slate-300">{flight.followUp.section}</span>}
        </div>
        {shown && (
          <div className={`flex items-center gap-2 justify-self-end ${STATUS_COLOR[shown.key]}`}>
            {shown.key === 'boarding' && <span className="flight-light flight-light-on" aria-hidden="true" />}
            <SplitFlap text={shown.label} className="flap-status" />
          </div>
        )}
        <div className="col-span-2 sm:col-start-2 flex flex-col gap-2.5 empty:hidden">
          {status?.key === 'landed' && flight.oral && <p className="text-sm font-bold text-sky-200">¡Tu clase aprobó el oral! Tu nota: {Math.round(attempt.score ?? 0)}%</p>}
          {canStudy && (studyHref || pathHref) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {studyHref && (
                <Link to={studyHref} className="inline-block rounded-lg px-4 py-1.5 font-black bg-amber-300 hover:bg-amber-200 text-slate-900 transition-colors">
                  Estudiar<span className="sr-only"> para {flight.label}</span>
                </Link>
              )}
              {pathHref && (
                <Link to={pathHref} title={row.path.title} className="inline-block rounded-lg border-2 border-amber-300 px-4 py-1 font-black text-amber-200 transition-colors hover:bg-amber-300 hover:text-slate-900">
                  Mi ruta
                </Link>
              )}
              {!teacher && pace?.note && <span className={`text-sm font-bold ${STATUS_COLOR[pace.key]}`}>{pace.note}</span>}
            </div>
          )}
          {teacher && <TeacherTools flight={flight} onRehearse={onRehearse} rehearsing={rehearsing} />}
        </div>
      </div>
    </li>
  );
}
