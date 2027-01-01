import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Foto from '../../components/oral/Foto';
import PlanDia from '../../components/oral/PlanDia';
import { SavedSound } from '../../components/oral/Sound';
import rubric from '../../data/oralRubric.json';
import { longDate } from '../../utils/examFlights';
import { getCachedCollection } from '../../utils/firestoreCache';
import { TEMA_IDS, TRAMOS, aspectsOf, assignOral, clock, criteriosFor, deleteRecording, fetchAllRecordings, fetchOral, fetchPasajes, isPasaje, isPlan, isReviewed, loadSound, oralAssignmentId, pasajeName, pointsFor, saveReview } from '../../utils/oral';

const H2 = 'text-2xl! font-black! text-slate-900! m-0!';
const PLAIN = 'min-h-11 rounded-lg border border-slate-400 bg-white px-4 py-2 font-bold hover:bg-slate-100';

// The IB rubric. Tapping a level writes its comment; the text can be changed before saving.
const Rubric = ({ record, ibLevel, onSaved }) => {
  const [nivel, setNivel] = useState(record.revision?.nivel || (ibLevel === 'hl' || isPasaje(record.foto) ? 'ns' : 'nm'));
  const [niveles, setNiveles] = useState(record.revision?.niveles || {});
  const [comentario, setComentario] = useState(record.revision?.comentario || '');
  const [status, setStatus] = useState('');
  const criterios = criteriosFor(record.foto);
  const total = criterios.reduce((sum, c) => sum + (pointsFor(c, niveles) || 0), 0);

  const pick = (criterio, aspect, level) => {
    const before = aspect.niveles.find((l) => l.nivel === niveles[criterio]?.[aspect.id]);
    const again = before?.nivel === level.nivel;
    const rest = { ...niveles[criterio] };
    delete rest[aspect.id];
    setNiveles({ ...niveles, [criterio]: again ? rest : { ...rest, [aspect.id]: level.nivel } });
    setComentario((text) => {
      const without = before ? text.replace(before.es, '').replace(/\n{2,}/g, '\n').trim() : text.trim();
      return again ? without : [without, level.es].filter(Boolean).join('\n');
    });
    setStatus('');
  };
  const save = async () => {
    setStatus('Guardando…');
    try {
      onSaved(await saveReview(record, { nivel, niveles, comentario: comentario.trim() }));
      setStatus('Guardado. El estudiante ya puede verlo.');
    } catch (err) {
      console.error('Error saving the review:', err);
      setStatus('No se guardó. Inténtalo otra vez.');
    }
  };
  return (
    <div className="mt-4 border-t border-slate-300 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        {[['nm', 'Nivel Medio'], ['ns', 'Nivel Superior']].map(([id, name]) => (
          <button key={id} type="button" aria-pressed={nivel === id} onClick={() => setNivel(id)} className={`min-h-11 rounded-lg px-4 font-bold ${nivel === id ? 'bg-slate-900 text-white' : 'border border-slate-400 bg-white'}`}>{name}</button>
        ))}
        <p className="m-0! ml-auto! text-xl font-black tabular-nums">{total} de 30</p>
      </div>
      {criterios.map((c) => (
        <details key={c.id} className="mt-3 rounded-lg border border-slate-300 bg-slate-50 p-3">
          <summary className="cursor-pointer font-black">{c.nombre} <span className="font-normal tabular-nums">({pointsFor(c, niveles) ?? '–'} de {c.max})</span></summary>
          {aspectsOf(rubric, c.id, nivel, record.foto).map((a) => (
            <fieldset key={a.id} className="m-0 mt-3 border-0 p-0">
              <legend className="p-0 font-bold">{a.nombre}</legend>
              <div className="mt-1 flex flex-col gap-1">
                {a.niveles.map((l) => {
                  const on = niveles[c.id]?.[a.id] === l.nivel;
                  return (
                    <button key={l.nivel} type="button" aria-pressed={on} onClick={() => pick(c.id, a, l)} className={`min-h-11 rounded-md px-3 py-2 text-left ${on ? 'bg-teal-800 text-white' : 'bg-white ring-1 ring-slate-300 hover:bg-teal-50'}`}>
                      <strong>{l.nivel}.</strong> <span lang="en">{l.en}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </details>
      ))}
      <label className="mt-4 block font-bold">
        Comentario para el estudiante
        <textarea value={comentario} onChange={(e) => { setComentario(e.target.value); setStatus(''); }} rows={5} className="mt-1 block w-full rounded-lg border border-slate-400 bg-white p-3 font-normal" />
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-teal-800 px-5 py-2 font-black text-white hover:bg-teal-900">Guardar</button>
        <span role="status" className="font-bold">{status}</span>
      </div>
    </div>
  );
};

const Recording = ({ record, ibLevel, foto, tema, temas, pasaje, onChange, onRemove }) => {
  const [open, setOpen] = useState(false);
  const remove = async () => {
    if (!window.confirm(`¿Borrar la grabación de ${record.nombre}? No se puede recuperar.`)) return;
    try {
      await deleteRecording(record);
      onRemove();
    } catch (err) {
      console.error('Error deleting the recording:', err);
      window.alert('No se borró. Inténtalo otra vez.');
    }
  };
  return (
    <li className="rounded-xl border border-slate-300 bg-white p-4">
      <div className="flex flex-wrap items-start gap-4">
        {foto && <Foto small foto={foto} className="h-auto w-40 rounded-md" />}
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-lg! font-black! text-slate-900! m-0!">{record.nombre}</h3>
          <p className="m-0! text-slate-700">
            {pasaje ? <Link to={`/oral/${pasaje.id}`} className="font-bold text-teal-800 underline underline-offset-4">{pasajeName(pasaje)}</Link> : tema?.nombre}. {longDate(new Date(record.submittedAt).toLocaleDateString('en-CA'))}{record.examen && '. Simulacro'}
          </p>
          <div className="mt-3 flex flex-col items-start gap-2">
            {TRAMOS.filter((t) => record.tramos[t.id]).map((t) => (
              <div key={t.id} className="w-full"><SavedSound key={record.submittedAt} load={() => loadSound(record, t.id)} label={`${t.nombre} de ${record.nombre}`}>▶ {t.nombre}{record.tramos[t.id].tema && `: ${temas[record.tramos[t.id].tema]?.nombre}`} ({clock(record.tramos[t.id].segundos)})</SavedSound></div>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={PLAIN}>{open ? 'Cerrar' : record.revision ? 'Ver comentario' : 'Comentar'}</button>
          <button type="button" onClick={remove} className={PLAIN}>Borrar</button>
        </div>
      </div>
      {open && <Rubric record={record} ibLevel={ibLevel} onSaved={(revision) => onChange({ ...record, revision })} />}
    </li>
  );
};

const Assign = ({ tema, nombre, dia }) => {
  const [value, setValue] = useState(dia ?? '');
  const [status, setStatus] = useState('');
  const save = async () => {
    const text = String(value).trim();
    const next = text === '' ? null : Number(text);
    if (text === String(dia ?? '') && !status) return;
    if (next !== null && !Number.isInteger(next)) return;
    setStatus('Guardando…');
    try {
      await assignOral(tema, nombre, next);
      setStatus('Guardado');
    } catch (err) {
      console.error('Error assigning the oral:', err);
      setStatus('No se guardó');
    }
  };
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
      <Link to={`/oral?tema=${tema}`} className="min-w-0 flex-1 basis-56 font-bold text-teal-800 underline underline-offset-4">{nombre}</Link>
      <label className="flex items-center gap-2">
        Día
        <input value={value} onChange={(e) => setValue(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} inputMode="numeric" className="w-20 rounded-lg border border-slate-400 bg-white p-2 text-center font-bold" />
      </label>
      <span role="status" className="w-24 text-sm text-slate-600">{status}</span>
    </li>
  );
};

// The recordings, the ones nobody has answered first, what each day uses and the exam's photos.
export default function OralManager() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([fetchOral(), fetchPasajes(), fetchAllRecordings(), getCachedCollection('conversaciones', { force: true }), getCachedCollection('users')])
      .then(([oral, pasajes, records, conversations, users]) => setData({ ...oral, pasajes: new Map(pasajes.map((p) => [p.id, p])), plans: conversations.filter(isPlan), levels: new Map(users.map((u) => [u.id, u.ibLevel])), records: records.sort((a, b) => isReviewed(a) - isReviewed(b)), dias: Object.fromEntries(conversations.filter((c) => c.oral).map((c) => [c.id, [c.dias || []].flat()[0]])) }))
      .catch((err) => {
        console.error('Error loading the recordings:', err);
        setError('No se pudo cargar. Actualiza la página.');
      });
  }, []);
  const list = data?.records || [];
  const waiting = list.filter((r) => !isReviewed(r)).length;
  const fotos = new Map((data?.fotos || []).map((f) => [f.id, f]));

  return (
    <div className="mx-auto w-full max-w-4xl p-6 text-left text-slate-900">
      <h1 className="text-3xl! font-black! text-slate-900! m-0!">Oral: grabaciones y fotos</h1>
      {error && <p role="alert" className="font-bold text-rose-700">{error}</p>}
      {!data && !error && <p>Cargando…</p>}
      {data && (
        <>
          <section className="mt-6">
            <h2 className={H2}>Grabaciones</h2>
            <p className="mt-1!">{list.length === 0 ? 'Todavía no hay ninguna.' : waiting === 0 ? 'Ya comentaste todas.' : `${waiting === 1 ? 'Falta 1' : `Faltan ${waiting}`} por comentar.`}</p>
            <ul className="m-0! flex list-none! flex-col gap-3 p-0!">
              {list.map((r) => {
                const foto = fotos.get(r.foto);
                const key = `${r.uid}_${r.foto}`;
                const change = (next) => setData((d) => ({ ...d, records: d.records.flatMap((x) => (`${x.uid}_${x.foto}` === key ? next : [x])) }));
                return <Recording key={key} record={r} ibLevel={data.levels.get(r.uid)} foto={foto} tema={data.temas[foto?.tema]} temas={data.temas} pasaje={data.pasajes.get(r.foto)} onChange={(n) => change([n])} onRemove={() => change([])} />;
              })}
            </ul>
          </section>
          <section className="mt-10">
            <h2 className={H2}>Elegir fotos y pasajes para un día</h2>
            <p className="mt-1! max-w-prose">Marca exactamente lo que van a usar. Sale en Conversación ese día, con la autoevaluación. Los pasajes solo los ve Nivel Superior.</p>
            <PlanDia temas={data.temas} fotos={data.fotos} plans={data.plans} onChange={(plans) => setData((d) => ({ ...d, plans }))} />
          </section>
          <section className="mt-10">
            <h2 className={H2}>Asignar un tema completo</h2>
            <p className="mt-1! max-w-prose">Escribe un día para que salga en Conversación con Español 4. Son las fotos de práctica, y los estudiantes pueden usar todos los temas cuando quieran.</p>
            <ul className="m-0! list-none! divide-y divide-slate-200 rounded-xl border border-slate-300 bg-white px-4! py-2!">
              {TEMA_IDS.map((t) => <Assign key={t} tema={t} nombre={data.temas[t]?.nombre} dia={data.dias[oralAssignmentId(t)]} />)}
            </ul>
          </section>
          <section className="mt-10">
            <h2 className={H2}>Fotos del examen de verdad</h2>
            <p className="mt-1! max-w-prose">Solo tú puedes ver estas fotos y sus preguntas.</p>
            <Link to="/admin-oral/fotos" className="font-bold text-teal-800 underline underline-offset-4">Ver las fotos del examen</Link>
          </section>
        </>
      )}
    </div>
  );
}
