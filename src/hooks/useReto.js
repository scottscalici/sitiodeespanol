import { useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { retosNow } from '../utils/cartero';
import useClassDays from './useClassDays';

// The student's class days, plus El reto del cartero: the one `open` today, the `next` one,
// and what they `saved` in the open one (their first try), if they played it.
export default function useReto() {
  const { userData } = useAuth();
  const classDays = useClassDays();
  const { dates, today } = classDays;
  const { open, next } = useMemo(() => retosNow([...dates.values()].sort(), today), [dates, today]);
  return { ...classDays, open, next, saved: (open && userData?.progress?.cartero?.[open.month]) || null };
}
