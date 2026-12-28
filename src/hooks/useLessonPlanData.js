import { fetchAssignedLecturas } from '../utils/lecturas';
import { useState, useEffect } from 'react';
import { getCachedCollection, getCachedDoc, getCachedBucketedCollection } from '../utils/firestoreCache';
import { fetchClips } from '../utils/clips';

// Fetches the full raw read set a Lesson Plan view needs — every course,
// every day, all at once — so any number of day views can be computed from
// it client-side without a second Firestore round trip. Shared by
// useLessonPlanData (one day) and useLessonPlanRange (a range of days, for
// the multi-day overview printout). Uses the shared Firestore cache
// (getCachedCollection/getCachedDoc) so mounting several of these in the
// same session only pays the read cost once.
// Exported (unlike before) so a consumer that needs the full, un-filtered
// collections themselves — e.g. to build a "pick any item" dropdown, or to
// write back to one — can get them from the same shared fetch/cache this
// hook already uses, instead of issuing its own parallel queries.
// `refreshKey` (optional) lets a caller force a fresh refetch after writing
// — bump it (e.g. a counter state incremented post-write) once the write's
// own cache-invalidation call has cleared the stale entry. Existing callers
// that never pass one are unaffected: `undefined` never changes, so the
// effect still only runs once, exactly as before.
// `games: false` skips the daily games, which only DailyControlPanel shows.
export const useRawLessonPlanData = (refreshKey, { games = true } = {}) => {
  const [loading, setLoading] = useState(true);
  const [raw, setRaw] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const fetchAll = async () => {
      try {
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
          calentamientos, vocabWarmups, practiceCards, sentenceSets,
          curiosidades, tareasDoc, evaluacionesDoc, gramaticaDoc, anuncios,
          destacados, videos, conversaciones, musica, cultura,
          lecturasMasterDoc, audioClips,
          senordle, atandoCabos, eslabones,
        ] = await Promise.all([
          getCachedCollection('calentamientos'),
          getCachedCollection('dailyVocabWarmups'),
          getCachedCollection('practice_cards'),
          getCachedCollection('sentence_sets'),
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
          fetchClips(),
          // Recreo (Señordle/Atando Cabos/Eslabones) — these games key by real
          // calendar date, not día number, so nothing here feeds
          // computeLessonPlanDay; a consumer that wants "what would a student
          // see today" looks these up itself via rawDatesMap's real date(s)
          // for the selected día. Only DailyControlPanel does this today.
          games ? getCachedBucketedCollection('juego_senordle') : [],
          games ? getCachedCollection('juego_atandocabos') : [],
          games ? getCachedCollection('juego_eslabones') : [],
        ]);

        if (cancelled) return;
        const lecturasById = await fetchAssignedLecturas(lecturasMasterDoc);

        setRaw({
          calendarMap, rawDatesMap,
          calentamientos, vocabWarmups, practiceCards, sentenceSets, curiosidades,
          tareas: { s2: tareasDoc?.s2 || [], s4: tareasDoc?.s4 || [] },
          evaluaciones: { s2: evaluacionesDoc?.s2 || [], s4: evaluacionesDoc?.s4 || [] },
          gramatica: { s2: gramaticaDoc?.s2 || [], s4: gramaticaDoc?.s4 || [] },
          anuncios, destacados, videos, conversaciones, musica, cultura,
          lecturasMaster: lecturasMasterDoc || {}, lecturasById, audioClips,
          senordle, atandoCabos, eslabones,
        });
      } catch (err) {
        console.error('Error loading lesson plan data:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchAll();
    return () => { cancelled = true; };
  }, [refreshKey, games]);

  return { loading: loading || !raw, raw };
};

