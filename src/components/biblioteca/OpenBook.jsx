import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Cover from './Cover';

const STYLES = `
.book-dialog::backdrop { background: rgba(12,7,3,.8); }
.book-cover { transform-origin: 0 50%; animation: book-open .7s .15s cubic-bezier(.45,0,.2,1) both; backface-visibility: hidden; }
@keyframes book-open { from { transform: perspective(1400px) rotateY(0); } to { transform: perspective(1400px) rotateY(-178deg); visibility: hidden; } }
@media (prefers-reduced-motion: reduce) { .book-cover { display: none; } }
`;

// A book taken off the shelf. It opens on its choices: the two levels of a topic, or
// the texts of an exam. `pages`: [{ to, label, note, done }].
export default function OpenBook({ book, from, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    if (!el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="book-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
      className="book-dialog m-auto max-h-[92vh] w-[min(26rem,calc(100vw-2rem))] overflow-visible border-0 bg-transparent p-0"
    >
      <style>{STYLES}</style>
      <div className="relative">
        <div className="max-h-[92vh] overflow-y-auto rounded-r-xl rounded-l-md bg-[#fdf8ea] p-6 text-left text-stone-900 shadow-2xl" style={{ boxShadow: 'inset 18px 0 20px -16px rgba(80,50,20,.55), 0 20px 50px rgba(0,0,0,.5)' }}>
          <h2 id="book-title" className="font-serif! text-3xl! leading-tight! font-black! text-stone-900! m-0! break-words">{book.title}</h2>
          <p className="mt-1! text-lg text-stone-700">{book.note}</p>
          <ul className="m-0! mt-5! flex list-none flex-col gap-3 p-0!">
            {book.pages.map((page, i) => (
              <li key={page.to}>
                <Link to={page.to} state={{ from }} autoFocus={i === 0} className="block rounded-lg border-2 border-[#c9ac72] bg-white px-4 py-3 hover:border-[#7a2340] hover:bg-[#fff7e2]">
                  <span className="block text-lg leading-snug font-bold break-words underline decoration-[#7a2340] underline-offset-4">{page.label}</span>
                  <span className="block text-stone-700">{page.note}{page.done && <strong className="text-[#a11d2b]">{page.note ? '. ' : ''}Ya la leíste</strong>}</span>
                </Link>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => dialog.current.close()} className="mt-5 min-h-11 cursor-pointer rounded-lg px-1 font-bold text-stone-800 underline underline-offset-4 hover:text-black">Dejar el libro en su lugar</button>
        </div>
        <div aria-hidden="true" className="book-cover pointer-events-none absolute inset-0 [&>span]:aspect-auto [&>span]:h-full">
          <Cover title={book.title} shelf={book.shelf} note={book.note} big />
        </div>
      </div>
    </dialog>
  );
}
