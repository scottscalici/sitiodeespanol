import { DEFAULT_DURATIONS } from './lessonPlanConfig';
import { SECTION_DEFS } from './lessonPlanSections';
import { classMeetings, sectionKey } from './classQuizzes';
import { mergeScheduleBlocks } from './classSchedule';
import { normalizeGrammarId } from './grammarPages';
import { videoPictures, videoSource } from './videos';

// La Tele: the class screen. Everything about time is a pure function of `t`, the clock in
// milliseconds, so a class can be tried out on any day by moving that clock.

const MIN = 60 * 1000;
export const COURSE_OF = { '1B': 's2', '4A': 's2', '4B': 's4' };
const GRACE = 10 * MIN; // how long the goodbye stays up after the bell

export const dateOf = (t) => new Date(t).toLocaleDateString('en-CA');
const at = (date, hhmm) => new Date(`${date}T${hhmm.padStart(5, '0')}:00`).getTime();

const sessionsOn = (entry, blocks) =>
  !entry || entry.dia == null || !entry.ciclo
    ? []
    : (blocks || [])
        .map((b) => ({ ...b, section: sectionKey(b.section) }))
        .filter((b) => COURSE_OF[b.section] && b.section.endsWith(entry.ciclo) && b.start && b.end)
        .map((b) => ({
          id: `${entry.fecha}_${b.section}`,
          date: entry.fecha,
          section: b.section,
          course: COURSE_OF[b.section],
          dia: Number(entry.dia),
          start: at(entry.fecha, b.start),
          end: at(entry.fecha, b.end),
          examAt: b.quizStartTime ? at(entry.fecha, b.quizStartTime) : null,
        }))
        .sort((a, b) => a.start - b.start);

// The class in session, or the next one there is. `changed` is that one date's own bell schedule, if it has one.
export const sessionAt = (t, { calendar, blocks, changed }) => {
  const today = dateOf(t);
  const days = [...(calendar || [])].filter((d) => d.fecha >= today).sort((a, b) => a.fecha.localeCompare(b.fecha));
  for (const day of days) {
    const session = sessionsOn(day, day.fecha === today ? mergeScheduleBlocks(blocks, changed) : blocks).find((s) => t < s.end + GRACE);
    if (session) return session;
  }
  return null;
};

export const phaseAt = (t, session) => (t < session.start ? 'antes' : t < session.end ? 'clase' : 'fin');

export const LABELS = {
  evaluacion: 'Examen', repaso: 'Último repaso', calentamiento: 'Calentamiento', curiosidad: 'Curiosidad', gramatica: 'Gramática',
  practica: 'Práctica', oraciones: 'Pizarra', conversacion: 'Conversación', video: 'Video', musica: 'Música', lectura: 'Lectura',
  audio: 'Radio', cultura: 'Cultura', destacado: 'Destacado', libre: 'Tiempo de trabajo', cierre: 'Antes de salir',
};
const MINUTES = { ...DEFAULT_DURATIONS, conversacion: 15, video: 8, musica: 5, lectura: 15, audio: 10, cultura: 10, cierre: 5 };

const titles = (list, field) => list.map((x) => x[field]).filter(Boolean).join(' · ');
const plain = (text) => (text || '').replace(/\*\*|__|<[^>]+>/g, '').split('\n')[0].replace(/\s*\([^)]*\)\s*$/, '').trim();

// Makes a day last as long as its class. A full one gives up a little of everything except the exam;
// a light one gets time to work before the goodbye.
const FIXED = ['repaso', 'evaluacion', 'cierre'];
const fit = (items, room) => {
  const sum = (list) => list.reduce((all, i) => all + i.minutes, 0);
  const free = room - sum(items);
  if (free >= 10) return [...items.slice(0, -1), { key: 'libre', kind: 'libre', label: LABELS.libre, title: 'Rutas, prácticas o tarea', minutes: free, href: '/rutas' }, ...items.slice(-1)];
  if (free >= 0) return items;
  const loose = items.filter((i) => !FIXED.includes(i.kind));
  const share = (sum(loose) + free) / sum(loose);
  const next = items.map((i) => (FIXED.includes(i.kind) ? i : { ...i, minutes: Math.max(3, Math.floor(i.minutes * share)) }));
  const left = room - sum(next); // the minutes lost in rounding go to the first ones
  return next.map((i) => (!FIXED.includes(i.kind) && loose.findIndex((x) => x.key === i.key) < left ? { ...i, minutes: i.minutes + 1 } : i));
};

