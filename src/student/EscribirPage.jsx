import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Hoja from '../components/escritura/Hoja';
import { Devolucion } from '../components/escritura/Marcado';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { NIVELES, TIPOS, fetchMine, fetchTareas, isRead, readLocal, tituloDe } from '../utils/escritura';
import { shuffled } from '../utils/tabu';

const H1 = 'text-3xl! sm:text-4xl! font-black! tracking-tight! text-stone-900! m-0!';
const AJUSTE = { si: ['Buena elección', 'bg-[#d9f2e4]'], puede: ['Puede funcionar', 'bg-[#fff0c2]'], no: ['No es el mejor', 'bg-[#fbdcd7]'] };

const Page = ({ back = '/', backText = 'Volver al Dashboard', children }) => (
  <div className="min-h-screen bg-[#c9d8d2] pb-20 text-left text-stone-900">
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <Link to={back} className="mb-4 inline-block py-2 font-bold hover:underline">← {backText}</Link>
      {children}
    </div>
  </div>
);
const Typewriter = () => (
  <svg viewBox="0 0 260 170" aria-hidden="true" className="w-44 shrink-0 sm:w-56">
    <path d="M72 4h116v74H72Z" fill="#fffdf6" /><path d="M88 20h70M88 32h84M88 44h52" stroke="#8d9c97" strokeWidth="4" />
    <rect x="28" y="62" width="204" height="18" rx="9" fill="#0d1416" /><circle cx="22" cy="71" r="11" fill="#3a4a50" /><circle cx="238" cy="71" r="11" fill="#3a4a50" />
    <path d="M46 80h168l14 40H32Z" fill="#1f7a54" /><path d="M100 86h60l8 18H92Z" fill="#0d1416" /><path d="M32 120h196l14 40a6 6 0 0 1-6 8H24a6 6 0 0 1-6-8Z" fill="#17603f" />
    {[0, 1, 2].map((r) => Array.from({ length: 10 - r }, (_, i) => <circle key={`${r}${i}`} cx={52 + r * 8 + i * 17.500} cy={130 + r * 13} r="5.500" fill="#f4ead0" />))}
  </svg>
);

const estado = (record, uid, id) =>
  record?.entrega ? (isRead(record) ? 'Tu profe ya lo leyó' : 'Entregado') : record?.borrador || (uid && readLocal(uid, id)) ? 'Tienes un borrador' : null;

const Task = ({ t, record, uid }) => {
  const now = estado(record, uid, t.id);
  return (
    <li>
      <Link to={`/escribir/${t.id}`} className="flex h-full flex-col rounded-md bg-[#fffdf6] p-5 shadow-md hover:-translate-y-0.5 hover:shadow-lg motion-safe:transition">
        <span className="text-xl font-black text-stone-900 underline underline-offset-4">{tituloDe(t)}</span>
        <span className="mt-2 line-clamp-4 text-stone-800">{t.situacion}</span>
        {now && <span className="mt-auto pt-3 font-bold text-[#1f7a54]">{now}</span>}
      </Link>
    </li>
  );
};

const Levels = ({ nivel, onPick }) => (
  <div role="group" aria-label="Nivel" className="flex flex-wrap gap-2">
    {Object.entries(NIVELES).map(([id, n]) => (
      <button key={id} type="button" aria-pressed={nivel === id} onClick={() => onPick(id)} className={`min-h-11 rounded-lg px-4 font-bold ${nivel === id ? 'bg-[#1f2a2e] text-white' : 'bg-white ring-1 ring-stone-400'}`}>{n.nombre} <span className="font-normal">({n.min} a {n.max} palabras)</span></button>
    ))}
  </div>
);

// Choosing the kind of text is half of the IB's question: each choice says how well it fits.
const Types = ({ tarea, tipo, onPick, blind }) => {
  const picked = tarea.tipos.find((t) => t.id === tipo);
  return (
    <div>
      <h2 className="text-xl! font-black! text-stone-900! m-0!">¿Qué tipo de texto vas a escribir?</h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {tarea.tipos.map((t) => <button key={t.id} type="button" aria-pressed={tipo === t.id} onClick={() => onPick(t.id)} className={`min-h-11 rounded-lg px-4 font-bold ${tipo === t.id ? 'bg-[#1f7a54] text-white' : 'bg-white ring-1 ring-stone-400'}`}>{TIPOS[t.id].nombre}</button>)}
      </div>
      {picked && !blind && <p role="status" className={`mt-3! rounded-lg px-4 py-3 ${AJUSTE[picked.ajuste][1]}`}><b>{AJUSTE[picked.ajuste][0]}.</b> {picked.por}</p>}
    </div>
  );
};

