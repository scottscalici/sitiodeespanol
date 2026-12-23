import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { ThemeProvider } from './context/ThemeContext';
import ScrollToTop from './components/ScrollToTop';
import ReassessmentLockGuard from './components/ReassessmentLockGuard';

// 🎓 STUDENT ECOSYSTEM & PAGES
import Login from './student/Login';
import PublicPlanPage from './student/PublicPlanPage';
import Dashboard from './student/Dashboard';
import MusicaEngine from './student/MusicaEngine';
import AtandoCabosPage from './student/AtandoCabosPage';
import CalentamientoEngine from './student/CalentamientoEngine';
import CuriosidadQuizEngine from './student/CuriosidadQuizEngine';
import PracticeCardEngine from './student/PracticeCardEngine';
import ReadingCardEngine from './student/ReadingCardEngine';
import CulturaSandbox from './student/CulturaSandbox';
import EslabonesFinales from './student/EslabonesFinales';
import RecreoHub from './student/RecreoHub';
import FaqPage from './student/FaqPage';
import SenordlePage from './student/SenordlePage';
import StudentLearningPath from './student/StudentLearningPath';
import KPracticePage from './student/KPracticePage';
import PracticeHub from './student/PracticeHub';
import Recuperacion from './student/Recuperacion';
import TicoTalk from './student/TicoTalk';
// Lazy — Phaser alone adds well over 1MB to the bundle, which every
// visitor would otherwise download on every page load for a game most
// never open. Code-split so it's only fetched the moment someone
// actually navigates to /recreo/comida-cultura.
const ComidaContraCultura = React.lazy(() => import('./student/ComidaContraCultura'));
import WorkoutEngine from './student/WorkoutEngine';
import GrammarNoteViewer from './student/GrammarNoteViewer';
import VocabPage from './student/VocabPage';
import VocabIndexPage from './student/VocabIndexPage';
import GrammarIndexPage from './student/GrammarIndexPage';
import GrammarCategoryPage from './student/GrammarCategoryPage';
import GrammarChapterIndexPage from './student/GrammarChapterIndexPage';
import GrammarPrintView from './student/GrammarPrintView';
import LecturaPage from './student/LecturaPage'; // 👈 NEW STUDENT READING ROUTE
import GlosarioIdiomaticoPage from './student/GlosarioIdiomaticoPage';
import ConexionesCulturalesPage from './student/ConexionesCulturalesPage';
import FotosAzarPage from './student/FotosAzarPage';
import ResourceHubManager from './admin/managers/ResourceHubManager';
import ConversacionesManager from './admin/managers/ConversacionesManager';
import ConectoresEngine from './student/ConectoresEngine';
import ImpostorLobbyPage from './student/ImpostorLobbyPage';
import ImpostorRoomPage from './student/ImpostorRoomPage';
import TriviaLobbyPage from './student/TriviaLobbyPage';
import TriviaRoomPage from './student/TriviaRoomPage';
import ZasLobbyPage from './student/ZasLobbyPage';
import ZasRoomPage from './student/ZasRoomPage';
import SampleSentencesPage from './student/SampleSentencesPage';
import SilabasPage from './student/SilabasPage';
import SillaAzulPage from './student/SillaAzulPage';
import HallOfFamePage from './student/HallOfFamePage';
import AvatarBuilderPage from './student/AvatarBuilderPage';
import MisCofresPage from './student/MisCofresPage';
import ColeccionesPage from './student/ColeccionesPage';
import MisRecompensasPage from './student/MisRecompensasPage';
import TradeMarketPage from './student/TradeMarketPage';


// ⚙️ GLOBAL UI COMPONENTS
import ActivityPage from './components/ActivityPage';
import MakeupAlerts from './components/makeup/MakeupAlerts';

