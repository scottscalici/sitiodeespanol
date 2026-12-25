import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getCachedDoc } from '../utils/firestoreCache';
import { classMeetings } from '../utils/classQuizzes';

// The class days a student has already had, for every page that keeps what the
// class has done so far (records, postcards, tablas): days = Map(día -> fecha),
// from their own section's dates. The teacher gets the course and section being
// previewed on the Dashboard, or every day that has happened without one.
export default function useClassDays() {
  const { userData } = useAuth();
  const [calendar, setCalendar] = useState(null);
  const today = new Date().toLocaleDateString('en-CA');
  const isAdmin = userData?.role === 'admin';
  const section = isAdmin ? sessionStorage.getItem('adminViewSection') : userData?.section;
  const course = isAdmin ? sessionStorage.getItem('adminViewCourse') || 's4' : userData?.course || 's2';

  useEffect(() => {
    getCachedDoc('config', 'academic_year_2026_2027')
      .then((year) => setCalendar(year?.map || []))
      .catch((err) => {
        console.error('Error loading the calendar:', err);
        setCalendar([]);
      });
  }, []);

  const met = useMemo(
    () => (section ? classMeetings(calendar, section) : (calendar || []).filter((c) => c.dia != null && c.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha))),
    [calendar, section]
  );
  const days = useMemo(() => new Map(met.filter((c) => c.fecha <= today).map((c) => [Number(c.dia), c.fecha])), [met, today]);
  // The whole year's, for a page that also shows due dates.
  const dates = useMemo(() => new Map(met.map((c) => [Number(c.dia), c.fecha])), [met]);

  return { course, section, days, dates, today, ready: calendar !== null };
}
