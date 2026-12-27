import { Link } from 'react-router-dom';
import { INK, Lobby, Marks } from '../components/colada/Line';
import { useWeeklySettings } from '../components/semanal/useWeekly';
import { PAIRS, readProgress } from '../utils/colada';
import { fetchSettings } from '../utils/coladaData';
import { formatDate, splitDates } from '../utils/misterio';

const WORDS = PAIRS * 2;
const statusOf = ({ words, hints }) => {
  if (words.length === WORDS) return '¡Completo!';
  return words.length || hints.length ? `${words.length} de ${WORDS} palabras` : 'Sin empezar';
};

// Every puzzle that is already open. Only the public list of dates is read, so the
// letters aren't shown.
export default function ColadaArchivoPage() {
  const { settings, problem, userData } = useWeeklySettings('colada', fetchSettings);
  const { open, next } = splitDates((settings?.puzzles || []).map((p) => p.date));

  return (
    <Lobby>
      <main className="max-w-2xl mx-auto px-3 sm:px-6 py-5 text-left">
        <Link to="/recreo" className="inline-flex items-center min-h-11 text-sm font-black underline underline-offset-4 hover:no-underline">← Volver al Recreo</Link>
        <h1 className="text-3xl! sm:text-5xl! font-black! m-0! mt-1!" style={{ color: INK }}>Todos los puzzles</h1>
        {!settings && <p className="mt-4! text-base font-bold">{problem || 'Cargando...'}</p>}
        {settings && (
          <>
            <p className="mt-3! mb-5! text-base">
              {open.length ? 'Puedes resolver cualquiera cuando quieras: los puntos son los mismos.' : 'Todavía no hay ninguno.'}
              {next && ` El próximo llega el ${formatDate(next)}.`}
            </p>
            <ul className="list-none m-0 p-0 space-y-3">
              {open.map((date) => {
                const { id } = settings.puzzles.find((p) => p.date === date);
                const progress = readProgress(userData, id);
                return (
                  <li key={id}>
                    <Link to={`/juegos/colada/${id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl bg-white hover:bg-amber-50 p-4 sm:px-6" style={{ color: INK }}>
                      <span>
                        <span className="block text-lg font-black">{formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                        <span className="block text-sm text-slate-700">{statusOf(progress)}</span>
                      </span>
                      <Marks total={WORDS} done={progress.words} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </Lobby>
  );
}
