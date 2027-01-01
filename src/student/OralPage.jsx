import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import SelfEvaluation from '../components/cafe/SelfEvaluation';
import ContactSheet from '../components/oral/ContactSheet';
import Foto from '../components/oral/Foto';
import PasajeList, { PasajeCover } from '../components/oral/Pasajes';
import Simulacro from '../components/oral/Simulacro';
import Studio from '../components/oral/Studio';
import { useAuth } from '../context/AuthContext';
import useClassDays from '../hooks/useClassDays';
import { getCachedCollection } from '../utils/firestoreCache';
import { OBRAS, TEMA_IDS, examPair, fetchMyRecordings, fetchOral, fetchPasajes, isPasaje, isPlan, oralAssignmentId, planPicks } from '../utils/oral';
import { hasSelfEvaluation } from '../utils/selfEvaluation';

const BACK = 'mb-6 inline-block rounded-lg bg-white px-4 py-2 font-bold text-stone-900 ring-1 ring-stone-300 hover:underline';
const H1 = 'text-3xl! sm:text-4xl! font-black! tracking-tight! text-stone-900! m-0!';

const TAB = 'min-h-11 rounded-lg px-4 py-2 font-bold';
const tab = (on) => `${TAB} ${on ? 'bg-[#14110f] text-[#f0a63c]' : 'bg-white text-stone-900 ring-1 ring-stone-300 hover:bg-stone-100'}`;
const RED = 'inline-flex min-h-12 items-center rounded-xl bg-[#b42318] px-6 py-3 text-lg font-black text-white hover:bg-[#8f1b12]';
const TEXT = 'text-lg font-bold';

const Exam = ({ temas, items, mine, onSaved, onPick, base }) => {
  const [pair] = useState(() => examPair(items));
  const [foto, setFoto] = useState(null);
  const pick = (f) => {
    setFoto(f);
    onPick();
  };
  const isText = Boolean(items[0].texto);
  if (foto) return <Simulacro foto={foto} temas={temas} back={isText ? `${base}?obra=${foto.obra}` : `${base}?tema=${foto.tema}`} saved={mine?.get(foto.id)} onSaved={onSaved} />;
  return (
    <>
      <h1 className={H1}>Simulacro del oral</h1>
      <p className="mt-2! max-w-prose text-lg">Elige {isText ? 'uno de estos dos pasajes' : 'una de estas dos fotos'}. Tienes {isText ? 20 : 15} minutos para prepararte y después hablas de 12 a 15: presentas {isText ? 'el pasaje' : 'la foto'} (3 a 4), contestas preguntas sobre {isText ? 'él' : 'ella'} (4 a 5) y conversas sobre un tema nuevo (5 a 6). Tú decides cuándo pasar a cada parte.</p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {pair.map((f) =>
          isText ? (
            <button key={f.id} type="button" onClick={() => pick(f)} className="cursor-pointer rounded-sm bg-[#fffdf7] p-5 text-left text-stone-900 shadow-sm ring-1 ring-[#d8cfb8] hover:shadow-lg focus-visible:outline-4 focus-visible:outline-[#b42318]">
              <PasajeCover pasaje={f}><span className="mt-3 block text-lg font-bold underline underline-offset-4">Elegir este</span></PasajeCover>
            </button>
          ) : (
            <button key={f.id} type="button" onClick={() => pick(f)} className="group cursor-pointer rounded-2xl bg-[#14110f] p-2 text-left focus-visible:outline-4 focus-visible:outline-[#b42318]">
              <Foto foto={f} className="aspect-3/2 w-full rounded-md object-cover group-hover:brightness-110" />
              <span className="block px-1 pt-2 pb-1 text-lg font-bold text-white">{temas[f.tema]?.nombre}: <span className="underline underline-offset-4">elegir esta</span></span>
            </button>
          )
        )}
      </div>
    </>
  );
};

// What the teacher picked for one class day.
const Plan = ({ plan, fotos, pasajes, seesPasajes, mine, base }) => {
  const picks = planPicks(plan);
  const chosen = (list, ids) => ids.map((id) => list.find((x) => x.id === id)).filter(Boolean);
  const search = `?plan=${plan.id}`;
  const photos = chosen(fotos, picks.fotos);
  const texts = chosen(pasajes, picks.pasajes);
  return (
    <>
      <h1 className={H1}>{plan.titulo}</h1>
      <p className="mt-2! mb-6! text-lg">{photos.length + texts.length > 0 && <>Elige {photos.length && texts.length ? 'una foto o un pasaje' : texts.length ? 'un pasaje' : 'una foto'}, grábate y entrega tu grabación.</>}</p>
      {texts.length > 0 && <section className="mb-8"><h2 className="text-2xl! font-black! text-stone-900! mt-0! mb-3!">Pasajes</h2><PasajeList pasajes={texts} mine={mine} base={base} search={search} /></section>}
      {photos.length > 0 && <section><h2 className="text-2xl! font-black! text-stone-900! mt-0! mb-3!">Fotos</h2><ContactSheet fotos={photos} mine={mine} base={base} search={search} /></section>}
      {!photos.length && !texts.length && (
        <p className={TEXT}>{seesPasajes ? 'Las fotos de este día no cargaron. Actualiza la página.' : <>Los pasajes de hoy son para Nivel Superior. Tú puedes <Link to={base} className="underline underline-offset-4">practicar con una foto</Link>.</>}</p>
      )}
    </>
  );
};

