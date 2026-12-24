import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useClassDays from './useClassDays';
import useDone from './useDone';
import { fetchBundle } from '../utils/bundles';
import { dealTablas, TABLA_SIZE } from '../utils/loteria';
import { prizesOwed } from '../utils/loteriaPrizes';

// A student's lotería: `had` are the curiosidades their class has had, `tablas`
// all of the course's, 16 to a tabla, and `latest` the one being filled now.
// `owed` are the prizes won but not given yet.
export default function useTablas() {
  const { userData } = useAuth();
  const { course, days, today, ready } = useClassDays();
  // Curiosidades without questions have no quiz to finish, so the student places
  // that bean. Kept apart from progress.curiosidades, which feeds the grade.
  const beans = useDone('frijoles');
  const [items, setItems] = useState(null);
  useEffect(() => {
    fetchBundle('curiosidades')
      .then(setItems)
      .catch((err) => {
        console.error('Error loading the curiosidades:', err);
        setItems([]);
      });
  }, []);

  const all = useMemo(
    () =>
      (items || [])
        .map((item) => ({ ...item, dia: Number(item[`${course}_dia`]) }))
        .filter((item) => item.dia > 0)
        .map((item) => ({ ...item, fecha: days.get(item.dia) }))
        .sort((a, b) => a.dia - b.dia || a.id.localeCompare(b.id)),
    [items, course, days]
  );
  const tablas = useMemo(() => dealTablas(all, userData?.uid), [all, userData?.uid]);
  const had = all.filter((item) => item.fecha);
  const started = Math.ceil(had.length / TABLA_SIZE);
  const hasBean = (id) => Boolean(userData?.progress?.curiosidades?.[id]?.completed || beans.done[id]);
  const loaded = ready && items !== null;
  const owed = loaded && userData?.uid ? prizesOwed(tablas, hasBean, userData.progress?.loteria) : [];
  return { today, all, had, owed, placed: beans.done, tablas, started, latest: Math.max(0, started - 1), hasBean, placeBean: (id) => beans.mark(id, new Date().toISOString()), loaded };
}
