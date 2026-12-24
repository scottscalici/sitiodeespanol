import React, { useEffect, useState, useMemo } from 'react';
import { useGymData } from '../hooks/useGymData';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection, getCachedQuery, getCachedDoc } from '../utils/firestoreCache';
import { useActiveTheme, ThemeContext, ThemeStyleSync } from '../context/ThemeContext';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { getAssignedWarmups, getAssignedCuriosidades, buildWarmupBreakdown, weightedAverageFromBreakdown, vocabOnlyWarmupId } from '../utils/warmupBreakdown';
import { getAssignedDominioTasks, isArchivedAndVisible, fetchUnitProgressMeta, getUnitSummary } from '../utils/learningPathProgress';
import { isImageUrl } from '../utils/isImageUrl';
import { formatDueDate } from '../utils/formatDueDate';
import { withExtensions } from '../utils/homeworkExtension';
import { loadGoogleFont } from '../utils/loadGoogleFont';

// Components
import Header from '../components/Header';
import ThemeParticles from '../components/ThemeParticles';
import ThemeHeroBanner from '../components/ThemeHeroBanner';
import Evaluacion from '../components/Evaluacion';
import MissedQuizPrompt from '../components/makeup/MissedQuizPrompt';
import Countdown from '../components/Countdown';
import GamesSidebar from '../components/GamesSidebar';
import LearningPathTile from '../components/LearningPathTile';
import PracticeHubTile from '../components/PracticeHubTile';
import ActivityGrid from '../components/ActivityGrid';
import Estructura from '../components/Estructura';
import UtilityCard from '../components/UtilityCard';
import Destacado from '../components/Destacado';
import Curiosidad from '../components/Curiosidad';
import { CardCornerDecoration, CardOverlay, TypingDots } from '../components/CardDecorations';
import ImageCards from '../components/ImageCards';
import LecturaCard from '../components/LecturaCard';
import ResourceHub from '../components/ResourceHub';
import Anuncios from '../components/Anuncios';
import LeaderboardCard from '../components/LeaderboardCard';
import HallOfFameCard from '../components/HallOfFameCard';
import PracticeCard from '../components/PracticeCard';
import ReadingCard from '../components/ReadingCard';
import VocabFlashcard from '../components/VocabFlashcard';
import { ForgeHeatGauge, ForgePicture, ForgeStamp } from '../components/ForgeCardDecorations';

// Derives a thumbnail for the Video movie-theatre card's screen when a
// teacher never filled in `thumbnail_url` — the old TV-icon card could get
// away with no image at all, but a curtain reveal needs something real
// behind it. Only ever reads the real `video_url` (never `page_url`,
// which can point anywhere) — see `vid.raw.video_url` at the call site.
const getYoutubeThumbnail = (url) => {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : null;
};

const PLATFORM_TAREA_INFO = {
  VHL: {
    logo: 'https://raw.githubusercontent.com/scottscalici/imagenes/main/planes/vhl-logo.png',
    label: 'VHL Asignado',
    gradient: 'from-blue-700 via-indigo-900 to-slate-900',
    accent: 'text-blue-200',
  },
  KWL: {
    logo: 'https://raw.githubusercontent.com/scottscalici/imagenes/main/planes/kwl-logo.png',
    label: 'KWL Asignado',
    gradient: 'from-blue-700 via-indigo-900 to-slate-900',
    accent: 'text-blue-200',
  },
};

const NO_EVALS = []; // one stable list, so nothing below recalculates for it

// Scott's own three real sections worth previewing as — deliberately a
// fixed short list, not every section in the roster (she has other
// sections in there "for some other things" she doesn't need to preview).
const PREVIEW_SECTIONS = [
  { id: '1B', course: 's2', cycle: 'B' },
  { id: '4A', course: 's2', cycle: 'A' },
  { id: '4B', course: 's4', cycle: 'B' },
];

