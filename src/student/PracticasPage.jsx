import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedDoc, getCachedQuery } from '../utils/firestoreCache';
import { withExtensions } from '../utils/homeworkExtension';
import { lessonGrade, lessonTasks } from '../utils/practicaSets';
import { longDate, shortDate } from '../utils/examFlights';
import { lastSeen, saveSeen } from '../utils/lastSeen';
import { cutsFor, practiceAverage, practicesSoFar, worthFixing } from '../utils/practicas';
import PapelPicado from '../components/practicas/PapelPicado';
import LessonPractice from '../components/practicas/LessonPractice';

const BUTTON = 'inline-block rounded-lg px-5 py-3 font-bold';
const FROM = { from: '/practicas' };

const resultOf = (p) => {
  if (p.status === 'done') return p.counts ? `${p.grade}%` : 'Hecha';
  if (p.status === 'started') return 'A medias';
  return p.counts ? 'Sin hacer' : 'Opcional';
};
const cutsOf = (p) => (p.status === 'done' ? cutsFor(p.grade) : null);

const Tile = ({ practice: p, n, from, isToday, onOpen }) => {
  const missing = p.counts && p.status !== 'done';
  return (
    <button type="button" onClick={onOpen} aria-label={`${p.title}, día ${p.dia}: ${resultOf(p)}. Ver`} className="flex h-full w-full cursor-pointer flex-col items-center justify-start rounded-b-xl pb-3 text-center text-[#2b2118] outline-offset-2 transition-colors hover:bg-[#efe2cd] focus-visible:outline-2 focus-visible:outline-[#8f1748]">
      <PapelPicado n={n} cuts={cutsOf(p)} from={from} className="block w-full" />
      <span className="mt-1 block max-w-full px-2 font-bold leading-tight break-words">{p.title}</span>
      <span className="block text-sm text-[#5f5040]">Día {p.dia}, {isToday ? 'hoy' : shortDate(p.fecha)}</span>
      <span className={`mt-1 inline-block rounded px-2 py-0.5 text-sm font-bold ${missing ? 'bg-[#8f1748] text-white' : 'bg-white ring-1 ring-[#b9a58c]'}`}>{resultOf(p)}</span>
    </button>
  );
};

const Given = ({ children }) => <span className="font-bold text-[#a3123f] underline decoration-wavy decoration-1 underline-offset-4">{children || '(en blanco)'}</span>;

const Mistake = ({ mistake: m, href }) => (
  <li className="py-4">
    <p className="m-0! font-bold">{m.index + 1}. {m.prompt}</p>
    {m.given != null && <p className="m-0! mt-1!">Tu respuesta: <Given>{m.given}</Given></p>}
    {m.pairs?.map((p, i) => <p key={i} className="m-0! mt-1!">{p.left} → <Given>{p.given}</Given></p>)}
    {m.lines?.map((parts, i) => (
      <p key={i} className="m-0! mt-1!">
        {parts.map((part, j) => (part.text !== undefined ? <span key={j}>{part.text}</span> : part.ok ? <b key={j}>{part.given}</b> : <Given key={j}>{part.given}</Given>))}
      </p>
    ))}
    {m.explanation && <p className="m-0! mt-1! text-[#5f5040]">{m.explanation}</p>}
    <Link to={`${href}${href.includes('?') ? '&' : '?'}pregunta=${m.index + 1}`} state={FROM} className="inline-block py-2 font-bold text-[#8f1748] underline underline-offset-4">Corregir esta pregunta</Link>
  </li>
);

