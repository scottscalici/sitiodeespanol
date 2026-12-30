import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import RoomChrome from '../../components/RoomChrome';
import { absencesOf, fetchAttendance, setAbsent } from '../../utils/asistencia';
import { longDate } from '../../utils/examFlights';
import { getCachedCollection, getCachedDoc } from '../../utils/firestoreCache';
import { findClasses } from '../../utils/gatoAviso';
import { classDatesFor } from '../../utils/notas';
import { ROOM_GRID_STYLE, ROOM_PODS, chartIdFor } from '../../utils/seatingLayout';
import { getDisplayName } from '../../utils/studentDisplay';

const NAV = 'flex h-12 w-12 cursor-pointer items-center justify-center rounded-lg bg-slate-800 text-2xl font-bold text-white hover:bg-slate-700 disabled:cursor-default disabled:opacity-30';
const byName = (a, b) => getDisplayName(a).localeCompare(getDisplayName(b), 'es');
// The room's real shape on a computer; on a phone, one table after another.
const ROOM = {
  '--cols': ROOM_GRID_STYLE.gridTemplateColumns,
  '--rows': '36px auto auto auto 24px',
  '--areas': ROOM_GRID_STYLE.gridTemplateAreas,
};

// Attendance on the seating chart: tap whoever is absent. It opens on the class that is in
// the room now (or the last one it had).
export default function AsistenciaPage() {
  const [params, setParams] = useSearchParams();
  const [base, setBase] = useState(null); // { users, calendar, now }
  const [loaded, setLoaded] = useState(null); // { section, days, assignments }
  const [error, setError] = useState('');
  const today = new Date().toLocaleDateString('en-CA');

  useEffect(() => {
    Promise.all([getCachedCollection('users', { force: true }), getCachedDoc('config', 'academic_year_2026_2027'), findClasses()])
      .then(([users, year, { now }]) => setBase({ users: users.filter((u) => u.role === 'student' && !u.independent), calendar: year?.map || [], now }))
      .catch((err) => {
        console.error('Error loading attendance:', err);
        setError('No se pudo cargar. Recarga la página.');
      });
  }, []);

  // Every class with a seating chart's worth of students, in order: 1B, 4A, 4B.
  const classes = useMemo(() => {
    const count = new Map();
    (base?.users || []).forEach((u) => u.course && u.section && count.set(`${u.section}|${u.course}`, (count.get(`${u.section}|${u.course}`) || 0) + 1));
    return [...count].filter(([, n]) => n > 1).map(([k]) => ({ section: k.split('|')[0], course: k.split('|')[1] })).sort((a, b) => a.section.localeCompare(b.section));
  }, [base]);
  const asked = params.get('clase') || base?.now;
  const chosen = classes.find((c) => c.section === asked) || classes[0];
  const section = chosen?.section;
  const course = chosen?.course;

  useEffect(() => {
    if (!section) return undefined;
    let current = true;
    Promise.all([fetchAttendance(section), getCachedDoc('seating_charts', chartIdFor(course, section), { force: true })])
      .then(([days, chart]) => {
        if (!current) return;
        setLoaded({ section, days, assignments: chart?.assignments || {} });
        setError('');
      })
      .catch((err) => {
        console.error('Error loading attendance:', err);
        if (current) setError('No se pudo cargar la lista. Recarga la página.');
      });
    return () => { current = false; };
  }, [section, course]);

  const dates = useMemo(() => (
    base && section ? classDatesFor(base.calendar, section).filter((c) => c.fecha <= today).sort((a, b) => a.fecha.localeCompare(b.fecha)) : []
  ), [base, section, today]);
  const at = dates.findIndex((c) => c.fecha === params.get('fecha'));
  const index = at < 0 ? dates.length - 1 : at;
  const day = dates[index];
  const go = (next) => setParams({ clase: section, ...next }, { replace: true });

  if (!base || !chosen || !day || loaded?.section !== section) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 font-bold text-slate-300">{error || (base && (!chosen || !day) ? 'Todavía no hay clases en el calendario.' : 'Cargando...')}</div>;
  }

  const roster = base.users.filter((u) => u.section === section && u.course === course);
  const byId = new Map(roster.map((u) => [u.id, u]));
  const seated = new Set(Object.values(loaded.assignments).flat());
  const noSeat = roster.filter((u) => !seated.has(u.id)).sort(byName);
  const absent = new Set((loaded.days[day.fecha] || []).filter((id) => byId.has(id)));
  const total = absencesOf(loaded.days);

  const mark = (uid, isAbsent) => setLoaded((l) => {
    const rest = (l.days[day.fecha] || []).filter((id) => id !== uid);
    return l.section === section ? { ...l, days: { ...l.days, [day.fecha]: isAbsent ? [...rest, uid] : rest } } : l;
  });
  const toggle = async (student) => {
    const isAbsent = !absent.has(student.id);
    setError('');
    mark(student.id, isAbsent);
    try {
      await setAbsent(section, day.fecha, student.id, isAbsent);
    } catch (err) {
      console.error('Error saving attendance:', err);
      mark(student.id, !isAbsent);
      setError(`No se guardó el cambio de ${getDisplayName(student)}. Inténtalo otra vez.`);
    }
  };

  const Student = (student) => {
    const out = absent.has(student.id);
    const count = total[student.id]?.length || 0;
    return (
      <button
        key={student.id}
        type="button"
        aria-pressed={out}
        onClick={() => toggle(student)}
        className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-base font-bold leading-tight ${out ? 'bg-rose-700 text-white hover:bg-rose-600' : 'bg-slate-900 text-slate-100 hover:bg-slate-700'}`}
      >
        <span className="min-w-0 break-words">{getDisplayName(student)}</span>
        <span className="shrink-0 text-sm font-normal">{out ? 'Ausente' : count > 0 && `${count} ${count === 1 ? 'falta' : 'faltas'}`}</span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 p-4 text-left font-sans text-white sm:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0! text-2xl! font-black! text-white!">Asistencia</h1>
          <div className="flex gap-4 font-bold">
            <Link to="/admin-secret-portal-seating-chart" className="py-2 text-amber-300 hover:text-amber-200">Cambiar asientos</Link>
            <Link to="/admin-daily-plan-hub" className="py-2 text-slate-300 hover:text-white">← Hub</Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex gap-2">
            {classes.map((c) => (
              <button key={c.section} type="button" aria-pressed={c.section === section} onClick={() => setParams({ clase: c.section }, { replace: true })} className={`min-h-12 cursor-pointer rounded-lg px-5 text-lg font-black ${c.section === section ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}>{c.section}</button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Clase anterior" disabled={index <= 0} onClick={() => go({ fecha: dates[index - 1].fecha })} className={NAV}>‹</button>
            <p className="m-0! min-w-44 text-center font-bold leading-tight">
              <span className="block first-letter:uppercase">{longDate(day.fecha)}</span>
              <span className={`text-sm font-normal ${day.fecha === today ? 'text-slate-300' : 'text-amber-300'}`}>Día {day.dia}, {day.fecha === today ? 'hoy' : 'clase pasada'}</span>
            </p>
            <button type="button" aria-label="Clase siguiente" disabled={index >= dates.length - 1} onClick={() => go({ fecha: dates[index + 1].fecha })} className={NAV}>›</button>
          </div>
          <p aria-live="polite" className="m-0! text-lg font-black">{absent.size === 0 ? 'Nadie ausente' : absent.size === 1 ? '1 ausente' : `${absent.size} ausentes`}</p>
        </div>
        <p className="mb-0! mt-3! text-slate-300">Toca a quien faltó y se guarda solo. Cada falta le da una clase más en las prácticas de lección.</p>
        <p role="alert" className="mb-0! mt-2! font-bold text-rose-300 empty:hidden">{error}</p>

        <div style={ROOM} className="mt-4 grid gap-3 lg:[grid-template-areas:var(--areas)] lg:[grid-template-columns:var(--cols)] lg:[grid-template-rows:var(--rows)]">
          <div className="hidden lg:contents"><RoomChrome idLabel={section} /></div>
          {ROOM_PODS.map((pod) => {
            const here = (loaded.assignments[pod.id] || []).filter((id) => byId.has(id)).map((id) => byId.get(id));
            if (!here.length) return null;
            return (
              <section key={pod.id} aria-label={pod.label} style={{ '--area': pod.area }} className="rounded-xl bg-slate-800 p-2 lg:[grid-area:var(--area)]">
                <h2 className="mb-1.5! mt-0! px-1 text-sm! font-bold! text-slate-300!">{pod.label}</h2>
                <div className="space-y-1.5">{here.map(Student)}</div>
              </section>
            );
          })}
        </div>
        {noSeat.length > 0 && (
          <section aria-label="Sin mesa" className="mt-3 rounded-xl bg-slate-800 p-2">
            <h2 className="mb-1.5! mt-0! px-1 text-sm! font-bold! text-slate-300!">Sin mesa</h2>
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{noSeat.map(Student)}</div>
          </section>
        )}
      </div>
    </div>
  );
}
