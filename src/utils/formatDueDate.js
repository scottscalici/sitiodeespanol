// Shared "Vence: Día X (DD mon)" formatting and urgency-color convention for
// a tarea's day_due — used by the platform-tarea card, the small tareas
// sidebar list, and LearningPathTile's Ruta de Aprendizaje card, so a due
// date reads identically (and is colored by the same urgency rule) wherever
// it shows up on the dashboard.

// `fechaByDia` resolves a día number to this student's own cycle's actual
// calendar date (see Dashboard.jsx) — falls back to a bare "Día X" if that
// día has no resolvable date (e.g. a day beyond the loaded academic-year map).
// Whether a tarea is assigned and not due yet on `liveDia`. Goes by the real dates, because the
// días aren't always in order: a B class has its midterm (39) before día 38.
export const isOpenOn = (task, liveDia, fechaByDia = {}) => {
  const [from, now, to] = [task.day_assigned, liveDia, task.day_due].map((d) => fechaByDia[Number(d)]);
  return (from && now ? from <= now : Number(task.day_assigned) <= Number(liveDia)) && (to && now ? to >= now : Number(task.day_due) >= Number(liveDia));
};

export const formatDueDate = (diaNum, fechaByDia = {}) => {
  const fecha = fechaByDia[Number(diaNum)];
  if (!fecha) return `Día ${diaNum}`;
  const formatted = new Date(`${fecha}T00:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  return `Día ${diaNum} (${formatted})`;
};

// Color-codes how urgent a due date is relative to today's día — overdue/due
// today reads hottest (rose), due next class is a warning (amber), anything
// further out stays neutral — so "due date" isn't just small muted text a
// student has to go looking for.
export const getDueBadgeClass = (dayDue, liveDia) => {
  const diasRestantes = Number(dayDue) - Number(liveDia);
  if (diasRestantes <= 0) return 'bg-rose-500 text-white';
  if (diasRestantes === 1) return 'bg-amber-400 text-slate-900';
  return 'bg-white/20 text-white';
};
