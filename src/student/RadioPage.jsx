import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QUESTION_TYPES } from '../shared/questionTypes';
import Cassette from '../components/radio/Cassette';
import Guion from '../components/radio/Guion';
import Radio from '../components/radio/Radio';
import RadioRoom from '../components/scenes/RadioRoom';
import useClassClips from '../hooks/useClassClips';
import useDone from '../hooks/useDone';
import { useAuth } from '../context/AuthContext';
import { canListen, fetchIbTests } from '../utils/clips';
import { longDate } from '../utils/examFlights';
import { stationOf, tuning } from '../utils/radio';

const Room = ({ children, back = '/', backText = 'Volver al Dashboard' }) => (
  <div className="relative min-h-screen pb-20">
    <RadioRoom />
    <div className="relative z-10 mx-auto max-w-3xl px-4 pt-6 text-left text-white">
      <Link to={back} className="mb-4 inline-block py-2 font-bold hover:underline">← {backText}</Link>
      {children}
    </div>
  </div>
);
const Shelf = ({ children }) => (
  <div className="relative">
    {children}
    <div aria-hidden="true" className="h-4 rounded bg-[#5b2f16] shadow-lg" />
  </div>
);

// The IB's tests are for Spanish 4, and only show once the teacher has opened one.
function IbLink({ course }) {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (course !== 's4' && !isAdmin) return;
    fetchIbTests().then(({ abiertas, grabaciones }) => setShow(isAdmin ? grabaciones.length > 0 : abiertas.length > 0)).catch((err) => console.error('Error loading the IB tests:', err));
  }, [course, isAdmin]);
  if (!show) return null;
  return (
    <Link to="/radio/ib" className="mt-8 flex flex-wrap items-center gap-5 rounded-2xl bg-stone-950/70 p-4 hover:bg-stone-950/90">
      <Cassette title="Exámenes" level="IB" color="#a3231b" className="w-36 shrink-0" />
      <span className="min-w-0 flex-1 basis-48">
        <span className="block text-xl font-bold underline underline-offset-4">Las cintas del IB</span>
        <span className="mt-1 block text-amber-100">Grabaciones de exámenes de comprensión auditiva.</span>
      </span>
    </Link>
  );
}

function ClipList({ past, first, loading, course }) {
  return (
    <Room>
      <Shelf><Radio off className="mx-auto w-full max-w-sm" /></Shelf>
      <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-white! mt-8! mb-0!">Los audios de tu clase</h1>
      {loading ? (
        <p className="mt-3! text-lg">Encendiendo la radio…</p>
      ) : past.length === 0 ? (
        <p className="mt-3! text-lg">Tu clase todavía no ha escuchado ninguno.{first && ` El primero es el ${longDate(first)}.`}</p>
      ) : (
        <ul className="m-0 mt-4 list-none space-y-3 p-0">
          {past.map((clip) => {
            const online = canListen(clip) || clip.questions?.length > 0;
            const text = (
              <>
                <span className={`block text-xl font-bold break-words ${online ? 'underline underline-offset-4' : ''}`}>{clip.title}</span>
                <span className="mt-1 block text-amber-100">{stationOf(clip).name}. {longDate(clip.fecha)}{!online && '. Lo escuchamos en clase.'}</span>
              </>
            );
            return (
              <li key={clip.id}>
                {online ? <Link to={`/radio/${clip.id}`} className="block rounded-xl bg-stone-950/70 p-4 hover:bg-stone-950/90">{text}</Link> : <div className="rounded-xl bg-stone-950/40 p-4">{text}</div>}
              </li>
            );
          })}
        </ul>
      )}
      <IbLink course={course} />
    </Room>
  );
}