const Dashboard = () => {
  const { userData } = useAuth();
  const {
    theme: todayTheme,
    loaded: themeLoaded,
    resolveThemeForDate,
    isPreviewing,
    resolvedThemeId,
    manualThemeId,
    setManualTheme,
  } = useActiveTheme() || {};
  const isAdmin = userData?.role === 'admin';
  const [activeCourse, setActiveCourse] = useState(
    isAdmin ? sessionStorage.getItem('adminViewCourse') || 's4' : userData?.course || 's2'
  );
  // Lets an admin see the Dashboard exactly as a real student in one of
  // these three sections would (course + A/B cycle together) — admin-only,
  // see PREVIEW_SECTIONS/onPreviewSection below and Header.jsx's toggle.
  const [previewSectionId, setPreviewSectionId] = useState(
    () => (isAdmin && sessionStorage.getItem('adminViewSection')) || null
  );
  // Kept for this browser tab, so coming back from an activity shows the class
  // it was opened from instead of jumping to s4.
  useEffect(() => {
    if (!isAdmin) return;
    sessionStorage.setItem('adminViewCourse', activeCourse);
    sessionStorage.setItem('adminViewSection', previewSectionId || '');
  }, [isAdmin, activeCourse, previewSectionId]);
  const previewSection = isAdmin ? PREVIEW_SECTIONS.find((p) => p.id === previewSectionId) : null;
  const onPreviewSection = (id) => {
    const next = id === previewSectionId ? null : id;
    setPreviewSectionId(next);
    const meta = PREVIEW_SECTIONS.find((p) => p.id === next);
    if (meta) setActiveCourse(meta.course);
  };
  // The student's own A/B block-schedule cycle (trailing letter of their
  // section, e.g. "4B" -> "B") — shared by useGymData's own "today's día"
  // calculation below and fechaByDia/maxAllowedDay further down, so all
  // three agree on which cycle's calendar entries apply to this student. A
  // picked preview section overrides this the same way it overrides course.
  const userCiclo = previewSection ? previewSection.cycle : userData?.section ? userData.section.slice(-1).toUpperCase() : 'A';
  const { data, loading, liveDia, setLiveDia, course } = useGymData(activeCourse, userCiclo);
  const navigate = useNavigate();

  // The day being viewed keeps ITS OWN calendar date's theme permanently —
  // browsing an old lesson day shows that day's era-correct theme instead of
  // whatever's seasonally active today.
  //
  // Cycle-aware: on an A/B block schedule, the SAME "día" number can appear
  // twice in the calendar with two different actual dates, one per cycle
  // (see `ciclo` on each entry) — e.g. día 42 might be an A-day on one date
  // and a B-day on another. Skipping the entry that doesn't match this
  // student's own cycle (same convention as maxAllowedDay below) means a
  // día resolves to the date THEY will actually see it on, not whichever
  // cycle's entry happened to come last in the calendar array.
  const fechaByDia = useMemo(() => {
    const map = {};
    (data?.cal || []).forEach((c) => {
      if (c.dia == null || !c.fecha) return;
      if (c.ciclo && c.ciclo !== userCiclo) return;
      map[Number(c.dia)] = c.fecha;
    });
    return map;
  }, [data?.cal, userCiclo]);

  // "Día N" plus its actual calendar date where possible (e.g. "Día 9 (28
  // sept)"), falling back to just "Día N" when that día isn't in the
  // calendar yet (a due date set further out than the calendar currently
  // covers). Keeping the día number is deliberate — it's still the label
  // students know — with the real date as a parenthetical to disambiguate
  // which day that is, especially on an A/B schedule where the same día
  // resolves to a different date for each cycle (fechaByDia above already
  // picks the one matching this student's own cycle). Shared with
  // LearningPathTile.jsx so a due date reads identically there too.
  const formatDueDateForDia = (diaNum) => formatDueDate(diaNum, fechaByDia);
  const liveDiaFecha = liveDia ? fechaByDia[Number(liveDia)] : null;
  // On an A/B block schedule the same día number can carry two different
  // real dates, one per cycle (see fechaByDia above) — e.g. día 16 might be
  // "16 oct" on cycle A and "20 oct" on cycle B. An account with no section
  // set (every admin/independent account) defaults to cycle A regardless of
  // which cycle is ACTUALLY meeting today, so fechaByDia's cycle-filtered
  // lookup can hand back the wrong cycle's (stale) date for today's own día
  // — which then resolves to the wrong theme. Checking the full, unfiltered
  // calendar for ANY entry (either cycle) dated today sidesteps that: if
  // today's día has one, this is today regardless of which cycle an account
  // defaults to, so use the already-correct todayTheme instead of
  // re-deriving a possibly-wrong date through this account's own cycle.
  const todayStr = useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const isViewingToday = useMemo(
    () => (data?.cal || []).some((c) => Number(c.dia) === Number(liveDia) && c.fecha === todayStr),
    [data?.cal, liveDia, todayStr]
  );
  const theme = useMemo(() => {
    if (isViewingToday) return todayTheme;
    if (!liveDiaFecha || !resolveThemeForDate) return todayTheme;
    return resolveThemeForDate(liveDiaFecha) ?? todayTheme;
  }, [isViewingToday, liveDiaFecha, resolveThemeForDate, todayTheme]);
  // New multi-species `animatedLayer.particles` wins when a theme sets it;
  // otherwise falls back to the older single-species `effectConfig` so a
  // theme authored before this existed keeps floating exactly what it did.
  // Memoized so ThemeParticles' effect (which seeds particle positions) only
  // re-runs when the theme itself changes, not on every unrelated re-render.
  const particleSpecies = useMemo(() => {
    if (theme?.styles?.animatedLayer?.particles?.length) return theme.styles.animatedLayer.particles;
    return theme?.effectConfig?.count ? [theme.effectConfig] : [];
  }, [theme]);

  const [dailySong, setDailySong] = useState(null);
  const [activeVocabBundles, setActiveVocabBundles] = useState([]);
  const [vocabBundleDetails, setVocabBundleDetails] = useState({});
  const [activeLecturas, setActiveLecturas] = useState([]);
  // null when no sentence set is assigned to this course/day; otherwise its
  // (possibly blank) title, shown on the Dashboard card.
  // One entry per sentence_sets doc assigned today — {id, title} — not just
  // the first match (see the Oraciones whiteboard card below, which merges
  // every matching set into one card instead of silently dropping extras).
  const [sentenceSets, setSentenceSets] = useState([]);
  // Oraciones whiteboard: starts wiped clean each día; the eraser-wipe
  // reveal (hover on desktop, first tap on touch — see the card's own
  // onMouseEnter/onClick below) sets this true.
  const [oracionesRevealed, setOracionesRevealed] = useState(false);
  const [warmupBreakdown, setWarmupBreakdown] = useState([]);
  const [showWarmupModal, setShowWarmupModal] = useState(false);
  const [practiceCards, setPracticeCards] = useState([]);
  const [readingCards, setReadingCards] = useState([]);
  const [platformLogos, setPlatformLogos] = useState({});
  const warmupAverage = weightedAverageFromBreakdown(warmupBreakdown);
  // Whether the calentamiento for whichever day is currently being viewed
  // (liveDia — today by default, or an earlier day via the header stepper)
  // is already completed — drives the Forge card's hot/cold visuals below.
  // Reuses the same warmupBreakdown the "Promedio" popup is built from
  // rather than a separate fetch, so the two can never disagree.
  const viewedWarmup = warmupBreakdown.find(
    (b) => b.kind === 'calentamiento' && b.course === course && Number(b.dia) === Number(liveDia)
  );
  // A day with only vocab has no verb set, so it isn't in the breakdown (or the
  // average); its completion comes straight from the student's progress.
  const warmupDone = viewedWarmup
    ? viewedWarmup.completed
    : !!userData?.progress?.warmups?.[vocabOnlyWarmupId(course, liveDia)]?.completed;

  // Calentamiento promedio: a calentamiento counts once its day's date has
  // arrived; a missed one counts as a 0 instead of being skipped, so this
  // matches the teacher gradebook's average. Practice cards (small graded
  // activities like Gustar) and curiosidades are assigned/graded the same
  // way and fold into this SAME average, tagged with `kind` so the
  // breakdown modal below can tell the three apart (different link target,
  // different error shape) — mirrors TeacherGradebook's getCombinedBreakdown.
  useEffect(() => {
    const computeWarmupBreakdown = async () => {
      if (!course || !data?.cal?.length) return;
      try {
        // Scoped by course — this collection has one doc per class day for
        // BOTH s2 and s4, and only grows over the school year, so pulling
        // the whole thing (as getCachedCollection would) costs every
        // student's session (docs for both courses) reads instead of just
        // (docs for their own course).
        const scopedQuery = (name) =>
          getCachedQuery(`${name}:course:${course}`, () =>
            getDocs(query(collection(db, name), where('course', '==', course)))
          );
        const [calentamientos, allPracticeCards, allReadingCards, platformLogosDoc] = await Promise.all([
          scopedQuery('calentamientos'),
          scopedQuery('practice_cards'),
          scopedQuery('reading_cards'),
          getCachedDoc('config', 'platform_logos'),
        ]);
        setPracticeCards(allPracticeCards);
        // Not yet folded into the warmup/classwork average below — reading
        // cards are shown to students the same way practice cards are, but
        // whether their grade should count toward the same running average
        // is a separate decision (ties into the still-unbuilt teacher-
        // grading queue for open_ended responses).
        setReadingCards(allReadingCards);
        setPlatformLogos(platformLogosDoc || {});
        const todayStr = new Date().toLocaleDateString('en-CA');

        // Reuses useGymData's already-fetched bundle (data.curios) instead of
        // a second, separately-cached read of the same 'curiosidades' doc.
        const allCuriosidades = data.curios || [];

        const assigned = getAssignedWarmups(calentamientos, fechaByDia, course, todayStr, null);
        const assignedPractice = getAssignedWarmups(allPracticeCards, fechaByDia, course, todayStr, null);
        const assignedCuriosidades = getAssignedCuriosidades(allCuriosidades, fechaByDia, course, todayStr, null);
        const practicePossible = (c) => c.gradeWeight || 1;
        const curiosidadPossible = (c) => c.gradeWeight || 1;
        // Flat completion credit — the accuracy percentage stored alongside
        // `completed` drives ranking points elsewhere, never the class grade.
        const curiosidadGrade = (entry) => (entry?.completed ? 100 : 0);
        setWarmupBreakdown([
          ...buildWarmupBreakdown(assigned, userData?.progress?.warmups || {}).map((b) => ({ ...b, kind: 'calentamiento' })),
          ...buildWarmupBreakdown(assignedPractice, userData?.progress?.practiceCards || {}, practicePossible).map((b) => ({ ...b, kind: 'practica' })),
          ...buildWarmupBreakdown(assignedCuriosidades, userData?.progress?.curiosidades || {}, curiosidadPossible, curiosidadGrade).map((b) => ({
            ...b,
            kind: 'curiosidad',
          })),
        ]);
      } catch (error) {
        console.error('Error computing warmup breakdown:', error);
      }
    };
    computeWarmupBreakdown();
  }, [course, data?.cal, fechaByDia, userData?.progress?.warmups, userData?.progress?.practiceCards, userData?.progress?.curiosidades]);

  // Fetch Music
  useEffect(() => {
    const fetchDailyMusic = async () => {
      if (!course || !liveDia) return;
      try {
        // Cached (see firestoreCache) — useGymData already pulls the whole
        // 'musica' collection on this same mount, so this reuses that
        // fetch instead of running its own uncached query on every
        // liveDia/course change.
        const allSongs = await getCachedCollection('musica');
        const matchedSong = allSongs.find(
          (song) => song.course?.includes(course) && song.dias?.includes(liveDia)
        );
        setDailySong(matchedSong || null);
      } catch (error) {
        console.error('Error fetching daily music:', error);
      }
    };
    fetchDailyMusic();
  }, [liveDia, course]);

  // Fetch Vocab Sequence
  useEffect(() => {
    const fetchVocabSequence = async () => {
      if (!course || !liveDia) return;
      try {
        // Cached — was a raw getDoc re-reading this doc on every
        // liveDia/course change (every click of the day-navigator, and
        // every time a student navigates back to the Dashboard).
        const masterData = await getCachedDoc('curriculum_tracks', 'vocab_master');
        const bundlesForToday = masterData?.[course]?.[liveDia.toString()] || [];
        setActiveVocabBundles(bundlesForToday);
      } catch (error) {
        console.error('Error fetching vocab sequence:', error);
      }
    };
    fetchVocabSequence();
  }, [course, liveDia]);

  // Fetch each vocab bundle's real title (textbook + chapter) so the
  // Dashboard card can show "Descubre 2 — Lección 8" / "Reporteros 4 —
  // Unidad 1" instead of a slugified doc ID.
  useEffect(() => {
    if (activeVocabBundles.length === 0) return;
    let cancelled = false;
    const fetchBundleDetails = async () => {
      try {
        // Cached per bundle id — the same handful of bundles recur across
        // many liveDia/course changes and across every student in a course,
        // so this was re-reading docs that were almost always already known.
        const entries = await Promise.all(
          activeVocabBundles.map(async (bundleId) => [bundleId, await getCachedDoc('vocab_bundles', bundleId)])
        );
        if (!cancelled) setVocabBundleDetails(Object.fromEntries(entries));
      } catch (error) {
        console.error('Error fetching vocab bundle details:', error);
      }
    };
    fetchBundleDetails();
    return () => { cancelled = true; };
  }, [activeVocabBundles]);

  // Fetch Reading Sequence for Today
  useEffect(() => {
    const fetchLecturasSequence = async () => {
      if (!course || !liveDia) return;
      try {
        // Cached — same fix as fetchVocabSequence above.
        const masterData = await getCachedDoc('curriculum_tracks', 'lecturas_master');
        const courseData = masterData?.[course] || {};
        const readingsForToday = courseData[liveDia.toString()] || [];
        setActiveLecturas(readingsForToday);
      } catch (error) {
        console.error('Error fetching lecturas sequence:', error);
      }
    };
    fetchLecturasSequence();
  }, [course, liveDia]);

  // Check for Sentence Sets scheduled for today
  useEffect(() => {
    const checkSentenceSets = async () => {
      if (!course || !liveDia) return;
      try {
        // Cached (see firestoreCache) — was a raw getDocs re-reading the
        // whole collection on every liveDia/course change (every click of
        // the day-navigator); now only refetches once per 5-minute window.
        const allSets = await getCachedCollection('sentence_sets');
        const matching = allSets.filter((set) =>
          (set.assignments || []).some((a) => a.course === course && Number(a.dia) === Number(liveDia))
        );
        setSentenceSets(matching.map((s) => ({ id: s.id, title: s.title || 'Oraciones' })));
      } catch (error) {
        console.error('Error checking sentence sets:', error);
      }
    };
    checkSentenceSets();
  }, [course, liveDia]);

  // Wiped clean on every new día/course — the student has to trigger the
  // reveal again rather than it staying permanently open from a prior
  // visit. Reset during render (the React-recommended way to adjust state
  // when an input changes) rather than in an effect, which would call
  // setState synchronously in the effect body.
  const oracionesDayKey = `${course}-${liveDia}`;
  const [prevOracionesDayKey, setPrevOracionesDayKey] = useState(oracionesDayKey);
  if (oracionesDayKey !== prevOracionesDayKey) {
    setPrevOracionesDayKey(oracionesDayKey);
    setOracionesRevealed(false);
  }

  // Video movie theatre: same reveal-then-commit state machine as the
  // Oraciones whiteboard, plus which ticket (if any) is currently selected.
  // Wiped clean on every new día/course the same render-time way.
  const [videoRevealed, setVideoRevealed] = useState(false);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [prevVideoDayKey, setPrevVideoDayKey] = useState(oracionesDayKey);
  if (oracionesDayKey !== prevVideoDayKey) {
    setPrevVideoDayKey(oracionesDayKey);
    setVideoRevealed(false);
    setActiveVideoIndex(0);
  }

  // Tareas sticky note (Caveat, same as Estructura.jsx's red-pen correction
  // and VocabFlashcard.jsx's handwritten card), the Oraciones whiteboard
  // (Permanent Marker, a dry-erase-style face), and the Video movie-theatre
  // marquee (Oswald, a bold condensed display face) — all load once on mount.
  useEffect(() => {
    loadGoogleFont('Caveat', [600, 700]);
    loadGoogleFont('Permanent Marker', [400]);
    loadGoogleFont('Oswald', [600, 700]);
  }, []);

  // Per-Dominio-tarea progress, to decide which lines on the sticky note get
  // crossed out — same per-path fetch LearningPathTile.jsx already does for
  // its own "Ruta de Aprendizaje" tile, just scoped to today's active tareas.
  // Non-Dominio tareas (VHL, KWL, Leer, Práctica, ...) have no completion
  // signal at all — they're never included here, and the note never crosses
  // them out regardless of this state.
  const [tareaProgressMeta, setTareaProgressMeta] = useState({});
  useEffect(() => {
    const tasks = withExtensions(data?.tareas?.[course], userData?.homeworkExtensions, course).filter(
      (t) => t.tipo === 'Dominio' && t.path_id && t.day_assigned <= liveDia && t.day_due >= liveDia
    );
    let cancelled = false;
    Promise.all(tasks.map((t) => fetchUnitProgressMeta(t.path_id).then((meta) => [t.path_id, meta])))
      .then((entries) => {
        if (!cancelled) setTareaProgressMeta(Object.fromEntries(entries));
      })
      .catch((error) => console.error('Error fetching tarea progress meta:', error));
    return () => { cancelled = true; };
  }, [course, liveDia, data?.tareas, userData?.homeworkExtensions]);

  // --- CALCULATE MAX DAY SAFELY ---
  const maxAllowedDay = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('en-CA');
    let maxDay = liveDia || 1;

    if (data?.cal && data.cal.length > 0) {
      const validPastDays = data.cal.filter(dayObj => {
        if (dayObj.fecha > todayStr) return false;
        if (dayObj.ciclo && dayObj.ciclo !== userCiclo) return false;
        return true;
      });
      if (validPastDays.length > 0) {
        maxDay = Math.max(...validPastDays.map(d => Number(d.dia)));
      }
    }
    return maxDay;
  }, [data?.cal, liveDia, userCiclo]);

  // --- ENFORCE FUTURE DAY BLOCK FOR STUDENTS ---
  useEffect(() => {
    if (!isAdmin && liveDia > maxAllowedDay) {
      setLiveDia(maxAllowedDay); // Snap them back to the present day
    }
  }, [liveDia, maxAllowedDay, isAdmin, setLiveDia]);

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center font-bold text-slate-400 animate-pulse uppercase tracking-widest">Descargando Plan de Clase...</div>
      </div>
    );
  }

  // --- TAREAS FILTERING ---
  const safeTareas = withExtensions(data?.tareas?.[course], userData?.homeworkExtensions, course);
  const courseTasks = safeTareas.filter(
    (t) => t.day_assigned <= liveDia && t.day_due >= liveDia
  );

  // --- TAREAS STICKY NOTE: per-line completion/link/ink-color ---
  // "Completed" is the raw learning-path completion percent hitting 100 —
  // whether the student actually finished the path — not the due-date/
  // late-penalty-adjusted grade a path can also carry; a late-but-finished
  // path still gets crossed out here.
  const tareaNoteLines = courseTasks.map((t) => {
    const isDominio = t.tipo === 'Dominio' && !!t.path_id;
    let completed = false;
    if (isDominio) {
      const meta = tareaProgressMeta[t.path_id] || { isFlat: true, pods: [], totalPods: 0 };
      completed = getUnitSummary(userData?.progress, t.path_id, meta).percent === 100;
    }
    const href = isDominio
      ? `/student-learning-path/${liveDia}?${course ? `course=${course}&` : ''}path=${t.path_id}`
      : t.url || null;
    const diasRestantes = Number(t.day_due) - Number(liveDia);
    const inkColor = diasRestantes <= 0 ? '#dc2626' : diasRestantes === 1 ? '#b45309' : '#1d4ed8';
    return { ...t, isDominio, completed, href, isExternal: !isDominio && !!t.url, inkColor };
  });

  // --- CONVERSACIÓN FILTERING ---
  const activeConversaciones = (data?.activities || []).filter((act) => {
    if (act.type !== 'conversacion') return false;
    if (course === 's2') return act.s2_dias?.includes(liveDia);
    if (course === 's4') return act.s4_dias?.includes(liveDia);
    return false;
  });

  // --- PLATFORM TAREA FILTERING (VHL/KWL — shown only on the day assigned) ---
  const activePlatformTareas = safeTareas.filter(
    (t) => Number(t.day_assigned) === Number(liveDia) && PLATFORM_TAREA_INFO[t.tipo]
  );

  // --- VIDEO FILTERING ---
  const activeVideos = (data?.activities || []).filter((act) => {
    if (act.type !== 'video') return false;
    if (course === 's2') return act.s2_dias?.includes(liveDia);
    if (course === 's4') return act.s4_dias?.includes(liveDia);
    return false;
  });

  // --- UTILITY FILTERING ---
  const activeDestacados = (data?.destacado || []).filter(d =>
    Number(d.dia) === liveDia && (!d.course || d.course === course || (Array.isArray(d.course) && d.course.includes(course)))
  );

  const activeCuriosidades = (data?.curios || []).filter(c => {
    if (course === 's2') return Number(c.s2_dia) === liveDia;
    if (course === 's4') return Number(c.s4_dia) === liveDia;
    if (course === 'ib') return Number(c.ib_dia) === liveDia;
    return Number(c.dia) === liveDia;
  });

  const activeImageCards = (data?.imageCards || []).filter(c =>
    c.course === course && Number(c.dia) === liveDia
  );

  const activeRecursos = (data?.recursos || []).filter(r => {
    return !r.course || r.course === course || (Array.isArray(r.course) && r.course.includes(course));
  });

  // A card can have scheduled occurrences beyond its own top-level
  // course/día (see PracticeCardAdmin's "Asignaciones") — each becomes
  // its own tile here, carrying its own assignmentId/sections so
  // PracticeCard.jsx can link to just that occurrence and show only its
  // questions' count. A card with none of these (the common case, and
  // every card saved before this existed) surfaces exactly as it always
  // has, under its own plain id.
  const activePracticeCards = practiceCards.flatMap((pc) => {
    if (pc.excused) return [];
    const occurrences = [];
    if (pc.course === course && Number(pc.dia) === liveDia) {
      occurrences.push({ ...pc, assignmentId: null, sections: null });
    }
    (pc.assignments || []).forEach((a) => {
      if (a.course === course && Number(a.dia) === liveDia) {
        occurrences.push({ ...pc, dia: a.dia, course: a.course, assignmentId: a.id, sections: a.sections ?? null });
      }
    });
    return occurrences;
  });

  const activeReadingCards = readingCards.filter(
    (rc) => rc.course === course && Number(rc.dia) === liveDia && !rc.excused
  );

  // One-stop per-card resolution (background/border/text/heading colors,
  // corner decoration, overlay) — see resolveCardTheme.js. Keeping this as
  // a lookup function rather than computing all 6 cards' themes up front
  // matches how themeImage() below already works, and keeps each card's own
  // JSX call site self-contained.
  const cardTheme = (key) => resolveCardTheme(theme, key);
  // Replaces a card's default emoji badge with a themed image while this
  // theme is active (e.g. a pumpkin icon for Calentamiento during a
  // Halloween theme) — null outside any theme's active window, or if this
  // theme just doesn't set one for that card, so the emoji fallback shows.
  const themeImage = (key) => theme?.styles?.imageOverrides?.[key];
  const pageBgClass = theme?.styles?.pageBackground || 'bg-slate-50/50';
  const pageBgStyle = parseHeaderGradientStyle(pageBgClass);

  return (
    // A nested provider so every card below (Header, Countdown, Curiosidad,
    // Estructura, Evaluacion, LecturaCard, GamesSidebar, ResourceHub,
    // LeaderboardCard, LearningPathTile, PracticeHubTile — all read
    // useActiveTheme() themselves) picks up the VIEWED DAY's theme instead
    // of today's, with no prop drilling needed. resolvedThemeId/manualThemeId/
    // setManualTheme/isPreviewing are passed straight through from the root
    // provider (unrelated to which día is being viewed) so Header's theme
    // toggle still works here instead of silently losing its setter.
    <ThemeContext.Provider
      value={{ theme, loaded: themeLoaded, resolveThemeForDate, isPreviewing, resolvedThemeId, manualThemeId, setManualTheme }}
    >
      <ThemeStyleSync theme={theme} />
      <div
        className={`min-h-screen relative ${pageBgStyle ? '' : pageBgClass}`}
        style={pageBgStyle || undefined}
      >
        {/* Optional full-page photo background, with a dark overlay so text
            stays readable over it — independent of bgTexture below, which is
            a faint tiled pattern, not a photo. */}
        {theme?.styles?.pageBackgroundImage?.url && (
          <div
            className="fixed inset-0 z-0"
            style={{
              backgroundImage: `url("${theme.styles.pageBackgroundImage.url}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: theme.styles.pageBackgroundImage.overlayColor || '#000000',
                opacity: theme.styles.pageBackgroundImage.overlayOpacity ?? 0.5,
              }}
            />
          </div>
        )}
        {/* Site-wide decorative texture (e.g. a subtle cobweb/pattern tile for
            a Halloween theme) — independent of the per-card textures above,
            which only ever blend into ONE card's own gradient. Low opacity,
            tiled, non-interactive, sits behind everything. */}
        {theme?.styles?.bgTexture && (
          <div
            className="fixed inset-0 pointer-events-none z-[1]"
            style={{ backgroundImage: `url("${theme.styles.bgTexture}")`, backgroundRepeat: 'repeat', opacity: 0.06 }}
          />
        )}
        <ThemeParticles particles={particleSpecies} />
        <div className="w-full max-w-6xl mx-auto space-y-8 pb-24 pt-6 px-4 sm:px-6 relative z-10">
  
          {/* HEADER */}
          <div className="space-y-4">
            {isPreviewing && (
              <div className="bg-amber-400 text-slate-900 text-xs font-black uppercase tracking-widest text-center py-2 rounded-xl shadow">
                👁️ Vista Previa de Tema — esto no es lo que ven los estudiantes ahora mismo
              </div>
            )}
            <Header
              liveDia={liveDia}
              setLiveDia={setLiveDia}
              maxAllowedDay={maxAllowedDay}
              course={course}
              cal={data?.cal}
              isAdmin={isAdmin}
              onToggleCourse={() => setActiveCourse((prev) => (prev === 's2' ? 's4' : 's2'))}
              previewSections={PREVIEW_SECTIONS}
              previewSectionId={previewSectionId}
              onPreviewSection={onPreviewSection}
            />
          </div>
  
          {/* 📝 A quiz this student's class took without them */}
          {userData?.role === 'student' && !userData.independent && <MissedQuizPrompt uid={userData.uid} student={userData} />}

          {/* 📢 ANUNCIOS */}
          <Anuncios anuncios={data?.anuncios} fecha={liveDiaFecha} course={course} />
  
          {/* 🎨 SEASONAL THEME HERO BANNER */}
          <ThemeHeroBanner hero={theme?.hero} accent={theme?.styles?.accent} />
  
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* LEFT: LESSON CONTENT */}
            <div className="lg:col-span-2 space-y-8">
  
              {/* 🎯 EVALUACIÓN — the departures board; also where today's exam
                  on the site is started. */}
              <Evaluacion
                evals={data?.evals?.[course] || NO_EVALS}
                liveDia={liveDia}
                course={course}
                cal={data?.cal}
                section={previewSection ? previewSection.id : userData?.section}
                sections={PREVIEW_SECTIONS.filter((s) => s.course === course)}
                ciclo={isAdmin && !previewSection ? null : userCiclo}
                uid={userData?.uid}
                isAdmin={isAdmin}
                passenger={userData?.firstName || ''}
                tasks={data?.tareas?.[course]}
                progress={userData?.progress}
              />
  
              {/* ⏱️ CALENTAMIENTO CARD — WORKOUT-APP STYLE */}
              <div className="relative group">
                <Link
                  to={`/calentamiento/${course}/${liveDia}`}
                  className="relative block overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 via-red-500 to-rose-600 p-6 shadow-xl transition-all hover:shadow-2xl hover:-translate-y-1"
                  style={cardTheme('calentamiento').style}
                >
                  <CardOverlay overlay={cardTheme('calentamiento').overlay} />
                  <CardCornerDecoration decoration={cardTheme('calentamiento').cornerDecoration} />
                  <div className="absolute -bottom-8 -right-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

                  <div className="flex items-center gap-4">
                    {/* The forge: cold until today's/viewed day's warmup is
                        done, then lit. A holiday theme with its own picture for
                        this card shows that instead, with the gauge beside it. */}
                    {themeImage('calentamiento') ? (
                      <>
                        <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-inner overflow-hidden">
                          {isImageUrl(themeImage('calentamiento')) ? (
                            <img src={themeImage('calentamiento')} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-3xl drop-shadow">{themeImage('calentamiento')}</span>
                          )}
                        </div>
                        <ForgeHeatGauge hot={warmupDone} tall={64} />
                      </>
                    ) : (
                      <ForgePicture lit={warmupDone} className="w-20 sm:w-36 shrink-0 rounded-xl shadow-lg" />
                    )}

                    {/* pr-20 reserves room for the absolutely-positioned
                        "Promedio" badge (a sibling outside this Link,
                        top-4 right-4) when it's showing — without it, this
                        column's own box (and the title's truncated text
                        inside it) can still extend under that corner on
                        narrow/phone widths, even though the text itself
                        never overflows its own box. */}
                    <div className={`min-w-0 flex-1 ${warmupAverage !== null ? 'pr-20 sm:pr-0' : ''}`}>
                      <span className="block text-xs font-black uppercase tracking-widest text-orange-100 mb-1 truncate">Rutina del Día · Día {liveDia}</span>
                      <h3 className="text-2xl font-black text-white uppercase tracking-tighter truncate" style={{ color: cardTheme('calentamiento').headingColor }}>Calentamiento</h3>
                      <p className="text-orange-50/90 text-sm font-medium mt-1 line-clamp-2" style={{ color: cardTheme('calentamiento').textColor }}>Verbos y vocabulario programado para hoy.</p>
                    </div>
                  </div>

                  <div className="mt-5 flex justify-end">
                    <span className="bg-white/15 group-hover:bg-white text-white group-hover:text-red-600 font-black text-sm px-6 py-2.5 rounded-lg text-center uppercase tracking-wider transition-colors shadow-sm inline-flex items-center gap-2">
                      Iniciar Misión <span>→</span>
                    </span>
                  </div>
                </Link>

                {warmupAverage !== null && (
                  <button
                    type="button"
                    onClick={() => setShowWarmupModal(true)}
                    className="absolute top-4 right-4 bg-white/15 hover:bg-white/30 backdrop-blur-sm rounded-lg px-3 py-1.5 text-right transition-colors cursor-pointer"
                    title="Ver desglose de calentamientos"
                  >
                    <span className="block text-[9px] font-black uppercase tracking-widest text-orange-100">Promedio</span>
                    <span className="block text-lg font-black text-white leading-none">{warmupAverage}%</span>
                  </button>
                )}

                {/* Forge stamp — bottom-left, overlapping the card's edge like
                    Curiosidad's own completion stamp, kept clear of the
                    "Iniciar Misión" button (bottom-right) and the Promedio
                    badge (top-right). Sits outside the Link's overflow-hidden
                    box so it can actually overlap the rounded corner. */}
                {warmupDone && <ForgeStamp className="absolute -bottom-4 left-6" />}
              </div>

              {/* ✏️ PRÁCTICA — SMALL GRADED ACTIVITIES (GUSTAR, ETC.) */}
              {activePracticeCards.map((card) => (
                <PracticeCard key={card.assignmentId ? `${card.id}_${card.assignmentId}` : card.id} card={card} />
              ))}

              {/* 📖 LECTURA — comprehension readings assigned for today */}
              {activeReadingCards.map((card) => (
                <ReadingCard key={card.id} card={card} />
              ))}

              {/* 💡 CURIOSIDAD */}
              <Curiosidad curiosidades={activeCuriosidades} userData={userData} />

              {/* 📸 TARJETAS DE IMAGEN — one-off photo shares */}
              <ImageCards cards={activeImageCards} />
  
              {/* 🏗️ ESTRUCTURA — its own "Índice" button lives in the card's header */}
              <Estructura estructura={data?.estructura?.[course] || []} liveDia={liveDia} course={course} />

              {/* ✍️ ORACIONES — WHITEBOARD WIDGET: wipe-and-write reveal.
                  Every matching sentence_sets doc for today merges onto one
                  board (was previously first-match-only, silently dropping
                  any extras) — each title its own link via a `?set=` param
                  SampleSentencesPage.jsx now reads; clicking the board
                  anywhere else opens the first set, matching the old
                  single-link card's behavior. The reveal (desktop hover,
                  first tap on touch) is driven by `oracionesRevealed`
                  rather than CSS :hover, so both input types share the same
                  "reveal, then a separate commit opens a link" state
                  machine — a mouse's hover already sets it true before any
                  click lands, so a mouse user's first click still opens
                  the board immediately; a touch tap has no hover, so its
                  first tap only reveals and a second tap commits. */}
              {sentenceSets.length > 0 && (() => {
                const firstHref = `/practica/oraciones/${course}/${liveDia}?set=${sentenceSets[0].id}`;
                const commit = () => navigate(firstHref);
                return (
                  <div
                    role="link"
                    tabIndex={0}
                    aria-label={`Oraciones, Día ${liveDia}`}
                    className={`oraciones-wb group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-sky-600 via-cyan-700 to-slate-900 p-6 shadow-xl transition-all hover:shadow-2xl hover:-translate-y-1 cursor-pointer ${oracionesRevealed ? 'oraciones-wb--revealed' : ''}`}
                    style={cardTheme('oraciones').style}
                    onMouseEnter={() => setOracionesRevealed(true)}
                    onFocus={() => setOracionesRevealed(true)}
                    onClick={() => (oracionesRevealed ? commit() : setOracionesRevealed(true))}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      oracionesRevealed ? commit() : setOracionesRevealed(true);
                    }}
                  >
                    <style>{`
                      .oraciones-wb .wb-example, .oraciones-wb .wb-smudge, .oraciones-wb .wb-titles {
                        position: absolute; top: 0; left: 0; right: 0;
                      }
                      .oraciones-wb .wb-smudge, .oraciones-wb .wb-titles { opacity: 0; }
                      .oraciones-wb .wb-titles { pointer-events: none; }
                      .oraciones-wb--revealed .wb-titles { pointer-events: auto; }
                      .oraciones-wb--revealed .wb-example { animation: oracionesFadeExample 0.45s ease forwards; animation-delay: 0.55s; }
                      .oraciones-wb--revealed .wb-smudge { animation: oracionesSmudge 1.3s ease forwards; animation-delay: 0.35s; }
                      .oraciones-wb--revealed .wb-eraser { animation: oracionesEraserSweep 1.3s ease-in-out forwards; }
                      .oraciones-wb--revealed .wb-titles { animation: oracionesTitlesIn 0.55s ease forwards; animation-delay: 1.35s; }
                      @keyframes oracionesFadeExample { to { opacity: 0; } }
                      @keyframes oracionesSmudge { 0% { opacity: 0; } 35% { opacity: 1; } 70% { opacity: 1; } 100% { opacity: 0.3; } }
                      @keyframes oracionesTitlesIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
                      @keyframes oracionesEraserSweep {
                        0% { transform: translate(0,0) rotate(0deg); }
                        12% { transform: translate(-174px,-78px) rotate(-10deg); }
                        50% { transform: translate(28px,-78px) rotate(6deg); }
                        88% { transform: translate(28px,0) rotate(0deg); }
                        100% { transform: translate(0,0) rotate(0deg); }
                      }
                    `}</style>

                    <CardOverlay overlay={cardTheme('oraciones').overlay} />
                    <CardCornerDecoration decoration={cardTheme('oraciones').cornerDecoration} />
                    <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

                    <div className="relative flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-inner overflow-hidden">
                        {isImageUrl(themeImage('oraciones')) ? (
                          <img src={themeImage('oraciones')} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-3xl drop-shadow">{themeImage('oraciones') || '✍️'}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-black uppercase tracking-widest text-sky-100 mb-1">Día {liveDia}</span>
                        <h3 className="text-lg font-black text-white uppercase tracking-tighter" style={{ color: cardTheme('oraciones').headingColor }}>Oraciones</h3>
                      </div>
                    </div>

                    {/* silver frame */}
                    <div className="relative rounded-2xl p-[7px]" style={{ background: 'linear-gradient(145deg, #f1f5f9 0%, #94a3b8 45%, #cbd5e1 100%)', boxShadow: '0 10px 24px rgba(0,0,0,0.35)' }}>
                      {/* glossy board surface */}
                      <div className="relative rounded-[10px] overflow-hidden" style={{ background: '#fafafa', padding: '16px 14px 10px', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.12)' }}>
                        <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(115deg, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 30%, rgba(255,255,255,0) 70%, rgba(255,255,255,0.4) 100%)' }}></div>

                        <div className="relative" style={{ fontFamily: "'Permanent Marker', cursive", color: '#1d4ed8', fontSize: '22px', lineHeight: 1 }}>Oraciones</div>

                        <div className="relative" style={{ height: 56, marginTop: 10 }}>
                          <div className="wb-example" style={{ fontFamily: "'Permanent Marker', cursive", color: '#4b5563', fontSize: '13px', lineHeight: 1.3 }}>
                            Es un ejemplo de una oración.
                          </div>

                          <div
                            aria-hidden="true"
                            className="wb-smudge"
                            style={{ height: 18, width: '92%', top: 1, background: 'linear-gradient(90deg, transparent, rgba(100,116,139,0.35) 20%, rgba(100,116,139,0.35) 80%, transparent)', filter: 'blur(2px)' }}
                          ></div>

                          <div className="wb-titles flex flex-col gap-1">
                            {sentenceSets.map((set, idx) => (
                              <Link
                                key={set.id}
                                to={`/practica/oraciones/${course}/${liveDia}?set=${set.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="hover:underline truncate"
                                style={{
                                  fontFamily: "'Permanent Marker', cursive",
                                  color: idx === 0 ? '#0e7490' : idx === 1 ? '#166534' : '#9a3412',
                                  fontSize: '13.5px',
                                  lineHeight: 1.2,
                                }}
                              >
                                {set.title}
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* marker tray */}
                      <div className="flex items-center justify-center gap-2 mt-[7px]" style={{ height: 30, borderRadius: '0 0 8px 8px', background: '#1e293b', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.4)' }}>
                        <div style={{ width: 34, height: 9, borderRadius: 999, background: 'linear-gradient(90deg, #991b1b, #dc2626)', boxShadow: '0 1px 2px rgba(0,0,0,0.3)' }}></div>
                        <div style={{ width: 34, height: 9, borderRadius: 999, background: 'linear-gradient(90deg, #1e3a8a, #2563eb)', boxShadow: '0 1px 2px rgba(0,0,0,0.3)' }}></div>
                        <div style={{ width: 34, height: 9, borderRadius: 999, background: 'linear-gradient(90deg, #14532d, #16a34a)', boxShadow: '0 1px 2px rgba(0,0,0,0.3)' }}></div>
                        <div className="wb-eraser" style={{ width: 28, height: 12, borderRadius: 4, background: 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 48%, #1e3a8a 48%, #1e40af 100%)', boxShadow: '0 1px 2px rgba(0,0,0,0.3)' }}></div>
                      </div>
                    </div>
                  </div>
                );
              })()}
  
              {/* 🗣️ CONVERSACIÓN — WIDGET STYLE, chat-bubble tail */}
              {activeConversaciones.map((conv) => {
                // A gradient card + a separately-positioned tail can never
                // line up (the tail is a tiny box, the gradient is painted
                // across the whole card, so sampling "the same" gradient on
                // the tail always lands on a different point of it than
                // whatever's actually behind that spot on the card) — the
                // only way to make them read as one piece is to drop the
                // gradient for this card and give both the card and the
                // tail the exact same flat color. Themed-override case:
                // reuse that override's own base color, pulled out of the
                // CSS string getThemedCardStyle builds (not its gradient —
                // the accent second stop is dropped here on purpose).
                const convStyle = cardTheme('conversacion').style || {};
                const overrideColorMatch = typeof convStyle.background === 'string'
                  ? convStyle.background.match(/linear-gradient\([^,]+,\s*([^,]+),/)
                  : null;
                const overrideColor = overrideColorMatch?.[1].trim();
                // A malformed override color (bad theme data — this is how a
                // "##f1f5f9" double-# typo was actually found) would silently
                // vanish if passed straight through: an invalid CSS color is
                // just dropped by the browser rather than erroring. Only
                // trust it if it's a well-formed hex/rgb/hsl/named-ish
                // token; anything else falls back to the default flat color.
                const looksLikeValidColor = overrideColor && /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|[a-z]+)$/i.test(overrideColor);
                const flatColor = looksLikeValidColor ? overrideColor : '#0e7490'; // cyan-700, matches the default (no-override) look
                const cardBorderStyle = {
                  borderStyle: convStyle.borderStyle,
                  borderColor: convStyle.borderColor,
                  borderWidth: convStyle.borderWidth,
                  borderLeftWidth: convStyle.borderLeftWidth,
                  borderRadius: convStyle.borderRadius,
                  boxShadow: convStyle.boxShadow,
                };
                return (
                <div key={conv.id} className="group relative">
                  <Link
                    to={conv.raw?.externalLink || `/actividad/conversacion/${conv.id}`}
                    className="relative block h-full overflow-hidden rounded-2xl p-6 shadow-xl transition-all group-hover:shadow-2xl group-hover:-translate-y-1"
                    style={{ ...cardBorderStyle, backgroundColor: flatColor }}
                  >
                  <CardOverlay overlay={cardTheme('conversacion').overlay} />
                  <CardCornerDecoration decoration={cardTheme('conversacion').cornerDecoration} />
                  <div className="absolute -bottom-8 -right-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-inner overflow-hidden">
                      {conv.img || isImageUrl(themeImage('conversacion')) ? (
                        <img src={conv.img || themeImage('conversacion')} alt={conv.title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-3xl drop-shadow">{themeImage('conversacion') || '🗣️'}</span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-black uppercase tracking-widest text-teal-100 mb-1">Conversación · Día {liveDia}</span>
                      <h3 className="text-2xl font-black text-white leading-tight tracking-tight truncate" style={{ color: cardTheme('conversacion').headingColor }}>{conv.title}</h3>
                      {conv.subtitle && (
                        <p className="text-teal-50/90 text-sm font-medium mt-1 line-clamp-2" style={{ color: cardTheme('conversacion').textColor }}>{conv.subtitle}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-teal-100/70 text-xs italic">
                      escribiendo <TypingDots dotClassName="bg-teal-100/70" />
                    </span>
                    <span className="bg-white/15 group-hover:bg-white text-white group-hover:text-teal-700 font-black text-sm px-6 py-2.5 rounded-lg text-center uppercase tracking-wider transition-colors shadow-sm inline-flex items-center gap-2">
                      Practicar <span>→</span>
                    </span>
                  </div>
                  </Link>
                  {/* Clip-path triangle, positioned flush against the card's
                      own bottom edge (own full height as the bottom offset)
                      so it reads as a single attached speech-bubble point
                      rather than a floating shape. Rendered AFTER the card
                      (not before) so it paints on top of the card's own
                      drop shadow instead of having that shadow bleed over
                      it — same exact flatColor as the card, not an
                      approximation of it, so there's no seam either way. */}
                  <div
                    aria-hidden="true"
                    className="absolute -bottom-5 left-8 w-6 h-5 transition-transform group-hover:-translate-y-1 pointer-events-none"
                    style={{ backgroundColor: flatColor, clipPath: 'polygon(0 0, 100% 0, 15% 100%)' }}
                  />
                </div>
                );
              })}

              {/* 📺 VIDEO — MOVIE THEATRE: curtain-reveal screen, merging
                  every video assigned today onto one card (was previously
                  one full card per video) with a ticket per extra video.
                  Same reveal-then-commit state machine as the Oraciones
                  whiteboard, plus which ticket is currently selected. */}
              {activeVideos.length > 0 && (() => {
                const videoEntries = activeVideos.map((vid) => ({
                  ...vid,
                  thumb: vid.img || getYoutubeThumbnail(vid.raw?.video_url) || null,
                }));
                const active = videoEntries[Math.min(activeVideoIndex, videoEntries.length - 1)];
                return (
                  <div
                    className={`video-theatre relative rounded-2xl p-6 shadow-xl ${videoRevealed ? 'video-theatre--revealed' : ''}`}
                    style={{ background: 'linear-gradient(180deg, #1c1917 0%, #0c0a09 100%)', ...cardTheme('video').style }}
                  >
                    <style>{`
                      .video-theatre .video-curtain-l, .video-theatre .video-curtain-r {
                        position: absolute; top: 0; bottom: 0; width: 52%;
                        background: repeating-linear-gradient(90deg, #7f1d1d 0px, #991b1b 10px, #7f1d1d 20px);
                        transition: transform 0.6s cubic-bezier(.4,0,.2,1);
                        z-index: 3;
                      }
                      .video-theatre .video-curtain-l { left: 0; border-radius: 0 0 0 14px; box-shadow: inset -12px 0 20px rgba(0,0,0,0.4); }
                      .video-theatre .video-curtain-r { right: 0; border-radius: 0 0 14px 0; box-shadow: inset 12px 0 20px rgba(0,0,0,0.4); }
                      .video-theatre--revealed .video-curtain-l { transform: translateX(-96%); }
                      .video-theatre--revealed .video-curtain-r { transform: translateX(96%); }
                      .video-theatre .video-bulb { width: 5px; height: 5px; border-radius: 999px; background: #78350f; transition: background 0.2s ease; }
                      .video-theatre--revealed .video-bulb { animation: videoTwinkle 1s ease-in-out infinite; }
                      .video-theatre .video-bulb:nth-child(odd) { animation-delay: 0.3s; }
                      @keyframes videoTwinkle {
                        0%, 100% { background: #78350f; }
                        50% { background: #fde047; box-shadow: 0 0 6px 1px #fde047; }
                      }
                      .video-ticket { transition: transform 0.2s ease; }
                      .video-ticket:hover { transform: translateY(-3px); }
                    `}</style>

                    <CardOverlay overlay={cardTheme('video').overlay} />
                    <CardCornerDecoration decoration={cardTheme('video').cornerDecoration} />
                    <div className="absolute -top-8 -right-8 w-32 h-32 bg-red-600/10 rounded-full blur-2xl pointer-events-none"></div>

                    <div className="relative flex items-center gap-4 mb-4">
                      <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-inner overflow-hidden">
                        {isImageUrl(themeImage('video')) ? (
                          <img src={themeImage('video')} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-3xl drop-shadow">{themeImage('video') || '📺'}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-black uppercase tracking-widest text-red-200 mb-1">Día {liveDia}</span>
                        <h3 className="text-lg font-black text-white uppercase tracking-tighter" style={{ color: cardTheme('video').headingColor }}>Video</h3>
                      </div>
                    </div>

                    {/* marquee */}
                    <div className="relative rounded-t-[10px] px-3.5 pt-2.5 pb-2" style={{ background: '#1e1b1a', border: '1px solid #3f3f3f', borderBottom: 'none' }}>
                      <div className="flex justify-between mb-1">
                        <div className="flex gap-1.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="video-bulb" />)}</div>
                        <div className="flex gap-1.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="video-bulb" />)}</div>
                      </div>
                      <div className="font-bold text-center truncate" style={{ fontFamily: "'Oswald', sans-serif", fontSize: 17, color: '#fde047' }}>
                        {active.title?.toUpperCase()}
                      </div>
                      <div className="flex justify-between mt-1">
                        <div className="flex gap-1.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="video-bulb" />)}</div>
                        <div className="flex gap-1.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="video-bulb" />)}</div>
                      </div>
                    </div>

                    {/* stage: curved screen + curtains */}
                    <Link
                      to={`/actividad/video/${active.id}`}
                      aria-label={`Ver ${active.title}`}
                      className="relative block rounded-b-2xl overflow-hidden"
                      style={{ height: 180, boxShadow: '0 8px 20px rgba(0,0,0,0.5)' }}
                      onMouseEnter={() => setVideoRevealed(true)}
                      onFocus={() => setVideoRevealed(true)}
                      onClick={(e) => {
                        if (!videoRevealed) {
                          e.preventDefault();
                          setVideoRevealed(true);
                        }
                      }}
                    >
                      <div className="absolute inset-0" style={{ background: '#09090b' }} />
                      {active.thumb ? (
                        <img src={active.thumb} alt="" className="absolute inset-0 w-full h-full object-cover" />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="w-10 h-10 text-white/40">
                            <rect x="3" y="7" width="18" height="13" rx="2" />
                            <path d="M8 7l4-4 4 4" />
                          </svg>
                        </div>
                      )}
                      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)', zIndex: 2 }} />
                      <div className="video-curtain-l" />
                      <div className="video-curtain-r" />
                    </Link>

                    {/* ticket pile — only when more than one video merged today */}
                    {videoEntries.length > 1 && (
                      <div className="relative flex flex-col gap-1.5 mt-2.5">
                        {videoEntries.map((v, idx) => (
                          <Link
                            key={v.id}
                            to={`/actividad/video/${v.id}`}
                            className="video-ticket relative flex items-center gap-2 rounded px-2.5 py-1.5"
                            style={{
                              background: 'linear-gradient(90deg, #fde68a, #fbbf24)',
                              boxShadow: '0 3px 6px rgba(0,0,0,0.4)',
                              transform: `rotate(${idx % 2 === 0 ? -0.8 : 0.6}deg)`,
                            }}
                            onMouseEnter={() => { setActiveVideoIndex(idx); setVideoRevealed(true); }}
                            onFocus={() => { setActiveVideoIndex(idx); setVideoRevealed(true); }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!(activeVideoIndex === idx && videoRevealed)) {
                                e.preventDefault();
                                setActiveVideoIndex(idx);
                                setVideoRevealed(true);
                              }
                            }}
                          >
                            <span style={{ fontFamily: "'Oswald', sans-serif", fontSize: 8, fontWeight: 700, letterSpacing: '0.08em', color: '#78350f', flexShrink: 0, borderLeft: '2px dashed rgba(120,53,15,0.5)', paddingLeft: 6 }}>
                              ADMITE<br />UNO
                            </span>
                            <span className="truncate" style={{ fontFamily: "'Oswald', sans-serif", fontSize: 13, fontWeight: 600, color: '#451a03' }}>
                              {v.title}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
  
              {/* 📄 LECTURAS (DYNAMIC READING CARDS) */}
              {activeLecturas.map(lecturaId => (
                <LecturaCard
                  key={lecturaId}
                  lecturaId={lecturaId}
                />
              ))}
  
              {/* 🎯 DAILY MUSIC MISSION CARD — SPOTIFY WIDGET STYLE */}
              {dailySong && (
                <Link
                  to={`/musica/${dailySong.id}`}
                  className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-purple-600 via-purple-800 to-slate-900 p-5 shadow-xl transition-all hover:shadow-2xl hover:-translate-y-1"
                  style={cardTheme('musica').style}
                >
                  <CardOverlay overlay={cardTheme('musica').overlay} />
                  <CardCornerDecoration decoration={cardTheme('musica').cornerDecoration} />
                  {/* Spotify-style icon badge, top right */}
                  <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-lg">
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-purple-700">
                      <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm4.3 14.4a.6.6 0 01-.83.2c-2.27-1.39-5.13-1.7-8.5-.93a.6.6 0 11-.27-1.17c3.69-.84 6.86-.48 9.4 1.07a.6.6 0 01.2.83zm1.2-2.72a.75.75 0 01-1.03.25c-2.6-1.6-6.56-2.06-9.63-1.13a.75.75 0 11-.44-1.44c3.51-1.07 7.87-.55 10.85 1.29a.75.75 0 01.25 1.03zm.1-2.83C14.9 9.06 9.9 8.88 6.98 9.77a.9.9 0 11-.53-1.72c3.35-1.02 8.9-.8 12.4 1.28a.9.9 0 11-.92 1.55z"/>
                    </svg>
                  </div>
  
                  <div className="flex items-center gap-4">
                    {/* Album Art */}
                    <div className="w-20 h-20 shrink-0 rounded-xl overflow-hidden shadow-lg bg-purple-950">
                      {dailySong.imagen || isImageUrl(themeImage('musica')) ? (
                        <img src={dailySong.imagen || themeImage('musica')} alt={dailySong.titulo} className="w-full h-full object-cover" />
                      ) : themeImage('musica') ? (
                        <div className="w-full h-full flex items-center justify-center text-4xl drop-shadow">{themeImage('musica')}</div>
                      ) : null}
                    </div>
  
                    {/* Track Info */}
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-black uppercase tracking-widest text-purple-300 mb-1">Música: Día {liveDia}</span>
                      <h2 className="text-xl font-black text-white truncate" style={{ color: cardTheme('musica').headingColor }}>{dailySong.titulo}</h2>
                      <p className="text-base text-purple-200 truncate" style={{ color: cardTheme('musica').textColor }}>{dailySong.artista}</p>
                    </div>
                  </div>
  
                  {/* Fake "Now Playing" Progress Bar */}
                  <div className="mt-5 flex items-center gap-3">
                    <div className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden">
                      <div className="h-full w-1/4 rounded-full bg-white/70 group-hover:bg-white transition-colors"></div>
                    </div>
                    <span className="text-xs font-bold text-purple-300 uppercase tracking-widest">Escuchar</span>
                    <div className="w-9 h-9 shrink-0 rounded-full bg-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-purple-700 ml-0.5">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                  </div>
                </Link>
              )}
  
              {/* 📖 VOCABULARY — handwritten flip flashcard, see
                  VocabFlashcard.jsx. Always renders something here — when
                  nothing is assigned for today, it falls back to pointing
                  straight at the index instead of the whole section
                  disappearing for a day or two; on a chapter-transition day
                  it shows both chapters as one staggered stack. */}
              <VocabFlashcard
                bundleIds={activeVocabBundles}
                bundleDetails={vocabBundleDetails}
                isAdmin={isAdmin}
                course={course}
              />

              <ActivityGrid activities={data?.activities} liveDia={liveDia} course={course} />
  
              {/* 🎓 PLATFORM TAREA (VHL/KWL) — SHOWN ONLY ON DAY ASSIGNED */}
              {activePlatformTareas.map((t) => {
                const info = PLATFORM_TAREA_INFO[t.tipo];
                // Only tareas with a link filled in become clickable — most
                // assignment types don't have one, and stay a plain card.
                const CardTag = t.url ? 'a' : 'div';
                const cardProps = t.url ? { href: t.url, target: '_blank', rel: 'noopener noreferrer' } : {};
                return (
                  <CardTag
                    key={t.id}
                    {...cardProps}
                    className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${info.gradient} p-6 shadow-xl block ${t.url ? 'hover:brightness-110 transition-all cursor-pointer' : ''}`}
                  >
                    <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 shrink-0 rounded-2xl bg-white flex items-center justify-center shadow-inner p-2">
                        <img src={platformLogos[t.tipo] || info.logo} alt={t.tipo} className="w-full h-full object-contain" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <span className={`block text-xs font-black uppercase tracking-widest ${info.accent} mb-1`}>
                          {info.label} · Día {liveDia}
                        </span>
                        <h3 className="text-xl font-black text-white leading-tight tracking-tight truncate">
                          {t.titulo}{t.url && ' ↗'}
                        </h3>
                        <p className="text-blue-50/80 text-sm font-medium mt-1">Vence: {formatDueDateForDia(t.day_due)}</p>
                      </div>
                    </div>
                  </CardTag>
                );
              })}
  
              {/* 🔥 DESTACADO */}
              <Destacado destacado={activeDestacados} />
            </div>
  
            {/* RIGHT: SIDEBAR */}
            <div className="space-y-6">
              <GamesSidebar />

              <div
                className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-800 to-slate-900 p-6 shadow-xl"
                style={cardTheme('tareas').style}
              >
                <CardOverlay overlay={cardTheme('tareas').overlay} />
                <CardCornerDecoration decoration={cardTheme('tareas').cornerDecoration} />
                <div className="absolute -top-8 -right-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

                <div className="relative flex items-center gap-4 mb-4">
                  <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-inner overflow-hidden">
                    {isImageUrl(themeImage('tareas')) ? (
                      <img src={themeImage('tareas')} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl drop-shadow">{themeImage('tareas') || '📝'}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-xs font-black uppercase tracking-widest text-indigo-200 mb-1">Pendientes</span>
                    <h3 className="text-lg font-black text-white uppercase tracking-tighter" style={{ color: cardTheme('tareas').headingColor }}>Tareas de Referencia</h3>
                  </div>
                </div>

                {/* Sticky note — one per day, taped to the themed card
                    behind it. Paper stays a fixed classic yellow regardless
                    of the active theme (like the Video card's curtains
                    staying red) — a themed sticky note read as "wrong
                    color" in review. */}
                <div className="relative flex items-start justify-center pt-1">
                  <div
                    className="relative w-[98%] rounded-sm px-4 pt-7 pb-5"
                    style={{
                      background: 'linear-gradient(160deg, #fef9c3 0%, #fde047 100%)',
                      boxShadow: '0 12px 28px rgba(0,0,0,0.35), 0 2px 4px rgba(0,0,0,0.2)',
                      transform: 'rotate(-1deg)',
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute -top-4 left-1/2 w-24 h-9 border border-white/40"
                      style={{
                        transform: 'translateX(-50%) rotate(-4deg)',
                        background: 'repeating-linear-gradient(55deg, rgba(255,255,255,0.75) 0px, rgba(255,255,255,0.75) 3px, rgba(255,255,255,0.55) 3px, rgba(255,255,255,0.55) 6px)',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
                      }}
                    />

                    <div className="flex flex-col gap-3" style={{ fontFamily: "'Caveat', cursive" }}>
                      {tareaNoteLines.length === 0 ? (
                        <p className="text-center text-xl text-slate-700">No hay tareas.</p>
                      ) : (
                        tareaNoteLines.map((t, idx) => {
                          const Tag = t.href ? 'a' : 'div';
                          const tagProps = t.href
                            ? (t.isExternal ? { href: t.href, target: '_blank', rel: 'noopener noreferrer' } : { href: t.href })
                            : {};
                          return (
                            <Tag
                              key={idx}
                              {...tagProps}
                              className={`block ${t.href ? 'hover:opacity-80 transition-opacity' : ''}`}
                            >
                              <span className="relative inline-block w-full">
                                <span className="block text-[1.15rem] font-bold leading-snug text-slate-800">{t.titulo}</span>
                                {t.completed && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute left-0 top-1/2 w-full h-[3px] bg-red-600"
                                    style={{ transform: 'translateY(-50%) rotate(-2deg)' }}
                                  />
                                )}
                              </span>
                              <span className="flex items-baseline gap-2 flex-wrap mt-0.5">
                                {!t.isDominio && (
                                  <span
                                    className="font-sans text-[10px] font-black uppercase tracking-wide text-red-800 border border-red-800 rounded px-1.5 py-0.5 inline-block"
                                    style={{ transform: `rotate(${idx % 2 === 0 ? -6 : 4}deg)` }}
                                  >
                                    {t.tipo}
                                  </span>
                                )}
                                <span
                                  className="text-[0.9rem] font-bold inline-block"
                                  style={{ color: t.inkColor, transform: `rotate(${idx % 2 === 0 ? -2 : 1.5}deg)` }}
                                >
                                  vence {formatDueDateForDia(t.day_due)}
                                  {t.extended && ' · +1 clase'}
                                </span>
                              </span>
                            </Tag>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <LearningPathTile liveDia={liveDia} course={course} courseTasks={safeTareas} fechaByDia={fechaByDia} variant="active" />
              {getAssignedDominioTasks(safeTareas, liveDia).some(
                (task) => isArchivedAndVisible(task, fechaByDia, userData?.progress?.[task.path_id]?.teacherOverride)
              ) && (
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
                  <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3">📦 Rutas Archivadas</h3>
                  <LearningPathTile liveDia={liveDia} course={course} courseTasks={safeTareas} fechaByDia={fechaByDia} variant="archived" />
                </div>
              )}
              <PracticeHubTile course={course} />
              <LeaderboardCard course={course} />
              <HallOfFameCard course={course} />
              <div className="pt-6 border-t border-slate-200 space-y-6">
                {/* 🟢 FIXED RESOURCE HUB PROP */}
                <ResourceHub course={course} />

                <Countdown course={course} />
              </div>
            </div>
          </div>
  
          <div className="pt-12 mt-12 w-full border-t border-slate-100">
             {/* 🔗 UTILITY: RECURSOS */}
             <UtilityCard type="recurso" data={activeRecursos} />
          </div>
        </div>
  
        {/* 🔥 CALENTAMIENTO PROMEDIO BREAKDOWN MODAL */}
        {showWarmupModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto">
              <div className="bg-slate-900 p-5 flex justify-between items-center sticky top-0">
                <div>
                  <h2 className="text-white font-black uppercase tracking-widest text-lg">Mis Calentamientos</h2>
                  <p className="text-orange-400 font-bold text-xs uppercase tracking-widest mt-1">Promedio: {warmupAverage}%</p>
                </div>
                <button
                  onClick={() => setShowWarmupModal(false)}
                  className="text-slate-400 hover:text-white text-3xl font-bold leading-none p-2 -mr-2"
                >
                  ×
                </button>
              </div>
  
              <div className="p-6 space-y-3 bg-slate-50">
                {warmupBreakdown.length === 0 ? (
                  <p className="text-center text-slate-500 italic font-bold py-8">
                    Todavía no hay calentamientos asignados.
                  </p>
                ) : (
                  warmupBreakdown.map((item) => {
                    const gradeClasses = item.excusedByTeacher
                      ? 'bg-sky-50 text-sky-600 border-sky-200'
                      : !item.completed
                      ? 'bg-slate-100 text-slate-400 border-slate-200'
                      : item.grade < 50
                      ? 'bg-rose-50 text-rose-600 border-rose-200'
                      : item.grade < 70
                      ? 'bg-amber-50 text-amber-600 border-amber-200'
                      : 'bg-emerald-50 text-emerald-600 border-emerald-200';

                    const isPractica = item.kind === 'practica';
                    const isCuriosidad = item.kind === 'curiosidad';
                    // An excused item has nothing left to do — show it as a
                    // plain (non-clickable) row instead of linking into the
                    // activity, so a student isn't prompted to complete
                    // something the teacher already excused.
                    const CardTag = item.excusedByTeacher ? 'div' : Link;
                    const cardProps = item.excusedByTeacher
                      ? {}
                      : {
                          to: isCuriosidad
                            ? `/curiosidad-quiz/${item.id}`
                            : isPractica
                            ? `/practica/tarjeta/${item.id}`
                            : `/calentamiento/${item.course}/${item.dia}`,
                          onClick: () => setShowWarmupModal(false),
                        };
                    return (
                      <CardTag
                        key={item.id}
                        {...cardProps}
                        className={`block bg-white rounded-xl border border-slate-200 p-4 transition-all ${
                          item.excusedByTeacher ? '' : 'hover:border-orange-300 hover:shadow-md'
                        }`}
                      >
                        <div className="flex justify-between items-center gap-3">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 text-sm truncate">{isCuriosidad ? '✨' : isPractica ? '✏️' : '🔥'} Día {item.dia}: {item.title}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{item.fecha}</p>
                          </div>
                          <div className={`shrink-0 border rounded-lg px-3 py-1.5 text-center min-w-[70px] font-black text-xs ${gradeClasses}`}>
                            {item.excusedByTeacher ? 'Excusada' : item.completed ? `${item.grade}%` : 'Sin hacer'}
                          </div>
                        </div>

                        {item.errors.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                            <p className="text-[9px] font-black uppercase tracking-widest text-rose-500">
                              Fallaste ({item.errors.length}):
                            </p>
                            {item.errors.map((err, i) => (
                              <p key={i} className="text-[11px] text-slate-500">
                                {isPractica ? (
                                  <>{err.prompt} — era <span className="text-emerald-600 font-mono">{err.expected}</span></>
                                ) : (
                                  <><span className="font-bold text-slate-700">{err.verb}</span> ({err.subject}, {err.tense}) —
                                  era <span className="text-emerald-600 font-mono">{err.expected}</span></>
                                )}
                              </p>
                            ))}
                          </div>
                        )}
                      </CardTag>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ThemeContext.Provider>
  );
};

export default Dashboard;
