import { pictureOf } from '../../utils/bundles';
import { FRAME, shortTitle } from '../../utils/loteria';

// One curiosidad drawn as a game card: its day, its picture and a short name.
export default function LoteriaCard({ item, big = false, children }) {
  const color = FRAME[item.dia % FRAME.length];
  const picture = pictureOf(item);
  return (
    <span className={`relative flex h-full w-full flex-col overflow-hidden bg-[#fff8e7] text-stone-900 ${big ? 'rounded-xl p-3 shadow-2xl' : 'rounded-md p-1 sm:p-1.5 shadow-md'}`}>
      <span className={`relative block flex-1 overflow-hidden ${big ? 'rounded-md' : 'rounded-sm'}`} style={{ border: `${big ? 4 : 2}px solid ${color}`, background: `radial-gradient(circle at 50% 35%, #fbe3a8, ${color})` }}>
        {picture && <img src={picture} alt="" loading="lazy" onError={(e) => (e.currentTarget.hidden = true)} className={`absolute inset-0 h-full w-full ${big ? 'object-contain' : 'object-cover'}`} style={big ? { background: '#fffdf6' } : undefined} />}
        <span className={`absolute left-0 top-0 rounded-br-md bg-[#fff8e7] font-black leading-none ${big ? 'px-3 py-2 text-2xl' : 'px-1 py-0.5 text-[11px] sm:text-sm'}`} style={{ color }}>
          {item.dia}
        </span>
      </span>
      <span className={big ? 'px-1 pt-3 pb-1 text-center text-2xl font-black leading-tight break-words' : 'hidden h-10 items-center justify-center pt-1 text-center text-sm font-bold leading-[1.15] sm:flex'}>
        <span className={big ? '' : 'line-clamp-2'}>{shortTitle(item)}</span>
      </span>
      {children}
    </span>
  );
}
