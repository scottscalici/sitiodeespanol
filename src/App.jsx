import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { ThemeProvider } from './context/ThemeContext';
import ScrollToTop from './components/ScrollToTop';
import ReassessmentLockGuard from './components/ReassessmentLockGuard';

import Login from './student/Login';
import Dashboard from './student/Dashboard';

import MakeupAlerts from './components/makeup/MakeupAlerts';
import GatoAviso from './components/ruido/GatoAviso';
import ErrorBoundary from './components/ErrorBoundary';
import PageLoading from './components/PageLoading';

// Every page except the login and the Dashboard downloads only when someone
// opens it. Importing one normally here puts it in the file every visitor has
// to download first (it was 4 MB, mostly teacher pages).
// 🎓 Student pages
const PublicPlanPage = React.lazy(() => import('./student/PublicPlanPage'));
const LoteriaPage = React.lazy(() => import('./student/LoteriaPage'));
const OralPage = React.lazy(() => import('./student/OralPage'));
const OralManager = React.lazy(() => import('./admin/managers/OralManager'));
const TabuPage = React.lazy(() => import('./student/TabuPage'));
const TabuManager = React.lazy(() => import('./admin/managers/TabuManager'));
const PracticasPage = React.lazy(() => import('./student/PracticasPage'));
const CalentamientosPage = React.lazy(() => import('./student/CalentamientosPage'));
const RutasPage = React.lazy(() => import('./student/RutasPage'));
const MisExamenesPage = React.lazy(() => import('./student/MisExamenesPage'));
const MiNotaPage = React.lazy(() => import('./student/MiNotaPage'));
const PostalesPage = React.lazy(() => import('./student/PostalesPage'));
const RetoCarteroPage = React.lazy(() => import('./student/RetoCarteroPage'));
const RadioPage = React.lazy(() => import('./student/RadioPage'));
const EscribirPage = React.lazy(() => import('./student/EscribirPage'));
const EscritosManager = React.lazy(() => import('./admin/managers/EscritosManager'));
const RadioIBPage = React.lazy(() => import('./student/RadioIBPage'));
const ConversacionesPage = React.lazy(() => import('./student/ConversacionesPage'));
const MusicaEngine = React.lazy(() => import('./student/MusicaEngine'));
const AtandoCabosPage = React.lazy(() => import('./student/AtandoCabosPage'));
const CalentamientoEngine = React.lazy(() => import('./student/CalentamientoEngine'));
const CuriosidadQuizEngine = React.lazy(() => import('./student/CuriosidadQuizEngine'));
const PracticeCardEngine = React.lazy(() => import('./student/PracticeCardEngine'));
const ReadingCardEngine = React.lazy(() => import('./student/ReadingCardEngine'));
const CulturaSandbox = React.lazy(() => import('./student/CulturaSandbox'));
const EslabonesFinales = React.lazy(() => import('./student/EslabonesFinales'));
const RecreoHub = React.lazy(() => import('./student/RecreoHub'));
const FaqPage = React.lazy(() => import('./student/FaqPage'));
const SenordlePage = React.lazy(() => import('./student/SenordlePage'));
const StudentLearningPath = React.lazy(() => import('./student/StudentLearningPath'));
const KPracticePage = React.lazy(() => import('./student/KPracticePage'));
const PracticeHub = React.lazy(() => import('./student/PracticeHub'));
const Recuperacion = React.lazy(() => import('./student/Recuperacion'));
const BibliotecaPage = React.lazy(() => import('./student/BibliotecaPage'));
const CinePage = React.lazy(() => import('./student/CinePage'));
const TicoTalkManager = React.lazy(() => import('./admin/managers/TicoTalkManager'));
const TicoTalk = React.lazy(() => import('./student/TicoTalk'));
const WorkoutEngine = React.lazy(() => import('./student/WorkoutEngine'));
const GrammarNoteViewer = React.lazy(() => import('./student/GrammarNoteViewer'));
const VocabPage = React.lazy(() => import('./student/VocabPage'));
const VocabIndexPage = React.lazy(() => import('./student/VocabIndexPage'));
const GrammarIndexPage = React.lazy(() => import('./student/GrammarIndexPage'));
const GrammarCategoryPage = React.lazy(() => import('./student/GrammarCategoryPage'));
const GrammarDaysPage = React.lazy(() => import('./student/GrammarDaysPage'));
const GrammarChapterIndexPage = React.lazy(() => import('./student/GrammarChapterIndexPage'));
const GrammarPrintView = React.lazy(() => import('./student/GrammarPrintView'));
const LecturaPage = React.lazy(() => import('./student/LecturaPage'));
const GlosarioIdiomaticoPage = React.lazy(() => import('./student/GlosarioIdiomaticoPage'));
const ConexionesCulturalesPage = React.lazy(() => import('./student/ConexionesCulturalesPage'));
const FotosAzarPage = React.lazy(() => import('./student/FotosAzarPage'));
const ConectoresEngine = React.lazy(() => import('./student/ConectoresEngine'));
const ImpostorLobbyPage = React.lazy(() => import('./student/ImpostorLobbyPage'));
const ImpostorRoomPage = React.lazy(() => import('./student/ImpostorRoomPage'));
const TriviaLobbyPage = React.lazy(() => import('./student/TriviaLobbyPage'));
const TriviaRoomPage = React.lazy(() => import('./student/TriviaRoomPage'));
const ZasLobbyPage = React.lazy(() => import('./student/ZasLobbyPage'));
const ZasRoomPage = React.lazy(() => import('./student/ZasRoomPage'));
const PizarrasPage = React.lazy(() => import('./student/PizarrasPage'));
const SampleSentencesPage = React.lazy(() => import('./student/SampleSentencesPage'));
const SilabasPage = React.lazy(() => import('./student/SilabasPage'));
const SillaAzulPage = React.lazy(() => import('./student/SillaAzulPage'));
const RoscoPage = React.lazy(() => import('./student/RoscoPage'));
const MisterioPage = React.lazy(() => import('./student/MisterioPage'));
const ColadaPage = React.lazy(() => import('./student/ColadaPage'));
const ColadaArchivoPage = React.lazy(() => import('./student/ColadaArchivoPage'));
const MisterioArchivoPage = React.lazy(() => import('./student/MisterioArchivoPage'));
const PalabrasCruzadasPage = React.lazy(() => import('./student/PalabrasCruzadasPage'));
const UnaDeCuatroPage = React.lazy(() => import('./student/UnaDeCuatroPage'));
const BeisbolPage = React.lazy(() => import('./student/BeisbolPage'));
const PenalesPage = React.lazy(() => import('./student/PenalesPage'));
const RuletaPage = React.lazy(() => import('./student/RuletaPage'));
const ChasquiPage = React.lazy(() => import('./student/ChasquiPage'));
const HotelPage = React.lazy(() => import('./student/HotelPage'));
const RuidoPage = React.lazy(() => import('./admin/managers/RuidoPage'));
const TelePage = React.lazy(() => import('./admin/managers/TelePage'));
const EstadioPage = React.lazy(() => import('./student/EstadioPage'));
const AvatarBuilderPage = React.lazy(() => import('./student/AvatarBuilderPage'));
const MisCofresPage = React.lazy(() => import('./student/MisCofresPage'));
const ColeccionesPage = React.lazy(() => import('./student/ColeccionesPage'));
const MisRecompensasPage = React.lazy(() => import('./student/MisRecompensasPage'));
const TradeMarketPage = React.lazy(() => import('./student/TradeMarketPage'));
const ActivityPage = React.lazy(() => import('./components/ActivityPage'));
const ReassessmentEngine = React.lazy(() => import('./student/ReassessmentEngine'));
const ComidaContraCultura = React.lazy(() => import('./student/ComidaContraCultura'));

