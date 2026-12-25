import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Marcado from '../../components/escritura/Marcado';
import { longDate } from '../../utils/examFlights';
import { PUNTOS, TIPOS, assignEscritura, deleteEscrito, fetchAllEntregas, fetchAsignadas, fetchTareas, isRead, saveRevision, tituloDe } from '../../utils/escritura';

const H2 = 'text-2xl! font-black! text-slate-900! m-0!';
const PLAIN = 'min-h-11 rounded-lg border border-slate-400 bg-white px-4 py-2 font-bold hover:bg-slate-100';
const QUICK = ['Conjugación', 'Tiempo verbal', 'Concordancia', 'Acento', 'Ortografía', 'Orden de las palabras', 'Otra palabra', 'No se entiende', '¡Muy bien!'];

const Assign = ({ tarea, now, onChange }) => {
  const [desde, setDesde] = useState(now?.day_assigned ?? '');
  const [hasta, setHasta] = useState(now?.day_due ?? '');
  const [status, setStatus] = useState('');
  const save = async (a, b) => {
    const [from, to] = [a, b].map((v) => (String(v).trim() === '' ? null : Number(v)));
    if (from !== null && (!Number.isInteger(from) || !Number.isInteger(to) || to < from)) {
      setStatus('Pon los dos días, en orden.');
      return;
    }
    setStatus('Guardando…');
    try {
      const list = await assignEscritura(tarea, from, to);
      onChange(tarea.id, list.find((t) => t.url === `/escribir/${tarea.id}`));
      setStatus(from === null ? 'Ya no está asignada' : 'Está en las tareas de la clase');
    } catch (err) {
      console.error('Error assigning the writing task:', err);
      setStatus('No se guardó');
    }
  };
  const box = 'w-16 rounded-lg border border-slate-400 bg-white p-2 text-center font-bold';
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
      <Link to={`/escribir/${tarea.id}`} className="min-w-0 flex-1 basis-56 font-bold text-teal-800 underline underline-offset-4">{tituloDe(tarea)}</Link>
      <label className="flex items-center gap-2">Del día<input value={desde} onChange={(e) => setDesde(e.target.value)} inputMode="numeric" className={box} /></label>
      <label className="flex items-center gap-2">al día<input value={hasta} onChange={(e) => setHasta(e.target.value)} inputMode="numeric" className={box} /></label>
      <button type="button" onClick={() => save(desde, hasta)} className={PLAIN}>Asignar</button>
      {now && <button type="button" onClick={() => { setDesde(''); setHasta(''); save('', ''); }} className="min-h-11 font-bold underline underline-offset-4">Quitar</button>}
      <span role="status" className="basis-full text-sm text-slate-600 sm:basis-52">{status}</span>
    </li>
  );
};

