import { useState } from 'react';

const STEP = 'h-11 w-11 shrink-0 rounded-lg bg-stone-200 text-2xl font-black leading-none text-stone-900 hover:bg-stone-300 disabled:opacity-30';

// Chooses which duplicates to pay with: exactly `target` of them in all.
export default function SparePicker({ items, target, onConfirm, confirmLabel, busy }) {
  const [qtys, setQtys] = useState({});
  const total = Object.values(qtys).reduce((s, n) => s + n, 0);
  const add = (id, n) => setQtys((all) => ({ ...all, [id]: (all[id] || 0) + n }));

  return (
    <div className="space-y-3 rounded-lg bg-white p-3 text-stone-900 ring-1 ring-stone-300">
      <p className="font-bold">
        Elige {target} {target === 1 ? 'duplicado' : 'duplicados'} ({total} de {target})
      </p>
      <ul className="m-0 list-none space-y-2 p-0">
        {items.map((it) => {
          const qty = qtys[it.itemId] || 0;
          return (
            <li key={it.itemId} className="flex flex-wrap items-center gap-2">
              {it.imageUrl && <img src={it.imageUrl} alt="" className="h-9 w-9 shrink-0 object-contain" />}
              <span className="min-w-[5rem] flex-1 leading-tight">
                {it.label} <span className="block text-sm text-stone-600">tienes {it.spareCount}</span>
              </span>
              <span className="flex items-center">
                <button type="button" className={STEP} disabled={!qty} onClick={() => add(it.itemId, -1)} aria-label={`Quitar ${it.label}`}>−</button>
                <span className="w-9 text-center text-lg font-black">{qty}</span>
                <button type="button" className={STEP} disabled={qty >= it.spareCount || total >= target} onClick={() => add(it.itemId, 1)} aria-label={`Añadir ${it.label}`}>+</button>
              </span>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={total !== target || busy}
        onClick={() => onConfirm(Object.entries(qtys).filter(([, q]) => q > 0).map(([itemId, qty]) => ({ itemId, qty })))}
        className="w-full rounded-lg bg-[#1f6f5c] px-4 py-3 font-black text-white hover:bg-[#185a4b] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {confirmLabel}
      </button>
    </div>
  );
}