// 🛠️ ADMIN MANAGERS & HUBS
import MasterDashboard from './admin/MasterDashboard/MasterDashboard';
import TeacherGradebook from './admin/MasterDashboard/TeacherGradebook';
import MonthlyLeadersReport from './admin/managers/MonthlyLeadersReport';
import DailyPlanHub from './admin/MasterDashboard/components/DailyPlanHub';
import FaqEditorManager from './admin/managers/FaqEditorManager';
import LessonPlanPage from './admin/managers/LessonPlanPage';
import LessonPlanFormalPage from './admin/managers/LessonPlanFormalPage';
import LessonPlanOverviewPage from './admin/managers/LessonPlanOverviewPage';
import VerbVault from './admin/MasterDashboard/components/VerbVault';
import VocabVault from './admin/MasterDashboard/components/VocabVault';
import TareasDashboard from './admin/MasterDashboard/components/TareasDashboard';
import TareasSequencer from './admin/MasterDashboard/components/TareasSequencer';
import FormSenordle from './admin/MasterDashboard/components/FormSenordle';
import FormAtandoCabos from './admin/MasterDashboard/components/FormAtandoCabos';
import FormEslabones from './admin/MasterDashboard/components/FormEslabones';
import LecturaEditorPage from './admin/MasterDashboard/components/LecturaEditorPage'; // 👈 NEW ADMIN EDITOR
import LecturasSequencer from './admin/MasterDashboard/components/LecturasSequencer';     // 👈 NEW ADMIN SEQUENCER
import ReadingCardsSequencer from './admin/MasterDashboard/components/ReadingCardsSequencer';
import ReadingGradingQueue from './admin/MasterDashboard/components/ReadingGradingQueue';
import SongTicketQueue from './admin/managers/SongTicketQueue';
import TeacherAlertLog from './admin/managers/TeacherAlertLog';
import ReassessmentConfigManager from './admin/MasterDashboard/components/ReassessmentConfigManager';
import ClassScheduleManager from './admin/MasterDashboard/components/ClassScheduleManager';
import ReassessmentEngine from './student/ReassessmentEngine';
import ConectoresManager from './admin/managers/ConectoresManager';
import ImpostorThemesManager from './admin/managers/ImpostorThemesManager';
import UnlockablesManager from './admin/managers/UnlockablesManager';
import ChestRewardsManager from './admin/managers/ChestRewardsManager';
import AvatarSlotPositionManager from './admin/managers/AvatarSlotPositionManager';
import PathManager from './admin/managers/PathManager';
import SeatingChartManager from './admin/managers/SeatingChartManager';
import RosterManager from './admin/managers/RosterManager';
import PrintSeatingChart from './admin/managers/PrintSeatingChart';
import GamificationManager from './admin/managers/GamificationManager';
import SampleSentencesManager from './admin/managers/SampleSentencesManager';
import CalentamientoAdmin from './admin/managers/CalentamientoAdmin';
import CalentamientoUploader from './admin/uploaders/CalentamientoUploader';
import ChapterLearningPathImporter from './admin/uploaders/ChapterLearningPathImporter';
import PracticeCardAdmin from './admin/managers/PracticeCardAdmin';
import PracticeCardsSequencer from './admin/MasterDashboard/components/PracticeCardsSequencer';
import PracticeCardsUploader from './admin/uploaders/PracticeCardsUploader';
import PasapalabraClueUploader from './admin/uploaders/PasapalabraClueUploader';
import ReadingCardsUploader from './admin/uploaders/ReadingCardsUploader';
import VerbEditor from './admin/managers/VerbEditor';
import VerbAudit from './admin/managers/VerbAudit';
import VerbSchoologyExport from './admin/managers/VerbSchoologyExport';
import SilabasAdmin from './admin/managers/SilabasAdmin';
import CuriosidadesManager from './admin/managers/CuriosidadesManager';
import ImageCardsManager from './admin/managers/ImageCardsManager';
import QuestionPoolManager from './admin/managers/QuestionPoolManager';
import ArcadeTilesManager from './admin/managers/ArcadeTilesManager';
import PasapalabraBankManager from './admin/managers/PasapalabraBankManager';
import MediaMigrationManager from './admin/managers/MediaMigrationManager';
import DestacadoManager from './admin/managers/DestacadoManager';
import MusicaEditor from './admin/managers/MusicaEditor';
import MusicaManager from './admin/managers/MusicaManager';
import PrintMusica from './admin/managers/PrintMusica';
import VideosManager from './admin/managers/VideosManager';
import AudioManager from './admin/managers/AudioManager';
import DailyControlPanel from './admin/managers/DailyControlPanel';

// 📈 ADMIN SEQUENCERS & LEARNING PATHS
import EvaluacionesSequencer from './admin/sequencers/EvaluacionesSequencer';
import GramaticaSequencer from './admin/sequencers/GramaticaSequencer';
import GrammarNotesManager from './admin/managers/GrammarNotesManager';
import GrammarChapterIndexManager from './admin/managers/GrammarChapterIndexManager';
import GrammarNotesUploader from './admin/uploaders/GrammarNotesUploader';
import FormLearningPath from './admin/FormLearningPath/FormLearningPath';
import VocabSequencer from './admin/sequencers/VocabSequencer';
import SentenceManager from './admin/managers/SentenceManager';
import SentenceTagMigration from './admin/uploaders/SentenceTagMigration';
import SentenceDuplicateFinder from './admin/uploaders/SentenceDuplicateFinder';
import PracticeCircleFieldBackfill from './admin/uploaders/PracticeCircleFieldBackfill';
// 📦 LEGACY ADMIN UPLOADERS
import CulturaUploader from './admin/uploaders/CulturaUploader';
import CuriosidadesUploader from './admin/uploaders/CuriosidadesUploader';
import DestacadoUploader from './admin/uploaders/DestacadoUploader';
import SenordleUploader from './admin/uploaders/SenordleUploader';
import TieredCulturaUploader from './admin/uploaders/TieredCulturaUploader';
import VerbUploader from './admin/uploaders/VerbUploader';
import IdiomPracticeImporter from './admin/uploaders/IdiomPracticeImporter';
import VocabUploader from './admin/uploaders/VocabUploader';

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
              element={
                <React.Suspense
                  fallback={
                    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
                      <p className="text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando...</p>
                    </div>
                  }
                >
                  <ComidaContraCultura />
                </React.Suspense>
              }
            />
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
            <Route path="/practica/oraciones/:courseId/:targetDia" element={<SampleSentencesPage />} />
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
            <Route path="/salon-de-la-fama/:courseId" element={<HallOfFamePage />} />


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
        <Route path="/plan-publico/:course" element={<PublicPlanPage />} />
        <Route path="/*" element={<AuthenticatedApp loading={loading} user={user} role={role} />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
