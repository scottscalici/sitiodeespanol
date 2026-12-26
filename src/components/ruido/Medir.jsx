import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useNoise from '../../hooks/useNoise';
import { findClasses } from '../../utils/gatoAviso';
import { ACTIVITIES, addReading, fetchStretches, newStretch, rateStretch, saveStretch, secondsOf, summarize } from '../../utils/ruidoMedidas';
import { PROBLEMS } from '../../utils/ruido';
import Gato from './Gato';

const SAVE_EVERY = 60; // seconds
const SHORTEST = 20; // a shorter stretch was a mistaken tap
const LONGEST = 100 * 60; // for when it's not class time and nothing else stops it
const RATINGS = [['bien', 'Bien'], ['alto', 'Un poco alto'], ['demasiado', 'Demasiado'], ['no', 'No la cuentes']];
const BUTTON = 'min-h-11 rounded-lg bg-white px-4 font-bold ring-2 ring-stone-900 ring-inset hover:bg-stone-100 disabled:opacity-40';
const nameOf = (id) => ACTIVITIES.find((a) => a.id === id).name;
const titleOf = ({ activity, music }) => `${nameOf(activity)}${music ? ' con música' : ''}`;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Weeks of only listening, to learn how loud each kind of class really is before the cat
// judges anybody. Nothing here gives a strike or reaches a student's screen.
export default function Medir({ onStrikes }) {
  const [classes, setClasses] = useState({ sections: [], now: '', endsAt: null });
  const [picked, setPicked] = useState('');
  const [level, setLevel] = useState(0);
  const [now, setNow] = useState(null); // { activity, music, section, seconds, marks } while measuring
  const [ask, setAsk] = useState(null); // { id, activity, music } a stretch waiting for "how was it?"
  const [music, setMusic] = useState(false);
  const [failed, setFailed] = useState(false);
  const [why, setWhy] = useState(''); // why it stopped by itself
  const [table, setTable] = useState(null); // null | 'loading' | 'error' | rows
  const stretch = useRef(null);
  const savedAt = useRef(0);
  const section = picked || classes.now;

  const save = (s) => saveStretch(s).then(() => setFailed(false)).catch((err) => {
    console.error('Error saving the measurement:', err);
    setFailed(true);
  });
  const close = () => {
    const s = stretch.current;
    stretch.current = null;
    setNow(null);
    if (!s || secondsOf(s) < SHORTEST) return;
    save(s);
    setAsk({ id: s.id, activity: s.data.activity, music: s.data.music });
  };

  const { status, muted, mic, start, stop, removeMusic } = useNoise((heard, halt, clean) => {
    const s = stretch.current;
    if (!s) return;
    setLevel(heard);
    const awake = addReading(s, heard, performance.now(), clean);
    const seconds = secondsOf(s);
    const over = s.endsAt ? Date.now() >= s.endsAt : seconds >= LONGEST;
    if (!awake || over) {
      setWhy(over ? 'Terminó la clase, así que dejó de medir.' : 'La computadora se durmió, así que dejó de medir.');
      halt();
      close();
      return;
    }
    setNow((old) => (old && old.seconds === seconds ? old : { activity: s.data.activity, music: s.data.music, section: s.data.section, seconds, marks: s.data.marks.length }));
    if (seconds - savedAt.current >= SAVE_EVERY) {
      savedAt.current = seconds;
      save(s);
    }
  });
  const on = status === 'on';

  const look = () => findClasses().then((found) => {
    setClasses(found);
    return found;
  }).catch((err) => {
    console.error('Error loading the classes:', err);
    return classes;
  });
  useEffect(() => { look(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the page, or losing the microphone, keeps what was measured.
  const closeNow = useRef(close);
  useEffect(() => { closeNow.current = close; });
  useEffect(() => () => closeNow.current(), []);
  useEffect(() => { if (status === 'lost') closeNow.current(); }, [status]);

  const measure = async (activity, withMusic = music) => {
    if (now?.activity === activity && now.music === withMusic) return;
    setWhy('');
    close();
    const [found, ok] = await Promise.all([look(), start()]);
    if (!ok) return;
    removeMusic(withMusic);
    const forClass = picked || found.now;
    savedAt.current = 0;
    stretch.current = { ...newStretch(activity, forClass, mic.current, withMusic), endsAt: forClass === found.now ? found.endsAt : null };
    setNow({ activity, music: withMusic, section: forClass, seconds: 0, marks: 0 });
  };
  // The time with music is a stretch of its own.
  const turnMusic = () => {
    setMusic(!music);
    if (now) measure(now.activity, !music);
  };
  const halt = () => {
    close();
    stop();
    setLevel(0);
  };
  const mark = () => {
    const s = stretch.current;
    if (!s) return;
    s.data.marks.push(Math.round(secondsOf(s)));
    setNow((old) => ({ ...old, marks: s.data.marks.length }));
  };
  const rate = (rating) => {
    rateStretch(ask.id, rating).catch((err) => {
      console.error('Error saving the answer:', err);
      setFailed(true);
    });
    setAsk(null);
  };
  const see = () => {
    setTable('loading');
    fetchStretches().then((all) => setTable(summarize(all))).catch((err) => {
      console.error('Error loading the measurements:', err);
      setTable('error');
    });
  };
  const problem = PROBLEMS[status] || (muted && PROBLEMS.muted) || (failed && 'No se pudo guardar la última parte. Revisa la conexión.');

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#fff4d6] text-left text-stone-900">
      <div className="relative h-44 bg-[#f2c879] sm:h-56">
        <Gato stage={0} className="absolute inset-0 h-full w-full" />
        <Link to="/admin-daily-plan-hub" className="absolute top-3 left-3 rounded-lg bg-white/90 px-3 py-2 font-bold text-stone-900 hover:bg-white">← Panel</Link>
      </div>
      <main className="mx-auto max-w-5xl px-5 py-6">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="m-0! text-2xl! leading-tight! font-black! tracking-tight! text-stone-900! sm:text-4xl!">{now ? `Midiendo: ${titleOf(now)}` : 'Solo medir'}</h1>
            <p className="m-0! mt-1! text-lg tabular-nums">{now ? `${now.section || 'Sin clase'}, ${clock(now.seconds)}. Los estudiantes no ven nada.` : 'El gato escucha y aprende. No hay strikes ni avisos.'}</p>
          </div>
          {now && <button type="button" onClick={halt} className="min-h-14 min-w-40 rounded-xl bg-stone-900 px-6 text-xl font-black text-white hover:bg-stone-700">Parar</button>}
        </div>
        {problem && <p role="alert" className="mt-3! mb-0! text-lg font-bold text-[#a50f1a]">{problem}</p>}
        {why && <p role="status" className="mt-3! mb-0! text-lg font-bold">{why}</p>}

        {ask && (
          <section aria-label="Última medición" className="mt-5 rounded-2xl bg-white p-4 ring-2 ring-stone-900 ring-inset">
            <h2 className="m-0! text-xl! font-black! text-stone-900!">¿Cómo estuvo el ruido en {titleOf(ask)}?</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {RATINGS.map(([id, name]) => <button key={id} type="button" onClick={() => rate(id)} className={BUTTON}>{name}</button>)}
            </div>
          </section>
        )}

        {now && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="h-7 min-w-60 flex-1 overflow-hidden rounded-full bg-[#e3cf9c]" aria-hidden="true">
              <div className="h-full rounded-full bg-stone-700" style={{ width: `${on ? level * 100 : 0}%` }} />
            </div>
            <button type="button" onClick={mark} className="min-h-14 rounded-xl bg-[#c1121f] px-6 text-lg font-black text-white hover:bg-[#a50f1a]">Demasiado ruido ahora</button>
            <p role="status" className="m-0! font-bold tabular-nums">{now.marks === 1 ? '1 marca' : `${now.marks} marcas`}</p>
          </div>
        )}

        <h2 className="m-0! mt-6! text-xl! font-black! text-stone-900!">{now ? 'Cambiar de actividad' : '¿Qué va a hacer la clase?'}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ACTIVITIES.map((a) => {
            const active = now?.activity === a.id;
            return (
              <button key={a.id} type="button" aria-pressed={active} disabled={status === 'asking'} onClick={() => measure(a.id)} className={`rounded-xl px-4 py-4 text-left ring-2 ring-stone-900 ring-inset disabled:opacity-60 ${active ? 'bg-stone-900 text-white' : 'bg-white hover:bg-stone-100'}`}>
                <span className="block text-xl font-black">{a.name}</span>
                <span className="block">{a.note}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" aria-pressed={music} disabled={status === 'asking'} onClick={turnMusic} className={`min-h-14 rounded-xl px-6 text-lg font-black ring-2 ring-stone-900 ring-inset disabled:opacity-60 ${music ? 'bg-stone-900 text-white' : 'bg-white hover:bg-stone-100'}`}>{music ? 'Con música' : 'Sin música'}</button>
          <p className="m-0! min-w-0 flex-1 basis-64">{music ? 'Tócalo cuando se apague la música.' : 'Tócalo cuando pongas música. Ese tiempo se mide aparte.'}</p>
        </div>

        <fieldset disabled={Boolean(now)} className="m-0 mt-6 border-0 p-0">
          <legend className="p-0 font-bold">Clase</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {classes.sections.map((s) => (
              <label key={s} className={`flex min-h-11 items-center rounded-lg px-4 font-bold ring-2 ring-stone-900 ring-inset has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-stone-900 ${s === section ? 'bg-stone-900 text-white' : 'bg-white'} ${now ? 'opacity-60' : 'cursor-pointer hover:bg-stone-100 has-checked:hover:bg-stone-900'}`}>
                <input type="radio" name="clase" checked={s === section} onChange={() => setPicked(s)} className="sr-only" />
                {s}
              </label>
            ))}
          </div>
        </fieldset>

        <section className="mt-8 border-t-2 border-stone-900/20 pt-5">
          <h2 className="m-0! text-xl! font-black! text-stone-900!">Lo medido hasta ahora</h2>
          {Array.isArray(table) && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left tabular-nums">
                <thead><tr className="border-b-2 border-stone-900">{['Actividad', 'Clases', 'Minutos', 'Volumen normal', 'Lo más alto', 'Marcas'].map((t) => <th key={t} scope="col" className="py-2 pr-4">{t}</th>)}</tr></thead>
                <tbody>
                  {table.map((r) => (
                    <tr key={r.id} className="border-b border-stone-900/20">
                      <th scope="row" className="py-2 pr-4">{r.name}</th><td>{r.classes}</td><td>{r.minutes}</td><td>{r.usual ?? '–'}</td><td>{r.loud ?? '–'}</td><td>{r.marks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2! mb-0! text-sm">El volumen va de 0 a 100. «Lo más alto» es el volumen que solo se pasa una décima parte del tiempo.</p>
            </div>
          )}
          {table === 'error' && <p role="alert" className="mt-3! mb-0! font-bold text-[#a50f1a]">No se pudo cargar. Inténtalo otra vez.</p>}
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={see} disabled={table === 'loading'} className={BUTTON}>{table === 'loading' ? 'Cargando…' : table ? 'Actualizar' : 'Ver lo medido'}</button>
            <button type="button" onClick={onStrikes} disabled={Boolean(now)} className={BUTTON}>Usar el gato con strikes</button>
          </div>
          <p className="mt-4! mb-0! text-sm">Guarda solo números de volumen, la clase y la actividad. No graba, guarda ni envía sonido. Usa siempre la misma computadora en el mismo lugar, porque cada micrófono oye distinto.</p>
        </section>
      </main>
    </div>
  );
}
