import { fetchAssignedLecturas } from './lecturas';
import { getCachedCollection, getCachedDoc, getCachedBucketedCollection } from './firestoreCache';

// Data source for the public, no-login Schoology parent page
// (src/student/PublicPlanPage.jsx) — deliberately NOT a reuse of
// useLessonPlanData.js's useRawLessonPlanData, which also fetches
// practice_cards/dailyVocabWarmups/sentence_sets/audio_clips/the Recreo
// games (juego_senordle/atandocabos/eslabones). Those collections hold
// real question-and-answer content nobody signed off on making publicly
// queryable — only the collections explicitly confirmed with Scott (see
// firestore.rules' "PUBLIC SCHOOLOGY PARENT PAGE" block) are fetched here.
// A collection this file doesn't touch simply has no section on the
// public page at all, rather than being silently included with its
// answers exposed.
export const fetchPublicPlanRaw = async () => {
  const configDoc = await getCachedDoc('config', 'academic_year_2026_2027');
  const calendarMap = {};
  const rawDatesMap = {};
  (configDoc?.map || []).forEach((item) => {
    if (item.dia === null || item.dia === undefined) return;
    const dayNum = Number(item.dia);
    if (!calendarMap[dayNum]) calendarMap[dayNum] = [];
    if (!rawDatesMap[dayNum]) rawDatesMap[dayNum] = [];
    let formatted = item.fecha;
    if (item.fecha && item.fecha.includes('-')) {
      const parts = item.fecha.split('-');
      if (parts.length === 3) formatted = `${parts[1]}/${parts[2]}`;
    }
    calendarMap[dayNum].push(`${formatted}${item.ciclo ? ` (${item.ciclo})` : ''}`);
    if (item.fecha) rawDatesMap[dayNum].push(item.fecha);
  });

  const [
    calentamientos, curiosidades, tareasDoc, evaluacionesDoc, gramaticaDoc, anuncios,
    destacados, videos, conversaciones, musica, cultura, lecturasMasterDoc,
  ] = await Promise.all([
    getCachedCollection('calentamientos'),
    getCachedBucketedCollection('curiosidades'),
    getCachedDoc('curriculum_tracks', 'tareas_master'),
    getCachedDoc('curriculum_tracks', 'evaluaciones_master'),
    getCachedDoc('curriculum_tracks', 'gramatica_master'),
    getCachedCollection('anuncios'),
    getCachedBucketedCollection('destacado_diario'),
    getCachedCollection('videos'),
    getCachedCollection('conversaciones'),
    getCachedCollection('musica'),
    getCachedCollection('culture'),
    getCachedDoc('curriculum_tracks', 'lecturas_master'),
  ]);

  const lecturasById = await fetchAssignedLecturas(lecturasMasterDoc);

  return {
    calendarMap, rawDatesMap,
    calentamientos, curiosidades,
    tareas: { s2: tareasDoc?.s2 || [], s4: tareasDoc?.s4 || [] },
    evaluaciones: { s2: evaluacionesDoc?.s2 || [], s4: evaluacionesDoc?.s4 || [] },
    gramatica: { s2: gramaticaDoc?.s2 || [], s4: gramaticaDoc?.s4 || [] },
    anuncios, destacados, videos, conversaciones, musica, cultura,
    lecturasMaster: lecturasMasterDoc || {}, lecturasById,
  };
};

