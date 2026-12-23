import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchReadyRequests } from '../../utils/makeupQuizzes';
import MakeupRow from './MakeupRow';

const CHECK_MS = 45000;
const idOf = (row) => `${row.uid}__${row.circleId}`;

// On every page for the teacher: how many students are ready for a make-up
// quiz. Names and notes stay hidden until it's clicked, since this screen is
// often on the projector.
export default function MakeupAlerts() {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [ready, setReady] = useState([]);
  const [handled, setHandled] = useState([]); // rows acted on since the panel opened
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      fetchReadyRequests()
        .then((rows) => !cancelled && setReady(rows))
        .catch((err) => console.error('Error checking make-up requests:', err));
    };
    check();
    const interval = setInterval(check, CHECK_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', check);
    };
  }, [isAdmin]);

  const handledIds = new Set(handled.map(idOf));
  const waiting = ready.filter((r) => !handledIds.has(idOf(r)));
  if (!isAdmin || (waiting.length === 0 && !(isOpen && handled.length))) return null;

  const close = () => {
    setIsOpen(false);
    setReady(waiting);
    setHandled([]);
  };
  const update = (row) => {
    setHandled((prev) => [...prev.filter((r) => idOf(r) !== idOf(row)), row]);
  };

  return (
    <div className="print:hidden fixed bottom-4 left-4 z-[95] w-[min(24rem,calc(100vw-2rem))] flex flex-col items-start gap-3">
      {isOpen && (
        <section aria-label="Make-up quizzes" className="w-full max-h-[70vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-600 shadow-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-black text-white">Ready for a make-up</p>
            <Link to="/admin-secret-portal-grades?tab=recuperacion" onClick={close} className="text-xs font-bold text-sky-400 hover:text-sky-300 underline">
              See all missed quizzes
            </Link>
          </div>
          <ul className="flex flex-col gap-2">
            {[...waiting, ...handled].map((row) => (
              <MakeupRow key={idOf(row)} row={row} onChange={update} />
            ))}
          </ul>
        </section>
      )}
      <button
        type="button"
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        aria-expanded={isOpen}
        className="rounded-full bg-rose-600 hover:bg-rose-500 text-white font-black text-sm px-5 py-3 shadow-2xl"
      >
        {isOpen ? 'Close' : `🔔 ${waiting.length} ${waiting.length === 1 ? 'student' : 'students'} ready for a make-up`}
      </button>
    </div>
  );
}
