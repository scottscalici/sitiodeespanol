import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCachedCollection } from '../../utils/firestoreCache';
import { assignmentId, assignTabu, courseOfBook, fetchTabuIndex, saveTabuSettings, sectionName, sortSets, tabuHref, wordCount } from '../../utils/tabu';

const Section = ({ set, section, course, dias, onAssign }) => {
  const [value, setValue] = useState(dias.join(', '));
  const [status, setStatus] = useState('');
  const save = async () => {
    const text = value.trim();
    const dia = text === '' ? null : Number(text);
    if (text === dias.join(', ') || (dia !== null && !Number.isInteger(dia))) return;
    setStatus('Guardando…');
    try {
      await onAssign(set.id, section.id, course, dia);
      setStatus('Guardado');
    } catch (err) {
      console.error('Error assigning Tabú:', err);
      setStatus('No se guardó');
    }
  };
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
      <Link to={tabuHref(set.id, section.id)} className="min-w-0 flex-1 basis-56 font-bold text-teal-800 underline underline-offset-4">{sectionName(section.id)} <span className="font-normal text-slate-600">({wordCount(section.n)})</span></Link>
      <label className="flex items-center gap-2 text-slate-700">
        Día
        <input value={value} onChange={(e) => setValue(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} inputMode="numeric" className="w-20 rounded-lg border border-slate-400 bg-white p-2 text-center font-bold text-slate-900" />
      </label>
      <span role="status" className="w-24 text-sm text-slate-600">{status}</span>
    </li>
  );
};

// Which Tabú chapters students can open by themselves, and the day each section is
// assigned (that is when it asks for the rubric).
export default function TabuManager() {
  const [index, setIndex] = useState(null);
  const [dias, setDias] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchTabuIndex(), getCachedCollection('conversaciones', { force: true })])
      .then(([data, conversations]) => {
        setDias(Object.fromEntries(conversations.filter((c) => c.tabu).map((c) => [c.id, [c.dias || []].flat()])));
        setIndex(data);
      })
      .catch((err) => {
        console.error('Error loading Tabú:', err);
        setError('No se pudo cargar. Actualiza la página.');
      });
  }, []);

  const change = async (next, patch) => {
    const before = index;
    setIndex(next);
    setError('');
    try {
      await saveTabuSettings(patch);
    } catch (err) {
      console.error('Error saving the Tabú settings:', err);
      setIndex(before);
      setError('No se guardó. Inténtalo otra vez.');
    }
  };
  const assign = async (setId, section, course, dia) => {
    await assignTabu(setId, section, course, dia);
    setDias((now) => ({ ...now, [assignmentId(setId, section, course)]: dia == null ? [] : [dia] }));
  };

  const sets = sortSets(index?.sets);
  return (
    <div className="mx-auto max-w-4xl p-6 text-left text-slate-900">
      <h1 className="text-3xl! font-black! text-slate-900! m-0!">Tabú: describe la palabra</h1>
      <p className="mt-2! max-w-prose">Abre un capítulo para que lo practiquen cuando quieran. Escribe un día para asignar una sección: ese día sale en Conversación con la rúbrica, aunque el capítulo esté cerrado. Para editar una tarjeta, entra en la sección.</p>
      {error && <p role="alert" className="font-bold text-rose-700">{error}</p>}
      {!index && !error && <p>Cargando…</p>}
      {index && (
        <label className="mt-4 flex items-center gap-3 rounded-xl border border-slate-300 bg-white p-4 font-bold">
          <input type="checkbox" checked={index.ayudaS4 !== false} onChange={(e) => change({ ...index, ayudaS4: e.target.checked }, { ayudaS4: e.target.checked })} className="h-5 w-5 accent-teal-700" />
          Español 4 puede tocar «Ver ayuda»
        </label>
      )}
      {[...new Set(sets.map((s) => s.textbook))].map((book) => (
        <section key={book} className="mt-8">
          <h2 className="text-2xl! font-black! text-slate-900! m-0!">{book}</h2>
          {sets.filter((s) => s.textbook === book).map((s) => {
            const course = courseOfBook(book);
            return (
              <div key={s.id} className="mt-3 rounded-xl border border-slate-300 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg! font-black! text-slate-900! m-0!">{s.chapter === 'mas' ? 'Más palabras (sin sección)' : `Capítulo ${s.chapter}`}</h3>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
                    <input type="checkbox" checked={Boolean(index.open?.[s.id])} onChange={(e) => change({ ...index, open: { ...index.open, [s.id]: e.target.checked } }, { open: { [s.id]: e.target.checked } })} className="h-5 w-5 accent-teal-700" />
                    Abierto
                  </label>
                </div>
                <ul className="m-0! list-none! divide-y divide-slate-200 p-0!">
                  {s.sections.map((x) => <Section key={x.id} set={s} section={x} course={course} dias={dias[assignmentId(s.id, x.id, course)] || []} onAssign={assign} />)}
                </ul>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
