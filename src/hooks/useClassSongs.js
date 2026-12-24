import { useEffect, useMemo, useState } from 'react';
import useClassDays from './useClassDays';
import { getCachedCollection } from '../utils/firestoreCache';
import { normalizeSong } from '../utils/songs';

// Every song this student's class has done, newest first. A record goes up by
// itself on the class day; there is nothing to finish to earn it.
export default function useClassSongs() {
  const { course, days, ready } = useClassDays();
  const [songs, setSongs] = useState(null);
  useEffect(() => {
    getCachedCollection('musica')
      .then((docs) => setSongs(docs.map(normalizeSong)))
      .catch((err) => {
        console.error('Error loading the songs:', err);
        setSongs([]);
      });
  }, []);
  const wall = useMemo(
    () =>
      (songs || [])
        .filter((s) => s.course.includes(course))
        .map((s) => ({ ...s, fecha: s.dias.map((d) => days.get(d)).filter(Boolean).sort().at(-1) }))
        .filter((s) => s.fecha)
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [songs, course, days]
  );
  return { wall, loading: songs === null || !ready };
}
