import { useEffect, useMemo, useState } from 'react';
import useClassDays from './useClassDays';
import { getCachedCollection } from '../utils/firestoreCache';

// The listening clips of this student's course: `past`, the ones their class has
// had (newest first), and `any`, whether there is one at all.
export default function useClassClips() {
  const { course, days, ready } = useClassDays();
  const [clips, setClips] = useState(null);
  useEffect(() => {
    getCachedCollection('audio_clips')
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
  return { mine, past, loading: clips === null || !ready };
}