// The day's activities, from the same data as the lesson plan and in its order.
export const agendaOf = (view, session, exams) => {
  const { course, dia } = session;
  const { videos, conversaciones, musica, cultura, lecturas, audio } = view.actividades;
  const item = (kind, title, more = {}) => ({ key: more.id ? `${kind}:${more.id}` : kind, kind, label: LABELS[kind], title, minutes: MINUTES[kind], ...more });
  const grammar = view.gramatica[0];
  const note = normalizeGrammarId((grammar?.enlaces || '').split(',')[0]);
  const groups = {
    evaluacion: exams.length
      ? [
          // An exam opens a few minutes after the bell, so there is time for one last look.
          session.examAt - session.start >= 2 * MIN && exams.some((e) => !e.oral) && item('repaso', exams[0].label, { minutes: Math.round((session.examAt - session.start) / MIN) }),
          item('evaluacion', exams.map((e) => `${e.label}${e.oral ? ' (oral)' : ''}`).join(' · ')),
        ]
      : [],
    calentamiento: [view.calentamiento.verbs.length + view.calentamiento.vocab.length > 0 && item('calentamiento', titles(view.calentamiento.verbs, 'title') || 'Vocabulario', { href: `/calentamiento/${course}/${dia}` })],
    curiosidad: [view.curiosidad.length > 0 && item('curiosidad', titles(view.curiosidad, 'title'), { href: `/curiosidad-quiz/${view.curiosidad[0].id}`, image: view.curiosidad[0].img })],
    gramatica: [(grammar?.introText || grammar?.repasoText) && item('gramatica', plain(grammar.introText || grammar.repasoText), { href: note ? `/gramatica/${note}` : '/gramatica/dias' })],
    practica: [view.practica.length > 0 && item('practica', titles(view.practica, 'title'), { href: `/practica/tarjeta/${course}/${dia}` })],
    oraciones: [view.oraciones.length > 0 && item('oraciones', titles(view.oraciones, 'title') || 'Oraciones', { href: `/practica/oraciones/${course}/${dia}` })],
    actividades: [
      ...videos.map((v) => item('video', v.title, { id: v.id, href: `/cine/${v.id}`, image: videoPictures(videoSource(v.video_url), v.thumbnail_url)?.[0] })),
      ...conversaciones.map((c) => item('conversacion', c.titulo, { id: c.id, href: c.externalLink || `/actividad/conversacion/${c.id}`, image: c.imagen })),
      ...musica.map((m) => item('musica', m.titulo, { id: m.id, href: `/musica/${m.id}`, image: m.imagen })),
      ...lecturas.map((l) => item('lectura', l.subtitulo || 'Lectura', { id: l.id, href: `/lectura/${l.id}` })),
      ...audio.map((a) => item('audio', a.title, { id: a.id, href: `/radio/${a.id}` })),
      ...cultura.map((c) => item('cultura', c.titulo, { id: c.id, href: `/actividad/cultura/${c.id}`, image: c.header?.image || c.imagen })),
    ],
    destacado: [view.destacado.length > 0 && item('destacado', view.destacado.map((d) => d.titulo || d.header).join(' · '), { href: '/postales', image: view.destacado[0].image_url })],
  };
  return fit([...SECTION_DEFS.flatMap((s) => groups[s.key] || []).filter(Boolean), item('cierre', 'Tarea y despedida')], Math.round((session.end - session.start) / MIN));
};

// What the teacher changed for that day: { order: [key], minutes: { key: n }, hidden: [key], extra: [{ key, label, minutes }] }.
// Anything new on the site since then goes just before the goodbye.
export const withPlan = (items, plan) => {
  if (!plan) return items;
  const all = [...items, ...(plan.extra || []).map((x) => ({ kind: 'otro', title: '', ...x }))].map((i) => ({ ...i, minutes: plan.minutes?.[i.key] ?? i.minutes, hidden: plan.hidden?.includes(i.key) || false }));
  const place = new Map((plan.order || []).map((key, i) => [key, i]));
  const last = place.get('cierre') ?? 999;
  const rank = (i) => place.get(i.key) ?? last - 0.5;
  return all.map((i, n) => [i, n]).sort(([a, x], [b, y]) => rank(a) - rank(b) || x - y).map(([i]) => i);
};
export const planOf = (items) => ({
  order: items.map((i) => i.key),
  minutes: Object.fromEntries(items.map((i) => [i.key, i.minutes])),
  hidden: items.filter((i) => i.hidden).map((i) => i.key),
  extra: items.filter((i) => i.kind === 'otro').map(({ key, label, minutes }) => ({ key, label, minutes })),
});

