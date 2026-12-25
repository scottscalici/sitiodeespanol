import { Link } from 'react-router-dom';
import { groupPrizes } from '../../utils/openChests';
import { PERK_KINDS } from '../../utils/perkKinds';
import CollectionDone from './CollectionDone';

const ICON = { pass_card: '🎫', time_boost: '⏱️' };
const nameOf = ({ kind, item, total }) =>
  !item ? 'Solo puntos' : kind === 'pass_card' ? `+${total} ${total === 1 ? 'pase' : 'pases'}` : kind === 'time_boost' ? `+${total} ${total === 1 ? 'boost' : 'boosts'} de tiempo` : item.label;

// Everything that came out of several chests opened together.
export default function ChestPile({ results, tiers }) {
  const prizes = groupPrizes(results, tiers);
  const rewards = results.filter((r) => r.collectionReward);
  const spares = results.some((r) => r.isDupe);
  return (
    <>
      {rewards.map((r) => <CollectionDone key={r.id} reward={r.collectionReward} />)}
      <ul tabIndex={0} aria-label="Lo que salió" className="m-0! grid max-h-[42vh] list-none! grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-0! sm:grid-cols-3">
        {prizes.map((p) => (
          <li key={p.key} className="relative flex flex-col items-center gap-1 rounded-xl bg-slate-900 p-3">
            {!ICON[p.kind] && p.total > 1 && <span className="absolute top-2 right-2 rounded bg-white px-1.5 text-sm font-black text-slate-950">×{p.total}</span>}
            {p.item?.imageUrl ? <img src={p.item.imageUrl} alt="" className="h-16 w-16 object-contain" /> : <span aria-hidden="true" className="flex h-16 items-center text-4xl">{ICON[p.kind] || PERK_KINDS[p.item?.targetId]?.emoji || '✨'}</span>}
            <span className="font-bold leading-tight break-words">{nameOf(p)}</span>
            <span className="text-sm text-slate-300">{tiers.find((t) => t.id === p.rarity)?.label}</span>
            {p.isNew && <span className="rounded bg-amber-400 px-2 text-sm font-black text-slate-950">Nuevo</span>}
          </li>
        ))}
      </ul>
      {spares && <p className="m-0! text-slate-300">Los repetidos los puedes usar en el <Link to="/mercado" className="text-sky-300 underline">Mercado de Intercambios</Link>.</p>}
    </>
  );
}
