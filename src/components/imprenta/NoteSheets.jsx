import { Link } from 'react-router-dom';
import useDone from '../../hooks/useDone';
import { progressOf } from '../../utils/imprenta';
import Stamp from '../shared/Stamp';
import Tray from './Tray';

const SHEET = 'relative flex h-full min-h-36 flex-col justify-between gap-3 rounded-sm p-4 text-left';

// Notes as sheets of paper: blank until their practice is done, stamped once
// printed. `notes`: [{ id, title, page }]; one without its `page` isn't written yet.
export default function NoteSheets({ notes }) {
  const { done } = useDone('imprenta');
  if (!notes.length) return <p className="text-lg">Todavía no hay notas aquí.</p>;
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[430px]:grid-cols-2 md:grid-cols-3">
      {notes.map(({ id, title, page }) => {
        const { total, count, printed } = progressOf(page, done[id]);
        const videos = (page?.blocks || []).filter((b) => b.type === 'media' && b.kind === 'video').length;
        const name = <span className="font-serif text-lg leading-tight font-black break-words">{title}</span>;
        return (
          <li key={id}>
            {page ? (
              <Link to={`/gramatica/${encodeURIComponent(id)}`} className={`${SHEET} bg-[#fdfaf0] text-stone-900 shadow-md ring-1 ring-stone-300 transition-transform hover:-translate-y-1`}>
                {name}
                <span className="flex min-h-9 flex-wrap items-center justify-between gap-2 text-sm font-semibold text-stone-700">
                  {printed ? <Stamp ink="#b91c1c" className="text-sm">Impreso</Stamp> : total > 0 && <Tray total={total} count={count} />}
                  {videos > 0 && <span>{videos === 1 ? '1 video' : `${videos} videos`}</span>}
                </span>
              </Link>
            ) : (
              <div className={`${SHEET} border-2 border-dashed border-stone-400 bg-stone-100 text-stone-600`}>
                {name}
                <span className="text-sm font-semibold">Próximamente</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
