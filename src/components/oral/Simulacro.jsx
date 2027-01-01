import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useEntrega from '../../hooks/useEntrega';
import useRecorder, { canRecord } from '../../hooks/useRecorder';
import { PREPARACION, PREPARACION_PASAJE, TRAMOS, clock, newTheme, questionsFor, themeQuestions } from '../../utils/oral';
import { CARD, H2, MAIN, SECOND } from './estilo';
import { Ayuda, Entregar, Estimulo, Notes, Questions } from './Partes';
import { Wave } from './Recorder';
import { SavedSound } from './Sound';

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

// How long they've talked. The green is the time the exam asks for.
const Medidor = ({ seconds, min, max }) => (
  <>
    <div className="flex items-end justify-between gap-4">
      <p className="m-0! text-6xl font-black tabular-nums" role="timer">{clock(seconds)}</p>
      <p className="m-0! pb-1 text-right font-bold">de {min / 60} a {max / 60} minutos</p>
    </div>
    <div aria-hidden="true" className="relative mt-3 h-4 overflow-hidden rounded-full bg-stone-700">
      <div className="absolute inset-y-0 right-0 bg-[#2f7d4f]" style={{ left: `${(min / max) * 100}%` }} />
      <div className="absolute inset-y-0 left-0 rounded-full bg-[#f5c518]" style={{ width: `${Math.min(100, (seconds / max) * 100)}%` }} />
    </div>
  </>
);

const PROBLEM = {
  denied: 'El navegador no tiene permiso para usar el micrófono. Puedes hacerlo sin grabar.',
  error: 'No encuentro el micrófono. Puedes hacerlo sin grabar.',
};

// One part of the exam: it starts when the student does, it's recorded (or only timed), and it
// ends when they move on or run out of time. A silent recording waits, so they can fix the microphone.
const Turno = ({ tramo: { min, max }, onClip, onNext, nextLabel }) => {
  const { status, seconds, bars, clip, start, stop } = useRecorder(max);
  const [since, setSince] = useState(null); // timed only, without the microphone
  const [timed, setTimed] = useState(0);
  const leaving = useRef(false);
  useEffect(() => {
    onClip(clip);
    if (clip && !clip.silent && leaving.current) onNext(clip.seconds);
    leaving.current = false;
  }, [clip]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!since) return undefined;
    const timer = setInterval(() => setTimed(Math.min(max, (Date.now() - since) / 1000)), 250);
    return () => clearInterval(timer);
  }, [since, max]);

  const recording = status === 'recording';
  const now = since ? timed : seconds;
  const running = recording || (since && timed < max);
  const begun = running || clip || since;
  const go = () => {
    if (!recording) return onNext(since ? timed : clip.seconds);
    leaving.current = true;
    return stop();
  };
  const say = running
    ? max - now <= 30 ? 'Te quedan menos de 30 segundos.' : now >= min ? 'Ya llegaste al tiempo del examen. Puedes terminar cuando quieras.' : 'Sigue hablando hasta llegar al verde.'
    : clip?.silent ? 'No se oyó tu voz. Revisa el micrófono y graba otra vez.'
      : begun ? (now >= max ? '¡Tiempo! Pasa a lo siguiente.' : 'Grabación terminada.')
        : PROBLEM[status] || (status === 'asking' ? 'Permite el micrófono para empezar.' : 'El tiempo empieza cuando tú empiezas.');
  return (
    <>
      <div className="mt-4 rounded-xl bg-stone-900 p-5 text-white">
        <Medidor seconds={now} min={min} max={max} />
        {recording && <div className="mt-3"><Wave bars={bars} live /></div>}
        <p role="status" className="mt-3! mb-0! text-lg font-bold">{say}</p>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!begun && canRecord() && <button type="button" onClick={start} disabled={status === 'asking'} className={MAIN}>Empezar a grabar</button>}
        {!begun && <button type="button" onClick={() => setSince(Date.now())} className={SECOND}>Hacerlo sin grabar</button>}
        {begun && <button type="button" onClick={go} className={MAIN}>{nextLabel}</button>}
        {clip && !running && <button type="button" onClick={start} className={SECOND}>Grabar otra vez</button>}
      </div>
    </>
  );
};

const PASOS = ['Preparación', ...TRAMOS.map((t) => t.nombre)];
const [PRESENTACION, PREGUNTAS, TEMA] = TRAMOS;

