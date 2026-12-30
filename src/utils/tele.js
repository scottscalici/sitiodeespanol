import { SECTION_DEFS } from './lessonPlanSections';
import { classMeetings, meetsOn, sectionKey } from './classQuizzes';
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
        .filter((b) => COURSE_OF[b.section] && b.section.endsWith(entry.ciclo) && meetsOn(entry, b.section) && b.start && b.end)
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
  evaluacion: 'Prueba', calentamiento: 'Calentamiento', curiosidad: 'Curiosidad', gramatica: 'Gramática',
  practica: 'Práctica', oraciones: 'Pizarra', conversacion: 'Conversación', video: 'Video', musica: 'Música', lectura: 'Lectura',
  audio: 'Radio', cultura: 'Cultura', destacado: 'Destacado', errores: 'Repaso', cierre: 'Antes de salir',
};
// Only the start of class runs on a clock: the exam (its own start time and limit), then these.
// How long anything else takes changes every day, so it stays in front until the teacher moves on.
const MINUTES = { calentamiento: 10, errores: 10, curiosidad: 10 };
const LIMIT = 10; // a written exam without a time limit saved

const titles = (list, field) => list.map((x) => x[field]).filter(Boolean).join(' · ');
const plain = (text) => (text || '').replace(/\*\*|__|<[^>]+>/g, '').split('\n')[0].replace(/\s*\([^)]*\)\s*$/, '').trim();

// When today's written exam opens, a few minutes after the bell. An oral one has no set time.
export const pruebaAt = (items, session) => (items?.some((i) => i.key === 'evaluacion' && !i.hidden && i.data.some((e) => !e.oral)) ? session.examAt : null);

// The destacado isn't a task: it hangs beside the row of activities and never takes a turn. It is
// always last in the list, after the goodbye.
export const isAside = (i) => i.kind === 'destacado';

// The day's activities, from the same data as the lesson plan and in its order. `data` is what
// each one's own screen shows.
export const agendaOf = (view, session, exams) => {
  const { course, dia } = session;
  const { videos, conversaciones, musica, cultura, lecturas, audio } = view.actividades;
  const item = (kind, title, more = {}) => ({ key: more.id ? `${kind}:${more.id}` : kind, kind, label: LABELS[kind], title, minutes: MINUTES[kind] || 0, usual: more.minutes ?? (MINUTES[kind] || 0), ...more });
  const grammar = view.gramatica[0];
  const note = normalizeGrammarId((grammar?.enlaces || '').split(',')[0]);
  // Its mistakes are saved while they work, so the Repaso comes right after the calentamiento. On a
  // day without verbs there is nothing to go over yet, so it waits until the end.
  const verbs = view.calentamiento.verbs.length > 0;
  const repaso = item('errores', 'Los errores de hoy, corregidos', { data: view });
  const groups = {
    evaluacion: exams.length
      ? [
          item('evaluacion', exams.map((e) => `${e.label}${e.oral ? ' (oral)' : ''}`).join(' · '), {
            data: exams,
            minutes: Math.round(exams.reduce((sum, e) => sum + (e.oral ? 0 : e.minutes || LIMIT), 0)),
          }),
        ]
      : [],
    calentamiento: [view.calentamiento.verbs.length + view.calentamiento.vocab.length > 0 && item('calentamiento', titles(view.calentamiento.verbs, 'title') || 'Vocabulario', { href: `/calentamiento/${course}/${dia}`, data: view.calentamiento }), verbs && repaso],
    curiosidad: [view.curiosidad.length > 0 && item('curiosidad', titles(view.curiosidad, 'title'), { href: `/curiosidad-quiz/${view.curiosidad[0].id}`, image: view.curiosidad[0].img, data: view.curiosidad })],
    gramatica: [(grammar?.introText || grammar?.repasoText) && item('gramatica', plain(grammar.introText || grammar.repasoText), { href: note ? `/gramatica/${note}` : '/gramatica/dias', data: grammar })],
    practica: [view.practica.length > 0 && item('practica', titles(view.practica, 'title'), { href: `/practica/tarjeta/${course}/${dia}`, data: view.practica })],
    oraciones: [view.oraciones.length > 0 && item('oraciones', titles(view.oraciones, 'title') || 'Oraciones', { href: `/practica/oraciones/${course}/${dia}`, data: view.oraciones })],
    actividades: [
      ...videos.map((v) => item('video', v.title, { id: v.id, data: v, href: `/cine/${v.id}`, image: videoPictures(videoSource(v.video_url), v.thumbnail_url)?.[0] })),
      ...conversaciones.map((c) => item('conversacion', c.titulo, { id: c.id, data: c, href: c.externalLink || `/actividad/conversacion/${c.id}`, image: c.imagen })),
      ...musica.map((m) => item('musica', m.titulo, { id: m.id, data: m, href: `/musica/${m.id}`, image: m.imagen })),
      ...lecturas.map((l) => item('lectura', l.subtitulo || 'Lectura', { id: l.id, data: l, href: `/lectura/${l.id}` })),
      ...audio.map((a) => item('audio', a.title, { id: a.id, data: a, href: `/radio/${a.id}` })),
      ...cultura.map((c) => item('cultura', c.titulo, { id: c.id, data: c, href: `/actividad/cultura/${c.id}`, image: c.header?.image || c.imagen })),
    ],
  };
  return [...SECTION_DEFS.flatMap((s) => groups[s.key] || []).filter(Boolean), ...(verbs ? [] : [repaso]), item('cierre', 'Tarea y despedida'),
    ...(view.destacado.length ? [item('destacado', view.destacado.map((d) => d.titulo || d.header).join(' · '), { href: '/postales', image: view.destacado[0].image_url, data: view.destacado })] : [])];
};