function ClipPage({ clip, fecha }) {
  const { done, mark } = useDone('radio');
  const audio = useRef(null);
  const heard = useRef({}); // question number -> which of its parts have been tried
  const sent = useRef(new Set()); // one answer can report itself twice
  const [failed, setFailed] = useState(false);
  const mine = done[clip.id];
  const { total, answered, share } = tuning(clip, mine);
  const station = stationOf(clip).name;
  const answeredList = mine?.contestadas || [];

  // Answered means tried, right or wrong. Nothing here is a grade.
  const answer = (i) => {
    if (answeredList.includes(i) || sent.current.has(i)) return;
    sent.current.add(i);
    mark(clip.id, { ...mine, contestadas: [...new Set([...answeredList, ...sent.current])] });
  };
  const tryPart = (i, part) => {
    const parts = (heard.current[i] ||= new Set()).add(part);
    if (parts.size >= (QUESTION_TYPES[clip.questions[i].type]?.getItemCount?.(clip.questions[i]) || 1)) answer(i);
  };

  const finished = () => !total && !mine?.escuchada && mark(clip.id, { ...mine, escuchada: true });

  return (
    <Room back="/radio" backText="Todos los audios">
      <Shelf><Radio clip={clip} share={share} className="mx-auto w-full max-w-md" /></Shelf>
      <p role="status" className="mt-4! font-bold text-amber-100">
        {share >= 1 ? `Estás escuchando ${station}.` : total ? `${answered} de ${total} preguntas contestadas` : `Escucha el audio hasta el final para sintonizar ${station}.`}
      </p>
      <h1 className="text-3xl! sm:text-4xl! font-black! leading-tight! tracking-tight! text-white! m-0! break-words">{clip.title}</h1>
      {(clip.description || fecha) && <p className="mt-1! text-lg">{[clip.description, fecha && `En clase el ${longDate(fecha)}.`].filter(Boolean).join(' ')}</p>}

      <div className="mt-5 rounded-2xl bg-stone-950/85 p-4 sm:p-5">
        {!clip.audio_url && clip.guion?.length ? (
          <Guion clip={clip} open={!total || share >= 1} onEnd={finished} />
        ) : !clip.audio_url || failed ? (
          <p className="font-bold">{clip.audio_url ? 'No se pudo abrir este audio. Avísale a tu profesor.' : 'Este audio lo escuchamos en clase.'}</p>
        ) : (
          <>
            <audio ref={audio} src={clip.audio_url} controls preload="metadata" className="w-full" onError={() => setFailed(true)} onEnded={finished} />
            <button type="button" onClick={() => { audio.current.currentTime = Math.max(0, audio.current.currentTime - 10); }} className="mt-3 min-h-11 rounded-lg bg-amber-300 px-5 py-2 font-bold text-stone-950 hover:bg-amber-200">
              Volver 10 segundos
            </button>
          </>
        )}
      </div>

      {total > 0 && (
        <section className="mt-6 space-y-8 rounded-2xl bg-stone-950/85 p-4 sm:p-7">
          <h2 className="text-2xl! font-black! text-white! m-0!">Preguntas</h2>
          {clip.questions.map((q, i) => {
            const Question = QUESTION_TYPES[q.type]?.Renderer;
            if (!Question) return null;
            return (
              <div key={i} className="min-w-0">
                <p className="mb-2! text-lg font-bold break-words">
                  {i + 1}. {q.prompt}
                  {answeredList.includes(i) && <span className="ml-2 inline-block rounded bg-amber-300 px-2 text-sm text-stone-950">Contestada</span>}
                </p>
                <Question question={q} hidePrompt noAutoFocus onItemFirstAttempt={(part) => tryPart(i, part)} onAllCorrect={() => answer(i)} />
              </div>
            );
          })}
        </section>
      )}
    </Room>
  );
}

export default function RadioPage() {
  const { id } = useParams();
  const { course, mine, past, first, loading } = useClassClips();
  if (!id) return <ClipList past={past} first={first} loading={loading} course={course} />;
  const clip = mine.find((c) => c.id === id);
  if (clip) return <ClipPage key={id} clip={clip} fecha={past.find((c) => c.id === id)?.fecha} />;
  return (
    <Room back="/radio" backText="Todos los audios">
      <p className="text-xl font-bold">{loading ? 'Encendiendo la radio…' : 'No encontramos este audio.'}</p>
    </Room>
  );
}
