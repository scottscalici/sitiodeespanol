import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedCollection, getCachedQuery } from '../utils/firestoreCache';
import { getMonthKey, getWeekKey } from '../utils/pointsHelper';

export const PERIODS = [
  { key: 'weekly', label: 'Semana', title: 'Esta semana' },
  { key: 'monthly', label: 'Mes', title: 'Este mes' },
  { key: 'total', label: 'Todo el año', title: 'Todo el año' },
];
const FIELDS = { weekly: ['weekly_points', 'weekKey'], monthly: ['monthly_points', 'monthKey'] };
const nameOf = (s) => [s.firstName, s.lastName ? `${s.lastName.trim().charAt(0).toUpperCase()}.` : ''].filter(Boolean).join(' ') || 'Estudiante';
const byPoints = (a, b) => b.points - a.points;

// A period that ended and that nobody has played past isn't archived yet (that
// happens with the first points of the next one), but its winners are known.
const finalNotArchived = (students, archived, period, nowKey, course) => {
  const [field, keyField] = FIELDS[period];
  const keys = students.map((s) => s[keyField]).filter(Boolean).sort();
  const last = keys[keys.length - 1];
  if (!last || last >= nowKey || archived.some((h) => h.period === period && h.key === last)) return [];
  const top = students.filter((s) => s[keyField] === last && s[field] > 0).map((s) => ({ uid: s.id, name: nameOf(s), points: s[field] })).sort(byPoints).slice(0, 3);
  return top.length ? [{ period, key: last, course, top }] : [];
};

// The course's tables: standings per period, best streaks and past winners.
// Both reads are shared through the cache by the home card and the stadium.
export default function useStandings(course) {
  const [data, setData] = useState({ course: null });

  useEffect(() => {
    if (!course) return undefined;
    let current = true;
    Promise.all([
      getCachedQuery(`users:course:${course}`, () => getDocs(query(collection(db, 'users'), where('role', '==', 'student'), where('course', '==', course)))),
      getCachedCollection('leaderboard_history'),
    ])
      .then(([users, history]) => current && setData({ course, users, history }))
      .catch((err) => {
        console.error('Error loading the standings:', err);
        if (current) setData({ course, users: [], history: [] });
      });
    return () => {
      current = false;
    };
  }, [course]);

  return useMemo(() => {
    if (!course || data.course !== course) return { loading: true };
    const now = { weekly: getWeekKey(), monthly: getMonthKey() };
    // Former students use the site too, but they aren't in the class.
    const students = data.users.filter((s) => !s.independent);
    const pointsIn = (s, period) => (period === 'total' ? s.total_points || s.current_path_points || 0 : s[FIELDS[period][1]] === now[period] ? s[FIELDS[period][0]] || 0 : 0);
    const rows = (points) => students.map((s) => ({ uid: s.id, name: nameOf(s), points: points(s) })).filter((s) => s.points > 0).sort(byPoints).map((s, i) => ({ ...s, place: i + 1 }));
    const archived = data.history.filter((h) => h.course === course);
    return {
      loading: false,
      now,
      tables: Object.fromEntries(PERIODS.map(({ key }) => [key, rows((s) => pointsIn(s, key))])),
      streaks: rows((s) => s.streak_count || 0).slice(0, 3),
      winners: [...archived, ...['weekly', 'monthly'].flatMap((p) => finalNotArchived(students, archived, p, now[p], course))].sort((a, b) => b.key.localeCompare(a.key)),
      // Past winners keep their name and points, but wear today's avatar.
      avatars: Object.fromEntries(data.users.map((s) => [s.id, s.avatarConfig || null])),
    };
  }, [data, course]);
}
