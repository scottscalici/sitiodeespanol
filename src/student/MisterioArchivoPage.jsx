import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Wall } from '../components/misterio/Sign';
import { formatDate, readProgress, splitDates } from '../utils/misterio';
import { fetchSettings } from '../utils/misterioData';
import { fetchVisibility } from '../utils/pasapalabraAccess';

const statusOf = ({ rows, word, total }) => {
  if (!rows.length && !word) return 'Sin empezar';
  if (word && rows.length === total) return '¡Completo!';
  return [`${rows.length} de ${total} pistas`, word && 'palabra encontrada'].filter(Boolean).join(', ');
};

// One bulb per clue, lit when it's solved.
const Bulbs = ({ rows, total }) => (
  <span aria-hidden="true" className="flex flex-wrap gap-2">
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className="w-3 h-3 rounded-full" style={rows.includes(i) ? { background: '#fde68a', boxShadow: '0 0 8px 1px #f59e0b' } : { background: '#6b4a2b' }} />
    ))}
  </span>
);

// Every puzzle that is already open. Only the list of dates is read, not the puzzles.
export default function MisterioArchivoPage() {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [settings, setSettings] = useState(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    Promise.all([fetchSettings(), isAdmin || fetchVisibility().then((games) => games.misterio)]).then(
      ([loaded, visible]) => {
        if (visible) setSettings(loaded);
        else setProblem('Este juego todavía no está disponible. ¡Vuelve pronto!');
      },
      (err) => {
        console.error('Error loading the mystery word archive:', err);
        setProblem('No se pudo cargar la lista. Revisa tu conexión y vuelve a intentarlo.');
      }
    );
  }, [isAdmin]);

  const { open, next } = splitDates(settings?.dates || []);

  return (
    <Wall light={0.5}>
      <main className="max-w-2xl mx-auto px-3 sm:px-6 py-5 text-left">
        <Link to="/recreo" className="inline-flex items-center min-h-11 text-sm font-bold text-amber-200 hover:text-white">← Volver al Recreo</Link>
        <h1 className="text-3xl! sm:text-5xl! font-black! m-0! mt-2! text-white!">Todos los puzzles</h1>
        {!settings && <p className="mt-4! text-base font-bold">{problem || 'Cargando...'}</p>}
        {settings && (
          <>
            <p className="mt-3! mb-5! text-base text-slate-100">
              {open.length ? 'Puedes resolver cualquiera cuando quieras: los puntos son los mismos.' : 'Todavía no hay ninguno.'}
              {next && ` El próximo llega el ${formatDate(next)}.`}
            </p>
            <ul className="list-none m-0 p-0 space-y-3">
              {open.map((date) => {
                const progress = readProgress(userData, date);
                return (
                  <li key={date}>
                    <Link
                      to={`/juegos/misterio/${date}`}
                      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl bg-slate-950/75 border-2 border-amber-700/70 hover:border-amber-300 p-4 sm:px-6 text-slate-100"
                    >
                      <span>
                        <span className="block text-lg font-black">{formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                        <span className="block text-sm text-amber-200">{statusOf(progress)}</span>
                      </span>
                      <Bulbs {...progress} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </Wall>
  );
}