const Notes = ({ tarea, tipo }) => {
  const picked = tarea.tipos?.find((t) => t.id === tipo);
  if (!tarea.notas?.length && !picked) return null;
  return (
    <section className="rounded-2xl bg-white p-5 shadow-lg sm:p-7">
      <h2 className="text-2xl! font-black! text-stone-900! m-0!">Compáralo con lo que busca un examinador</h2>
      {picked && <p className="mt-2!"><b>{TIPOS[tipo].nombre}: {AJUSTE[picked.ajuste][0].toLowerCase()}.</b> {picked.por}</p>}
      <ul className="mt-2 mb-0 list-disc space-y-1 pl-5">{(tarea.notas || []).map((n) => <li key={n}>{n}</li>)}</ul>
    </section>
  );
};

const Escrito = ({ tarea, record, onChange }) => {
  const last = record?.borrador || record?.entrega;
  const [tipo, setTipo] = useState(last?.tipo || null);
  const [nivel, setNivel] = useState(last?.nivel || 'nm');
  const [writing, setWriting] = useState(!record?.entrega || Boolean(record?.borrador));
  const ib = tarea.curso === 's4';
  const { entrega, revision } = record || {};
  return (
    <>
      <h1 className={H1}>{tituloDe(tarea)}</h1>
      <p className="mt-2! mb-0! max-w-3xl text-xl leading-relaxed">{tarea.situacion}</p>
      {tarea.en && <p lang="en" className="mt-1! mb-0! max-w-3xl text-stone-700">{tarea.en}</p>}
      <div className="mt-6 space-y-6">
        {!writing && (
          <>
            <Devolucion entrega={entrega} revision={revision} />
            <section className="rounded-md bg-[#fffdf6] p-6 shadow-lg sm:p-8">
              <p className="m-0! font-bold text-[#1f7a54]">{isRead(record) ? 'Tu texto:' : 'Entregado. Tu profe lo va a leer:'} {entrega.palabras} palabras{entrega.tipo ? `, ${TIPOS[entrega.tipo].nombre.toLowerCase()}` : ''}.</p>
              {!(isRead(record) && revision.notas?.length) && <div className="mt-3 font-serif text-lg leading-loose whitespace-pre-wrap break-words">{entrega.texto}</div>}
              <button type="button" onClick={() => setWriting(true)} className="mt-4 min-h-11 rounded-lg bg-[#1f2a2e] px-5 py-2 font-bold text-white hover:bg-black">{revision ? 'Corregirlo y entregarlo otra vez' : 'Cambiar algo'}</button>
            </section>
            {ib && <Notes tarea={tarea} tipo={entrega.tipo} />}
          </>
        )}
        {writing && (
          <>
            {entrega && <Devolucion entrega={entrega} revision={revision} />}
            {ib && <><Types tarea={tarea} tipo={tipo} onPick={setTipo} /><Levels nivel={nivel} onPick={setNivel} /></>}
            {(!ib || tipo) && <Hoja tarea={tarea} tipo={tipo} nivel={ib ? nivel : null} saved={record} onHanded={(r) => { onChange({ ...record, ...r, borrador: null }); setWriting(false); window.scrollTo(0, 0); }} />}
          </>
        )}
      </div>
    </>
  );
};

// Three tasks, choose one, and the real time. Like the exam, nothing says which text type fits.
const Exam = ({ tareas, mine, onChange }) => {
  // One already handed in would be written over, so those come last.
  const [three] = useState(() => shuffled(tareas).sort((a, b) => Boolean(mine?.get(a.id)) - Boolean(mine?.get(b.id))).slice(0, 3));
  const [nivel, setNivel] = useState('nm');
  const [tarea, setTarea] = useState(null);
  const [tipo, setTipo] = useState(null);
  const [done, setDone] = useState(null);
  const [started, setStarted] = useState(false);
  if (done) {
    return (
      <div className="space-y-6">
        <h1 className={H1}>Examen entregado</h1>
        <p className="m-0! text-lg">Escribiste {done.entrega.palabras} palabras. Tu profe lo va a leer.</p>
        <Notes tarea={tarea} tipo={tipo} />
        <Link to={`/escribir/${tarea.id}`} className="inline-block font-bold underline underline-offset-4">Ver mi texto</Link>
      </div>
    );
  }
  if (started) {
    return (
      <>
        <h1 className={H1}>{tituloDe(tarea)}: {TIPOS[tipo].nombre.toLowerCase()}</h1>
        <p className="mt-2! mb-6! max-w-3xl text-lg">{tarea.situacion}</p>
        <Hoja exam tarea={tarea} tipo={tipo} nivel={nivel} onHanded={(r) => { setDone(r); onChange(tarea.id, r); window.scrollTo(0, 0); }} />
      </>
    );
  }
  return (
    <div className="space-y-6">
      <div>
        <h1 className={H1}>Simulacro de la Prueba 1</h1>
        <p className="mt-2! mb-0! max-w-3xl text-lg">Elige una de las tres tareas y un tipo de texto. Tienes {NIVELES[nivel].minutos} minutos, sin ayudas. No cierres la página: el reloj no se puede parar.</p>
      </div>
      <Levels nivel={nivel} onPick={setNivel} />
      <ul className="m-0 grid list-none gap-4 p-0 lg:grid-cols-3">
        {three.map((t) => (
          <li key={t.id}>
            <button type="button" aria-pressed={tarea?.id === t.id} onClick={() => { setTarea(t); setTipo(null); }} className={`h-full w-full cursor-pointer rounded-md bg-[#fffdf6] p-5 text-left text-lg shadow-md ${tarea?.id === t.id ? 'outline-4 outline-[#1f7a54]' : 'hover:shadow-lg'}`}>{t.situacion}</button>
          </li>
        ))}
      </ul>
      {tarea && <Types tarea={tarea} tipo={tipo} onPick={setTipo} blind />}
      {tipo && <button type="button" onClick={() => setStarted(true)} className="min-h-11 rounded-lg bg-[#a3231b] px-6 py-3 text-lg font-bold text-white hover:bg-[#831a14]">Empezar</button>}
    </div>
  );
};

