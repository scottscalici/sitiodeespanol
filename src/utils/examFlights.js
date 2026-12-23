// The Evaluación card's departures board: every evaluación as a "flight" with
// a real date and a status. Pure functions, no reads.

// `ciclo` is the student's own A/B day, or null to use both (an admin who isn't
// previewing a section). `today` is YYYY-MM-DD. Looking at the current class
// counts from today, even on a break; looking at an earlier día counts from the
// day it met.
export const buildFlights = ({ evals = [], cal = [], ciclo, viewedDia, today }) => {
  const classes = cal
    .filter((c) => c.dia != null && c.fecha && (!ciclo || !c.ciclo || c.ciclo === ciclo))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const datesFor = (dia) => classes.filter((c) => Number(c.dia) === Number(dia)).map((c) => c.fecha);
  const current = classes.filter((c) => c.fecha <= today).at(-1);
  const asOf = Number(current?.dia) === Number(viewedDia) ? today : datesFor(viewedDia)[0] || today;

  return evals
    .filter((e) => e.label && e.label.trim() !== 'Nada')
    .map((e) => {
      const dates = datesFor(e.dia);
      const next = dates.find((d) => d >= asOf);
      const when = !dates.length ? (Number(e.dia) > Number(viewedDia) ? 'future' : 'past') : !next ? 'past' : next === asOf ? 'today' : 'future';
      const date = next || dates.at(-1) || null;
      return {
        key: `${e.dia}-${e.label}`,
        dia: Number(e.dia),
        label: e.label.trim(),
        dates,
        date,
        when,
        isRealToday: when === 'today' && asOf === today,
        classesAway: when === 'future' && ciclo && next ? new Set(classes.filter((c) => c.fecha > asOf && c.fecha <= next).map((c) => c.fecha)).size : null,
      };
    })
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.dia - b.dia);
};

// The practice circle behind an exam: the first one set up for it, the same
// choice the exam page and the admin list make.
export const circleForFlight = (flight, circles, configs) => {
  const options = circles.filter((c) => Number(c.evalDia) === flight.dia);
  return options.find((c) => configs[c.id]) || options[0] || null;
};

// `gate` is the exam's start window (isQuizStartWindowOpen) and only matters today.
export const flightStatus = (flight, { attempt, gate } = {}) => {
  if (attempt?.status === 'finished') return { key: 'landed', label: 'Aterrizado' };
  if (attempt?.status === 'in_progress') return { key: 'flying', label: 'En vuelo' };
  if (flight.when === 'past') return { key: 'departed', label: 'Salió' };
  if (flight.when === 'future') return flight.classesAway === 1 ? { key: 'last_call', label: 'Última llamada' } : { key: 'on_time', label: 'A tiempo' };
  if (gate?.open) return { key: 'boarding', label: 'Embarcando' };
  if (gate?.reason === 'closed') return { key: 'closed', label: 'Puerta cerrada' };
  return { key: 'today', label: 'Hoy' };
};

const asDate = (fecha) => new Date(`${fecha}T12:00:00`);
const clean = (s) => s.replace(/[.,]/g, '');
export const shortDate = (fecha) => (fecha ? clean(asDate(fecha).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })) : 'Sin fecha');
export const longDate = (fecha) => (fecha ? clean(asDate(fecha).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })) : 'Fecha por confirmar');
export const clockTime = (date) => new Date(date).toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit' });
export const classesAwayText = (n) => (n === 1 ? 'próxima clase' : n ? `en ${n} clases` : '');

// 272 -> "4:32", 3905 -> "1:05:05"
export const countdown = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds));
  const pad = (n) => String(n).padStart(2, '0');
  const [h, m] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60)];
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
