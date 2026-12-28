import { useState } from 'react';

const PAGE = 20;

// Two columns of questions with their answers covered. Tapping a row uncovers its answer.
// Rows: { key, front, hint, back, note }. `numbered` keeps the numbers students see.
// `children` go above them, beside the buttons.
export default function Lista({ rows, numbered, page: per = PAGE, children }) {
  const [open, setOpen] = useState(() => new Set());
  const [page, setPage] = useState(0);
  const pages = Math.ceil(rows.length / per);
  const shown = rows.slice(page * per, (page + 1) * per);
  const all = shown.every((r) => open.has(r.key));
  const flip = (keys, on) => setOpen((old) => {
    const next = new Set(old);
    keys.forEach((k) => (on ? next.add(k) : next.delete(k)));
    return next;
  });
  return (
    <>
      <div className="tl-sub-row">
        {children}
        <div className="tl-tools">
          <button type="button" onClick={() => flip(shown.map((r) => r.key), !all)} className="tl-btn">{all ? 'Tapar las respuestas' : 'Ver las respuestas'}</button>
          {pages > 1 && (
            <>
              <button type="button" onClick={() => setPage(page - 1)} disabled={!page} aria-label="Anteriores" className="tl-btn">←</button>
              <span>{page + 1} de {pages}</span>
              <button type="button" onClick={() => setPage(page + 1)} disabled={page === pages - 1} aria-label="Siguientes" className="tl-btn">→</button>
            </>
          )}
        </div>
      </div>
      <ol className={`tl-qs ${per <= 10 ? 'tl-few' : ''}`} style={{ '--rows': Math.ceil(shown.length / 2) }}>
        {shown.map((r, i) => {
          const on = open.has(r.key);
          return (
            <li key={r.key}>
              <button type="button" onClick={() => flip([r.key], !on)} aria-expanded={on} className={`tl-q ${r.hint ? '' : 'tl-long'}`}>
                {numbered && <span className="tl-n">{page * per + i + 1}</span>}
                <span className="tl-front">{r.front}</span>
                {r.hint && <span className="tl-hint">{r.hint}</span>}
                <span className={`tl-back ${on ? 'tl-on' : ''}`}>{on ? r.back : <span className="sr-only">Ver la respuesta</span>}</span>
                {r.note && <span className="tl-note">{r.note}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
