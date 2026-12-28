import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LETTERS } from '../../utils/cartero';
import { longDate } from '../../utils/examFlights';

const LINK = 'inline-flex min-h-11 shrink-0 items-center rounded-lg px-5 py-2 font-bold';

// On Mis postales: the month's reto while it's open, or when the next one opens.
export default function RetoBanner({ reto: { open, next, saved } }) {
  const isTeacher = useAuth().userData?.role === 'admin';
  if (open)
    return (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-[#fdfbf5] p-5 text-stone-900 shadow-xl">
        <div className="min-w-0">
          <h2 className="m-0! text-xl! font-black! text-stone-900!">El reto del cartero de {open.name}</h2>
          <p>{saved ? `Entregaste ${saved.right} de ${LETTERS} cartas.` : `Diez preguntas sobre las postales del mes. Hay premios hasta el ${longDate(open.closes)}.`}</p>
        </div>
        <Link to="/postales/reto" className={`${LINK} bg-[#1e3a8a] text-white hover:bg-[#172c69]`}>{saved ? 'Ver el reto' : 'Jugar'}</Link>
      </section>
    );
  if (!next && !isTeacher) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sky-100">
      {next && <span>El próximo reto del cartero abre el {longDate(next.opens)}. ¡Lee tus postales!</span>}
      {isTeacher && <Link to="/postales/reto" className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4">Probarlo (solo tú)</Link>}
    </p>
  );
}
