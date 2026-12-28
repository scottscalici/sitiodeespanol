import { useEffect, useRef } from 'react';
import { pictureOf } from '../../utils/bundles';

const STYLES = `
.carta { animation: carta-llega .35s cubic-bezier(.2,.8,.3,1) both; }
.carta[data-sent="true"] { animation: carta-sale .4s cubic-bezier(.6,0,.9,.5) both; }
.buzon-carta { transform: translateY(-130%); }
.buzon[data-picked="true"] .buzon-carta { transform: none; transition: transform .3s cubic-bezier(.3,.6,.4,1) .1s; }
.franja { transition: transform 1s linear; }
@keyframes carta-llega { from { transform: translateX(60px) rotate(2deg); opacity: 0; } }
@keyframes carta-sale { to { transform: translateY(90px) scale(.6); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .carta, .carta[data-sent="true"] { animation: none; } .buzon-carta, .franja { transition: none !important; } }
`;
export const AIRMAIL = 'repeating-linear-gradient(115deg, #b91c1c 0 16px, #fdfbf5 16px 26px, #1e3a8a 26px 42px, #fdfbf5 42px 52px)';

// One letter to deliver: its question on the envelope, and four mailboxes to choose from.
// Nothing says yet whether it was the right one; that comes with all ten, at the end.
export default function Buzones({ letter, number, total, left, seconds, sent, onPick }) {
  const question = useRef(null);
  useEffect(() => question.current?.focus({ preventScroll: true }), [letter]);

  useEffect(() => {
    const onKey = (e) => {
      const option = letter.options[Number(e.key) - 1];
      if (option && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) onPick(option);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [letter, onPick]);

  return (
    <div>
      <style>{STYLES}</style>
      <div className="mb-3 flex items-baseline justify-between text-lg font-bold">
        <span>Carta {number} de {total}</span>
        <span className={`tabular-nums ${left <= 5 ? 'text-amber-200' : ''}`}><span className="sr-only">Quedan </span>{left} s</span>
      </div>
      <div key={letter.item.id} data-sent={Boolean(sent)} className="carta overflow-hidden rounded-lg bg-[#fdfbf5] text-stone-900 shadow-xl">
        <div aria-hidden="true" className="h-3 bg-stone-200">
          <div className="franja h-full origin-left" style={{ background: AIRMAIL, transform: `scaleX(${left / seconds})` }} />
        </div>
        <div className="grid sm:grid-cols-[2fr_3fr]">
          <img src={pictureOf(letter.item)} alt="" className="h-40 w-full object-cover object-[50%_20%] sm:h-60" />
          <div className="flex min-h-32 flex-col justify-center p-5 sm:p-7">
            <h2 ref={question} tabIndex={-1} className="m-0! text-xl! font-black! leading-snug! text-stone-900! outline-none sm:text-2xl!">{letter.ask}</h2>
            {letter.kind === 'pais' && <p className="mt-2! text-xl text-stone-700">{letter.title}</p>}
            {letter.word && <p className="mt-2! text-3xl font-black text-[#1e3a8a]">{letter.word}</p>}
          </div>
        </div>
      </div>
      <ul className="m-0 mt-5 grid list-none gap-3 rounded-lg bg-[#7a5232] p-3 shadow-xl sm:grid-cols-2">
        {letter.options.map((option, i) => (
          <li key={option}>
            <button
              type="button"
              onClick={() => onPick(option)}
              data-picked={sent?.option === option}
              className="buzon flex h-full min-h-16 w-full items-stretch gap-3 rounded bg-[#1f1209] p-2 text-left outline-offset-2 outline-white hover:bg-[#33200f] focus-visible:outline-3"
            >
              <span aria-hidden="true" className="relative block w-14 shrink-0 overflow-hidden rounded-sm bg-black/50">
                <svg viewBox="0 0 56 40" className="buzon-carta absolute inset-x-0 bottom-1 w-full">
                  <rect x="5" y="5" width="46" height="32" rx="2" fill="#fdfbf5" />
                  <path d="M5 7l23 17L51 7" fill="none" stroke="#b91c1c" strokeWidth="2" />
                </svg>
              </span>
              <span className="flex min-w-0 flex-1 items-center rounded-sm bg-[#ecd9ac] px-3 py-2 text-lg font-bold leading-tight text-stone-900">
                <span className="mr-3 hidden text-stone-600 sm:inline">{i + 1}</span>{option}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