// Where class is. `anchor` is the last thing the teacher did ({ key, since, extra minutes }); without
// one, the first activity starts at the bell. With `auto`, each activity gives way to the next when its
// minutes run out; without it, the clock goes over. The last one always lasts until the bell.
export const runAt = (t, items, session, anchor, auto) => {
  const end = items.length - 1;
  let i = Math.max(0, items.findIndex((x) => x.key === anchor?.key));
  const known = items[i]?.key === anchor?.key;
  let since = known ? anchor.since : session.start;
  let extra = (known && anchor.extra) || 0;
  const until = () => (i === end ? Math.max(session.end, since + 1) : since + (items[i].minutes + extra) * MIN);
  while (auto && i < end && t >= until()) {
    since = until();
    i += 1;
    extra = 0;
  }
  const current = { key: items[i].key, since, extra, until: until() };
  let from = Math.max(current.until, Math.min(t, session.end));
  const rows = items.map((item, n) => {
    if (n < i) return { ...item, state: 'hecho' };
    if (n === i) return { ...item, state: 'ahora', from: since, to: current.until };
    const row = { ...item, state: 'luego', from, to: from + item.minutes * MIN };
    from = row.to;
    return row;
  });
  return { index: i, current, rows };
};

export const minutesOf = (items) => items.filter((i) => !i.hidden).reduce((sum, i) => sum + i.minutes, 0);

// The class after this one, the next homework already given, and the next exam.
export const aheadOf = (session, { calendar, tareas, quizzes }) => {
  const later = classMeetings(calendar, session.section).filter((d) => d.fecha > session.date);
  const exam = quizzes.flatMap((q) => q.dates.filter((d) => d > session.date).map((date) => ({ date, label: q.circle.evalLabel, oral: q.oral }))).sort((a, b) => a.date.localeCompare(b.date))[0];
  const given = (tareas || []).filter((x) => Number(x.day_due) > session.dia && Number(x.day_assigned || 0) <= session.dia);
  const due = later.find((d) => given.some((x) => Number(x.day_due) === Number(d.dia)));
  return { next: later[0], exam, homework: due && { date: due.fecha, titles: given.filter((x) => Number(x.day_due) === Number(due.dia)).map((x) => x.titulo.trim()) } };
};

export const clock = (t) => {
  const d = new Date(t);
  return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const countdown = (ms) => {
  const s = Math.ceil(Math.abs(ms) / 1000);
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const dayName = (date, options = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(`${date}T12:00:00`).toLocaleDateString('es', options);

// One a day, with what it means in easy Spanish.
export const REFRANES = [
  ['Poco a poco', 'se va lejos.', 'Con calma y paciencia, llegas.'],
  ['Querer', 'es poder.', 'Si de verdad lo quieres, lo haces.'],
  ['Más vale tarde', 'que nunca.', 'Es mejor hacerlo tarde que no hacerlo.'],
  ['El que busca,', 'encuentra.', 'Si trabajas para algo, lo consigues.'],
  ['La práctica', 'hace al maestro.', 'Nadie aprende sin practicar.'],
  ['No hay mal', 'que por bien no venga.', 'De algo malo puede salir algo bueno.'],
  ['Dos cabezas', 'piensan mejor que una.', 'Es mejor trabajar con otra persona.'],
  ['Camarón que se duerme,', 'se lo lleva la corriente.', 'Si no prestas atención, pierdes tu oportunidad.'],
  ['En boca cerrada', 'no entran moscas.', 'A veces es mejor no hablar.'],
  ['A mal tiempo,', 'buena cara.', 'Sé positivo cuando las cosas van mal.'],
  ['Cada cabeza', 'es un mundo.', 'Todos pensamos de una forma diferente.'],
  ['Quien no arriesga,', 'no gana.', 'Sin riesgo no hay premio.'],
  ['Barriga llena,', 'corazón contento.', 'Cuando comes bien, estás feliz.'],
  ['De tal palo,', 'tal astilla.', 'Los hijos son como sus padres.'],
  ['Al pan, pan,', 'y al vino, vino.', 'Di las cosas como son.'],
  ['No dejes para mañana', 'lo que puedes hacer hoy.', 'Hazlo ahora, no después.'],
  ['Perro que ladra', 'no muerde.', 'Quien habla mucho, a veces hace poco.'],
  ['Más vale pájaro en mano', 'que cien volando.', 'Lo seguro es mejor que lo posible.'],
  ['Dime con quién andas', 'y te diré quién eres.', 'Tus amigos dicen mucho de ti.'],
  ['Al mal paso,', 'darle prisa.', 'Si algo es difícil, hazlo rápido y ya.'],
];
