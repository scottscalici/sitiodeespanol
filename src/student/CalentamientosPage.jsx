import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedQuery } from '../utils/firestoreCache';
import { longDate, shortDate } from '../utils/examFlights';
import { groupWarmups, warmupsSoFar } from '../utils/taller';
import ForgeScene from '../components/ForgeScene';
import RepairCorner from '../components/taller/RepairCorner';
import Tool, { ToolColors } from '../components/taller/Tool';

const TILE = 'block h-full w-full rounded-xl py-2 text-center text-[#fff6e6] outline-offset-2 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-300';
const BUTTON = 'inline-block rounded-lg px-5 py-3 font-bold';

// [done, total]; an optional one is only counted once it's done.
const tally = (list) => [list.filter((w) => w.status === 'done').length, list.filter((w) => w.counts || w.status === 'done').length];

const resultOf = (w) => {
  if (w.status === 'done') return w.counts ? `${w.grade}%` : 'Hecho';
  if (w.status === 'started') return 'A medias';
  return w.counts ? 'Sin hacer' : 'Opcional';
};

const Tile = ({ warmup: w, course, isToday, onOpen }) => {
  const inside = (
    <>
      <Tool kind={w.group} status={w.status} className="mx-auto block h-20 w-20" />
      <span className="mt-1 block font-bold leading-tight">Día {w.dia}</span>
      <span className="block text-sm leading-tight text-[#e9d9bf]">{isToday ? 'Hoy' : shortDate(w.fecha)}</span>
      <span className={`mt-1 inline-block rounded px-2 py-0.5 text-sm font-bold ${w.status === 'done' ? 'bg-[#e8edf2] text-[#1b1f26]' : w.status === 'started' ? 'bg-[#ffa94d] text-[#3b1203]' : 'text-[#fff6e6] ring-1 ring-[#e7dccb]/60'}`}>{resultOf(w)}</span>
    </>
  );
  // A finished one shows how it went first. The rest have nothing to show yet.
  return w.status === 'done' ? (
    <button type="button" onClick={onOpen} aria-label={`${w.title}, día ${w.dia}: ${resultOf(w)}. Ver cómo te fue`} className={TILE}>{inside}</button>
  ) : (
    <Link to={`/calentamiento/${course}/${w.dia}`} aria-label={`${w.title}, día ${w.dia}: ${resultOf(w)}. Abrir`} className={TILE}>{inside}</Link>
  );
};

const Result = ({ warmup: w, course, onClose }) => {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      aria-labelledby="taller-title"
      className="m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-[#fffaf1] p-0 text-left text-[#241a14] shadow-2xl backdrop:bg-black/70"
    >
      <div className="p-6">
        <div className="flex items-start gap-4">
          <Tool kind={w.group} status="done" className="h-20 w-20 shrink-0" />
          <div className="min-w-0">
            <h2 id="taller-title" className="text-2xl! font-black! leading-tight! tracking-tight! text-[#241a14]! m-0! break-words">{w.title}</h2>
            <p className="m-0! text-[#5c4a3d]">Día {w.dia}, {longDate(w.fecha)}</p>
            <p className="mt-1! text-xl font-black">{w.counts ? `Tu nota: ${w.grade}%` : 'Hecho. No cuenta para la nota.'}</p>
          </div>
        </div>
        {w.errors.length > 0 && (
          <>
            <h3 className="mt-6! mb-2! text-lg font-black">{w.errors.length === 1 ? 'Un verbo para repasar' : `${w.errors.length} verbos para repasar`}</h3>
            <ul className="m-0 list-none divide-y divide-[#e2d3bd] p-0">
              {w.errors.map((e, i) => (
                <li key={i} className="py-2">
                  <span className="font-bold">{e.verb}</span> ({e.subject}): <span className="font-bold text-[#17603a]">{e.expected}</span>
                  <span className="block text-[#5c4a3d]">Escribiste: {e.studentInput || '(en blanco)'}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={`/calentamiento/${course}/${w.dia}`} className={`${BUTTON} bg-[#a63a0b] text-white hover:bg-[#8a2f08]`}>Abrir y practicar</Link>
          <button type="button" onClick={() => dialog.current.close()} className={`${BUTTON} bg-white text-[#241a14] ring-1 ring-[#b9a58c] hover:bg-[#f4e9d8]`}>Cerrar</button>
        </div>
      </div>
    </dialog>
  );
};

// Every calentamiento the class has had, as the tools on a blacksmith's wall. The fire
// grows with how many are done, never with the grades.
export default function CalentamientosPage() {
  const { userData } = useAuth();
  const { course, days, today, ready } = useClassDays();
  const [warmups, setWarmups] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [repairing, setRepairing] = useState(false);

  useEffect(() => {
    // The Dashboard's own query, so coming from there reads nothing new.
    getCachedQuery(`calentamientos:course:${course}`, () => getDocs(query(collection(db, 'calentamientos'), where('course', '==', course))))
      .then(setWarmups)
      .catch((err) => {
        console.error('Error loading the calentamientos:', err);
        setWarmups([]);
      });
  }, [course]);

  const list = useMemo(() => warmupsSoFar(warmups || [], days, userData?.progress), [warmups, days, userData?.progress]);
  const groups = useMemo(() => groupWarmups(list), [list]);
  const [done, total] = tally(list);
  const next = list.find((w) => w.counts && w.status !== 'done');
  const open = list.find((w) => w.id === openId);
  const loading = !ready || warmups === null;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#1d1613] font-sans text-[#fff6e6]">
      <ToolColors />
      <ForgeScene heat={total ? done / total : 0} flamesFrom={0.35} paused={!!open || repairing} />
      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pt-5 pb-[26vh] text-left">
        <Link to="/" className="inline-block py-2 font-bold text-amber-200 hover:text-white">← Volver al Dashboard</Link>
        <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! leading-tight! text-white! m-0!">Mis calentamientos</h1>
        <p className="mb-0! mt-1! text-lg text-[#f3e4cc]">
          {loading ? 'Abriendo el taller…' : !list.length ? 'Todavía no hay ninguno. El primero llega el primer día de clase.' : done === total ? `¡Hiciste todos! ${done} de ${total}.` : `Hiciste ${done} de ${total}. Cada uno forja una herramienta para tu taller.`}
        </p>
        {!loading && next && (
          <Link to={`/calentamiento/${course}/${next.dia}`} className={`${BUTTON} mt-4 bg-[#ffb347] text-[#2b1206] hover:bg-[#ffc874]`}>
            {next.fecha === today ? 'Hacer el de hoy' : next.status === 'started' ? `Terminar el del día ${next.dia}` : `Hacer el del día ${next.dia}`}
          </Link>
        )}
        {!loading && <RepairCorner warmups={userData?.progress?.warmups} onOpen={setRepairing} />}
        {groups.map((g) => (
          <section key={g.id} className="mt-8 rounded-2xl bg-[#33261f] p-3 shadow-xl ring-1 ring-[#5b4638] sm:p-5">
            <h2 className="text-2xl! font-black! tracking-tight! text-white! m-0!">{g.name}</h2>
            <p className="m-0! mb-3! text-[#e9d9bf]">{tally(g.items)[1] ? `${tally(g.items).join(' de ')} ${g.tools}` : 'No cuentan para la nota'}</p>
            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(5.500rem,1fr))] gap-2 p-0">
              {g.items.map((w) => (
                <li key={w.id}><Tile warmup={w} course={course} isToday={w.fecha === today} onOpen={() => setOpenId(w.id)} /></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {open && <Result key={open.id} warmup={open} course={course} onClose={() => setOpenId(null)} />}
    </div>
  );
}
