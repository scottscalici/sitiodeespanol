import { Link } from 'react-router-dom';
import SplitFlap from './SplitFlap';
import { clockTime, countdown } from '../../utils/examFlights';

const Field = ({ name, children }) => (
  <div className="min-w-0">
    <dt className="text-[10px] font-black uppercase tracking-widest text-slate-600">{name}</dt>
    <dd className="m-0 text-base font-black text-slate-900 break-words">{children}</dd>
  </div>
);
const goButton = 'block w-full text-center rounded-xl px-2 py-3 text-base font-black whitespace-nowrap tracking-tight text-white bg-emerald-700 hover:bg-emerald-600 transition-colors';

// Today's exam on the site: waiting for the gate, open, in progress, closed or done.
export default function BoardingPass({ flight, status, gate, attempt, passenger, section, now, retakeHref }) {
  const secondsTo = (date) => (new Date(date) - now) / 1000;
  const examHref = `/examen/${flight.circle.id}`;
  return (
    <div className="boarding-pass boarding-pass-in">
      <div className="boarding-pass-paper boarding-pass-main p-4 sm:p-5">
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-800 mb-1">Tarjeta de embarque</p>
        <p className="text-xl font-black leading-tight text-slate-900 mb-3">{flight.label}</p>
        {flight.matching && <p className="-mt-2 mb-3 text-sm font-bold text-slate-700">Emparejar: une cada palabra con su traducción</p>}
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2">
          <Field name="Pasajero">{passenger}</Field>
          <Field name="Puerta">{section}</Field>
          {gate.opensAt && gate.reason !== 'after_first' && <Field name="Embarque">{clockTime(gate.opensAt)}</Field>}
        </dl>
      </div>
      <div className="boarding-pass-paper boarding-pass-stub p-4 flex flex-col justify-center gap-2 text-center" role="status">
        {status.key === 'landed' ? (
          <>
            <p className="text-3xl font-black text-emerald-800 leading-none">{Math.round(attempt.score ?? 0)}%</p>
            <p className="text-sm font-bold text-slate-700">¡Aterrizaste! Examen entregado.</p>
            {retakeHref && <Link to={retakeHref} className="text-sm font-black text-rose-800 underline">Ir a Recuperación</Link>}
          </>
        ) : status.key === 'flying' ? (
          <Link to={examHref} className={goButton}>Volver al examen</Link>
        ) : status.key === 'boarding' ? (
          <>
            <Link to={examHref} className={goButton}>Comenzar examen</Link>
            <p className="text-xs font-bold text-slate-700" aria-live="off">
              {gate.special ? `Tu profesor te abrió la puerta hasta las ${clockTime(gate.closesAt)}` : `La puerta cierra en ${countdown(secondsTo(gate.closesAt))}`}
            </p>
          </>
        ) : gate.reason === 'after_first' ? (
          <p className="text-sm font-bold text-slate-800">Se abre cuando termines {gate.waitingFor}.</p>
        ) : status.key === 'closed' ? (
          <p className="text-sm font-bold text-slate-800">La puerta cerró a las {clockTime(gate.closesAt)}. Habla con tu profesor.</p>
        ) : (
          <div aria-live="off">
            <p className="text-xs font-black uppercase tracking-widest text-slate-700 mb-2">Empieza en</p>
            <SplitFlap still text={countdown(secondsTo(gate.opensAt))} className="flap-big" />
          </div>
        )}
      </div>
    </div>
  );
}
