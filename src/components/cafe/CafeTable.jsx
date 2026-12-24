import { longDate } from '../../utils/examFlights';
import { ORDERS, SPOTS } from './orders';

const STYLES = `
.order-arriving { animation: order-arriving .5s cubic-bezier(.3,1.3,.5,1) both; }
.bill-arriving { animation: bill-arriving .9s cubic-bezier(.2,.9,.3,1) both; }
@keyframes order-arriving { from { transform: translateY(-26px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes bill-arriving { from { transform: translateX(60%) rotate(9deg); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .order-arriving, .bill-arriving { animation: none; } }
`;

const WOOD = '#8a5228';
const Chair = ({ x }) => (
  <g transform={`translate(${x} 118)`} fill="none" stroke={WOOD} strokeWidth="7" strokeLinecap="round">
    <path d="M-27 60V-30C-27-68 27-68 27-30V60" />
    <path d="M-13 58V-22C-13-44 13-44 13-22V58" strokeWidth="4.500" />
  </g>
);
// Upside down on the table, as cafés leave them after closing.
const TippedChair = ({ x, tilt }) => (
  <g transform={`translate(${x} 142) rotate(${tilt})`} fill="none" stroke={WOOD} strokeLinecap="round">
    <path d="M-17-6-22-78M17-6 22-78" strokeWidth="6" />
    <path d="M-15-40H-3M3-40H15" strokeWidth="4" />
    <path d="M-27 2V40C-27 74 27 74 27 40V2" strokeWidth="7" />
    <path d="M-13 4V36C-13 54 13 54 13 36V4" strokeWidth="4.500" />
    <ellipse rx="32" ry="10" fill="#c98d4f" strokeWidth="5" />
    <path d="M-25 2-31-68M25 2 31-68" strokeWidth="6" />
  </g>
);

// The marble table for two. `count` things have been brought; `latest` (0-based) is
// the one arriving now. `closed`: chairs up, nothing served.
export function CafeTableArt({ count = 0, latest = -1, closed = false, className = '' }) {
  const served = ORDERS.slice(0, count).map((order, i) => ({ ...order, i, spot: SPOTS[i] })).sort((a, b) => a.spot[1] - b.spot[1]);
  return (
    <svg aria-hidden="true" viewBox="0 0 360 300" className={className}>
      <style>{STYLES}</style>
      <ellipse cx="180" cy="284" rx="120" ry="11" fill="#00000030" />
      {!closed && <><Chair x={62} /><Chair x={298} /></>}
      <path d="M172 180h16l4 78h-24Z" fill="#22302c" />
      <path d="M118 284c10-24 40-28 62-28s52 4 62 28h-16c-8-12-26-15-46-15s-38 3-46 15Z" fill="#22302c" />
      <ellipse cx="180" cy="158" rx="164" ry="66" fill="#22302c" />
      <ellipse cx="180" cy="150" rx="164" ry="66" fill="#f3f1ec" />
      <path d="M50 128c40 14 60-6 104 8s70-14 118-4M80 184c36-10 70 10 110 0s60 4 92-8" fill="none" stroke="#d3d0c8" strokeWidth="3" />
      {closed && <><TippedChair x={112} tilt={-5} /><TippedChair x={248} tilt={5} /></>}
      {served.map(({ name, art, i, spot }) => (
        <g key={name} transform={`translate(${180 + spot[0]} ${154 + spot[1]}) scale(1.4)`}>
          <g className={i === latest ? 'order-arriving' : ''}>{art}</g>
        </g>
      ))}
    </svg>
  );
}

// The bill lists what was talked about. No prices and no grades.
export const Bill = ({ title, topics, fecha, arriving }) => (
  <div className={`relative mx-auto max-w-[19rem] bg-white px-5 pt-5 pb-7 text-left text-stone-900 shadow-xl ${arriving ? 'bill-arriving' : ''}`} style={{ clipPath: 'polygon(0 0,100% 0,100% calc(100% - 9px),95% 100%,90% calc(100% - 9px),85% 100%,80% calc(100% - 9px),75% 100%,70% calc(100% - 9px),65% 100%,60% calc(100% - 9px),55% 100%,50% calc(100% - 9px),45% 100%,40% calc(100% - 9px),35% 100%,30% calc(100% - 9px),25% 100%,20% calc(100% - 9px),15% 100%,10% calc(100% - 9px),5% 100%,0 calc(100% - 9px))' }}>
    <p className="text-center text-2xl font-black">La cuenta</p>
    <p className="text-center text-sm text-stone-600">Café de la Esquina, Buenos Aires{fecha && <><br />{longDate(fecha)}</>}</p>
    <p className="mt-3! border-t-2 border-dashed border-stone-300 pt-3 font-bold leading-snug break-words">{title}</p>
    <ul className="m-0 mt-2 list-none space-y-1.5 p-0">
      {topics.map((t, i) => <li key={i} className="leading-snug break-words">1 × {t}</li>)}
    </ul>
    <p className="mt-3! border-t-2 border-dashed border-stone-300 pt-3 text-lg font-black">
      Total: {topics.length} {topics.length === 1 ? 'tema conversado' : 'temas conversados'}
    </p>
  </div>
);

export default function CafeTable({ title, prompts, cafe }) {
  const { done, latest, bill, billArriving, askForBill } = cafe;
  const topics = prompts.filter((p) => done.includes(p.key)).map((p) => p.topic);
  return (
    <section aria-label="La mesa del café" className="text-center text-stone-900">
      <CafeTableArt count={done.length} latest={latest} className="mx-auto w-full max-w-sm" />
      <p role="status" className="mx-auto w-fit rounded-lg bg-[#fffdf7] px-4 py-2 text-lg font-bold">
        {done.length === 0 ? 'La mesa está lista. Marca lo que vayan practicando.' : latest >= 0 && ORDERS[latest] ? `El mesero trajo ${ORDERS[latest].name}.` : `${done.length} de ${prompts.length} temas practicados`}
      </p>
      {bill ? (
        <div className="mt-4 overflow-hidden px-2 pb-2">
          <Bill title={title} topics={topics} fecha={new Date(bill).toLocaleDateString('en-CA')} arriving={billArriving} />
        </div>
      ) : (
        done.length > 0 && (
          <button type="button" onClick={askForBill} className="mt-3 rounded-lg bg-[#1d4a3a] px-5 py-3 font-bold text-white hover:bg-[#163a2d]">
            La cuenta, por favor
          </button>
        )
      )}
    </section>
  );
}
