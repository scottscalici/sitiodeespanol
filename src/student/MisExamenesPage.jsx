import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getCachedQuery } from '../utils/firestoreCache';
import { longDate } from '../utils/examFlights';
import { finishedExams } from '../utils/myExams';
import { BOARD_CSS } from '../components/evaluacion/boardStyles';
import AirportWindow from '../components/scenes/AirportWindow';

// Under this, the pass also offers Recuperación (same as the home card).
const RETAKE_BELOW = 80;
const LINK = 'rounded-lg px-4 py-3 font-bold';

const Stamp = ({ children, tilt }) => (
  <span className="mx-auto block w-fit rounded border-[3px] border-[#a8324a] px-2 py-1 text-sm font-black uppercase tracking-wider text-[#a8324a]" style={{ rotate: `${tilt}deg` }}>{children}</span>
);

const Pass = ({ exam: e, index }) => {
  const [open, setOpen] = useState(false);
  const panel = `fallos-${index}`;
  return (
    <li>
      <div className="boarding-pass">
        <div className="boarding-pass-paper boarding-pass-main p-5">
          <h2 className="text-2xl! font-black! leading-tight! tracking-tight! text-slate-900! m-0! break-words">{e.label}</h2>
          <p className="m-0! text-slate-700">{e.finishedAt ? longDate(new Date(e.finishedAt).toLocaleDateString('en-CA')) : 'Sin fecha'}</p>
          <p className="mb-0! mt-2! text-slate-800">
            {e.reopened
              ? 'Tu profe lo abrió para que lo hagas otra vez. Mientras tanto no se ven las respuestas.'
              : e.oral
                ? 'Examen oral: tu clase lo aprobó hablando español.'
                : e.missed.length === 0
                  ? '¡Todo bien!'
                  : `${e.total - e.missed.length} de ${e.total} perfectas.`}
            {e.earlier.length > 0 && ` Antes sacaste ${e.earlier.map((s) => `${s}%`).join(' y ')}.`}
          </p>
          <div className="-ml-4 mt-3 flex flex-wrap items-center gap-x-1">
            {e.missed.length > 0 && (
              <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} className={`${LINK} text-slate-900 underline underline-offset-4 hover:bg-black/5`}>
                {open ? 'Cerrar' : e.missed.length === 1 ? 'Ver lo que fallé' : `Ver las ${e.missed.length} que fallé`}
              </button>
            )}
            <Link to={`/practice-hub?circulo=${encodeURIComponent(e.id)}`} className={`${LINK} text-slate-900 underline underline-offset-4 hover:bg-black/5`}>Practicar este tema</Link>
            {!e.reopened && e.score < RETAKE_BELOW && <Link to="/recuperacion" className={`${LINK} text-[#9f1239] underline underline-offset-4 hover:bg-black/5`}>Ir a Recuperación</Link>}
          </div>
          {open && (
            <ul id={panel} className="m-0 mt-2 list-none divide-y divide-[#cdbd97] p-0">
              {e.missed.map((m, i) => (
                <li key={i} className="py-2">
                  <span className="block font-bold text-slate-900">{m.asked}</span>
                  <span className="block text-slate-700">Escribiste: {m.typed || '(en blanco)'}{m.half && ' (medio punto)'}</span>
                  <span className="block font-bold text-[#17603a]">Correcta: {m.answer}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="boarding-pass-paper boarding-pass-stub flex flex-col justify-center gap-3 p-5 text-center">
          <p className="m-0! text-5xl font-black leading-none tracking-tight text-slate-900">{e.score}%</p>
          <Stamp tilt={[-7, 5, -3, 8][index % 4]}>{e.reopened ? 'Otro vuelo' : 'Aterrizó'}</Stamp>
        </div>
      </div>
    </li>
  );
};

// Every exam the student has taken on the site, as the boarding passes they kept.
export default function MisExamenesPage() {
  const { currentUser } = useAuth();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [attempts, setAttempts] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!uid) return;
    // Always read again: they may be coming straight from an exam.
    getCachedQuery(`exam_attempts_${uid}`, () => getDocs(query(collection(db, 'reassessment_attempts'), where('uid', '==', uid))), { force: true })
      .then(setAttempts)
      .catch((err) => {
        console.error('Error loading the exams:', err);
        setFailed(true);
      });
  }, [uid]);
  const exams = useMemo(() => finishedExams(attempts || []), [attempts]);

  return (
    <div className="min-h-screen font-sans">
      <style>{BOARD_CSS}</style>
      <AirportWindow />
      <div className="relative z-10 mx-auto w-full max-w-3xl px-4 pt-5 pb-40 text-left">
        <Link to="/" className="inline-block py-2 font-bold text-white hover:underline">← Volver al Dashboard</Link>
        <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! leading-tight! text-white! m-0!">Mis exámenes</h1>
        <p className="mb-0! mt-1! text-lg text-white">
          {failed
            ? 'No pudimos traer tus exámenes. Revisa tu conexión y vuelve a abrir esta página.'
            : uid && attempts === null
              ? 'Buscando tus tarjetas de embarque…'
              : !exams.length
                ? 'Aquí guardas la tarjeta de embarque de cada examen que haces en el sitio. Todavía no tienes ninguna.'
                : exams.length === 1 ? 'Tienes 1 tarjeta de embarque. Solo tú y tu profe la ven.' : `Tienes ${exams.length} tarjetas de embarque. Solo tú y tu profe las ven.`}
        </p>
        <ul className="m-0 mt-8 list-none space-y-6 p-0">
          {exams.map((e, i) => <Pass key={e.id} exam={e} index={i} />)}
        </ul>
      </div>
    </div>
  );
}