// The whole oral, in order and with the IB's times: prepare, present, answer about the photo (or the
// passage), and talk about a new theme. The student moves on when they're ready, like the real one.
export default function Simulacro({ foto, temas, saved, onSaved, back }) {
  const isText = Boolean(foto.texto);
  const prep = isText ? PREPARACION_PASAJE : PREPARACION;
  const [step, setStep] = useState(0); // 0 to 3, PASOS; 4, hand it in
  const [notes, setNotes] = useState('');
  const [times, setTimes] = useState({});
  const entrega = useEntrega({ foto, exam: true, saved, onSaved });
  const [nuevo] = useState(() => newTheme(temas, foto));
  const questions = useMemo(() => questionsFor(foto, temas[foto.tema]), [foto, temas]);
  const newQuestions = useMemo(() => themeQuestions(temas[nuevo]), [temas, nuevo]);
  const card = useRef(null);
  useEffect(() => {
    if (step === 0) return;
    // The photo is gone from the third part on, so those start at the top of the page.
    if (step > 2) window.scrollTo(0, 0);
    card.current?.focus({ preventScroll: step > 2 });
  }, [step]);
  const done = (tramo) => (seconds) => {
    setTimes((t) => ({ ...t, [tramo.id]: seconds }));
    setStep(TRAMOS.indexOf(tramo) + 2);
  };
  const total = Object.values(times).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-6">
      <ol aria-label="Partes del examen" className="m-0! grid list-none! grid-cols-2 gap-2 p-0! sm:grid-cols-4">
        {PASOS.map((name, i) => (
          <li key={name} aria-current={i === step ? 'step' : undefined} className={`rounded-lg px-3 py-2 text-center font-bold ${i === step ? 'bg-[#14110f] text-[#f0a63c]' : i < step ? 'bg-[#dcebdd] text-[#1d5233]' : 'bg-white text-stone-700 ring-1 ring-stone-300'}`}>{i < step ? '✓ ' : ''}{name}</li>
        ))}
      </ol>

      {step < 3 && <Estimulo foto={foto} tema={temas[foto.tema]} />}

      <section key={step} ref={card} tabIndex={-1} className={`${CARD} outline-none`}>
        {step === 0 && (
          <>
            <h2 className={H2}>Prepárate</h2>
            <p className="mt-2! text-lg">Tienes {prep / 60} minutos. Escribe solo ideas: no puedes leer un texto.</p>
            <Countdown seconds={prep} onEnd={() => setStep(1)} />
            {foto.ayuda && <Ayuda foto={foto} />}
            <Notes value={notes} onChange={setNotes} />
            <button type="button" onClick={() => setStep(1)} className={`mt-5 ${MAIN}`}>Ya puedo empezar</button>
          </>
        )}
        {step === 1 && (
          <>
            <h2 className={H2}>{isText ? 'Presenta el pasaje' : 'Presenta la foto'}</h2>
            <p className="mt-2! text-lg">Habla de 3 a 4 minutos sin parar.</p>
            {notes.trim() && <p className="mt-3! rounded-lg bg-stone-100 p-3 whitespace-pre-wrap">{notes}</p>}
            <Turno tramo={PRESENTACION} onClip={entrega.keep(PRESENTACION.id)} onNext={done(PRESENTACION)} nextLabel="Pasar a las preguntas" />
          </>
        )}
        {step === 2 && (
          <>
            <h2 className={H2}>{isText ? 'Preguntas sobre el pasaje' : 'Preguntas sobre la foto'}</h2>
            <p className="mt-2! text-lg">Contesta varias en 4 o 5 minutos. Da razones y ejemplos.</p>
            <Questions list={questions} exam />
            <Turno tramo={PREGUNTAS} onClip={entrega.keep(PREGUNTAS.id)} onNext={done(PREGUNTAS)} nextLabel="Pasar al tema nuevo" />
          </>
        )}
        {step === 3 && (
          <>
            <h2 className={H2}>Un tema nuevo: {temas[nuevo]?.nombre}</h2>
            <p className="mt-2! text-lg">{isText ? 'Ya no es sobre el pasaje.' : 'Ya no es sobre la foto.'} Conversa de 5 a 6 minutos.</p>
            <Questions list={newQuestions} exam />
            <Turno tramo={TEMA} onClip={(clip) => entrega.keep(TEMA.id)(clip && { ...clip, tema: nuevo })} onNext={done(TEMA)} nextLabel="Terminar el simulacro" />
          </>
        )}
        {step === 4 && (
          <>
            <h2 className={H2}>Terminaste: hablaste {clock(total)}</h2>
            <p className="mt-2! text-lg">El examen de verdad dura de 12 a 15 minutos.</p>
            <ul className="m-0! mt-4! list-none! p-0!">
              {TRAMOS.map((t) => (
                <li key={t.id} className="border-t border-stone-300 py-3">
                  <p className="m-0! flex flex-wrap justify-between gap-x-4 text-lg"><strong>{t.nombre}</strong><span>{clock(times[t.id] || 0)} (la meta es de {t.min / 60} a {t.max / 60} minutos)</span></p>
                  {entrega.good[t.id] && <div className="mt-2"><SavedSound load={async () => entrega.good[t.id].blob} label={t.nombre}>Escucharla</SavedSound></div>}
                </li>
              ))}
            </ul>
            <div className="mt-4">
              {entrega.uid && !entrega.pending && entrega.status !== 'saved' ? (
                <p className="m-0! text-lg font-bold">No grabaste, así que no hay nada que entregar.</p>
              ) : (
                <Entregar entrega={entrega} />
              )}
              {!entrega.pending && <Link to={back} className="mt-4 inline-block font-bold underline underline-offset-4">{isText ? 'Volver a los pasajes' : 'Volver a las fotos'}</Link>}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
