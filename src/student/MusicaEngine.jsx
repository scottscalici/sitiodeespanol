import { useState, useEffect, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { QUESTION_TYPES } from '../shared/questionTypes';
import { useAuth } from '../context/AuthContext';
import { awardPoints, isAdminPreview } from '../utils/pointsHelper';
import { longDate } from '../utils/examFlights';
import { getSpotifyId, getYouTubeId, normalizeSong } from '../utils/songs';
import { RecordCrates, RecordShop } from '../components/scenes/RecordShop';
import { Turntable } from '../components/musica/Turntable';
import RecordWall from '../components/musica/RecordWall';
import useClassSongs from '../hooks/useClassSongs';
import { SpotifyPlayer, YouTubePlayer } from '../components/musica/SongPlayers';

const normalize = (str) =>
  (str || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

const getBlankAnswers = (letras) => {
  if (!letras || typeof letras !== 'string') return [];
  const matches = letras.match(/\[(.*?)\]/g) || [];
  return matches.map((m) => m.slice(1, -1));
};

const PANEL = 'rounded-2xl bg-stone-950/85 border border-amber-100/15 p-5 sm:p-8 text-left';

const Shop = ({ children }) => (
  <div className="min-h-screen relative text-white font-sans">
    <RecordShop />
    <RecordCrates />
    <div className="relative z-10 w-full max-w-5xl mx-auto px-4 pt-5 pb-44 space-y-8 text-left">
      <div className="flex items-center justify-between gap-4">
        <Link to="/" className="font-bold text-amber-100 hover:text-white">← Volver al Dashboard</Link>
        <span className="hidden sm:block font-bold text-amber-100/80">La Tienda de Discos</span>
      </div>
      {children}
    </div>
  </div>
);

// The shop itself. On a song day it goes straight to that day's record.
const RecordStore = () => {
  const { wall, loading } = useClassSongs();
  if (wall[0]?.fecha === new Date().toLocaleDateString('en-CA')) return <Navigate to={`/musica/${wall[0].id}`} replace />;
  return (
    <Shop>
      <section className="grid gap-6 md:grid-cols-2 items-center">
        <div className="w-full max-w-[17rem] sm:max-w-sm mx-auto"><Turntable song={null} state="idle" /></div>
        <div>
          <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-white! leading-tight! m-0!">Hoy no hay canción nueva</h1>
          {(loading || wall.length > 0) && <p className="mt-2! text-xl text-amber-100">Elige un disco de la pared.</p>}
        </div>
      </section>
      <RecordWall wall={wall} loading={loading} />
    </Shop>
  );
};

const SongPage = ({ id }) => {
  const { wall, loading: wallLoading } = useClassSongs();
  const { userData } = useAuth();

  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [youtubeState, setYoutubeState] = useState('idle');
  const [spotifyState, setSpotifyState] = useState('idle');

  // Store student answers
  const [clozeAnswers, setClozeAnswers] = useState({});
  const [checked, setChecked] = useState(null); // { blank: true | false }, once they ask
  // Which comprehension questions (by index) the student has already gotten
  // right — drives the "X/Y completas" counter AND the one-time ranking-
  // points award below once every question is done. The lyrics cloze above
  // stays completely separate and ungraded — nothing here touches it.
  const [completedQuestions, setCompletedQuestions] = useState(() => new Set());
  // Every gradable sub-item's FIRST-attempt correctness across all
  // questions, keyed "questionIdx-itemIdx" — same shape as
  // CuriosidadQuizEngine's firstAttemptRef, just without a "current
  // question" concept since Música shows every question at once. Tallied
  // once, when the points award fires, into a flat correct-item count.
  const firstAttemptRef = useRef({});
  const [pointsAwarded, setPointsAwarded] = useState(null);

  useEffect(() => {
    const fetchSong = async () => {
      try {
        const docRef = doc(db, 'musica', id);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          setSong(normalizeSong({ ...docSnap.data(), id: docSnap.id }));
        } else {
          setErrorMsg(`El documento con ID "${id}" no existe en la base de datos.`);
        }
      } catch (error) {
        console.error("Error fetching song:", error);
        setErrorMsg(`Error de Firebase: ${error.message}`); 
      } finally {
        setLoading(false);
      }
    };

    fetchSong();
  }, [id]);

  // Ranking points for "Preguntas de Comprensión": completion-only (no
  // gradebook percentage anywhere), 1 point per gradable item answered
  // correctly on its first attempt, awarded once per song — exactly the
  // "5 correct = 5 ranking points" model, same awardPoints() every other
  // activity type uses. Fires the moment every question has been gotten
  // right; gated on a persisted progress.musica[id].completed flag so
  // replaying the song (e.g. from the Archived card, or just revisiting)
  // never re-awards points. The lyrics cloze (handleCheck above) is
  // entirely separate and untouched by any of this.
  useEffect(() => {
    const total = song?.questions?.length || 0;
    if (total === 0 || completedQuestions.size !== total) return;
    if (!userData?.uid || isAdminPreview(userData)) return;
    if (userData?.progress?.musica?.[id]?.completed) return;

    const correctCount = Object.values(firstAttemptRef.current).filter(Boolean).length;

    const awardAndSave = async () => {
      try {
        await setDoc(
          doc(db, 'users', userData.uid),
          { progress: { musica: { [id]: { completed: true, correctCount, timestamp: new Date().toISOString() } } } },
          { merge: true }
        );
        if (correctCount > 0) {
          await awardPoints(userData.uid, correctCount);
          setPointsAwarded(correctCount);
        }
      } catch (err) {
        console.error('Error awarding Música comprehension points:', err);
      }
    };
    awardAndSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completedQuestions.size, song?.questions?.length, userData?.uid]);

  // Editing a word clears its mark until the lyrics are checked again.
  const handleClozeChange = (index, value) => {
    setClozeAnswers((prev) => ({ ...prev, [index]: value }));
    setChecked((prev) => prev && { ...prev, [index]: undefined });
  };

  const handleCheck = () =>
    setChecked(Object.fromEntries(getBlankAnswers(song.letras).map((answer, i) => [i, (clozeAnswers[i] || '').trim() ? normalize(clozeAnswers[i]) === normalize(answer) : undefined])));

  // --- THE DIGITAL CLOZE ENGINE ---
  const renderInteractiveLyrics = (letras) => {
    if (!letras || typeof letras !== 'string') return null;

    const parts = letras.split(/(\[.*?\])/g);
    let blankCounter = 0;

    return (
      <div className="whitespace-pre-wrap text-lg leading-loose font-medium text-stone-100">
        {parts.map((part, index) => {
          if (part.startsWith('[') && part.endsWith(']')) {
            const currentIndex = blankCounter++;
            const mark = checked?.[currentIndex];
            return (
              <span key={index} className="inline-block relative my-1">
                <span className="absolute -top-3 left-1 text-[11px] font-bold text-amber-200">{currentIndex + 1}</span>
                <input
                  type="text"
                  aria-label={`Palabra ${currentIndex + 1}`}
                  aria-invalid={mark === false || undefined}
                  value={clozeAnswers[currentIndex] || ''}
                  onChange={(e) => handleClozeChange(currentIndex, e.target.value)}
                  className={`mx-1.5 border-b-2 bg-white/10 outline-none px-3 py-0.5 text-center font-bold w-32 focus:bg-white/20 rounded transition-all text-base ${mark === undefined ? 'border-amber-300 text-amber-100 focus:border-amber-100' : mark ? 'border-emerald-400 text-emerald-300' : 'border-rose-400 text-rose-300'}`}
                  autoComplete="off"
                />
              </span>
            );
          }
          return <span key={index}>{part}</span>;
        })}
      </div>
    );
  };
  
  if (loading) {
    return (
      <div className="min-h-screen relative flex items-center justify-center">
        <RecordShop />
        <p className="relative z-10 font-bold text-amber-100">Abriendo la tienda de discos…</p>
      </div>
    );
  }

  if (!song) {
    return (
      <div className="min-h-screen relative flex items-center justify-center p-6">
        <RecordShop />
        <div className={`${PANEL} relative z-10 max-w-lg space-y-4 text-stone-200`}>
          <p className="font-bold">No encontramos esta canción.</p>
          <p className="text-sm text-stone-300">{errorMsg || 'Error desconocido.'}</p>
          <Link to="/" className="inline-block rounded-lg bg-amber-300 px-5 py-2.5 font-bold text-stone-950 hover:bg-amber-200">Volver al Dashboard</Link>
        </div>
      </div>
    );
  }

  const youtubeId = getYouTubeId(song.youtube_url);
  const spotifyId = getSpotifyId(song.spotify_url);
  const states = [youtubeState, spotifyState];
  const recordState = ['playing', 'paused'].find((s) => states.includes(s)) || 'idle';
  // When the student's own class did it.
  const fecha = wall.find((s) => s.id === id)?.fecha;
  const classDay = fecha && (fecha === new Date().toLocaleDateString('en-CA') ? 'Hoy en clase' : `En clase el ${longDate(fecha)}`);
  const hasBlanks = getBlankAnswers(song.letras).length > 0;
  const hasQuestions = song.questions.length > 0;

  return (
    <Shop>
        <section className="grid gap-6 md:gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-start">
          <div className="w-full max-w-[17rem] sm:max-w-sm md:max-w-none mx-auto md:sticky md:top-6">
            <Turntable song={song} state={recordState} />
          </div>
          <div className="space-y-4 min-w-0">
            <div>
              {classDay && <p className="mb-2! inline-block rounded-md bg-amber-300 px-2.5 py-1 text-sm font-bold text-stone-950">{classDay}</p>}
              <h1 className="text-3xl! sm:text-5xl! font-black! tracking-tight! text-white! leading-tight! m-0! break-words">{song.titulo}</h1>
              <p className="mt-1! text-lg sm:text-xl font-bold text-amber-100">
                {song.artista}
                {song.pais && <span className="font-normal"> · {song.pais}</span>}
              </p>
            </div>
            {youtubeId && <YouTubePlayer id={youtubeId} title={song.titulo} onState={setYoutubeState} />}
            {spotifyId && <SpotifyPlayer id={spotifyId} title={song.titulo} onState={setSpotifyState} />}
            {!youtubeId && !spotifyId && <p className={`${PANEL} text-stone-200`}>Esta canción todavía no tiene video.</p>}
          </div>
        </section>

        <RecordWall wall={wall} loading={wallLoading} playing={id} />

        {(song.letras || hasQuestions) && (
          <div className="pt-2">
            <h2 className="text-2xl! font-black! text-white! m-0!">Para practicar</h2>
            <p className="text-amber-100">Es opcional. Hazlo si faltaste a clase o si quieres practicar más.</p>
          </div>
        )}

        {song.letras && (
          <section className={`${PANEL} space-y-6`}>
            <h3 className="text-lg font-black text-amber-200 m-0">{hasBlanks ? 'Completa la letra' : 'La letra'}</h3>
            {renderInteractiveLyrics(song.letras)}
            {hasBlanks && (
              <div className="flex flex-wrap items-center gap-4">
                <button onClick={handleCheck} className="w-full sm:w-auto rounded-xl bg-amber-300 hover:bg-amber-200 px-6 py-3 font-black text-stone-950">
                  Revisar la letra
                </button>
                <p role="status" className="font-bold text-amber-100">
                  {checked && `${Object.values(checked).filter(Boolean).length} de ${getBlankAnswers(song.letras).length} correctas`}
                </p>
              </div>
            )}
          </section>
        )}

        {hasQuestions && (
          <section className={`${PANEL} space-y-6`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-black text-amber-200 m-0">Preguntas de comprensión</h3>
              <span className="text-sm text-stone-300">{completedQuestions.size} de {song.questions.length} completas</span>
            </div>
            {pointsAwarded !== null && (
              <p className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-3 font-bold text-emerald-200">
                ¡Completaste todas las preguntas! +{pointsAwarded} punto{pointsAwarded === 1 ? '' : 's'} de clasificación
              </p>
            )}
            <div className="space-y-6">
              {song.questions.map((q, idx) => {
                const TypeRenderer = QUESTION_TYPES[q.type]?.Renderer;
                if (!TypeRenderer) return null;
                return (
                  <div key={idx} className="space-y-2">
                    {q.prompt && <p className="font-bold text-sm text-slate-200">{idx + 1}. {q.prompt}</p>}
                    <TypeRenderer
                      question={q}
                      hidePrompt
                      onItemFirstAttempt={(itemIdx, isCorrect) => {
                        const key = `${idx}-${itemIdx}`;
                        if (!(key in firstAttemptRef.current)) firstAttemptRef.current[key] = isCorrect;
                      }}
                      onAllCorrect={() => setCompletedQuestions((prev) => new Set(prev).add(idx))}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}
    </Shop>
  );
};

export default function MusicaEngine() {
  const { id } = useParams();
  return id ? <SongPage key={id} id={id} /> : <RecordStore />;
}
