import Stamp from '../shared/Stamp';
import Awning from './Awning';

const STYLES = `
.stall-opening { transform-origin: top; animation: stall-opening .7s cubic-bezier(.3,1.3,.5,1) .15s both; }
@keyframes stall-opening { from { transform: scaleY(.12); } to { transform: none; } }
@media (prefers-reduced-motion: reduce) { .stall-opening { animation: none; } }
`;

// One real offer. `opening` unrolls the awning (only the first time this browser
// sees it); `done` stamps it, landing if the trade happened just now.
export default function Stall({ item, image, seller, tier, color, mine = false, opening = false, done = false, justDone = false, children }) {
  return (
    <li className="flex min-w-0 flex-col">
      {opening && <style>{STYLES}</style>}
      <Awning color={color} className={`relative z-10 h-11 drop-shadow-md ${opening ? 'stall-opening' : ''}`} />
      <div className={`relative mx-2 -mt-2 flex flex-1 flex-col rounded-b-lg bg-[#fffaf0] px-4 pt-6 pb-4 shadow-lg ${mine ? 'ring-4 ring-[#e0a526]' : 'ring-1 ring-[#d9c7a3]'}`}>
        <div className="flex h-24 items-center justify-center">{image && <img src={image} alt="" className={`max-h-24 max-w-[70%] object-contain ${done ? 'opacity-45' : ''}`} />}</div>
        <div aria-hidden="true" className="mt-1 h-2.5 rounded-sm bg-[#8d5a33]" />
        <h3 className="mt-3! mb-0! text-xl! font-black! leading-tight! text-stone-900! break-words">{item}</h3>
        <p className="font-semibold text-stone-600">
          {tier}
          {seller && ` · de ${seller}`}
        </p>
        <div className="mt-3 flex flex-1 flex-col justify-end gap-2 text-stone-800">{children}</div>
        {done && <Stamp ink="#15803d" landing={justDone} className="absolute left-1/2 top-16 -ml-[4.5rem]">Trato hecho</Stamp>}
      </div>
    </li>
  );
}
