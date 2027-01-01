import { useEffect, useState } from 'react';
import { TRAMOS, loadFoto } from '../../utils/oral';
import { MAIN, SECOND } from './estilo';
import Foto from './Foto';
import { Pasaje } from './Pasajes';

// What practicing with one photo (Studio) and the practice exam (Simulacro) share.

// The photo, or the passage, with its name.
export const Estimulo = ({ foto, tema, number, hint, isAdmin }) =>
  foto.texto ? (
    <Pasaje pasaje={foto} isAdmin={isAdmin} />
  ) : (
    <figure className="m-0 overflow-hidden rounded-2xl bg-[#14110f] p-2 sm:p-3">
      <Foto foto={foto} className="mx-auto h-auto max-h-[70vh] w-auto max-w-full rounded-md" />
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 px-1 pt-2 font-bold text-[#f0a63c]">
        <span>{tema?.nombre}{number ? `, foto ${number}` : ''}{foto.titulo ? `: ${foto.titulo}` : ''}</span>
        {hint && (
          <details className="text-white">
            <summary className="cursor-pointer py-1">¿Qué se ve?</summary>
            <span className="font-normal">{foto.descripcion}.</span>
          </details>
        )}
      </figcaption>
      {foto.credito && <p className="m-0! px-1 pt-1 text-xs text-stone-300">Foto: <a href={foto.fuente} target="_blank" rel="noopener noreferrer" className="underline">{foto.credito}</a></p>}
    </figure>
  );

// The words that came with the class's own topic cards.
export const Ayuda = ({ foto }) => {
  const [lists, setLists] = useState([]);
  useEffect(() => {
    let cancelled = false;
    loadFoto(foto)
      .then(({ ayuda = [] }) => !cancelled && setLists(ayuda))
      .catch((err) => console.error('Error loading the vocabulary:', err));
    return () => {
      cancelled = true;
    };
  }, [foto]);
  return (
    <details className="mt-5 rounded-lg bg-stone-100 px-4 py-2 text-lg">
      <summary className="min-h-7 cursor-pointer font-bold">Ver ayuda: vocabulario</summary>
      <dl className="m-0! mt-2! grid gap-x-8 gap-y-3 pb-2 sm:grid-cols-2">
        {lists.map(({ titulo, items }) => (
          <div key={titulo}>
            <dt className="font-bold">{titulo}</dt>
            <dd className="m-0! leading-relaxed">{items.join(', ')}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
};

export const Notes = ({ value, onChange }) => (
  <label className="mt-4 block font-bold">
    Tus notas (hasta 10 líneas)
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value.split('\n').slice(0, 10).join('\n'))}
      rows={value.split('\n').length > 5 ? 10 : 5}
      className="mt-1 block w-full rounded-lg border border-stone-400 bg-white p-3 text-lg font-normal text-stone-900"
      placeholder="Palabras clave, no oraciones completas"
    />
  </label>
);

export const Questions = ({ list, exam }) => {
  const [at, setAt] = useState(0);
  const [easy, setEasy] = useState(false);
  const question = list[at % list.length];
  return (
    <div className="mt-4">
      <p aria-live="polite" className="m-0! min-h-20 text-xl leading-relaxed font-bold">{easy ? question.f : question.p}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        {question.f && <button type="button" className={SECOND} onClick={() => setEasy(!easy)}>{easy ? 'Ver la pregunta original' : exam ? 'No entiendo: ¿la repite más fácil?' : 'Una más fácil'}</button>}
        <button type="button" className={SECOND} onClick={() => { setEasy(false); setAt(at + 1); }}>Siguiente pregunta</button>
      </div>
    </div>
  );
};

// Handing in, and how it went. `entrega` comes from useEntrega.
export const Entregar = ({ entrega, empty, children }) => {
  const { uid, good, pending, status, send } = entrega;
  if (!uid) return <p className="m-0! text-lg font-bold">Entra con tu cuenta para entregar tu grabación.</p>;
  const ready = new Intl.ListFormat('es').format(TRAMOS.filter((t) => good[t.id]).map((t) => t.nombre.toLowerCase()));
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {status !== 'saved' && <button type="button" onClick={send} disabled={!pending || status === 'saving'} className={MAIN}>{status === 'saving' ? 'Entregando…' : 'Entregar mi grabación'}</button>}
        <p role="status" className="m-0! text-lg font-bold">
          {status === 'error'
            ? 'No se guardó. Tu grabación sigue aquí: revisa tu conexión e inténtalo otra vez.'
            : status === 'saved'
              ? '✓ Entregada. Tu profe ya puede escucharla.'
              : pending
                ? `Listo para entregar: ${ready}.`
                : empty}
        </p>
      </div>
      <p className="mt-3! mb-0! text-stone-700">Solo tu profe y tú pueden escucharla.</p>
      {status === 'saved' && children}
    </>
  );
};