// /escribir, the writing tasks of the course; /escribir/:id, one of them; /escribir/examen, a practice Paper 1.
export default function EscribirPage() {
  const { id } = useParams();
  const { currentUser, userData } = useAuth();
  const { course } = useClassDays();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const isAdmin = userData?.role === 'admin';
  const [tareas, setTareas] = useState(null);
  const [mine, setMine] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetchTareas().then(setTareas).catch((err) => {
      console.error('Error loading the writing tasks:', err);
      setFailed(true);
    });
  }, []);
  useEffect(() => {
    if (!uid) return;
    fetchMine(uid)
      .then((list) => setMine(new Map(list.map((r) => [r.tarea, r]))))
      .catch((err) => {
        console.error('Error loading your texts:', err);
        setFailed(true);
      });
  }, [uid]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);
  const change = (tarea, record) => setMine((now) => new Map(now).set(tarea, { ...now?.get(tarea), ...record }));

  if (failed) return <Page><p className="text-xl font-bold">No se pudo abrir la página. Vuelve a cargarla.</p></Page>;
  if (!tareas || (uid && !mine)) return <Page><p className="text-xl font-bold">Poniendo la hoja…</p></Page>;
  const ib = tareas.filter((t) => t.curso === 's4');
  if (id === 'examen') return <Page back="/escribir" backText="Todas las tareas"><Exam tareas={ib} mine={mine} onChange={change} /></Page>;
  if (id) {
    const tarea = tareas.find((t) => t.id === id);
    return <Page back="/escribir" backText="Todas las tareas">{tarea ? <Escrito key={id} tarea={tarea} record={mine?.get(id)} onChange={(r) => change(id, r)} /> : <p className="text-xl font-bold">No encontramos esta tarea.</p>}</Page>;
  }
  const shown = tareas.filter((t) => t.curso === course);
  const series = [...new Set(shown.map((t) => (t.curso === 's4' ? t.grupo : '')))];
  return (
    <Page>
      <div className="flex flex-wrap items-center gap-6">
        <Typewriter />
        <div className="min-w-0 flex-1 basis-72">
          <h1 className={H1}>Escribir</h1>
          <p className="mt-2! mb-0! max-w-2xl text-lg">{course === 's4' ? 'Tareas como las de la Prueba 1 del IB. Elige el tipo de texto, escribe y entrega: tu profe te contesta en tu propio texto.' : 'Un párrafo a la vez. Sigue los pasos, escribe y entrega: tu profe te contesta en tu propio texto.'}</p>
          {course === 's4' && <Link to="/escribir/examen" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#a3231b] px-5 py-2 font-bold text-white hover:bg-[#831a14]">Hacer un simulacro</Link>}
          {isAdmin && <Link to="/admin-escritos" className="mt-4 ml-4 inline-block font-bold underline underline-offset-4">Leer lo que entregaron</Link>}
        </div>
      </div>
      {series.map((g) => (
        <section key={g} className="mt-8">
          {g && <h2 className="text-2xl! font-black! text-stone-900! m-0!">{g}</h2>}
          <ul className="m-0 mt-3 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {shown.filter((t) => !g || t.grupo === g).map((t) => <Task key={t.id} t={t} record={mine?.get(t.id)} uid={uid} />)}
          </ul>
        </section>
      ))}
    </Page>
  );
}