// Pure function — same "active today" filtering `computeLessonPlanDay`
// (useLessonPlanData.js) uses, but the per-section content is trimmed to
// what's safe for an anonymous public reader: titles, counts and labels
// only — never a question's prompt/answer, never `teacher_notes` (the one
// curiosidades field that's explicitly teacher-only; `student_note` is
// the field meant for student/parent eyes), never a warm-up's actual word
// list. No práctica/oraciones/audio section at all, since those
// collections aren't fetched above.
export const computePublicPlanDay = (raw, course, selectedDay) => {
  const dateStrings = raw.calendarMap[selectedDay] || [];
  const activeDatesDisplay = dateStrings.length > 0 ? dateStrings.join(' & ') : 'Fecha por confirmar';
  const rawDates = raw.rawDatesMap[selectedDay] || [];

  const activeCalentamientoVerbs = raw.calentamientos.filter((c) => c.course === course && Number(c.dia) === selectedDay);
  const activeCuriosidades = raw.curiosidades.filter((c) => (course === 's2' ? c.s2_dia === selectedDay : c.s4_dia === selectedDay));
  const activeGramatica = (raw.gramatica[course] || []).filter((g) => Number(g.dia) === selectedDay);
  const activeEvaluaciones = (raw.evaluaciones[course] || []).filter((e) => Number(e.dia) === selectedDay && e.label && e.label !== 'Nada');

  const tareasForCourse = raw.tareas[course] || [];
  const tareasDueToday = tareasForCourse.filter((t) => Number(t.day_due) === selectedDay);
  const tareasAssignedTodayDueLater = tareasForCourse.filter((t) => Number(t.day_assigned) === selectedDay && Number(t.day_due) > selectedDay);

  const activeAnuncios = raw.anuncios.filter(
    (a) => (a.courses || []).includes(course) && rawDates.some((d) => d >= a.start_date && d <= a.end_date)
  );

  const activeDestacados = raw.destacados.filter((d) => {
    if (Number(d.dia) !== selectedDay) return false;
    if (!d.course) return true;
    return Array.isArray(d.course) ? d.course.includes(course) : d.course === course;
  });

  const byCourseDay = (item) => (item.courses || []).includes(course) && (item.dias || []).map(Number).includes(selectedDay);
  const activeConversaciones = raw.conversaciones.filter(byCourseDay);
  const activeMusica = raw.musica.filter(byCourseDay);
  const activeCultura = raw.cultura.filter(byCourseDay);
  const activeVideos = raw.videos.filter((v) => (v.tags || []).includes(course) && Number(v.dia) === selectedDay);

  const lecturaIdsToday = raw.lecturasMaster?.[course]?.[String(selectedDay)] || [];
  const activeLecturas = lecturaIdsToday.map((id) => ({ id, ...(raw.lecturasById[id] || {}) }));

  const hasAnyContent =
    activeCalentamientoVerbs.length + activeCuriosidades.length + activeGramatica.length +
    activeEvaluaciones.length + activeDestacados.length + activeConversaciones.length +
    activeMusica.length + activeCultura.length + activeVideos.length + activeLecturas.length +
    tareasDueToday.length + tareasAssignedTodayDueLater.length > 0;

  return {
    dia: selectedDay,
    activeDatesDisplay,
    hasAnyContent,
    calentamiento: activeCalentamientoVerbs.length,
    curiosidad: activeCuriosidades.map((c) => ({ id: c.id, title: c.title, student_note: c.student_note || '' })),
    gramatica: activeGramatica.map((g) => ({ introText: g.introText || '', repasoText: g.repasoText || '' })),
    evaluacion: activeEvaluaciones.map((e) => e.label),
    tarea: {
      dueToday: tareasDueToday.map((t) => ({ titulo: t.titulo, tipo: t.tipo })),
      assignedTodayDueLater: tareasAssignedTodayDueLater.map((t) => ({ titulo: t.titulo, tipo: t.tipo, day_due: t.day_due })),
    },
    anuncios: activeAnuncios.map((a) => a.text),
    destacado: activeDestacados.map((d) => ({
      header: d.header || d.type,
      location: d.location || '',
      content: d.content?.spanish || d.body_es || '',
      word_of_the_day: d.word_of_the_day || null,
    })),
    actividades: {
      videos: activeVideos.map((v) => v.title),
      conversaciones: activeConversaciones.map((c) => c.titulo),
      musica: activeMusica.map((m) => m.titulo),
      cultura: activeCultura.map((c) => c.titulo),
      lecturas: activeLecturas.map((l) => l.subtitulo || 'Comprensión de Lectura'),
    },
  };
};

// Same "most recent calendar entry on/before today" rule
// useLessonPlanData.js's resolveTodayDia uses.
export const resolvePublicTodayDia = (rawDatesMap) => {
  const todayStr = new Date().toLocaleDateString('en-CA');
  let best = null;
  Object.entries(rawDatesMap).forEach(([dayNum, fechas]) => {
    fechas.forEach((fecha) => {
      if (fecha && fecha <= todayStr && (!best || fecha > best.fecha)) best = { dia: Number(dayNum), fecha };
    });
  });
  return best ? best.dia : null;
};