// /oral, the photos for the IB oral and, for HL, the book passages (?obra=); /oral/:id, one
// of them; /oral/examen, a practice exam; ?plan=, what the teacher picked for a class day.
// The teacher's /admin-oral/fotos is the same with the real exam's photos (`secret`).
export default function OralPage({ secret = false }) {
  const base = secret ? '/admin-oral/fotos' : '/oral';
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { currentUser, userData } = useAuth();
  const { course, days, ready } = useClassDays();
  const isAdmin = userData?.role === 'admin';
  const seesPasajes = !secret && (isAdmin || userData?.ibLevel === 'hl');
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [data, setData] = useState(null);
  const [pasajes, setPasajes] = useState(null);
  const [mine, setMine] = useState(null); // foto id -> recording
  const [assigned, setAssigned] = useState(null);

  useEffect(() => {
    fetchOral(secret)
      .then(setData)
      .catch((err) => {
        console.error('Error loading the photos:', err);
        setData({ temas: {}, fotos: [] });
      });
  }, [secret]);
  useEffect(() => {
    if (!seesPasajes) return;
    fetchPasajes()
      .then(setPasajes)
      .catch((err) => {
        console.error('Error loading the passages:', err);
        setPasajes([]);
      });
  }, [seesPasajes]);
  useEffect(() => {
    getCachedCollection('conversaciones')
      .then((list) => setAssigned(list.filter((c) => c.oral)))
      .catch((err) => {
        console.error('Error loading the conversations:', err);
        setAssigned([]);
      });
  }, []);
  useEffect(() => {
    if (!uid) return;
    fetchMyRecordings(uid)
      .then((list) => setMine(new Map(list.map((r) => [r.foto, r]))))
      .catch((err) => console.error('Error loading your recordings:', err));
  }, [uid]);
  const [busy, setBusy] = useState(false); // in the middle of a practice exam
  const onSaved = (record) => {
    setBusy(false);
    setMine((now) => new Map(now).set(record.foto, record));
  };
  const leave = (e) => {
    if (busy && !window.confirm('¿Salir del simulacro? Vas a perder lo que no entregaste.')) e.preventDefault();
    else setBusy(false);
  };

  const { temas = {}, fotos = [] } = data || {};
  const foto = fotos.find((f) => f.id === id);
  const pasaje = pasajes?.find((p) => p.id === id);
  const tema = TEMA_IDS.includes(params.get('tema')) ? params.get('tema') : TEMA_IDS[0];
  // HL students start on the passages, because their exam is about one.
  const obra = !seesPasajes || params.get('tema') ? null : OBRAS[params.get('obra')] ? params.get('obra') : isAdmin ? null : 'marina';
  const shown = useMemo(() => fotos.filter((f) => f.tema === (foto?.tema || tema)), [fotos, foto, tema]);
  const isOpen = (c) => isAdmin || ([c.courses || []].flat().includes(course) && [c.dias || []].flat().some((d) => days.has(Number(d))));
  const planId = secret ? null : params.get('plan');
  const plan = planId && assigned?.find((c) => c.id === planId && isPlan(c) && isOpen(c));
  // The rubric comes with a theme, or with the day's own photos and passages, from the day
  // it's assigned, like in Tabú.
  const today = secret || id === 'examen' ? null : plan || (!planId && !pasaje && !obra && assigned?.find((c) => c.id === oralAssignmentId(foto?.tema || tema) && isOpen(c)));
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const list = planId ? `${base}?plan=${planId}` : foto ? `${base}?tema=${foto.tema}` : pasaje || isPasaje(id) ? `${base}?obra=${pasaje?.obra || 'marina'}` : base;
  const textExam = id === 'examen' && params.has('pasajes');
  const wantsTexts = isPasaje(id) || textExam || (!id && obra);
  let page;
  if (!data || (seesPasajes && !pasajes) || (planId && !(assigned && ready))) page = <p className={TEXT}>Revelando las fotos…</p>;
  else if (wantsTexts && !seesPasajes) page = <p className={TEXT}>Los pasajes son para Nivel Superior.</p>;
  else if (wantsTexts && !pasajes.length) page = <p className={TEXT}>Los pasajes no cargaron. Actualiza la página.</p>;
  else if (!wantsTexts && !fotos.length) page = <p className={TEXT}>Las fotos no cargaron. Actualiza la página.</p>;
  else if (id && id !== 'examen' && !foto && !pasaje) page = <p className={TEXT}>{isPasaje(id) ? 'No encontramos ese pasaje.' : 'No encontramos esa foto.'}</p>;
  else if (id === 'examen') page = <Exam key={String(textExam)} base={base} temas={temas} items={textExam ? pasajes : fotos} mine={mine} onSaved={onSaved} onPick={() => setBusy(true)} />;
  else if (foto || pasaje) page = <Studio key={id} base={base} back={planId || pasaje ? list : undefined} foto={foto || pasaje} tema={foto && temas[foto.tema]} number={foto && !planId ? shown.indexOf(foto) + 1 : undefined} saved={mine?.get(id)} onSaved={onSaved} />;
  else if (planId) page = plan ? <Plan plan={plan} fotos={fotos} pasajes={pasajes || []} seesPasajes={seesPasajes} mine={mine} base={base} /> : <p className={TEXT}>Este oral se abre el día de la clase.</p>;
  else {
    const texts = obra ? pasajes.filter((p) => p.obra === obra) : [];
    const done = (obra ? texts : shown).filter((f) => mine?.has(f.id)).length;
    page = (
      <>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-prose">
            <h1 className={H1}>{secret ? 'Fotos del examen de verdad' : obra ? 'Habla de un pasaje' : 'Habla de una foto'}</h1>
            <p className="mt-2! text-lg">{secret ? 'Solo tú puedes ver estas fotos y sus preguntas.' : obra ? 'Práctica para el oral de Nivel Superior. Elige un pasaje, grábate y entrega tu grabación.' : 'Práctica para el oral del IB. Elige una foto, grábate y entrega tu grabación.'}</p>
          </div>
          <Link to={`${base}/examen${obra ? '?pasajes' : ''}`} className={RED}>Hacer un simulacro</Link>
        </div>
        <nav aria-label={seesPasajes ? 'Pasajes y temas' : 'Temas'} className="mt-6 mb-4 flex flex-col gap-3">
          {seesPasajes && (
            <div className="items-baseline gap-4 sm:flex">
              <span className="block shrink-0 pb-1 font-black sm:w-40">Pasajes literarios</span>
              <div className="flex flex-wrap gap-2">
                {Object.entries(OBRAS).map(([o, name]) => (
                  <button key={o} type="button" aria-pressed={o === obra} onClick={() => setParams({ obra: o }, { replace: true })} className={tab(o === obra)}>{name}</button>
                ))}
              </div>
            </div>
          )}
          <div className="items-baseline gap-4 sm:flex">
            {seesPasajes && <span className="block shrink-0 pb-1 font-black sm:w-40">Fotos</span>}
            <div className="flex flex-wrap gap-2">
              {TEMA_IDS.map((t) => (
                <button key={t} type="button" aria-pressed={!obra && t === tema} onClick={() => setParams({ tema: t }, { replace: true })} className={tab(!obra && t === tema)}>{temas[t]?.nombre}</button>
              ))}
            </div>
          </div>
        </nav>
        {done > 0 && <p className="mb-3! font-bold">{obra ? `De este libro ya hablaste de ${done === 1 ? 'un pasaje' : `${done} pasajes`}, de ${texts.length}.` : `En este tema ya hablaste de ${done === 1 ? 'una foto' : `${done} fotos`}, de ${shown.length}.`}</p>}
        {obra ? <PasajeList pasajes={texts} mine={mine} base={base} /> : <ContactSheet fotos={shown} name={temas[tema]?.nombre} mine={mine} base={base} />}
      </>
    );
  }

  return (
    <div className="relative min-h-screen pb-20 text-left text-stone-900">
      {/* The light table the film is on. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-[#eceae3]" />
      <main className={`relative z-10 mx-auto px-4 pt-8 ${id && id !== 'examen' ? 'max-w-3xl' : id ? 'max-w-4xl' : 'max-w-5xl'}`}>
        <Link to={id ? (textExam ? `${base}?obra=marina` : list) : secret ? '/admin-oral' : '/conversaciones'} onClick={leave} className={BACK}>← {id ? (planId ? 'Volver a lo de hoy' : isPasaje(id) || textExam ? 'Volver a los pasajes' : 'Volver a las fotos') : secret ? 'Volver a las grabaciones' : 'Volver a Conversaciones'}</Link>
        {page}
        {today && hasSelfEvaluation(today) && fotos.length > 0 && <div className="mt-10"><SelfEvaluation key={today.id} activityId={today.id} ib /></div>}
      </main>
    </div>
  );
}
