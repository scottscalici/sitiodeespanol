import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import SelfEvaluation from '../components/cafe/SelfEvaluation';
import ContactSheet from '../components/oral/ContactSheet';
import Foto from '../components/oral/Foto';
import Studio from '../components/oral/Studio';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedCollection } from '../utils/firestoreCache';
import { TEMA_IDS, examPair, fetchMyRecordings, fetchOral, oralAssignmentId } from '../utils/oral';
import { hasSelfEvaluation } from '../utils/selfEvaluation';

const BACK = 'mb-6 inline-block rounded-lg bg-white px-4 py-2 font-bold text-stone-900 ring-1 ring-stone-300 hover:underline';
const H1 = 'text-3xl! sm:text-4xl! font-black! tracking-tight! text-stone-900! m-0!';

const Exam = ({ temas, fotos, mine, onSaved, base }) => {
  const [pair] = useState(() => examPair(fotos));
  const [foto, setFoto] = useState(null);
  if (foto) return <Studio exam base={base} foto={foto} tema={temas[foto.tema]} saved={mine?.get(foto.id)} onSaved={onSaved} />;
  return (
    <>
      <h1 className={H1}>Simulacro del oral</h1>
      <p className="mt-2! max-w-prose text-lg">Elige una de estas dos fotos. Después tienes 15 minutos para prepararte, hasta 4 para presentarla y hasta 5 para contestar preguntas.</p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {pair.map((f) => (
          <button key={f.id} type="button" onClick={() => setFoto(f)} className="group cursor-pointer rounded-2xl bg-[#14110f] p-2 text-left focus-visible:outline-4 focus-visible:outline-[#b42318]">
            <Foto foto={f} className="aspect-3/2 w-full rounded-md object-cover group-hover:brightness-110" />
            <span className="block px-1 pt-2 pb-1 text-lg font-bold text-white">{temas[f.tema]?.nombre}: <span className="underline underline-offset-4">elegir esta</span></span>
          </button>
        ))}
      </div>
    </>
  );
};

// /oral, the photos for the IB oral; /oral/:id, one of them; /oral/examen, a practice exam.
// The teacher's /admin-oral/fotos is the same with the real exam's photos (`secret`).
export default function OralPage({ secret = false }) {
  const base = secret ? '/admin-oral/fotos' : '/oral';
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { currentUser, userData } = useAuth();
  const { course, days } = useClassDays();
  const isAdmin = userData?.role === 'admin';
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [data, setData] = useState(null);
  const [mine, setMine] = useState(null); // foto id -> recording
  const [assigned, setAssigned] = useState([]);

  useEffect(() => {
    fetchOral(secret)
      .then(setData)
      .catch((err) => {
        console.error('Error loading the photos:', err);
        setData({ temas: {}, fotos: [] });
      });
  }, [secret]);
  useEffect(() => {
    getCachedCollection('conversaciones')
      .then((list) => setAssigned(list.filter((c) => c.oral && hasSelfEvaluation(c))))
      .catch((err) => console.error('Error loading the conversations:', err));
  }, []);
  useEffect(() => {
    if (!uid) return;
    fetchMyRecordings(uid)
      .then((list) => setMine(new Map(list.map((r) => [r.foto, r]))))
      .catch((err) => console.error('Error loading your recordings:', err));
  }, [uid]);
  const onSaved = (record) => setMine((now) => new Map(now).set(record.foto, record));

  const { temas = {}, fotos = [] } = data || {};
  const foto = fotos.find((f) => f.id === id);
  const tema = TEMA_IDS.includes(params.get('tema')) ? params.get('tema') : TEMA_IDS[0];
  const shown = useMemo(() => fotos.filter((f) => f.tema === (foto?.tema || tema)), [fotos, foto, tema]);
  // The rubric comes with a theme from the day it's assigned, like in Tabú.
  const today = !secret && assigned.find((c) => c.id === oralAssignmentId(foto?.tema || tema) && (isAdmin || ([c.courses || []].flat().includes(course) && [c.dias || []].flat().some((d) => days.has(Number(d))))));
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  let page;
  if (!data) page = <p className="text-lg font-bold">Revelando las fotos…</p>;
  else if (!fotos.length || (id && id !== 'examen' && !foto)) page = <p className="text-lg font-bold">{fotos.length ? 'No encontramos esa foto.' : 'Las fotos no cargaron. Actualiza la página.'}</p>;
  else if (id === 'examen') page = <Exam base={base} temas={temas} fotos={fotos} mine={mine} onSaved={onSaved} />;
  else if (foto) page = <Studio key={foto.id} base={base} foto={foto} tema={temas[foto.tema]} number={shown.indexOf(foto) + 1} saved={mine?.get(foto.id)} onSaved={onSaved} />;
  else {
    const done = shown.filter((f) => mine?.has(f.id)).length;
    page = (
      <>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-prose">
            <h1 className={H1}>{secret ? 'Fotos del examen de verdad' : 'Habla de una foto'}</h1>
            <p className="mt-2! text-lg">{secret ? 'Solo tú puedes ver estas fotos y sus preguntas.' : 'Práctica para el oral del IB. Elige una foto, grábate y entrega tu grabación.'}</p>
          </div>
          <Link to={`${base}/examen`} className="inline-flex min-h-12 items-center rounded-xl bg-[#b42318] px-6 py-3 text-lg font-black text-white hover:bg-[#8f1b12]">Hacer un simulacro</Link>
        </div>
        <nav aria-label="Temas" className="mt-6 mb-4 flex flex-wrap gap-2">
          {TEMA_IDS.map((t) => (
            <button key={t} type="button" aria-pressed={t === tema} onClick={() => setParams({ tema: t }, { replace: true })} className={`min-h-11 rounded-lg px-4 py-2 font-bold ${t === tema ? 'bg-[#14110f] text-[#f0a63c]' : 'bg-white text-stone-900 ring-1 ring-stone-300 hover:bg-stone-100'}`}>
              {temas[t]?.nombre}
            </button>
          ))}
        </nav>
        {done > 0 && <p className="mb-3! font-bold">En este tema ya hablaste de {done === 1 ? 'una foto' : `${done} fotos`}, de {shown.length}.</p>}
        <ContactSheet fotos={shown} name={temas[tema]?.nombre} mine={mine} base={base} />
      </>
    );
  }

  return (
    <div className="relative min-h-screen pb-20 text-left text-stone-900">
      {/* The light table the film is on. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-[#eceae3]" />
      <main className={`relative z-10 mx-auto px-4 pt-8 ${id && id !== 'examen' ? 'max-w-3xl' : id ? 'max-w-4xl' : 'max-w-5xl'}`}>
        <Link to={id ? `${base}${foto ? `?tema=${foto.tema}` : ''}` : secret ? '/admin-oral' : '/conversaciones'} className={BACK}>← {id ? 'Volver a las fotos' : secret ? 'Volver a las grabaciones' : 'Volver a Conversaciones'}</Link>
        {page}
        {today && fotos.length > 0 && id !== 'examen' && <div className="mt-10"><SelfEvaluation key={today.id} activityId={today.id} ib /></div>}
      </main>
    </div>
  );
}