// 🛠️ Teacher pages
const ResourceHubManager = React.lazy(() => import('./admin/managers/ResourceHubManager'));
const ConversacionesManager = React.lazy(() => import('./admin/managers/ConversacionesManager'));
const MasterDashboard = React.lazy(() => import('./admin/MasterDashboard/MasterDashboard'));
const TeacherGradebook = React.lazy(() => import('./admin/MasterDashboard/TeacherGradebook'));
const MonthlyLeadersReport = React.lazy(() => import('./admin/managers/MonthlyLeadersReport'));
const DailyPlanHub = React.lazy(() => import('./admin/MasterDashboard/components/DailyPlanHub'));
const FaqEditorManager = React.lazy(() => import('./admin/managers/FaqEditorManager'));
const LessonPlanPage = React.lazy(() => import('./admin/managers/LessonPlanPage'));
const LessonPlanFormalPage = React.lazy(() => import('./admin/managers/LessonPlanFormalPage'));
const LessonPlanOverviewPage = React.lazy(() => import('./admin/managers/LessonPlanOverviewPage'));
const VerbVault = React.lazy(() => import('./admin/MasterDashboard/components/VerbVault'));
const VocabVault = React.lazy(() => import('./admin/MasterDashboard/components/VocabVault'));
const TareasDashboard = React.lazy(() => import('./admin/MasterDashboard/components/TareasDashboard'));
const TareasSequencer = React.lazy(() => import('./admin/MasterDashboard/components/TareasSequencer'));
const FormSenordle = React.lazy(() => import('./admin/MasterDashboard/components/FormSenordle'));
const FormAtandoCabos = React.lazy(() => import('./admin/MasterDashboard/components/FormAtandoCabos'));
const FormEslabones = React.lazy(() => import('./admin/MasterDashboard/components/FormEslabones'));
const LecturaEditorPage = React.lazy(() => import('./admin/MasterDashboard/components/LecturaEditorPage'));
const LecturasSequencer = React.lazy(() => import('./admin/MasterDashboard/components/LecturasSequencer'));
const ReadingCardsSequencer = React.lazy(() => import('./admin/MasterDashboard/components/ReadingCardsSequencer'));
const ReadingGradingQueue = React.lazy(() => import('./admin/MasterDashboard/components/ReadingGradingQueue'));
const SongTicketQueue = React.lazy(() => import('./admin/managers/SongTicketQueue'));
const TeacherAlertLog = React.lazy(() => import('./admin/managers/TeacherAlertLog'));
const HelpNeededPage = React.lazy(() => import('./admin/managers/HelpNeededPage'));
const ReassessmentConfigManager = React.lazy(() => import('./admin/MasterDashboard/components/ReassessmentConfigManager'));
const ClassScheduleManager = React.lazy(() => import('./admin/MasterDashboard/components/ClassScheduleManager'));
const ConectoresManager = React.lazy(() => import('./admin/managers/ConectoresManager'));
const ImpostorThemesManager = React.lazy(() => import('./admin/managers/ImpostorThemesManager'));
const UnlockablesManager = React.lazy(() => import('./admin/managers/UnlockablesManager'));
const ChestRewardsManager = React.lazy(() => import('./admin/managers/ChestRewardsManager'));
const AvatarSlotPositionManager = React.lazy(() => import('./admin/managers/AvatarSlotPositionManager'));
const PathManager = React.lazy(() => import('./admin/managers/PathManager'));
const SeatingChartManager = React.lazy(() => import('./admin/managers/SeatingChartManager'));
const AsistenciaPage = React.lazy(() => import('./admin/managers/AsistenciaPage'));
const RosterManager = React.lazy(() => import('./admin/managers/RosterManager'));
const PrintSeatingChart = React.lazy(() => import('./admin/managers/PrintSeatingChart'));
const GamificationManager = React.lazy(() => import('./admin/managers/GamificationManager'));
const SampleSentencesManager = React.lazy(() => import('./admin/managers/SampleSentencesManager'));
const CalentamientoAdmin = React.lazy(() => import('./admin/managers/CalentamientoAdmin'));
const CalentamientoUploader = React.lazy(() => import('./admin/uploaders/CalentamientoUploader'));
const ChapterLearningPathImporter = React.lazy(() => import('./admin/uploaders/ChapterLearningPathImporter'));
const PracticeCardAdmin = React.lazy(() => import('./admin/managers/PracticeCardAdmin'));
const PracticeCardsSequencer = React.lazy(() => import('./admin/MasterDashboard/components/PracticeCardsSequencer'));
const PracticeCardsUploader = React.lazy(() => import('./admin/uploaders/PracticeCardsUploader'));
const PasapalabraClueUploader = React.lazy(() => import('./admin/uploaders/PasapalabraClueUploader'));
const ReadingCardsUploader = React.lazy(() => import('./admin/uploaders/ReadingCardsUploader'));
const VerbEditor = React.lazy(() => import('./admin/managers/VerbEditor'));
const VerbAudit = React.lazy(() => import('./admin/managers/VerbAudit'));
const VerbSchoologyExport = React.lazy(() => import('./admin/managers/VerbSchoologyExport'));
const SilabasAdmin = React.lazy(() => import('./admin/managers/SilabasAdmin'));
const CuriosidadesManager = React.lazy(() => import('./admin/managers/CuriosidadesManager'));
const ImageCardsManager = React.lazy(() => import('./admin/managers/ImageCardsManager'));
const QuestionPoolManager = React.lazy(() => import('./admin/managers/QuestionPoolManager'));
const ArcadeTilesManager = React.lazy(() => import('./admin/managers/ArcadeTilesManager'));
const PasapalabraBankManager = React.lazy(() => import('./admin/managers/PasapalabraBankManager'));
const MisterioManager = React.lazy(() => import('./admin/managers/MisterioManager'));
const ColadaManager = React.lazy(() => import('./admin/managers/ColadaManager'));
const MediaMigrationManager = React.lazy(() => import('./admin/managers/MediaMigrationManager'));
const DestacadoManager = React.lazy(() => import('./admin/managers/DestacadoManager'));
const MusicaEditor = React.lazy(() => import('./admin/managers/MusicaEditor'));
const MusicaManager = React.lazy(() => import('./admin/managers/MusicaManager'));
const PrintMusica = React.lazy(() => import('./admin/managers/PrintMusica'));
const VideosManager = React.lazy(() => import('./admin/managers/VideosManager'));
const AudioManager = React.lazy(() => import('./admin/managers/AudioManager'));
const DailyControlPanel = React.lazy(() => import('./admin/managers/DailyControlPanel'));
const EvaluacionesSequencer = React.lazy(() => import('./admin/sequencers/EvaluacionesSequencer'));
const GramaticaSequencer = React.lazy(() => import('./admin/sequencers/GramaticaSequencer'));
const GrammarNotesManager = React.lazy(() => import('./admin/managers/GrammarNotesManager'));
const GrammarChapterIndexManager = React.lazy(() => import('./admin/managers/GrammarChapterIndexManager'));
const GrammarNotesUploader = React.lazy(() => import('./admin/uploaders/GrammarNotesUploader'));
const FormLearningPath = React.lazy(() => import('./admin/FormLearningPath/FormLearningPath'));
const VocabSequencer = React.lazy(() => import('./admin/sequencers/VocabSequencer'));
const SentenceManager = React.lazy(() => import('./admin/managers/SentenceManager'));
const SentenceTagMigration = React.lazy(() => import('./admin/uploaders/SentenceTagMigration'));
const SentenceDuplicateFinder = React.lazy(() => import('./admin/uploaders/SentenceDuplicateFinder'));
const PracticeCircleFieldBackfill = React.lazy(() => import('./admin/uploaders/PracticeCircleFieldBackfill'));
const CulturaUploader = React.lazy(() => import('./admin/uploaders/CulturaUploader'));
const CuriosidadesUploader = React.lazy(() => import('./admin/uploaders/CuriosidadesUploader'));
const DestacadoUploader = React.lazy(() => import('./admin/uploaders/DestacadoUploader'));
const SenordleUploader = React.lazy(() => import('./admin/uploaders/SenordleUploader'));
const TieredCulturaUploader = React.lazy(() => import('./admin/uploaders/TieredCulturaUploader'));
const VerbUploader = React.lazy(() => import('./admin/uploaders/VerbUploader'));
const IdiomPracticeImporter = React.lazy(() => import('./admin/uploaders/IdiomPracticeImporter'));
const VocabUploader = React.lazy(() => import('./admin/uploaders/VocabUploader'));

