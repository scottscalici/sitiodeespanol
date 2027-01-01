import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchPasajeKey, pasajeName } from '../../utils/oral';
import { Ring } from './ContactSheet';

const PAPER = 'bg-[#fffdf7] ring-1 ring-[#d8cfb8]';
const SERIF = { fontFamily: 'Georgia, "Times New Roman", serif' };

// What only the teacher sees: the passage in English and an answer for each question.
const Key = ({ pasaje }) => {
  const [key, setKey] = useState(null);
  useEffect(() => {
    let cancelled = false;
    fetchPasajeKey(pasaje.id)
      .then((found) => !cancelled && setKey(found))
      .catch((err) => console.error('Error loading the answers:', err));
    return () => {
      cancelled = true;
    };
  }, [pasaje.id]);
  if (!key) return null;
  return (
    <details className="mt-3 rounded-xl bg-white px-5 py-2 ring-1 ring-stone-300">
      <summary className="min-h-7 cursor-pointer py-1 font-bold">Respuestas (solo tú las ves)</summary>
      <ol className="m-0! space-y-2 py-2 pl-6!">
        {pasaje.preguntas.map(({ p }, i) => (
          <li key={p}>
            <strong>{p}</strong> {key.respuestas[i]}
          </li>
        ))}
      </ol>
      {key.ingles && <p lang="en" className="border-t border-stone-300 pt-3 whitespace-pre-line">{key.ingles}</p>}
    </details>
  );
};

// One passage, as a page of the book.
export const Pasaje = ({ pasaje, isAdmin }) => (
  <div>
    <article className={`rounded-sm px-5 py-6 text-stone-900 shadow-md sm:px-10 sm:py-9 ${PAPER}`}>
      <header className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-[#d8cfb8] pb-3">
        <h1 className="text-xl! font-black! tracking-normal! text-stone-900! m-0!">{pasajeName(pasaje)}<span className="block text-base font-normal text-stone-700">{pasaje.titulo}</span></h1>
        {pasaje.pdf && <a href={pasaje.pdf} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Abrir el PDF</a>}
      </header>
      <div className="max-w-[65ch] text-lg leading-relaxed whitespace-pre-line" style={SERIF}>{pasaje.texto}</div>
    </article>
    {isAdmin && <Key pasaje={pasaje} />}
  </div>
);

// A passage in a list: which one it is and how it starts.
export const PasajeCover = ({ pasaje, children }) => (
  <>
    <span className="block font-black">{pasajeName(pasaje)}</span>
    <span className="block text-stone-700">{pasaje.titulo}</span>
    <span className="mt-2 line-clamp-3 leading-snug" style={SERIF}>{pasaje.texto}</span>
    {children}
  </>
);

export default function PasajeList({ pasajes, mine, base, search = '' }) {
  return (
    <ul className="m-0! grid list-none! gap-4 p-0! sm:grid-cols-2 lg:grid-cols-3">
      {pasajes.map((p, i) => {
        const record = mine?.get(p.id);
        return (
          <li key={p.id} className="flex">
            <Link to={`${base}/${p.id}${search}`} className={`relative block w-full rounded-sm p-5 text-stone-900 shadow-sm hover:shadow-lg focus-visible:outline-4 focus-visible:outline-[#b42318] ${PAPER}`}>
              <PasajeCover pasaje={p}>{record && <span className="mt-3 block font-bold text-[#b42318]">{record.revision ? 'Con comentario' : 'Entregada'}</span>}</PasajeCover>
              {record && <Ring n={i} />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
