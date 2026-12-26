import { useEffect, useMemo, useState } from 'react';
import useClassDays from './useClassDays';
import { fetchClips } from '../utils/clips';

// The listening clips of this student's course: `past`, the ones their class has
// had (newest first), and `first`, the date of the first one of all.
export default function useClassClips() {
  const { course, days, dates, ready } = useClassDays();
  const [clips, setClips] = useState(null);
  useEffect(() => {
    fetchClips()
      .then(setClips)
      .catch((err) => {
        console.error('Error loading the clips:', err);
        setClips([]);
      });
  }, []);
  const mine = useMemo(() => (clips || []).filter((c) => (c.tags || []).includes(course)), [clips, course]);
  const past = useMemo(
    () =>
      mine
        .map((c) => ({ ...c, fecha: days.get(Number(c.dia)) }))
        .filter((c) => c.fecha)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [mine, days]
  );
  // When the first one comes, for a class that hasn't had any yet.
  const first = useMemo(
    () => mine.map((c) => dates.get(Number(c.dia))).filter(Boolean).sort()[0],
    [mine, dates]
  );
  return { course, mine, past, first, loading: clips === null || !ready };
}