// 🛡️ ADMIN BOUNCER COMPONENT
const AdminRoute = ({ user, role, children }) => {
  if (!user || role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return children;
};

// The gated, login-required part of the app — everything App() used to
// render directly once `loading`/`user` resolved. Pulled out into its own
// component so App() can mount it behind a wildcard `/*` Route, as a
// SIBLING of the new public PublicPlanPage route below, instead of behind
// a hard `if (!user) return <Login/>` that used to run before any Router
// even existed — that early return was what made it impossible to have
// ANY unauthenticated route in this app at all (see
// docs/schoology-parent-page.md). Every absolute path inside this
// component's own <Routes> (e.g. path="/juegos/senordle") still matches
// against the FULL current URL exactly as before — React Router v6
// resolves an absolute (leading-slash) path from the root regardless of
// nesting depth, it's only a RELATIVE path that would get prefixed by the
// parent's own matched segment. Nothing about any existing route's
// behavior changes.
function AuthenticatedApp({ loading, user, role }) {
  const { pathname } = useLocation();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <h2 className="text-xl font-bold animate-pulse text-slate-400 uppercase tracking-widest">
          Cargando el Gimnasio...
        </h2>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <ThemeProvider>
      <ReassessmentLockGuard />
      <MakeupAlerts />
      <GatoAviso />
      <div className="min-h-screen bg-slate-50 flex flex-col">
        {user?.isAnonymous && (
          <div className="print:hidden sticky top-0 z-50 bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md">
            <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
              <span className="font-black text-xs sm:text-sm uppercase tracking-wide">
                👤 Sesión de Invitado — tu progreso no se guardará
              </span>
              <button
                onClick={() => signOut(auth)}
                className="bg-white/20 hover:bg-white text-white hover:text-orange-700 font-black text-[11px] uppercase tracking-wide px-3 py-1 rounded-md transition-colors"
              >
                Crear Cuenta
              </button>
            </div>
          </div>
        )}
        <main className="w-full flex-grow">
          <ErrorBoundary resetKey={pathname}>
          <React.Suspense fallback={<PageLoading />}>
          <Routes>
            {/* 🟢 PUBLIC STUDENT ROUTES */}
            <Route path="/" element={<Dashboard user={user} />} />
            <Route path="/juegos/senordle" element={<SenordlePage />} />
            <Route path="/actividad/:type/:id" element={<ActivityPage />} />
            <Route path="/recreo" element={<RecreoHub />} />
            <Route path="/mi-avatar" element={<AvatarBuilderPage />} />
            <Route path="/mis-cofres" element={<MisCofresPage />} />
            <Route path="/mi-pasaporte" element={<ColeccionesPage />} />
            <Route path="/mis-recompensas" element={<MisRecompensasPage />} />
            <Route path="/mercado" element={<TradeMarketPage />} />
            <Route path="/preguntas-frecuentes" element={<FaqPage />} />
            <Route path="/recreo/ticotalk" element={<TicoTalk />} />
            <Route
              path="/recreo/comida-cultura"
              element={<ComidaContraCultura />}
            />
            {/* The game's own Home Screen icon opens here (see vite.config.js) */}
            <Route path="/comida" element={<ComidaContraCultura app />} />
            <Route path="/juegos/atandocabos" element={<AtandoCabosPage />} />
            <Route path="/juegos/eslabones" element={<EslabonesFinales />} />
            <Route path="/juegos/impostor" element={<ImpostorLobbyPage />} />
            <Route path="/juegos/impostor/:roomCode" element={<ImpostorRoomPage />} />
            <Route path="/juegos/rafaga" element={<TriviaLobbyPage />} />
            <Route path="/juegos/rafaga/:roomCode" element={<TriviaRoomPage />} />
            <Route path="/juegos/zas" element={<ZasLobbyPage />} />
            <Route path="/juegos/zas/:roomCode" element={<ZasRoomPage />} />
            <Route path="/juegos/silabas" element={<SilabasPage />} />
            <Route path="/juegos/silla-azul" element={<SillaAzulPage />} />
            <Route path="/juegos/rosco" element={<RoscoPage />} />
            <Route path="/juegos/colada" element={<ColadaPage />} />
            <Route path="/juegos/colada/archivo" element={<ColadaArchivoPage />} />
            <Route path="/juegos/colada/:id" element={<ColadaPage />} />
            <Route path="/juegos/misterio" element={<MisterioPage />} />
            <Route path="/juegos/misterio/archivo" element={<MisterioArchivoPage />} />
            <Route path="/juegos/misterio/:fecha" element={<MisterioPage />} />
            <Route path="/juegos/palabras-cruzadas" element={<PalabrasCruzadasPage />} />
            <Route path="/juegos/beisbol" element={<BeisbolPage />} />
            <Route path="/juegos/penales" element={<PenalesPage />} />
            <Route path="/juegos/ruleta" element={<RuletaPage />} />
            <Route path="/juegos/chasqui" element={<ChasquiPage />} />
            <Route path="/juegos/hotel" element={<HotelPage />} />
            <Route path="/juegos/una-de-cuatro" element={<UnaDeCuatroPage />} />
            <Route path="/practica/oraciones/:courseId/:targetDia" element={<SampleSentencesPage />} />
            <Route path="/pizarras" element={<PizarrasPage />} />
            <Route path="/curiosidades" element={<LoteriaPage />} />
            <Route path="/practicas" element={<PracticasPage />} />
            <Route path="/calentamientos" element={<CalentamientosPage />} />
            <Route path="/rutas" element={<RutasPage />} />
            <Route path="/mis-examenes" element={<MisExamenesPage />} />
            <Route path="/mi-nota" element={<MiNotaPage />} />
            <Route path="/postales" element={<PostalesPage />} />
            <Route path="/postales/reto" element={<RetoCarteroPage />} />
            <Route path="/biblioteca" element={<BibliotecaPage />} />
            <Route path="/cine" element={<CinePage />} />
            <Route path="/cine/:id" element={<CinePage />} />
            <Route path="/actividad/video/:id" element={<CinePage />} />
            <Route path="/radio" element={<RadioPage />} />
            <Route path="/radio/ib" element={<RadioIBPage />} />
            <Route path="/radio/:id" element={<RadioPage />} />
            <Route path="/conversaciones" element={<ConversacionesPage />} />
            <Route path="/escribir" element={<EscribirPage />} />
            <Route path="/escribir/:id" element={<EscribirPage />} />
            <Route path="/admin-escritos" element={<AdminRoute user={user} role={role}><EscritosManager /></AdminRoute>} />
            <Route path="/oral" element={<OralPage />} />
            <Route path="/oral/:id" element={<OralPage />} />
            <Route path="/admin-oral/fotos" element={<AdminRoute user={user} role={role}><OralPage key="secret" secret /></AdminRoute>} />
            <Route path="/admin-oral/fotos/:id" element={<AdminRoute user={user} role={role}><OralPage key="secret" secret /></AdminRoute>} />
            <Route path="/admin-oral" element={<AdminRoute user={user} role={role}><OralManager /></AdminRoute>} />
            <Route path="/admin-ruido" element={<AdminRoute user={user} role={role}><RuidoPage /></AdminRoute>} />
            <Route path="/admin-tele" element={<AdminRoute user={user} role={role}><TelePage /></AdminRoute>} />
            <Route path="/tabu" element={<TabuPage />} />
            <Route path="/tabu/:setId/:section" element={<TabuPage />} />
            <Route path="/admin-tabu" element={<AdminRoute user={user} role={role}><TabuManager /></AdminRoute>} />
            <Route path="/musica" element={<MusicaEngine />} />
            <Route path="/musica/:id" element={<MusicaEngine />} />
            <Route path="/student-learning-path/:targetDia?" element={<StudentLearningPath />} />
            {/* Unlisted on purpose — no nav link anywhere, no login. A
                personal-use practice page (see KPracticePage.jsx) pulling
                from the separate kpractice_* content pool. */}
            <Route path="/kpractice" element={<KPracticePage />} />
            <Route path="/practice-hub" element={<PracticeHub />} />
            <Route path="/recuperacion" element={<Recuperacion />} />
            <Route path="/reevaluacion/:circleId" element={<ReassessmentEngine />} />
            {/* The on-site quiz itself — same engine as the reassessment
                retake above, just without the recuperación gate requirement
                (see ReassessmentEngine.jsx's own top comment). */}
            <Route path="/examen/:circleId" element={<ReassessmentEngine requireGatePass={false} />} />
            <Route path="/student-learning-path-questions" element={<WorkoutEngine />} />
            <Route path="/calentamiento/:courseId/:targetDia" element={<CalentamientoEngine />} />
            <Route path="/curiosidad-quiz/:curiosidadId" element={<CuriosidadQuizEngine />} />
            <Route path="/practica/tarjeta/:cardId" element={<PracticeCardEngine />} />
            <Route path="/practica/tarjeta/:courseId/:targetDia" element={<PracticeCardEngine />} />
            <Route path="/lectura/tarjeta/:readingId" element={<ReadingCardEngine />} />
            <Route path="/lectura/tarjeta/:courseId/:targetDia" element={<ReadingCardEngine />} />
            <Route path="/gramatica" element={<GrammarIndexPage />} />
            <Route path="/gramatica/imprimir" element={<GrammarPrintView />} />
            <Route path="/gramatica/dias" element={<GrammarDaysPage />} />
            <Route path="/gramatica/categoria/:categoryName" element={<GrammarCategoryPage />} />
            <Route path="/gramatica/capitulo/:course/:chapter" element={<GrammarChapterIndexPage />} />
            <Route path="/gramatica/:noteId" element={<GrammarNoteViewer />} />
            <Route path="/vocabulario" element={<VocabIndexPage />} />
            <Route path="/vocabulario/:bundleId" element={<VocabPage />} />
            <Route path="/lectura/:lecturaId" element={<LecturaPage />} /> {/* 👈 STUDENT ROUTE */}
            <Route path="/glosario-idiomatico" element={<GlosarioIdiomaticoPage />} />
            <Route path="/conexiones-culturales" element={<ConexionesCulturalesPage />} />
            <Route path="/fotos-azar" element={<FotosAzarPage />} />
            <Route path="/practica/conectores" element={<ConectoresEngine />} />
            <Route path="/estadio/:courseId" element={<EstadioPage />} />
            <Route path="/salon-de-la-fama/:courseId" element={<EstadioPage />} />


            {/* 🔴 SECURE ADMIN ROUTES */}
            <Route
              path="/admin-secret-portal-vocab"
              element={
                <AdminRoute user={user} role={role}>
                  <VocabUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-verb"
              element={
                <AdminRoute user={user} role={role}>
                  <VerbUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-cultura"
              element={
                <AdminRoute user={user} role={role}>
                  <CulturaUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-tieredcultura"
              element={
                <AdminRoute user={user} role={role}>
                  <TieredCulturaUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-destacado"
              element={
                <AdminRoute user={user} role={role}>
                  <DestacadoUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-vocab-sequencer"
              element={
                <AdminRoute user={user} role={role}>
                  <VocabSequencer />
                </AdminRoute>
              }
            />
            {/* 👈 NEW ADMIN LECTURAS ROUTES */}
            <Route
              path="/admin-lecturas-editor"
              element={
                <AdminRoute user={user} role={role}>
                  <LecturaEditorPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-lecturas-sequencer"
              element={
                <AdminRoute user={user} role={role}>
                  <LecturasSequencer />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-reading-cards-sequencer"
              element={
                <AdminRoute user={user} role={role}>
                  <ReadingCardsSequencer />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-master"
              element={
                <AdminRoute user={user} role={role}>
                  <MasterDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-musica"
              element={
                <AdminRoute user={user} role={role}>
                  <MusicaManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-musica-editor/:id"
              element={
                <AdminRoute user={user} role={role}>
                  <MusicaEditor />
                </AdminRoute>
              }
            />
            <Route
  path="/admin-resource-hub"
  element={
    <AdminRoute user={user} role={role}>
      <ResourceHubManager />
    </AdminRoute>
  }
/>
            <Route
              path="/admin-daily-plan-conversaciones"
              element={
                <AdminRoute user={user} role={role}>
                  <ConversacionesManager />
                </AdminRoute>
              }
            />
<Route
  path="/admin-secret-portal-conectores"
  element={
    <AdminRoute user={user} role={role}>
      <ConectoresManager />
    </AdminRoute>
  }
/>

            <Route
              path="/print-musica/:id"
              element={
                <AdminRoute user={user} role={role}>
                  <PrintMusica />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-destacado"
              element={
                <AdminRoute user={user} role={role}>
                  <DestacadoManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-videos"
              element={
                <AdminRoute user={user} role={role}>
                  <VideosManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-audio"
              element={
                <AdminRoute user={user} role={role}>
                  <AudioManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-control-diario"
              element={
                <AdminRoute user={user} role={role}>
                  <DailyControlPanel />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-senordle"
              element={
                <AdminRoute user={user} role={role}>
                  <SenordleUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-idioms"
              element={
                <AdminRoute user={user} role={role}>
                  <IdiomPracticeImporter />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-atandocabos"
              element={
                <AdminRoute user={user} role={role}>
                  <FormAtandoCabos />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-eslabones"
              element={
                <AdminRoute user={user} role={role}>
                  <FormEslabones />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-impostor-themes"
              element={
                <AdminRoute user={user} role={role}>
                  <ImpostorThemesManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-unlockables"
              element={
                <AdminRoute user={user} role={role}>
                  <UnlockablesManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-chest-rewards"
              element={
                <AdminRoute user={user} role={role}>
                  <ChestRewardsManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-avatar-slot-positions"
              element={
                <AdminRoute user={user} role={role}>
                  <AvatarSlotPositionManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-path-manager"
              element={
                <AdminRoute user={user} role={role}>
                  <PathManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-circle-field-backfill"
              element={
                <AdminRoute user={user} role={role}>
                  <PracticeCircleFieldBackfill />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-seating-chart"
              element={
                <AdminRoute user={user} role={role}>
                  <SeatingChartManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-asistencia"
              element={
                <AdminRoute user={user} role={role}>
                  <AsistenciaPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-roster"
              element={
                <AdminRoute user={user} role={role}>
                  <RosterManager />
                </AdminRoute>
              }
            />
            <Route
              path="/print-seating-chart/:chartId"
              element={
                <AdminRoute user={user} role={role}>
                  <PrintSeatingChart />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-gamification"
              element={
                <AdminRoute user={user} role={role}>
                  <GamificationManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-oraciones"
              element={
                <AdminRoute user={user} role={role}>
                  <SampleSentencesManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-verbvault"
              element={
                <AdminRoute user={user} role={role}>
                  <VerbVault />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-vocabvault"
              element={
                <AdminRoute user={user} role={role}>
                  <VocabVault />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-tareas"
              element={
                <AdminRoute user={user} role={role}>
                  <TareasDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-hub"
              element={
                <AdminRoute user={user} role={role}>
                  <DailyPlanHub />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-faq-editor"
              element={
                <AdminRoute user={user} role={role}>
                  <FaqEditorManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-lesson-plan"
              element={
                <AdminRoute user={user} role={role}>
                  <LessonPlanPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-lesson-plan-formal/:course/:dia"
              element={
                <AdminRoute user={user} role={role}>
                  <LessonPlanFormalPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-lesson-plan-overview"
              element={
                <AdminRoute user={user} role={role}>
                  <LessonPlanOverviewPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-learning-path"
              element={
                <AdminRoute user={user} role={role}>
                  <FormLearningPath />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-practice-hub"
              element={
                <AdminRoute user={user} role={role}>
                  <FormLearningPath mode="practiceHub" />
                </AdminRoute>
              }
            />
            <Route
  path="/admin-secret-portal-sentences"
  element={
    <AdminRoute user={user} role={role}>
      <SentenceManager />
    </AdminRoute>
  }
/>
            <Route
              path="/admin-secret-portal-sentence-tag-migration"
              element={
                <AdminRoute user={user} role={role}>
                  <SentenceTagMigration />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-sentence-duplicate-finder"
              element={
                <AdminRoute user={user} role={role}>
                  <SentenceDuplicateFinder />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-grades"
              element={
                <AdminRoute user={user} role={role}>
                  <TeacherGradebook />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-monthly-leaders"
              element={
                <AdminRoute user={user} role={role}>
                  <MonthlyLeadersReport />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-evals"
              element={
                <AdminRoute user={user} role={role}>
                  <EvaluacionesSequencer />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-gramatica"
              element={
                <AdminRoute user={user} role={role}>
                  <GramaticaSequencer />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-grammar-notes"
              element={
                <AdminRoute user={user} role={role}>
                  <GrammarNotesManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-grammar-notes-upload"
              element={
                <AdminRoute user={user} role={role}>
                  <GrammarNotesUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-grammar-chapter-index"
              element={
                <AdminRoute user={user} role={role}>
                  <GrammarChapterIndexManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-curiosidades"
              element={
                <AdminRoute user={user} role={role}>
                  <CuriosidadesManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-image-cards"
              element={
                <AdminRoute user={user} role={role}>
                  <ImageCardsManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-question-pool"
              element={
                <AdminRoute user={user} role={role}>
                  <QuestionPoolManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-arcade-tiles"
              element={
                <AdminRoute user={user} role={role}>
                  <ArcadeTilesManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-media-migration"
              element={
                <AdminRoute user={user} role={role}>
                  <MediaMigrationManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-tareas"
              element={
                <AdminRoute user={user} role={role}>
                  <TareasSequencer />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-ticotalk"
              element={
                <AdminRoute user={user} role={role}>
                  <TicoTalkManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-daily-plan-curiosidadesupload"
              element={
                <AdminRoute user={user} role={role}>
                  <CuriosidadesUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-calentamiento"
              element={
                <AdminRoute user={user} role={role}>
                  <CalentamientoAdmin />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-calentamiento-upload"
              element={
                <AdminRoute user={user} role={role}>
                  <CalentamientoUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-practice-cards"
              element={
                <AdminRoute user={user} role={role}>
                  <PracticeCardAdmin />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-chapter-import"
              element={
                <AdminRoute user={user} role={role}>
                  <ChapterLearningPathImporter />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-practice-cards-sequencer"
              element={
                <AdminRoute user={user} role={role}>
                  <PracticeCardsSequencer />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-practice-cards-upload"
              element={
                <AdminRoute user={user} role={role}>
                  <PracticeCardsUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-pasapalabra-upload"
              element={
                <AdminRoute user={user} role={role}>
                  <PasapalabraClueUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-colada"
              element={
                <AdminRoute user={user} role={role}>
                  <ColadaManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-misterio"
              element={
                <AdminRoute user={user} role={role}>
                  <MisterioManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-pasapalabra-bank"
              element={
                <AdminRoute user={user} role={role}>
                  <PasapalabraBankManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-reassessment-config"
              element={
                <AdminRoute user={user} role={role}>
                  <ReassessmentConfigManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-class-schedule"
              element={
                <AdminRoute user={user} role={role}>
                  <ClassScheduleManager />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-reading-cards-grading"
              element={
                <AdminRoute user={user} role={role}>
                  <ReadingGradingQueue />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-song-tickets"
              element={
                <AdminRoute user={user} role={role}>
                  <SongTicketQueue />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-ayuda"
              element={
                <AdminRoute user={user} role={role}>
                  <HelpNeededPage />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-alert-log"
              element={
                <AdminRoute user={user} role={role}>
                  <TeacherAlertLog />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-reading-cards-upload"
              element={
                <AdminRoute user={user} role={role}>
                  <ReadingCardsUploader />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-verb-editor"
              element={
                <AdminRoute user={user} role={role}>
                  <VerbEditor />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-verb-audit"
              element={
                <AdminRoute user={user} role={role}>
                  <VerbAudit />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-verb-schoology-export"
              element={
                <AdminRoute user={user} role={role}>
                  <VerbSchoologyExport />
                </AdminRoute>
              }
            />
            <Route
              path="/admin-secret-portal-silabas"
              element={
                <AdminRoute user={user} role={role}>
                  <SilabasAdmin />
                </AdminRoute>
              }
            />
            <Route path="/admin-daily-plan-senordle" element={<FormSenordle />} />
            <Route
              path="/test-firebase"
              element={
                <AdminRoute user={user} role={role}>
                  <CulturaSandbox />
                </AdminRoute>
              }
            />
          </Routes>
          </React.Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </ThemeProvider>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      if (authUser) {
        try {
          const userRef = doc(db, 'users', authUser.uid);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            const userData = userSnap.data();
            setUser({ ...authUser, ...userData });
            setRole(userData.role || null);
          } else {
            setUser(authUser);
            setRole(null);
          }
        } catch (error) {
          console.error('Error fetching Firestore profile:', error);
          setUser(authUser);
          setRole(null);
        }
      } else {
        setUser(null);
        setRole(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {/* The one public, no-login route in the entire app — a Schoology
            parent/class-updates page, embedded per course (see
            docs/schoology-parent-page.md). Everything else still goes
            through AuthenticatedApp's own login gate below, completely
            unchanged. */}
        <Route
          path="/plan-publico/:course"
          element={
            <ErrorBoundary>
              <React.Suspense fallback={<PageLoading />}>
                <PublicPlanPage />
              </React.Suspense>
            </ErrorBoundary>
          }
        />
        <Route path="/*" element={<AuthenticatedApp loading={loading} user={user} role={role} />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
