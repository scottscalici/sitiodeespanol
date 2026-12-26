import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { onSnapshot } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { sectionKey } from '../../utils/classQuizzes';
import { blocksOf, cycleOf, dateKey, inClass, isFresh, warningRef } from '../../utils/gatoAviso';
import { GLARES } from '../../utils/ruido';
import Gato from './Gato';

const SHOWN_MS = 10000;
const LOOK_MS = 5000; // how often it looks at the clock; that reads nothing
const EXAM = /^\/(examen|reevaluacion)\//;
const CSS = '@media (prefers-reduced-motion: no-preference) { .gt-aviso { animation: gt-aviso .35s ease-out; } } @keyframes gt-aviso { from { transform: translateY(-120%); } }';

// On every page: a strike from the noise meter, for ten seconds, on the screens of the class
// that got it. It only listens during that class's own time, and never shows in an exam. The
// teacher sees the warnings of the section being previewed on the Dashboard, at any time.
export default function GatoAviso() {
  const { userData } = useAuth();
  const { pathname } = useLocation();
  const isAdmin = userData?.role === 'admin';
  const own = isAdmin ? '' : sectionKey(userData?.section);
  const [today, setToday] = useState(() => dateKey());
  const [day, setDay] = useState(null); // { today, cycle, blocks }
  const [listensTo, setListensTo] = useState('');
  const [warning, setWarning] = useState(null);
  const seen = useRef(null);

  useEffect(() => {
    if (!own) return undefined;
    let gone = false;
    cycleOf(today)
      .then(async (cycle) => {
        const blocks = cycle && cycle === own.slice(-1) ? await blocksOf(today) : [];
        if (!gone) setDay({ today, cycle, blocks });
      })
      .catch((err) => console.error('Error loading the class schedule:', err));
    return () => { gone = true; };
  }, [own, today]);

  useEffect(() => {
    const look = () => {
      setToday(dateKey());
      if (isAdmin) setListensTo(sectionKey(sessionStorage.getItem('adminViewSection')));
      else setListensTo(own && day?.today === dateKey() && inClass(own, day.blocks, day.cycle) ? own : '');
    };
    look();
    const timer = setInterval(look, LOOK_MS);
    return () => clearInterval(timer);
  }, [isAdmin, own, day]);

  useEffect(() => {
    if (!listensTo) return undefined;
    let opening = true;
    return onSnapshot(warningRef(listensTo), (snap) => {
      const next = snap.data();
      const show = next && next.at !== seen.current && GLARES[next.strikes] && isFresh(next, opening);
      opening = false;
      seen.current = next?.at;
      if (show) setWarning(next);
    }, (err) => console.error('Error listening for the cat:', err));
  }, [listensTo]);

  useEffect(() => {
    if (!warning) return undefined;
    const timer = setTimeout(() => setWarning(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [warning]);

  const busy = EXAM.test(pathname) || pathname === '/admin-ruido' || (!isAdmin && userData?.activeReassessment?.circleId);
  // The box stays on the page, empty, so a screen reader announces what appears in it.
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[9998] flex justify-center p-3 print:hidden">
      {warning && !busy && (
        <div key={warning.at} className="gt-aviso flex w-full max-w-xl items-center gap-4 overflow-hidden rounded-2xl bg-[#fff4d6] text-left text-stone-900 shadow-2xl ring-2 ring-stone-900">
          <style>{CSS}</style>
          <Gato stage={3} face className="h-24 w-28 shrink-0 self-stretch sm:h-28 sm:w-32" />
          <p className="m-0! py-3 pr-4 text-base leading-snug font-bold sm:text-xl">{GLARES[warning.strikes]}{warning.strikes === 3 && ' Mira la pantalla del salón.'}</p>
        </div>
      )}
    </div>
  );
}