// Another class to look at: that section's next meeting, or `steps` meetings from `date`.
export const meetingOf = (calendar, section, date, steps = 0) => {
  const days = classMeetings(calendar, section);
  const from = days.findIndex((d) => d.fecha >= date);
  return days[(from < 0 ? days.length - 1 : from) + steps];
};

// What the teacher changed for that day: { order: [key], minutes: { key: n, 0 for no clock }, hidden: [key], extra: [{ key, label, minutes }] }.
// Anything new on the site since then goes just before the goodbye.
export const withPlan = (items, plan) => {
  if (!plan) return items;
  const all = [...items, ...(plan.extra || []).map((x) => ({ kind: 'otro', title: '', ...x }))].map((i) => ({ ...i, minutes: plan.minutes?.[i.key] ?? i.minutes, hidden: plan.hidden?.includes(i.key) || false }));
  const place = new Map((plan.order || []).map((key, i) => [key, i]));
  const last = place.get('cierre') ?? 999;
  const rank = (i) => (isAside(i) ? 1000 : place.get(i.key) ?? last - 0.5);
  return all.map((i, n) => [i, n]).sort(([a, x], [b, y]) => rank(a) - rank(b) || x - y).map(([i]) => i);
};
export const planOf = (items) => ({
  order: items.map((i) => i.key),
  minutes: Object.fromEntries(items.filter((i) => i.minutes !== i.usual).map((i) => [i.key, i.minutes])),
  hidden: items.filter((i) => i.hidden).map((i) => i.key),
  extra: items.filter((i) => i.kind === 'otro').map(({ key, label, minutes }) => ({ key, label, minutes })),
});

// Which app is in front. `anchor` is the last thing the teacher did ({ key, since, extra minutes });
// without one, the first is in front from the bell. With `auto`, the exam comes to the front when it
// opens (`opensAt`), and anything with minutes gives way to the next when they run out. The rest wait
// for the teacher. The last one lasts until the bell.
export const runAt = (t, items, session, anchor, auto, opensAt) => {
  const end = items.length - 1;
  const exam = items.findIndex((x) => x.key === 'evaluacion');
  let i = Math.max(0, items.findIndex((x) => x.key === anchor?.key));
  const known = items[i]?.key === anchor?.key;
  let since = known ? anchor.since : session.start;
  let extra = (known && anchor.extra) || 0;
  if (auto && opensAt && t >= opensAt && since < opensAt) {
    i = exam;
    since = opensAt;
    extra = 0;
  }
  const until = () => {
    if (i === end) return Math.max(session.end, since + 1);
    if (!items[i].minutes && !extra) return null;
    return (i === exam && opensAt ? Math.max(since, opensAt) : since) + (items[i].minutes + extra) * MIN;
  };
  while (auto && i < end && items[i].minutes && t >= until()) {
    since = until();
    i += 1;
    extra = 0;
  }
  const current = { key: items[i].key, since, extra, until: until() };
  let from = current.until && Math.max(current.until, Math.min(t, session.end));
  const rows = items.map((item, n) => {
    if (n < i) return { ...item, state: 'hecho' };
    if (n === i) return { ...item, state: 'ahora', from: since, to: current.until };
    const row = { ...item, state: 'luego', from };
    from = from && item.minutes ? from + item.minutes * MIN : null;
    return row;
  });
  return { index: i, current, rows };
};

// The class after this one, the next homework already given, and the next exam.
export const aheadOf = (session, { calendar, tareas, quizzes }) => {
  const later = classMeetings(calendar, session.section).filter((d) => d.fecha > session.date);
  const exam = quizzes.flatMap((q) => q.dates.filter((d) => d > session.date).map((date) => ({ date, label: q.circle.evalLabel, oral: q.oral }))).sort((a, b) => a.date.localeCompare(b.date))[0];
  const given = (tareas || []).filter((x) => Number(x.day_due) > session.dia && Number(x.day_assigned || 0) <= session.dia);
  const due = later.find((d) => given.some((x) => Number(x.day_due) === Number(d.dia)));
  return { next: later[0], exam, homework: due && { date: due.fecha, titles: given.filter((x) => Number(x.day_due) === Number(due.dia)).map((x) => x.titulo.trim()) } };
};

// 24-hour time, on purpose: how the Spanish-speaking world writes it.
export const clock = (t) => {
  const d = new Date(t);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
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
