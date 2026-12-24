// The Evaluación card's departures board: every evaluación as a "flight" with
// a real date and a status. Pure functions, no reads.

// `ciclo` is the student's own A/B day, or null to use both (an admin looking at
// a course with two classes). `today` is YYYY-MM-DD. Looking at the current class
// counts from today, even on a break; looking at an earlier día counts from the
// day it met. `followUps` = [{ record, date, dia }], the written quizzes that
// come after an oral one; each is a flight of its own, even on a day that
// already has one.
export const buildFlights = ({ evals = [], followUps = [], cal = [], ciclo, viewedDia, today }) => {
  const met = cal.filter((c) => c.dia != null && c.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const classes = met.filter((c) => !ciclo || !c.ciclo || c.ciclo === ciclo);
  const datesFor = (dia) => classes.filter((c) => Number(c.dia) === Number(dia)).map((c) => c.fecha);
  // The A and B classes can be on different días today; either one is "now".
  const isCurrent = [met, classes].some((days) => Number(days.filter((c) => c.fecha <= today).at(-1)?.dia) === Number(viewedDia));
  const asOf = isCurrent ? today : datesFor(viewedDia)[0] || today;

  const place = (dates, dia) => {
    const next = dates.find((d) => d >= asOf);
    const when = !dates.length ? (Number(dia) > Number(viewedDia) ? 'future' : 'past') : !next ? 'past' : next === asOf ? 'today' : 'future';
    return {
      dia: Number(dia),
      dates,
      date: next || dates.at(-1) || null,
      when,
      isRealToday: when === 'today' && asOf === today,
      classesAway: when === 'future' && ciclo && next ? new Set(classes.filter((c) => c.fecha > asOf && c.fecha <= next).map((c) => c.fecha)).size : null,
    };
  };
  return [
    ...followUps.map(({ record, date, dia }) => ({ key: `escrito-${record.circleId}-${record.section}`, label: record.evalLabel.trim(), followUp: record, ...place([date], dia) })),
    ...evals
      .filter((e) => e.label && e.label.trim() !== 'Nada')
      .map((e) => ({ key: `${e.dia}-${e.label}`, label: e.label.trim(), followUp: null, ...place(datesFor(e.dia), e.dia) })),
  ].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.dia - b.dia || Number(Boolean(b.followUp)) - Number(Boolean(a.followUp)));
};

// The practice circle behind an exam: the first one set up for it, the same
// choice the exam page and the admin list make. Goes by the exam's name, since
// a day can have two; a circle whose exam was renamed is still found by its day.
export const circleForFlight = (flight, circles, configs, labels) => {
  if (flight.followUp) return circles.find((c) => c.id === flight.followUp.circleId) || null;
  const named = circles.filter((c) => c.evalLabel.trim() === flight.label);
  const options = named.length ? named : circles.filter((c) => Number(c.evalDia) === flight.dia && !labels.has(c.evalLabel.trim()));
  return options.find((c) => configs[c.id]) || options[0] || null;
};

// What is happening with an exam itself. A coming one has no status here: that
// one is the student's own progress (pathStatus.js). `gate` is the exam's start
// window and only matters today.
export const flightStatus = (flight, { attempt, gate } = {}) => {
  if (attempt?.status === 'finished') return { key: 'landed', label: 'Aterrizado' };
  if (attempt?.status === 'in_progress') return { key: 'flying', label: 'En vuelo' };
  if (flight.when === 'past') return { key: 'departed', label: 'Salió' };
  if (flight.when === 'future') return null;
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