// Pure function: given the raw read set and one course+day, computes that
// day's view — every `active*` filter the daily page and the formal
// printout both need. Factored out of the hook so a multi-day view (the
// overview printout) can call it once per day in a plain loop instead of
// calling a hook N times, which the rules of hooks don't allow.
export const computeLessonPlanDay = (raw, course, selectedDay) => {
  const dateStrings = raw.calendarMap[selectedDay] || [];
  const activeDatesDisplay = dateStrings.length > 0 ? dateStrings.join(' & ') : 'Fecha por confirmar';
  const rawDates = raw.rawDatesMap[selectedDay] || [];

  const activeCalentamientoVerbs = raw.calentamientos.filter((c) => c.course === course && Number(c.dia) === selectedDay);
  const activeCalentamientoVocab = raw.vocabWarmups.filter((v) => v.course === course && Number(v.dia) === selectedDay);
  const verbList = activeCalentamientoVerbs.flatMap((c) => c.bakedQuestions || []).map((q) => `${q.sujeto} ${q.palabra}`).join(', ');
  const vocabList = activeCalentamientoVocab.flatMap((v) => v.sequence || []).map((w) => w.palabra).join(', ');

  const activePracticeCards = raw.practiceCards.filter(
    (p) =>
      (p.course === course && Number(p.dia) === selectedDay) ||
      (p.assignments || []).some((a) => a.course === course && Number(a.dia) === selectedDay)
  );
  const activeSentenceSets = raw.sentenceSets.filter((s) => (s.assignments || []).some((a) => a.course === course && Number(a.dia) === selectedDay));
  const activeCuriosidades = raw.curiosidades.filter((c) => (course === 's2' ? c.s2_dia === selectedDay : c.s4_dia === selectedDay));
  const activeGramatica = (raw.gramatica[course] || []).filter((g) => Number(g.dia) === selectedDay);
  const activeEvaluaciones = (raw.evaluaciones[course] || []).filter((e) => Number(e.dia) === selectedDay && e.label && e.label !== 'Nada');

  // Materials aren't a per-course constant — they're read off whatever
  // tarea got assigned that day (logged in Tareas even when it's actually
  // done in class, in case a student doesn't finish) that names a resource.
  const tareasForCourse = raw.tareas[course] || [];
  const tareasDueToday = tareasForCourse.filter((t) => Number(t.day_due) === selectedDay);
  const tareasAssignedTodayDueLater = tareasForCourse.filter((t) => Number(t.day_assigned) === selectedDay && Number(t.day_due) > selectedDay);
  const tareasAssignedToday = tareasForCourse.filter((t) => Number(t.day_assigned) === selectedDay);
  const materialesHoy = tareasAssignedToday.filter((t) => /KWL|VHL/i.test(t.titulo || ''));

  // Anuncios are matched by actual calendar date (not día number) — a día
  // can resolve to two real dates (one per A/B ciclo), so an announcement
  // active on either one counts as active today.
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
  const activeAudio = (raw.audioClips || []).filter((a) => (a.tags || []).includes(course) && Number(a.dia) === selectedDay);

  const lecturaIdsToday = raw.lecturasMaster?.[course]?.[String(selectedDay)] || [];
  const activeLecturas = lecturaIdsToday.map((id) => ({ id, ...(raw.lecturasById[id] || {}) }));

  return {
    loading: false,
    activeDatesDisplay,
    calentamiento: { verbs: activeCalentamientoVerbs, vocab: activeCalentamientoVocab, verbList, vocabList },
    oraciones: activeSentenceSets,
    curiosidad: activeCuriosidades,
    gramatica: activeGramatica,
    evaluacion: activeEvaluaciones,
    practica: activePracticeCards,
    tarea: { dueToday: tareasDueToday, assignedTodayDueLater: tareasAssignedTodayDueLater, materialesHoy },
    anuncios: activeAnuncios,
    destacado: activeDestacados,
    actividades: { videos: activeVideos, conversaciones: activeConversaciones, musica: activeMusica, cultura: activeCultura, lecturas: activeLecturas, audio: activeAudio },
  };
};

// Resolves "today" to a día number from the calendar's raw per-día fecha
// lists (rawDatesMap: dayNum -> [fecha, ...], one entry per ciclo) — same
// "most recent calendar entry on/before today" rule useGymData uses for the
// student Dashboard's liveDia. Not cycle-filtered: a día can carry two
// dates, one per ciclo, and either landing on/before today should count for
// an admin view covering both. Returns null (never 1) while nothing has
// happened yet, so a caller can tell "no calendar data" apart from "today
// really is day 1" and leave its own default alone in the former case.
// Exported so a consumer that only holds `raw` (e.g. via useRawLessonPlanData
// directly, like DailyControlPanel) can compute it too, not just the two
// wrapper hooks below that already return it as `todayDia`.
export const resolveTodayDia = (rawDatesMap) => {
  const todayStr = new Date().toLocaleDateString('en-CA');
  let best = null;
  Object.entries(rawDatesMap).forEach(([dayNum, fechas]) => {
    fechas.forEach((fecha) => {
      if (fecha && fecha <= todayStr && (!best || fecha > best.fecha)) best = { dia: Number(dayNum), fecha };
    });
  });
  return best ? best.dia : null;
};

// Everything a Lesson Plan view (daily working page or the formal printout)
// needs for one course+day — same public shape this hook always had, now
// just a thin wrapper over useRawLessonPlanData + computeLessonPlanDay, plus
// `todayDia` so a page can default its day picker to today instead of Día 1.
export const useLessonPlanData = (course, selectedDay) => {
  const { loading, raw } = useRawLessonPlanData();
  if (loading) return { loading: true };
  return { ...computeLessonPlanDay(raw, course, selectedDay), todayDia: resolveTodayDia(raw.rawDatesMap) };
};

// Every day from startDay to endDay (inclusive) for one course, computed
// from a single shared fetch — for the multi-day overview printout, so
// printing a 5-day range doesn't cost 5x the Firestore reads of the daily
// page (it costs the same one read set the daily page already does).
export const useLessonPlanRange = (course, startDay, endDay) => {
  const { loading, raw } = useRawLessonPlanData();
  if (loading) return { loading: true, days: [] };
  const [lo, hi] = startDay <= endDay ? [startDay, endDay] : [endDay, startDay];
  const days = [];
  for (let d = lo; d <= hi; d++) days.push({ dia: d, ...computeLessonPlanDay(raw, course, d) });
  return { loading: false, days, todayDia: resolveTodayDia(raw.rawDatesMap) };
};