const Escrito = ({ record, tarea, onChange, onRemove }) => {
  const { entrega, revision } = record;
  const fresh = isRead(record) ? revision : null; // notes on an older version point to sentences that changed
  const [notas, setNotas] = useState(fresh?.notas || []);
  const [comentario, setComentario] = useState(fresh?.comentario || '');
  const [puntos, setPuntos] = useState(fresh?.puntos || {});
  const [picked, setPicked] = useState(null); // { i, frase, nota }
  const [status, setStatus] = useState('');

  const pick = (i, frase) => setPicked({ i, frase, nota: notas.find((n) => n.i === i)?.nota || '' });
  const keep = (nota) => {
    const text = nota.trim();
    setNotas([...notas.filter((n) => n.i !== picked.i), ...(text ? [{ i: picked.i, frase: picked.frase, nota: text }] : [])].sort((a, b) => a.i - b.i));
    setPicked(null);
    setStatus('Falta guardar.');
  };
  const save = async () => {
    setStatus('Guardando…');
    try {
      const all = picked?.nota.trim() ? [...notas.filter((n) => n.i !== picked.i), { ...picked, nota: picked.nota.trim() }].sort((a, b) => a.i - b.i) : notas;
      const next = await saveRevision(record, { notas: all, comentario: comentario.trim(), puntos });
      setNotas(all);
      setPicked(null);
      setStatus('Guardado. El estudiante ya puede verlo.');
      onChange({ ...record, revision: next });
    } catch (err) {
      console.error('Error saving the review:', err);
      setStatus('No se guardó. Inténtalo otra vez.');
    }
  };
  const remove = async () => {
    if (!window.confirm(`¿Borrar el texto de ${record.nombre}? No se puede recuperar.`)) return;
    try {
      await deleteEscrito(record);
      onRemove();
    } catch (err) {
      console.error('Error deleting the text:', err);
      setStatus('No se borró. Inténtalo otra vez.');
    }
  };
  return (
    <div className="mt-3 border-t border-slate-200 pt-4">
      {tarea && <p className="m-0! max-w-3xl text-slate-700">{tarea.situacion}</p>}
      {revision && !fresh && <p className="mt-2! font-bold text-amber-800">Lo cambió después de tu comentario: «{revision.comentario || `${revision.notas?.length || 0} notas`}»</p>}
      <p className="mt-3! font-bold">Toca una frase para dejarle una nota.</p>
      <div className="mt-2 rounded-lg bg-[#fffdf6] p-5 ring-1 ring-slate-200"><Marcado texto={entrega.texto} notas={notas} picked={picked?.i} onPick={pick} /></div>
      {picked && (
        <div className="mt-3 rounded-lg border-2 border-[#a3231b] p-4">
          <p className="m-0! italic">«{picked.frase}»</p>
          <div className="mt-2 flex flex-wrap gap-2">{QUICK.map((q) => <button key={q} type="button" onClick={() => setPicked({ ...picked, nota: [picked.nota.trim(), q].filter(Boolean).join('. ') })} className={PLAIN}>{q}</button>)}</div>
          <label className="mt-2 block font-bold">Nota
            <input autoFocus value={picked.nota} onChange={(e) => setPicked({ ...picked, nota: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && keep(picked.nota)} className="mt-1 block w-full rounded-lg border border-slate-400 p-3 font-normal" />
          </label>
          <div className="mt-2 flex flex-wrap gap-3">
            <button type="button" onClick={() => keep(picked.nota)} className="min-h-11 rounded-lg bg-slate-900 px-4 font-bold text-white">Poner la nota</button>
            <button type="button" onClick={() => keep('')} className="min-h-11 font-bold underline underline-offset-4">Quitarla</button>
          </div>
        </div>
      )}
      {notas.length > 0 && <ol className="mt-3 mb-0 list-decimal pl-6">{notas.map((n) => <li key={n.i}>{n.nota}</li>)}</ol>}
      {record.curso === 's4' && (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
          {PUNTOS.map((p) => (
            <label key={p.id} title={p.que} className="flex items-center gap-2 font-bold">{p.nombre}
              <select value={puntos[p.id] ?? ''} onChange={(e) => { const rest = { ...puntos }; delete rest[p.id]; setPuntos(e.target.value === '' ? rest : { ...rest, [p.id]: Number(e.target.value) }); setStatus('Falta guardar.'); }} className="min-h-11 rounded-lg border border-slate-400 bg-white px-2">
                <option value="">–</option>{Array.from({ length: p.max + 1 }, (_, n) => <option key={n} value={n}>{n} de {p.max}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      <label className="mt-4 block font-bold">Comentario
        <textarea value={comentario} onChange={(e) => { setComentario(e.target.value); setStatus('Falta guardar.'); }} rows={3} className="mt-1 block w-full rounded-lg border border-slate-400 bg-white p-3 font-normal" />
      </label>
      {entrega.revisado?.length > 0 && <details className="mt-2"><summary className="cursor-pointer py-1 font-bold">Lo que marcó antes de entregar ({entrega.revisado.length})</summary><ul className="m-0 list-disc pl-6">{entrega.revisado.map((r) => <li key={r}>{r}</li>)}</ul></details>}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-teal-800 px-5 py-2 font-black text-white hover:bg-teal-900">Guardar y devolver</button>
        <span role="status" className="font-bold">{status}</span>
        <button type="button" onClick={remove} className="ml-auto min-h-11 text-red-800 underline underline-offset-4">Borrar</button>
      </div>
    </div>
  );
};

const Row = ({ record, tarea, ...rest }) => {
  const [open, setOpen] = useState(false);
  const { entrega } = record;
  const facts = [entrega.tipo && TIPOS[entrega.tipo].nombre, `${entrega.palabras} palabras`, entrega.examen && 'simulacro', entrega.pegados > 0 && `pegó un texto largo ${entrega.pegados} ${entrega.pegados === 1 ? 'vez' : 'veces'}`].filter(Boolean);
  return (
    <li className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="block w-full cursor-pointer text-left">
        <span className="block text-lg font-black">{record.nombre}: <span className="underline underline-offset-4">{tarea ? tituloDe(tarea) : record.tarea}</span></span>
        <span className={entrega.pegados > 0 ? 'text-amber-800' : 'text-slate-600'}>{longDate(entrega.fecha.slice(0, 10))}. {facts.join(', ')}.</span>
      </button>
      {open && <Escrito record={record} tarea={tarea} {...rest} />}
    </li>
  );
};

export default function EscritosManager() {
  const [tareas, setTareas] = useState(null);
  const [asignadas, setAsignadas] = useState(new Map());
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([fetchTareas(), fetchAllEntregas(), fetchAsignadas()])
      .then(([t, r, a]) => {
        setTareas(t);
        setRecords(r);
        setAsignadas(a);
      })
      .catch((err) => {
        console.error('Error loading the texts:', err);
        setError('No se pudieron cargar los textos.');
      });
  }, []);
  const key = (r) => `${r.uid}_${r.tarea}`;
  const byId = new Map((tareas || []).map((t) => [t.id, t]));
  const list = (items) => (
    <ul className="m-0 mt-3 list-none space-y-3 p-0">
      {items.map((r) => (
        <Row key={key(r)} record={r} tarea={byId.get(r.tarea)} onChange={(next) => setRecords((all) => all.map((x) => (key(x) === key(next) ? next : x)))} onRemove={() => setRecords((all) => all.filter((x) => x !== r))} />
      ))}
    </ul>
  );
  // A text just read stays where it is until the page is opened again, so the list doesn't jump.
  const [readFirst, setReadFirst] = useState(null);
  if (records && !readFirst) setReadFirst(new Set(records.filter(isRead).map(key)));
  const waiting = (records || []).filter((r) => !readFirst?.has(key(r)));
  const read = (records || []).filter((r) => readFirst?.has(key(r)));

  return (
    <div className="min-h-screen bg-slate-100 pb-20 text-left text-slate-900">
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <Link to="/" className="inline-block py-2 font-bold hover:underline">← Volver</Link>
        <h1 className="text-3xl! font-black! text-slate-900! m-0!">Escribir</h1>
        <p className="mt-1! max-w-3xl text-lg">Lo que entregan tus estudiantes en <Link to="/escribir" className="font-bold underline underline-offset-4">la página de escribir</Link>. No cuenta para la nota.</p>
        {error && <p role="alert" className="mt-3! font-bold text-red-800">{error}</p>}
        <section className="mt-6">
          <h2 className={H2}>Por leer{records ? ` (${waiting.length})` : ''}</h2>
          {records && !waiting.length ? <p className="mt-2!">Nada por ahora.</p> : list(waiting)}
        </section>
        {read.length > 0 && <details className="mt-8"><summary className="cursor-pointer text-2xl font-black">Ya leídos ({read.length})</summary>{list(read)}</details>}
        {tareas && (
          <section className="mt-10">
            <h2 className={H2}>Asignar</h2>
            <p className="mt-1! max-w-3xl">Aparece en la nota de tareas de la clase, con el enlace. Sin asignar, igual la pueden abrir desde «De otros días».</p>
            {[['s2', 'Español II'], ['s4', 'Español 4']].map(([c, name]) => (
              <details key={c} className="mt-3 rounded-xl bg-white p-4 ring-1 ring-slate-200" open={c === 's2'}>
                <summary className="cursor-pointer text-xl font-black">{name}</summary>
                <ul className="m-0 mt-2 list-none divide-y divide-slate-200 p-0">
                  {tareas.filter((t) => t.curso === c).map((t) => <Assign key={t.id} tarea={t} now={asignadas.get(t.id)} onChange={(id, task) => setAsignadas((m) => { const n = new Map(m); if (task) n.set(id, task); else n.delete(id); return n; })} />)}
                </ul>
              </details>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
