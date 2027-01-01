import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PREPARACION, PREPARACION_PASAJE, TRAMOS, clock, loadFoto, loadSound, maxSeconds, questionsFor, saveRecording } from '../../utils/oral';
import Foto from './Foto';
import { Pasaje } from './Pasajes';
import Recorder from './Recorder';
import Reloj from './Reloj';
import Review from './Review';
import { SavedSound } from './Sound';

const CARD = 'rounded-2xl bg-white p-5 text-stone-900 shadow-sm ring-1 ring-stone-300 sm:p-6';
const H2 = 'text-2xl! font-black! tracking-tight! text-stone-900! m-0!';
const MAIN = 'min-h-12 rounded-xl bg-[#b42318] px-6 py-3 text-lg font-black text-white hover:bg-[#8f1b12] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-700';
const SECOND = 'min-h-11 rounded-lg bg-stone-200 px-4 py-2 font-bold text-stone-900 hover:bg-stone-300';

// The four things a presentation needs, in order (they are what the rubric grades).
const GUION = [
  ['Describe', 'Quiénes son, dónde están y qué hacen.', 'En la foto se ve… / En primer plano hay… / Al fondo…'],
  ['Interpreta', 'Qué mensaje o problema ves.', 'Me parece que… / Esta imagen muestra que…'],
  ['Conecta', 'Compárala con un país hispanohablante.', 'Esto me recuerda a… / En México, por ejemplo,…'],
  ['Opina', 'Qué piensas tú y por qué.', 'En mi opinión… / Estoy de acuerdo con… porque…'],
];

const GUION_PASAJE = [
  ['Sitúa', 'Qué pasa en el pasaje, quiénes están y en qué momento de la obra.', 'El pasaje trata de… / En este momento de la novela…'],
  ['Analiza', 'Cómo son los personajes, qué sienten y cómo lo cuenta el narrador.', 'El narrador describe… / Con esta imagen, la autora o el autor…'],
  ['Apóyate', 'Di qué palabras del texto lo muestran.', 'Por ejemplo, el texto dice que… / Esto se ve cuando…'],
  ['Opina', 'Qué significa para ti y por qué importa.', 'A mi parecer… / Me llama la atención que… porque…'],
];

const Guion = ({ pasos }) => (
  <ol className="m-0! mt-4! grid list-none! gap-x-8 gap-y-4 p-0! sm:grid-cols-2">
    {pasos.map(([name, what, how]) => (
      <li key={name}>
        <strong className="text-lg font-black">{name}.</strong> {what}
        <span className="mt-1 block text-stone-700 italic">{how}</span>
      </li>
    ))}
  </ol>
);

