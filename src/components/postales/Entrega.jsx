import { Link } from 'react-router-dom';
import { pictureOf } from '../../utils/bundles';

const STYLES = `
.sello { animation: sello .35s cubic-bezier(.5,0,.9,.4) both; }
@keyframes sello { from { transform: rotate(-20deg) scale(2); opacity: 0; } 80% { transform: rotate(-7deg) scale(.94); opacity: 1; } to { transform: rotate(-7deg); } }
@media (prefers-reduced-motion: reduce) { .sello { animation: none; } }
`;

// The ten letters, stamped one after another: delivered, or sent back with the right answer.
export default function Entrega({ letters, answers }) {
  return (
    <ol className="m-0 list-none space-y-3 p-0">
      <style>{STYLES}</style>
      {letters.map((letter, i) => {
        const right = answers[i] === letter.answer;
        return (
          <li key={letter.item.id} className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 rounded-lg bg-[#fdfbf5] p-3 text-stone-900 shadow-lg sm:grid-cols-[auto_1fr_auto]">
            <img src={pictureOf(letter.item)} alt="" className="h-16 w-24 rounded-sm object-cover object-[50%_20%]" />
            <div className="row-span-2 min-w-0 self-center sm:row-span-1">
              <p className="leading-snug text-stone-700">{letter.ask} {letter.word || (letter.kind === 'pais' && letter.title)}</p>
              <p className="text-lg font-black leading-snug">{letter.answer}</p>
              {!right && (
                <p className="text-stone-600">
                  {answers[i] ? <>Tu respuesta: {answers[i]}. </> : 'Se acabó el tiempo. '}
                  <Link to={`/postales?postal=${letter.item.id}`} className="inline-flex min-h-11 items-center font-bold text-[#1e3a8a] underline underline-offset-4">Leer la postal</Link>
                </p>
              )}
            </div>
            <span
              className={`sello justify-self-center rounded border-2 px-1.5 py-1 text-sm font-black ${right ? 'border-[#166534] text-[#166534]' : 'border-[#b91c1c] text-[#b91c1c]'}`}
              style={{ transform: 'rotate(-7deg)', animationDelay: `${0.3 + i * 0.22}s` }}
            >
              {right ? 'ENTREGADA' : 'DEVUELTA'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
