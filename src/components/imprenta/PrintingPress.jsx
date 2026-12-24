import Stamp from '../shared/Stamp';
import TypeLine from './TypeLine';

const STYLES = `
.type-setting { animation: type-setting .45s cubic-bezier(.3,1.3,.5,1) both; }
.press-plate { transform: translateY(-101%); }
.press-plate-down { animation: press-plate 1.7s ease-in-out both; }
.press-lead { animation: press-lead 1.7s steps(1) both; }
.press-sheet { animation: press-sheet 1.7s steps(1) both; }
@keyframes type-setting { from { transform: translateY(-22px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes press-plate { 0% { transform: translateY(-101%); } 38%, 58% { transform: none; } 100% { transform: translateY(-101%); } }
@keyframes press-lead { 0% { opacity: 1; } 48%, 100% { opacity: 0; } }
@keyframes press-sheet { 0% { opacity: 0; } 48%, 100% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .type-setting, .press-plate-down { animation: none; } .press-lead { animation: none; opacity: 0; } .press-sheet { animation: none; } }
`;

// The bar, screw and handle on top of the press.
const Beam = () => (
  <svg aria-hidden="true" viewBox="0 0 300 74" className="block w-full">
    <path d="M10 30h280v44H270V52H30v22H10Z" fill="#6d4526" />
    <path d="M10 30h280v7H10Z" fill="#94643a" />
    <rect x="136" y="22" width="28" height="52" fill="#70787f" />
    {[28, 38, 48, 58, 68].map((y) => <path key={y} d={`M136 ${y}l28-5`} stroke="#464d53" strokeWidth="3" />)}
    <path d="M60 14h180" stroke="#8b939a" strokeWidth="7" strokeLinecap="round" />
    <circle cx="60" cy="14" r="10" fill="#4c2b15" /><circle cx="240" cy="14" r="10" fill="#4c2b15" />
    <rect x="130" y="6" width="40" height="18" rx="4" fill="#555c63" />
  </svg>
);

// A note's press. `lines` is its whole practice; `set` holds the indexes already
// done, `justSet` the one that was just finished. When every line is in, the plate
// comes down (`pressing`, only that once) and leaves the printed sheet.
export default function PrintingPress({ title, lines, set, justSet, printed, pressing }) {
  const lead = (
    <ol className="m-0 list-none space-y-1.5 p-3">
      {lines.map((line) => (
        <li key={line.index} className="min-h-8 rounded-sm bg-[#4a3220] px-1.5 py-1 shadow-inner">
          {set.has(line.index) && <TypeLine text={line.text} setting={line.index === justSet} />}
        </li>
      ))}
    </ol>
  );
  return (
    <section aria-label="La imprenta" className="text-white">
      <style>{STYLES}</style>
      <Beam />
      <div className="relative mx-[3%] overflow-hidden border-x-[10px] border-b-[14px] border-[#6d4526] bg-[#5f412a]">
        {!printed && lead}
        {printed && (
          <>
            {pressing && <div className="press-lead absolute inset-0">{lead}</div>}
            <div className={`relative m-3 bg-[#fdfaf0] px-4 pt-4 pb-20 font-serif text-stone-900 ${pressing ? 'press-sheet' : ''}`}>
              <p className="border-b-2 border-stone-900 pb-1.5 text-lg font-black leading-tight break-words">{title}</p>
              <ul className="m-0 list-none space-y-1 p-0 pt-2.5">
                {lines.map((line) => <li key={line.index} className="leading-snug break-words">{line.text}</li>)}
              </ul>
            </div>
            <Stamp ink="#b91c1c" landing={pressing} className="absolute bottom-8 right-6 text-xl [animation-delay:1.7s]!">Impreso</Stamp>
          </>
        )}
        {pressing && <div aria-hidden="true" className="press-plate-down absolute inset-0 border-b-8 border-[#3f464c] bg-gradient-to-b from-[#6b737a] to-[#9aa3aa]" />}
      </div>
      <p className="px-3 pt-3 text-center text-lg font-bold text-amber-100" role="status">
        {printed ? 'Tu página está impresa' : `${set.size} de ${lines.length} líneas listas`}
      </p>
    </section>
  );
}