// The time to prepare, by the clock, so it's right even if the Chromebook goes to sleep.
const Countdown = ({ seconds, onEnd }) => {
  const [end] = useState(() => Date.now() + seconds * 1000);
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 500);
    return () => clearInterval(timer);
  }, [end]);
  useEffect(() => {
    if (left === 0) onEnd();
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  return <p className="m-0! text-5xl font-black tabular-nums" role="timer">{clock(left)}</p>;
};

// The words that came with the class's own topic cards.
const Ayuda = ({ foto }) => {
  const [lists, setLists] = useState([]);
  useEffect(() => {
    let cancelled = false;
    loadFoto(foto)
      .then(({ ayuda = [] }) => !cancelled && setLists(ayuda))
      .catch((err) => console.error('Error loading the vocabulary:', err));
    return () => {
      cancelled = true;
    };
  }, [foto]);
  return (
    <details className="mt-5 rounded-lg bg-stone-100 px-4 py-2 text-lg">
      <summary className="min-h-7 cursor-pointer font-bold">Ver ayuda: vocabulario</summary>
      <dl className="m-0! mt-2! grid gap-x-8 gap-y-3 pb-2 sm:grid-cols-2">
        {lists.map(({ titulo, items }) => (
          <div key={titulo}>
            <dt className="font-bold">{titulo}</dt>
            <dd className="m-0! leading-relaxed">{items.join(', ')}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
};

const Notes = ({ value, onChange }) => (
  <label className="mt-4 block font-bold">
    Tus notas (hasta 10 líneas)
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value.split('\n').slice(0, 10).join('\n'))}
      rows={value.split('\n').length > 5 ? 10 : 5}
      className="mt-1 block w-full rounded-lg border border-stone-400 bg-white p-3 text-lg font-normal text-stone-900"
      placeholder="Palabras clave, no oraciones completas"
    />
  </label>
);

const Questions = ({ list, at, onNext, exam }) => {
  const [easy, setEasy] = useState(false);
  const question = list[at % list.length];
  return (
    <div className="mt-4">
      <p aria-live="polite" className="m-0! min-h-20 text-xl leading-relaxed font-bold">{easy ? question.f : question.p}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        {question.f && <button type="button" className={SECOND} onClick={() => setEasy(!easy)}>{easy ? 'Ver la pregunta original' : exam ? 'No entiendo: ¿la repite más fácil?' : 'Una más fácil'}</button>}
        <button type="button" className={SECOND} onClick={() => { setEasy(false); onNext(); }}>Siguiente pregunta</button>
      </div>
    </div>
  );
};

const Saved = ({ record, tramo }) =>
  record?.tramos[tramo] ? (
    <div className="mt-4">
      <p className="m-0! mb-2! font-bold">Ya entregaste una de {clock(record.tramos[tramo].segundos)}. Si grabas otra, la reemplaza.</p>
      <SavedSound key={record.submittedAt} load={() => loadSound(record, tramo)} label="Tu grabación entregada">Escucharla</SavedSound>
    </div>
  ) : null;

// One photo, or one passage (`texto`): prepare, present it and answer about it. In the exam (`exam`) those are three
// steps in order, with the IB's times and only the vocabulary as help.
export default function Studio({ foto, tema, number, exam, saved, onSaved, base, back }) {
  const { currentUser, userData } = useAuth();
  const isText = Boolean(foto.texto);
  const isHL = userData?.ibLevel === 'hl';
  const prep = isText ? PREPARACION_PASAJE : PREPARACION;
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [step, setStep] = useState(exam ? 'preparar' : 'todo'); // exam: preparar | presentar | contestar
  const [notes, setNotes] = useState('');
  const [clips, setClips] = useState({});
  const [at, setAt] = useState(0);
  const [status, setStatus] = useState(null); // saving | error | saved
  const questions = useMemo(() => questionsFor(foto, tema), [foto, tema]);

  const good = Object.fromEntries(Object.entries(clips).filter(([, c]) => c && !c.silent));
  const pending = Object.keys(good).length > 0 && status !== 'saved';
  useEffect(() => {
    if (!pending) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  const keep = (tramo) => (clip) => {
    setClips((c) => ({ ...c, [tramo]: clip }));
    if (clip) setStatus(null);
  };
  const send = async () => {
    setStatus('saving');
    try {
      onSaved(await saveRecording({ uid, nombre: `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim() || userData?.email || '', foto: foto.id, examen: exam, clips: good, previous: saved }));
      setStatus('saved');
    } catch (err) {
      console.error('Error saving the recording:', err);
      setStatus('error');
    }
  };

  const show = (s) => !exam || step === s;
  return (
    <div className="flex flex-col gap-6">
      {isText ? <Pasaje pasaje={foto} isAdmin={userData?.role === 'admin' && !exam} /> : <figure className="m-0 overflow-hidden rounded-2xl bg-[#14110f] p-2 sm:p-3">
        <Foto foto={foto} className="mx-auto h-auto max-h-[70vh] w-auto max-w-full rounded-md" />
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 px-1 pt-2 font-bold text-[#f0a63c]">
          <span>{tema?.nombre}{number ? `, foto ${number}` : ''}{foto.titulo ? `: ${foto.titulo}` : ''}</span>
          {!exam && (
            <details className="text-white">
              <summary className="cursor-pointer py-1">¿Qué se ve?</summary>
              <span className="font-normal">{foto.descripcion}.</span>
            </details>
          )}
        </figcaption>
        {foto.credito && <p className="m-0! px-1 pt-1 text-xs text-stone-300">Foto: <a href={foto.fuente} target="_blank" rel="noopener noreferrer" className="underline">{foto.credito}</a></p>}
      </figure>}

      {saved && !exam && <Review record={saved} />}

      {!exam && <Reloj className={CARD} start={(isText || isHL ? PREPARACION_PASAJE : PREPARACION) / 60} simulacro={`${base}/examen${isText || (isHL && !foto.secret) ? '?pasajes' : ''}`} />}

      {(!exam || step === 'preparar') && (
        <section className={CARD}>
          <h2 className={H2}>Prepárate</h2>
          {exam ? (
            <>
              <p className="mt-2! text-lg">Tienes {prep / 60} minutos. Escribe solo ideas: no puedes leer un texto.</p>
              <Countdown seconds={prep} onEnd={() => setStep('presentar')} />
            </>
          ) : (
            <Guion pasos={isText ? GUION_PASAJE : GUION} />
          )}
          {foto.ayuda && <Ayuda foto={foto} />}
          <Notes value={notes} onChange={setNotes} />
          {exam && <button type="button" onClick={() => setStep('presentar')} className={`mt-5 ${MAIN}`}>Ya puedo empezar</button>}
        </section>
      )}

      {show('presentar') && (
        <section className={CARD}>
          <h2 className={H2}>{isText ? 'Preséntalo' : 'Preséntala'}</h2>
          <p className="mt-2! text-lg">{exam ? 'Habla de 3 a 4 minutos sin parar.' : `Habla ${isText ? 'del pasaje' : 'de la foto'}. En el examen son de 3 a 4 minutos, pero puedes empezar con uno.`}</p>
          {exam && notes.trim() && <p className="mt-3! rounded-lg bg-stone-100 p-3 whitespace-pre-wrap">{notes}</p>}
          <div className="mt-4"><Recorder max={maxSeconds('presentacion')} onClip={keep('presentacion')} startLabel="Grabar tu presentación" /></div>
          {exam ? <button type="button" disabled={!clips.presentacion} onClick={() => setStep('contestar')} className={`mt-5 ${MAIN}`}>Pasar a las preguntas</button> : <Saved record={saved} tramo="presentacion" />}
        </section>
      )}

      {show('contestar') && (
        <section className={CARD}>
          <h2 className={H2}>Contesta</h2>
          <p className="mt-2! text-lg">Empieza a grabar y contesta varias preguntas seguidas. Da razones y ejemplos.</p>
          <Questions list={questions} at={at} onNext={() => setAt(at + 1)} exam={exam} />
          <div className="mt-4"><Recorder max={maxSeconds('preguntas')} onClip={keep('preguntas')} startLabel="Grabar tus respuestas" /></div>
          {!exam && <Saved record={saved} tramo="preguntas" />}
        </section>
      )}

      {show('contestar') && (
        <section className={CARD}>
          {!uid ? (
            <p className="m-0! text-lg font-bold">Entra con tu cuenta para entregar tu grabación.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                {status !== 'saved' && <button type="button" onClick={send} disabled={!pending || status === 'saving'} className={MAIN}>{status === 'saving' ? 'Entregando…' : 'Entregar mi grabación'}</button>}
                <p role="status" className="m-0! text-lg font-bold">
                  {status === 'error'
                    ? 'No se guardó. Tu grabación sigue aquí: revisa tu conexión e inténtalo otra vez.'
                    : status === 'saved'
                      ? '✓ Entregada. Tu profe ya puede escucharla.'
                      : pending
                        ? `Listo para entregar: ${TRAMOS.filter((t) => good[t.id]).map((t) => t.nombre.toLowerCase()).join(' y ')}.`
                        : 'Graba una parte o las dos.'}
                </p>
              </div>
              <p className="mt-3! mb-0! text-stone-700">Solo tu profe y tú pueden escucharla.</p>
              {status === 'saved' && <Link to={back || `${base}?tema=${foto.tema}`} className="mt-4 inline-block font-bold underline underline-offset-4">{isText ? 'Elegir otro pasaje' : 'Elegir otra foto'}</Link>}
            </>
          )}
        </section>
      )}
    </div>
  );
}