const Details = ({ practice: p, n, onClose }) => {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const fixed = p.mistakes?.length === 0 && p.grade < 100;
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      aria-labelledby="practica-title"
      className="m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-[#fffaf1] p-0 text-left text-[#2b2118] shadow-2xl backdrop:bg-black/70"
    >
      <div className="p-6">
        <div className="flex items-start gap-4">
          <PapelPicado n={n} cuts={cutsOf(p)} className="w-24 shrink-0" />
          <div className="min-w-0">
            <h2 id="practica-title" className="text-2xl! font-black! leading-tight! tracking-tight! text-[#2b2118]! m-0! break-words">{p.title}</h2>
            <p className="m-0! text-[#5f5040]">Día {p.dia}, {longDate(p.fecha)}</p>
            <p className="m-0! mt-1! text-xl font-black">{p.status === 'done' ? (p.counts ? `Tu nota: ${p.grade}%` : 'Hecha. No cuenta para la nota.') : resultOf(p)}</p>
          </div>
        </div>
        {p.status !== 'done' && p.counts && <p className="m-0! mt-4!">Por ahora cuenta como 0. Hazla y tu promedio sube.</p>}
        {fixed && <p className="m-0! mt-4! font-bold">Ya corregiste todo. Ábrela y presiona Enviar para subir tu nota.</p>}
        {p.status === 'done' && p.grade < 100 && !p.mistakes && <p className="m-0! mt-4!">Tus respuestas de ese día no se guardaron, pero puedes hacerla otra vez para subir tu nota.</p>}
        {p.mistakes?.length > 0 && (
          <>
            <h3 className="mt-6! mb-0! text-lg font-black">{p.mistakes.length === 1 ? 'Una pregunta para corregir' : `${p.mistakes.length} preguntas para corregir`}</h3>
            <p className="m-0! text-[#5f5040]">{p.mistakes.length === 1 ? 'Corrígela' : 'Corrígelas'} y presiona Enviar. Se guarda tu mejor nota.</p>
            <ul className="m-0! list-none! divide-y divide-[#e2d3bd] p-0!">
              {p.mistakes.map((m) => <Mistake key={m.index} mistake={m} href={p.href} />)}
            </ul>
          </>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={p.href} state={FROM} className={`${BUTTON} bg-[#8f1748] text-white hover:bg-[#741038]`}>{p.status === 'done' ? 'Abrir la práctica' : p.status === 'started' ? 'Terminar la práctica' : 'Hacer la práctica'}</Link>
          <button type="button" onClick={() => dialog.current.close()} className={`${BUTTON} cursor-pointer bg-white ring-1 ring-[#b9a58c] hover:bg-[#f4e9d8]`}>Cerrar</button>
        </div>
      </div>
    </dialog>
  );
};

// The lessons' homework first (the Práctica grade), then every práctica the class has had
// (classwork), hung up as papel picado, with what pulls the average down and the exact
// answers to fix.
export default function PracticasPage() {
  const { userData } = useAuth();
  const { course, days, dates, today, ready } = useClassDays();
  const asked = useSearchParams()[0].get('leccion');
  const [cards, setCards] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [openId, setOpenId] = useState(null);
  const seenKey = `practicas:${userData?.uid}`;
  const [seen] = useState(() => lastSeen(seenKey) || {});

  useEffect(() => {
    // The Dashboard's own reads, so coming from there costs nothing new.
    Promise.all([
      getCachedQuery(`practice_cards:course:${course}`, () => getDocs(query(collection(db, 'practice_cards'), where('course', '==', course)))),
      getCachedDoc('curriculum_tracks', 'tareas_master'),
    ])
      .then(([found, tareas]) => {
        setTasks(tareas?.[course] || []);
        setCards(found);
      })
      .catch((err) => {
        console.error('Error loading the prácticas:', err);
        setCards([]);
      });
  }, [course]);

  const list = useMemo(() => practicesSoFar(cards || [], course, days, userData?.progress), [cards, course, days, userData?.progress]);
  // Assigned so far, the one due last on top.
  const lessons = useMemo(() => {
    const fechaByDia = Object.fromEntries(dates);
    return withExtensions(lessonTasks(tasks), userData?.homeworkExtensions, course)
      .filter((t) => days.has(Number(t.day_assigned)))
      .flatMap((task) => {
        const grade = lessonGrade({ progress: userData?.progress, course, task, cards, fechaByDia, today });
        return grade ? [{ task, grade }] : [];
      })
      .sort((a, b) => Number(b.task.day_due) - Number(a.task.day_due));
  }, [tasks, cards, course, days, dates, today, userData?.homeworkExtensions, userData?.progress]);
  const loading = !ready || cards === null;
  useEffect(() => {
    if (!loading) saveSeen(seenKey, Object.fromEntries(list.map((p) => [p.id, cutsOf(p) ?? 0])));
  }, [loading, list, seenKey]);

  const counted = list.filter((p) => p.counts);
  const done = counted.filter((p) => p.status === 'done').length;
  const average = practiceAverage(list);
  const fix = worthFixing(list);
  const openAt = list.findIndex((p) => p.id === openId);

  return (
    <div className="min-h-screen overflow-x-clip font-sans text-[#2b2118]">
      <div aria-hidden="true" className="fixed inset-0 bg-[#f8efe0]" />
      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pt-5 pb-20 text-left">
        <Link to="/" className="inline-block py-2 font-bold text-[#8f1748] hover:text-[#2b2118]">← Volver al Dashboard</Link>
        <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! leading-tight! text-[#2b2118]! m-0!">Mis prácticas</h1>
        {!loading && lessons.length > 0 && (
          <section className="mt-5 mb-10">
            <h2 className="m-0! text-2xl! font-black! text-[#2b2118]!">Práctica de cada lección</h2>
            <p className="mb-0! mt-1! text-[#5f5040]">Tu tarea. Cuenta en Práctica.</p>
            <div className="mt-4 space-y-4">
              {lessons.map(({ task, grade }, i) => (
                <LessonPractice key={task.id} task={task} grade={grade} open={asked ? task.id === asked : i === 0} scrollTo={task.id === asked} />
              ))}
            </div>
          </section>
        )}
        {!loading && lessons.length > 0 && <h2 className="m-0! text-2xl! font-black! text-[#2b2118]!">Prácticas de clase</h2>}
        <p className="mb-0! mt-1! text-lg text-[#5f5040]">
          {loading ? 'Colgando el papel picado…' : !list.length ? 'Todavía no hay ninguna.' : `Hiciste ${done} de ${counted.length}. Cada respuesta correcta corta un poco más del papel.`}
        </p>

        {!loading && average !== null && (
          <section className="mt-5 rounded-2xl bg-white p-5 shadow-md ring-1 ring-[#e2d3bd]">
            <p className="m-0! text-xl font-black">Tu promedio de las prácticas de clase: {average}%</p>
            {fix.length > 0 ? (
              <>
                <p className="m-0! mt-1! text-[#5f5040]">Esto es lo que más lo baja. Todavía puedes mejorarlo.</p>
                <ul className="m-0! mt-2! list-none! divide-y divide-[#eadfce] p-0!">
                  {fix.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                      <div className="min-w-0">
                        <p className="m-0! font-bold break-words">{p.title} <span className="font-normal text-[#5f5040]">(Día {p.dia})</span></p>
                        <p className="m-0!">{p.status === 'done' ? `Tu nota: ${p.grade}%.` : `${p.fecha === today ? 'Es la de hoy' : resultOf(p)}: cuenta como 0.`} Con un 100, tu promedio sube a <b>{p.wouldBe}%</b>.</p>
                      </div>
                      <button type="button" onClick={() => setOpenId(p.id)} className={`${BUTTON} cursor-pointer bg-[#8f1748] text-white hover:bg-[#741038]`}>{p.status === 'done' ? 'Ver errores' : 'Ver'}</button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="m-0! mt-1! text-[#5f5040]">¡Todo al día! No hay nada que corregir.</p>
            )}
          </section>
        )}

        {!loading && list.length > 0 && (
          <ul className="m-0! mt-8! grid list-none! grid-cols-[repeat(auto-fill,minmax(8.500rem,1fr))] gap-x-0 gap-y-6 p-0!">
            {list.map((p, i) => (
              <li key={p.id}><Tile practice={p} n={list.length - 1 - i} from={seen[p.id]} isToday={p.fecha === today} onOpen={() => setOpenId(p.id)} /></li>
            ))}
          </ul>
        )}
      </div>
      {openAt >= 0 && <Details key={openId} practice={list[openAt]} n={list.length - 1 - openAt} onClose={() => setOpenId(null)} />}
    </div>
  );
}
